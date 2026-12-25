'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Search, X, RefreshCw, Radio, SlidersHorizontal, ChevronDown, Waves, Car, CloudRain, Anchor, MapPin, RotateCcw, Gauge } from 'lucide-react';
import { formatRainMm, formatRelativeBangkokTime, isTimestampOverAge, TELEMETRY_VERY_STALE_MS } from '@/lib/format/bangkok-time';
import { DashboardFilterState, SeverityLevel } from '@/types/telemetry';
import { DataStatus } from '@/lib/providers/types';
import { PRACHINBURI_DISTRICTS } from '@/data/prachinburi-locations';
import { THAILAND_PROVINCES } from '@/data/thailand-provinces';

export interface RoadFloodMetricInfo {
  floodedCount: number;
  totalSensors: number;
  onClick: () => void;
}

export interface MaxRainMetricInfo {
  amountMm: number;
  stationName: string;
  district: string;
  onClick: () => void;
}

export interface ChaoPhrayaMetricInfo {
  stationName: string;
  waterLevelMsl?: number;
  bankLevelMsl?: number;
  severity: string;
  onClick: () => void;
}

interface TelemetryFilterBarProps {
  filter: DashboardFilterState;
  onFilterChange: (newFilter: DashboardFilterState) => void;
  totalStations: number;
  isAutoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onManualRefresh: () => void;
  isRefreshing: boolean;
  lastUpdated: string | null;
  thaiWaterStatus?: DataStatus;
  availableDistricts?: string[];
  variant?: 'floating' | 'docked';
  onExpandedChange?: (expanded: boolean) => void;
  tideAlert?: {
    morningPeak: number;
    time?: string;
    onClick: () => void;
  };
  flashFloodAlert?: {
    district: string;
    onClick: () => void;
  };
  roadFloodMetric?: RoadFloodMetricInfo;
  maxRainMetric?: MaxRainMetricInfo;
  chaoPhrayaMetric?: ChaoPhrayaMetricInfo;
}

