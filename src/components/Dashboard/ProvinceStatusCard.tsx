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
import { formatRelativeBangkokTime, formatRainMm } from '@/lib/format/bangkok-time';

interface ProvinceStatusCardProps {
  selectedProvince: string;
  report?: ProvinceStatusReport;
  coverage?: NationwideCoverageSummary;
  onSelectProvince?: (provinceId: string) => void;
}

export const ProvinceStatusCard: React.FC<ProvinceStatusCardProps> = ({
  selectedProvince,
  report,
  coverage,
  onSelectProvince,
}) => {
  const isNationwide = selectedProvince === 'all';
  const currentProvinceObj = THAILAND_PROVINCES.find((p) => p.id === selectedProvince);

  // Status visual themes (crisp white card + inner straight semantic accent bar)
  const statusThemes = {
    CRITICAL: {
      bg: 'bg-white border-slate-200 text-slate-900',
      bar: 'bg-red-600',
      badgeBg: 'bg-red-600 text-white',
      dot: 'bg-red-600',
      iconColor: 'text-red-600',
      icon: ShieldAlert,
    },
    FLOODING: {
      bg: 'bg-white border-slate-200 text-slate-900',
      bar: 'bg-orange-600',
      badgeBg: 'bg-orange-600 text-white',
      dot: 'bg-orange-600',
      iconColor: 'text-orange-600',
      icon: AlertTriangle,
    },
    WARNING: {
      bg: 'bg-white border-slate-200 text-slate-900',
      bar: 'bg-amber-500',
      badgeBg: 'bg-amber-500 text-white',
      dot: 'bg-amber-500',
      iconColor: 'text-amber-600',
      icon: AlertTriangle,
    },
    WATCH: {
      bg: 'bg-white border-slate-200 text-slate-900',
      bar: 'bg-yellow-500',
      badgeBg: 'bg-yellow-500 text-slate-950',
      dot: 'bg-yellow-500',
      iconColor: 'text-yellow-600',
      icon: AlertTriangle,
    },
    NORMAL: {
      bg: 'bg-white border-slate-200 text-slate-900',
      bar: 'bg-emerald-500',
      badgeBg: 'bg-emerald-600 text-white',
      dot: 'bg-emerald-500',
      iconColor: 'text-emerald-600',
      icon: CheckCircle2,
    },
    UNKNOWN: {
      bg: 'bg-slate-50 border-slate-200 text-slate-800',
      bar: 'bg-slate-400',
      badgeBg: 'bg-slate-600 text-white',
      dot: 'bg-slate-400',
      iconColor: 'text-slate-500',
      icon: HelpCircle,
    },
    UNAVAILABLE: {
      bg: 'bg-slate-50 border-slate-200 text-slate-800',
      bar: 'bg-slate-400',
      badgeBg: 'bg-slate-600 text-white',
      dot: 'bg-slate-400',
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
              <div className="flex items-center gap-1.5">
                <h3 className="font-bold text-sm text-slate-900 tracking-tight">
                  สถานการณ์น้ำ 77 จังหวัดทั่วไทย (Nationwide Overview)
                </h3>
                {coverage && freshnessBadge(coverage.liveProvinces > 0 ? 'LIVE' : 'STATIC')}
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
                <span>จุดวัดระดับน้ำอัตโนมัติ</span>
              </span>
              <span className="font-bold text-slate-800 text-[11px]">
                800+ จุดวัด
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SINGLE PROVINCE VIEW
  const theme = statusThemes[report?.status || 'NORMAL'];
  const StatusIcon = theme.icon;

  return (
    <div className={`relative overflow-hidden rounded-xl pl-4 pr-3.5 py-3 border space-y-2.5 font-sans transition-colors ${theme.bg}`}>
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${theme.bar}`} />
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-sm sm:text-base text-slate-900 leading-tight">
              จ.{currentProvinceObj?.name_th || 'ไม่ระบุ'}
              {currentProvinceObj?.region_th ? (
                <span className="font-normal text-slate-500 text-xs ml-1">
                  ({currentProvinceObj.region_th})
                </span>
              ) : null}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${theme.badgeBg}`}>
              {report?.statusLabelTh || 'สถานการณ์ปกติ'}
            </span>
            {freshnessBadge(report?.dataFreshness)}
          </div>
        </div>
        <StatusIcon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${theme.iconColor}`} />
      </div>

      {/* Plain-language summary */}
      {report?.summaryTh && (
        <p className="text-[13px] text-slate-800 font-normal leading-relaxed [font-family:var(--font-ibm-plex),var(--font-prompt),sans-serif]">
          {report.summaryTh}
        </p>
      )}

      {/* Summary of watched stations / reasons */}
      <div className="space-y-1">
        <div className="text-xs font-semibold text-slate-700">
          สรุปจุดที่ต้องจับตา:
        </div>
        {report && report.evidence && report.evidence.length > 0 ? (
          <ul className="space-y-1 [font-family:var(--font-ibm-plex),var(--font-prompt),sans-serif]">
            {report.evidence.map((item, idx) => (
              <li key={idx} className="text-xs text-slate-700 flex items-start gap-1.5 leading-relaxed">
                <span className="text-slate-400 mt-0.5">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-xs text-slate-600 flex items-start gap-1.5 leading-relaxed [font-family:var(--font-ibm-plex),var(--font-prompt),sans-serif]">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span>ระดับน้ำและปริมาณฝนสะสมทุกสถานีในจังหวัดอยู่ในเกณฑ์ปกติ ไม่มีรายงานน้ำท่วมทางสัญจร</span>
          </div>
        )}
      </div>

      {/* Quiet Footer: Metrics + Timestamp + Full Sources (no truncation) */}
      <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-600 [font-family:var(--font-ibm-plex),var(--font-prompt),sans-serif]">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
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

          {report?.observedAt && formatRelativeBangkokTime(report.observedAt) && (
            <span className="inline-flex items-center gap-1 text-slate-500 flex-shrink-0">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>{formatRelativeBangkokTime(report.observedAt)}</span>
            </span>
          )}
        </div>

        <p className="text-[11px] text-slate-500 leading-snug break-words">
          {report?.sources?.length ? `แหล่งข้อมูล: ${report.sources.join(' • ')}` : 'แหล่งข้อมูล: ThaiWater (สสน.) • RID'}
        </p>
      </div>
    </div>
  );
};
