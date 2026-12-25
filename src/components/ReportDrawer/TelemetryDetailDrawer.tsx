'use client';

import React from 'react';
import { formatBangkokDateTime, formatRelativeBangkokTime } from '@/lib/format/bangkok-time';
import {
  X,
  MapPin,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Car,
  Waves,
  CloudRain,
  ExternalLink,
  PhoneCall,
  Activity,
  Compass,
  ArrowUpRight,
  Mountain,
  Home,
  Utensils,
  Stethoscope,
  Gauge,
  Droplets,
  AlertOctagon,
  CheckCircle2,
} from 'lucide-react';
import { 
  TelemetryStation, 
  HighwayDisasterAlert, 
  SeverityLevel,
  DamReservoirInfo,
  HighTideAlert,
  FlashFloodAlert,
  EvacuationShelter,
  SHOW_STATIC_FLASH_FLOOD_ALERTS,
  SHOW_STATIC_HIGHWAY_ALERTS,
  SHOW_STATIC_TIDE_ALERT,
  SHOW_STATIC_SHELTERS,
} from '@/types/telemetry';

interface TelemetryDetailDrawerProps {
  station: TelemetryStation | null;
  highwayAlert: HighwayDisasterAlert | null;
  dam?: DamReservoirInfo | null;
  flashFlood?: FlashFloodAlert | null;
  shelter?: EvacuationShelter | null;
  highTide?: HighTideAlert | null;
  onClose: () => void;
  onOpenEmergency: () => void;
}

const severityConfig: Record<
  SeverityLevel,
  { label: string; bg: string; text: string; border: string }
> = {
  red: {
    label: 'ล้นตลิ่ง / วิกฤต',
    bg: 'bg-red-500',
    text: 'text-red-700',
    border: 'border-red-200',
  },
  orange: {
    label: 'เตือนภัย (น้ำสูง)',
    bg: 'bg-orange-500',
    text: 'text-orange-700',
    border: 'border-orange-200',
  },
  yellow: {
    label: 'เฝ้าระวัง',
    bg: 'bg-amber-400',
    text: 'text-amber-800',
    border: 'border-amber-200',
  },
  green: {
    label: 'ปกติ',
    bg: 'bg-emerald-500',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
  },
};

