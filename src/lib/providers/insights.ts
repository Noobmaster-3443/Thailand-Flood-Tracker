/**
 * Insights Providers:
 * - ThaiWater live storm tracking (storm_data)
 * - ThaiWater live main dams (thailand_main_dam) -> 4 Chao Phraya dams + drought/low-water watch
 * - Open-Meteo batch 3-day cumulative rain risk across 6 regions of Thailand
 */

import {
  ChaoPhrayaDamItem,
  ChaoPhrayaDamsSummary,
  DroughtWatchSummary,
  LowWaterDamItem,
  RainForecast3dSummary,
  RegionalRainRisk3d,
  StormItem,
  StormSummary,
} from '@/types/insights';
import { getWithCache } from '@/lib/cache/server-cache';
import { fetchRidDams } from '@/lib/providers/rid';
import { THAILAND_PROVINCES } from '@/data/thailand-provinces';
import { evaluateDataFreshness, DAM_DAILY_STALE_MS } from '@/lib/format/bangkok-time';

const THAIWATER_STORM_URL = 'https://api-v3.thaiwater.net/api/v1/thaiwater30/public/storm_data';
const THAIWATER_MAIN_DAM_URL = 'https://api-v3.thaiwater.net/api/v1/thaiwater30/public/thailand_main_dam';

const FOUR_CHAO_PHRAYA_NAMES = ['ภูมิพล', 'สิริกิติ์', 'ป่าสักชลสิทธิ์', 'แควน้อยบำรุงแดน'];

const THAI_REGIONS_SAMPLE = [
  { id: 'north', nameTh: 'ภาคเหนือ', sampleCityTh: 'เชียงใหม่', lat: 18.7883, lng: 98.9853 },
  { id: 'northeast', nameTh: 'ภาคอีสาน', sampleCityTh: 'ขอนแก่น', lat: 16.4322, lng: 102.8236 },
  { id: 'central', nameTh: 'ภาคกลาง', sampleCityTh: 'กรุงเทพฯ', lat: 13.7563, lng: 100.5018 },
  { id: 'east', nameTh: 'ภาคตะวันออก', sampleCityTh: 'ปราจีนบุรี', lat: 14.0509, lng: 101.3728 },
  { id: 'west', nameTh: 'ภาคตะวันตก', sampleCityTh: 'กาญจนบุรี', lat: 14.0228, lng: 99.5328 },
  { id: 'south', nameTh: 'ภาคใต้', sampleCityTh: 'สุราษฎร์ธานี', lat: 9.1382, lng: 99.3217 },
];

export async function fetchThaiWaterStorms(timeoutMs: number = 7000): Promise<StormSummary> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(THAIWATER_STORM_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ThailandFloodTracker/2.0',
        Accept: 'application/json',
      },
      next: { revalidate: 1800 },
    });

    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = await res.json();
    const rawList: any[] = Array.isArray(json?.data) ? json.data : [];

    const storms: StormItem[] = rawList.map((item: any, idx: number) => {
      const wind = Number(item?.storm_wind_speed ?? item?.wind_speed ?? item?.max_wind);
      const pressure = Number(item?.storm_pressure ?? item?.pressure);
      const lat = Number(item?.storm_lat ?? item?.lat);
      const lng = Number(item?.storm_long ?? item?.lng);

      return {
        id: String(item?.id ?? `storm-${idx}`),
        name: String(item?.storm_name_th || item?.storm_name || item?.name || 'พายุหมุนเขตร้อน'),
        category: String(item?.category || item?.storm_type || 'TD'),
        strengthTh: String(item?.storm_scale_text || item?.strength || 'กำลังติดตามเส้นทาง'),
        windKmh: Number.isFinite(wind) && wind > 0 ? Math.round(wind) : null,
        pressureHpa: Number.isFinite(pressure) && pressure > 0 ? Math.round(pressure) : null,
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
        observedAt: item?.storm_datetime || item?.observed_at || null,
        detail: item?.storm_desc || undefined,
      };
    });

    return {
      status: 'LIVE',
      source: 'สสน. (ThaiWater Storm Tracking)',
      activeCount: storms.length,
      storms,
      observedAt: storms[0]?.observedAt || new Date().toISOString(),
    };
  } catch {
    clearTimeout(timer);
    return {
      status: 'UNAVAILABLE',
      source: 'สสน. (ThaiWater Storm Tracking)',
      activeCount: 0,
      storms: [],
      observedAt: null,
    };
  }
}

