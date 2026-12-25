/**
 * ThaiWater (HII) Official Telemetry Provider
 * Sourced directly from Hydro-Informatics Institute (HII / สสน.) Open Data APIs.
 * Covers official real-time water level and rainfall telemetry across all 77 provinces.
 */

import { TelemetryStation, SeverityLevel } from '@/types/telemetry';
import { DataResult, DataStatus } from './types';
import { findProvinceByCode, findProvinceByName, findClosestProvince } from '@/data/thailand-provinces';
import { evaluateDataFreshness, TELEMETRY_STALE_MS } from '@/lib/format/bangkok-time';

const THAIWATER_WATERLEVEL_URL = 'https://api-v3.thaiwater.net/api/v1/thaiwater30/public/waterlevel_load';
const THAIWATER_RAIN_URL = 'https://api-v3.thaiwater.net/api/v1/thaiwater30/public/rain_24h';

type WaterCondition = 'overflow' | 'high' | 'normal' | 'low' | 'critical_low' | 'no_bank';

const MAX_PLAUSIBLE_OVERFLOW_M = 20;

function toValidBankLevel(val: unknown): number | undefined {
  const num = toFiniteNumber(val);
  if (num === undefined || num <= 0) return undefined;
  return num;
}

function determineSeverity(
  level?: number,
  diffText?: string,
  storagePercent?: number,
  hasValidBank: boolean = true,
  isAbnormalDiff: boolean = false
): { severity: SeverityLevel; label: string; condition: WaterCondition } {
  // Never mark as overflow/critical when bank reference is missing/invalid (<= 0) or diff is implausibly huge (> 20 m)
  if (!hasValidBank || isAbnormalDiff) {
    return {
      severity: 'green',
      label: isAbnormalDiff ? 'ค่าตลิ่งผิดปกติ' : 'ไม่มีเกณฑ์ตลิ่ง',
      condition: 'no_bank',
    };
  }
  // 1. Explicit overflow text or storage >= 100% or Level 5 (ThaiWater: น้ำล้นตลิ่ง >100%)
  if ((diffText && diffText.includes('ล้นตลิ่ง')) || level === 5 || (storagePercent !== undefined && storagePercent >= 100)) {
    return { severity: 'red', label: 'ล้นตลิ่ง', condition: 'overflow' };
  }
  // 2. High water / nearing bank: Level 4 (ThaiWater: น้ำมาก >70%) or storage >= 85%
  if (level === 4 || (storagePercent !== undefined && storagePercent >= 85)) {
    return { severity: 'orange', label: 'น้ำมาก (เฝ้าระวัง)', condition: 'high' };
  }
  // 3. Moderate water / normal seasonal: Level 3 (ThaiWater: น้ำปกติ >30%)
  if (level === 3) {
    return { severity: 'green', label: 'ระดับน้ำปกติ', condition: 'normal' };
  }
  // 4. Low water: Level 2 (ThaiWater: น้ำน้อย >10%)
  if (level === 2) {
    return { severity: 'yellow', label: 'น้ำน้อย', condition: 'low' };
  }
  // 5. Critical low: Level 1 (ThaiWater: น้ำน้อยวิกฤติ <=10%)
  if (level === 1) {
    return { severity: 'yellow', label: 'น้ำน้อยวิกฤติ', condition: 'critical_low' };
  }
  return { severity: 'green', label: 'ระดับน้ำปกติ', condition: 'normal' };
}

function toFiniteNumber(val: unknown): number | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

function computeWaterTrend(
  current?: number,
  previous?: number
): { trend?: 'rising' | 'falling' | 'stable'; deltaM?: number } {
  if (current === undefined || previous === undefined) return {};
  const delta = Math.round((current - previous) * 100) / 100;
  if (Math.abs(delta) < 0.01) return { trend: 'stable', deltaM: 0 };
  return { trend: delta > 0 ? 'rising' : 'falling', deltaM: delta };
}

function buildDatumNote(
  provinceId: string,
  waterLevelMsl?: number,
  bankLevelMsl?: number,
  groundLevelMsl?: number
): string | undefined {
  if (waterLevelMsl !== undefined && groundLevelMsl !== undefined && waterLevelMsl < groundLevelMsl - 1.5) {
    return 'ค่าที่วัดได้ต่ำกว่าระดับท้องน้ำอ้างอิงมาก อาจเกิดจากเซ็นเซอร์หรือฐานอ้างอิงเฉพาะจุด';
  }
  if (waterLevelMsl !== undefined && bankLevelMsl !== undefined && waterLevelMsl > bankLevelMsl + 10) {
    return 'ค่าที่วัดได้สูงกว่าระดับตลิ่งอ้างอิงมาก ควรตรวจสอบกับหน่วยงานเจ้าของสถานี';
  }
  if (provinceId === 'bangkok' && ((bankLevelMsl !== undefined && bankLevelMsl >= 15) || (groundLevelMsl !== undefined && groundLevelMsl < -4))) {
    return 'ฐานอ้างอิงเฉพาะจุด (ดูค่าระยะตลิ่งและ %)';
  }
  return undefined;
}