export const TelemetryFilterBar: React.FC<TelemetryFilterBarProps> = ({
  filter,
  onFilterChange,
  totalStations,
  isAutoRefresh,
  onToggleAutoRefresh,
  onManualRefresh,
  isRefreshing,
  lastUpdated,
  thaiWaterStatus,
  availableDistricts = [],
  variant = 'floating',
  onExpandedChange,
  tideAlert,
  flashFloodAlert,
  roadFloodMetric,
  maxRainMetric,
  chaoPhrayaMetric,
}) => {
  const [isExpanded, setIsExpandedState] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const setIsExpanded = (next: boolean) => {
    setIsExpandedState(next);
    onExpandedChange?.(next);
  };

  useEffect(() => {
    if (!isExpanded) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpanded(false);
      }
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExpanded]);

  const isThaiWaterOverDay = isTimestampOverAge(lastUpdated, TELEMETRY_VERY_STALE_MS);
  const isThaiWaterStale = thaiWaterStatus === 'STALE' || isThaiWaterOverDay;

  const activeProvince = filter.province || 'all';
  const currentProvinceObj = THAILAND_PROVINCES.find((p) => p.id === activeProvince);
  const isBangkok = activeProvince === 'bangkok';

  const formatDistrictOptionLabel = (district: string) => {
    const trimmed = district.trim();
    if (isBangkok) {
      if (trimmed.startsWith('เขต') || trimmed === 'กรุงเทพมหานคร') return trimmed;
      return `เขต${trimmed.replace(/^(อำเภอ|อ\.)\s*/, '').trim()}`;
    }
    return trimmed.startsWith('อ.') || trimmed.startsWith('เขต') ? trimmed : `อ.${trimmed}`;
  };

  const severityOptions: {
    value: SeverityLevel | 'all';
    label: string;
    dotColor: string;
    activeClass: string;
    idleClass: string;
  }[] = [
    {
      value: 'all',
      label: 'ทั้งหมด',
      dotColor: 'bg-slate-400',
      activeClass: 'bg-slate-900 text-white border-slate-900 shadow-xs',
      idleClass: 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200',
    },
    {
      value: 'red',
      label: 'ล้นตลิ่ง / วิกฤต',
      dotColor: 'bg-red-500',
      activeClass: 'bg-red-600 text-white border-red-600 shadow-xs',
      idleClass: 'bg-red-50/70 hover:bg-red-100/80 text-red-800 border-red-200/80',
    },
    {
      value: 'orange',
      label: 'เตือนภัย',
      dotColor: 'bg-orange-500',
      activeClass: 'bg-orange-500 text-white border-orange-500 shadow-xs',
      idleClass: 'bg-orange-50/70 hover:bg-orange-100/80 text-orange-800 border-orange-200/80',
    },
    {
      value: 'yellow',
      label: 'เฝ้าระวัง',
      dotColor: 'bg-amber-400',
      activeClass: 'bg-amber-500 text-white border-amber-500 shadow-xs',
      idleClass: 'bg-amber-50/70 hover:bg-amber-100/80 text-amber-900 border-amber-200/80',
    },
    {
      value: 'green',
      label: 'ปกติ',
      dotColor: 'bg-emerald-500',
      activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
      idleClass: 'bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-800 border-emerald-200/80',
    },
  ];

  const quickProvinces = [
    { id: 'all', label: 'ทั่วประเทศ' },
    { id: 'bangkok', label: 'กทม.' },
    { id: 'prachinburi', label: 'ปราจีนบุรี' },
    { id: 'ayutthaya', label: 'อยุธยา' },
    { id: 'nakhonsawan', label: 'นครสวรรค์' },
    { id: 'chiangmai', label: 'เชียงใหม่' },
    { id: 'ubonratchathani', label: 'อุบลราชธานี' },
  ];

  const activeFilterCount =
    (filter.district !== 'all' ? 1 : 0) +
    (filter.severity !== 'all' ? 1 : 0) +
    (filter.searchQuery.trim() !== '' ? 1 : 0);

  const isFiltered =
    activeFilterCount > 0 || (filter.province && filter.province !== 'all');

  const handleProvinceChange = (newProvince: string) => {
    onFilterChange({
      ...filter,
      province: newProvince,
      district: 'all', // reset district on province change
    });
  };

  const isDocked = variant === 'docked';

  const containerClasses = isDocked
    ? 'w-full transition-all font-sans'
    : 'bg-white/95 backdrop-blur-md rounded-2xl shadow-sm border border-slate-200/90 p-1.5 sm:p-2 w-full max-w-[calc(100vw-2rem)] mx-auto transition-all font-sans';

  return (
    <div ref={rootRef} className={`${containerClasses} relative`}>
      {/* Sleek Toolbar Row: aligned 2-row grid on mobile/tablet, single row on desktop */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 xl:gap-2 items-center lg:flex lg:flex-nowrap lg:justify-between min-w-0">
        {/* 1. Province Selector (Mobile Row 1 Left / Desktop Order 1) */}
        <div className="order-1 lg:order-1 min-w-0 w-full lg:w-auto lg:flex-shrink-0">
          <select
            value={activeProvince}
            onChange={(e) => handleProvinceChange(e.target.value)}
            aria-label="เลือกจังหวัด"
            className="w-full lg:max-w-[135px] xl:max-w-[155px] 2xl:max-w-none px-2.5 xl:px-3 py-2 lg:py-1.5 rounded-xl text-xs font-semibold border border-transparent lg:border-slate-200 bg-slate-100/90 lg:bg-slate-50 hover:bg-slate-200/70 lg:hover:bg-slate-100 text-slate-900 outline-none focus:border-blue-500 cursor-pointer transition-colors truncate"
          >
              <option value="bangkok" className="bg-white text-slate-900 font-medium">
                กรุงเทพมหานคร
              </option>
              <option value="all" className="bg-white text-slate-900 font-medium">
                ทั่วประเทศ (77 จังหวัด)
              </option>
              <optgroup label="ภาคกลาง" className="text-slate-800 font-semibold bg-white">
                {THAILAND_PROVINCES.filter((p) => p.region === 'central').map((p) => (
                  <option key={p.id} value={p.id} className="text-slate-900">
                    {p.name_th}
                  </option>
                ))}
              </optgroup>
              <optgroup label="ภาคตะวันออก" className="text-slate-800 font-semibold bg-white">
                {THAILAND_PROVINCES.filter((p) => p.region === 'east').map((p) => (
                  <option key={p.id} value={p.id} className="text-slate-900">
                    {p.name_th}
                  </option>
                ))}
              </optgroup>
              <optgroup label="ภาคเหนือ" className="text-slate-800 font-semibold bg-white">
                {THAILAND_PROVINCES.filter((p) => p.region === 'north').map((p) => (
                  <option key={p.id} value={p.id} className="text-slate-900">
                    {p.name_th}
                  </option>
                ))}
              </optgroup>
              <optgroup label="ภาคตะวันออกเฉียงเหนือ (อีสาน)" className="text-slate-800 font-semibold bg-white">
                {THAILAND_PROVINCES.filter((p) => p.region === 'northeast').map((p) => (
                  <option key={p.id} value={p.id} className="text-slate-900">
                    {p.name_th}
                  </option>
                ))}
              </optgroup>
              <optgroup label="ภาคใต้" className="text-slate-800 font-semibold bg-white">
                {THAILAND_PROVINCES.filter((p) => p.region === 'south').map((p) => (
                  <option key={p.id} value={p.id} className="text-slate-900">
                    {p.name_th}
                  </option>
                ))}
              </optgroup>
              <optgroup label="ภาคตะวันตก" className="text-slate-800 font-semibold bg-white">
                {THAILAND_PROVINCES.filter((p) => p.region === 'west').map((p) => (
                  <option key={p.id} value={p.id} className="text-slate-900">
                    {p.name_th}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* 2. District or Region Selector (Desktop Order 2) */}
          {activeProvince === 'all' ? (
            <div className="hidden lg:block lg:order-2 flex-shrink-0">
              <select
                value={filter.district}
                onChange={(e) => onFilterChange({ ...filter, district: e.target.value })}
                className="px-2.5 py-1.5 bg-white hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-700 border border-slate-200 outline-none cursor-pointer transition-colors max-w-[125px] xl:max-w-[140px] 2xl:max-w-[180px] truncate"
              >
                <option value="all">ทุกภูมิภาค</option>
                <option value="central">ภาคกลาง</option>
                <option value="north">ภาคเหนือ</option>
                <option value="northeast">ภาคตะวันออกเฉียงเหนือ</option>
                <option value="east">ภาคตะวันออก</option>
                <option value="south">ภาคใต้</option>
                <option value="west">ภาคตะวันตก</option>
              </select>
            </div>
          ) : (
            <div className="hidden lg:block lg:order-2 flex-shrink-0">
              <select
                value={filter.district}
                onChange={(e) => onFilterChange({ ...filter, district: e.target.value })}
                className="px-2.5 py-1.5 bg-white hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-700 border border-slate-200 outline-none cursor-pointer transition-colors max-w-[125px] xl:max-w-[140px] 2xl:max-w-[180px] truncate"
              >
                <option value="all">{isBangkok ? 'ทุกเขต' : 'ทุกอำเภอ'} ({currentProvinceObj?.name_th || 'จังหวัดนี้'})</option>
                {availableDistricts && availableDistricts.length > 0 ? (
                  availableDistricts.map((d) => (
                    <option key={d} value={d}>
                      {formatDistrictOptionLabel(d)}
                    </option>
                  ))
                ) : activeProvince === 'prachinburi' ? (
                  PRACHINBURI_DISTRICTS.map((d) => (
                    <option key={d.id} value={d.name_th}>
                      {d.name_th}
                    </option>
                  ))
                ) : null}
              </select>
            </div>
          )}

          {/* 3. Search Input (Mobile Row 2 Left / Desktop Order 3) */}
          <div className="order-3 lg:order-3 relative min-w-0 w-full lg:w-[130px] xl:w-[150px] 2xl:w-[195px] lg:flex-shrink-0">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder={
                activeProvince === 'all'
                  ? 'ค้นหาสถานี, เขื่อน...'
                  : 'ค้นหาสถานี, คลอง...'
              }
              value={filter.searchQuery}
              onChange={(e) => onFilterChange({ ...filter, searchQuery: e.target.value })}
              className="w-full pl-8 pr-7 py-2 lg:py-1.5 rounded-xl bg-slate-100/90 lg:bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs text-slate-900 placeholder-slate-500 border border-transparent lg:border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none transition-all font-normal"
            />
            {filter.searchQuery && (
              <button
                onClick={() => onFilterChange({ ...filter, searchQuery: '' })}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                aria-label="ล้างคำค้นหา"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 4. Severity Selector (Desktop Order 4) */}
          <div className="hidden lg:block lg:order-4 flex-shrink-0">
            <select
              value={filter.severity}
              onChange={(e) => onFilterChange({ ...filter, severity: e.target.value as any })}
              className={`px-2 py-1.5 rounded-xl text-xs font-semibold border outline-none cursor-pointer transition-colors max-w-[105px] xl:max-w-[115px] 2xl:max-w-[140px] truncate ${
                filter.severity !== 'all'
                  ? 'bg-blue-50 text-blue-900 border-blue-200'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <option value="all">ทุกระดับน้ำ</option>
              <option value="red">ล้นตลิ่ง / วิกฤต</option>
              <option value="orange">เตือนภัย (น้ำสูง)</option>
              <option value="yellow">เฝ้าระวัง</option>
              <option value="green">ปกติ</option>
            </select>
          </div>

          {/* 5. Filter Details Toggle Button (Mobile Row 2 Right / Desktop Order 5) */}
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            aria-expanded={isExpanded}
            className={`order-4 lg:order-5 justify-self-end flex-shrink-0 px-3 lg:px-2.5 py-2 lg:py-1.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
              isExpanded
                ? 'bg-slate-900 text-white border-slate-900'
                : activeFilterCount > 0
                ? 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100/80'
                : 'bg-slate-100/90 lg:bg-white hover:bg-slate-200/70 lg:hover:bg-slate-50 text-slate-700 border-transparent lg:border-slate-200'
            }`}
            title="ตัวกรองและทางลัดเพิ่มเติม"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="lg:hidden xl:inline text-xs">ตัวกรอง</span>
            {activeFilterCount > 0 && (
              <span
                className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center ${
                  isExpanded ? 'bg-white/25 text-white' : 'bg-blue-600 text-white'
                }`}
              >
                {activeFilterCount}
              </span>
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                isExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>

        {/* Middle Control Group: Interactive Live Telemetry Metric Badges (Desktop Order 6) */}
        {isDocked && (
          <div className="hidden lg:flex lg:order-6 items-center gap-1 flex-1 min-w-0 px-1 overflow-visible">
            {/* Subtle separator */}
            <div className="h-4 w-px bg-slate-200/80 mx-0.5 flex-shrink-0" />

            {/* Metric 1: Road Flood Status */}
            {roadFloodMetric && (
              <button
                type="button"
                onClick={roadFloodMetric.onClick}
                className={`inline-flex items-center gap-1 px-1.5 xl:px-2 py-1 rounded-xl text-[10.5px] xl:text-[11px] font-semibold border transition-transform cursor-pointer whitespace-nowrap active:scale-95 flex-shrink-0 ${
                  roadFloodMetric.floodedCount > 0
                    ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100 animate-pulse'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/80'
                }`}
                title="จุดตรวจวัดน้ำท่วมขังถนนและอุโมงค์ทางลอด กทม. (คลิกเพื่อดูหมุด)"
              >
                <Car className="w-3.5 h-3.5 flex-shrink-0" />
                <span>
                  <span className="hidden 2xl:inline">ถนนท่วม </span>
                  <strong className="font-bold tabular-nums">
                    {roadFloodMetric.floodedCount > 0 ? `${roadFloodMetric.floodedCount} จุด` : '0 จุด'}
                  </strong>
                  <span className="hidden 2xl:inline font-normal ml-0.5">{roadFloodMetric.floodedCount === 0 ? '(ปกติ)' : ''}</span>
                </span>
              </button>
            )}

            {/* Metric 2: Max Rain 24h */}
            {maxRainMetric && maxRainMetric.amountMm > 0 && (
              <button
                type="button"
                onClick={maxRainMetric.onClick}
                className="inline-flex items-center gap-1 px-1.5 xl:px-2 py-1 rounded-xl text-[10.5px] xl:text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100/80 transition-transform cursor-pointer whitespace-nowrap active:scale-95 flex-shrink-0"
                title={`ฝน 24 ชม. สูงสุดที่ ${maxRainMetric.stationName} (${maxRainMetric.district}) คลิกเพื่อดูสถานี`}
              >
                <CloudRain className="w-3.5 h-3.5 text-sky-600 flex-shrink-0" />
                <span>
                  <span className="hidden 2xl:inline">ฝนสูงสุด </span>
                  <strong className="font-bold text-sky-900 tabular-nums">{formatRainMm(maxRainMetric.amountMm)} มม.</strong>
                  <span className="text-[10px] text-sky-600 font-normal ml-0.5 hidden 2xl:inline">({maxRainMetric.district})</span>
                </span>
              </button>
            )}

            {/* Metric 3: Chao Phraya River Level */}
            {chaoPhrayaMetric && (
              <button
                type="button"
                onClick={chaoPhrayaMetric.onClick}
                className={`inline-flex items-center gap-1 px-1.5 xl:px-2 py-1 rounded-xl text-[10.5px] xl:text-[11px] font-semibold border transition-transform cursor-pointer whitespace-nowrap active:scale-95 flex-shrink-0 ${
                  chaoPhrayaMetric.severity === 'red'
                    ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100 animate-pulse'
                    : chaoPhrayaMetric.severity === 'orange'
                    ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    : chaoPhrayaMetric.severity === 'yellow'
                    ? 'bg-yellow-50 text-yellow-800 border-yellow-200 hover:bg-yellow-100'
                    : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                }`}
                title={`ระดับน้ำแม่น้ำเจ้าพระยา ${chaoPhrayaMetric.stationName} (คลิกเพื่อดูสถานี)`}
              >
                <Waves className="w-3.5 h-3.5 flex-shrink-0" />
                <span>
                  เจ้าพระยา{' '}
                  <strong className="font-bold tabular-nums">
                    {chaoPhrayaMetric.waterLevelMsl !== undefined
                      ? `${chaoPhrayaMetric.waterLevelMsl > 0 ? '+' : ''}${chaoPhrayaMetric.waterLevelMsl} ม.`
                      : chaoPhrayaMetric.severity === 'red'
                      ? 'ล้นตลิ่ง'
                      : chaoPhrayaMetric.severity === 'orange'
                      ? 'น้ำสูง'
                      : chaoPhrayaMetric.severity === 'yellow'
                      ? 'เฝ้าระวัง'
                      : 'ปกติ'}
                  </strong>
                  <span className="text-[10px] text-slate-500 font-normal ml-0.5 hidden 2xl:inline">({chaoPhrayaMetric.stationName})</span>
                </span>
              </button>
            )}

            {/* Metric 4: High Tide Peak */}
            {tideAlert && (
              <button
                type="button"
                onClick={tideAlert.onClick}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 transition-all cursor-pointer whitespace-nowrap active:scale-95 flex-shrink-0"
                title="คาดการณ์น้ำทะเลหนุนสูงเจ้าพระยา ป้อมพระจุลฯ (คลิกเพื่อดูรายละเอียด)"
              >
                <Anchor className="w-3.5 h-3.5 text-indigo-600" />
                <span>
                  หนุนสูง <strong className="font-bold text-indigo-900">+{tideAlert.morningPeak} ม.</strong>
                  {tideAlert.time && (
                    <span className="text-[10px] text-indigo-600 font-normal ml-0.5 hidden xl:inline">({tideAlert.time} น.)</span>
                  )}
                </span>
              </button>
            )}

            {/* Metric 5: Flash Flood Alert */}
            {flashFloodAlert && (
              <button
                type="button"
                onClick={flashFloodAlert.onClick}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-all cursor-pointer whitespace-nowrap animate-pulse active:scale-95 flex-shrink-0"
                title={`เตือนน้ำป่า (${flashFloodAlert.district})`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                <span>เตือนน้ำป่า ({flashFloodAlert.district})</span>
              </button>
            )}
          </div>
        )}

        {/* Right Control Group: Total Counter & Live Auto-Refresh (Mobile Row 1 Right / Desktop Order 7) */}
        <div className="order-2 lg:order-7 justify-self-end flex items-center gap-2 flex-shrink-0">
          {/* Total Stations Counter */}
          <div className="hidden 2xl:flex items-center gap-1 text-[11px] text-slate-500 font-medium whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
            <span><strong className="font-bold text-slate-800">{totalStations.toLocaleString('th-TH')}</strong> จุดตรวจ</span>
          </div>

          {/* Unified Live Sync & Refresh Pill */}
          <div className="flex items-center rounded-xl bg-slate-50 p-0.5 border border-slate-200">
            <button
              type="button"
              onClick={onToggleAutoRefresh}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-transform cursor-pointer ${
                !isAutoRefresh
                  ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                  : isThaiWaterOverDay
                  ? 'bg-rose-600 text-white'
                  : isThaiWaterStale
                  ? 'bg-amber-500 text-white'
                  : 'bg-emerald-600 text-white'
              }`}
              title={
                !isAutoRefresh
                  ? 'ปิดอัปเดตอัตโนมัติ (คลิกเพื่อเปิด)'
                  : isThaiWaterOverDay
                  ? 'เปิดรีเฟรชอัตโนมัติอยู่ แต่ข้อมูลต้นทางค้างเกิน 24 ชม.'
                  : isThaiWaterStale
                  ? 'เปิดรีเฟรชอัตโนมัติอยู่ แต่ข้อมูลต้นทางล่าช้า 6–24 ชม.'
                  : 'อัปเดตอัตโนมัติทุก 60 วินาที (คลิกเพื่อปิด)'
              }
            >
              <Radio className={`w-3.5 h-3.5 ${isAutoRefresh ? 'text-white' : 'text-slate-400'}`} />
              <span className="text-[11px] leading-none whitespace-nowrap">
                {!isAutoRefresh
                  ? 'หยุดอัปเดต'
                  : isThaiWaterOverDay
                  ? 'ค้าง >1 วัน'
                  : isThaiWaterStale
                  ? 'ข้อมูลล่าช้า'
                  : 'อัปเดตสด'}
              </span>
            </button>

            <button
              type="button"
              onClick={onManualRefresh}
              disabled={isRefreshing}
              className="p-1 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-50 transition-all disabled:opacity-50 cursor-pointer ml-0.5"
              title="กดเพื่อดึงข้อมูลสดทันที"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Redesigned Collapsible Filter Panel — Floating Popover on Desktop with Click-Outside */}
      {isExpanded && (
        <>
          <div
            className="hidden lg:block fixed inset-0 z-[940] bg-slate-900/15 backdrop-blur-[1px]"
            onClick={() => setIsExpanded(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="ตัวกรองละเอียด & ทางลัด"
            className="relative z-[960] mt-2.5 lg:absolute lg:top-full lg:left-[180px] xl:left-[240px] lg:right-auto lg:w-[680px] xl:w-[740px] lg:max-w-[calc(100vw-280px)] lg:mt-2 rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200 max-h-[65vh] sm:max-h-[75vh] overflow-y-auto"
          >
          {/* Panel Header */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-100">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center flex-shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
              </span>
              <span className="text-xs font-bold text-slate-800 truncate">
                ตัวกรองละเอียด & ทางลัด
              </span>
              {activeFilterCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 flex-shrink-0">
                  ใช้งาน {activeFilterCount} เงื่อนไข
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              {isFiltered && (
                <button
                  type="button"
                  onClick={() =>
                    onFilterChange({
                      ...filter,
                      district: 'all',
                      severity: 'all',
                      searchQuery: '',
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/70 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>ล้างตัวกรอง</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                title="ปิดเมนูตัวกรอง"
                aria-label="ปิดเมนูตัวกรอง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Panel Body: Structured 2-Column Layout on Desktop */}
          <div className="p-3.5 space-y-3.5">
            {/* Mobile & Tablet District or Region Selector */}
            <div className="lg:hidden">
              <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                {activeProvince === 'all' ? 'เลือกภูมิภาค' : isBangkok ? 'เลือกเขต' : 'เลือกอำเภอ'}
              </label>
              {activeProvince === 'all' ? (
                <select
                  value={filter.district}
                  onChange={(e) => onFilterChange({ ...filter, district: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 rounded-xl text-xs font-semibold text-slate-800 border border-slate-200 outline-none focus:border-blue-500"
                >
                  <option value="all">ทุกภูมิภาค (ทั่วประเทศ)</option>
                  <option value="central">ภาคกลาง</option>
                  <option value="north">ภาคเหนือ</option>
                  <option value="northeast">ภาคตะวันออกเฉียงเหนือ (อีสาน)</option>
                  <option value="east">ภาคตะวันออก</option>
                  <option value="south">ภาคใต้</option>
                  <option value="west">ภาคตะวันตก</option>
                </select>
              ) : (
                <select
                  value={filter.district}
                  onChange={(e) => onFilterChange({ ...filter, district: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 rounded-xl text-xs font-semibold text-slate-800 border border-slate-200 outline-none focus:border-blue-500"
                >
                  <option value="all">
                    {isBangkok ? 'ทุกเขต' : 'ทุกอำเภอ'} ({currentProvinceObj?.name_th || 'จังหวัดนี้'})
                  </option>
                  {availableDistricts && availableDistricts.length > 0 ? (
                    availableDistricts.map((d) => (
                      <option key={d} value={d}>
                        {formatDistrictOptionLabel(d)}
                      </option>
                    ))
                  ) : activeProvince === 'prachinburi' ? (
                    PRACHINBURI_DISTRICTS.map((d) => (
                      <option key={d.id} value={d.name_th}>
                        {d.name_th}
                      </option>
                    ))
                  ) : null}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {/* Group 1: Quick Region / Province Shortcuts */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>ทางลัดพื้นที่สำคัญ</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickProvinces.map((prov) => {
                    const isActive = activeProvince === prov.id;
                    return (
                      <button
                        key={prov.id}
                        type="button"
                        onClick={() => handleProvinceChange(prov.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-transform cursor-pointer active:scale-95 ${
                          isActive
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/90'
                        }`}
                      >
                        {prov.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Group 2: Severity Level Filter Chips */}
              <div className="space-y-2 lg:border-l lg:border-slate-100 lg:pl-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                  <Gauge className="w-3.5 h-3.5 text-amber-600" />
                  <span>เกณฑ์ระดับน้ำ</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {severityOptions.map((opt) => {
                    const isActive = filter.severity === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onFilterChange({ ...filter, severity: opt.value })}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer active:scale-95 ${
                          isActive ? opt.activeClass : opt.idleClass
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isActive ? 'bg-white' : opt.dotColor
                          }`}
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Panel Footer: Source Status & Total Count */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-slate-50/70 border-t border-slate-100 text-[11px] text-slate-500">
            <div className="inline-flex items-center gap-1.5 font-medium">
              <span
                className={`w-2 h-2 rounded-full ${
                  isThaiWaterOverDay
                    ? 'bg-rose-500'
                    : thaiWaterStatus === 'LIVE'
                    ? 'bg-emerald-500'
                    : thaiWaterStatus === 'STALE'
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
                }`}
              />
              <span className={isThaiWaterOverDay ? 'text-rose-700 font-semibold' : ''}>
                {isThaiWaterOverDay
                  ? 'คำเตือน: ข้อมูล สสน. ล่าช้าเกิน 1 วัน'
                  : thaiWaterStatus === 'LIVE'
                  ? 'ข้อมูลสด สสน.'
                  : thaiWaterStatus === 'STALE'
                  ? 'ข้อมูลล่าช้า สสน. (แสดงค่าล่าสุด)'
                  : 'ข้อมูลอ้างอิง สสน.'}
              </span>
              <span className="text-slate-300">•</span>
              <span>{lastUpdated ? formatRelativeBangkokTime(lastUpdated) || 'ไม่พบเวลาตรวจวัด' : 'ไม่พบเวลาตรวจวัด'}</span>
            </div>
            <div className="font-semibold text-slate-700">
              แสดงผล <span className="text-blue-700">{totalStations.toLocaleString('th-TH')}</span> จุดตรวจ
            </div>
          </div>
        </div>
        </>
      )}
    </div>
  );
};