export async function fetchMainDamsAndDrought(timeoutMs: number = 8000): Promise<{
  chaoPhrayaDams: ChaoPhrayaDamsSummary;
  droughtWatch: DroughtWatchSummary;
}> {
  // 1. Primary source: Shared server cache (`rid_dams`) used by the Map view — Single Source of Truth
  try {
    const ridResult = await getWithCache('rid_dams', () => fetchRidDams(timeoutMs), { ttlSeconds: 3600 });
    const ridDams = ridResult?.data;
    if (Array.isArray(ridDams) && ridDams.length > 0) {
      const latestDate = ridResult.observedAt || ridDams[0]?.observed_at || null;
      const freshness = evaluateDataFreshness(latestDate, DAM_DAILY_STALE_MS, DAM_DAILY_STALE_MS);
      const fourDams: ChaoPhrayaDamItem[] = [];
      const lowDams: LowWaterDamItem[] = [];
      let criticalLowCount = 0;
      let watchLowCount = 0;

      for (const dam of ridDams) {
        const nameTh = dam.name_th.trim();
        const provObj = THAILAND_PROVINCES.find((p) => p.id === dam.province);
        const provinceTh = provObj?.name_th || dam.province || '';
        const storagePercent = dam.capacity_percentage;

        if (storagePercent <= 30) {
          criticalLowCount++;
          lowDams.push({
            id: dam.id,
            nameTh,
            provinceTh,
            storagePercent,
            usableWaterMcm: null,
            status: 'critical_low',
          });
        } else if (storagePercent <= 50) {
          watchLowCount++;
          lowDams.push({
            id: dam.id,
            nameTh,
            provinceTh,
            storagePercent,
            usableWaterMcm: null,
            status: 'watch_low',
          });
        }

        if (FOUR_CHAO_PHRAYA_NAMES.some((n) => nameTh.includes(n))) {
          let severity: ChaoPhrayaDamItem['severity'] = 'normal';
          let statusLabel = 'ปกติ';
          if (storagePercent >= 90) {
            severity = 'high';
            statusLabel = 'น้ำมาก';
          } else if (storagePercent >= 80) {
            severity = 'watch';
            statusLabel = 'เฝ้าระวังน้ำมาก';
          } else if (storagePercent <= 30) {
            severity = 'low';
            statusLabel = 'น้ำน้อยวิกฤติ';
          } else if (storagePercent <= 50) {
            severity = 'watch';
            statusLabel = 'น้ำน้อย';
          }

          fourDams.push({
            id: dam.id,
            nameTh,
            provinceTh,
            storageMcm: Math.round(dam.current_storage_mcm * 10) / 10,
            normalStorageMcm: Math.round(dam.capacity_storage_mcm * 10) / 10,
            storagePercent,
            usableWaterMcm: null,
            usablePercent: null,
            inflowMcmDay: Math.round(dam.inflow_mcm_day * 100) / 100,
            releasedMcmDay: Math.round(dam.outflow_mcm_day * 100) / 100,
            observedAt: dam.observed_at,
            statusLabel,
            severity,
          });
        }
      }

      if (fourDams.length > 0) {
        fourDams.sort((a, b) => {
          const ia = FOUR_CHAO_PHRAYA_NAMES.findIndex((n) => a.nameTh.includes(n));
          const ib = FOUR_CHAO_PHRAYA_NAMES.findIndex((n) => b.nameTh.includes(n));
          return ia - ib;
        });
        lowDams.sort((a, b) => a.storagePercent - b.storagePercent);

        const totalStorageMcm = fourDams.reduce((s, d) => s + d.storageMcm, 0);
        const totalNormalStorageMcm = fourDams.reduce((s, d) => s + d.normalStorageMcm, 0);

        return {
          chaoPhrayaDams: {
            status: freshness.status,
            source: 'กรมชลประทาน (ข้อมูลชุดเดียวกับแผนที่)',
            observedAt: latestDate,
            dams: fourDams,
            totalStorageMcm: Math.round(totalStorageMcm * 10) / 10,
            totalNormalStorageMcm: Math.round(totalNormalStorageMcm * 10) / 10,
            totalStoragePercent:
              totalNormalStorageMcm > 0
                ? Math.round((totalStorageMcm / totalNormalStorageMcm) * 1000) / 10
                : 0,
            totalUsableWaterMcm: null,
            totalInflowMcmDay: Math.round(fourDams.reduce((s, d) => s + d.inflowMcmDay, 0) * 100) / 100,
            totalReleasedMcmDay: Math.round(fourDams.reduce((s, d) => s + d.releasedMcmDay, 0) * 100) / 100,
          },
          droughtWatch: {
            status: freshness.status,
            source: 'กรมชลประทาน (35 เขื่อนหลัก)',
            observedAt: latestDate,
            totalDamsChecked: ridDams.length,
            criticalLowDamsCount: criticalLowCount,
            watchLowDamsCount: watchLowCount,
            lowDams: lowDams.slice(0, 6),
          },
        };
      }
    }
  } catch {
    // Fall through to ThaiWater fallback below
  }

  // 2. Fallback source: ThaiWater main dams if RID API is unavailable
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(THAIWATER_MAIN_DAM_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ThailandFloodTracker/2.0',
        Accept: 'application/json',
      },
      next: { revalidate: 1800 },
    });

    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const raw: any[] = await res.json();
    if (!Array.isArray(raw) || raw.length === 0) {
      throw new Error('Empty thailand_main_dam payload');
    }

    let latestDate: string | null = null;
    const fourDams: ChaoPhrayaDamItem[] = [];
    const lowDams: LowWaterDamItem[] = [];
    let criticalLowCount = 0;
    let watchLowCount = 0;

    for (const item of raw) {
      const nameTh = String(item?.dam?.dam_name?.th || '').trim();
      const provinceTh = String(item?.geocode?.province_name?.th || '').trim();
      const damDate = String(item?.dam_date || '').trim();
      if (damDate && (!latestDate || damDate > latestDate)) {
        latestDate = damDate;
      }

      const storageMcm = Number(item?.dam_storage) || 0;
      const normalStorageMcm = Number(item?.dam?.normal_storage) || 0;
      const storagePercent = Number(item?.dam_storage_percent) || 0;
      const usableRaw = item?.dam_uses_water;
      const usableWaterMcm =
        usableRaw !== null && usableRaw !== undefined && Number.isFinite(Number(usableRaw))
          ? Math.round(Number(usableRaw) * 10) / 10
          : null;
      const usablePctRaw = item?.dam_uses_water_percent_calc ?? item?.dam_uses_water_percent;
      const usablePercent =
        usablePctRaw !== null && usablePctRaw !== undefined && Number.isFinite(Number(usablePctRaw))
          ? Math.round(Number(usablePctRaw) * 10) / 10
          : null;
      const inflowMcmDay = Number(item?.dam_inflow) || 0;
      const releasedMcmDay = Number(item?.dam_released) || 0;

      // Drought / low-water classification across all 35 main dams
      if (storagePercent <= 30) {
        criticalLowCount++;
        lowDams.push({
          id: String(item?.id),
          nameTh,
          provinceTh,
          storagePercent: Math.round(storagePercent * 10) / 10,
          usableWaterMcm,
          status: 'critical_low',
        });
      } else if (storagePercent <= 50) {
        watchLowCount++;
        lowDams.push({
          id: String(item?.id),
          nameTh,
          provinceTh,
          storagePercent: Math.round(storagePercent * 10) / 10,
          usableWaterMcm,
          status: 'watch_low',
        });
      }

      // Match the 4 main Chao Phraya dams
      if (FOUR_CHAO_PHRAYA_NAMES.some((n) => nameTh.includes(n))) {
        let severity: ChaoPhrayaDamItem['severity'] = 'normal';
        let statusLabel = 'ปกติ';
        if (storagePercent >= 90) {
          severity = 'high';
          statusLabel = 'น้ำมาก';
        } else if (storagePercent >= 80) {
          severity = 'watch';
          statusLabel = 'เฝ้าระวังน้ำมาก';
        } else if (storagePercent <= 30) {
          severity = 'low';
          statusLabel = 'น้ำน้อยวิกฤติ';
        } else if (storagePercent <= 50) {
          severity = 'watch';
          statusLabel = 'น้ำน้อย';
        }

        fourDams.push({
          id: String(item?.id),
          nameTh,
          provinceTh,
          storageMcm: Math.round(storageMcm * 10) / 10,
          normalStorageMcm: Math.round(normalStorageMcm * 10) / 10,
          storagePercent: Math.round(storagePercent * 10) / 10,
          usableWaterMcm,
          usablePercent,
          inflowMcmDay: Math.round(inflowMcmDay * 100) / 100,
          releasedMcmDay: Math.round(releasedMcmDay * 100) / 100,
          observedAt: damDate,
          statusLabel,
          severity,
        });
      }
    }

    // Order the 4 Chao Phraya dams consistently
    fourDams.sort((a, b) => {
      const ia = FOUR_CHAO_PHRAYA_NAMES.findIndex((n) => a.nameTh.includes(n));
      const ib = FOUR_CHAO_PHRAYA_NAMES.findIndex((n) => b.nameTh.includes(n));
      return ia - ib;
    });

    lowDams.sort((a, b) => a.storagePercent - b.storagePercent);

    const totalStorageMcm = fourDams.reduce((s, d) => s + d.storageMcm, 0);
    const totalNormalStorageMcm = fourDams.reduce((s, d) => s + d.normalStorageMcm, 0);
    const totalUsableWaterMcm = fourDams.every((d) => d.usableWaterMcm !== null)
      ? Math.round(fourDams.reduce((s, d) => s + (d.usableWaterMcm || 0), 0) * 10) / 10
      : null;

    const damFreshness = evaluateDataFreshness(latestDate, DAM_DAILY_STALE_MS, DAM_DAILY_STALE_MS);

    return {
      chaoPhrayaDams: {
        status: fourDams.length > 0 ? damFreshness.status : 'UNAVAILABLE',
        source: 'สสน. (ThaiWater) / ข้อมูลสำรอง',
        observedAt: latestDate,
        dams: fourDams,
        totalStorageMcm: Math.round(totalStorageMcm * 10) / 10,
        totalNormalStorageMcm: Math.round(totalNormalStorageMcm * 10) / 10,
        totalStoragePercent:
          totalNormalStorageMcm > 0
            ? Math.round((totalStorageMcm / totalNormalStorageMcm) * 1000) / 10
            : 0,
        totalUsableWaterMcm,
        totalInflowMcmDay: Math.round(fourDams.reduce((s, d) => s + d.inflowMcmDay, 0) * 100) / 100,
        totalReleasedMcmDay: Math.round(fourDams.reduce((s, d) => s + d.releasedMcmDay, 0) * 100) / 100,
      },
      droughtWatch: {
        status: damFreshness.status,
        source: 'สสน. (ThaiWater 35 เขื่อนหลัก / ข้อมูลสำรอง)',
        observedAt: latestDate,
        totalDamsChecked: raw.length,
        criticalLowDamsCount: criticalLowCount,
        watchLowDamsCount: watchLowCount,
        lowDams: lowDams.slice(0, 6),
      },
    };
  } catch {
    clearTimeout(timer);
    return {
      chaoPhrayaDams: {
        status: 'UNAVAILABLE',
        source: 'สสน. (ThaiWater) / กรมชลประทาน',
        observedAt: null,
        dams: [],
        totalStorageMcm: 0,
        totalNormalStorageMcm: 0,
        totalStoragePercent: 0,
        totalUsableWaterMcm: null,
        totalInflowMcmDay: 0,
        totalReleasedMcmDay: 0,
      },
      droughtWatch: {
        status: 'UNAVAILABLE',
        source: 'สสน. (ThaiWater 35 เขื่อนหลัก)',
        observedAt: null,
        totalDamsChecked: 0,
        criticalLowDamsCount: 0,
        watchLowDamsCount: 0,
        lowDams: [],
      },
    };
  }
}

