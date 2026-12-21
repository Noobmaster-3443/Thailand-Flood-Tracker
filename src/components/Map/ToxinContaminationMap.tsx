'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  Droplets,
  ExternalLink,
  Info,
  RefreshCw,
  Search,
  Waves,
  X,
} from 'lucide-react';
import type { PcdWqiResult, WaterQualityRecord, WqiRating } from '@/lib/providers/pcd-wqi';

interface ToxinContaminationMapProps {
  onClose: () => void;
}

type ClientFetchState = 'loading' | 'success' | 'error';

const THAILAND_BOUNDS: L.LatLngBoundsExpression = [
  [5.6, 97.3],
  [20.5, 105.7],
];

const RATING_META: Record<
  WqiRating,
  {
    labelTh: string;
    rangeTh: string;
    color: string;
    badgeBg: string;
    badgeText: string;
    cardBg: string;
    cardBorder: string;
    activeBg: string;
  }
> = {
  poor: {
    labelTh: 'เสื่อมโทรม',
    rangeTh: 'WQI 0–60',
    color: '#dc2626',
    badgeBg: 'bg-red-100',
    badgeText: 'text-red-700',
    cardBg: 'bg-red-50/90 hover:bg-red-100/80',
    cardBorder: 'border-red-200',
    activeBg: 'bg-red-600 text-white border-red-600',
  },
  fair: {
    labelTh: 'พอใช้',
    rangeTh: 'WQI 61–70',
    color: '#d97706',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-800',
    cardBg: 'bg-amber-50/90 hover:bg-amber-100/80',
    cardBorder: 'border-amber-200',
    activeBg: 'bg-amber-600 text-white border-amber-600',
  },
  good: {
    labelTh: 'ดี',
    rangeTh: 'WQI 71–100',
    color: '#059669',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800',
    cardBg: 'bg-emerald-50/90 hover:bg-emerald-100/80',
    cardBorder: 'border-emerald-200',
    activeBg: 'bg-emerald-600 text-white border-emerald-600',
  },
};

