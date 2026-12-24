'use client';

import React from 'react';
import { BkkRoadFloodSensor } from '@/types/bkk-road-flood';
import { 
  AlertTriangle, 
  Car, 
  CloudRain, 
  Waves, 
  Mountain,
  ChevronRight,
  Gauge
} from 'lucide-react';
import { 
  TelemetryStation, 
  HighwayDisasterAlert, 
  HighTideAlert, 
  FlashFloodAlert, 
  DamReservoirInfo,
  SHOW_STATIC_FLASH_FLOOD_ALERTS,
  SHOW_STATIC_TIDE_ALERT,
} from '@/types/telemetry';

interface MetricBannerProps {
  stations: TelemetryStation[];
  highwayAlerts: HighwayDisasterAlert[];
  highTide?: HighTideAlert;
  flashFloodAlerts?: FlashFloodAlert[];
  dams?: DamReservoirInfo[];
  selectedProvince?: string;
  bmaRoadSensors?: BkkRoadFloodSensor[];
  onFilterSeverity?: (severity: string) => void;
  onFilterRoad?: () => void;
  onOpenHighTide?: () => void;
  onOpenFlashFlood?: (flash: FlashFloodAlert) => void;
  onOpenDam?: (dam: DamReservoirInfo) => void;
}

export const MetricBanner: React.FC<MetricBannerProps> = ({
  stations,
  highwayAlerts,
  highTide,
  flashFloodAlerts = [],
  dams = [],
  selectedProvince = 'all',
  bmaRoadSensors = [],
  onFilterSeverity,
  onFilterRoad,
  onOpenHighTide,
  onOpenFlashFlood,
  onOpenDam,
}) => {
  const activeStations = stations.filter((s) => s.data_status !== 'STATIC');
  const overflowStations = activeStations.filter((s) => s.severity === 'red');
  const warningStations = activeStations.filter((s) => s.severity === 'orange');
  const impassableRoads = highwayAlerts.filter((h) => !h.passable);
  
  // Find station with highest 24h rainfall
  const highestRainStation = [...stations].sort(
    (a, b) => (b.rain_24h_mm || 0) - (a.rain_24h_mm || 0)
  )[0];

  const criticalFlash = SHOW_STATIC_FLASH_FLOOD_ALERTS ? flashFloodAlerts.find((f) => f.severity === 'red') : undefined;
  
  // Dynamically select dam based on province or highest % nationwide
  // If Bangkok is selected, show Chao Phraya Barrage Dam (which regulates upstream flow entering Bangkok)
  const activeDam = 
    selectedProvince === 'bangkok'
      ? dams.find((d) => d.id === 'dam-chaophraya') || dams.find((d) => d.province === 'chainat') || dams[0]
      : selectedProvince && selectedProvince !== 'all'
      ? dams.find((d) => d.province === selectedProvince)
      : [...dams].sort((a, b) => b.capacity_percentage - a.capacity_percentage)[0];

  const coastalProvinces = [
    'all', 'bangkok', 'samutprakan', 'samutsakhon', 'samutsongkhram', 
    'chachoengsao', 'prachinburi', 'nonthaburi', 'pathumthani', 'chonburi', 
    'rayong', 'chanthaburi', 'trat', 'phetchaburi', 'prachuapkhirikhan', 
    'chumphon', 'suratthani', 'nakhonsithammarat', 'songkhla', 'pattani', 'narathiwat'
  ];
  const shouldShowTide = SHOW_STATIC_TIDE_ALERT && highTide && coastalProvinces.includes(selectedProvince);

  return (
    <div className="space-y-1.5 font-sans select-none">
      {/* High-Priority Active Alert Ribbon (High Tide & Flash Flood) */}
      {shouldShowTide && (
        <div 
          onClick={onOpenHighTide}
          className="bg-blue-900 text-white rounded-xl sm:rounded-2xl px-3 py-1.5 sm:py-2 shadow-xs flex items-center justify-between gap-2 border border-blue-700 cursor-pointer hover:bg-blue-800 transition-all"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-cyan-400 flex-shrink-0" />
            <span className="text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 truncate">
              <Waves className="w-3.5 h-3.5 text-cyan-300 flex-shrink-0" />
              <span className="truncate">
                {selectedProvince === 'bangkok' ? 'น้ำหนุนเจ้าพระยา (ปากคลองตลาด กทม.)' : 'น้ำทะเลหนุนสูง'}: +{highTide.morning_peak_m_msl} ม.รทก. ({highTide.morning_peak_time}) <span className="text-[10px] font-normal text-blue-200 hidden sm:inline">(เมตรเหนือระดับน้ำทะเลปานกลาง)</span>
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1 text-[10px] sm:text-xs font-medium text-cyan-200 hover:text-white flex-shrink-0">
            <span>ตารางน้ำหนุน</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>
      )}

      {/* Flash flood warning banner if critical */}
      {criticalFlash && (
        <div 
          onClick={() => onOpenFlashFlood && onOpenFlashFlood(criticalFlash)}
          className="bg-red-900 text-white rounded-xl sm:rounded-2xl px-3 py-1.5 shadow-xs flex items-center justify-between gap-2 border border-red-700 cursor-pointer hover:bg-red-800 transition-all"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse flex-shrink-0" />
            <span className="text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 truncate text-white">
              <Mountain className="w-3.5 h-3.5 text-red-300 flex-shrink-0" />
              <span className="truncate">
                เตือนภัยน้ำป่า: {criticalFlash.location_name} ฝนสะสมยอดเขา {criticalFlash.rain_mountain_24h_mm} มม. (เสี่ยงหลากใน {criticalFlash.time_to_flood_hours})
              </span>
            </span>
          </div>
          <div className="flex items-center gap-1 text-[10px] sm:text-xs font-medium text-red-200 flex-shrink-0">
            <span>ดูคำเตือน</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>
      )}

      {/* 4 Core Status Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {/* 1. จุดล้นตลิ่ง (Critical) */}
        <div
          onClick={() => onFilterSeverity && onFilterSeverity('red')}
          className={`flex flex-col justify-between min-h-[82px] p-2.5 rounded-xl border transition-colors cursor-pointer ${
            overflowStations.length > 0
              ? 'bg-red-50/40 border-red-300 hover:border-red-400'
              : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
            <span className={`font-semibold truncate ${overflowStations.length > 0 ? 'text-red-700' : 'text-slate-600'}`}>
              น้ำล้นตลิ่งวิกฤต
            </span>
            <Waves className={`w-3.5 h-3.5 flex-shrink-0 ${overflowStations.length > 0 ? 'text-red-600' : 'text-slate-400'}`} />
          </div>
          <div className="mt-1.5 space-y-0.5">
            {activeStations.length === 0 ? (
              <span className="text-xs sm:text-sm font-semibold text-slate-500 leading-tight">
                ไม่มีข้อมูลสด
              </span>
            ) : (
              <>
                <div className={`inline-flex items-baseline gap-1 font-bold tabular-nums leading-none ${overflowStations.length > 0 ? 'text-red-700' : 'text-slate-500'}`}>
                  <span className="text-xl">{overflowStations.length}</span>
                  <span className="text-[11px] font-normal text-slate-500">สถานี</span>
                </div>
                <div className={`text-[10px] truncate ${overflowStations[0] ? 'font-medium text-red-700' : 'text-emerald-700 font-medium'}`}>
                  {overflowStations[0] ? overflowStations[0].station_code : 'ปกติ'}
                </div>
              </>
            )}
          </div>
        </div>

        {/* 2. จุดจ่อล้น / เตือนภัย */}
        <div
          onClick={() => onFilterSeverity && onFilterSeverity('orange')}
          className={`flex flex-col justify-between min-h-[82px] p-2.5 rounded-xl border transition-colors cursor-pointer ${
            warningStations.length > 0
              ? 'bg-amber-50/50 border-amber-300 hover:border-amber-400'
              : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
            <span className={`font-semibold truncate ${warningStations.length > 0 ? 'text-amber-800' : 'text-slate-600'}`}>
              จ่อล้น / เตือนภัย
            </span>
            <AlertTriangle className={`w-3.5 h-3.5 flex-shrink-0 ${warningStations.length > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
          </div>
          <div className="mt-1.5 space-y-0.5">
            {activeStations.length === 0 ? (
              <span className="text-xs sm:text-sm font-semibold text-slate-500 leading-tight">
                ไม่มีข้อมูลสด
              </span>
            ) : (
              <>
                <div className={`inline-flex items-baseline gap-1 font-bold tabular-nums leading-none ${warningStations.length > 0 ? 'text-slate-900' : 'text-slate-500'}`}>
                  <span className="text-xl">{warningStations.length}</span>
                  <span className="text-[11px] font-normal text-slate-500">จุด</span>
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {warningStations[0] ? `อ.${warningStations[0].district}` : 'ปกติ'}
                </div>
              </>
            )}
          </div>
        </div>

        {/* 3. ถนนถูกตัดขาด / รถเล็กผ่านไม่ได้ */}
        <div
          onClick={() => onFilterRoad && onFilterRoad()}
          className={`flex flex-col justify-between min-h-[82px] p-2.5 rounded-xl border transition-colors cursor-pointer ${
            impassableRoads.length > 0
              ? 'bg-amber-50/50 border-amber-300 hover:border-amber-400'
              : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
            <span className={`font-semibold flex items-center gap-1 truncate ${impassableRoads.length > 0 ? 'text-amber-900' : 'text-slate-600'}`}>
              <Car className={`w-3.5 h-3.5 flex-shrink-0 ${impassableRoads.length > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
              <span className="truncate">ทางหลวงน้ำท่วม</span>
            </span>
            <span className="text-[9px] font-semibold text-slate-500 bg-white border border-slate-200 px-1 py-0.5 rounded flex-shrink-0 leading-none">
              DOH
            </span>
          </div>
          <div className="mt-1.5 space-y-0.5">
            <div className={`inline-flex items-baseline gap-1 font-bold tabular-nums leading-none ${impassableRoads.length > 0 ? 'text-slate-900' : 'text-slate-500'}`}>
              <span className="text-xl">{impassableRoads.length}</span>
              <span className="text-[11px] font-normal text-slate-500">จุดทางขาด</span>
            </div>
            <div className={`text-[10px] font-medium truncate ${impassableRoads.length > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
              {impassableRoads[0] ? impassableRoads[0].route_number : (highwayAlerts[0] ? highwayAlerts[0].route_number : 'ปกติ')}
            </div>
          </div>
        </div>

        {/* 4. เขื่อน / อ่างเก็บน้ำหลัก (หรือ เซนเซอร์น้ำท่วมถนน หากเป็น กทม.) */}
        {selectedProvince === 'bangkok' && bmaRoadSensors.length > 0 ? (() => {
          const floodedCount = bmaRoadSensors.filter((s) => s.status === 'critical' || s.status === 'warning' || (s.waterLevelCm ?? 0) > 0).length;
          return (
            <div
              onClick={() => onFilterRoad && onFilterRoad()}
              className={`flex flex-col justify-between min-h-[82px] p-2.5 rounded-xl border transition-colors cursor-pointer ${
                floodedCount > 0
                  ? 'bg-amber-50/50 border-amber-300 hover:border-amber-400'
                  : 'bg-slate-50/60 border-slate-200 hover:border-blue-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1 min-w-0">
                  <Car className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span className="truncate">เซนเซอร์ กทม.</span>
                </span>
                <span className="text-[9px] font-semibold text-blue-700 bg-white border border-blue-200/80 px-1 py-0.5 rounded flex-shrink-0 leading-none">
                  BMA
                </span>
              </div>
              <div className="mt-1.5 space-y-0.5">
                <div className="inline-flex items-baseline gap-1 font-bold tabular-nums text-slate-900 leading-none">
                  <span className="text-xl">{bmaRoadSensors.length}</span>
                  <span className="text-[11px] font-normal text-slate-500">จุดตรวจ</span>
                </div>
                <div className={`text-[10px] font-medium ${floodedCount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {floodedCount > 0 ? `ท่วม ${floodedCount} จุด` : 'ปกติทุกจุด'}
                </div>
              </div>
            </div>
          );
        })() : (
          <div
            onClick={() => activeDam && onOpenDam && onOpenDam(activeDam)}
            className={`flex flex-col justify-between min-h-[82px] p-2.5 rounded-xl border transition-colors ${
              activeDam ? 'bg-slate-50/60 border-slate-200 hover:border-cyan-300 cursor-pointer' : 'bg-slate-50/40 border-slate-200 opacity-80 cursor-default'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
              <span className="font-semibold text-slate-700 flex items-center gap-1 min-w-0">
                <Gauge className="w-3.5 h-3.5 text-cyan-600 flex-shrink-0" />
                <span className="truncate">{activeDam ? activeDam.name_th : 'เขื่อนในพื้นที่'}</span>
              </span>
              <span className="text-[9px] font-semibold text-cyan-700 bg-white border border-cyan-200/80 px-1 py-0.5 rounded flex-shrink-0 leading-none">
                {activeDam ? `${activeDam.capacity_percentage}%` : 'RID'}
              </span>
            </div>
            <div className="mt-1.5 space-y-0.5">
              <div className="inline-flex items-baseline gap-1 font-bold tabular-nums text-slate-900 leading-none">
                <span className="text-xl">{activeDam ? activeDam.current_storage_mcm : '-'}</span>
                <span className="text-[11px] font-normal text-slate-500">
                  {activeDam ? 'ล้าน ลบ.ม.' : 'ไม่มีเขื่อนใหญ่'}
                </span>
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {activeDam ? `ระบาย ${activeDam.outflow_mcm_day} ลบ.ม./วัน` : 'ปกติ'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
