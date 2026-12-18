'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Biohazard,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  Droplets,
  Info,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  FLAGGED_PROVINCE_TOXINS,
  TOXIN_DATASET_META,
  TOXIN_HEALTH_GUIDANCE,
  TOXIN_HOTLINES,
  TOXIN_STATUS_META,
  TOXIN_STATUS_ORDER,
  TOXIN_TYPES,
  getProvinceToxinRecord,
} from '@/data/water-toxins';
import {
  ProvinceToxinRecord,
  ToxinContaminationStatus,
  ToxinTypeId,
} from '@/types/toxin';

interface ToxinContaminationMapProps {
  onClose: () => void;
}

interface ExternalCheckInfo {
  provider: string;
  endpoint: string;
  ok: boolean;
  httpStatus: number | null;
  latencyMs: number;
  datasetsFound: number | null;
  sampleTitles: string[];
  checkedAt: string;
  error?: string;
}

interface WaterToxinsApiResponse {
  ok: boolean;
  apiStatus: 'LIVE' | 'DEGRADED';
  fetchedAt: string;
  latencyMs: number;
  flaggedProvinces: Record<string, ProvinceToxinRecord>;
  flaggedCount: number;
  totalProvinces: number;
  externalCheck: ExternalCheckInfo;
}

type ClientFetchState = 'loading' | 'success' | 'degraded' | 'error';

const THAILAND_BOUNDS: L.LatLngBoundsExpression = [
  [5.6, 97.3],
  [20.5, 105.7],
];

const STATUS_PRIORITY: Record<ToxinContaminationStatus, number> = {
  detected: 0,
  downstream_watch: 1,
  ongoing_risk: 2,
  legacy_scar: 3,
  warehouse_waste: 4,
  no_data: 5,
};