function determineRainSeverity(rain24h?: number): { severity: SeverityLevel; label: string } {
  const val = rain24h ?? 0;
  const valStr = val.toFixed(1);
  if (val >= 90) return { severity: 'orange', label: `ฝนหนักมาก (${valStr} มม.)` };
  if (val >= 35) return { severity: 'yellow', label: `ฝนหนัก (${valStr} มม.)` };
  if (val >= 10) return { severity: 'green', label: `ฝนปานกลาง (${valStr} มม.)` };
  if (val <= 0) return { severity: 'green', label: `ไม่มีฝน (${valStr} มม.)` };
  return { severity: 'green', label: `ฝนเล็กน้อย (${valStr} มม.)` };
}

/**
 * Fetch official verified water level telemetry stations from ThaiWater API
 */
export async function fetchThaiWaterWaterLevels(timeoutMs: number = 8000): Promise<DataResult<TelemetryStation[]>> {
  const fetchedAt = new Date().toISOString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(THAIWATER_WATERLEVEL_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) PrachinburiFloodTracker/1.0',
        Accept: 'application/json',
      },
      cache: 'no-store', // Caching is handled by getWithCache() so Vercel Data Cache won't pin stale responses
    });

    clearTimeout(timer);

    if (!res.ok) {
      return {
        data: null,
        source: 'ThaiWater (HII) Water Level',
        sourceAgency: 'HII',
        status: 'UNAVAILABLE',
        fetchedAt,
        observedAt: null,
        error: `HTTP ${res.status}: ${res.statusText}`,
      };
    }

    const json = await res.json();
    const rawStations: any[] = json?.waterlevel_data?.data || [];

    if (!Array.isArray(rawStations) || rawStations.length === 0) {
      return {
        data: null,
        source: 'ThaiWater (HII) Water Level',
        sourceAgency: 'HII',
        status: 'UNAVAILABLE',
        fetchedAt,
        observedAt: null,
        error: 'Empty response array from ThaiWater API',
      };
    }

    let latestObservedAt: string | null = null;

    const normalizedStations: TelemetryStation[] = rawStations
      .filter((item) => {
        const lat = Number(item?.station?.tele_station_lat);
        const lng = Number(item?.station?.tele_station_long);
        return !isNaN(lat) && !isNaN(lng) && lat > 5 && lat < 21 && lng > 97 && lng < 106;
      })
      .map((item) => {
        const lat = Number(item.station.tele_station_lat);
        const lng = Number(item.station.tele_station_long);
        
        // Match province by official DOPA code or name, fallback to GPS nearest
        const provByCode = findProvinceByCode(item.geocode?.province_code);
        const provByName = findProvinceByName(item.geocode?.province_name?.th);
        const matchedProv = provByCode || provByName || findClosestProvince(lat, lng);
        const provinceId = matchedProv.id;

        const waterLevelMsl = toFiniteNumber(item.waterlevel_msl);
        const previousWaterLevelMsl = toFiniteNumber(item.waterlevel_msl_previous);
        // Treat null, undefined, NaN, or <= 0 min_bank as "no bank reference" (do NOT coerce to 0)
        const bankLevelMsl = toValidBankLevel(item.station?.min_bank);
        const hasValidBank = bankLevelMsl !== undefined;
        const groundLevelMsl = toFiniteNumber(item.station?.ground_level);
        const storagePercent = hasValidBank ? toFiniteNumber(item.storage_percent) : undefined;

        const isAbnormalDiff =
          hasValidBank &&
          waterLevelMsl !== undefined &&
          waterLevelMsl - bankLevelMsl > MAX_PLAUSIBLE_OVERFLOW_M;

        // Parse diff_wl_bank ONLY when we have a valid positive bank reference and plausible diff (<= 20 m).
        // When bank is missing/<=0, ThaiWater API itself returns waterLevel - 0 as fake "ล้นตลิ่ง".
        let diffFromBank: number | undefined = undefined;
        if (hasValidBank && !isAbnormalDiff) {
          const rawDiffNum = toFiniteNumber(item.diff_wl_bank);
          if (rawDiffNum !== undefined) {
            const rawDiff = Math.abs(rawDiffNum);
            const isOverflow = Boolean(item.diff_wl_bank_text && item.diff_wl_bank_text.includes('ล้นตลิ่ง'));
            diffFromBank = isOverflow ? rawDiff : -rawDiff;
          } else if (waterLevelMsl !== undefined) {
            diffFromBank = Math.round((waterLevelMsl - bankLevelMsl) * 100) / 100;
          }
        }

        const { severity, label, condition } = determineSeverity(
          item.situation_level,
          item.diff_wl_bank_text,
          storagePercent,
          hasValidBank,
          isAbnormalDiff
        );
        const { trend, deltaM } = computeWaterTrend(waterLevelMsl, previousWaterLevelMsl);
        const datumNote = !hasValidBank
          ? 'ไม่มีข้อมูลระดับตลิ่งอ้างอิงจากต้นทาง (แสดงเฉพาะระดับน้ำจริง ม.รทก.)'
          : buildDatumNote(provinceId, waterLevelMsl, bankLevelMsl, groundLevelMsl);

        const observedAt = item.waterlevel_datetime || fetchedAt;
        if (!latestObservedAt || observedAt > latestObservedAt) {
          latestObservedAt = observedAt;
        }

        const agencyName = item.agency?.agency_name?.th || 'กรมชลประทาน / สสน.';
        const agencyCode = item.agency?.agency_shortname?.en || item.agency?.agency_shortname?.th || 'HII';
        const riverName = String(item.river_name || '').trim() || item.basin?.basin_name?.th || '';

        const statusParts: string[] = [];
        if (waterLevelMsl !== undefined) {
          statusParts.push(`ระดับน้ำ ${waterLevelMsl.toFixed(2)} ม.รทก.`);
        }
        if (!hasValidBank) {
          statusParts.push('(ไม่มีข้อมูลตลิ่ง)');
        } else if (isAbnormalDiff) {
          statusParts.push('(ค่าระดับตลิ่งอ้างอิงผิดปกติ)');
        } else if (diffFromBank !== undefined) {
          const clearanceLabel = diffFromBank > 0 ? 'ล้นตลิ่ง' : 'ต่ำกว่าตลิ่ง';
          statusParts.push(`${clearanceLabel} ${Math.abs(diffFromBank).toFixed(2)} ม.`);
        }
        if (storagePercent !== undefined) {
          statusParts.push(`ความจุลำน้ำ ${storagePercent.toFixed(0)}%`);
        }
        if (trend === 'rising' && deltaM !== undefined) {
          const absM = Math.abs(deltaM);
          statusParts.push(absM >= 1 ? `เพิ่มขึ้น ${absM.toFixed(2)} ม.` : `เพิ่มขึ้น ${Math.round(absM * 100)} ซม.`);
        } else if (trend === 'falling' && deltaM !== undefined) {
          const absM = Math.abs(deltaM);
          statusParts.push(absM >= 1 ? `ลดลง ${absM.toFixed(2)} ม.` : `ลดลง ${Math.round(absM * 100)} ซม.`);
        } else if (trend === 'stable') {
          statusParts.push('ทรงตัว');
        }
        const statusText = statusParts.length > 0 ? statusParts.join(' • ') : 'ระดับน้ำปกติ';

        return {
          id: `tw-wl-${item.station?.id || item.id}`,
          station_code: item.station?.tele_station_oldcode || String(item.station?.id || item.id),
          name_th: item.station?.tele_station_name?.th || `สถานีวัดน้ำท่า ${matchedProv.name_th}`,
          name_en: item.station?.tele_station_name?.en || item.station?.tele_station_name?.th,
          basin_name: item.basin?.basin_name?.th || 'ลุ่มน้ำหลัก',
          river_name: riverName,
          province: provinceId,
          district: item.geocode?.amphoe_name?.th || 'เมือง',
          subdistrict: item.geocode?.tumbon_name?.th || '',
          latitude: lat,
          longitude: lng,
          station_type: 'water_level',
          water_level_m_msl: waterLevelMsl,
          previous_water_level_m_msl: previousWaterLevelMsl,
          bank_level_m_msl: bankLevelMsl,
          ground_level_m_msl: groundLevelMsl,
          capacity_percentage: storagePercent,
          diff_from_bank: diffFromBank,
          water_condition: condition,
          trend,
          trend_delta_m: deltaM,
          datum_note: datumNote,
          severity,
          severity_label: label,
          status_text: statusText,
          observed_at: observedAt,
          fetched_at: fetchedAt,
          data_status: 'LIVE' as DataStatus,
          source_agency: agencyCode,
          source_name_th: agencyName,
          source_url: 'https://www.thaiwater.net',
        };
      });

    const overallFreshness = evaluateDataFreshness(latestObservedAt, TELEMETRY_STALE_MS);

    return {
      data: normalizedStations,
      source: 'ThaiWater (HII) Water Level Telemetry',
      sourceAgency: 'HII',
      status: overallFreshness.status,
      fetchedAt,
      observedAt: latestObservedAt,
    };
  } catch (err: any) {
    clearTimeout(timer);
    return {
      data: null,
      source: 'ThaiWater (HII) Water Level',
      sourceAgency: 'HII',
      status: 'UNAVAILABLE',
      fetchedAt,
      observedAt: null,
      error: err?.message || 'Network exception connecting to ThaiWater API',
    };
  }
}

