/**
 * Pollution Control Department (PCD) Air4Thai Live PM2.5 Provider
 * Official public endpoint: https://air4thai.pcd.go.th/services/getNewAQI_JSON.php
 */

import { AirQualityLevel, AirQualityStation, AirQualitySummary } from '@/types/insights';

const AIR4THAI_URL = 'https://air4thai.pcd.go.th/services/getNewAQI_JSON.php';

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

export async function fetchAir4ThaiSummary(timeoutMs: number = 8000): Promise<AirQualitySummary> {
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

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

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

    if (stations.length === 0) {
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

    const sortedDesc = [...stations].sort((a, b) => b.pm25 - a.pm25);
    const sortedAsc = [...stations].sort((a, b) => a.pm25 - b.pm25);
    const avg = stations.reduce((sum, item) => sum + item.pm25, 0) / stations.length;

    return {
      status: 'LIVE',
      source: 'กรมควบคุมมลพิษ (Air4Thai)',
      observedAt: latestObserved,
      totalStations: stations.length,
      averagePm25: Math.round(avg * 10) / 10,
      maxStation: sortedDesc[0] || null,
      topWorst: sortedDesc.slice(0, 6),
      topCleanest: sortedAsc.slice(0, 5),
      // Keep compact list sorted worst-first for client province lookup
      stations: sortedDesc,
    };
  } catch {
    clearTimeout(timer);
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
}