export const ToxinContaminationMap: React.FC<ToxinContaminationMapProps> = ({
  onClose,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const provinceLayerRef = useRef<L.GeoJSON | null>(null);
  const riverCasingLayerRef = useRef<L.GeoJSON | null>(null);
  const riverLayerRef = useRef<L.GeoJSON | null>(null);
  const pointLayerRef = useRef<L.LayerGroup | null>(null);
  const boundsByRiverRef = useRef<Map<string, L.LatLngBounds>>(new Map());
  const [mapZoom, setMapZoom] = useState<number>(6);

  const [provincesGeoJson, setProvincesGeoJson] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [riversGeoJson, setRiversGeoJson] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [apiData, setApiData] = useState<PcdWqiResult | null>(null);
  const [apiFetchState, setApiFetchState] = useState<ClientFetchState>('loading');
  const [apiError, setApiError] = useState<string | null>(null);
  const [clientLatencyMs, setClientLatencyMs] = useState<number | null>(null);

  const [selectedRatingFilter, setSelectedRatingFilter] = useState<WqiRating | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<WaterQualityRecord | null>(null);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [isMobileSheetExpanded, setIsMobileSheetExpanded] = useState(false);

  const fitThailandView = useCallback((map: L.Map | null) => {
    if (!map) return;
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 640;
    map.fitBounds(THAILAND_BOUNDS, {
      paddingTopLeft: isDesktop ? [400, 74] : [16, 74],
      paddingBottomRight: isDesktop ? [24, 24] : [16, 84],
      maxZoom: 7,
      animate: true,
    });
  }, []);

  // Load lightweight GeoJSON layers immediately & independently of API latency
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [provRes, riverRes] = await Promise.all([
          fetch('/data/thailand-provinces-lite.geojson', { cache: 'force-cache' }),
          fetch('/data/rivers-major-lite.json', { cache: 'force-cache' }),
        ]);
        if (!active) return;
        if (provRes.ok) {
          setProvincesGeoJson(await provRes.json());
        }
        if (riverRes.ok) {
          setRiversGeoJson(await riverRes.json());
        }
      } catch {
        // Ignore GeoJSON load error gracefully
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const fetchWaterQualityData = useCallback(async (forceRefresh = false) => {
    const startedAt = performance.now();
    setApiFetchState('loading');
    setApiError(null);

    try {
      const apiUrl = forceRefresh ? '/api/water-toxins?refresh=1' : '/api/water-toxins';
      const apiRes = await fetch(apiUrl, forceRefresh ? { cache: 'no-store' } : undefined);

      const parsedApi: PcdWqiResult = await apiRes.json();
      if (!apiRes.ok || !parsedApi?.ok) {
        throw new Error(parsedApi?.error || `HTTP ${apiRes.status} from /api/water-toxins`);
      }

      setApiData(parsedApi);
      setClientLatencyMs(Math.round(performance.now() - startedAt));
      setApiFetchState('success');
    } catch (err) {
      setClientLatencyMs(Math.round(performance.now() - startedAt));
      setApiFetchState('error');
      setApiError(
        err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ API กรมควบคุมมลพิษได้'
      );
    }
  }, []);

  useEffect(() => {
    fetchWaterQualityData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Group WQI records by matched river name (`แม่น้ำ...`) for map coloring & tooltip
  const recordsByRiver = useMemo(() => {
    const map = new Map<string, WaterQualityRecord[]>();
    for (const rec of apiData?.records || []) {
      if (!rec.riverMatchName) continue;
      const list = map.get(rec.riverMatchName) || [];
      list.push(rec);
      map.set(rec.riverMatchName, list);
    }
    return map;
  }, [apiData]);

  // Filtered list for Side Panel / Mobile Sheet
  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return (apiData?.records || []).filter((rec) => {
      if (selectedRatingFilter !== 'all' && rec.rating !== selectedRatingFilter) {
        return false;
      }
      if (query) {
        return (
          rec.sourceName.toLowerCase().includes(query) ||
          (rec.riverMatchName && rec.riverMatchName.toLowerCase().includes(query)) ||
          rec.qualityLabelTh.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [apiData, selectedRatingFilter, searchQuery]);

  const relatedRiverRecords = useMemo(() => {
    if (!selectedRecord?.riverMatchName) return [];
    return recordsByRiver.get(selectedRecord.riverMatchName) || [];
  }, [selectedRecord, recordsByRiver]);

  const handleSelectRecord = useCallback((rec: WaterQualityRecord) => {
    setSelectedRecord(rec);
    setIsMobileSheetExpanded(true);
    const map = mapRef.current;
    if (!map) return;

    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 640;
    const paddingTopLeft: [number, number] = isDesktop ? [400, 80] : [30, 80];
    const paddingBottomRight: [number, number] = isDesktop ? [30, 30] : [30, 260];

    if (rec.riverMatchName) {
      const bounds = boundsByRiverRef.current.get(rec.riverMatchName);
      if (bounds && bounds.isValid()) {
        map.flyToBounds(bounds, {
          maxZoom: 8,
          paddingTopLeft,
          paddingBottomRight,
          duration: 0.45,
        });
        return;
      }
    }

    if (rec.focusCoords) {
      const ptBounds = L.latLngBounds(rec.focusCoords, rec.focusCoords);
      map.flyToBounds(ptBounds, {
        maxZoom: 9,
        paddingTopLeft,
        paddingBottomRight,
        duration: 0.45,
      });
    }
  }, []);

  // Initialize Leaflet map with free OpenStreetMap tiles + Canvas renderer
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

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap | กรมควบคุมมลพิษ (PCD)',
      maxZoom: 19,
      opacity: 0.78,
    }).addTo(map);

    fitThailandView(map);
    setMapZoom(map.getZoom());
    const onZoomEnd = () => setMapZoom(map.getZoom());
    map.on('zoomend', onZoomEnd);
    mapRef.current = map;

    return () => {
      map.off('zoomend', onZoomEnd);
      map.remove();
      mapRef.current = null;
      provinceLayerRef.current = null;
      riverCasingLayerRef.current = null;
      riverLayerRef.current = null;
    };
  }, [fitThailandView]);

  // Render clean neutral province boundaries ONCE
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !provincesGeoJson) return;

    if (provinceLayerRef.current) {
      provinceLayerRef.current.remove();
      provinceLayerRef.current = null;
    }

    const layer = L.geoJSON(provincesGeoJson, {
      interactive: false,
      style: {
        fillColor: '#f8fafc',
        fillOpacity: 0.45,
        color: '#94a3b8',
        weight: 0.8,
      },
    }).addTo(map);

    provinceLayerRef.current = layer;
    if (riverCasingLayerRef.current) {
      riverCasingLayerRef.current.bringToFront();
    }
    if (riverLayerRef.current) {
      riverLayerRef.current.bringToFront();
    }
  }, [provincesGeoJson]);

  const zoomScale = useMemo(
    () => Math.max(0.85, Math.min(1.85, 0.85 + (mapZoom - 5) * 0.16)),
    [mapZoom]
  );

  const getRiverCasingStyle = useCallback(
    (feature?: GeoJSON.Feature): L.PathOptions => {
      const riverTh = (feature?.properties?.th as string) || '';
      const order = Number(feature?.properties?.o || 3);
      const matches = recordsByRiver.get(riverTh) || [];

      if (matches.length === 0) {
        return { opacity: 0, weight: 0 };
      }

      const isSelected = selectedRecord?.riverMatchName === riverTh;
      const matchesFilter =
        selectedRatingFilter === 'all' || matches.some((m) => m.rating === selectedRatingFilter);
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        riverTh.toLowerCase().includes(query) ||
        matches.some((m) => m.sourceName.toLowerCase().includes(query));

      const isHighlighted = matchesFilter && matchesSearch;
      if (!isHighlighted) {
        return { opacity: 0, weight: 0 };
      }

      const base = isSelected ? 4.8 : order >= 5 ? 3.2 : 2.3;
      return {
        color: '#ffffff',
        weight: base * zoomScale + (isSelected ? 4.5 : 3.0),
        opacity: isSelected ? 0.98 : 0.9,
        lineCap: 'round',
        lineJoin: 'round',
      };
    },
    [recordsByRiver, selectedRecord, selectedRatingFilter, searchQuery, zoomScale]
  );

  const getRiverStyle = useCallback(
    (feature?: GeoJSON.Feature): L.PathOptions => {
      const riverTh = (feature?.properties?.th as string) || '';
      const order = Number(feature?.properties?.o || 3);
      const matches = recordsByRiver.get(riverTh) || [];

      if (matches.length === 0) {
        return {
          color: '#93c5fd',
          weight: (order >= 5 ? 1.6 : 1.0) * zoomScale,
          opacity: 0.45,
          lineCap: 'round',
          lineJoin: 'round',
        };
      }

      // Use worst (lowest WQI) segment for color if river has multiple segments
      const worst = matches[0];
      const meta = RATING_META[worst.rating];
      const isSelected = selectedRecord?.riverMatchName === riverTh;
      const matchesFilter =
        selectedRatingFilter === 'all' || matches.some((m) => m.rating === selectedRatingFilter);
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        riverTh.toLowerCase().includes(query) ||
        matches.some((m) => m.sourceName.toLowerCase().includes(query));

      const isHighlighted = matchesFilter && matchesSearch;
      const base = isSelected ? 4.8 : isHighlighted ? (order >= 5 ? 3.2 : 2.3) : 1.5;

      return {
        color: meta.color,
        weight: base * zoomScale,
        opacity: isHighlighted ? 0.95 : 0.18,
        lineCap: 'round',
        lineJoin: 'round',
      };
    },
    [recordsByRiver, selectedRecord, selectedRatingFilter, searchQuery, zoomScale]
  );

  // Build river GeoJSON layers (white casing + colored stroke) ONCE when geometry loads
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !riversGeoJson) return;

    if (riverCasingLayerRef.current) {
      riverCasingLayerRef.current.remove();
      riverCasingLayerRef.current = null;
    }
    if (riverLayerRef.current) {
      riverLayerRef.current.remove();
      riverLayerRef.current = null;
    }

    boundsByRiverRef.current.clear();

    const riverCasingLayer = L.geoJSON(riversGeoJson, {
      interactive: false,
      style: (feature) => getRiverCasingStyle(feature),
    }).addTo(map);

    const riverLayer = L.geoJSON(riversGeoJson, {
      style: (feature) => getRiverStyle(feature),
      onEachFeature: (feature, featureLayer) => {
        const riverTh = (feature.properties?.th as string) || '';
        if (riverTh && featureLayer instanceof L.Polyline) {
          const b = featureLayer.getBounds();
          if (b.isValid()) {
            const existing = boundsByRiverRef.current.get(riverTh);
            boundsByRiverRef.current.set(riverTh, existing ? existing.extend(b) : b);
          }
        }

        featureLayer.on('click', () => {
          const matches = recordsByRiver.get(riverTh);
          if (matches && matches.length > 0) {
            handleSelectRecord(matches[0]);
          }
        });

        featureLayer.on('mouseover', () => {
          const matches = recordsByRiver.get(riverTh);
          if (matches && matches.length > 0) {
            const summaryHtml = matches
              .slice(0, 3)
              .map((m) => {
                const meta = RATING_META[m.rating];
                return `<div class="flex items-center justify-between gap-2 text-[11px]">
                  <span>${m.sourceName}</span>
                  <span class="font-extrabold" style="color:${meta.color}">WQI ${m.wqi} (${m.qualityLabelTh})</span>
                </div>`;
              })
              .join('');
            featureLayer
              .bindTooltip(
                `<div class="font-sans text-xs min-w-[170px]">
                  <div class="font-bold text-slate-900 border-b border-slate-100 pb-0.5 mb-1">${riverTh}</div>
                  ${summaryHtml}
                </div>`,
                { sticky: true, direction: 'top', opacity: 0.96 }
              )
              .openTooltip();
          } else if (riverTh) {
            featureLayer
              .bindTooltip(
                `<div class="font-sans text-xs">
                  <div class="font-bold text-slate-800">${riverTh}</div>
                  <div class="text-[11px] text-slate-500">ไม่มีคะแนน WQI ในชุดข้อมูลล่าสุด</div>
                </div>`,
                { sticky: true, direction: 'top', opacity: 0.92 }
              )
              .openTooltip();
          }
        });
      },
    }).addTo(map);

    riverCasingLayerRef.current = riverCasingLayer;
    riverLayerRef.current = riverLayer;
    riverCasingLayer.bringToFront();
    riverLayer.bringToFront();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [riversGeoJson]);

  // Fast style-only update when filters, search, API data, selection, or zoom change
  useEffect(() => {
    if (riverCasingLayerRef.current) {
      riverCasingLayerRef.current.setStyle((feature) => getRiverCasingStyle(feature));
      riverCasingLayerRef.current.bringToFront();
    }
    if (riverLayerRef.current) {
      riverLayerRef.current.setStyle((feature) => getRiverStyle(feature));
      riverLayerRef.current.bringToFront();
    }
  }, [getRiverCasingStyle, getRiverStyle]);

  // Render polished clickable markers for tributaries/lakes that don't have polylines in rivers-major-lite.json
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pointLayerRef.current) {
      pointLayerRef.current.remove();
      pointLayerRef.current = null;
    }

    const group = L.layerGroup();
    const query = searchQuery.trim().toLowerCase();

    for (const rec of apiData?.records || []) {
      if (!rec.focusCoords) continue;
      const meta = RATING_META[rec.rating];
      const isSelected = selectedRecord?.id === rec.id;
      const isPoor = rec.rating === 'poor';
      const matchesFilter =
        selectedRatingFilter === 'all' || rec.rating === selectedRatingFilter;
      const matchesSearch =
        !query ||
        rec.sourceName.toLowerCase().includes(query) ||
        rec.qualityLabelTh.toLowerCase().includes(query);
      const isHighlighted = matchesFilter && matchesSearch;

      const dotSize = isSelected ? 18 : isHighlighted ? 14 : 9;
      const borderWidth = isSelected ? 3 : 2;
      const outerRing = isSelected
        ? `0 0 0 3px ${meta.color}40, 0 0 0 5px #0f172a, 0 3px 8px rgba(15,23,42,0.35)`
        : isHighlighted
        ? `0 0 0 3.5px ${meta.color}33, 0 2px 6px rgba(15,23,42,0.28)`
        : `0 1px 2px rgba(15,23,42,0.18)`;

      const pulseHtml =
        isHighlighted && isPoor
          ? `<span class="wqi-point-pulse" style="background:${meta.color};"></span>`
          : '';

      const icon = L.divIcon({
        className: 'wqi-point-marker',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        html: `<div class="wqi-point-wrap" style="opacity:${isHighlighted ? 1 : 0.3};">
          ${pulseHtml}
          <span class="wqi-point-core" style="width:${dotSize}px;height:${dotSize}px;background:${meta.color};border:${borderWidth}px solid #ffffff;box-shadow:${outerRing};"></span>
        </div>`,
      });

      const marker = L.marker(rec.focusCoords, {
        icon,
        zIndexOffset: isSelected ? 1000 : isHighlighted && isPoor ? 500 : isHighlighted ? 200 : 0,
      });

      marker.bindTooltip(
        `<div class="font-sans text-xs">
          <div class="font-bold text-slate-900">${rec.sourceName}</div>
          <div class="text-[11px] font-extrabold" style="color:${meta.color}">WQI ${rec.wqi} (${rec.qualityLabelTh})</div>
        </div>`,
        { direction: 'top', offset: [0, -10], opacity: 0.96 }
      );

      marker.on('click', () => handleSelectRecord(rec));
      marker.addTo(group);
    }

    group.addTo(map);
    pointLayerRef.current = group;

    return () => {
      group.remove();
    };
  }, [apiData, selectedRecord, selectedRatingFilter, searchQuery, handleSelectRecord]);

  const handleResetView = () => {
    setSelectedRecord(null);
    setSelectedRatingFilter('all');
    setSearchQuery('');
    fitThailandView(mapRef.current);
  };

  const formattedUpdatedDate = useMemo(() => {
    if (!apiData?.lastModified) return '';
    const d = new Date(apiData.lastModified);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }, [apiData]);

  const apiBadge = (() => {
    if (apiFetchState === 'loading') {
      return {
        dot: 'bg-blue-500 animate-pulse',
        bg: 'bg-blue-50 text-blue-700 border-blue-200',
        label: 'กำลังเชื่อมต่อ คพ....',
        shortLabel: 'กำลังเชื่อมต่อ คพ....',
      };
    }
    if (apiFetchState === 'success') {
      if (apiData?.apiStatus === 'CACHED_OFFICIAL') {
        return {
          dot: 'bg-sky-500',
          bg: 'bg-sky-50 text-sky-700 border-sky-200',
          label: 'ข้อมูล คพ. 2568',
          shortLabel: 'คพ. 2568 • ข้อมูลอ้างอิง',
        };
      }
      return {
        dot: 'bg-emerald-500 animate-pulse',
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        label: 'API สด (คพ.)',
        shortLabel: 'API เชื่อมต่อแล้ว • คพ.',
      };
    }
    return {
      dot: 'bg-red-500',
      bg: 'bg-red-50 text-red-700 border-red-200',
      label: 'API ขัดข้อง',
      shortLabel: 'API ขัดข้อง',
    };
  })();

  const hasActiveFilters =
    selectedRatingFilter !== 'all' || selectedRecord !== null || searchQuery.trim() !== '';

  // Shared Panel Content matching Main Page MetricBanner + StationFeedList
  const renderPanelContent = () => {
    if (selectedRecord) {
      const meta = RATING_META[selectedRecord.rating];
      return (
        <div className="flex flex-col h-full overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedRecord(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-950 cursor-pointer py-1 px-2 -ml-1 rounded-lg hover:bg-slate-200/70 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับไปรายชื่อแหล่งน้ำ</span>
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              รีเซ็ตมุมมอง
            </button>
          </div>

          <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-slate-500">แหล่งน้ำผิวดิน</div>
                <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  {selectedRecord.sourceName}
                </h2>
                {selectedRecord.riverMatchName && (
                  <div className="inline-flex items-center gap-1 text-sky-700 font-semibold mt-1">
                    <Droplets className="w-3.5 h-3.5" />
                    <span>{selectedRecord.riverMatchName}</span>
                  </div>
                )}
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${meta.badgeBg} ${meta.badgeText}`}
              >
                {selectedRecord.qualityLabelTh}
              </span>
            </div>

            {/* WQI Score Card */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-bold text-slate-600">
                  ดัชนีคุณภาพน้ำ (WQI)
                </span>
                <span className="text-2xl font-extrabold" style={{ color: meta.color }}>
                  {selectedRecord.wqi}
                  <span className="text-xs font-semibold text-slate-400"> / 100</span>
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, selectedRecord.wqi))}%`,
                    backgroundColor: meta.color,
                  }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                <span>0 (เสื่อมโทรมมาก)</span>
                <span>60</span>
                <span>70</span>
                <span>100 (ดีมาก)</span>
              </div>
            </div>

            {relatedRiverRecords.length > 1 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500">
                  ช่วงลุ่มน้ำเดียวกันใน{selectedRecord.riverMatchName}
                </div>
                <div className="space-y-1.5">
                  {relatedRiverRecords.map((seg) => {
                    const segMeta = RATING_META[seg.rating];
                    const isCurrent = seg.id === selectedRecord.id;
                    return (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() => setSelectedRecord(seg)}
                        className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                          isCurrent
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        <span className="font-bold">{seg.sourceName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                            isCurrent ? 'bg-white/20 text-white' : `${segMeta.badgeBg} ${segMeta.badgeText}`
                          }`}
                        >
                          WQI {seg.wqi} • {seg.qualityLabelTh}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 space-y-1.5 text-[11px] text-slate-500">
              <div className="flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                <span>
                  แหล่งข้อมูล: กรมควบคุมมลพิษ ({apiData?.resourceName || 'WQI'})
                  {formattedUpdatedDate ? ` • อัปเดต ${formattedUpdatedDate}` : ''}
                </span>
              </div>
              {apiData?.sourceUrl && (
                <a
                  href={apiData.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"
                >
                  <span>เปิดชุดข้อมูลต้นทาง pcd.gdcatalog.go.th</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      );
    }

    const summary = apiData?.summary || { total: 0, good: 0, fair: 0, poor: 0 };

    return (
      <div className="flex flex-col h-full overflow-hidden">
        {/* 3 Metric Cards matching MetricBanner.tsx */}
        <div className="grid grid-cols-3 gap-1.5 p-3 pb-2 shrink-0">
          {(['poor', 'fair', 'good'] as WqiRating[]).map((key) => {
            const meta = RATING_META[key];
            const active = selectedRatingFilter === key;
            const count = summary[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedRatingFilter((prev) => (prev === key ? 'all' : key))}
                className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                  active ? meta.activeBg : `${meta.cardBg} ${meta.cardBorder} text-slate-900`
                }`}
              >
                <div className="text-base font-extrabold leading-none">{count}</div>
                <div className={`text-[11px] font-bold mt-1 ${active ? 'text-white/90' : ''}`}>
                  {meta.labelTh}
                </div>
                <div
                  className={`text-[9px] font-semibold ${
                    active ? 'text-white/80' : 'text-slate-500'
                  }`}
                >
                  {meta.rangeTh}
                </div>
              </button>
            );
          })}
        </div>

        {/* Search & Reset */}
        <div className="px-3 pb-2.5 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาแม่น้ำ / แหล่งน้ำ..."
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
        </div>

        {/* Scrollable Water Quality Feed List */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {apiFetchState === 'loading' && !apiData ? (
            <div className="text-center py-10 text-xs text-slate-500">
              กำลังดึงข้อมูล WQI ล่าสุดจากกรมควบคุมมลพิษ...
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              ไม่พบแหล่งน้ำที่ตรงกับเงื่อนไขที่เลือก
            </div>
          ) : (
            filteredRecords.map((rec) => {
              const meta = RATING_META[rec.rating];
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => handleSelectRecord(rec)}
                  className="w-full text-left p-2.5 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 hover:border-slate-300 transition-all cursor-pointer group flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="text-xs font-extrabold text-slate-900 truncate">
                        {rec.sourceName}
                      </span>
                    </div>
                    {rec.riverMatchName && (
                      <div className="text-[10px] text-sky-700 font-semibold mt-0.5 pl-4 truncate">
                        {rec.riverMatchName}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-extrabold text-slate-900">
                      {rec.wqi}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                    >
                      {rec.qualityLabelTh}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700" />
                  </div>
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

      {/* Floating Top Navbar matching TelemetryNavbar */}
      <div className="absolute top-3 left-3 right-3 z-[600] flex items-center justify-between gap-2 bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-slate-200/90 px-2.5 sm:px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-200 transition-colors cursor-pointer shrink-0"
            title="กลับสู่แผนที่ระดับน้ำ"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">แผนที่ระดับน้ำ</span>
          </button>

          <div className="hidden sm:flex w-8 h-8 rounded-xl bg-blue-600/10 border border-blue-500/30 items-center justify-center shrink-0">
            <Waves className="w-4 h-4 text-blue-600" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                คุณภาพน้ำผิวดิน (WQI)
              </span>
              <button
                type="button"
                onClick={() => setIsApiModalOpen(true)}
                className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer shrink-0 ${apiBadge.bg}`}
                title="คลิกเพื่อดูรายละเอียด API กรมควบคุมมลพิษ"
              >
                <span className={`w-2 h-2 rounded-full ${apiBadge.dot}`} />
                <span>{apiBadge.label}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setIsApiModalOpen(true)}
              className={`sm:hidden inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold border cursor-pointer mt-0.5 max-w-full ${apiBadge.bg}`}
              title="คลิกเพื่อดูรายละเอียด API กรมควบคุมมลพิษ"
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${apiBadge.dot}`} />
              <span className="truncate">{apiBadge.shortLabel}</span>
            </button>
            <p className="text-[10px] text-slate-500 truncate hidden sm:block">
              กรมควบคุมมลพิษ (PCD)
              {apiData?.resourceName ? ` • ${apiData.resourceName}` : ''}
              {formattedUpdatedDate ? ` • อัปเดต ${formattedUpdatedDate}` : ''}
            </p>
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => fitThailandView(mapRef.current)}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
            title="ซูมดูประเทศไทยทั้งหมด"
            aria-label="ซูมดูประเทศไทยทั้งหมด"
          >
            <Compass className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => fetchWaterQualityData(true)}
            disabled={apiFetchState === 'loading'}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer disabled:opacity-50"
            title="รีเฟรชข้อมูล API"
            aria-label="รีเฟรชข้อมูล API"
          >
            <RefreshCw
              className={`w-4 h-4 ${apiFetchState === 'loading' ? 'animate-spin text-blue-600' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => setIsGuideModalOpen(true)}
            className="h-8 sm:h-9 px-2 sm:px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer shadow-sm"
            title="เกณฑ์ดัชนีคุณภาพน้ำ WQI"
          >
            <Info className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">เกณฑ์ WQI</span>
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {apiFetchState === 'error' && (
        <div className="absolute top-[70px] left-1/2 -translate-x-1/2 z-[650] bg-red-600 text-white px-4 py-2 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>ดึงข้อมูล คพ. ไม่สำเร็จ: {apiError}</span>
          <button
            type="button"
            onClick={() => fetchWaterQualityData(true)}
            className="underline ml-1 cursor-pointer"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* Desktop Left Side Panel */}
      <aside className="hidden sm:flex flex-col absolute top-[70px] left-3 bottom-3 w-[380px] z-[580] bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden">
        {renderPanelContent()}
      </aside>

      {/* Mobile Bottom Sheet */}
      <div className="sm:hidden absolute bottom-0 left-0 right-0 z-[600] bg-white/95 backdrop-blur-md rounded-t-3xl shadow-2xl border-t border-slate-200 overflow-hidden flex flex-col max-h-[72vh]">
        <button
          type="button"
          onClick={() => setIsMobileSheetExpanded((p) => !p)}
          aria-expanded={isMobileSheetExpanded}
          aria-label={isMobileSheetExpanded ? 'ย่อหน้าต่างรายละเอียด' : 'ขยายหน้าต่างรายละเอียด'}
          className="w-full px-4 pt-2 pb-2.5 flex flex-col items-center cursor-pointer shrink-0"
        >
          <div className="w-10 h-1 rounded-full bg-slate-300 mb-2" />
          <div className="w-full flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Waves className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="text-xs font-extrabold text-slate-900 truncate">
                {selectedRecord
                  ? `${selectedRecord.sourceName} (WQI ${selectedRecord.wqi})`
                  : `คุณภาพน้ำผิวดิน ${apiData?.summary.total || 0} แหล่งน้ำ`}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-extrabold">
                เสื่อมโทรม {apiData?.summary.poor || 0}
              </span>
              {isMobileSheetExpanded ? (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronUp className="w-4 h-4 text-slate-500" />
              )}
            </div>
          </div>
        </button>

        {isMobileSheetExpanded && (
          <div className="border-t border-slate-200 flex-1 overflow-hidden flex flex-col min-h-[42vh]">
            {renderPanelContent()}
          </div>
        )}
      </div>

      {/* API Status Details Modal */}
      {isApiModalOpen && (
        <div className="fixed inset-0 z-[1100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-400" />
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold">
                    สถานะ API กรมควบคุมมลพิษ (PCD)
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    ดึงข้อมูลสดจากศูนย์ข้อมูลเปิดภาครัฐ pcd.gdcatalog.go.th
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
                    PCD CKAN Open Data (/api/water-toxins)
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
                  <div className="text-slate-600 space-y-1">
                    <div>
                      ชุดข้อมูล: <strong>{apiData.resourceName}</strong>
                    </div>
                    <div>
                      จำนวนแหล่งน้ำที่ดึงได้: <strong>{apiData.summary.total} แหล่งน้ำ</strong>{' '}
                      (ค่าเฉลี่ย WQI: <strong>{apiData.summary.avgWqi ?? '-'}</strong>)
                    </div>
                    <div>
                      ความเร็วตอบสนอง: <strong>{clientLatencyMs} ms</strong> (Server:{' '}
                      {apiData.latencyMs} ms)
                    </div>
                    {formattedUpdatedDate && (
                      <div>
                        วันที่อัปเดตบนระบบ คพ.: <strong>{formattedUpdatedDate}</strong>
                      </div>
                    )}
                    {apiData.sourceUrl && (
                      <a
                        href={apiData.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold pt-1"
                      >
                        <span>ตรวจสอบหน้าชุดข้อมูลต้นทาง</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
                {apiError && <div className="text-red-600 font-semibold">{apiError}</div>}
              </div>

              <button
                type="button"
                onClick={() => fetchWaterQualityData(true)}
                disabled={apiFetchState === 'loading'}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 ${apiFetchState === 'loading' ? 'animate-spin' : ''}`}
                />
                <span>ดึงข้อมูลใหม่จาก คพ. ตอนนี้</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WQI Criteria Modal */}
      {isGuideModalOpen && (
        <div className="fixed inset-0 z-[1100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Waves className="w-5 h-5 text-sky-400" />
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold">
                    เกณฑ์ดัชนีคุณภาพน้ำผิวดิน (WQI)
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    มาตรฐานกรมควบคุมมลพิษ กระทรวงทรัพยากรธรรมชาติและสิ่งแวดล้อม
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsGuideModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-2.5 text-xs">
              {(['good', 'fair', 'poor'] as WqiRating[]).map((key) => {
                const meta = RATING_META[key];
                return (
                  <div
                    key={key}
                    className={`p-3 rounded-2xl border ${meta.cardBorder} ${meta.cardBg} flex items-center justify-between`}
                  >
                    <div>
                      <div className="font-extrabold text-slate-900">{meta.labelTh}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        {key === 'good'
                          ? 'แหล่งน้ำสะอาด เหมาะสมต่อการอุปโภค-บริโภคหลังผ่านการปรับปรุงคุณภาพทั่วไป'
                          : key === 'fair'
                          ? 'คุณภาพน้ำปานกลาง ใช้เพื่อการเกษตรและอุตสาหกรรมได้'
                          : 'คุณภาพน้ำเสื่อมโทรม ต้องผ่านการบำบัดเป็นพิเศษก่อนนำมาใช้'}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full font-extrabold shrink-0 ${meta.badgeBg} ${meta.badgeText}`}
                    >
                      {meta.rangeTh}
                    </span>
                  </div>
                );
              })}
              <p className="text-[11px] text-slate-500 pt-1 leading-relaxed">
                คำนวณจากพารามิเตอร์หลัก 5 ตัวของกรมควบคุมมลพิษ ได้แก่ ออกซิเจนละลายน้ำ (DO),
                ความสกปรกสารอินทรีย์ (BOD), แบคทีเรียโคลิฟอร์มทั้งหมด (TCB), ฟีคอลโคลิฟอร์ม (FCB)
                และแอมโมเนียไนโตรเจน (NH3-N)
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