/**
 * Fetch official verified 24h rainfall telemetry stations from ThaiWater API
 */
export async function fetchThaiWaterRainfall(timeoutMs: number = 8000): Promise<DataResult<TelemetryStation[]>> {
  const fetchedAt = new Date().toISOString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(THAIWATER_RAIN_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) PrachinburiFloodTracker/1.0',
        Accept: 'application/json',
      },
      cache: 'no-store', // Caching is handled by getWithCache() so Vercel Data Cache won't pin stale responses
    });

    clearTimeout(timer);

    if (!res.ok) {
      return {
        data: null,
        source: 'ThaiWater (HII) Rainfall',
        sourceAgency: 'HII',
        status: 'UNAVAILABLE',
        fetchedAt,
        observedAt: null,
        error: `HTTP ${res.status}: ${res.statusText}`,
      };
    }

    const json = await res.json();
    const rawStations: any[] = json?.data || [];

    if (!Array.isArray(rawStations) || rawStations.length === 0) {
      return {
        data: null,
        source: 'ThaiWater (HII) Rainfall',
        sourceAgency: 'HII',
        status: 'UNAVAILABLE',
        fetchedAt,
        observedAt: null,
        error: 'Empty response array from ThaiWater rainfall API',
      };
    }

    let latestObservedAt: string | null = null;

    const normalizedRainStations: TelemetryStation[] = rawStations
      .filter((item) => {
        const lat = Number(item?.station?.tele_station_lat);
        const lng = Number(item?.station?.tele_station_long);
        return !isNaN(lat) && !isNaN(lng) && lat > 5 && lat < 21 && lng > 97 && lng < 106;
      })
      .map((item) => {
        const lat = Number(item.station.tele_station_lat);
        const lng = Number(item.station.tele_station_long);

        const provByCode = findProvinceByCode(item.geocode?.province_code);
        const provByName = findProvinceByName(item.geocode?.province_name?.th);
        const matchedProv = provByCode || provByName || findClosestProvince(lat, lng);
        const provinceId = matchedProv.id;

        const rain24h = item.rain_24h !== null && item.rain_24h !== undefined ? Number(item.rain_24h) : 0;
        const { severity, label } = determineRainSeverity(rain24h);

        const observedAt = item.rainfall_datetime || fetchedAt;
        if (!latestObservedAt || observedAt > latestObservedAt) {
          latestObservedAt = observedAt;
        }

        const agencyName = item.agency?.agency_name?.th || 'กรมอุตุนิยมวิทยา / กรมทรัพยากรน้ำ';
        const agencyCode = item.agency?.agency_shortname?.en || item.agency?.agency_shortname?.th || 'DWR';

        return {
          id: `tw-rain-${item.station?.id || item.id}`,
          station_code: item.station?.tele_station_oldcode || String(item.station?.id || item.id),
          name_th: item.station?.tele_station_name?.th || `สถานีวัดน้ำฝน ${matchedProv.name_th}`,
          name_en: item.station?.tele_station_name?.en || item.station?.tele_station_name?.th,
          basin_name: item.basin?.basin_name?.th || '',
          province: provinceId,
          district: item.geocode?.amphoe_name?.th || 'เมือง',
          subdistrict: item.geocode?.tumbon_name?.th || '',
          latitude: lat,
          longitude: lng,
          station_type: 'rain_telemetry',
          rain_24h_mm: rain24h,
          severity,
          severity_label: label,
          status_text: `ฝนสะสม 24 ชม. ${rain24h.toFixed(1)} มม.`,
          observed_at: observedAt,
          fetched_at: fetchedAt,
          data_status: 'LIVE' as DataStatus,
          source_agency: agencyCode,
          source_name_th: agencyName,
          source_url: 'https://www.thaiwater.net',
        };
      });

    const overallFreshness = evaluateDataFreshness(latestObservedAt, TELEMETRY_STALE_MS);

    return {
      data: normalizedRainStations,
      source: 'ThaiWater (HII) 24h Rainfall Telemetry',
      sourceAgency: 'HII',
      status: overallFreshness.status,
      fetchedAt,
      observedAt: latestObservedAt,
    };
  } catch (err: any) {
    clearTimeout(timer);
    return {
      data: null,
      source: 'ThaiWater (HII) Rainfall',
      sourceAgency: 'HII',
      status: 'UNAVAILABLE',
      fetchedAt,
      observedAt: null,
      error: err?.message || 'Network exception connecting to ThaiWater API',
    };
  }
}
