/**
 * Thailand Live PM2.5 Provider
 * Primary: Pollution Control Department (PCD) Air4Thai official endpoint
 * Fallback: Open-Meteo Air Quality batch API (12 major provinces across 6 regions)
 *           for serverless/international regions where Air4Thai may be unreachable.
 * Always reports the actual responding source honestly.
 */

import { AirQualityLevel, AirQualityStation, AirQualitySummary } from '@/types/insights';

const AIR4THAI_URL = 'https://air4thai.pcd.go.th/services/getNewAQI_JSON.php';

const OPEN_METEO_TH_POINTS = [
  { id: 'om-bkk', provinceTh: 'กรุงเทพมหานคร', nameTh: 'พื้นที่กรุงเทพฯ (ภาพรวม)', lat: 13.7563, lng: 100.5018 },
  { id: 'om-cnx', provinceTh: 'เชียงใหม่', nameTh: 'อ.เมืองเชียงใหม่', lat: 18.7883, lng: 98.9853 },
  { id: 'om-cri', provinceTh: 'เชียงราย', nameTh: 'อ.เมืองเชียงราย', lat: 19.9105, lng: 99.8406 },
  { id: 'om-kkc', provinceTh: 'ขอนแก่น', nameTh: 'อ.เมืองขอนแก่น', lat: 16.4322, lng: 102.8236 },
  { id: 'om-kor', provinceTh: 'นครราชสีมา', nameTh: 'อ.เมืองนครราชสีมา', lat: 14.9799, lng: 102.0978 },
  { id: 'om-ubn', provinceTh: 'อุบลราชธานี', nameTh: 'อ.เมืองอุบลราชธานี', lat: 15.2287, lng: 104.8564 },
  { id: 'om-pri', provinceTh: 'ปราจีนบุรี', nameTh: 'อ.เมืองปราจีนบุรี', lat: 14.0509, lng: 101.3728 },
  { id: 'om-cbr', provinceTh: 'ชลบุรี', nameTh: 'อ.เมืองชลบุรี', lat: 13.3611, lng: 100.9847 },
  { id: 'om-ssk', provinceTh: 'สมุทรสาคร', nameTh: 'อ.เมืองสมุทรสาคร', lat: 13.5475, lng: 100.2744 },
  { id: 'om-kan', provinceTh: 'กาญจนบุรี', nameTh: 'อ.เมืองกาญจนบุรี', lat: 14.0228, lng: 99.5328 },
  { id: 'om-sur', provinceTh: 'สุราษฎร์ธานี', nameTh: 'อ.เมืองสุราษฎร์ธานี', lat: 9.1382, lng: 99.3217 },
  { id: 'om-ska', provinceTh: 'สงขลา', nameTh: 'อ.หาดใหญ่', lat: 7.0084, lng: 100.4767 },
];

