'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import L from 'leaflet';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import {
  TelemetryStation, 
  HighwayDisasterAlert, 
  SeverityLevel,
  DamReservoirInfo,
  FlashFloodAlert,
  EvacuationShelter,
  SHOW_STATIC_FLASH_FLOOD_ALERTS,
  SHOW_STATIC_HIGHWAY_ALERTS,
  SHOW_STATIC_GISTDA_FLOOD,
  SHOW_STATIC_SHELTERS,
} from '@/types/telemetry';
import { PRACHINBURI_CENTER, PRACHINBURI_DISTRICTS } from '@/data/prachinburi-locations';
import { THAILAND_PROVINCES, THAILAND_CENTER } from '@/data/thailand-provinces';
import prachinburiDistrictsGeoJson from '@/data/prachinburi-districts.json';
import { formatBangkokTime } from '@/lib/format/bangkok-time';
import { 
  Navigation, 
  Layers, 
  MapPin, 
  Grid, 
  Check, 
  Satellite, 
  Activity, 
  Waves, 
  CloudRain, 
  Car, 
  ShieldCheck, 
  Eye, 
  EyeOff,
  Mountain,
  Home,
  Gauge,
  CloudLightning,
  CloudSun,
  ChevronDown,
  ChevronUp,
  Droplets,
  X,
  ExternalLink,
  Map as MapIcon,
} from 'lucide-react';
import { RadarAnimationPlayer } from './RadarAnimationPlayer';
import { fetchRainRadarFrames } from '@/lib/weather-service';
import { RadarFrameInfo } from '@/types/weather';
import { BkkRoadFloodSensor, BkkSensorStatus } from '@/types/bkk-road-flood';

const DynamicTelemetryMap3D = dynamic(
  () => import('./TelemetryMap3D').then((m) => m.TelemetryMap3D),
  {
    ssr: false,
    loading: () => (
      <div className="absolute inset-0 z-[900] bg-slate-900/95 flex flex-col items-center justify-center gap-3 text-white">
        <div className="w-9 h-9 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-semibold tracking-wide">กำลังโหลดแบบจำลองภูมิประเทศ 3 มิติ...</p>
        <span className="text-xs text-slate-400">ประมวลผลข้อมูลความสูงระดับดิจิทัลและดาวเทียม</span>
      </div>
    ),
  }
);

interface TelemetryMapProps {
  stations: TelemetryStation[];
  highwayAlerts: HighwayDisasterAlert[];
  gistdaGeoJson: GeoJSON.FeatureCollection | null;
  dams?: DamReservoirInfo[];
  flashFloodAlerts?: FlashFloodAlert[];
  shelters?: EvacuationShelter[];
  bmaRoadSensors?: BkkRoadFloodSensor[];
  selectedStation: TelemetryStation | null;
  selectedHighwayAlert: HighwayDisasterAlert | null;
  selectedDam?: DamReservoirInfo | null;
  selectedFlashFlood?: FlashFloodAlert | null;
  selectedShelter?: EvacuationShelter | null;
  onSelectStation: (station: TelemetryStation | null) => void;
  onSelectHighwayAlert: (alert: HighwayDisasterAlert | null) => void;
  onSelectDam?: (dam: DamReservoirInfo | null) => void;
  onSelectFlashFlood?: (flashFlood: FlashFloodAlert | null) => void;
  onSelectShelter?: (shelter: EvacuationShelter | null) => void;
  selectedDistrict: string;
  selectedProvince?: string;
  searchQuery?: string;
  isFilterPanelOpen?: boolean;
  onOpenWeatherModal?: () => void;
  onOpenToxinMode?: () => void;
  isBottomSheetExpanded?: boolean;
}

const severityColors: Record<SeverityLevel, { hex: string; border: string; label: string }> = {
  red: { hex: '#ef4444', border: '#b91c1c', label: 'วิกฤต/ล้นตลิ่ง' },
  orange: { hex: '#f97316', border: '#c2410c', label: 'เตือนภัย/เฝ้าระวังสูง' },
  yellow: { hex: '#eab308', border: '#a16207', label: 'เฝ้าระวัง' },
  green: { hex: '#10b981', border: '#047857', label: 'ระดับน้ำปกติ' },
};