export async function fetchRainForecast3d(timeoutMs: number = 8000): Promise<RainForecast3dSummary> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const lats = THAI_REGIONS_SAMPLE.map((r) => r.lat).join(',');
    const lngs = THAI_REGIONS_SAMPLE.map((r) => r.lng).join(',');
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&daily=precipitation_sum,precipitation_probability_max&timezone=Asia%2FBangkok&forecast_days=3`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 ThailandFloodTracker/2.0',
        Accept: 'application/json',
      },
      next: { revalidate: 1800 },
    });

    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = await res.json();
    const list: any[] = Array.isArray(json) ? json : [json];

    const dayLabels = ['วันนี้', 'พรุ่งนี้', 'มะรืนนี้'];

    const regions: RegionalRainRisk3d[] = THAI_REGIONS_SAMPLE.map((region, idx) => {
      const payload = list[idx] || {};
      const sums: number[] = Array.isArray(payload?.daily?.precipitation_sum)
        ? payload.daily.precipitation_sum.map((v: any) => Number(v) || 0)
        : [0, 0, 0];
      const probs: number[] = Array.isArray(payload?.daily?.precipitation_probability_max)
        ? payload.daily.precipitation_probability_max.map((v: any) => Number(v) || 0)
        : [0, 0, 0];

      const rainSum3dMm = Math.round(sums.reduce((a, b) => a + b, 0) * 10) / 10;
      const maxDailyMm = Math.round(Math.max(...sums, 0) * 10) / 10;
      const maxProbPercent = Math.round(Math.max(...probs, 0));
      const peakIdx = sums.indexOf(Math.max(...sums));
      const peakDayLabel = dayLabels[peakIdx] || 'วันนี้';

      let riskLevel: RegionalRainRisk3d['riskLevel'] = 'normal';
      let riskLabelTh = 'เสี่ยงต่ำ';
      if (rainSum3dMm >= 100 || maxDailyMm >= 60) {
        riskLevel = 'severe';
        riskLabelTh = 'เสี่ยงสูงมาก';
      } else if (rainSum3dMm >= 50 || maxDailyMm >= 35) {
        riskLevel = 'high';
        riskLabelTh = 'เสี่ยงสูง';
      } else if (rainSum3dMm >= 20 || maxProbPercent >= 60) {
        riskLevel = 'moderate';
        riskLabelTh = 'ปานกลาง';
      }

      return {
        regionId: region.id,
        regionNameTh: region.nameTh,
        sampleCityTh: region.sampleCityTh,
        rainSum3dMm,
        maxDailyMm,
        maxProbPercent,
        peakDayLabel,
        riskLevel,
        riskLabelTh,
      };
    });

    const sorted = [...regions].sort((a, b) => b.rainSum3dMm - a.rainSum3dMm);

    return {
      status: 'LIVE',
      source: 'Open-Meteo (พยากรณ์ 6 ภูมิภาค)',
      observedAt: new Date().toISOString(),
      regions,
      highestRiskRegion: sorted[0] || null,
    };
  } catch {
    clearTimeout(timer);
    return {
      status: 'UNAVAILABLE',
      source: 'Open-Meteo (พยากรณ์ 6 ภูมิภาค)',
      observedAt: null,
      regions: [],
      highestRiskRegion: null,
    };
  }
}