export const TelemetryDetailDrawer: React.FC<TelemetryDetailDrawerProps> = ({
  station,
  highwayAlert,
  dam,
  flashFlood,
  shelter,
  highTide,
  onClose,
  onOpenEmergency,
}) => {
  const activeFlashFlood = SHOW_STATIC_FLASH_FLOOD_ALERTS ? flashFlood : null;
  const activeHighwayAlert = SHOW_STATIC_HIGHWAY_ALERTS ? highwayAlert : null;
  const activeHighTide = SHOW_STATIC_TIDE_ALERT ? highTide : null;
  const activeShelter = SHOW_STATIC_SHELTERS ? shelter : null;
  if (!station && !activeHighwayAlert && !dam && !activeFlashFlood && !activeShelter && !activeHighTide) return null;

  // 1. Render Telemetry Station details
  if (station) {
    const isNoBank = station.water_condition === 'no_bank';
    const cfg = isNoBank
      ? { label: 'ไม่มีเกณฑ์ตลิ่ง', bg: 'bg-slate-500', text: 'text-slate-700', border: 'border-slate-200' }
      : severityConfig[station.severity] || severityConfig.yellow;
    const isWater = station.station_type === 'water_level';

    return (
      <div className="fixed inset-y-0 right-0 z-[2000] w-full sm:w-[460px] bg-white shadow-2xl flex flex-col font-sans animate-in slide-in-from-right duration-300 border-l border-slate-200">
        {/* Header */}
        <div className="px-5 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-4 sm:py-4 border-b border-slate-100 flex items-start justify-between bg-slate-50/80 flex-shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                รหัสสถานี: {station.station_code}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold text-white ${cfg.bg}`}>
                {station.severity_label}
              </span>
            </div>
            <h3 className="font-bold text-base sm:text-lg text-slate-900 leading-snug">
              {station.name_th}
            </h3>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {station.province === 'bangkok'
                  ? `แขวง${station.subdistrict} เขต${(station.district || '').replace(/^(เขต|อำเภอ|อ\.)\s*/, '').trim()}`
                  : `ต.${station.subdistrict} อ.${station.district}`}{' '}
                • {station.basin_name?.startsWith('ลุ่มน้ำ') ? station.basin_name : `ลุ่มน้ำ${station.basin_name}`}
              </span>
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-500 hover:text-slate-800 shadow-2xs transition-all active:scale-95 cursor-pointer flex-shrink-0"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-[10px] shadow-xs px-1 text-center">
                {station.source_agency || 'สสน.'}
              </div>
              <div>
                <div className="text-xs font-bold text-blue-950 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                  <span>ข้อมูลเปิดทางการ</span>
                </div>
                <div className="text-[11px] text-blue-700">{station.source_name_th}</div>
              </div>
            </div>
            {station.source_url && (
              <a
                href={station.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-800 p-1 rounded-lg hover:bg-blue-100 transition-colors"
                title="เปิดเว็บแหล่งข้อมูลหลัก"
              >
                <ArrowUpRight className="w-4 h-4" />
              </a>
            )}
          </div>

          {/* Key Hydrological or Road Metrics */}
          {station.station_type === 'highway_flood' ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                <span className="text-xs text-slate-500 block">ระดับน้ำท่วมผิวจราจร</span>
                <span className="text-2xl font-black text-slate-900 mt-0.5 block">
                  {station.water_depth_cm !== undefined ? (
                    <>
                      {station.water_depth_cm} <span className="text-xs font-normal text-slate-600">ซม.</span>
                    </>
                  ) : (
                    <div className="flex flex-col items-center">
                      <span className="text-sm font-bold text-amber-700">ไม่มีข้อมูลสด</span>
                      {(() => {
                        const dtStr = formatBangkokDateTime(station.fetched_at);
                        if (!dtStr) return null;
                        const actionLabel = station.upstream_fetch_ok === false ? 'ลองดึงล่าสุด' : 'ตรวจสอบล่าสุด';
                        return <span className="text-[10px] font-normal text-slate-500 mt-0.5">{actionLabel} {dtStr} น.</span>;
                      })()}
                    </div>
                  )}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  {station.water_depth_cm !== undefined ? (
                    station.water_depth_cm > 0 ? (
                      <b className="text-red-600">มีน้ำท่วมขังบนผิวถนน</b>
                    ) : (
                      <b className="text-emerald-700">ผิวจราจรแห้งปกติ</b>
                    )
                  ) : (
                    <b className="text-slate-500">
                      {station.upstream_fetch_ok === false ? 'ดึงข้อมูลจาก BMA DDS ไม่สำเร็จ' : 'ยังไม่มีสัญญาณตรวจวัดสด'}
                    </b>
                  )}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                <span className="text-xs text-slate-500 block">สถานะการสัญจร</span>
                <span className={`text-2xl font-black mt-0.5 block ${
                  station.passable_for_vehicles ? 'text-emerald-700' : 'text-red-600'
                }`}>
                  {station.passable_for_vehicles ? 'สัญจรได้' : 'ห้ามรถเล็ก'}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block truncate">
                  {station.route_number || 'ถนนสายหลัก'}
                </span>
              </div>
            </div>
          ) : isWater ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                  <span className="text-xs text-slate-500 block">ระยะห่างจากตลิ่ง</span>
                  <span className={`text-2xl font-black mt-0.5 block tabular-nums ${
                    station.diff_from_bank !== undefined && station.diff_from_bank > 0
                      ? 'text-red-600'
                      : station.water_condition === 'low' || station.water_condition === 'critical_low'
                      ? 'text-amber-700'
                      : 'text-slate-900'
                  }`}>
                    {station.diff_from_bank !== undefined ? (
                      <>
                        {Math.abs(station.diff_from_bank).toFixed(2)}{' '}
                        <span className="text-xs font-normal text-slate-600">ม.</span>
                      </>
                    ) : (
                      '-'
                    )}
                  </span>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    {station.diff_from_bank !== undefined && station.diff_from_bank > 0 ? (
                      <b className="text-red-600">สูงกว่าตลิ่ง (ล้นตลิ่ง)</b>
                    ) : station.diff_from_bank !== undefined && station.diff_from_bank < 0 ? (
                      <b className="text-emerald-700">ต่ำกว่าตลิ่ง</b>
                    ) : (
                      <b className="text-slate-600">เสมอริมตลิ่ง</b>
                    )}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5 block tabular-nums">
                    ระดับน้ำ {station.water_level_m_msl ?? '-'} ม.รทก.{' '}
                    {isNoBank || !station.bank_level_m_msl || station.bank_level_m_msl <= 0
                      ? '(ไม่มีข้อมูลตลิ่ง)'
                      : `(ตลิ่ง ${station.bank_level_m_msl} ม.)`}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                  <span className="text-xs text-slate-500 block">ความจุลำน้ำ</span>
                  <span className={`text-2xl font-black mt-0.5 block tabular-nums ${
                    (station.capacity_percentage || 0) >= 100
                      ? 'text-red-600'
                      : station.water_condition === 'high'
                      ? 'text-orange-600'
                      : station.water_condition === 'low' || station.water_condition === 'critical_low'
                      ? 'text-amber-700'
                      : 'text-blue-700'
                  }`}>
                    {station.capacity_percentage !== undefined ? `${station.capacity_percentage.toFixed(0)}%` : '-'}
                  </span>
                  {station.trend ? (
                    <span className={`text-[11px] mt-1 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                      station.trend === 'rising'
                        ? 'bg-orange-100 text-orange-700'
                        : station.trend === 'falling'
                        ? 'bg-sky-100 text-sky-700'
                        : 'bg-slate-200/70 text-slate-600'
                    }`}>
                      {station.trend === 'rising'
                        ? `↗ เพิ่มขึ้น ${station.trend_delta_m !== undefined ? `${Math.round(Math.abs(station.trend_delta_m) * 100)} ซม.` : ''}`
                        : station.trend === 'falling'
                        ? `↘ ลดลง ${station.trend_delta_m !== undefined ? `${Math.round(Math.abs(station.trend_delta_m) * 100)} ซม.` : ''}`
                        : '→ ทรงตัว'}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 mt-1 block">เทียบท้องน้ำ–ระดับตลิ่ง</span>
                  )}
                </div>
              </div>

              {station.capacity_percentage !== undefined && Number.isFinite(station.capacity_percentage) && station.capacity_percentage >= 0 && (
                <div className="px-3.5 py-2.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1.5 tabular-nums">
                    <span>ท้องน้ำ {station.ground_level_m_msl !== undefined ? `${station.ground_level_m_msl} ม.` : '0%'}</span>
                    <span className="font-semibold text-slate-700">{station.capacity_percentage.toFixed(1)}%</span>
                    <span>ตลิ่ง {station.bank_level_m_msl !== undefined ? `${station.bank_level_m_msl} ม.` : '100%'}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        station.capacity_percentage >= 100
                          ? 'bg-red-500'
                          : station.water_condition === 'high'
                          ? 'bg-orange-500'
                          : station.water_condition === 'low' || station.water_condition === 'critical_low'
                          ? 'bg-amber-600'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(Math.max(station.capacity_percentage, 0), 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {station.datum_note && (
                <div className="px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] text-amber-900 leading-snug">
                  ⓘ {station.datum_note}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                <span className="text-xs text-slate-500 block">ปริมาณฝน 24 ชม. สะสม</span>
                <span className="text-2xl font-black text-blue-700 mt-0.5 block">
                  {station.rain_24h_mm ?? 0} <span className="text-xs font-normal text-slate-600">มม.</span>
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  {station.rain_24h_mm && station.rain_24h_mm >= 90 ? 'เกณฑ์ฝนหนักมาก' : station.rain_24h_mm && station.rain_24h_mm >= 35 ? 'เกณฑ์ฝนหนัก' : station.rain_24h_mm && station.rain_24h_mm >= 10 ? 'เกณฑ์ฝนปานกลาง' : (station.rain_24h_mm ?? 0) === 0 ? 'ไม่มีฝน' : 'เกณฑ์ฝนเล็กน้อย'}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                <span className="text-xs text-slate-500 block">ฝนวันนี้ (ตั้งแต่เที่ยงคืน)</span>
                <span className="text-2xl font-black text-slate-900 mt-0.5 block">
                  {station.rain_today_mm ?? 0} <span className="text-xs font-normal text-slate-600">มม.</span>
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  {station.province === 'bangkok' ? 'สถานีวัดน้ำฝน กทม.' : 'สถานีโทรมาตรวัดน้ำฝน'}
                </span>
              </div>
            </div>
          )}

          {/* Situation Assessment */}
          <div className="space-y-1.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
            <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-600" />
              <span>การวิเคราะห์สถานการณ์น้ำหน้าสถานี</span>
            </span>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-normal">
              {station.status_text}
            </p>
            <div className="pt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-200/60 mt-1">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" />
                {station.data_status === 'LIVE' && station.observed_at ? (
                  <span>ตรวจวัดล่าสุด: <b>{formatRelativeBangkokTime(station.observed_at) || ''}</b></span>
                ) : (
                  <span>สถานะข้อมูล: <b>ตำแหน่งอ้างอิง (ยังไม่มีข้อมูลสด)</b></span>
                )}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white border border-slate-200 text-slate-600">
                {station.data_status === 'LIVE' ? 'ข้อมูลสด' : station.data_status === 'STALE' ? 'ข้อมูลล่าช้า' : station.data_status === 'STATIC' ? 'ข้อมูลอ้างอิง' : 'ไม่มีข้อมูล'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-white grid grid-cols-2 gap-2">
          <button
            onClick={onOpenEmergency}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs sm:text-sm border border-red-200 transition-colors"
          >
            <PhoneCall className="w-4 h-4 text-red-500" />
            <span>สายด่วน 1784/1669</span>
          </button>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${station.latitude},${station.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm transition-colors text-center"
          >
            <Compass className="w-4 h-4" />
            <span>นำทางไปพิกัด</span>
          </a>
        </div>
      </div>
    );
  }

  // 2. Render Highway Flood Alert details
  if (activeHighwayAlert) {
    const hw = activeHighwayAlert;
    const isImpassable = !hw.passable;

    return (
      <div className="fixed inset-y-0 right-0 z-[2000] w-full sm:w-[460px] bg-white shadow-2xl flex flex-col font-sans animate-in slide-in-from-right duration-300 border-l border-slate-200">
        <div className="px-5 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-4 sm:py-4 border-b border-slate-100 flex items-start justify-between bg-slate-50/80 flex-shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                {hw.route_number}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold text-white ${
                isImpassable ? 'bg-red-600' : 'bg-amber-500'
              }`}>
                {isImpassable ? 'รถเล็กผ่านไม่ได้' : 'ระวังน้ำท่วมผิวทาง'}
              </span>
            </div>
            <h3 className="font-bold text-base sm:text-lg text-slate-900 leading-snug">
              {hw.road_name}
            </h3>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>อ.{hw.district} • {hw.km_range}</span>
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-500 hover:text-slate-800 shadow-2xs transition-all active:scale-95 cursor-pointer flex-shrink-0"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                ทล.
              </div>
              <div>
                <div className="text-xs font-bold text-amber-950 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                  <span>รายงานเตือนภัยกรมทางหลวง (HDMS Open Data)</span>
                </div>
                <div className="text-[11px] text-amber-800">{hw.source_name_th}</div>
              </div>
            </div>
            <a
              href="https://hdms.doh.go.th/dashboard"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-700 hover:text-amber-900 p-1 rounded-lg hover:bg-amber-100 transition-colors"
            >
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center">
            <span className="text-xs text-slate-500 block">ระดับน้ำท่วมผิวจราจร</span>
            <span className={`text-3xl font-black mt-1 block ${
              isImpassable ? 'text-red-600' : 'text-amber-600'
            }`}>
              {hw.water_height_cm} <span className="text-sm font-normal text-slate-600">ซม.</span>
            </span>
            <span className={`text-xs font-bold mt-1 inline-block px-2.5 py-0.5 rounded-full ${
              isImpassable ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'
            }`}>
              {isImpassable ? 'ช่องทางจราจรถูกตัดขาด / รถเตี้ยห้ามผ่าน' : 'รถทุกประเภทสัญจรได้ด้วยความระมัดระวัง'}
            </span>
          </div>

          <div className="space-y-1.5 bg-slate-50/60 p-3.5 rounded-2xl border border-slate-200">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Car className="w-3.5 h-3.5 text-amber-600" />
              <span>คำแนะนำเส้นทางเลี่ยง & ข้อมูลหน้างาน</span>
            </span>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {hw.detour_info || 'ชะลอความเร็วและปฏิบัติตามป้ายเตือนของเจ้าหน้าที่แขวงทางหลวง'}
            </p>
            <div className="pt-2 text-[11px] text-slate-400 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>อัปเดตแจ้งเตือนเมื่อ: {new Date(hw.updated_at).toLocaleTimeString('th-TH')} น.</span>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-white grid grid-cols-2 gap-2">
          <a
            href="tel:1586"
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs sm:text-sm border border-amber-200 transition-colors"
          >
            <PhoneCall className="w-4 h-4 text-amber-600" />
            <span>สายด่วนทางหลวง 1586</span>
          </a>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${hw.latitude},${hw.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm transition-colors text-center"
          >
            <Compass className="w-4 h-4" />
            <span>นำทางตรวจสอบ</span>
          </a>
        </div>
      </div>
    );
  }

  // 3. Render Dam & Major Reservoir details
  if (dam) {
    const severityTheme = {
      red: {
        badge: 'bg-red-600 text-white',
        cardBg: 'bg-red-50/70',
        cardBorder: 'border-red-200',
        text: 'text-red-800',
        bar: 'bg-red-600',
      },
      orange: {
        badge: 'bg-orange-500 text-white',
        cardBg: 'bg-orange-50/70',
        cardBorder: 'border-orange-200',
        text: 'text-orange-800',
        bar: 'bg-orange-500',
      },
      yellow: {
        badge: 'bg-amber-400 text-amber-950',
        cardBg: 'bg-amber-50/70',
        cardBorder: 'border-amber-200',
        text: 'text-amber-900',
        bar: 'bg-amber-500',
      },
      green: {
        badge: 'bg-emerald-600 text-white',
        cardBg: 'bg-emerald-50/70',
        cardBorder: 'border-emerald-200',
        text: 'text-emerald-800',
        bar: 'bg-emerald-600',
      },
    }[dam.severity] ?? {
      badge: 'bg-emerald-600 text-white',
      cardBg: 'bg-slate-50',
      cardBorder: 'border-slate-200',
      text: 'text-slate-900',
      bar: 'bg-cyan-600',
    };

    const pct = Number.isFinite(dam.capacity_percentage) ? dam.capacity_percentage : 0;
    const remainingMcm = dam.capacity_storage_mcm - dam.current_storage_mcm;
    const isOverCapacity = remainingMcm < 0;
    const netFlow = Math.round((dam.inflow_mcm_day - dam.outflow_mcm_day) * 100) / 100;
    const totalFlow = dam.inflow_mcm_day + dam.outflow_mcm_day;
    const inflowShare = totalFlow > 0 ? Math.max(8, Math.round((dam.inflow_mcm_day / totalFlow) * 100)) : 50;

    const formattedObservedDate = (() => {
      if (!dam.observed_at) return null;
      const datePart = dam.observed_at.slice(0, 10);
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
      if (match) {
        const localDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        return `รายงานประจำวันที่ ${localDate.toLocaleDateString('th-TH', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}`;
      }
      const parsed = new Date(dam.observed_at);
      return Number.isNaN(parsed.getTime())
        ? dam.observed_at
        : `ตรวจวัดล่าสุด ${parsed.toLocaleDateString('th-TH', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}`;
    })();

    const locationText = [
      dam.subdistrict ? `ต.${dam.subdistrict}` : '',
      dam.district ? `อ.${dam.district}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div className="fixed inset-y-0 right-0 z-[2000] w-full sm:w-[460px] bg-white shadow-2xl flex flex-col font-sans animate-in slide-in-from-right duration-300 border-l border-slate-200">
        <div className="px-5 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-4 sm:py-4 border-b border-slate-100 flex items-start justify-between bg-slate-50/80 flex-shrink-0">
          <div className="space-y-1.5 min-w-0 pr-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-100 text-cyan-900 border border-cyan-200">
                เขื่อน & อ่างเก็บน้ำ
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${severityTheme.badge}`}>
                {dam.status_label}
              </span>
            </div>
            <h3 className="font-bold text-lg text-slate-900 leading-snug">
              {dam.name_th}
            </h3>
            {locationText && (
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <span>{locationText}</span>
              </p>
            )}
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-500 hover:text-slate-800 shadow-2xs transition-all active:scale-95 cursor-pointer flex-shrink-0"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Hero Reservoir Storage Gauge */}
          <div className={`p-4 rounded-2xl border ${severityTheme.cardBg} ${severityTheme.cardBorder} space-y-3`}>
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-600">ปริมาณน้ำกักเก็บ</div>
                <div className={`text-4xl font-black tracking-tight tabular-nums leading-none mt-1 ${severityTheme.text}`}>
                  {pct}%
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-medium text-slate-500">
                  {isOverCapacity ? 'เกินความจุปกติ' : 'เหลือพื้นที่รับน้ำ'}
                </div>
                <div className={`text-base font-bold tabular-nums ${isOverCapacity ? 'text-red-700' : 'text-slate-900'}`}>
                  {Math.abs(remainingMcm).toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                  <span className="text-[11px] font-normal text-slate-500 ml-1">ล้าน ลบ.ม.</span>
                </div>
              </div>
            </div>

            <div className="relative pt-1">
              <div className="w-full bg-white/90 h-3.5 rounded-full overflow-hidden border border-black/5 relative">
                <div
                  className={`h-full rounded-full transition-all ${severityTheme.bar}`}
                  style={{ width: `${Math.min(Math.max(pct, 0), 100)}%` }}
                />
                <span className="absolute top-0 bottom-0 left-[80%] w-px bg-slate-500/40" title="80% เกณฑ์เฝ้าระวัง" />
                <span className="absolute top-0 bottom-0 left-[90%] w-px bg-slate-700/50" title="90% เกณฑ์เตือนภัย" />
              </div>
              <div className="relative h-4 mt-1 text-[10px] text-slate-400 tabular-nums">
                <span className="absolute left-0">0%</span>
                <span className="absolute left-[80%] -translate-x-1/2">80%</span>
                <span className="absolute left-[90%] -translate-x-1/2 text-slate-500 font-medium">90%</span>
                <span className="absolute right-0">100%</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-black/5 text-center">
              <div>
                <div className="text-[10.5px] text-slate-500">น้ำปัจจุบัน</div>
                <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                  {dam.current_storage_mcm.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                </div>
              </div>
              <div className="border-x border-black/5">
                <div className="text-[10.5px] text-slate-500">ความจุปกติ</div>
                <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                  {dam.capacity_storage_mcm.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-slate-500">{isOverCapacity ? 'เกินความจุ' : 'รับเพิ่มได้'}</div>
                <div className={`text-sm font-bold tabular-nums mt-0.5 ${isOverCapacity ? 'text-red-700' : 'text-emerald-700'}`}>
                  {Math.abs(remainingMcm).toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>
            <div className="text-[10px] text-slate-500 text-center">หน่วยปริมาตร: ล้านลูกบาศก์เมตร (ล้าน ลบ.ม.)</div>
          </div>

          {/* Water Balance: Inflow vs Outflow */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">สมดุลน้ำรายวัน</span>
              <span className="text-[10.5px] text-slate-400">ล้าน ลบ.ม./วัน</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>น้ำไหลเข้าอ่าง</span>
                </div>
                <div className="text-2xl font-black text-slate-900 tabular-nums mt-1 leading-none">
                  {dam.inflow_mcm_day.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                </div>
              </div>
              <div className="text-right">
                <div className="flex items-center justify-end gap-1.5 text-xs text-slate-500">
                  <span>ระบายออกจากอ่าง</span>
                  <span className="w-2 h-2 rounded-full bg-cyan-600" />
                </div>
                <div className="text-2xl font-black text-slate-900 tabular-nums mt-1 leading-none">
                  {dam.outflow_mcm_day.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {totalFlow > 0 && (
              <div className="w-full h-2 rounded-full overflow-hidden bg-slate-100 flex">
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${inflowShare}%` }} />
                <div className="h-full bg-cyan-600 flex-1 transition-all" />
              </div>
            )}

            <div
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 ${
                netFlow > 0.01
                  ? 'bg-orange-50 text-orange-800 border border-orange-200/80'
                  : netFlow < -0.01
                  ? 'bg-sky-50 text-sky-800 border border-sky-200/80'
                  : 'bg-slate-50 text-slate-700 border border-slate-200/80'
              }`}
            >
              <span>
                {netFlow > 0.01
                  ? '↗ น้ำในอ่างเพิ่มขึ้นสุทธิ'
                  : netFlow < -0.01
                  ? '↘ น้ำในอ่างลดลงสุทธิ'
                  : '→ น้ำไหลเข้าและระบายสมดุล'}
              </span>
              <span className="tabular-nums font-bold">
                {netFlow > 0.01 ? '+' : ''}
                {netFlow.toFixed(2)} ล้าน ลบ.ม./วัน
              </span>
            </div>
          </div>

          {/* Official Source & Date */}
          {(() => {
            const agencyText = dam.agency || '';
            const isEgat = /การไฟฟ้า|กฟผ\.|EGAT/i.test(agencyText);
            const badgeAbbr = isEgat ? 'กฟผ.' : 'ชล.';
            const badgeCls = isEgat ? 'bg-amber-500 text-slate-950' : 'bg-cyan-800 text-white';
            const iconCls = isEgat ? 'text-amber-600' : 'text-cyan-700';
            return (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs flex-shrink-0 ${badgeCls}`}>
                    {badgeAbbr}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1 truncate">
                      <ShieldCheck className={`w-3.5 h-3.5 flex-shrink-0 ${iconCls}`} />
                      <span className="truncate">{dam.agency}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 truncate">
                      <Clock className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">{formattedObservedDate || 'ศูนย์ปฏิบัติการน้ำอัจฉริยะ กรมชลประทาน'}</span>
                    </div>
                  </div>
                </div>
                {dam.source_url && (
                  <a
                    href={dam.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-800 hover:text-cyan-950 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-cyan-50 text-[11px] font-semibold flex items-center gap-1 flex-shrink-0 transition-colors"
                    aria-label="เปิดแหล่งข้อมูลกรมชลประทาน"
                  >
                    <span>ต้นทาง</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            );
          })()}
        </div>

        <div className="p-4 border-t border-slate-100 bg-white grid grid-cols-2 gap-2.5">
          <button
            onClick={onOpenEmergency}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-900 font-bold text-xs sm:text-sm border border-cyan-200 transition-colors cursor-pointer"
          >
            <PhoneCall className="w-4 h-4 text-cyan-700" />
            <span>สายด่วนชลประทาน 1460</span>
          </button>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${dam.latitude},${dam.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm transition-colors text-center"
          >
            <Compass className="w-4 h-4" />
            <span>นำทางไปเขื่อน</span>
          </a>
        </div>
      </div>
    );
  }

  // 4. Render Flash Flood & Mountain Runoff details
  if (activeFlashFlood) {
    const isCriticalFlash = activeFlashFlood.severity === 'red';

    return (
      <div className="fixed inset-y-0 right-0 z-[2000] w-full sm:w-[460px] bg-white shadow-2xl flex flex-col font-sans animate-in slide-in-from-right duration-300 border-l border-slate-200">
        <div className="px-5 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-4 sm:py-4 border-b border-slate-100 flex items-start justify-between bg-slate-50/80 flex-shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-900 border border-rose-200 flex items-center gap-1">
                <Mountain className="w-3 h-3" />
                <span>เตือนภัยน้ำป่าไหลหลาก</span>
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold text-white ${
                isCriticalFlash ? 'bg-red-600' : 'bg-amber-500'
              }`}>
                {activeFlashFlood.severity_label}
              </span>
            </div>
            <h3 className="font-bold text-base sm:text-lg text-slate-900 leading-snug">
              {activeFlashFlood.location_name}
            </h3>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>ต.{activeFlashFlood.subdistrict} อ.{activeFlashFlood.district} • {activeFlashFlood.mountain_range}</span>
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-500 hover:text-slate-800 shadow-2xs transition-all active:scale-95 cursor-pointer flex-shrink-0"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="p-4 bg-rose-50/80 rounded-2xl border border-rose-200 text-center">
            <span className="text-xs text-rose-800 block font-semibold">ปริมาณฝนสะสมบนยอดเขา (24 ชม.)</span>
            <span className="text-3xl font-black text-rose-950 mt-1 block">
              {activeFlashFlood.rain_mountain_24h_mm} <span className="text-sm font-normal text-slate-600">มม.</span>
            </span>
            <span className="text-xs font-bold text-rose-700 mt-1 inline-block bg-white px-2.5 py-0.5 rounded-full border border-rose-200">
              ⏱️ คาดการณ์มวลน้ำหลากลงสู่ชุมชนล่างใน {activeFlashFlood.time_to_flood_hours}
            </span>
          </div>

          <div className="space-y-1.5 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>คำแนะนำการเฝ้าระวัง & อพยพฉุกเฉิน</span>
            </span>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {activeFlashFlood.advisory}
            </p>
            <div className="pt-2 text-[11px] text-slate-400 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>รายงานโดย: {activeFlashFlood.agency}</span>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-white grid grid-cols-2 gap-2">
          <button
            onClick={onOpenEmergency}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm transition-colors shadow-xs"
          >
            <PhoneCall className="w-4 h-4" />
            <span>ขอความช่วยเหลือฉุกเฉิน</span>
          </button>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${activeFlashFlood.latitude},${activeFlashFlood.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm transition-colors text-center"
          >
            <Compass className="w-4 h-4" />
            <span>ตรวจสอบพิกัดเสี่ยง</span>
          </a>
        </div>
      </div>
    );
  }

  // 5. Render Evacuation Shelter details
  if (activeShelter) {
    const occupancyPercent = Math.round((activeShelter.current_occupancy / activeShelter.capacity_persons) * 100);

    return (
      <div className="fixed inset-y-0 right-0 z-[2000] w-full sm:w-[460px] bg-white shadow-2xl flex flex-col font-sans animate-in slide-in-from-right duration-300 border-l border-slate-200">
        <div className="px-5 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-4 sm:py-4 border-b border-slate-100 flex items-start justify-between bg-slate-50/80 flex-shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200 flex items-center gap-1">
                <Home className="w-3 h-3" />
                <span>จุดพักพิง & ศูนย์อพยพ ปภ.</span>
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white">
                {activeShelter.status === 'open' ? 'เปิดรองรับ' : 'ใกล้เต็ม'}
              </span>
            </div>
            <h3 className="font-bold text-base sm:text-lg text-slate-900 leading-snug">
              {activeShelter.name}
            </h3>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>{activeShelter.address}</span>
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-500 hover:text-slate-800 shadow-2xs transition-all active:scale-95 cursor-pointer flex-shrink-0"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Capacity Progress Bar */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-semibold">จำนวนผู้อพยพปัจจุบัน</span>
              <span className="text-sm font-bold text-slate-900">
                {activeShelter.current_occupancy} / {activeShelter.capacity_persons} คน ({occupancyPercent}%)
              </span>
            </div>
            <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${occupancyPercent}%` }}
              />
            </div>
          </div>

          {/* Amenities & Facility Badges */}
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className={`p-2.5 rounded-xl border ${
              activeShelter.has_medical ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 text-slate-400'
            }`}>
              <Stethoscope className="w-4 h-4 mx-auto mb-1" />
              <span className="font-semibold block text-[11px]">หน่วยพยาบาล</span>
              <span className="text-[10px]">{activeShelter.has_medical ? 'พร้อม' : '-'}</span>
            </div>

            <div className={`p-2.5 rounded-xl border ${
              activeShelter.has_food_kitchen ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 text-slate-400'
            }`}>
              <Utensils className="w-4 h-4 mx-auto mb-1" />
              <span className="font-semibold block text-[11px]">โรงครัว/อาหาร</span>
              <span className="text-[10px]">{activeShelter.has_food_kitchen ? 'พร้อม' : '-'}</span>
            </div>

            <div className={`p-2.5 rounded-xl border ${
              activeShelter.has_car_parking ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 text-slate-400'
            }`}>
              <Car className="w-4 h-4 mx-auto mb-1" />
              <span className="font-semibold block text-[11px]">ที่จอดรถหนีน้ำ</span>
              <span className="text-[10px]">{activeShelter.has_car_parking ? 'มีพื้นที่' : '-'}</span>
            </div>
          </div>

          {/* Notes & Contact */}
          <div className="space-y-1.5 bg-slate-50/70 p-3.5 rounded-2xl border border-slate-200">
            <span className="text-xs font-bold text-slate-800">ข้อมูลและสิ่งอำนวยความสะดวก:</span>
            <p className="text-xs text-slate-700 leading-relaxed">
              {activeShelter.notes || 'เปิดบริการตลอด 24 ชม. มีเจ้าหน้าที่ ปภ. และ อสม. คอยอำนวยความสะดวก'}
            </p>
            <div className="pt-2 text-xs text-blue-800 font-semibold">
              ผู้ประสานงาน: {activeShelter.contact_name} ({activeShelter.contact_phone})
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-white grid grid-cols-2 gap-2">
          <a
            href={`tel:${activeShelter.contact_phone.replace(/-/g, '')}`}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm transition-colors shadow-xs"
          >
            <PhoneCall className="w-4 h-4" />
            <span>โทรติดต่อศูนย์</span>
          </a>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${activeShelter.latitude},${activeShelter.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm transition-colors text-center"
          >
            <Compass className="w-4 h-4" />
            <span>นำทางไปศูนย์พักพิง</span>
          </a>
        </div>
      </div>
    );
  }

  // 6. Render High Tide Alert details
  if (activeHighTide) {
    return (
      <div className="fixed inset-y-0 right-0 z-[2000] w-full sm:w-[460px] bg-white shadow-2xl flex flex-col font-sans animate-in slide-in-from-right duration-300 border-l border-slate-200">
        <div className="px-5 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-4 sm:py-4 border-b border-slate-100 flex items-start justify-between bg-slate-50/80 flex-shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-100 text-cyan-900 border border-cyan-200 flex items-center gap-1">
                <Waves className="w-3 h-3" />
                <span>เกณฑ์น้ำทะเลหนุนสูง</span>
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-600 text-white">
                กรมอุทกศาสตร์ กองทัพเรือ
              </span>
            </div>
            <h3 className="font-bold text-base sm:text-lg text-slate-900 leading-snug">
              {activeHighTide.warning_title}
            </h3>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>{activeHighTide.location}</span>
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-500 hover:text-slate-800 shadow-2xs transition-all active:scale-95 cursor-pointer flex-shrink-0"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3.5 bg-cyan-50/80 rounded-2xl border border-cyan-200 text-center">
              <span className="text-xs text-cyan-800 font-semibold block">น้ำหนุนสูงสุดรอบเช้า</span>
              <span className="text-2xl font-black text-cyan-950 mt-1 block">
                +{activeHighTide.morning_peak_m_msl} <span className="text-xs font-normal text-slate-600" title="เมตรเหนือระดับน้ำทะเลปานกลาง">ม.รทก.</span>
              </span>
              <span className="text-[10px] text-cyan-700 block">เมตรเหนือระดับน้ำทะเล</span>
              <span className="text-xs text-cyan-700 font-bold mt-1 block">
                เวลา: {activeHighTide.morning_peak_time}
              </span>
            </div>

            <div className="p-3.5 bg-cyan-50/80 rounded-2xl border border-cyan-200 text-center">
              <span className="text-xs text-cyan-800 font-semibold block">น้ำหนุนสูงสุดรอบค่ำ</span>
              <span className="text-2xl font-black text-cyan-950 mt-1 block">
                +{activeHighTide.evening_peak_m_msl} <span className="text-xs font-normal text-slate-600" title="เมตรเหนือระดับน้ำทะเลปานกลาง">ม.รทก.</span>
              </span>
              <span className="text-[10px] text-cyan-700 block">เมตรเหนือระดับน้ำทะเล</span>
              <span className="text-xs text-cyan-700 font-bold mt-1 block">
                เวลา: {activeHighTide.evening_peak_time}
              </span>
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>ผลกระทบต่อระดับน้ำและการระบายน้ำในพื้นที่</span>
            </span>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {activeHighTide.warning_detail}
            </p>
            <div className="pt-2 text-xs font-semibold text-slate-600">
              พื้นที่ได้รับผลกระทบหลัก: {activeHighTide.affected_districts.join(', ')}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-white grid grid-cols-2 gap-2">
          <button
            onClick={onOpenEmergency}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs sm:text-sm border border-red-200 transition-colors"
          >
            <PhoneCall className="w-4 h-4 text-red-500" />
            <span>สายด่วน 1784</span>
          </button>
          <button
            onClick={onClose}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm transition-colors text-center"
          >
            <span>รับทราบข้อมูล</span>
          </button>
        </div>
      </div>
    );
  }

  return null;
};