export const TelemetryMap: React.FC<TelemetryMapProps> = ({
  stations,
  highwayAlerts,
  gistdaGeoJson,
  dams = [],
  flashFloodAlerts = [],
  shelters = [],
  bmaRoadSensors = [],
  selectedStation,
  selectedHighwayAlert,
  selectedDam,
  selectedFlashFlood,
  selectedShelter,
  onSelectStation,
  onSelectHighwayAlert,
  onSelectDam,
  onSelectFlashFlood,
  onSelectShelter,
  selectedDistrict,
  selectedProvince = 'all',
  searchQuery = '',
  isFilterPanelOpen = false,
  onOpenWeatherModal,
  onOpenToxinMode,
  isBottomSheetExpanded = false,
}) => {
  const [mapType, setMapType] = useState<'street' | 'satellite'>('street');
  const [isMapReady, setIsMapReady] = useState<boolean>(false);
  const [showBoundaries, setShowBoundaries] = useState<boolean>(true);
  const [showGistdaLayer, setShowGistdaLayer] = useState<boolean>(true);
  const [gistdaOpacity, setGistdaOpacity] = useState<number>(0.35);
  const [showRoadAlerts, setShowRoadAlerts] = useState<boolean>(true);
  const [internalBmaRoadSensors, setInternalBmaRoadSensors] = useState<BkkRoadFloodSensor[]>(bmaRoadSensors);
  const [showBmaRoadFloods, setShowBmaRoadFloods] = useState<boolean>(true);
  const [showDams, setShowDams] = useState<boolean>(true);
  const [showFlashFloods, setShowFlashFloods] = useState<boolean>(true);
  const [showShelters, setShowShelters] = useState<boolean>(true);
  const [showRainRadar, setShowRainRadar] = useState<boolean>(false);
  const [radarFrames, setRadarFrames] = useState<RadarFrameInfo[]>([]);
  const [currentRadarIndex, setCurrentRadarIndex] = useState<number>(0);
  const [isRadarPlaying, setIsRadarPlaying] = useState<boolean>(false);
  const [radarHost, setRadarHost] = useState<string>('https://tilecache.rainviewer.com');
  const [isRadarLoading, setIsRadarLoading] = useState<boolean>(false);
  const [radarError, setRadarError] = useState<string | null>(null);
  const [radarRetryKey, setRadarRetryKey] = useState<number>(0);
  const [isLayersOpen, setIsLayersOpen] = useState<boolean>(false);
  const [isLegendOpen, setIsLegendOpen] = useState<boolean>(false);
  const [currentZoom, setCurrentZoom] = useState<number>(selectedProvince === 'all' ? THAILAND_CENTER.zoom : 11);
  useEffect(() => { if (isBottomSheetExpanded || isFilterPanelOpen) { setIsLayersOpen(false); setIsLegendOpen(false); } }, [isBottomSheetExpanded, isFilterPanelOpen]);
  useEffect(() => {
    if (!isLayersOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLayersOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLayersOpen]);

  // 3D Terrain Map View State
  const [mapViewMode, setMapViewMode] = useState<'2d' | '3d'>('2d');
  const [center3D, setCenter3D] = useState<[number, number]>([101.5, 14.05]);
  const [zoom3D, setZoom3D] = useState<number>(8.5);

  const handleToggle3D = () => {
    if (mapInstanceRef.current) {
      const center = mapInstanceRef.current.getCenter();
      const zoom = mapInstanceRef.current.getZoom();
      setCenter3D([center.lng, center.lat]);
      setZoom3D(zoom);
    }
    setMapViewMode('3d');
  };

  const handleClose3D = () => {
    setMapViewMode('2d');
    if (mapInstanceRef.current && center3D) {
      const targetZoom = Math.min(Math.max(Math.round(zoom3D), 5), 18);
      mapInstanceRef.current.setView([center3D[1], center3D[0]], targetZoom);
      mapInstanceRef.current.invalidateSize({ pan: false });
      if (tileLayerRef.current) {
        tileLayerRef.current.redraw();
      }
    }
  };

  // Ensure Leaflet recalculates dimensions and redraws tiles whenever returning to 2D
  useEffect(() => {
    if (mapViewMode === '2d' && mapInstanceRef.current) {
      const map = mapInstanceRef.current;
      map.invalidateSize({ pan: false });
      if (tileLayerRef.current) {
        tileLayerRef.current.redraw();
      }
      const t1 = setTimeout(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize({ pan: false });
          if (tileLayerRef.current) {
            tileLayerRef.current.redraw();
          }
        }
      }, 60);
      const t2 = setTimeout(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize({ pan: false });
        }
      }, 250);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [mapViewMode]);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const geojsonLayerRef = useRef<L.GeoJSON | null>(null);
  const gistdaLayerRef = useRef<L.GeoJSON | null>(null);
  const labelsLayerRef = useRef<L.LayerGroup | null>(null);
  const stationsLayerRef = useRef<L.MarkerClusterGroup | null>(null);
  const highwaysLayerRef = useRef<L.LayerGroup | null>(null);
  const bmaRoadFloodsLayerRef = useRef<L.MarkerClusterGroup | null>(null);
  const damsLayerRef = useRef<L.LayerGroup | null>(null);
  const flashFloodsLayerRef = useRef<L.LayerGroup | null>(null);
  const sheltersLayerRef = useRef<L.LayerGroup | null>(null);
  const radarTileLayerRef = useRef<L.TileLayer | null>(null);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    let isMounted = true;

    const initMap = async () => {
      if (typeof window !== 'undefined') {
        (window as any).L = L;
        try {
          if (!L.markerClusterGroup) {
            await import('leaflet.markercluster');
          }
        } catch (err) {
          console.error('Failed to load leaflet.markercluster:', err);
        }
      }

      if (!isMounted || !mapContainerRef.current || mapInstanceRef.current) return;

      const initialCenter: [number, number] = selectedProvince === 'bangkok'
        ? [13.7563, 100.5018]
        : selectedProvince === 'all'
        ? [THAILAND_CENTER.lat, THAILAND_CENTER.lng]
        : (() => {
            const prov = THAILAND_PROVINCES.find((p) => p.id === selectedProvince);
            return prov ? [prov.lat, prov.lng] : [13.7563, 100.5018];
          })();
      const initialZoom = selectedProvince === 'bangkok' ? 11 : selectedProvince === 'all' ? THAILAND_CENTER.zoom : 11;

      const map = L.map(mapContainerRef.current, {
        center: initialCenter,
        zoom: initialZoom,
        zoomControl: false,
        attributionControl: true,
      });

      const initialTile = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> | HII ThaiWater & GISTDA',
          subdomains: ['a', 'b', 'c'],
          maxZoom: 19,
          keepBuffer: 4,
          updateWhenZooming: false,
          updateWhenIdle: true,
        }
      ).addTo(map);

      tileLayerRef.current = initialTile;
      geojsonLayerRef.current = L.geoJSON().addTo(map);
      gistdaLayerRef.current = L.geoJSON().addTo(map);
      labelsLayerRef.current = L.layerGroup().addTo(map);

      // Dedicated pane for dam dots strictly below station clusters (markerPane = 600)
      const damsPane = map.createPane('damsPane');
      damsPane.style.zIndex = '550';
      damsPane.classList.add('leaflet-dams-pane');

      if (typeof L.markerClusterGroup === 'function') {
        stationsLayerRef.current = L.markerClusterGroup({
          maxClusterRadius: 44,
          spiderfyOnMaxZoom: true,
          showCoverageOnHover: false,
          zoomToBoundsOnClick: true,
          iconCreateFunction: (cluster) => {
            const markers = cluster.getAllChildMarkers();
            const total = markers.length;
            let criticalCount = 0;
            let warningCount = 0;
            let cautionCount = 0;

            for (const m of markers) {
              const sev = (m as any).__severity;
              if (sev === 'red') criticalCount++;
              else if (sev === 'orange') warningCount++;
              else if (sev === 'yellow') cautionCount++;
            }

            const criticalRatio = total > 0 ? criticalCount / total : 0;
            const highRatio = total > 0 ? (criticalCount + warningCount) / total : 0;
            const cautionRatio = total > 0 ? cautionCount / total : 0;

            let badgeCls = 'bg-emerald-600 ring-2 ring-emerald-200 text-white';
            let cornerDot = '';

            if (criticalRatio >= 0.2 || (total <= 5 && criticalCount >= 1)) {
              badgeCls = 'bg-red-600 ring-2 ring-red-300 text-white';
            } else if (highRatio >= 0.25 || (total <= 5 && warningCount >= 1)) {
              badgeCls = 'bg-orange-500 ring-2 ring-orange-200 text-white';
              if (criticalCount > 0) {
                cornerDot = `<span class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-600 border border-white" title="มีจุดวิกฤต ${criticalCount} จุด"></span>`;
              }
            } else if (cautionRatio >= 0.3) {
              badgeCls = 'bg-amber-500 ring-2 ring-amber-200 text-white';
              if (criticalCount > 0) {
                cornerDot = `<span class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-600 border border-white" title="มีจุดวิกฤต ${criticalCount} จุด"></span>`;
              }
            } else {
              if (criticalCount > 0) {
                badgeCls = 'bg-emerald-600 ring-2 ring-red-400 text-white';
                cornerDot = `<span class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-600 border border-white" title="มีจุดวิกฤต ${criticalCount} จุด จาก ${total} จุด"></span>`;
              } else if (warningCount > 0) {
                badgeCls = 'bg-emerald-600 ring-2 ring-orange-300 text-white';
                cornerDot = `<span class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-orange-500 border border-white" title="มีจุดเฝ้าระวังสูง ${warningCount} จุด จาก ${total} จุด"></span>`;
              }
            }

            const html = `
              <div class="relative flex items-center justify-center gap-1 min-w-[40px] h-9 px-2 rounded-full shadow-md font-bold text-xs tabular-nums ${badgeCls} transition-transform hover:scale-105" title="วิกฤต ${criticalCount} • น้ำมาก ${warningCount} • น้ำน้อย ${cautionCount} จาก ${total} จุด">
                <svg class="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15a4.5 4.5 0 009 0 4.5 4.5 0 019 0m-18-6a4.5 4.5 0 009 0 4.5 4.5 0 019 0" />
                </svg>
                <span>${total}</span>
                ${cornerDot}
              </div>
            `;

            return L.divIcon({
              html,
              className: 'telemetry-station-cluster-icon',
              iconSize: [total >= 100 ? 48 : 42, 36],
              iconAnchor: [total >= 100 ? 24 : 21, 18],
            });
          },
        }).addTo(map);
      } else {
        console.warn('markerClusterGroup not available, falling back to layerGroup');
        stationsLayerRef.current = L.layerGroup() as any;
      }

      highwaysLayerRef.current = L.layerGroup().addTo(map);
      if (typeof L.markerClusterGroup === 'function') {
        bmaRoadFloodsLayerRef.current = L.markerClusterGroup({
          maxClusterRadius: 40,
          spiderfyOnMaxZoom: true,
          showCoverageOnHover: false,
          zoomToBoundsOnClick: true,
          iconCreateFunction: (cluster) => {
            const markers = cluster.getAllChildMarkers();
            const total = markers.length;
            let criticalCount = 0;
            let warningCount = 0;

            for (const m of markers) {
              const st = (m as any).__sensorStatus;
              const depth = (m as any).__waterDepth;
              if (st === 'critical' || depth > 10) criticalCount++;
              else if (st === 'warning' || depth > 5) warningCount++;
            }

            const criticalRatio = total > 0 ? criticalCount / total : 0;
            const highRatio = total > 0 ? (criticalCount + warningCount) / total : 0;
            let badgeCls = 'bg-blue-600 ring-2 ring-blue-200 text-white';
            let cornerDot = '';

            if (criticalRatio >= 0.2 || (total <= 5 && criticalCount >= 1)) {
              badgeCls = 'bg-red-600 ring-2 ring-red-300 text-white';
            } else if (highRatio >= 0.25 || (total <= 5 && warningCount >= 1)) {
              badgeCls = 'bg-amber-500 ring-2 ring-amber-200 text-white';
              if (criticalCount > 0) {
                cornerDot = `<span class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-600 border border-white"></span>`;
              }
            } else if (criticalCount > 0) {
              badgeCls = 'bg-blue-600 ring-2 ring-red-400 text-white';
              cornerDot = `<span class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-600 border border-white"></span>`;
            } else if (warningCount > 0) {
              badgeCls = 'bg-blue-600 ring-2 ring-amber-300 text-white';
              cornerDot = `<span class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-500 border border-white"></span>`;
            }

            const html = `
              <div class="relative flex items-center justify-center gap-1 min-w-[40px] h-9 px-2 rounded-full shadow-md font-bold text-xs tabular-nums ${badgeCls} transition-transform hover:scale-105" title="เซนเซอร์ถนน กทม. ${total} จุด (วิกฤต ${criticalCount} • เตือนภัย ${warningCount})">
                <svg class="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.948c0-.621-.504-1.125-1.125-1.125H4.125C3.504 5.5 3 6.004 3 6.625v8.25"/></svg>
                <span>${total}</span>
                ${cornerDot}
              </div>
            `;

            return L.divIcon({
              html,
              className: 'bma-road-cluster-icon',
              iconSize: [total >= 100 ? 48 : 42, 36],
              iconAnchor: [total >= 100 ? 24 : 21, 18],
            });
          },
        }).addTo(map);
      } else {
        bmaRoadFloodsLayerRef.current = L.layerGroup() as any;
        bmaRoadFloodsLayerRef.current!.addTo(map);
      }
      damsLayerRef.current = L.layerGroup().addTo(map);
      flashFloodsLayerRef.current = L.layerGroup().addTo(map);
      sheltersLayerRef.current = L.layerGroup().addTo(map);

      // Global Leaflet popupopen event listener to wire detail drawer buttons reliably
      const handlePopupOpen = (e: L.PopupEvent) => {
        const popupEl = e.popup.getElement();
        if (!popupEl) return;

        // Station button
        const stationBtn = popupEl.querySelector('[data-action="open-station-detail"]') as HTMLElement | null;
        if (stationBtn) {
          const id = stationBtn.getAttribute('data-station-id');
          const trigger = (ev: Event) => {
            if (ev) {
              ev.preventDefault();
              ev.stopPropagation();
            }
            if (id) {
              (window as any).__openTelemetryStationById?.(id);
              window.dispatchEvent(new CustomEvent('open-telemetry-drawer', { detail: { type: 'station', id } }));
            }
          };
          stationBtn.onclick = trigger;
          stationBtn.ontouchend = trigger;
          stationBtn.onpointerdown = trigger;
        }

        // Highway button
        const highwayBtn = popupEl.querySelector('[data-action="open-highway-detail"]') as HTMLElement | null;
        if (highwayBtn) {
          const id = highwayBtn.getAttribute('data-highway-id');
          const trigger = (ev: Event) => {
            if (ev) {
              ev.preventDefault();
              ev.stopPropagation();
            }
            if (id) {
              (window as any).__openTelemetryHighwayById?.(id);
              window.dispatchEvent(new CustomEvent('open-telemetry-drawer', { detail: { type: 'highway', id } }));
            }
          };
          highwayBtn.onclick = trigger;
          highwayBtn.ontouchend = trigger;
          highwayBtn.onpointerdown = trigger;
        }

        // Dam button
        const damBtn = popupEl.querySelector('[data-action="open-dam-detail"]') as HTMLElement | null;
        if (damBtn) {
          const id = damBtn.getAttribute('data-dam-id');
          const trigger = (ev: Event) => {
            if (ev) {
              ev.preventDefault();
              ev.stopPropagation();
            }
            if (id) {
              (window as any).__openTelemetryDamById?.(id);
              window.dispatchEvent(new CustomEvent('open-telemetry-drawer', { detail: { type: 'dam', id } }));
            }
          };
          damBtn.onclick = trigger;
          damBtn.ontouchend = trigger;
          damBtn.onpointerdown = trigger;
        }

        // Flash flood button
        const flashBtn = popupEl.querySelector('[data-action="open-flash-detail"]') as HTMLElement | null;
        if (flashBtn) {
          const id = flashBtn.getAttribute('data-flash-id');
          const trigger = (ev: Event) => {
            if (ev) {
              ev.preventDefault();
              ev.stopPropagation();
            }
            if (id) {
              (window as any).__openTelemetryFlashById?.(id);
              window.dispatchEvent(new CustomEvent('open-telemetry-drawer', { detail: { type: 'flashFlood', id } }));
            }
          };
          flashBtn.onclick = trigger;
          flashBtn.ontouchend = trigger;
          flashBtn.onpointerdown = trigger;
        }

        // Shelter button
        const shelterBtn = popupEl.querySelector('[data-action="open-shelter-detail"]') as HTMLElement | null;
        if (shelterBtn) {
          const id = shelterBtn.getAttribute('data-shelter-id');
          const trigger = (ev: Event) => {
            if (ev) {
              ev.preventDefault();
              ev.stopPropagation();
            }
            if (id) {
              (window as any).__openTelemetryShelterById?.(id);
              window.dispatchEvent(new CustomEvent('open-telemetry-drawer', { detail: { type: 'shelter', id } }));
            }
          };
          shelterBtn.onclick = trigger;
          shelterBtn.ontouchend = trigger;
          shelterBtn.onpointerdown = trigger;
        }
      };

      map.on('popupopen', handlePopupOpen);
      map.on('zoomend', () => {
        setCurrentZoom(map.getZoom());
      });
      setCurrentZoom(map.getZoom());
      mapInstanceRef.current = map;
      if (isMounted) {
        setIsMapReady(true);
      }
    };

    initMap();

    return () => {
      isMounted = false;
      setIsMapReady(false);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch Base Map Tile (OpenStreetMap vs Esri Satellite)
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    if (mapType === 'satellite') {
      tileLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution:
            '&copy; <a href="https://www.esri.com" target="_blank">Esri</a>, Maxar, Earthstar Geographics',
          maxZoom: 19,
          keepBuffer: 4,
          updateWhenZooming: false,
          updateWhenIdle: true,
        }
      ).addTo(map);
    } else {
      tileLayerRef.current = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors',
          subdomains: ['a', 'b', 'c'],
          maxZoom: 19,
          keepBuffer: 4,
          updateWhenZooming: false,
          updateWhenIdle: true,
        }
      ).addTo(map);
    }
  }, [mapType, isMapReady]);

  const handleCloseRainRadar = () => {
    setShowRainRadar(false);
    setIsRadarPlaying(false);
    setRadarError(null);
  };

  // Live Rain Radar Frames Fetch
  useEffect(() => {
    if (!showRainRadar) {
      setIsRadarPlaying(false);
      setIsRadarLoading(false);
      setRadarError(null);
      return;
    }

    let isMounted = true;
    setIsRadarLoading(true);
    setRadarError(null);

    fetchRainRadarFrames().then(({ host, frames, error }) => {
      if (!isMounted) return;
      setIsRadarLoading(false);
      setRadarHost(host);
      setRadarFrames(frames);

      if (frames.length > 0) {
        setCurrentRadarIndex(frames.length - 1);
        setRadarError(null);
      } else {
        setRadarError(error || 'ไม่พบข้อมูลภาพเรดาร์ในขณะนี้');
      }
    });

    return () => {
      isMounted = false;
    };
  }, [showRainRadar, radarRetryKey]);

  // Rain Radar Animation Loop Timer
  useEffect(() => {
    if (!isRadarPlaying || radarFrames.length === 0 || mapViewMode !== '2d') return;

    const interval = setInterval(() => {
      setCurrentRadarIndex((prev) => (prev + 1) % radarFrames.length);
    }, 850);

    return () => clearInterval(interval);
  }, [isRadarPlaying, radarFrames.length, mapViewMode]);

  // Create/Update/Remove Radar Tile Layer from a single effect to avoid duplicate loads
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!showRainRadar || radarFrames.length === 0) {
      if (radarTileLayerRef.current) {
        map.removeLayer(radarTileLayerRef.current);
        radarTileLayerRef.current = null;
      }
      return;
    }

    const safeIdx = Math.min(Math.max(currentRadarIndex, 0), radarFrames.length - 1);
    const activeFrame = radarFrames[safeIdx];
    if (!activeFrame) return;

    const tileUrl = `${radarHost}${activeFrame.path}/256/{z}/{x}/{y}/2/1_1.png`;
    if (radarTileLayerRef.current) {
      radarTileLayerRef.current.setUrl(tileUrl);
    } else {
      radarTileLayerRef.current = L.tileLayer(tileUrl, {
        opacity: 0.7,
        zIndex: 350,
        maxNativeZoom: 7,
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.rainviewer.com" target="_blank">RainViewer</a> (ข้อมูลเสริม)',
      }).addTo(map);
    }
  }, [currentRadarIndex, radarFrames, showRainRadar, radarHost, isMapReady]);



  // District Boundaries Layer
  useEffect(() => {
    if (!geojsonLayerRef.current || !labelsLayerRef.current || !mapInstanceRef.current) return;

    geojsonLayerRef.current.clearLayers();
    labelsLayerRef.current.clearLayers();

    if (!showBoundaries || (selectedProvince && selectedProvince !== 'prachinburi')) return;

    if (prachinburiDistrictsGeoJson) {
      geojsonLayerRef.current.addData(prachinburiDistrictsGeoJson as any);
      geojsonLayerRef.current.setStyle((feature: any) => {
        const districtName = feature?.properties?.name || '';
        const isSelected = selectedDistrict !== 'all' && districtName.includes(selectedDistrict);

        return {
          color: isSelected ? '#2563eb' : '#0284c7',
          weight: isSelected ? 3 : 1.75,
          opacity: 0.85,
          fillColor: isSelected ? '#3b82f6' : '#0284c7',
          fillOpacity: isSelected ? 0.14 : 0.04,
          dashArray: isSelected ? undefined : '5, 5',
        };
      });
    }
  }, [showBoundaries, selectedDistrict, selectedProvince, isMapReady]);

  // GISTDA Satellite Flood Extent Layer
  useEffect(() => {
    if (!gistdaLayerRef.current || !mapInstanceRef.current) return;

    gistdaLayerRef.current.clearLayers();

    if (!showGistdaLayer || !gistdaGeoJson || !SHOW_STATIC_GISTDA_FLOOD) return;

    gistdaLayerRef.current.addData(gistdaGeoJson as any);
    gistdaLayerRef.current.setStyle((feature: any) => {
      const sev = feature?.properties?.severity || 'red';
      const color = sev === 'red' ? '#dc2626' : '#ea580c';

      return {
        color: color,
        weight: 2,
        opacity: 0.9,
        fillColor: color,
        fillOpacity: gistdaOpacity,
        dashArray: '3, 6',
      };
    });
  }, [showGistdaLayer, gistdaGeoJson, gistdaOpacity, isMapReady]);

  // Telemetry Stations Layer (HII / RID / TMD) - Modern Clustered & Sleek Capsule Pins
  useEffect(() => {
    if (!stationsLayerRef.current || !mapInstanceRef.current) return;

    stationsLayerRef.current.clearLayers();

    const mainStations = stations.filter(
      (s) => !s.id.startsWith('bma-road-') && s.source_agency !== 'BMA DDS'
    );

    const markers: L.Marker[] = [];

    mainStations.forEach((station) => {
      const col = severityColors[station.severity] || severityColors.yellow;
      const isSelected = selectedStation?.id === station.id;
      const isWater = station.station_type === 'water_level';
      const isRoad = station.station_type === 'highway_flood';

      const iconSvg = isWater 
        ? '<svg class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918"/></svg>'
        : isRoad
        ? '<svg class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.948c0-.621-.504-1.125-1.125-1.125H4.125C3.504 5.5 3 6.004 3 6.625v8.25"/></svg>'
        : '<svg class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15a4.5 4.5 0 004.5 4.5H18a3.75 3.75 0 001.332-7.257 3 3 0 00-3.758-3.848 5.25 5.25 0 00-10.233 2.33A4.502 4.502 0 002.25 15z"/></svg>';

      // Compact dot when zoomed out far (zoom < 10) to avoid overlapping labels; full capsule when zoomed in
      const isCompact = currentZoom < 10 && !isSelected;
      const markerHtml = isCompact
        ? `<div class="w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm cursor-pointer hover:scale-125 transition-transform" style="background-color: ${col.hex};" title="${station.station_code} - ${station.name_th}"></div>`
        : `
        <div class="relative flex flex-col items-center cursor-pointer group transition-transform ${isSelected ? 'scale-110' : 'hover:scale-105'}">
          <div class="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-white shadow-xs border border-white/60" style="background-color: ${col.hex};">
            <div class="w-3 h-3 flex items-center justify-center flex-shrink-0">
              ${iconSvg}
            </div>
            <span class="text-[10px] font-bold tracking-tight text-white leading-none whitespace-nowrap">
              ${station.station_code}
            </span>
          </div>
          <div class="w-1.5 h-1.5 -mt-0.5 rotate-45" style="background-color: ${col.hex};"></div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'telemetry-station-pin',
        html: markerHtml,
        iconSize: isCompact ? [14, 14] : [68, 28],
        iconAnchor: isCompact ? [7, 7] : [34, 26],
      });

      const marker = L.marker([station.latitude, station.longitude], {
        icon: customIcon,
      });

      (marker as any).__severity = station.severity;

      // Lazy Popup creation on click
      marker.bindPopup(() => {
        const typeLabel = isWater ? 'สถานีวัดระดับน้ำ' : isRoad ? 'จุดน้ำท่วมผิวทาง' : 'สถานีวัดฝน';
        const isLowWater = isWater && (station.water_condition === 'low' || station.water_condition === 'critical_low');
        const statusTint: Record<SeverityLevel, { bg: string; border: string; text: string; bar: string }> = {
          red: { bg: '#fef2f2', border: '#fecaca', text: '#991b1b', bar: '#ef4444' },
          orange: { bg: '#fff7ed', border: '#fed7aa', text: '#9a3412', bar: '#f97316' },
          yellow: { bg: '#fefce8', border: '#fef08a', text: '#854d0e', bar: '#eab308' },
          green: { bg: '#ecfdf5', border: '#a7f3d0', text: '#065f46', bar: '#10b981' },
        };
        const tint = isLowWater
          ? { bg: '#fffbeb', border: '#fde68a', text: '#92400e', bar: '#d97706' }
          : statusTint[station.severity] || statusTint.yellow;

        const hasWater = station.water_level_m_msl !== undefined && station.water_level_m_msl !== null;
        const hasDiff = hasWater && station.diff_from_bank !== undefined && station.diff_from_bank !== null;
        const hasCapacity = isWater && station.capacity_percentage !== undefined && station.capacity_percentage !== null && Number.isFinite(station.capacity_percentage) && station.capacity_percentage >= 0;
        const hasRain = !hasWater && station.rain_24h_mm !== undefined && station.rain_24h_mm !== null;
        const hasRoadDepth = isRoad && station.water_depth_cm !== undefined && station.water_depth_cm !== null;

        const trendHtml = (() => {
          if (!isWater || !station.trend) return '';
          if (station.trend === 'rising') {
            const absM = station.trend_delta_m !== undefined ? Math.abs(station.trend_delta_m) : 0;
            if (absM >= 2) {
              return `<span class="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded-md tabular-nums" title="ค่ากระโดดจากรอบก่อนหน้า อาจเกิดจากเซ็นเซอร์หรือการรีเซ็ตฐาน">↗ +${absM.toFixed(2)} ม.*</span>`;
            }
            const label = absM >= 1 ? `${absM.toFixed(2)} ม.` : absM > 0 ? `${Math.round(absM * 100)} ซม.` : '';
            return `<span class="inline-flex items-center gap-0.5 text-[10px] font-semibold text-orange-700 bg-orange-100/80 px-1.5 py-0.5 rounded-md tabular-nums">↗ ขึ้น${label ? ` ${label}` : ''}</span>`;
          }
          if (station.trend === 'falling') {
            const absM = station.trend_delta_m !== undefined ? Math.abs(station.trend_delta_m) : 0;
            if (absM >= 2) {
              return `<span class="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded-md tabular-nums" title="ค่ากระโดดจากรอบก่อนหน้า อาจเกิดจากเซ็นเซอร์หรือการรีเซ็ตฐาน">↘ -${absM.toFixed(2)} ม.*</span>`;
            }
            const label = absM >= 1 ? `${absM.toFixed(2)} ม.` : absM > 0 ? `${Math.round(absM * 100)} ซม.` : '';
            return `<span class="inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-700 bg-sky-100/80 px-1.5 py-0.5 rounded-md tabular-nums">↘ ลดลง${label ? ` ${label}` : ''}</span>`;
          }
          return `<span class="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-600 bg-white/80 px-1.5 py-0.5 rounded-md border border-slate-200/70">→ ทรงตัว</span>`;
        })();

        const capacityPct = hasCapacity ? station.capacity_percentage! : 0;
        const barWidth = Math.min(Math.max(capacityPct, 0), 100);
        const gaugeHtml = hasCapacity
          ? `
            <div class="mt-1.5 pt-1.5 border-t" style="border-color: ${tint.border};">
              <div class="flex items-center justify-between gap-2 text-[10px] mb-1">
                <span class="text-slate-600 font-medium">ความจุลำน้ำ</span>
                <span class="font-bold tabular-nums" style="color: ${tint.text}">${capacityPct.toFixed(0)}%</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-white/90 overflow-hidden border border-black/5">
                <div class="h-full rounded-full transition-all" style="width: ${barWidth}%; background-color: ${tint.bar};"></div>
              </div>
            </div>
          `
          : '';

        const waterSublineHtml = hasWater
          ? `
            <div class="mt-1 flex items-center justify-between gap-1.5 flex-wrap">
              <span class="text-[10px] text-slate-500 tabular-nums" title="เมตรเหนือระดับน้ำทะเลปานกลาง">
                ${station.water_level_m_msl} ม.รทก.${station.bank_level_m_msl !== undefined ? ` (ตลิ่ง ${station.bank_level_m_msl} ม.)` : ''}
              </span>
              ${trendHtml}
            </div>
          `
          : '';

        const datumNoteHtml = station.datum_note
          ? `<div class="mt-1.5 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-[10px] text-slate-600 leading-snug truncate" title="${station.datum_note}">ⓘ ${station.datum_note}</div>`
          : '';

        const isRiverDuplicate = Boolean(
          station.river_name && station.name_th && station.name_th.includes(station.river_name.trim())
        );
        const riverSubtitleHtml = isWater && station.river_name && station.river_name !== station.basin_name && !isRiverDuplicate
          ? `<div class="text-[10px] text-slate-500 mt-0.5 truncate">${station.river_name}</div>`
          : '';

        const metricHtml = hasWater
          ? hasDiff
            ? `
              <div class="text-[10px] font-medium text-slate-500 leading-tight mb-0.5">${station.diff_from_bank! > 0 ? 'สูงกว่าตลิ่ง' : 'ต่ำกว่าตลิ่ง'}</div>
              <div class="flex items-baseline gap-1 leading-none">
                <span class="text-[19px] font-extrabold tracking-tight tabular-nums" style="color: ${tint.text}">${Math.abs(station.diff_from_bank!).toFixed(2)}</span>
                <span class="text-[10px] font-semibold" style="color: ${tint.text}">ม.</span>
              </div>
            `
            : `
              <div class="flex items-baseline gap-1 leading-none">
                <span class="text-[19px] font-extrabold tracking-tight tabular-nums" style="color: ${tint.text}">${station.water_level_m_msl}</span>
                <span class="text-[10px] font-semibold" style="color: ${tint.text}" title="เมตรเหนือระดับน้ำทะเลปานกลาง">ม.รทก.</span>
              </div>
              <div class="text-[10px] text-slate-500 mt-0.5">ระดับตลิ่ง ${station.bank_level_m_msl ?? '-'} ม.</div>
            `
          : hasRoadDepth
          ? `
            <div class="flex items-baseline gap-1 leading-none">
              <span class="text-[19px] font-extrabold tracking-tight tabular-nums" style="color: ${tint.text}">${station.water_depth_cm}</span>
              <span class="text-[10px] font-semibold" style="color: ${tint.text}">ซม.</span>
            </div>
            <div class="text-[10px] text-slate-500 mt-0.5">${station.passable_for_vehicles ? 'สัญจรได้' : 'ห้ามรถเล็กผ่าน'}</div>
          `
          : hasRain
          ? `
            <div class="flex items-baseline gap-1 leading-none">
              <span class="text-[19px] font-extrabold tracking-tight tabular-nums" style="color: ${tint.text}">${station.rain_24h_mm}</span>
              <span class="text-[10px] font-semibold" style="color: ${tint.text}">มม.</span>
            </div>
            <div class="text-[10px] text-slate-500 mt-0.5">ปริมาณฝนสะสม 24 ชม.</div>
          `
          : `<div class="text-xs font-semibold" style="color: ${tint.text}">${isRoad ? 'ไม่มีข้อมูลสด' : station.severity_label}</div>`;

        const dataStatusBadge =
          station.data_status === 'LIVE'
            ? { label: 'สด', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
            : station.data_status === 'STALE'
            ? { label: 'ล่าช้า', cls: 'bg-amber-50 text-amber-700 border-amber-200' }
            : station.data_status === 'STATIC'
            ? { label: 'อ้างอิง', cls: 'bg-sky-50 text-sky-700 border-sky-200' }
            : { label: 'ออฟไลน์', cls: 'bg-slate-100 text-slate-600 border-slate-200' };

        const timeText = station.data_status === 'LIVE' && station.observed_at
          ? (() => {
              try {
                const d = new Date(station.observed_at);
                if (isNaN(d.getTime())) return station.observed_at;
                const dStr = d.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Asia/Bangkok' });
                const tStr = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Bangkok' });
                return `${dStr} ${tStr} น.`;
              } catch {
                return station.observed_at;
              }
            })()
          : (() => {
              if (station.source_agency === 'BMA DDS' || station.source_agency === 'BMA') {
                const fetchTime = formatBangkokTime(station.fetched_at);
                if (station.upstream_fetch_ok === false) {
                  return `ดึงข้อมูลไม่สำเร็จ${fetchTime ? ` (ลองล่าสุด ${fetchTime} น.)` : ''} • ตำแหน่งอ้างอิง`;
                }
                return `ไม่มีข้อมูลตรวจวัดสด${fetchTime ? ` (เช็กล่าสุด ${fetchTime} น.)` : ''} • ตำแหน่งอ้างอิง`;
              }
              return 'แสดงตำแหน่งอ้างอิง';
            })();

        const statusText = hasRain
          ? station.severity_label.replace(/\s*\([^)]*\)\s*$/, '')
          : station.severity_label;

        return `
          <div class="p-0.5 font-sans min-w-[236px] max-w-[256px] text-slate-800 select-text">
            <div class="pr-4">
              <div class="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                <span class="w-3.5 h-3.5 rounded flex items-center justify-center flex-shrink-0" style="background-color: ${col.hex}">${iconSvg}</span>
                <span>${typeLabel}</span>
                <span class="text-slate-300">/</span>
                <span class="font-medium text-slate-400 tabular-nums">${station.station_code}</span>
              </div>
              <div class="font-bold text-[13.5px] text-slate-900 leading-snug mt-0.5">${station.name_th}</div>
              ${riverSubtitleHtml}
            </div>

            <div class="mt-1.5 rounded-xl px-2.5 py-2 border" style="background-color: ${tint.bg}; border-color: ${tint.border};">
              <div class="flex items-start justify-between gap-2">
                <div>${metricHtml}</div>
                <div class="text-right flex-shrink-0 pt-0.5">
                  <div class="inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap" style="color: ${tint.text}">
                    <span class="w-2 h-2 rounded-full flex-shrink-0" style="background-color: ${isLowWater ? '#d97706' : col.hex}"></span>
                    <span>${statusText}</span>
                  </div>
                </div>
              </div>
              ${gaugeHtml}
              ${waterSublineHtml}
            </div>

            ${datumNoteHtml}

            <div class="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
              <span class="text-slate-500 truncate">${station.source_name_th}</span>
              <span class="px-1.5 py-0.5 rounded border text-[9px] font-bold flex-shrink-0 ${dataStatusBadge.cls}">${dataStatusBadge.label}</span>
            </div>
            <div class="text-[9.5px] text-slate-400 mt-0.5 tabular-nums">${station.data_status === 'LIVE' && station.observed_at ? `ตรวจวัดล่าสุด ${timeText}` : timeText}</div>

            <button
              type="button"
              data-action="open-station-detail"
              data-station-id="${station.id}"
              onclick="if(window.__openTelemetryStationById){window.__openTelemetryStationById('${station.id}');} if(window.dispatchEvent){window.dispatchEvent(new CustomEvent('open-telemetry-drawer',{detail:{type:'station',stationId:'${station.id}'}}));} return false;"
              class="w-full mt-2 py-1.5 px-3 rounded-lg bg-blue-600 active:bg-blue-800 hover:bg-blue-700 text-white font-semibold text-[11.5px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer pointer-events-auto select-none border-none outline-none"
            >
              <span>ดูรายละเอียด</span>
            </button>
          </div>
        `;
      }, {
        offset: [0, -24],
        closeButton: true,
        autoPan: true,
      });

      marker.on('click', () => {
        marker.openPopup();
      });

      if (isSelected) {
        setTimeout(() => {
          marker.openPopup();
        }, 150);
      }

      markers.push(marker);
    });

    if (typeof (stationsLayerRef.current as any).addLayers === 'function') {
      (stationsLayerRef.current as any).addLayers(markers);
    } else {
      markers.forEach((m) => stationsLayerRef.current!.addLayer(m));
    }
  }, [stations, selectedStation, isMapReady, currentZoom]);

  // Highway Flood Alerts Layer (DOH)
  useEffect(() => {
    if (!highwaysLayerRef.current || !mapInstanceRef.current) return;

    highwaysLayerRef.current.clearLayers();

    if (!showRoadAlerts || !SHOW_STATIC_HIGHWAY_ALERTS) return;

    highwayAlerts.forEach((alert) => {
      const isSelected = selectedHighwayAlert?.id === alert.id;
      const isImpassable = !alert.passable;

      const markerHtml = `
        <div class="relative flex flex-col items-center cursor-pointer group transition-transform ${isSelected ? 'scale-115 z-50' : 'hover:scale-105'}">
          <div class="flex items-center gap-1.5 px-2 py-1 rounded-full text-white shadow-xl backdrop-blur-md border border-white/25 ${
            isImpassable ? 'bg-red-600 ring-2 ring-red-400' : 'bg-amber-600 ring-1 ring-amber-300'
          }">
            <div class="w-4 h-4 rounded-full bg-white/25 flex items-center justify-center flex-shrink-0">
              <svg class="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/></svg>
            </div>
            <span class="text-[11px] font-bold text-white tracking-wide leading-none whitespace-nowrap">
              ${alert.route_number.replace('ทางหลวง', 'ทล.').trim()}
            </span>
          </div>
          <div class="w-2 h-2 -mt-1 rotate-45 border-r border-b border-white/20 ${isImpassable ? 'bg-red-600' : 'bg-amber-600'}"></div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'highway-alert-pin',
        html: markerHtml,
        iconSize: [80, 34],
        iconAnchor: [40, 32],
      });

      const marker = L.marker([alert.latitude, alert.longitude], {
        icon: customIcon,
      });

      const popupHtml = `
        <div class="p-1 font-sans min-w-[240px] text-slate-800 select-text">
          <div class="font-bold text-sm text-slate-900 leading-snug">${alert.route_number} (${alert.road_name})</div>
          <div class="text-xs mt-1 ${isImpassable ? 'text-red-600 font-bold' : 'text-amber-700 font-bold'}">
            สถานะ: ${isImpassable ? 'น้ำท่วมทาง รถเล็กผ่านไม่ได้' : 'มีน้ำท่วมขัง เฝ้าระวัง'}
          </div>
          <div class="text-xs text-slate-700 mt-0.5">ระดับน้ำท่วมผิวทาง: <b>${alert.water_height_cm} ซม.</b></div>
          <div class="text-xs text-slate-600 mt-0.5">ช่วง กม.: ${alert.km_range} (${alert.district})</div>
          <div class="text-[11px] text-blue-700 mt-2 font-medium border-t border-slate-100 pt-1.5">
            ${alert.source_name_th}
          </div>

          <button 
            type="button"
            data-action="open-highway-detail" 
            data-highway-id="${alert.id}"
            onclick="if(window.__openTelemetryHighwayById){window.__openTelemetryHighwayById('${alert.id}');} if(window.dispatchEvent){window.dispatchEvent(new CustomEvent('open-telemetry-drawer',{detail:{type:'highway',highwayId:'${alert.id}'}}));} return false;"
            class="w-full mt-2.5 py-2 px-3 rounded-xl bg-blue-600 active:bg-blue-800 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer pointer-events-auto select-none border-none outline-none block text-center"
          >
            <span>ดูรายละเอียด</span>
            <svg class="w-3.5 h-3.5 pointer-events-none inline" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"/></svg>
          </button>
        </div>
      `;

      marker.bindPopup(popupHtml, {
        offset: [0, -28],
        closeButton: true,
        autoPan: true,
      });

      marker.on('click', () => {
        marker.openPopup();
      });

      if (isSelected) {
        setTimeout(() => {
          marker.openPopup();
        }, 150);
      }

      marker.addTo(highwaysLayerRef.current!);
    });
  }, [highwayAlerts, showRoadAlerts, selectedHighwayAlert, isMapReady]);


  // Sync BMA Road Sensors strictly respecting province filter
  useEffect(() => {
    if (selectedProvince !== 'all' && selectedProvince !== 'bangkok') {
      setInternalBmaRoadSensors([]);
      return;
    }
    setInternalBmaRoadSensors(bmaRoadSensors);
  }, [bmaRoadSensors, selectedProvince]);

  // BMA Road & Underpass Flood Sensors Layer (Optimized Clustered & Lightweight)
  useEffect(() => {
    if (!bmaRoadFloodsLayerRef.current || !mapInstanceRef.current) return;

    bmaRoadFloodsLayerRef.current.clearLayers();

    if (!showBmaRoadFloods || (selectedProvince !== 'all' && selectedProvince !== 'bangkok')) return;

    const bkkStatusColors: Record<
      BkkSensorStatus,
      {
        bg: string;
        border: string;
        text: string;
        label: string;
        threshold: string;
        panelBg: string;
        panelBorder: string;
        valueColor: string;
        statusText: string;
      }
    > = {
      normal: {
        bg: '#16a34a',
        border: '#15803d',
        text: '#ffffff',
        label: 'ปกติ',
        threshold: 'เกณฑ์ ≤ 5 ซม.',
        panelBg: '#ecfdf5',
        panelBorder: '#a7f3d0',
        valueColor: '#15803d',
        statusText: '#065f46',
      },
      warning: {
        bg: '#d97706',
        border: '#b45309',
        text: '#ffffff',
        label: 'เตือนภัย',
        threshold: 'เกณฑ์ 5–10 ซม.',
        panelBg: '#fffbeb',
        panelBorder: '#fde68a',
        valueColor: '#b45309',
        statusText: '#92400e',
      },
      critical: {
        bg: '#dc2626',
        border: '#991b1b',
        text: '#ffffff',
        label: 'วิกฤต',
        threshold: 'เกณฑ์ > 10 ซม.',
        panelBg: '#fef2f2',
        panelBorder: '#fecaca',
        valueColor: '#b91c1c',
        statusText: '#991b1b',
      },
      offline: {
        bg: '#64748b',
        border: '#475569',
        text: '#ffffff',
        label: 'ออฟไลน์',
        threshold: 'ไม่มีสัญญาณ',
        panelBg: '#f8fafc',
        panelBorder: '#e2e8f0',
        valueColor: '#475569',
        statusText: '#475569',
      },
    };

    const markers: L.Marker[] = [];

    internalBmaRoadSensors.forEach((sensor) => {
      const cfg = bkkStatusColors[sensor.status] || bkkStatusColors.offline;
      const isTunnel = sensor.type === 'tunnel';

      const iconSvg = isTunnel
        ? '<svg class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M3 21h18M3 21V10a9 9 0 0118 0v11M6 21V11a6 6 0 0112 0v10"/></svg>'
        : '<svg class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.948c0-.621-.504-1.125-1.125-1.125H4.125C3.504 5.5 3 6.004 3 6.625v8.25"/></svg>';

      // Compact solid capsule pin without heavy backdrop-filter or layered drop shadows
      const markerHtml = `
        <div class="relative flex flex-col items-center cursor-pointer group">
          <div class="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-white shadow-xs border border-white/60" style="background-color: ${cfg.bg};">
            <div class="w-3 h-3 flex items-center justify-center flex-shrink-0">
              ${iconSvg}
            </div>
            <span class="text-[10px] font-bold tracking-tight text-white leading-none whitespace-nowrap">
              ${sensor.waterLevelCm !== null ? `${sensor.waterLevelCm} ซม.` : (isTunnel ? 'อุโมงค์' : 'กทม.')}
            </span>
          </div>
          <div class="w-1.5 h-1.5 -mt-0.5 rotate-45" style="background-color: ${cfg.bg};"></div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'bma-road-flood-pin',
        html: markerHtml,
        iconSize: [68, 28],
        iconAnchor: [34, 26],
      });

      const marker = L.marker([sensor.lat, sensor.lng], {
        icon: customIcon,
      });

      (marker as any).__sensorStatus = sensor.status;
      (marker as any).__waterDepth = sensor.waterLevelCm ?? 0;

      // Lazy Popup creation on click
      marker.bindPopup(() => {
        const formattedTime = sensor.updatedAt
          ? (() => {
              try {
                const d = new Date(sensor.updatedAt);
                if (isNaN(d.getTime())) return sensor.updatedAt;
                const dStr = d.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Asia/Bangkok' });
                const tStr = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Bangkok' });
                return `${dStr} ${tStr} น.`;
              } catch {
                return sensor.updatedAt;
              }
            })()
          : 'ไม่พบข้อมูลเวลาตรวจวัด';

        const districtLabel = sensor.district
          ? (sensor.district.startsWith('เขต') ? sensor.district : `เขต${sensor.district}`)
          : 'ไม่ระบุเขต';

        const metricLeft = sensor.waterLevelCm !== null
          ? `
            <div class="flex items-baseline gap-1 leading-none">
              <span class="text-[26px] font-extrabold tracking-tight tabular-nums" style="color: ${cfg.valueColor}">${sensor.waterLevelCm}</span>
              <span class="text-xs font-semibold" style="color: ${cfg.statusText}">ซม.</span>
            </div>
            <div class="text-[10px] font-medium text-slate-500 mt-1">ระดับน้ำผิวจราจร</div>
          `
          : `
            <div class="text-base font-bold leading-tight" style="color: ${cfg.valueColor}">ไม่มีข้อมูล</div>
            <div class="text-[10px] font-medium text-slate-500 mt-0.5">ระดับน้ำผิวจราจร</div>
          `;

        const typeIconSvg = isTunnel
          ? '<svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 21h18M3 21V10a9 9 0 0118 0v11M6 21V11a6 6 0 0112 0v10"/></svg>'
          : '<svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.948c0-.621-.504-1.125-1.125-1.125H4.125C3.504 5.5 3 6.004 3 6.625v8.25"/></svg>';

        return `
          <div class="p-1 font-sans min-w-[260px] max-w-[300px] text-slate-800 select-text">
            <div class="pr-5">
              <div class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <span style="color: ${cfg.bg}">${typeIconSvg}</span>
                <span>${isTunnel ? 'อุโมงค์ทางลอด กทม.' : 'ผิวจราจร กทม.'}</span>
              </div>
              <div class="font-bold text-[15px] text-slate-900 leading-snug mt-0.5">${sensor.name}</div>
              <div class="text-xs font-medium text-slate-500 mt-0.5">${districtLabel}</div>
            </div>

            <div class="mt-3 rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 border" style="background-color: ${cfg.panelBg}; border-color: ${cfg.panelBorder};">
              <div>${metricLeft}</div>
              <div class="text-right flex-shrink-0">
                <div class="inline-flex items-center gap-1.5 text-xs font-bold" style="color: ${cfg.statusText}">
                  <span class="w-2 h-2 rounded-full flex-shrink-0" style="background-color: ${cfg.bg}"></span>
                  <span>${cfg.label}</span>
                </div>
                <div class="text-[10px] font-medium text-slate-500 mt-1 tabular-nums">${cfg.threshold}</div>
              </div>
            </div>

            <div class="mt-2.5 flex items-center justify-between gap-3 text-[11px]">
              <span class="text-slate-500">ตรวจวัดล่าสุด</span>
              <span class="font-semibold text-slate-700 tabular-nums">${formattedTime}</span>
            </div>

            <div class="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[10px] text-slate-500">
              <span>สำนักการระบายน้ำ กทม. (BMA DDS)</span>
              <span class="font-medium text-slate-400 tabular-nums">${sensor.id}</span>
            </div>
          </div>
        `;
      }, {
        offset: [0, -24],
        closeButton: true,
        autoPan: true,
      });

      markers.push(marker);
    });

    if (typeof (bmaRoadFloodsLayerRef.current as any).addLayers === 'function') {
      (bmaRoadFloodsLayerRef.current as any).addLayers(markers);
    } else {
      markers.forEach((m) => bmaRoadFloodsLayerRef.current!.addLayer(m));
    }
  }, [internalBmaRoadSensors, showBmaRoadFloods, selectedProvince, isMapReady]);

  // Major Dams & Reservoirs Layer
  useEffect(() => {
    if (!damsLayerRef.current || !mapInstanceRef.current) return;

    damsLayerRef.current.clearLayers();

    if (!showDams) return;

    const formatThaiDamDate = (raw?: string): string => {
      if (!raw) return 'ไม่ระบุวันที่';
      const datePart = raw.slice(0, 10);
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
      if (match) {
        const y = Number(match[1]);
        const m = Number(match[2]) - 1;
        const d = Number(match[3]);
        const localDate = new Date(y, m, d);
        return localDate.toLocaleDateString('th-TH', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
      const parsed = new Date(raw);
      return Number.isNaN(parsed.getTime())
        ? raw
        : parsed.toLocaleDateString('th-TH', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });
    };

    const damStatusTint: Record<SeverityLevel, { bg: string; border: string; text: string; bar: string; dot: string; badgeBg: string; shortLabel: string }> = {
      red: { bg: '#fef2f2', border: '#fecaca', text: '#991b1b', bar: '#dc2626', dot: '#ef4444', badgeBg: '#fee2e2', shortLabel: 'ล้นความจุ' },
      orange: { bg: '#fff7ed', border: '#fed7aa', text: '#9a3412', bar: '#f97316', dot: '#f97316', badgeBg: '#ffedd5', shortLabel: 'น้ำมาก' },
      yellow: { bg: '#fefce8', border: '#fef08a', text: '#854d0e', bar: '#eab308', dot: '#eab308', badgeBg: '#fef9c3', shortLabel: 'เฝ้าระวัง' },
      green: { bg: '#ecfdf5', border: '#a7f3d0', text: '#065f46', bar: '#10b981', dot: '#10b981', badgeBg: '#d1fae5', shortLabel: 'ปกติ' },
    };

    dams.forEach((dam) => {
      const isSelected = selectedDam?.id === dam.id;
      const tint = damStatusTint[dam.severity] || damStatusTint.green;
      const shortName = dam.name_th.includes('นฤบดินทร') ? 'เขื่อนห้วยโสมง' : dam.name_th;
      const markerBorderColor = dam.severity === 'red' ? '#fca5a5' : dam.severity === 'orange' ? '#fdba74' : dam.severity === 'yellow' ? '#fde047' : 'rgba(34, 211, 238, 0.45)';
      const isCompactDam = currentZoom < 9 && !isSelected;
      const damDotSize = currentZoom < 8 ? 'w-3 h-3' : 'w-3.5 h-3.5';
      const markerHtml = isCompactDam
        ? `<div class="${damDotSize} rounded-full bg-cyan-900 border-2 shadow-sm cursor-pointer hover:scale-125 transition-transform flex items-center justify-center" style="border-color: ${markerBorderColor};" title="${shortName} (${dam.capacity_percentage}%)"><span class="w-1.5 h-1.5 rounded-full" style="background-color: ${tint.dot};"></span></div>`
        : `
        <div class="relative flex flex-col items-center cursor-pointer group transition-transform ${isSelected ? 'scale-115' : 'hover:scale-105'}">
          <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-950/95 text-white shadow-xl backdrop-blur-md border" style="border-color: ${markerBorderColor};">
            <div class="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style="background-color: ${tint.dot};">
              <svg class="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5"/></svg>
            </div>
            <span class="text-[11px] font-bold text-white tracking-wide leading-none whitespace-nowrap tabular-nums">
              ${shortName} (${dam.capacity_percentage}%)
            </span>
          </div>
          <div class="w-2 h-2 -mt-1 rotate-45 bg-cyan-950/95 border-r border-b" style="border-color: ${markerBorderColor};"></div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'dam-pin',
        html: markerHtml,
        iconSize: isCompactDam ? [14, 14] : [120, 34],
        iconAnchor: isCompactDam ? [7, 7] : [60, 32],
      });

      const marker = L.marker([dam.latitude, dam.longitude], {
        icon: customIcon,
        pane: isCompactDam ? 'damsPane' : 'markerPane',
      });

      const pct = Number.isFinite(dam.capacity_percentage) ? dam.capacity_percentage : 0;
      const barWidth = Math.min(Math.max(pct, 0), 100);
      const remainingMcm = dam.capacity_storage_mcm - dam.current_storage_mcm;
      const remainingText =
        remainingMcm >= 0
          ? `เหลือรับได้ ${remainingMcm.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ล้าน ลบ.ม.`
          : `เกินความจุ ${Math.abs(remainingMcm).toLocaleString('th-TH', { maximumFractionDigits: 2 })} ล้าน ลบ.ม.`;

      const netFlow = Math.round((dam.inflow_mcm_day - dam.outflow_mcm_day) * 100) / 100;
      const netBadgeHtml =
        netFlow > 0.01
          ? `<span class="inline-flex items-center gap-0.5 text-[10px] font-semibold text-orange-700 bg-orange-100/80 px-1.5 py-0.5 rounded-md tabular-nums">↗ +${netFlow.toFixed(2)}/วัน</span>`
          : netFlow < -0.01
          ? `<span class="inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-700 bg-sky-100/80 px-1.5 py-0.5 rounded-md tabular-nums">↘ ${netFlow.toFixed(2)}/วัน</span>`
          : `<span class="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-600 bg-white/80 px-1.5 py-0.5 rounded-md border border-slate-200/70">→ ทรงตัว</span>`;

      const dataStatusBadge =
        dam.data_status === 'STALE'
          ? { label: 'ข้อมูลช้า', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
          : dam.data_status === 'STATIC'
          ? { label: 'ข้อมูลคงที่', cls: 'bg-sky-50 text-sky-800 border-sky-200' }
          : { label: 'สด', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };

      const popupHtml = `
        <div class="p-0.5 font-sans w-[236px] sm:w-[256px] text-slate-800 select-text">
          <div class="flex items-center gap-1.5 mb-1">
            <span class="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style="background-color: ${tint.dot};">
              <svg class="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5"/></svg>
            </span>
            <span class="text-[10.5px] font-semibold text-slate-500">เขื่อน &amp; อ่างเก็บน้ำ</span>
          </div>
          <div class="font-bold text-[13.5px] text-slate-900 leading-snug pr-4">${dam.name_th}</div>
          <div class="mt-1.5 p-2 rounded-xl border" style="background-color: ${tint.bg}; border-color: ${tint.border};">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="text-[10px] font-medium text-slate-500 leading-none mb-0.5">ปริมาณน้ำกักเก็บ</div>
                <div class="text-[19px] font-extrabold leading-none tracking-tight tabular-nums" style="color: ${tint.text};">
                  ${pct}%
                </div>
              </div>
              <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold flex-shrink-0" style="background-color: ${tint.badgeBg}; color: ${tint.text};">
                <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${tint.dot};"></span>
                ${tint.shortLabel}
              </span>
            </div>
            <div class="relative w-full h-1.5 rounded-full bg-white/90 overflow-hidden border border-black/5 mt-2">
              <div class="h-full rounded-full transition-all" style="width: ${barWidth}%; background-color: ${tint.bar};"></div>
              <span class="absolute top-0 bottom-0 left-[80%] w-px bg-slate-400/50"></span>
              <span class="absolute top-0 bottom-0 left-[90%] w-px bg-slate-500/60"></span>
            </div>
            <div class="mt-1.5 flex items-center justify-between gap-1.5 text-[10px]">
              <span class="text-slate-600 font-medium tabular-nums truncate">${remainingText}</span>
              ${netBadgeHtml}
            </div>
          </div>
          <div class="mt-1.5 grid grid-cols-2 gap-1.5 text-[10px]">
            <div class="px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between">
              <span class="text-slate-500">ไหลเข้า</span>
              <span class="font-bold text-slate-800 tabular-nums">${dam.inflow_mcm_day}</span>
            </div>
            <div class="px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between">
              <span class="text-slate-500">ระบาย</span>
              <span class="font-bold text-cyan-800 tabular-nums">${dam.outflow_mcm_day}</span>
            </div>
          </div>
          <div class="mt-1 text-[9.5px] text-slate-400 text-right">หน่วย: ล้าน ลบ.ม./วัน</div>
          <div class="mt-1 flex items-center justify-between gap-2 text-[10px] border-t border-slate-100 pt-1.5">
            <span class="text-slate-500 truncate">${dam.agency}</span>
            <span class="px-1.5 py-0.5 rounded border text-[9px] font-bold flex-shrink-0 ${dataStatusBadge.cls}">${dataStatusBadge.label}</span>
          </div>
          ${dam.observed_at ? `<div class="text-[9.5px] text-slate-400 mt-0.5 tabular-nums">รายงานวันที่ ${formatThaiDamDate(dam.observed_at)}</div>` : ''}

          <button 
            type="button"
            data-action="open-dam-detail" 
            data-dam-id="${dam.id}"
            onclick="if(window.__openTelemetryDamById){window.__openTelemetryDamById('${dam.id}');} if(window.dispatchEvent){window.dispatchEvent(new CustomEvent('open-telemetry-drawer',{detail:{type:'dam',id:'${dam.id}'}}));} return false;"
            class="w-full mt-2 py-1.5 px-3 rounded-lg bg-cyan-800 hover:bg-cyan-900 active:bg-cyan-950 text-white font-semibold text-[11.5px] flex items-center justify-center transition-colors cursor-pointer pointer-events-auto select-none border-none outline-none"
          >
            <span>ดูรายละเอียด</span>
          </button>
        </div>
      `;

      marker.bindPopup(popupHtml, { offset: [0, -28], closeButton: true, autoPan: true });
      marker.on('click', () => marker.openPopup());

      if (isSelected) {
        setTimeout(() => marker.openPopup(), 150);
      }

      marker.addTo(damsLayerRef.current!);
    });
  }, [dams, showDams, selectedDam, isMapReady, currentZoom]);

  // Flash Flood & Mountain Runoff Layer
  useEffect(() => {
    if (!flashFloodsLayerRef.current || !mapInstanceRef.current) return;

    flashFloodsLayerRef.current.clearLayers();

    if (!showFlashFloods || !SHOW_STATIC_FLASH_FLOOD_ALERTS) return;

    flashFloodAlerts.forEach((alert) => {
      const isSelected = selectedFlashFlood?.id === alert.id;
      const markerHtml = `
        <div class="relative flex flex-col items-center cursor-pointer group transition-transform ${isSelected ? 'scale-115 z-50' : 'hover:scale-105'}">
          <div class="absolute -top-1 w-6 h-6 rounded-full animate-ping opacity-75 bg-rose-500"></div>
          <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-900/95 text-white shadow-xl backdrop-blur-md border border-rose-300/40">
            <div class="w-4 h-4 rounded-full bg-rose-600 flex items-center justify-center flex-shrink-0">
              <svg class="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/></svg>
            </div>
            <span class="text-[11px] font-bold text-white tracking-wide leading-none whitespace-nowrap">
              น้ำป่า ${alert.district.replace('อำเภอ', 'อ.')} (${alert.rain_mountain_24h_mm}mm)
            </span>
          </div>
          <div class="w-2 h-2 -mt-1 rotate-45 bg-rose-900/95 border-r border-b border-rose-300/40"></div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'flash-pin',
        html: markerHtml,
        iconSize: [120, 34],
        iconAnchor: [60, 32],
      });

      const marker = L.marker([alert.latitude, alert.longitude], {
        icon: customIcon,
      });

      const popupHtml = `
        <div class="p-1 font-sans min-w-[240px] text-slate-800 select-text">
          <div class="font-bold text-sm text-slate-900 leading-snug">${alert.location_name}</div>
          <div class="text-xs text-rose-600 font-bold mt-1">${alert.severity_label}</div>
          <div class="text-xs text-slate-700 mt-0.5">ฝนสะสมยอดเขา: <b>${alert.rain_mountain_24h_mm} มม.</b></div>
          <div class="text-[11px] text-rose-700 mt-2 font-medium border-t border-slate-100 pt-1.5">
            ${alert.agency}
          </div>

          <button 
            type="button"
            data-action="open-flash-detail" 
            data-flash-id="${alert.id}"
            onclick="if(window.__openTelemetryFlashById){window.__openTelemetryFlashById('${alert.id}');} if(window.dispatchEvent){window.dispatchEvent(new CustomEvent('open-telemetry-drawer',{detail:{type:'flashFlood',id:'${alert.id}'}}));} return false;"
            class="w-full mt-2.5 py-2 px-3 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer pointer-events-auto select-none border-none outline-none block text-center"
          >
            <span>ดูคำเตือนน้ำป่า</span>
            <svg class="w-3.5 h-3.5 pointer-events-none inline" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"/></svg>
          </button>
        </div>
      `;

      marker.bindPopup(popupHtml, { offset: [0, -28], closeButton: true, autoPan: true });
      marker.on('click', () => marker.openPopup());

      if (isSelected) {
        setTimeout(() => marker.openPopup(), 150);
      }

      marker.addTo(flashFloodsLayerRef.current!);
    });
  }, [flashFloodAlerts, showFlashFloods, selectedFlashFlood, isMapReady]);

  // Evacuation Shelters Layer
  useEffect(() => {
    if (!sheltersLayerRef.current || !mapInstanceRef.current) return;

    sheltersLayerRef.current.clearLayers();

    if (!showShelters || !SHOW_STATIC_SHELTERS) return;

    shelters.forEach((shelter) => {
      const isSelected = selectedShelter?.id === shelter.id;
      const markerHtml = `
        <div class="relative flex flex-col items-center cursor-pointer group transition-transform ${isSelected ? 'scale-115 z-50' : 'hover:scale-105'}">
          <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-900/95 text-white shadow-xl backdrop-blur-md border border-emerald-400/40">
            <div class="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
              <svg class="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"/></svg>
            </div>
            <span class="text-[11px] font-bold text-white tracking-wide leading-none whitespace-nowrap">
              ${shelter.name.replace('ศูนย์พักพิง', '').replace('ศูนย์อพยพ', '').trim()}
            </span>
          </div>
          <div class="w-2 h-2 -mt-1 rotate-45 bg-emerald-900/95 border-r border-b border-emerald-400/40"></div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'shelter-pin',
        html: markerHtml,
        iconSize: [130, 34],
        iconAnchor: [65, 32],
      });

      const marker = L.marker([shelter.latitude, shelter.longitude], {
        icon: customIcon,
      });

      const shelterProvObj = THAILAND_PROVINCES.find((p) => p.id === shelter.province);
      const shelterProvName = shelterProvObj ? `จ.${shelterProvObj.name_th}` : shelter.district || 'พื้นที่';

      const popupHtml = `
        <div class="p-1 font-sans min-w-[240px] text-slate-800 select-text">
          <div class="font-bold text-sm text-slate-900 leading-snug">${shelter.name}</div>
          <div class="text-xs text-emerald-700 font-bold mt-1">เปิดรองรับผู้อพยพ (${shelter.current_occupancy}/${shelter.capacity_persons} คน)</div>
          <div class="text-xs text-slate-600 mt-0.5">โทร: <b>${shelter.contact_phone}</b></div>
          <div class="text-[11px] text-emerald-800 mt-2 font-medium border-t border-slate-100 pt-1.5 flex items-center justify-between">
            <span>ศูนย์พักพิง ปภ. (${shelterProvName})</span>
            <span class="text-[10px] text-slate-500">${shelter.district || ''}</span>
          </div>

          <button 
            type="button"
            data-action="open-shelter-detail" 
            data-shelter-id="${shelter.id}"
            onclick="if(window.__openTelemetryShelterById){window.__openTelemetryShelterById('${shelter.id}');} if(window.dispatchEvent){window.dispatchEvent(new CustomEvent('open-telemetry-drawer',{detail:{type:'shelter',id:'${shelter.id}'}}));} return false;"
            class="w-full mt-2.5 py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer pointer-events-auto select-none border-none outline-none block text-center"
          >
            <span>ดูข้อมูลศูนย์พักพิง</span>
            <svg class="w-3.5 h-3.5 pointer-events-none inline" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"/></svg>
          </button>
        </div>
      `;

      marker.bindPopup(popupHtml, { offset: [0, -28], closeButton: true, autoPan: true });
      marker.on('click', () => marker.openPopup());

      if (isSelected) {
        setTimeout(() => marker.openPopup(), 150);
      }

      marker.addTo(sheltersLayerRef.current!);
    });
  }, [shelters, showShelters, selectedShelter, isMapReady]);

  // Center on selected item
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (selectedStation) {
      mapInstanceRef.current.flyTo([selectedStation.latitude, selectedStation.longitude], 13, { duration: 1.2 });
    } else if (selectedHighwayAlert) {
      mapInstanceRef.current.flyTo([selectedHighwayAlert.latitude, selectedHighwayAlert.longitude], 13, { duration: 1.2 });
    } else if (selectedDam) {
      mapInstanceRef.current.flyTo([selectedDam.latitude, selectedDam.longitude], 13, { duration: 1.2 });
    } else if (selectedFlashFlood) {
      mapInstanceRef.current.flyTo([selectedFlashFlood.latitude, selectedFlashFlood.longitude], 13, { duration: 1.2 });
    } else if (selectedShelter) {
      mapInstanceRef.current.flyTo([selectedShelter.latitude, selectedShelter.longitude], 13, { duration: 1.2 });
    }
  }, [selectedStation, selectedHighwayAlert, selectedDam, selectedFlashFlood, selectedShelter]);

  // Fly to province center or nationwide overview when selectedProvince changes
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    // Don't interrupt if user specifically clicked a station or dam
    if (selectedStation || selectedHighwayAlert || selectedDam || selectedFlashFlood || selectedShelter) {
      return;
    }

    if (selectedProvince === 'all') {
      mapInstanceRef.current.flyTo([THAILAND_CENTER.lat, THAILAND_CENTER.lng], THAILAND_CENTER.zoom, {
        duration: 1.5,
      });
    } else if (selectedProvince) {
      const prov = THAILAND_PROVINCES.find((p) => p.id === selectedProvince);
      if (prov) {
        mapInstanceRef.current.flyTo([prov.lat, prov.lng], prov.zoom, {
          duration: 1.2,
        });
      }
    }
  }, [selectedProvince, selectedStation, selectedHighwayAlert, selectedDam, selectedFlashFlood, selectedShelter]);

  // Auto-zoom/fitBounds when user types a search query (debounced)
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const q = searchQuery.trim().toLowerCase();
    if (!q || q.length < 2) return;
    if (selectedStation || selectedHighwayAlert || selectedDam || selectedFlashFlood || selectedShelter) {
      return;
    }

    const timer = setTimeout(() => {
      const map = mapInstanceRef.current;
      if (!map) return;

      // 1. Direct Thai/English province name match
      const matchedProv = THAILAND_PROVINCES.find(
        (p) =>
          p.name_th.toLowerCase().includes(q) ||
          p.name_en.toLowerCase().includes(q) ||
          p.id.toLowerCase() === q
      );

      if (stations.length > 0) {
        const coords: [number, number][] = stations
          .filter((s) => Number.isFinite(s.latitude) && Number.isFinite(s.longitude))
          .map((s) => [s.latitude, s.longitude]);
        if (coords.length === 1) {
          map.flyTo(coords[0], 13, { duration: 0.9 });
          return;
        }
        if (coords.length > 1) {
          const bounds = L.latLngBounds(coords);
          if (bounds.isValid()) {
            map.fitBounds(bounds, { padding: [56, 56], maxZoom: 12, animate: true, duration: 0.8 });
            return;
          }
        }
      }

      if (dams.length > 0) {
        const damCoords: [number, number][] = dams.map((d) => [d.latitude, d.longitude]);
        if (damCoords.length === 1) {
          map.flyTo(damCoords[0], 12, { duration: 0.9 });
          return;
        }
        const bounds = L.latLngBounds(damCoords);
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [56, 56], maxZoom: 12, animate: true, duration: 0.8 });
          return;
        }
      }

      if (matchedProv) {
        map.flyTo([matchedProv.lat, matchedProv.lng], matchedProv.zoom || 10, { duration: 1.0 });
      }
    }, 450);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, stations.length, dams.length]);

  // Reset View to current province or nationwide center
  const handleResetCenter = () => {
    if (!mapInstanceRef.current) return;
    if (selectedProvince === 'bangkok') {
      mapInstanceRef.current.flyTo([13.7563, 100.5018], 11, { duration: 1 });
    } else if (selectedProvince === 'all') {
      mapInstanceRef.current.flyTo([THAILAND_CENTER.lat, THAILAND_CENTER.lng], THAILAND_CENTER.zoom, {
        duration: 1,
      });
    } else {
      const prov = THAILAND_PROVINCES.find((p) => p.id === selectedProvince);
      if (prov) {
        mapInstanceRef.current.flyTo([prov.lat, prov.lng], prov.zoom, { duration: 1 });
      } else {
        mapInstanceRef.current.flyTo([13.7563, 100.5018], 11, { duration: 1 });
      }
    }
  };

  const currentProvObj = THAILAND_PROVINCES.find((p) => p.id === selectedProvince);
  const resetCenterTitle =
    selectedProvince === 'bangkok'
      ? 'จัดมุมมองศูนย์กลางกรุงเทพมหานคร (เมืองหลวง)'
      : selectedProvince === 'all'
      ? 'จัดมุมมองศูนย์กลางประเทศไทย'
      : `จัดมุมมองศูนย์กลาง จ.${currentProvObj?.name_th || 'กรุงเทพมหานคร'}`;

  return (
    <div className="w-full h-full relative font-sans">
      <div 
        ref={mapContainerRef} 
        className="w-full h-full z-0" 
      />

      {/* 3D Map Component (Lazy loaded) */}
      {mapViewMode === '3d' && (
        <div className="absolute inset-0 z-[600] w-full h-full bg-slate-900">
          <DynamicTelemetryMap3D
            stations={stations}
            bmaRoadSensors={internalBmaRoadSensors}
            gistdaGeoJson={gistdaGeoJson}
            selectedStation={selectedStation}
            onSelectStation={onSelectStation}
            initialCenter={center3D}
            initialZoom={zoom3D}
            onClose3D={handleClose3D}
            onViewportChange={(center, zoom) => {
              setCenter3D(center);
              setZoom3D(zoom);
            }}
            isBottomSheetExpanded={isBottomSheetExpanded}
          />
        </div>
      )}

      {/* Floating Map Controls (Top Right - clean thumb accessible, stable position) */}
      {mapViewMode === '2d' && (
        <div className={`absolute top-[64px] lg:top-4 right-3 sm:right-4 ${isLayersOpen ? 'z-[800]' : 'z-[700]'} flex flex-col items-end gap-2 transition-all ${isBottomSheetExpanded ? 'hidden lg:flex' : ''}`}>
          {/* Toggle 3D Terrain Mode Button */}
          <button
            type="button"
            onClick={handleToggle3D}
            className="min-h-[44px] px-3.5 py-2.5 rounded-2xl shadow-md border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white border-emerald-500 shadow-emerald-600/25"
            aria-label="สลับเป็นโหมดแผนที่ 3 มิติ (Terrain)"
            title="เปิดโหมดแผนที่ภูมิประเทศ 3 มิติ (Terrain Elevation)"
          >
            <Mountain className="w-4.5 h-4.5 text-white" />
            <span className="hidden sm:inline">โหมด 3D</span>
            <span className="text-[10px] px-1.5 py-0.2 bg-white/20 text-white rounded-full font-extrabold">3D</span>
          </button>

          {/* Toggle Water Quality (PCD WQI) Map Mode Button */}
          {onOpenToxinMode && (
            <button
              type="button"
              onClick={onOpenToxinMode}
              className="min-h-[44px] px-3.5 py-2.5 rounded-2xl shadow-md border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 text-white border-sky-500 shadow-sky-600/25"
              aria-label="เปิดแผนที่คุณภาพน้ำผิวดิน (WQI กรมควบคุมมลพิษ)"
              title="สลับไปยังแผนที่ดัชนีคุณภาพน้ำผิวดิน (WQI) จากกรมควบคุมมลพิษ"
            >
              <Droplets className="w-4.5 h-4.5 text-white" />
              <span className="hidden sm:inline">คุณภาพน้ำ</span>
              <span className="text-[10px] px-1.5 py-0.2 bg-white/20 text-white rounded-full font-extrabold">WQI</span>
            </button>
          )}

          {/* Toggle Layers Button */}
          <button
            type="button"
            onClick={() => setIsLayersOpen(!isLayersOpen)}
            className={`w-11 h-11 sm:w-auto sm:px-3 sm:py-2.5 rounded-2xl shadow-md border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 relative ${
              isLayersOpen
                ? 'bg-blue-600 text-white border-blue-600 shadow-blue-500/25'
                : 'bg-white text-slate-800 border-slate-200/90 hover:bg-slate-50'
            }`}
            aria-label="เปิดปิดชั้นข้อมูลแผนที่"
            title="ชั้นข้อมูลแผนที่"
          >
            <Layers className={`w-4.5 h-4.5 sm:w-4 sm:h-4 ${isLayersOpen ? 'text-white' : 'text-blue-600'}`} />
            <span className="hidden sm:inline font-bold">ชั้นข้อมูล</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold absolute -top-1 -right-1 sm:static sm:ml-0.5 shadow-xs ${
              isLayersOpen ? 'bg-blue-500 text-white' : 'bg-blue-600 text-white sm:bg-blue-50 sm:text-blue-700'
            }`}>
              {[
                mapType === 'satellite',
                showRainRadar,
                showDams,
                showFlashFloods && SHOW_STATIC_FLASH_FLOOD_ALERTS,
                showShelters && SHOW_STATIC_SHELTERS,
                showGistdaLayer && SHOW_STATIC_GISTDA_FLOOD,
                showRoadAlerts && SHOW_STATIC_HIGHWAY_ALERTS,
                showBmaRoadFloods,
              ].filter(Boolean).length}
            </span>
          </button>

          {/* Reset View Button */}
          <button
            type="button"
            onClick={handleResetCenter}
            className="min-h-[44px] min-w-[44px] p-2.5 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 shadow-md border border-slate-200/90 transition-all flex items-center justify-center cursor-pointer active:scale-95"
            title={resetCenterTitle}
            aria-label="จัดมุมมองกึ่งกลางแผนที่"
          >
            <Navigation className="w-4.5 h-4.5 text-blue-600" />
          </button>

          {/* Layer Switches Box (Anchored beside the widest button in the stack with an exact 12px gap) */}
          {isLayersOpen && (
          <div
            role="dialog"
            aria-label="ชั้นข้อมูลแผนที่"
            className="fixed top-[68px] inset-x-3 sm:inset-x-auto sm:absolute sm:top-0 sm:right-[calc(100%+12px)] z-[810] bg-white/95 backdrop-blur-md rounded-2xl shadow-[0_16px_40px_-12px_rgba(15,23,42,0.22)] border border-slate-200/80 text-slate-800 sm:w-[292px] max-w-sm animate-in fade-in slide-in-from-top-2 duration-200 max-h-[calc(100vh-140px)] lg:max-h-[calc(100vh-148px)] overflow-y-auto"
          >
            {/* Header */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-4 pt-3.5 pb-2.5 border-b border-slate-100 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  <h2 className="font-semibold text-[14px] leading-tight text-slate-900">ชั้นข้อมูลแผนที่</h2>
                </div>
                <p className="text-[11.5px] text-slate-500 mt-0.5 tabular-nums">
                  {(() => {
                    const activeCount = [
                      showRainRadar,
                      showDams,
                      selectedProvince === 'prachinburi' && showBoundaries,
                      SHOW_STATIC_FLASH_FLOOD_ALERTS && showFlashFloods,
                      SHOW_STATIC_SHELTERS && showShelters,
                      SHOW_STATIC_GISTDA_FLOOD && showGistdaLayer,
                      showBmaRoadFloods,
                      SHOW_STATIC_HIGHWAY_ALERTS && showRoadAlerts,
                    ].filter(Boolean).length;
                    return activeCount > 0
                      ? `เปิดแสดงอยู่ ${activeCount} ชั้นข้อมูล`
                      : 'ยังไม่ได้เปิดชั้นข้อมูลเสริม';
                  })()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsLayersOpen(false)}
                aria-label="ปิดแผงชั้นข้อมูล"
                className="w-8 h-8 -mr-1.5 -mt-0.5 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-3 space-y-3.5">
              {/* Group 1: Base Map (Segmented Control) */}
              <div className="space-y-1.5">
                <div className="text-[11.5px] font-medium text-slate-500">แผนที่พื้นหลัง</div>
                <div
                  role="group"
                  aria-label="เลือกแผนที่พื้นหลัง"
                  className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 gap-1"
                >
                  <button
                    type="button"
                    aria-pressed={mapType === 'street'}
                    onClick={() => setMapType('street')}
                    className={`flex items-center justify-center gap-1.5 h-9 rounded-lg text-[12.5px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      mapType === 'street'
                        ? 'bg-white text-slate-900 font-semibold shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    <span>แผนที่ถนน</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={mapType === 'satellite'}
                    onClick={() => setMapType('satellite')}
                    className={`flex items-center justify-center gap-1.5 h-9 rounded-lg text-[12.5px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      mapType === 'satellite'
                        ? 'bg-white text-slate-900 font-semibold shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <Satellite className="w-3.5 h-3.5" />
                    <span>ดาวเทียม Esri</span>
                  </button>
                </div>
              </div>

              {/* Group 2: Map Overlays (Borderless Toggle Rows with Tactile Switches) */}
              <div className="pt-2.5 border-t border-slate-100 space-y-0.5">
                <div className="text-[11.5px] font-medium text-slate-500 pb-1">ชั้นข้อมูลบนแผนที่</div>

                {/* Rain Radar */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={showRainRadar}
                  onClick={() => setShowRainRadar(!showRainRadar)}
                  className="w-full min-h-[44px] flex items-center justify-between gap-2.5 px-1.5 py-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                        showRainRadar
                          ? 'bg-blue-50 text-blue-600'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <CloudLightning className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[13px] leading-tight truncate ${showRainRadar ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                        เรดาร์กลุ่มฝนสด
                      </span>
                      <span className="block text-[11px] text-slate-400 leading-tight mt-0.5">
                        RainViewer
                      </span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors flex-shrink-0 flex items-center ${
                      showRainRadar ? 'bg-blue-600 justify-end' : 'bg-slate-200 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-sm transition-transform" />
                  </span>
                </button>

                {/* Dams & Reservoirs */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={showDams}
                  onClick={() => setShowDams(!showDams)}
                  className="w-full min-h-[44px] flex items-center justify-between gap-2.5 px-1.5 py-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                        showDams && dams.length > 0
                          ? 'bg-cyan-50 text-cyan-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Gauge className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex items-center gap-1.5">
                      <span className={`text-[13px] leading-tight truncate ${showDams && dams.length > 0 ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                        เขื่อน & อ่างเก็บน้ำ
                      </span>
                      <span
                        className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-medium ${
                          dams.length > 0
                            ? 'bg-cyan-50 text-cyan-800'
                            : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        {dams.length}
                      </span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors flex-shrink-0 flex items-center ${
                      showDams
                        ? dams.length > 0
                          ? 'bg-cyan-600 justify-end'
                          : 'bg-cyan-600/55 justify-end'
                        : 'bg-slate-200 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                  </span>
                </button>

                {/* Boundaries (Prachinburi only) */}
                {selectedProvince === 'prachinburi' && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showBoundaries}
                    onClick={() => setShowBoundaries(!showBoundaries)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-2.5 px-1.5 py-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                          showBoundaries
                            ? 'bg-blue-50 text-blue-600'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <Grid className="w-4 h-4" />
                      </span>
                      <span className={`text-[13px] leading-tight truncate ${showBoundaries ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                        เส้นขอบเขต 7 อำเภอ
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex-shrink-0 flex items-center ${
                        showBoundaries ? 'bg-blue-600 justify-end' : 'bg-slate-200 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                    </span>
                  </button>
                )}

                {/* BMA Road Floods */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={showBmaRoadFloods}
                  onClick={() => setShowBmaRoadFloods(!showBmaRoadFloods)}
                  className="w-full min-h-[44px] flex items-center justify-between gap-2.5 px-1.5 py-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                        showBmaRoadFloods
                          ? 'bg-blue-50 text-blue-600'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Car className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className={`text-[13px] leading-tight truncate ${showBmaRoadFloods ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                          เซนเซอร์น้ำท่วมถนน
                        </span>
                        <span
                          className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-medium ${
                            internalBmaRoadSensors.length > 0
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {internalBmaRoadSensors.length}
                        </span>
                      </span>
                      <span className="block text-[11px] text-slate-400 leading-tight mt-0.5">
                        กรุงเทพมหานคร
                      </span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors flex-shrink-0 flex items-center ${
                      showBmaRoadFloods ? 'bg-blue-600 justify-end' : 'bg-slate-200 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                  </span>
                </button>

                {/* Flash Floods */}
                {SHOW_STATIC_FLASH_FLOOD_ALERTS && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showFlashFloods}
                    onClick={() => setShowFlashFloods(!showFlashFloods)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-2.5 px-1.5 py-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                          showFlashFloods
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <Mountain className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex items-center gap-1.5">
                        <span className={`text-[13px] leading-tight truncate ${showFlashFloods ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                          เตือนน้ำป่าไหลหลาก
                        </span>
                        <span className="text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-medium bg-rose-50 text-rose-700">
                          {flashFloodAlerts.length}
                        </span>
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex-shrink-0 flex items-center ${
                        showFlashFloods ? 'bg-rose-600 justify-end' : 'bg-slate-200 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                    </span>
                  </button>
                )}

                {/* Shelters */}
                {SHOW_STATIC_SHELTERS && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showShelters}
                    onClick={() => setShowShelters(!showShelters)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-2.5 px-1.5 py-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                          showShelters
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <Home className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex items-center gap-1.5">
                        <span className={`text-[13px] leading-tight truncate ${showShelters ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                          ศูนย์พักพิง & จุดอพยพ
                        </span>
                        <span className="text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-medium bg-emerald-50 text-emerald-700">
                          {shelters.length}
                        </span>
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex-shrink-0 flex items-center ${
                        showShelters ? 'bg-emerald-600 justify-end' : 'bg-slate-200 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                    </span>
                  </button>
                )}

                {/* GISTDA Flood Satellite Extent */}
                {SHOW_STATIC_GISTDA_FLOOD && (
                  <div className="space-y-1.5 px-1.5 py-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 transition-colors">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showGistdaLayer}
                      onClick={() => setShowGistdaLayer(!showGistdaLayer)}
                      className="w-full min-h-[36px] flex items-center justify-between gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-lg"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                            showGistdaLayer
                              ? 'bg-red-50 text-red-600'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <Activity className="w-4 h-4" />
                        </span>
                        <span className={`text-[13px] leading-tight truncate ${showGistdaLayer ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                          พื้นที่ท่วมดาวเทียม GISTDA
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex-shrink-0 flex items-center ${
                          showGistdaLayer ? 'bg-red-600 justify-end' : 'bg-slate-200 justify-start'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                      </span>
                    </button>

                    {showGistdaLayer && (
                      <div className="pl-[42px] pr-1 pb-1 space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-500">
                          <span>ความโปร่งใส</span>
                          <span className="font-semibold tabular-nums">{Math.round(gistdaOpacity * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min="0.1"
                          max="0.8"
                          step="0.05"
                          value={gistdaOpacity}
                          onChange={(e) => setGistdaOpacity(parseFloat(e.target.value))}
                          className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-red-600"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Highway Alerts */}
                {SHOW_STATIC_HIGHWAY_ALERTS && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showRoadAlerts}
                    onClick={() => setShowRoadAlerts(!showRoadAlerts)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-2.5 px-1.5 py-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                          showRoadAlerts
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <Car className="w-4 h-4" />
                      </span>
                      <span className={`text-[13px] leading-tight truncate ${showRoadAlerts ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>
                        จุดเตือนน้ำท่วมทางหลวง
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex-shrink-0 flex items-center ${
                        showRoadAlerts ? 'bg-amber-500 justify-end' : 'bg-slate-200 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                    </span>
                  </button>
                )}
              </div>

              {/* Group 3: Secondary In-App Action */}
              {onOpenWeatherModal && (
                <div className="pt-2.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setIsLayersOpen(false);
                      onOpenWeatherModal();
                    }}
                    className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl bg-blue-50/70 hover:bg-blue-50 text-blue-700 transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <span className="flex items-center gap-2.5 font-medium text-[13px]">
                      <CloudSun className="w-4 h-4 text-blue-600" />
                      <span>พยากรณ์อากาศ 7 วัน</span>
                    </span>
                    <span className="text-blue-500 text-base leading-none" aria-hidden="true">›</span>
                  </button>
                </div>
              )}
            </div>

            {/* Footer: Quiet External Reference Links for Bangkok */}
            {selectedProvince === 'bangkok' && (
              <div className="bg-slate-50/90 border-t border-slate-100 px-4 py-2.5 rounded-b-2xl space-y-1.5">
                <div className="text-[11px] font-medium text-slate-500">แหล่งข้อมูล กทม. (เปิดเว็บภายนอก)</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <a
                    href="https://weather.bangkok.go.th/radar"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/70 text-[12px] font-medium text-slate-700 hover:border-blue-200 hover:text-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <span className="truncate">เรดาร์ DDS</span>
                    <ExternalLink className="w-3 h-3 text-slate-400 flex-shrink-0" />
                  </a>
                  <a
                    href="https://floodbangkok.bangkok.go.th"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/70 text-[12px] font-medium text-slate-700 hover:border-blue-200 hover:text-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <span className="truncate">น้ำท่วม BMA</span>
                    <ExternalLink className="w-3 h-3 text-slate-400 flex-shrink-0" />
                  </a>
                </div>
              </div>
            )}
          </div>
          )}
        </div>
      )}

      {/* Click-outside backdrop (dimmed on mobile, transparent on desktop) */}
      {isLayersOpen && (
        <div
          className="fixed inset-0 bg-slate-900/30 sm:bg-transparent z-[780]"
          onClick={() => setIsLayersOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Radar Animation Player (Appears in 2D mode when Rain Radar is active) */}
      {mapViewMode === '2d' && showRainRadar && (
        <div
          className={`absolute bottom-20 sm:bottom-8 left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:w-auto sm:max-w-md z-[750] pointer-events-auto transition-all ${
            isBottomSheetExpanded ? 'hidden lg:block' : ''
          }`}
        >
          <RadarAnimationPlayer
            frames={radarFrames}
            currentIndex={currentRadarIndex}
            onSelectFrame={(idx) => setCurrentRadarIndex(idx)}
            isPlaying={isRadarPlaying}
            onTogglePlay={() => setIsRadarPlaying(!isRadarPlaying)}
            onClose={handleCloseRainRadar}
            isLoading={isRadarLoading}
            error={radarError}
            onRetry={() => setRadarRetryKey((k) => k + 1)}
          />
        </div>
      )}

      {/* Map Legend (Top Left, Collapsible on Mobile, with Severity Scale & Tabular Depth Thresholds) */}
      {mapViewMode === '2d' && (
        <div className={`absolute top-[64px] lg:top-4 left-3 sm:left-4 z-[700] transition-all ${isBottomSheetExpanded ? 'hidden lg:block' : ''}`}>
          <button
            type="button"
            onClick={() => setIsLegendOpen(!isLegendOpen)}
            className={`min-h-[44px] px-3.5 py-2.5 bg-white/95 backdrop-blur-md rounded-2xl shadow-md border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
              isLegendOpen
                ? 'border-blue-200 text-blue-700 bg-white'
                : 'border-slate-200/90 text-slate-800 hover:bg-slate-50'
            }`}
            aria-expanded={isLegendOpen}
            aria-label="คำอธิบายสัญลักษณ์"
          >
            <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0" />
            <span>สัญลักษณ์</span>
            {isLegendOpen ? (
              <ChevronUp className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            )}
          </button>

          {/* Legend Body */}
          {isLegendOpen && (
            <div className="mt-2 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200/90 p-3.5 space-y-3 w-[256px] sm:w-[272px] animate-in fade-in slide-in-from-top-1 duration-150">
              {/* Water Level Severity Ramp (Calm → Critical) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                    <Waves className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                    <span>ระดับน้ำสถานี</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">ปกติ → ล้นตลิ่ง</span>
                </div>

                <div className="space-y-1.5">
                  <div className="grid grid-cols-4 gap-1">
                    <span className="h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    <span className="h-2 rounded-full bg-amber-400" aria-hidden="true" />
                    <span className="h-2 rounded-full bg-orange-500" aria-hidden="true" />
                    <span className="h-2 rounded-full bg-red-500" aria-hidden="true" />
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[10px] font-medium text-slate-700 text-center">
                    <span>ปกติ</span>
                    <span>น้ำน้อย</span>
                    <span>น้ำมาก</span>
                    <span className="text-red-600 font-semibold">ล้นตลิ่ง</span>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-snug">
                    สีเหลืองหมายถึงระดับน้ำน้อย/เฝ้าระวัง ไม่ใช่น้ำล้นตลิ่ง
                  </p>
                </div>
              </div>

              {/* BMA Road & Underpass Flood Sensors (Tabular Depth Rows) */}
              <div className="space-y-2 pt-2.5 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                  <Car className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span>น้ำท่วมถนน กทม. (BMA)</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-slate-700 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0" />
                      ปกติ
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">≤ 5 ซม.</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-slate-700 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400 flex-shrink-0" />
                      เตือนภัย
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">5–10 ซม.</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-slate-700 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500 flex-shrink-0" />
                      วิกฤต
                    </span>
                    <span className="text-[11px] text-red-600 font-semibold tabular-nums">&gt; 10 ซม.</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-slate-500 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-400 flex-shrink-0" />
                      ออฟไลน์
                    </span>
                    <span className="text-[11px] text-slate-400">ไม่มีสัญญาณ</span>
                  </div>
                </div>
              </div>

              {/* Other Markers (Flex Wrap so 1 item never looks orphaned) */}
              <div className="space-y-2 pt-2.5 border-t border-slate-100">
                <div className="text-[11px] font-semibold text-slate-600">จุดแจ้งเตือนอื่น</div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-700 font-medium">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-md bg-cyan-50 text-cyan-700 border border-cyan-200/70 flex items-center justify-center flex-shrink-0">
                      <Gauge className="w-3 h-3" />
                    </span>
                    <span>เขื่อน / อ่างเก็บน้ำ</span>
                  </div>
                  {SHOW_STATIC_FLASH_FLOOD_ALERTS && (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse flex-shrink-0" />
                      <span>น้ำป่าหลาก</span>
                    </div>
                  )}
                  {SHOW_STATIC_SHELTERS && (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 flex-shrink-0" />
                      <span>ศูนย์พักพิง</span>
                    </div>
                  )}
                  {SHOW_STATIC_HIGHWAY_ALERTS && (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 flex-shrink-0" />
                      <span>ทางหลวงท่วม</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

