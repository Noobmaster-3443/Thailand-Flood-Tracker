/**
 * Thailand Live Air Quality Provider (Overall AQI + Dominant Pollutant)
 * Priority:
 *   1. Pollution Control Department (PCD) Air4Thai official endpoint (TH_AQI)
 *   2. WAQI (aqicn.org) real ground stations across Thailand when WAQI_API_TOKEN is set (US_AQI)
 *   3. Open-Meteo Air Quality batch model fallback (12 major provinces, US_AQI)
 * Always reports the actual responding source, scale (TH_AQI / US_AQI), and fallback status honestly.
 */

import {
  AirQualityLevel,
  AirQualityScale,
  AirQualityStation,
  AirQualitySummary,
} from '@/types/insights';

const AIR4THAI_URL = 'https://air4thai.pcd.go.th/services/getNewAQI_JSON.php';

const WAQI_TH_PROVINCES = [
  { id: 'waqi-bkk', provinceTh: 'กรุงเทพมหานคร', nameTh: 'กรุงเทพมหานคร', query: 'bangkok' },
  { id: 'waqi-cnx', provinceTh: 'เชียงใหม่', nameTh: 'เชียงใหม่', query: 'chiang-mai' },
  { id: 'waqi-cri', provinceTh: 'เชียงราย', nameTh: 'เชียงราย', query: 'chiang-rai' },
  { id: 'waqi-kkc', provinceTh: 'ขอนแก่น', nameTh: 'ขอนแก่น', query: 'khon-kaen' },
  { id: 'waqi-kor', provinceTh: 'นครราชสีมา', nameTh: 'นครราชสีมา', query: 'nakhon-ratchasima' },
  { id: 'waqi-ubn', provinceTh: 'อุบลราชธานี', nameTh: 'อุบลราชธานี', query: 'ubon-ratchathani' },
  { id: 'waqi-pri', provinceTh: 'ปราจีนบุรี', nameTh: 'ปราจีนบุรี', query: 'prachin-buri' },
  { id: 'waqi-cbr', provinceTh: 'ชลบุรี', nameTh: 'ชลบุรี', query: 'chon-buri' },
  { id: 'waqi-ssk', provinceTh: 'สมุทรสาคร', nameTh: 'สมุทรสาคร', query: 'samut-sakhon' },
  { id: 'waqi-kan', provinceTh: 'กาญจนบุรี', nameTh: 'กาญจนบุรี', query: 'kanchanaburi' },
  { id: 'waqi-sur', provinceTh: 'สุราษฎร์ธานี', nameTh: 'สุราษฎร์ธานี', query: 'surat-thani' },
  { id: 'waqi-ska', provinceTh: 'สงขลา', nameTh: 'หาดใหญ่', query: 'hat-yai' },
];

const OPEN_METEO_TH_POINTS = [
  { id: 'om-bkk', provinceTh: 'กรุงเทพมหานคร', nameTh: 'พื้นที่กรุงเทพฯ (โมเดล)', lat: 13.7563, lng: 100.5018 },
  { id: 'om-cnx', provinceTh: 'เชียงใหม่', nameTh: 'อ.เมืองเชียงใหม่ (โมเดล)', lat: 18.7883, lng: 98.9853 },
  { id: 'om-cri', provinceTh: 'เชียงราย', nameTh: 'อ.เมืองเชียงราย (โมเดล)', lat: 19.9105, lng: 99.8406 },
  { id: 'om-kkc', provinceTh: 'ขอนแก่น', nameTh: 'อ.เมืองขอนแก่น (โมเดล)', lat: 16.4322, lng: 102.8236 },
  { id: 'om-kor', provinceTh: 'นครราชสีมา', nameTh: 'อ.เมืองนครราชสีมา (โมเดล)', lat: 14.9799, lng: 102.0978 },
  { id: 'om-ubn', provinceTh: 'อุบลราชธานี', nameTh: 'อ.เมืองอุบลราชธานี (โมเดล)', lat: 15.2287, lng: 104.8564 },
  { id: 'om-pri', provinceTh: 'ปราจีนบุรี', nameTh: 'อ.เมืองปราจีนบุรี (โมเดล)', lat: 14.0509, lng: 101.3728 },
  { id: 'om-cbr', provinceTh: 'ชลบุรี', nameTh: 'อ.เมืองชลบุรี (โมเดล)', lat: 13.3611, lng: 100.9847 },
  { id: 'om-ssk', provinceTh: 'สมุทรสาคร', nameTh: 'อ.เมืองสมุทรสาคร (โมเดล)', lat: 13.5475, lng: 100.2744 },
  { id: 'om-kan', provinceTh: 'กาญจนบุรี', nameTh: 'อ.เมืองกาญจนบุรี (โมเดล)', lat: 14.0228, lng: 99.5328 },
  { id: 'om-sur', provinceTh: 'สุราษฎร์ธานี', nameTh: 'อ.เมืองสุราษฎร์ธานี (โมเดล)', lat: 9.1382, lng: 99.3217 },
  { id: 'om-ska', provinceTh: 'สงขลา', nameTh: 'อ.หาดใหญ่ (โมเดล)', lat: 7.0084, lng: 100.4767 },
];

