'use client';

import React, { useMemo, useState } from 'react';
import {
  CloudRain,
  Droplets,
  Wind,
  AlertTriangle,
  Waves,
  Sun,
  TrendingUp,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  MapPin,
  Gauge,
} from 'lucide-react';
import { HighTideAlert, TelemetryStation } from '@/types/telemetry';
import { InsightsApiResponse } from '@/types/insights';
import { THAILAND_PROVINCES } from '@/data/thailand-provinces';

interface QuickInsightsPanelProps {
  insights: InsightsApiResponse | null;
  loading: boolean;
  stations: TelemetryStation[];
  highTide: HighTideAlert | null;
  selectedProvince: string;
  onSelectStation: (station: TelemetryStation) => void;
  onRefresh: () => void;
  onOpenHighTide?: () => void;
  onGoToMap?: () => void;
}

type TopRankTab = 'rain' | 'water' | 'low';

function formatMcm(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '-';
  return val.toLocaleString('th-TH', { maximumFractionDigits: 0 });
}

function getProvinceNameTh(provinceId: string): string {
  if (provinceId === 'all') return 'ทั่วประเทศ';
  return THAILAND_PROVINCES.find((p) => p.id === provinceId)?.name_th || provinceId;
}

export const QuickInsightsPanel: React.FC<QuickInsightsPanelProps> = ({
  insights,
  loading,
  stations,
  highTide,
  selectedProvince,
  onSelectStation,
  onRefresh,
  onOpenHighTide,
  onGoToMap,
}) => {
  const [rankTab, setRankTab] = useState<TopRankTab>('rain');

  const liveStations = useMemo(
    () => stations.filter((s) => s.data_status !== 'STATIC'),
    [stations]
  );

  // Top 10 rainfall (24h)
  const topRainStations = useMemo(() => {
    return [...liveStations]
      .filter((s) => (s.rain_24h_mm ?? 0) > 0)
      .sort((a, b) => (b.rain_24h_mm ?? 0) - (a.rain_24h_mm ?? 0))
      .slice(0, 10);
  }, [liveStations]);

  // Top 10 water level (% capacity or severity) — exclude upstream extreme outliers > 300% from % sorting
  const topWaterStations = useMemo(() => {
    const severityOrder: Record<string, number> = { red: 4, orange: 3, yellow: 2, green: 1 };
    const isValidPct = (v?: number) => v !== undefined && Number.isFinite(v) && v >= 0 && v <= 300;
    return [...liveStations]
      .filter((s) => s.station_type === 'water_level' && s.water_level_m_msl !== undefined)
      .sort((a, b) => {
        const capA = isValidPct(a.capacity_percentage) ? a.capacity_percentage! : -1;
        const capB = isValidPct(b.capacity_percentage) ? b.capacity_percentage! : -1;
        if (capB !== capA) return capB - capA;
        return (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0);
      })
      .slice(0, 10);
  }, [liveStations]);

  // All low water / drought-watch stations (for accurate count) + Top 10 list
  const allLowWaterStations = useMemo(() => {
    return [...liveStations]
      .filter(
        (s) =>
          s.station_type === 'water_level' &&
          (s.severity_label.includes('น้ำน้อย') ||
            (s.capacity_percentage !== undefined && s.capacity_percentage >= 0 && s.capacity_percentage <= 30))
      )
      .sort((a, b) => {
        const capA = a.capacity_percentage !== undefined && a.capacity_percentage >= 0 ? a.capacity_percentage : 999;
        const capB = b.capacity_percentage !== undefined && b.capacity_percentage >= 0 ? b.capacity_percentage : 999;
        return capA - capB;
      });
  }, [liveStations]);

  const lowWaterStations = useMemo(
    () => allLowWaterStations.slice(0, 10),
    [allLowWaterStations]
  );

  // Build province-level air quality overview (average AQI across matching stations)
  const localAirOverview = useMemo(() => {
    if (!insights?.airQuality?.stations?.length || selectedProvince === 'all') return null;
    const provTh = getProvinceNameTh(selectedProvince);
    const shortName = provTh.replace('มหานคร', '').trim();
    const matched = insights.airQuality.stations.filter(
      (s) =>
        s.provinceTh.includes(shortName) ||
        shortName.includes(s.provinceTh) ||
        s.areaTh.includes(shortName)
    );
    if (matched.length === 0) return null;

    const avgAqi = Math.round(matched.reduce((sum, s) => sum + s.aqi, 0) / matched.length);
    const pmMatched = matched.filter((s) => s.pm25 !== null);
    const avgPm25 =
      pmMatched.length > 0
        ? Math.round((pmMatched.reduce((sum, s) => sum + (s.pm25 ?? 0), 0) / pmMatched.length) * 10) / 10
        : null;

    // Dominant pollutant & styling from the worst station in the province (stations are sorted desc by AQI)
    const worst = matched[0];
    const scale = insights.airQuality.aqiScale;

    let labelTh = 'ปานกลาง';
    let colorClass = 'bg-amber-50 text-amber-800 border-amber-200';
    if (scale === 'US_AQI') {
      if (avgAqi <= 50) {
        labelTh = 'ดี';
        colorClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
      } else if (avgAqi <= 100) {
        labelTh = 'ปานกลาง';
        colorClass = 'bg-amber-50 text-amber-800 border-amber-200';
      } else if (avgAqi <= 150) {
        labelTh = 'เริ่มมีผล';
        colorClass = 'bg-orange-50 text-orange-800 border-orange-200';
      } else {
        labelTh = 'มีผลต่อสุขภาพ';
        colorClass = 'bg-red-50 text-red-700 border-red-200';
      }
    } else {
      if (avgAqi <= 25) {
        labelTh = 'ดีมาก';
        colorClass = 'bg-sky-50 text-sky-700 border-sky-200';
      } else if (avgAqi <= 50) {
        labelTh = 'ดี';
        colorClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
      } else if (avgAqi <= 100) {
        labelTh = 'ปานกลาง';
        colorClass = 'bg-amber-50 text-amber-800 border-amber-200';
      } else if (avgAqi <= 200) {
        labelTh = 'เริ่มมีผล';
        colorClass = 'bg-orange-50 text-orange-800 border-orange-200';
      } else {
        labelTh = 'มีผลต่อสุขภาพ';
        colorClass = 'bg-red-50 text-red-700 border-red-200';
      }
    }

    return {
      provinceTh: provTh,
      stationCount: matched.length,
      averageAqi: avgAqi,
      averagePm25: avgPm25,
      aqiScaleLabel: scale === 'US_AQI' ? 'US AQI' : 'TH AQI',
      labelTh,
      colorClass,
      worstStation: worst,
    };
  }, [insights, selectedProvince]);

  const activeRankList =
    rankTab === 'rain'
      ? topRainStations
      : rankTab === 'water'
      ? topWaterStations
      : lowWaterStations;

  const rain3dMax = useMemo(() => {
    const regions = insights?.rainForecast3d?.regions || [];
    return Math.max(30, ...regions.map((r) => r.rainSum3dMm));
  }, [insights]);

  const storm = insights?.storms;
  const air = insights?.airQuality;
  const dams4 = insights?.chaoPhrayaDams;
  const rain3d = insights?.rainForecast3d;
  const drought = insights?.droughtWatch;

  const hasLiveTide = highTide && highTide.data_status === 'LIVE';

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-5 py-4 space-y-3.5 font-sans">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
            ภาพรวมสถานการณ์ทั่วไทย
          </h1>
          <p className="text-xs text-slate-500">
            รวมข้อมูลสำคัญไว้หน้าเดียว — ฝน เขื่อน เจ้าพระยา พายุ ฝุ่น PM2.5 ภัยแล้ง และน้ำหนุน
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onGoToMap && (
            <button
              onClick={onGoToMap}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              <span>ดูบนแผนที่</span>
            </button>
          )}
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>อัปเดต</span>
          </button>
        </div>
      </div>

      {/* Row 1: 4 Instant Scan Summary Pills */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {/* Storm Pill */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-3 shadow-xs">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-indigo-600" />
              พายุเข้าใกล้ไทย
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${
                storm?.status === 'LIVE'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : storm?.status === 'STALE'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              {storm?.status === 'LIVE' ? 'ข้อมูลสด' : storm?.status === 'STALE' ? 'ข้อมูลล่าช้า' : '—'}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            {loading && !insights ? (
              <span className="text-sm font-semibold text-slate-400">กำลังโหลด...</span>
            ) : storm?.status === 'UNAVAILABLE' ? (
              <span className="text-sm font-semibold text-slate-500">ไม่มีข้อมูลสด</span>
            ) : (storm?.activeCount ?? 0) === 0 ? (
              <span className="text-base font-bold text-emerald-700">ไม่มีพายุตอนนี้</span>
            ) : (
              <span className="text-lg font-bold text-red-600">{storm?.activeCount} ลูก</span>
            )}
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
            {storm?.activeCount ? storm.storms[0]?.name : 'จาก สสน. ThaiWater'}
          </p>
        </div>

        {/* 3-Day Rain Risk Pill */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-3 shadow-xs">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <CloudRain className="w-3.5 h-3.5 text-sky-600" />
              ฝน 3 วันสูงสุด
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${
                rain3d?.status === 'LIVE'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : rain3d?.status === 'STALE'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              {rain3d?.status === 'LIVE' ? 'ข้อมูลสด' : rain3d?.status === 'STALE' ? 'ข้อมูลล่าช้า' : '—'}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1">
            {loading && !insights ? (
              <span className="text-sm font-semibold text-slate-400">กำลังโหลด...</span>
            ) : rain3d?.highestRiskRegion ? (
              <>
                <span className="text-lg font-bold text-slate-900">
                  {rain3d.highestRiskRegion.rainSum3dMm.toFixed(1)}
                </span>
                <span className="text-[11px] text-slate-500 font-medium">มม.</span>
              </>
            ) : (
              <span className="text-sm font-semibold text-slate-500">ไม่มีข้อมูลสด</span>
            )}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5 truncate">
            {rain3d?.highestRiskRegion
              ? `${rain3d.highestRiskRegion.regionNameTh} (${rain3d.highestRiskRegion.riskLabelTh})`
              : 'Open-Meteo 6 ภูมิภาค'}
          </p>
        </div>

        {/* Air Quality (AQI) Pill */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-3 shadow-xs">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Wind className="w-3.5 h-3.5 text-amber-600" />
              คุณภาพอากาศ (AQI)
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${
                air?.status === 'STALE' || air?.isFallback
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : air?.status === 'LIVE'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              {air?.status === 'STALE' ? 'ข้อมูลล่าช้า' : air?.isFallback ? 'สำรอง' : air?.status === 'LIVE' ? 'ข้อมูลสด' : '—'}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
            {loading && !insights ? (
              <span className="text-sm font-semibold text-slate-400">กำลังโหลด...</span>
            ) : air?.averageAqi !== null && air?.averageAqi !== undefined ? (
              <>
                <span className="text-lg font-bold text-slate-900">{air.averageAqi}</span>
                <span className="text-[11px] text-slate-500 font-medium">
                  {air.aqiScale === 'US_AQI' ? 'US AQI' : 'TH AQI'}
                </span>
                {air.overallLabelTh && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold border ${air.overallColorClass || 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                    {air.overallLabelTh}
                  </span>
                )}
              </>
            ) : (
              <span className="text-sm font-semibold text-slate-500">ไม่มีข้อมูลสด</span>
            )}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5 truncate">
            {air?.maxStation
              ? `แย่สุด ${air.maxStation.aqi} ที่ ${air.maxStation.provinceTh} (${air.maxStation.dominantLabelTh})`
              : air?.source || 'Air4Thai / Open-Meteo'}
          </p>
        </div>

        {/* 4 Chao Phraya Dams Pill */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-3 shadow-xs">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-blue-600" />
              4 เขื่อนเจ้าพระยา
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${
                dams4?.status === 'LIVE'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : dams4?.status === 'STALE'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              {dams4?.status === 'LIVE' ? 'ข้อมูลสด' : dams4?.status === 'STALE' ? 'ข้อมูลล่าช้า' : '—'}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1">
            {loading && !insights ? (
              <span className="text-sm font-semibold text-slate-400">กำลังโหลด...</span>
            ) : dams4?.dams?.length ? (
              <>
                <span className="text-lg font-bold text-blue-700">
                  {dams4.totalStoragePercent}%
                </span>
                <span
                  className="text-[11px] text-slate-500 font-medium cursor-help"
                  title="เทียบความจุเก็บกักปกติ (รนก.)"
                >
                  ความจุปกติ
                </span>
              </>
            ) : (
              <span className="text-sm font-semibold text-slate-500">ไม่มีข้อมูลสด</span>
            )}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5 truncate">
            {dams4?.totalUsableWaterMcm !== null && dams4?.totalUsableWaterMcm !== undefined
              ? `น้ำใช้การได้ ${formatMcm(dams4.totalUsableWaterMcm)} ล้าน ลบ.ม.`
              : 'ภูมิพล · สิริกิติ์ · ป่าสักฯ · แควน้อยฯ'}
          </p>
        </div>
      </div>

      {/* Row 2: Main Bento Grid (2 columns on desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
        {/* Card A: Top 10 ระดับประเทศ */}
        <section className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                10 อันดับสูงสุดระดับประเทศ
              </h2>
              <p className="text-[11px] text-slate-500">คลิกแต่ละแถวเพื่อดูรายละเอียดสถานี</p>
            </div>
            <div className="inline-flex bg-slate-100 p-0.5 rounded-xl border border-slate-200/80 text-[11px] font-bold">
              <button
                onClick={() => setRankTab('rain')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  rankTab === 'rain' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ฝน 24 ชม.
              </button>
              <button
                onClick={() => setRankTab('water')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  rankTab === 'water' ? 'bg-white text-red-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                น้ำสูงสุด
              </button>
              <button
                onClick={() => setRankTab('low')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  rankTab === 'low' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                น้ำน้อย
              </button>
            </div>
          </div>

          {activeRankList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-xs text-slate-500">
              <CheckCircle2 className="w-6 h-6 text-emerald-500 mb-1.5" />
              <span>
                {rankTab === 'rain'
                  ? 'ไม่มีสถานีที่พบฝนสะสมในช่วง 24 ชม. ล่าสุด'
                  : rankTab === 'low'
                  ? 'ไม่พบสถานีระดับน้ำน้อยผิดปกติจากข้อมูลสดตอนนี้'
                  : 'ยังไม่มีข้อมูลระดับน้ำสด'}
              </span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto pr-0.5">
              {activeRankList.map((st, idx) => {
                const provName = getProvinceNameTh(st.province || '');
                return (
                  <button
                    key={st.id}
                    onClick={() => onSelectStation(st)}
                    className="w-full flex items-center justify-between gap-2 py-2 px-1.5 hover:bg-slate-50 rounded-lg text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md text-[10px] font-bold flex items-center justify-center flex-shrink-0 ${
                          idx < 3
                            ? rankTab === 'rain'
                              ? 'bg-sky-100 text-sky-800'
                              : rankTab === 'water'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-800 truncate">
                          {st.name_th}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          จ.{provName} {st.district ? `• ${st.district}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      {rankTab === 'rain' ? (
                        <span className="text-xs font-bold text-sky-700">
                          {(st.rain_24h_mm ?? 0).toFixed(1)} มม.
                        </span>
                      ) : (
                        <div>
                          <span
                            className={`text-xs font-bold ${
                              st.severity === 'red'
                                ? 'text-red-600'
                                : st.severity === 'orange'
                                ? 'text-orange-600'
                                : st.severity === 'yellow'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {st.capacity_percentage !== undefined &&
                            st.capacity_percentage >= 0 &&
                            st.capacity_percentage <= 300
                              ? `${st.capacity_percentage.toFixed(0)}%`
                              : `${st.water_level_m_msl?.toFixed(2)} ม.`}
                          </span>
                          <div className="text-[9px] text-slate-400">
                            {st.severity_label}
                          </div>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Card B: 4 เขื่อนหลักลุ่มน้ำเจ้าพระยา */}
        <section className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Droplets className="w-4 h-4 text-blue-600" />
                4 เขื่อนหลักลุ่มน้ำเจ้าพระยา
              </h2>
              <p className="text-[11px] text-slate-500">
                น้ำเก็บกักรวม {formatMcm(dams4?.totalStorageMcm)} / {formatMcm(dams4?.totalNormalStorageMcm)} ล้าน ลบ.ม.
                {dams4?.observedAt ? ` • ข้อมูล ${dams4.observedAt}` : ''}
              </p>
            </div>
            <div className="text-right text-[10px] text-slate-500 flex-shrink-0">
              <div>เข้า +{dams4?.totalInflowMcmDay?.toFixed(1) ?? '-'}</div>
              <div>ระบาย -{dams4?.totalReleasedMcmDay?.toFixed(1) ?? '-'}</div>
            </div>
          </div>

          {!dams4?.dams?.length ? (
            <div className="flex-1 flex items-center justify-center py-8 text-xs text-slate-500">
              {loading ? 'กำลังดึงข้อมูล 4 เขื่อนหลัก...' : 'ไม่สามารถดึงข้อมูล 4 เขื่อนหลักได้ชั่วคราว'}
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {dams4.dams.map((dam) => {
                const pct = Math.min(100, Math.max(0, dam.storagePercent));
                const barColor =
                  dam.storagePercent >= 90
                    ? 'bg-orange-500'
                    : dam.storagePercent >= 80
                    ? 'bg-amber-500'
                    : dam.storagePercent <= 30
                    ? 'bg-red-500'
                    : 'bg-blue-600';
                const badgeColor =
                  dam.severity === 'high'
                    ? 'bg-orange-50 text-orange-700 border-orange-200'
                    : dam.severity === 'watch'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : dam.severity === 'low'
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200';

                return (
                  <div key={dam.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-slate-800 truncate">{dam.nameTh}</span>
                        <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-semibold border ${badgeColor}`}>
                          {dam.statusLabel}
                        </span>
                      </div>
                      <span className="font-bold text-slate-900 flex-shrink-0">
                        {dam.storagePercent.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>
                        {dam.usableWaterMcm !== null
                          ? `ใช้การได้ ${formatMcm(dam.usableWaterMcm)} ล้าน ลบ.ม.`
                          : `กักเก็บ ${formatMcm(dam.storageMcm)} / ${formatMcm(dam.normalStorageMcm)} ล้าน ลบ.ม.`}
                      </span>
                      <span>
                        เข้า {dam.inflowMcmDay.toFixed(2)} • ระบาย {dam.releasedMcmDay.toFixed(2)} ล้าน ลบ.ม./วัน
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Card C: ฝนเสี่ยงสะสม 3 วันล่วงหน้า (6 ภูมิภาค) */}
        <section className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <CloudRain className="w-4 h-4 text-sky-600" />
                ความเสี่ยงฝนสะสม 3 วันข้างหน้า
              </h2>
              <p className="text-[11px] text-slate-500">พยากรณ์ 6 ภูมิภาคจาก Open-Meteo</p>
            </div>
          </div>

          {!rain3d?.regions?.length ? (
            <div className="py-6 text-center text-xs text-slate-500">
              {loading ? 'กำลังโหลดพยากรณ์ฝน 3 วัน...' : 'ยังไม่มีข้อมูลพยากรณ์ฝนสด'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {rain3d.regions.map((r) => {
                const widthPct = Math.max(4, Math.min(100, (r.rainSum3dMm / rain3dMax) * 100));
                const barCls =
                  r.riskLevel === 'severe'
                    ? 'bg-red-500'
                    : r.riskLevel === 'high'
                    ? 'bg-orange-500'
                    : r.riskLevel === 'moderate'
                    ? 'bg-sky-500'
                    : 'bg-emerald-400';
                const pillCls =
                  r.riskLevel === 'severe'
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : r.riskLevel === 'high'
                    ? 'bg-orange-50 text-orange-700 border-orange-200'
                    : r.riskLevel === 'moderate'
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200';

                return (
                  <div key={r.regionId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-slate-800">{r.regionNameTh}</span>
                        <span className="text-[10px] text-slate-400 truncate">({r.sampleCityTh})</span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-[11px] font-bold text-slate-800">
                          {r.rainSum3dMm.toFixed(1)} มม.
                        </span>
                        <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-semibold border ${pillCls}`}>
                          {r.riskLabelTh}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${barCls}`} style={{ width: `${widthPct}%` }} />
                    </div>
                    <div className="text-[10px] text-slate-400 flex justify-between">
                      <span>โอกาสตกสูงสุด {r.maxProbPercent}%</span>
                      <span>หนักสุด{r.peakDayLabel} ({r.maxDailyMm.toFixed(1)} มม.)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Card D: คุณภาพอากาศทั่วไทย (Overall AQI + Dominant Pollutant) */}
        <section className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Wind className="w-4 h-4 text-amber-600" />
                คุณภาพอากาศทั่วไทย (AQI)
              </h2>
              <p className="text-[11px] text-slate-500">
                {air?.source || 'Air4Thai / Open-Meteo'}
                {air?.totalStations ? ` • ${air.totalStations} จุด` : ''}
                {air?.aqiScale ? ` • ${air.aqiScale === 'US_AQI' ? 'US AQI' : 'TH AQI'}` : ''}
                {air?.observedAt ? ` • ${air.observedAt}` : ''}
              </p>
            </div>
            {air?.status === 'STALE' ? (
              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200 flex-shrink-0">
                ข้อมูลล่าช้า
              </span>
            ) : air?.isFallback ? (
              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-100 text-slate-600 border border-slate-200 flex-shrink-0">
                โมเดลสำรอง
              </span>
            ) : null}
          </div>

          {!air?.topWorst?.length ? (
            <div className="py-6 text-center text-xs text-slate-500">
              {loading ? 'กำลังโหลดข้อมูลคุณภาพอากาศ...' : 'ไม่สามารถดึงข้อมูลคุณภาพอากาศได้ชั่วคราว'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {localAirOverview && (
                <div className="rounded-xl bg-slate-50 border border-slate-200/90 px-3 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-slate-500">
                      ภาพรวมพื้นที่ที่เลือก • {localAirOverview.stationCount} สถานี
                    </div>
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {localAirOverview.provinceTh}
                    </div>
                    <div className="text-[10px] text-slate-600 truncate mt-0.5">
                      ตัวการหลัก: <span className="font-semibold">{localAirOverview.worstStation.dominantLabelTh}</span>
                      {localAirOverview.worstStation.dominantValue !== null
                        ? ` (${localAirOverview.worstStation.dominantValue} ${localAirOverview.worstStation.dominantUnit})`
                        : ''}
                      {localAirOverview.averagePm25 !== null &&
                      localAirOverview.worstStation.dominantParam !== 'PM25'
                        ? ` • PM2.5 เฉลี่ย ${localAirOverview.averagePm25} µg/m³`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <div className="text-right">
                      <div className="text-base font-bold text-slate-900 leading-none">
                        {localAirOverview.averageAqi}
                      </div>
                      <div className="text-[9px] font-medium text-slate-500 mt-0.5">
                        {localAirOverview.aqiScaleLabel}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${localAirOverview.colorClass}`}>
                      {localAirOverview.labelTh}
                    </span>
                  </div>
                </div>
              )}

              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                พื้นที่อากาศแย่สุดตอนนี้ (แยกตามจังหวัด)
              </div>
              <div className="divide-y divide-slate-100">
                {air.topWorst.slice(0, 5).map((st, idx) => (
                  <div key={st.stationId || idx} className="flex items-center justify-between gap-2 py-1.5">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 truncate flex items-center gap-1.5">
                        <span className="truncate">{st.provinceTh}</span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-100 text-[9px] font-semibold text-slate-600 flex-shrink-0">
                          {st.dominantLabelTh}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 leading-snug break-words" title={st.nameTh}>
                        {st.nameTh}
                        {st.dominantValue !== null ? ` • ${st.dominantValue} ${st.dominantUnit}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs font-bold text-slate-900">
                        {st.aqi} <span className="text-[9px] font-medium text-slate-400">AQI</span>
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.colorClass}`}>
                        {st.levelLabelTh}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Card E: ภัยแล้ง & น้ำทุ่ง */}
        <section className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Sun className="w-4 h-4 text-amber-500" />
                ภัยแล้ง & น้ำทุ่ง
              </h2>
              <p className="text-[11px] text-slate-500">
                คัดจาก 35 เขื่อนหลัก ({drought?.totalDamsChecked || 0} แห่ง) และสถานีวัดน้ำสด
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="rounded-xl bg-red-50/70 border border-red-200/70 p-2 text-center">
              <div className="text-base font-bold text-red-700">
                {drought?.status === 'LIVE' ? drought.criticalLowDamsCount : '—'}
              </div>
              <div className="text-[10px] text-red-800 font-medium">เขื่อน ≤30%</div>
            </div>
            <div className="rounded-xl bg-amber-50/70 border border-amber-200/70 p-2 text-center">
              <div className="text-base font-bold text-amber-700">
                {drought?.status === 'LIVE' ? drought.watchLowDamsCount : '—'}
              </div>
              <div className="text-[10px] text-amber-800 font-medium">เขื่อน 31–50%</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2 text-center">
              <div className="text-base font-bold text-slate-800">
                {allLowWaterStations.length}
              </div>
              <div className="text-[10px] text-slate-600 font-medium">สถานีน้ำน้อย</div>
            </div>
          </div>

          {drought?.lowDams?.length ? (
            <div className="space-y-1.5 mb-3">
              {drought.lowDams.slice(0, 3).map((d) => (
                <div key={d.id} className="flex items-center justify-between text-xs bg-slate-50/80 px-2.5 py-1.5 rounded-lg">
                  <span className="font-medium text-slate-800 truncate">
                    {d.nameTh.startsWith('เขื่อน') ? d.nameTh : `เขื่อน${d.nameTh}`} <span className="text-[10px] text-slate-400">({d.provinceTh})</span>
                  </span>
                  <span
                    className={`font-bold flex-shrink-0 ${
                      d.status === 'critical_low' ? 'text-red-600' : 'text-amber-700'
                    }`}
                  >
                    {d.storagePercent}%
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200/70 rounded-xl px-3 py-2 mb-3">
              ไม่มีเขื่อนหลักที่น้ำต่ำกว่า 50% จากข้อมูลล่าสุด
            </p>
          )}

          <div className="flex flex-wrap gap-2 text-[11px]">
            <a
              href="https://www.thaiwater.net/th/map/drought"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors"
            >
              <span>แผนที่ภัยแล้ง สสน.</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://www.thaiwater.net/th/map/floodplain"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors"
            >
              <span>ติดตามน้ำทุ่ง สสน.</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </section>

        {/* Card F: พายุ & น้ำทะเลหนุนปากแม่น้ำ */}
        <section className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-2.5">
              <Waves className="w-4 h-4 text-cyan-600" />
              พายุ & น้ำทะเลหนุนปากแม่น้ำ
            </h2>

            {/* Storm Block */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 mb-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1">
                <span>สถานะพายุหมุนเขตร้อน</span>
                <span className="text-[10px] font-medium text-slate-500">ThaiWater</span>
              </div>
              {storm?.status === 'UNAVAILABLE' ? (
                <p className="text-xs text-slate-500">ไม่สามารถเชื่อมต่อข้อมูลพายุได้ชั่วคราว</p>
              ) : (storm?.activeCount ?? 0) === 0 ? (
                <p className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                  ไม่พบพายุที่กำลังเคลื่อนตัวเข้าใกล้ประเทศไทย
                </p>
              ) : (
                <div className="space-y-1.5">
                  {storm?.storms.map((st) => (
                    <div key={st.id} className="text-xs text-slate-800 flex items-center justify-between gap-2">
                      <span className="font-bold text-red-700">{st.name} ({st.category})</span>
                      <span className="text-[10px] text-slate-600">
                        {st.windKmh ? `${st.windKmh} กม./ชม.` : st.strengthTh}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Tide / Estuary Block */}
            <div className="rounded-xl bg-cyan-50/50 border border-cyan-200/80 p-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-cyan-900 mb-1">
                <span>น้ำทะเลหนุน / ปากแม่น้ำเจ้าพระยา</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold border ${
                    hasLiveTide
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  {hasLiveTide ? 'ข้อมูลสด' : highTide ? 'ข้อมูลอ้างอิง' : '—'}
                </span>
              </div>
              {highTide ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs text-cyan-950">
                    <div className="font-semibold">
                      +{highTide.morning_peak_m_msl} ม.รทก. ({highTide.morning_peak_time})
                    </div>
                    <div className="text-[10px] text-cyan-800/80 truncate">
                      {highTide.station_name}
                    </div>
                  </div>
                  {onOpenHighTide && (
                    <button
                      onClick={onOpenHighTide}
                      className="text-[11px] font-bold text-cyan-700 hover:text-cyan-900 underline flex-shrink-0 cursor-pointer"
                    >
                      ดูรายละเอียด
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500">ไม่มีข้อมูลระดับน้ำปากแม่น้ำในขณะนี้</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-[11px]">
            <a
              href="https://www.thaiwater.net/th/map/chaopaya-salinity"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors"
            >
              <span>คาดการณ์ความเค็มเจ้าพระยา</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://www.thaiwater.net/th/map/storm-tracking"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors"
            >
              <span>เส้นทางพายุ สสน.</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </section>
      </div>
    </div>
  );
};