function classifyPm25(pm25: number): {
  level: AirQualityLevel;
  labelTh: string;
  colorClass: string;
} {
  // Thailand PCD PM2.5 standard (24-hr avg µg/m³)
  if (pm25 <= 15) {
    return {
      level: 'very_good',
      labelTh: 'ดีมาก',
      colorClass: 'bg-sky-50 text-sky-700 border-sky-200',
    };
  }
  if (pm25 <= 25) {
    return {
      level: 'good',
      labelTh: 'ดี',
      colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (pm25 <= 37.5) {
    return {
      level: 'moderate',
      labelTh: 'ปานกลาง',
      colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  if (pm25 <= 75) {
    return {
      level: 'sensitive',
      labelTh: 'เริ่มมีผล',
      colorClass: 'bg-orange-50 text-orange-800 border-orange-200',
    };
  }
  return {
    level: 'unhealthy',
    labelTh: 'มีผลต่อสุขภาพ',
    colorClass: 'bg-red-50 text-red-700 border-red-200',
  };
}

function extractProvinceTh(areaTh: string): string {
  if (!areaTh) return 'ไม่ระบุจังหวัด';
  const parts = areaTh.split(',');
  const raw = parts[parts.length - 1]?.trim() || areaTh.trim();
  return raw.replace(/^จ\.\s*/, '').trim();
}

function buildSummary(
  stations: AirQualityStation[],
  source: string,
  observedAt: string | null
): AirQualitySummary {
  const sortedDesc = [...stations].sort((a, b) => b.pm25 - a.pm25);
  const sortedAsc = [...stations].sort((a, b) => a.pm25 - b.pm25);
  const avg = stations.reduce((sum, item) => sum + item.pm25, 0) / stations.length;

  return {
    status: 'LIVE',
    source,
    observedAt,
    totalStations: stations.length,
    averagePm25: Math.round(avg * 10) / 10,
    maxStation: sortedDesc[0] || null,
    topWorst: sortedDesc.slice(0, 6),
    topCleanest: sortedAsc.slice(0, 5),
    stations: sortedDesc,
  };
}

async function fetchOpenMeteoAirQualityFallback(timeoutMs: number = 6000): Promise<AirQualitySummary | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const lats = OPEN_METEO_TH_POINTS.map((p) => p.lat).join(',');
    const lngs = OPEN_METEO_TH_POINTS.map((p) => p.lng).join(',');
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm2_5,us_aqi&timezone=Asia%2FBangkok`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 ThailandFloodTracker/2.0',
        Accept: 'application/json',
      },
      next: { revalidate: 900 },
    });

    clearTimeout(timer);
    if (!res.ok) return null;

    const json = await res.json();
    const list: any[] = Array.isArray(json) ? json : [json];

    const stations: AirQualityStation[] = [];
    let latestObserved: string | null = null;

    OPEN_METEO_TH_POINTS.forEach((pt, idx) => {
      const payload = list[idx];
      const pmVal = Number(payload?.current?.pm2_5);
      const aqiVal = Number(payload?.current?.us_aqi);
      if (!Number.isFinite(pmVal) || pmVal < 0) return;

      const rawTime = String(payload?.current?.time || '');
      const observedAt = rawTime ? rawTime.replace('T', ' ') : '';
      if (observedAt && (!latestObserved || observedAt > latestObserved)) {
        latestObserved = observedAt;
      }

      const { level, labelTh, colorClass } = classifyPm25(pmVal);
      stations.push({
        stationId: pt.id,
        nameTh: pt.nameTh,
        areaTh: `จ.${pt.provinceTh}`,
        provinceTh: pt.provinceTh,
        pm25: Math.round(pmVal * 10) / 10,
        aqi: Number.isFinite(aqiVal) && aqiVal >= 0 ? Math.round(aqiVal) : 0,
        level,
        levelLabelTh: labelTh,
        colorClass,
        observedAt,
      });
    });

    if (stations.length === 0) return null;

    return buildSummary(stations, 'Open-Meteo Air Quality (สำรองสากล)', latestObserved);
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function fetchAir4ThaiSummary(timeoutMs: number = 4500): Promise<AirQualitySummary> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(AIR4THAI_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ThailandFloodTracker/2.0',
        Accept: 'application/json',
      },
      next: { revalidate: 900 },
    });

    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      const rawStations: any[] = Array.isArray(json?.stations) ? json.stations : [];

      const stations: AirQualityStation[] = [];
      let latestObserved: string | null = null;

      for (const s of rawStations) {
        const pmVal = Number(s?.AQILast?.PM25?.value);
        const aqiVal = Number(s?.AQILast?.PM25?.aqi);
        if (!Number.isFinite(pmVal) || pmVal < 0) continue;

        const dateStr = s?.AQILast?.date || '';
        const timeStr = s?.AQILast?.time || '';
        const observedAt = dateStr && timeStr ? `${dateStr} ${timeStr}` : dateStr || '';
        if (observedAt && (!latestObserved || observedAt > latestObserved)) {
          latestObserved = observedAt;
        }

        const { level, labelTh, colorClass } = classifyPm25(pmVal);
        const areaTh = String(s?.areaTH || '');

        stations.push({
          stationId: String(s?.stationID || ''),
          nameTh: String(s?.nameTH || 'สถานีตรวจวัดคุณภาพอากาศ'),
          areaTh,
          provinceTh: extractProvinceTh(areaTh),
          pm25: Math.round(pmVal * 10) / 10,
          aqi: Number.isFinite(aqiVal) && aqiVal >= 0 ? Math.round(aqiVal) : 0,
          level,
          levelLabelTh: labelTh,
          colorClass,
          observedAt,
        });
      }

      if (stations.length > 0) {
        return buildSummary(stations, 'กรมควบคุมมลพิษ (Air4Thai)', latestObserved);
      }
    }
  } catch {
    clearTimeout(timer);
  }

  // Fallback to Open-Meteo Air Quality API when Air4Thai is unreachable from serverless region
  const fallback = await fetchOpenMeteoAirQualityFallback(6000);
  if (fallback) {
    return fallback;
  }

  return {
    status: 'UNAVAILABLE',
    source: 'กรมควบคุมมลพิษ (Air4Thai)',
    observedAt: null,
    totalStations: 0,
    averagePm25: null,
    maxStation: null,
    topWorst: [],
    topCleanest: [],
    stations: [],
  };
}