const POLLUTANT_META: Record<string, { labelTh: string; unit: string }> = {
  PM25: { labelTh: 'PM2.5', unit: 'µg/m³' },
  PM10: { labelTh: 'PM10', unit: 'µg/m³' },
  O3: { labelTh: 'O₃ โอโซน', unit: 'ppb' },
  NO2: { labelTh: 'NO₂', unit: 'ppb' },
  CO: { labelTh: 'CO', unit: 'ppm' },
  SO2: { labelTh: 'SO₂', unit: 'ppb' },
};

function classifyAqi(
  aqi: number,
  scale: AirQualityScale
): {
  level: AirQualityLevel;
  labelTh: string;
  colorClass: string;
} {
  if (scale === 'US_AQI') {
    if (aqi <= 50) {
      return {
        level: 'good',
        labelTh: 'ดี',
        colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    }
    if (aqi <= 100) {
      return {
        level: 'moderate',
        labelTh: 'ปานกลาง',
        colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    }
    if (aqi <= 150) {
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

  // Thailand PCD AQI standard (TH_AQI)
  if (aqi <= 25) {
    return {
      level: 'very_good',
      labelTh: 'ดีมาก',
      colorClass: 'bg-sky-50 text-sky-700 border-sky-200',
    };
  }
  if (aqi <= 50) {
    return {
      level: 'good',
      labelTh: 'ดี',
      colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (aqi <= 100) {
    return {
      level: 'moderate',
      labelTh: 'ปานกลาง',
      colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  if (aqi <= 200) {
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

function parsePositiveOrNull(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 10) / 10;
}

function extractProvinceTh(areaTh: string): string {
  if (!areaTh) return 'ไม่ระบุจังหวัด';
  const parts = areaTh.split(',');
  const raw = parts[parts.length - 1]?.trim() || areaTh.trim();
  return raw.replace(/^จ\.\s*/, '').trim();
}

function pickWorstPerProvince(sortedDesc: AirQualityStation[], limit: number): AirQualityStation[] {
  const seen = new Set<string>();
  const picked: AirQualityStation[] = [];
  for (const st of sortedDesc) {
    const key = st.provinceTh.replace('มหานคร', '').trim();
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(st);
    if (picked.length >= limit) break;
  }
  return picked;
}

function buildSummary(
  stations: AirQualityStation[],
  source: string,
  observedAt: string | null,
  aqiScale: AirQualityScale,
  isFallback: boolean
): AirQualitySummary {
  const sortedDesc = [...stations].sort((a, b) => {
    if (b.aqi !== a.aqi) return b.aqi - a.aqi;
    return (b.pm25 ?? -1) - (a.pm25 ?? -1);
  });
  const sortedAsc = [...stations].sort((a, b) => a.aqi - b.aqi);

  const avgAqi =
    stations.length > 0
      ? Math.round(stations.reduce((sum, item) => sum + item.aqi, 0) / stations.length)
      : null;

  const pmStations = stations.filter((s) => s.pm25 !== null);
  const avgPm25 =
    pmStations.length > 0
      ? Math.round((pmStations.reduce((sum, item) => sum + (item.pm25 ?? 0), 0) / pmStations.length) * 10) / 10
      : null;

  const overallCls = avgAqi !== null ? classifyAqi(avgAqi, aqiScale) : null;

  return {
    status: 'LIVE',
    source,
    isFallback,
    aqiScale,
    observedAt,
    totalStations: stations.length,
    averageAqi: avgAqi,
    averagePm25: avgPm25,
    overallLevel: overallCls?.level ?? null,
    overallLabelTh: overallCls?.labelTh ?? null,
    overallColorClass: overallCls?.colorClass ?? null,
    maxStation: sortedDesc[0] || null,
    topWorst: pickWorstPerProvince(sortedDesc, 6),
    topCleanest: sortedAsc.slice(0, 5),
    stations: sortedDesc,
  };
}

async function fetchWaqiThailand(
  token: string,
  timeoutMs: number = 7000
): Promise<AirQualitySummary | null> {
  const results = await Promise.allSettled(
    WAQI_TH_PROVINCES.map(async (pt) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const url = `https://api.waqi.info/feed/${encodeURIComponent(pt.query)}/?token=${encodeURIComponent(token)}`;
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
          next: { revalidate: 900 },
        });
        clearTimeout(timer);
        if (!res.ok) return null;
        const json = await res.json();
        if (json?.status !== 'ok' || !json?.data) return null;

        const d = json.data;
        const aqiVal = parsePositiveOrNull(d?.aqi);
        if (aqiVal === null || aqiVal > 500) return null;

        // Skip stale WAQI stations (> 12 hours old) to avoid frozen/stuck readings
        const rawIso = String(d?.time?.iso || '').trim();
        const rawTime = String(d?.time?.s || '').trim();
        const parsedMs = rawIso
          ? Date.parse(rawIso)
          : rawTime
          ? Date.parse(`${rawTime.replace(' ', 'T')}+07:00`)
          : NaN;
        if (Number.isFinite(parsedMs) && Date.now() - parsedMs > 12 * 60 * 60 * 1000) {
          return null;
        }

        const iaqi = d?.iaqi || {};
        const rawParam = String(d?.dominentpol || '').trim().toUpperCase();
        const paramKey = rawParam && POLLUTANT_META[rawParam] ? rawParam : null;
        const meta = paramKey ? POLLUTANT_META[paramKey] : null;
        const finalAqi = Math.round(aqiVal);

        // IMPORTANT: WAQI `iaqi.*.v` values are US AQI sub-indices (NOT µg/m³ or ppb concentrations).
        // Never label them as µg/m³ or store them in raw concentration fields.
        const rawSubIndex = paramKey
          ? parsePositiveOrNull(iaqi?.[paramKey.toLowerCase()]?.v)
          : null;
        const dominantValue =
          rawSubIndex !== null && Math.round(rawSubIndex) !== finalAqi
            ? Math.round(rawSubIndex)
            : null;

        const observedAt = rawTime ? rawTime.slice(0, 16) : '';
        const { level, labelTh, colorClass } = classifyAqi(finalAqi, 'US_AQI');

        const station: AirQualityStation = {
          stationId: pt.id,
          nameTh: String(d?.city?.name || pt.nameTh),
          areaTh: `จ.${pt.provinceTh}`,
          provinceTh: pt.provinceTh,
          aqi: finalAqi,
          aqiScale: 'US_AQI',
          dominantParam: paramKey,
          dominantLabelTh: meta?.labelTh || 'ดัชนีรวม',
          dominantValue,
          dominantUnit: dominantValue !== null ? 'US AQI' : '',
          pm25: null,
          pm10: null,
          o3: null,
          level,
          levelLabelTh: labelTh,
          colorClass,
          observedAt,
        };
        return station;
      } catch {
        clearTimeout(timer);
        return null;
      }
    })
  );

  const stations: AirQualityStation[] = [];
  let latestObserved: string | null = null;
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value) {
      stations.push(r.value);
      if (r.value.observedAt && (!latestObserved || r.value.observedAt > latestObserved)) {
        latestObserved = r.value.observedAt;
      }
    }
  }

  if (stations.length === 0) return null;

  return buildSummary(
    stations,
    'WAQI (สถานีจริงทั่วไทย)',
    latestObserved,
    'US_AQI',
    false
  );
}

async function fetchOpenMeteoAirQualityFallback(
  timeoutMs: number = 6000
): Promise<AirQualitySummary | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const lats = OPEN_METEO_TH_POINTS.map((p) => p.lat).join(',');
    const lngs = OPEN_METEO_TH_POINTS.map((p) => p.lng).join(',');
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm2_5,pm10,ozone,us_aqi&timezone=Asia%2FBangkok`;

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
      const aqiVal = parsePositiveOrNull(payload?.current?.us_aqi);
      const pm25Val = parsePositiveOrNull(payload?.current?.pm2_5);
      const pm10Val = parsePositiveOrNull(payload?.current?.pm10);
      const ozoneVal = parsePositiveOrNull(payload?.current?.ozone);

      if (aqiVal === null && pm25Val === null) return;

      const rawTime = String(payload?.current?.time || '');
      const observedAt = rawTime ? rawTime.replace('T', ' ') : '';
      if (observedAt && (!latestObserved || observedAt > latestObserved)) {
        latestObserved = observedAt;
      }

      const finalAqi = aqiVal !== null ? Math.round(aqiVal) : 0;
      const { level, labelTh, colorClass } = classifyAqi(finalAqi, 'US_AQI');

      const hasPm25 = pm25Val !== null;
      stations.push({
        stationId: pt.id,
        nameTh: pt.nameTh,
        areaTh: `จ.${pt.provinceTh}`,
        provinceTh: pt.provinceTh,
        aqi: finalAqi,
        aqiScale: 'US_AQI',
        dominantParam: hasPm25 ? 'PM25' : ozoneVal !== null ? 'O3' : null,
        dominantLabelTh: hasPm25 ? 'PM2.5' : ozoneVal !== null ? 'O₃ โอโซน' : 'ดัชนีรวม',
        dominantValue: hasPm25 ? pm25Val : ozoneVal,
        dominantUnit: 'µg/m³',
        pm25: pm25Val,
        pm10: pm10Val,
        o3: ozoneVal,
        level,
        levelLabelTh: labelTh,
        colorClass,
        observedAt,
      });
    });

    if (stations.length === 0) return null;

    return buildSummary(
      stations,
      'Open-Meteo Air Quality (โมเดลสำรอง)',
      latestObserved,
      'US_AQI',
      true
    );
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function fetchAir4ThaiSummary(
  timeoutMs: number = 8000
): Promise<AirQualitySummary> {
  // 1. Primary: Official PCD Air4Thai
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
        const last = s?.AQILast;
        if (!last) continue;

        const overallAqiRaw = parsePositiveOrNull(last?.AQI?.aqi);
        const pm25Val = parsePositiveOrNull(last?.PM25?.value);
        const pm10Val = parsePositiveOrNull(last?.PM10?.value);
        const o3Val = parsePositiveOrNull(last?.O3?.value);
        const pm25AqiRaw = parsePositiveOrNull(last?.PM25?.aqi);

        const finalAqi =
          overallAqiRaw !== null
            ? Math.round(overallAqiRaw)
            : pm25AqiRaw !== null
            ? Math.round(pm25AqiRaw)
            : null;

        if (finalAqi === null) continue;

        const dateStr = last?.date || '';
        const timeStr = last?.time || '';
        const observedAt = dateStr && timeStr ? `${dateStr} ${timeStr}` : dateStr || '';
        if (observedAt && (!latestObserved || observedAt > latestObserved)) {
          latestObserved = observedAt;
        }

        const rawParam = String(last?.AQI?.param || '').trim().toUpperCase();
        const paramKey =
          rawParam && POLLUTANT_META[rawParam] ? rawParam : pm25Val !== null ? 'PM25' : null;
        const meta = paramKey ? POLLUTANT_META[paramKey] : null;
        const dominantValue = paramKey ? parsePositiveOrNull(last?.[paramKey]?.value) : null;

        const { level, labelTh, colorClass } = classifyAqi(finalAqi, 'TH_AQI');
        const areaTh = String(s?.areaTH || '');

        stations.push({
          stationId: String(s?.stationID || ''),
          nameTh: String(s?.nameTH || 'สถานีตรวจวัดคุณภาพอากาศ'),
          areaTh,
          provinceTh: extractProvinceTh(areaTh),
          aqi: finalAqi,
          aqiScale: 'TH_AQI',
          dominantParam: paramKey,
          dominantLabelTh: meta?.labelTh || 'ดัชนีรวม',
          dominantValue,
          dominantUnit: meta?.unit || '',
          pm25: pm25Val,
          pm10: pm10Val,
          o3: o3Val,
          level,
          levelLabelTh: labelTh,
          colorClass,
          observedAt,
        });
      }

      if (stations.length > 0) {
        return buildSummary(
          stations,
          'กรมควบคุมมลพิษ (Air4Thai)',
          latestObserved,
          'TH_AQI',
          false
        );
      }
    }
  } catch {
    clearTimeout(timer);
  }

  // 2. Secondary: WAQI real ground stations (reliable from Vercel sin1 / overseas IPs)
  const waqiToken = process.env.WAQI_API_TOKEN?.trim();
  if (waqiToken) {
    const waqiSummary = await fetchWaqiThailand(waqiToken, 7000);
    if (waqiSummary) {
      return waqiSummary;
    }
  }

  // 3. Final fallback: Open-Meteo Air Quality model
  const fallback = await fetchOpenMeteoAirQualityFallback(6000);
  if (fallback) {
    return fallback;
  }

  return {
    status: 'UNAVAILABLE',
    source: 'กรมควบคุมมลพิษ (Air4Thai)',
    isFallback: false,
    aqiScale: 'TH_AQI',
    observedAt: null,
    totalStations: 0,
    averageAqi: null,
    averagePm25: null,
    overallLevel: null,
    overallLabelTh: null,
    overallColorClass: null,
    maxStation: null,
    topWorst: [],
    topCleanest: [],
    stations: [],
  };
}