export const ToxinContaminationMap: React.FC<ToxinContaminationMapProps> = ({
  onClose,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const provinceLayerRef = useRef<L.GeoJSON | null>(null);
  const riverLayerRef = useRef<L.GeoJSON | null>(null);
  const boundsByProvinceRef = useRef<Map<string, L.LatLngBounds>>(new Map());

  const [provincesGeoJson, setProvincesGeoJson] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [riversGeoJson, setRiversGeoJson] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [apiData, setApiData] = useState<WaterToxinsApiResponse | null>(null);
  const [apiFetchState, setApiFetchState] = useState<ClientFetchState>('loading');
  const [apiError, setApiError] = useState<string | null>(null);
  const [clientLatencyMs, setClientLatencyMs] = useState<number | null>(null);

  const [selectedToxinType, setSelectedToxinType] = useState<ToxinTypeId>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] =
    useState<ToxinContaminationStatus | 'all'>('all');
  const [showRivers, setShowRivers] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedProvince, setSelectedProvince] =
    useState<ProvinceToxinRecord | null>(null);
  const [isHealthModalOpen, setIsHealthModalOpen] = useState(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [isLegendExpanded, setIsLegendExpanded] = useState(false);
  const [isMobileSheetExpanded, setIsMobileSheetExpanded] = useState(false);

  const fitThailandView = useCallback((map: L.Map | null) => {
    if (!map) return;
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 640;
    map.fitBounds(THAILAND_BOUNDS, {
      paddingTopLeft: isDesktop ? [390, 74] : [16, 74],
      paddingBottomRight: isDesktop ? [24, 24] : [16, 84],
      maxZoom: 7,
      animate: true,
    });
  }, []);

  const fetchAllToxinData = useCallback(
    async (forceRefresh = false) => {
      const startedAt = performance.now();
      setApiFetchState('loading');
      setApiError(null);

      try {
        const apiUrl = forceRefresh ? '/api/water-toxins?refresh=1' : '/api/water-toxins';
        const [apiRes, provRes, riverRes] = await Promise.all([
          fetch(apiUrl, forceRefresh ? { cache: 'no-store' } : undefined),
          provincesGeoJson
            ? Promise.resolve(null)
            : fetch('/data/thailand-provinces-lite.geojson', { cache: 'force-cache' }),
          riversGeoJson
            ? Promise.resolve(null)
            : fetch('/data/rivers-major-lite.json', { cache: 'force-cache' }),
        ]);

        if (!apiRes.ok) {
          throw new Error(`HTTP ${apiRes.status} from /api/water-toxins`);
        }

        const parsedApi: WaterToxinsApiResponse = await apiRes.json();
        if (!parsedApi?.ok) {
          throw new Error('API returned ok=false');
        }

        if (provRes) {
          if (!provRes.ok) throw new Error(`HTTP ${provRes.status} loading provinces`);
          setProvincesGeoJson(await provRes.json());
        }
        if (riverRes && riverRes.ok) {
          setRiversGeoJson(await riverRes.json());
        }

        setApiData(parsedApi);
        setClientLatencyMs(Math.round(performance.now() - startedAt));
        setApiFetchState(parsedApi.apiStatus === 'LIVE' ? 'success' : 'degraded');
      } catch (err) {
        setClientLatencyMs(Math.round(performance.now() - startedAt));
        setApiFetchState('error');
        setApiError(err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ API ได้');
      }
    },
    [provincesGeoJson, riversGeoJson]
  );

  useEffect(() => {
    fetchAllToxinData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resolveRecord = useCallback(
    (provinceNameTh: string): ProvinceToxinRecord => {
      const normalized = provinceNameTh.trim();
      if (apiData?.flaggedProvinces?.[normalized]) {
        return apiData.flaggedProvinces[normalized];
      }
      return getProvinceToxinRecord(normalized);
    },
    [apiData]
  );

  // Compute live province counts per status
  const statusCounts = useMemo(() => {
    const counts: Record<ToxinContaminationStatus, number> = {
      detected: 0,
      downstream_watch: 0,
      ongoing_risk: 0,
      legacy_scar: 0,
      warehouse_waste: 0,
      no_data: 0,
    };

    if (!provincesGeoJson) {
      return counts;
    }

    for (const feature of provincesGeoJson.features) {
      const proTh = (feature.properties?.pro_th as string) || '';
      const record = resolveRecord(proTh);
      const matchesToxin =
        selectedToxinType === 'all' ||
        record.status === 'no_data' ||
        record.toxins.includes(selectedToxinType);

      if (matchesToxin) {
        counts[record.status] += 1;
      } else {
        counts.no_data += 1;
      }
    }

    return counts;
  }, [provincesGeoJson, selectedToxinType, resolveRecord]);

  // Filtered & sorted list of flagged provinces for the side panel / sheet
  const filteredProvinces = useMemo(() => {
    const sourceMap = apiData?.flaggedProvinces || FLAGGED_PROVINCE_TOXINS;
    const query = searchQuery.trim().toLowerCase();

    return Object.values(sourceMap)
      .filter((rec) => {
        if (selectedToxinType !== 'all' && !rec.toxins.includes(selectedToxinType)) {
          return false;
        }
        if (selectedStatusFilter !== 'all' && rec.status !== selectedStatusFilter) {
          return false;
        }
        if (query) {
          const inName = rec.provinceNameTh.toLowerCase().includes(query);
          const inRivers = rec.rivers.some((r) => r.toLowerCase().includes(query));
          const inSummary = rec.summary_th.toLowerCase().includes(query);
          return inName || inRivers || inSummary;
        }
        return true;
      })
      .sort((a, b) => {
        const prioDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
        if (prioDiff !== 0) return prioDiff;
        return a.provinceNameTh.localeCompare(b.provinceNameTh, 'th');
      });
  }, [apiData, searchQuery, selectedToxinType, selectedStatusFilter]);

  const handleSelectProvince = useCallback(
    (record: ProvinceToxinRecord) => {
      setSelectedProvince(record);
      const map = mapRef.current;
      const bounds = boundsByProvinceRef.current.get(record.provinceNameTh.trim());
      if (map && bounds && bounds.isValid()) {
        const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 640;
        map.flyToBounds(bounds, {
          maxZoom: 8,
          paddingTopLeft: isDesktop ? [400, 80] : [30, 80],
          paddingBottomRight: isDesktop ? [30, 30] : [30, 260],
          duration: 0.45,
        });
      }
    },
    []
  );

  // Initialize Leaflet map with CartoDB Positron clean basemap + Canvas renderer
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      preferCanvas: true,
      center: [13.2, 101.2],
      zoom: 6,
      minZoom: 5,
      maxZoom: 13,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO | OpenGISData-Thailand',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    fitThailandView(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      provinceLayerRef.current = null;
      riverLayerRef.current = null;
    };
  }, [fitThailandView]);

  const getProvinceStyle = useCallback(
    (feature?: GeoJSON.Feature): L.PathOptions => {
      const proTh = (feature?.properties?.pro_th as string) || '';
      const proEn = ((feature?.properties?.pro_en as string) || '').toLowerCase();
      const record = resolveRecord(proTh);

      const matchesToxin =
        selectedToxinType === 'all' ||
        record.status === 'no_data' ||
        record.toxins.includes(selectedToxinType);

      const effectiveStatus: ToxinContaminationStatus = matchesToxin
        ? record.status
        : 'no_data';

      const meta = TOXIN_STATUS_META[effectiveStatus];
      const matchesStatusFilter =
        selectedStatusFilter === 'all' || effectiveStatus === selectedStatusFilter;
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        proTh.toLowerCase().includes(query) ||
        proEn.includes(query) ||
        record.rivers.some((r) => r.toLowerCase().includes(query));

      const isSelected = selectedProvince?.provinceNameTh === proTh;
      const isHighlighted = matchesStatusFilter && matchesSearch;

      return {
        fillColor: meta.color,
        fillOpacity: isHighlighted
          ? effectiveStatus === 'no_data'
            ? 0.25
            : 0.78
          : 0.08,
        color: isSelected ? '#0f172a' : isHighlighted ? '#ffffff' : '#cbd5e1',
        weight: isSelected ? 2.8 : 0.9,
        dashArray:
          effectiveStatus === 'downstream_watch'
            ? '4 3'
            : effectiveStatus === 'ongoing_risk'
            ? '2 2'
            : undefined,
      };
    },
    [resolveRecord, selectedToxinType, selectedStatusFilter, searchQuery, selectedProvince]
  );

  // Build 77-province GeoJSON layer ONCE when geometry loads
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !provincesGeoJson) return;

    if (provinceLayerRef.current) {
      provinceLayerRef.current.remove();
      provinceLayerRef.current = null;
    }

    boundsByProvinceRef.current.clear();

    const layer = L.geoJSON(provincesGeoJson, {
      style: (feature) => getProvinceStyle(feature),
      onEachFeature: (feature, featureLayer) => {
        const proTh = ((feature.properties?.pro_th as string) || '').trim();
        if (featureLayer instanceof L.Polygon) {
          const bounds = featureLayer.getBounds();
          if (bounds.isValid() && proTh) {
            boundsByProvinceRef.current.set(proTh, bounds);
          }
        }

        featureLayer.on('click', () => {
          const latestRecord = resolveRecord(proTh);
          handleSelectProvince(latestRecord);
        });

        featureLayer.on('mouseover', () => {
          const latestRecord = resolveRecord(proTh);
          const meta = TOXIN_STATUS_META[latestRecord.status];
          featureLayer
            .bindTooltip(
              `<div class="font-sans text-xs">
                <div class="font-bold text-slate-900">จ.${proTh}</div>
                <div class="text-[11px] font-semibold" style="color:${
                  latestRecord.status === 'no_data' ? '#475569' : meta.color
                }">${meta.label_th}</div>
              </div>`,
              { sticky: true, direction: 'top', opacity: 0.96 }
            )
            .openTooltip();
        });
      },
    }).addTo(map);

    provinceLayerRef.current = layer;

    if (riverLayerRef.current) {
      riverLayerRef.current.bringToFront();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provincesGeoJson]);

  // Fast style-only update when filters, search, or selection change (zero layer rebuild)
  useEffect(() => {
    if (!provinceLayerRef.current) return;
    provinceLayerRef.current.setStyle((feature) => getProvinceStyle(feature));
    if (riverLayerRef.current) {
      riverLayerRef.current.bringToFront();
    }
  }, [getProvinceStyle]);

  // Render major rivers layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (riverLayerRef.current) {
      riverLayerRef.current.remove();
      riverLayerRef.current = null;
    }

    if (!showRivers || !riversGeoJson) return;

    const riverLayer = L.geoJSON(riversGeoJson, {
      style: (feature) => {
        const order = Number(feature?.properties?.o || 3);
        return {
          color: '#0284c7',
          weight: order >= 5 ? 2.6 : 1.5,
          opacity: 0.85,
        };
      },
      onEachFeature: (feature, featureLayer) => {
        const th = feature.properties?.th as string;
        const basin = feature.properties?.b as string;
        if (th) {
          featureLayer.bindTooltip(
            `<div class="font-sans text-xs">
              <div class="font-bold text-sky-900">${th}</div>
              ${basin ? `<div class="text-[11px] text-slate-600">${basin}</div>` : ''}
            </div>`,
            { sticky: true, direction: 'top' }
          );
        }
      },
    }).addTo(map);

    riverLayerRef.current = riverLayer;
    riverLayer.bringToFront();
  }, [riversGeoJson, showRivers]);

  const handleResetView = () => {
    setSelectedProvince(null);
    setSelectedStatusFilter('all');
    setSelectedToxinType('all');
    setSearchQuery('');
    fitThailandView(mapRef.current);
  };

  const apiBadge = (() => {
    if (apiFetchState === 'loading') {
      return {
        dot: 'bg-blue-500 animate-pulse',
        bg: 'bg-blue-50 text-blue-700 border-blue-200',
        label: 'กำลังดึง API...',
      };
    }
    if (apiFetchState === 'success') {
      return {
        dot: 'bg-emerald-500',
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        label: 'API สด',
      };
    }
    if (apiFetchState === 'degraded') {
      return {
        dot: 'bg-amber-500',
        bg: 'bg-amber-50 text-amber-800 border-amber-200',
        label: 'API บางส่วน',
      };
    }
    return {
      dot: 'bg-red-500',
      bg: 'bg-red-50 text-red-700 border-red-200',
      label: 'API ล้มเหลว',
    };
  })();

  const hasActiveFilters =
    selectedStatusFilter !== 'all' ||
    selectedToxinType !== 'all' ||
    selectedProvince !== null ||
    searchQuery.trim() !== '';

  // Shared panel inner content for both Desktop Side Panel and Mobile Bottom Sheet
  const renderPanelContent = () => {
    if (selectedProvince) {
      const meta = TOXIN_STATUS_META[selectedProvince.status];
      return (
        <div className="flex flex-col h-full overflow-hidden">
          {/* Detail Header with Back Button */}
          <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedProvince(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-950 cursor-pointer py-1 px-2 -ml-1 rounded-lg hover:bg-slate-200/70 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับไปรายชื่อจังหวัด</span>
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              รีเซ็ตมุมมอง
            </button>
          </div>

          <div className="p-3.5 space-y-3 overflow-y-auto flex-1 text-xs">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-slate-900">
                  จังหวัด{selectedProvince.provinceNameTh}
                </h2>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${meta.badgeBg} ${meta.badgeText}`}
                >
                  {meta.label_th}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold text-slate-900 leading-snug">
                {selectedProvince.summary_th}
              </p>
              <p className="mt-1.5 text-slate-600 leading-relaxed">
                {selectedProvince.detailNote_th}
              </p>
            </div>

            {selectedProvince.toxins.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-slate-500">สารพิษที่ตรวจพบ / เฝ้าระวัง</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedProvince.toxins.map((tid) => {
                    const tMeta = TOXIN_TYPES.find((t) => t.id === tid);
                    return (
                      <span
                        key={tid}
                        className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 font-bold text-[11px]"
                      >
                        {tMeta?.name_th || tid}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedProvince.rivers.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-slate-500">แม่น้ำ / แหล่งน้ำที่เกี่ยวข้อง</div>
                <div className="flex flex-wrap gap-1.5 items-center">
                  {selectedProvince.rivers.map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200 font-semibold text-[11px]"
                    >
                      <Droplets className="w-3 h-3 text-sky-600 shrink-0" />
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2.5 border-t border-slate-200 flex items-start gap-1.5 text-[11px] text-slate-500">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
              <span>อ้างอิง: {selectedProvince.sources.join(', ')}</span>
            </div>

            <button
              type="button"
              onClick={() => setIsHealthModalOpen(true)}
              className="w-full py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Stethoscope className="w-4 h-4" />
              <span>เจอและกินเข้าไปแล้วทำยังไง?</span>
            </button>
          </div>
        </div>
      );
    }

    // Overview & Filtered Province List View
    const watchCount = statusCounts.downstream_watch + statusCounts.ongoing_risk;
    const totalFlagged = apiData?.flaggedCount ?? Object.keys(FLAGGED_PROVINCE_TOXINS).length;

    return (
      <div className="flex flex-col h-full overflow-hidden">
        {/* Compact 3-Stat Summary Strip */}
        <div className="grid grid-cols-3 gap-1.5 p-3 pb-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setSelectedStatusFilter((prev) => (prev === 'detected' ? 'all' : 'detected'))
            }
            className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
              selectedStatusFilter === 'detected'
                ? 'bg-[#c25525] text-white border-[#c25525]'
                : 'bg-orange-50/80 hover:bg-orange-100/70 border-orange-200/80 text-slate-900'
            }`}
          >
            <div className="text-base font-extrabold leading-none">{statusCounts.detected}</div>
            <div
              className={`text-[10px] font-bold mt-1 ${
                selectedStatusFilter === 'detected' ? 'text-orange-100' : 'text-orange-800'
              }`}
            >
              พบสารพิษสูง
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setSelectedStatusFilter((prev) =>
                prev === 'downstream_watch' ? 'all' : 'downstream_watch'
              )
            }
            className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
              selectedStatusFilter === 'downstream_watch'
                ? 'bg-sky-700 text-white border-sky-700'
                : 'bg-sky-50/80 hover:bg-sky-100/70 border-sky-200/80 text-slate-900'
            }`}
          >
            <div className="text-base font-extrabold leading-none">{watchCount}</div>
            <div
              className={`text-[10px] font-bold mt-1 ${
                selectedStatusFilter === 'downstream_watch' ? 'text-sky-100' : 'text-sky-800'
              }`}
            >
              ท้ายน้ำ/เสี่ยง
            </div>
          </button>

          <div className="p-2 rounded-xl border bg-slate-50 border-slate-200 text-slate-900">
            <div className="text-base font-extrabold leading-none">{totalFlagged}</div>
            <div className="text-[10px] font-bold text-slate-500 mt-1">จังหวัดเฝ้าระวัง</div>
          </div>
        </div>

        {/* Search & Filter Section */}
        <div className="px-3 pb-2.5 space-y-2 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาจังหวัด หรือชื่อแม่น้ำ..."
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetView}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer shrink-0"
              >
                รีเซ็ต
              </button>
            )}
          </div>

          {/* Toxin Type Filter Chips */}
          <div className="flex flex-wrap gap-1">
            {TOXIN_TYPES.map((toxin) => {
              const active = selectedToxinType === toxin.id;
              return (
                <button
                  key={toxin.id}
                  type="button"
                  onClick={() => setSelectedToxinType(toxin.id)}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold cursor-pointer border transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {toxin.name_th}
                </button>
              );
            })}
          </div>

          {/* Collapsible Compact Legend */}
          <div>
            <button
              type="button"
              onClick={() => setIsLegendExpanded((p) => !p)}
              className="w-full flex items-center justify-between text-[11px] font-bold text-slate-600 hover:text-slate-900 py-0.5 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                <span>สัญลักษณ์และตัวกรอง 6 ระดับ</span>
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  isLegendExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isLegendExpanded && (
              <div className="mt-1.5 grid grid-cols-1 gap-1 pt-1.5 border-t border-slate-100">
                {TOXIN_STATUS_ORDER.map((statusKey) => {
                  const meta = TOXIN_STATUS_META[statusKey];
                  const count = statusCounts[statusKey];
                  const isActive = selectedStatusFilter === statusKey;
                  return (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() =>
                        setSelectedStatusFilter((prev) =>
                          prev === statusKey ? 'all' : statusKey
                        )
                      }
                      className={`w-full text-left px-2 py-1 rounded-lg border text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded shrink-0 border"
                          style={{
                            backgroundColor: meta.color,
                            borderColor: meta.borderColor,
                          }}
                        />
                        <span className="font-bold truncate">{meta.label_th}</span>
                      </div>
                      <span
                        className={`font-bold px-1.5 py-0.5 rounded text-[10px] shrink-0 ${
                          isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {count} จ.
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Province List */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {filteredProvinces.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              ไม่พบจังหวัดที่ตรงกับเงื่อนไขที่เลือก
            </div>
          ) : (
            filteredProvinces.map((rec) => {
              const meta = TOXIN_STATUS_META[rec.status];
              return (
                <button
                  key={rec.provinceNameTh}
                  type="button"
                  onClick={() => handleSelectProvince(rec)}
                  className="w-full text-left p-2.5 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 hover:border-slate-300 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="text-xs font-extrabold text-slate-900 truncate">
                        จ.{rec.provinceNameTh}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                      >
                        {meta.label_th}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700" />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 line-clamp-1">
                    {rec.summary_th}
                  </p>
                  {rec.rivers.length > 0 && (
                    <div className="flex items-center gap-1 mt-1 text-[10px] text-sky-700 font-semibold truncate">
                      <Droplets className="w-3 h-3 shrink-0" />
                      <span className="truncate">{rec.rivers.join(' • ')}</span>
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-100 font-sans overflow-hidden">
      {/* Full-bleed Map Canvas */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Floating Top Command Bar */}
      <div className="absolute top-3 left-3 right-3 z-[600] flex items-center justify-between gap-2 bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-slate-200/90 px-2.5 sm:px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-200 transition-colors cursor-pointer shrink-0"
            title="กลับสู่แผนที่น้ำท่วม"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">แผนที่น้ำท่วม</span>
          </button>

          <div className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
            <Biohazard className="w-4 h-4 text-amber-600" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                สารพิษในน้ำ
              </span>
              <button
                type="button"
                onClick={() => setIsApiModalOpen(true)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer shrink-0 ${apiBadge.bg}`}
                title="คลิกเพื่อดูสถานะการดึงข้อมูล API จริง"
              >
                <span className={`w-2 h-2 rounded-full ${apiBadge.dot}`} />
                <span>{apiBadge.label}</span>
              </button>
            </div>
            <p className="text-[10px] text-slate-500 truncate hidden sm:block">
              {TOXIN_DATASET_META.updatedLabel_th} • แยกข้อมูลน้ำท่วมออกทั้งหมด
            </p>
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowRivers((p) => !p)}
            className={`w-9 h-9 sm:w-auto sm:px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              showRivers
                ? 'bg-sky-50 border-sky-300 text-sky-700'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
            title="เปิด/ปิดเส้นแม่น้ำ"
            aria-label="เปิด/ปิดเส้นแม่น้ำ"
          >
            <Droplets className="w-4 h-4" />
            <span className="hidden md:inline">แม่น้ำ</span>
          </button>

          <button
            type="button"
            onClick={() => fitThailandView(mapRef.current)}
            className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
            title="ซูมดูประเทศไทยทั้งหมด"
            aria-label="ซูมดูประเทศไทยทั้งหมด"
          >
            <Compass className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => fetchAllToxinData(true)}
            disabled={apiFetchState === 'loading'}
            className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-50"
            title="รีเฟรชข้อมูล API"
            aria-label="รีเฟรชข้อมูล API"
          >
            <RefreshCw
              className={`w-4 h-4 ${apiFetchState === 'loading' ? 'animate-spin text-blue-600' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => setIsHealthModalOpen(true)}
            className="h-9 px-2.5 sm:px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1 cursor-pointer shadow-sm"
            title="เจอและกินเข้าไปแล้วทำยังไง?"
          >
            <Stethoscope className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">เจอ/กินเข้าไปทำไง?</span>
          </button>
        </div>
      </div>

      {/* Loading / Error Banner */}
      {apiFetchState === 'error' && (
        <div className="absolute top-[70px] left-1/2 -translate-x-1/2 z-[650] bg-red-600 text-white px-4 py-2 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>ดึงข้อมูล API ไม่สำเร็จ: {apiError}</span>
          <button
            type="button"
            onClick={() => fetchAllToxinData(true)}
            className="underline ml-1 cursor-pointer"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* Desktop Left Side Panel (Open by default) */}
      <aside className="hidden sm:flex flex-col absolute top-[70px] left-3 bottom-3 w-[368px] z-[580] bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden">
        {renderPanelContent()}
      </aside>

      {/* Mobile Bottom Sheet */}
      <div className="sm:hidden absolute bottom-0 left-0 right-0 z-[600] bg-white/95 backdrop-blur-md rounded-t-3xl shadow-2xl border-t border-slate-200 overflow-hidden flex flex-col max-h-[72vh]">
        <button
          type="button"
          onClick={() => setIsMobileSheetExpanded((p) => !p)}
          className="w-full px-4 pt-2 pb-2.5 flex flex-col items-center cursor-pointer shrink-0"
        >
          <div className="w-10 h-1 rounded-full bg-slate-300 mb-2" />
          <div className="w-full flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-4 h-4 text-[#c25525] shrink-0" />
              <span className="text-xs font-extrabold text-slate-900 truncate">
                {selectedProvince
                  ? `จังหวัด${selectedProvince.provinceNameTh}`
                  : 'สารพิษในน้ำ 77 จังหวัด'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[11px] font-extrabold">
                พบแล้ว {statusCounts.detected}
              </span>
              {isMobileSheetExpanded || selectedProvince ? (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronUp className="w-4 h-4 text-slate-500" />
              )}
            </div>
          </div>
        </button>

        {(isMobileSheetExpanded || selectedProvince !== null) && (
          <div className="border-t border-slate-200 flex-1 overflow-hidden flex flex-col min-h-[42vh]">
            {renderPanelContent()}
          </div>
        )}
      </div>

      {/* Real API Status Details Modal */}
      {isApiModalOpen && (
        <div className="fixed inset-0 z-[1100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-400" />
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold">
                    สถานะการดึงข้อมูล API จริง
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    ตรวจสอบการเชื่อมต่อจริงแบบ Real-time
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsApiModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900">
                    1. Toxin Dataset API (/api/water-toxins)
                  </span>
                  {apiFetchState === 'error' ? (
                    <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">
                      ล้มเหลว
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      HTTP 200 OK
                    </span>
                  )}
                </div>
                {apiData && (
                  <div className="text-slate-600 space-y-0.5">
                    <div>
                      ความเร็วตอบสนอง (Client): <strong>{clientLatencyMs} ms</strong>
                    </div>
                    <div>
                      ข้อมูลจังหวัดที่ดึงได้:{' '}
                      <strong>
                        {apiData.flaggedCount} จังหวัดเฝ้าระวัง / {apiData.totalProvinces}{' '}
                        จังหวัดทั้งหมด
                      </strong>
                    </div>
                    <div>
                      เวลาดึงล่าสุด:{' '}
                      <strong>
                        {new Date(apiData.fetchedAt).toLocaleString('th-TH')}
                      </strong>
                    </div>
                  </div>
                )}
                {apiError && <div className="text-red-600 font-semibold">{apiError}</div>}
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900">
                    2. Open Government Data (data.go.th)
                  </span>
                  {apiData?.externalCheck?.ok ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      HTTP {apiData.externalCheck.httpStatus} OK
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold shrink-0">
                      {apiData?.externalCheck?.error || 'ไม่พร้อมใช้งาน'}
                    </span>
                  )}
                </div>
                {apiData?.externalCheck && (
                  <div className="text-slate-600 space-y-1">
                    <div>
                      Latency: <strong>{apiData.externalCheck.latencyMs} ms</strong> • ชุดข้อมูลคุณภาพน้ำที่พบ:{' '}
                      <strong>
                        {apiData.externalCheck.datasetsFound ?? '-'} ชุดข้อมูล
                      </strong>
                    </div>
                    {apiData.externalCheck.sampleTitles.length > 0 && (
                      <ul className="list-disc pl-4 text-[11px] text-slate-500">
                        {apiData.externalCheck.sampleTitles.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => fetchAllToxinData(true)}
                disabled={apiFetchState === 'loading'}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 ${apiFetchState === 'loading' ? 'animate-spin' : ''}`}
                />
                <span>ทดสอบดึงข้อมูล API ใหม่ตอนนี้</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Health & Safety Guidance Modal */}
      {isHealthModalOpen && (
        <div className="fixed inset-0 z-[1100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold">
                    สารตะกั่วและสารพิษในน้ำ: เจอและกินเข้าไปแล้วทำยังไง?
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    คำแนะนำการปฐมพยาบาลเบื้องต้น การป้องกัน และสายด่วนฉุกเฉิน
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsHealthModalOpen(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs sm:text-sm">
              {TOXIN_HEALTH_GUIDANCE.map((sec) => (
                <div
                  key={sec.title_th}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    {sec.title_th}
                  </h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-slate-700 leading-relaxed">
                    {sec.items.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}

              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5">
                <div className="flex items-center gap-2 font-extrabold text-amber-950 text-sm">
                  <Phone className="w-4 h-4 text-amber-700" />
                  <span>สายด่วนแจ้งเหตุและปรึกษาทางการแพทย์</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {TOXIN_HOTLINES.map((h) => (
                    <a
                      key={h.number}
                      href={`tel:${h.number}`}
                      className="p-3 rounded-xl bg-white border border-amber-200 hover:border-amber-400 transition-colors flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-slate-900 text-xs">
                          {h.name_th}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {h.description_th}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-extrabold text-sm shrink-0">
                        {h.number}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
