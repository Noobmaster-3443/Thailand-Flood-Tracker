'use client';

import React from 'react';
import { 
  ShieldAlert, 
  AlertTriangle, 
  CheckCircle2, 
  HelpCircle, 
  Clock, 
  Database, 
  Waves, 
  CloudRain, 
  Gauge, 
  Car,
  ChevronRight,
  Globe2,
  Activity
} from 'lucide-react';
import { ProvinceStatusReport, NationwideCoverageSummary, DataStatus } from '@/lib/providers/types';
import { THAILAND_PROVINCES } from '@/data/thailand-provinces';
import { formatRelativeBangkokTime, formatRainMm, isTimestampOverAge, TELEMETRY_VERY_STALE_MS } from '@/lib/format/bangkok-time';

interface ProvinceStatusCardProps {
  selectedProvince: string;
  report?: ProvinceStatusReport;
  coverage?: NationwideCoverageSummary;
  totalStations?: number;
  onSelectProvince?: (provinceId: string) => void;
}

export const ProvinceStatusCard: React.FC<ProvinceStatusCardProps> = ({
  selectedProvince,
  report,
  coverage,
  totalStations,
  onSelectProvince,
}) => {
  const isNationwide = selectedProvince === 'all';
  const currentProvinceObj = THAILAND_PROVINCES.find((p) => p.id === selectedProvince);

  // Status visual themes (open tonal verdict surface — no heavy outer card border)
  const statusThemes = {
    CRITICAL: {
      surface: 'bg-red-50 text-slate-900',
      divider: 'border-red-200/70',
      focal: 'text-red-700',
      headline: 'text-red-950',
      badgeBg: 'bg-red-600 text-white',
      iconColor: 'text-red-600',
      icon: ShieldAlert,
    },
    FLOODING: {
      surface: 'bg-orange-50 text-slate-900',
      divider: 'border-orange-200/70',
      focal: 'text-orange-700',
      headline: 'text-orange-950',
      badgeBg: 'bg-orange-600 text-white',
      iconColor: 'text-orange-600',
      icon: AlertTriangle,
    },
    WARNING: {
      surface: 'bg-amber-50/90 text-slate-900',
      divider: 'border-amber-200/80',
      focal: 'text-amber-700',
      headline: 'text-amber-950',
      badgeBg: 'bg-amber-500 text-white',
      iconColor: 'text-amber-600',
      icon: AlertTriangle,
    },
    WATCH: {
      surface: 'bg-yellow-50/90 text-slate-900',
      divider: 'border-yellow-200/80',
      focal: 'text-yellow-700',
      headline: 'text-yellow-950',
      badgeBg: 'bg-yellow-500 text-slate-950',
      iconColor: 'text-yellow-600',
      icon: AlertTriangle,
    },
    NORMAL: {
      surface: 'bg-emerald-50/80 text-slate-900',
      divider: 'border-emerald-200/70',
      focal: 'text-emerald-700',
      headline: 'text-emerald-950',
      badgeBg: 'bg-emerald-600 text-white',
      iconColor: 'text-emerald-600',
      icon: CheckCircle2,
    },
    UNKNOWN: {
      surface: 'bg-slate-100 text-slate-800',
      divider: 'border-slate-200',
      focal: 'text-slate-600',
      headline: 'text-slate-900',
      badgeBg: 'bg-slate-600 text-white',
      iconColor: 'text-slate-500',
      icon: HelpCircle,
    },
    UNAVAILABLE: {
      surface: 'bg-slate-100 text-slate-800',
      divider: 'border-slate-200',
      focal: 'text-slate-600',
      headline: 'text-slate-900',
      badgeBg: 'bg-slate-600 text-white',
      iconColor: 'text-slate-500',
      icon: HelpCircle,
    },
  };

  const freshnessBadge = (freshness?: DataStatus) => {
    switch (freshness) {
      case 'LIVE':
        return (
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80"
            title="ดึงข้อมูลสำเร็จตามรอบเวลาปกติ"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>ข้อมูลสด</span>
          </span>
        );
      case 'STALE':
        return (
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300"
            title="ดึงข้อมูลใหม่ไม่สำเร็จ แสดงค่าล่าสุดที่มีในระบบ"
          >
            <span>ข้อมูลล่าช้า (ดึงข้อมูลใหม่ไม่สำเร็จ แสดงค่าล่าสุดที่มี)</span>
          </span>
        );
      case 'STATIC':
        return (
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-300"
            title="ข้อมูลอ้างอิงทางการหรือสรุปประจำวัน ไม่ได้ตรวจวัดแบบเรียลไทม์"
          >
            <span>ข้อมูลอ้างอิง (ไม่ได้อัปเดตแบบเรียลไทม์)</span>
          </span>
        );
      default:
        return (
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-300"
            title="ไม่พบข้อมูลจากหน่วยงานต้นทาง"
          >
            <span>ไม่มีข้อมูล</span>
          </span>
        );
    }
  };

  const isThaiWaterOverDay = isTimestampOverAge(coverage?.providerObservedAt?.thaiwater, TELEMETRY_VERY_STALE_MS);

  // NATIONWIDE VIEW
  if (isNationwide) {
    return (
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-xs space-y-2.5 font-sans">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-blue-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <Globe2 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="font-bold text-sm text-slate-900 tracking-tight">
                  สถานการณ์น้ำ 77 จังหวัดทั่วไทย
                </h3>
                {coverage && (
                  isThaiWaterOverDay ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                      ข้อมูลล่าช้าเกิน 1 วัน
                    </span>
                  ) : coverage.providers.thaiwater === 'STALE' ? (
                    freshnessBadge('STALE')
                  ) : (
                    freshnessBadge(coverage.liveProvinces > 0 ? 'LIVE' : 'STATIC')
                  )
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                ประมวลผลจาก ThaiWater (สสน.), กรมชลประทาน, กรมทางหลวง, และ GISTDA
              </p>
            </div>
          </div>

          {coverage && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <span className="text-[11px] bg-slate-100 px-2 py-0.5 rounded-full">
                ตรวจวัดสด: <b className="text-emerald-700">{coverage.liveProvinces}</b> / 77 จังหวัด
              </span>
            </div>
          )}
        </div>

        {/* Severity Breakdown Bar */}
        {coverage && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
            <div className="p-2 rounded-xl bg-red-50/80 border border-red-200 flex items-center justify-between">
              <span className="text-red-800 font-semibold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                <span>วิกฤต/ล้นตลิ่ง</span>
              </span>
              <span className="font-black text-red-950 text-base">
                {coverage.criticalProvincesCount + coverage.floodingProvincesCount}
                <span className="text-[10px] font-normal text-red-700 ml-1">จว.</span>
              </span>
            </div>

            <div className="p-2 rounded-xl bg-amber-50/80 border border-amber-200 flex items-center justify-between">
              <span className="text-amber-800 font-semibold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>เตือนภัย/เฝ้าระวัง</span>
              </span>
              <span className="font-black text-amber-950 text-base">
                {coverage.warningProvincesCount + coverage.watchProvincesCount}
                <span className="text-[10px] font-normal text-amber-700 ml-1">จว.</span>
              </span>
            </div>

            <div className="p-2 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between">
              <span className="text-emerald-800 font-semibold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>ระดับน้ำปกติ</span>
              </span>
              <span className="font-black text-emerald-950 text-base">
                {coverage.normalProvincesCount}
                <span className="text-[10px] font-normal text-emerald-700 ml-1">จว.</span>
              </span>
            </div>

            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600 font-semibold flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-slate-500" />
                <span>จุดตรวจวัดทั้งหมด</span>
              </span>
              <span className="font-bold text-slate-800 text-[11px] tabular-nums">
                {typeof totalStations === 'number'
                  ? `${totalStations.toLocaleString('th-TH')} จุดตรวจ`
                  : '—'}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SINGLE PROVINCE VIEW — Civic Verdict Band
  const theme = statusThemes[report?.status || 'NORMAL'];
  const StatusIcon = theme.icon;
  const affectedCount =
    (report?.metrics?.overflowCount || 0) +
    (report?.metrics?.warningCount || 0);
  const labelCountMatch = report?.statusLabelTh?.match(/(\d+)/);
  const focalCount = affectedCount > 0 ? affectedCount : labelCountMatch ? Number(labelCountMatch[1]) : 0;
  const relativeTime = report?.observedAt ? formatRelativeBangkokTime(report.observedAt) : '';

  return (
    <section className={`rounded-2xl px-4 py-3.5 space-y-3 font-sans ${theme.surface}`}>
      {/* Hero Verdict: single focal number/icon + plain-language answer */}
      <div className="flex items-start gap-3.5">
        <div className={`flex-shrink-0 pt-0.5 ${theme.focal}`}>
          {focalCount > 0 ? (
            <span className="block text-[2.25rem] leading-none font-bold tabular-nums tracking-tight">
              {focalCount}
            </span>
          ) : (
            <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center">
              <StatusIcon className={`w-5 h-5 ${theme.iconColor}`} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className={`text-[15px] sm:text-base font-bold leading-snug ${theme.headline}`}>
            {report?.statusLabelTh || 'สถานการณ์ปกติ'}
          </h3>
          {report?.summaryTh && (
            <p className="text-[13px] text-slate-700 leading-relaxed [font-family:var(--font-ibm-plex),var(--font-prompt),sans-serif]">
              {report.summaryTh}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[11px] text-slate-600 [font-family:var(--font-ibm-plex),var(--font-prompt),sans-serif]">
            {freshnessBadge(report?.dataFreshness)}
            {relativeTime && (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>{relativeTime}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Watched Stations / Evidence */}
      <div className={`pt-2.5 border-t ${theme.divider} space-y-1.5 [font-family:var(--font-ibm-plex),var(--font-prompt),sans-serif]`}>
        <div className="text-xs font-semibold text-slate-800">
          สรุปจุดที่ต้องจับตา:
        </div>
        {report && report.evidence && report.evidence.length > 0 ? (
          <ul className="space-y-1">
            {report.evidence.map((item, idx) => (
              <li key={idx} className="text-[13px] text-slate-700 flex items-start gap-2 leading-relaxed">
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 mt-[7px] ${theme.badgeBg}`} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-[13px] text-slate-700 flex items-start gap-2 leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span>ระดับน้ำและปริมาณฝนสะสมทุกสถานีในจังหวัดอยู่ในเกณฑ์ปกติ ไม่มีรายงานน้ำท่วมทางสัญจร</span>
          </div>
        )}
      </div>

      {/* Quiet Province Context & Full Sources */}
      <div className={`pt-2.5 border-t ${theme.divider} space-y-1 text-[11px] text-slate-600 [font-family:var(--font-ibm-plex),var(--font-prompt),sans-serif]`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-slate-800">
            จ.{currentProvinceObj?.name_th || 'ไม่ระบุ'}
            {currentProvinceObj?.region_th ? ` (${currentProvinceObj.region_th})` : ''}
          </span>
          {report?.metrics && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Waves className="w-3 h-3 text-blue-600 flex-shrink-0" />
              <span>สถานีน้ำ/ฝน: <strong className="font-semibold text-slate-800">{report.metrics.stationCount}</strong> แห่ง</span>
            </span>
          )}
          {report?.metrics && report.metrics.maxRain24h > 0 && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <CloudRain className="w-3 h-3 text-sky-600 flex-shrink-0" />
              <span>ฝนสูงสุด: <strong className="font-semibold text-slate-800">{formatRainMm(report.metrics.maxRain24h)}</strong> มม.</span>
            </span>
          )}
          {report?.metrics && report.metrics.damStoragePercent !== undefined && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Gauge className="w-3 h-3 text-cyan-600 flex-shrink-0" />
              <span>ความจุเขื่อน: <strong className="font-semibold text-slate-800">{Math.round(report.metrics.damStoragePercent)}%</strong></span>
            </span>
          )}
          {report?.metrics && report.metrics.impassableRoadCount > 0 && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Car className="w-3 h-3 text-amber-600 flex-shrink-0" />
              <span>ทางขาด/ท่วมทาง: <strong className="font-semibold text-slate-800">{report.metrics.impassableRoadCount}</strong> จุด</span>
            </span>
          )}
        </div>

        <p className="text-[11px] text-slate-500 leading-relaxed break-words">
          {report?.sources?.length ? `แหล่งข้อมูล: ${report.sources.join(' • ')}` : 'แหล่งข้อมูล: ThaiWater (สสน.) • RID'}
        </p>
      </div>
    </section>
  );
};
