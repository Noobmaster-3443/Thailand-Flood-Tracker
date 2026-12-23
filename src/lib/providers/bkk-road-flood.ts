import { BkkRoadFloodSensor, BkkSensorStatus, BkkSensorType } from '@/types/bkk-road-flood';
import bmaProfilesDataset from '@/data/bma-sensor-profiles.json';
import { getWithCache } from '@/lib/cache/server-cache';

const POP_ROADS_URL = 'https://flood.pop.in.th/api_roads.php';
const BMA_RECORD_URL = 'https://floodbangkok.bangkok.go.th/api/flood/dashboard/last-record?limit=350';

const MAX_STALENESS_MS = 3 * 60 * 60 * 1000; // 3 hours staleness threshold
const MAX_FUTURE_TOLERANCE_MS = 15 * 60 * 1000; // 15 minutes future clock tolerance

/**
 * Parses a timestamp from POPNIX (Bangkok local time UTC+7 without offset) or BMA (UTC without Z)
 * into a canonical ISO-8601 UTC string.
 */
export function parseRoadTimestamp(
  ts: string | null | undefined,
  defaultOffset: '+07:00' | 'Z' = '+07:00'
): string | null {
  if (!ts) return null;
  const str = String(ts).trim();
  if (!str) return null;

  const normalized = str.replace(' ', 'T');
  const withTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized)
    ? normalized
    : `${normalized}${defaultOffset}`;

  const d = new Date(withTz);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export interface RawPopRoadRecord {
  code: string;
  kind?: number;
  grp?: number;
  name: string;
  road?: string | null;
  district?: string | null;
  dir?: string | null;
  lat: number | string;
  lng: number | string;
  msg_fail?: string | null;
  depth?: number | null;
  measured_at?: string | null;
  flood_max?: number | null;
  level?: string | null;
  delta?: number | null;
  since?: string | null;
}

/**
 * Classifies flood status based on water level in cm:
 * - normal (<= 5 cm)
 * - warning (5–10 cm)
 * - critical (> 10 cm)
 * - offline (null/sensor error)
 */
export function classifyBkkFloodStatus(
  waterLevelCm: number | null | undefined,
  isOfflineCondition: boolean
): { status: BkkSensorStatus; normalizedWaterLevelCm: number | null } {
  if (
    isOfflineCondition ||
    waterLevelCm === null ||
    waterLevelCm === undefined ||
    isNaN(waterLevelCm)
  ) {
    return { status: 'offline', normalizedWaterLevelCm: null };
  }

  const depth = Math.max(0, waterLevelCm);
  if (depth > 10) {
    return { status: 'critical', normalizedWaterLevelCm: depth };
  }
  if (depth > 5) {
    return { status: 'warning', normalizedWaterLevelCm: depth };
  }
  return { status: 'normal', normalizedWaterLevelCm: depth };
}

/**
 * Normalizes a raw road/tunnel sensor record into the clean BKK Road Flood schema.
 */
export function normalizeBkkRoadSensor(
  raw: RawPopRoadRecord,
  nowMs: number = Date.now()
): BkkRoadFloodSensor {
  const parsedUpdatedAt = parseRoadTimestamp(raw.measured_at, '+07:00');
  const recordTime = parsedUpdatedAt ? new Date(parsedUpdatedAt).getTime() : NaN;
  const isStale = !isNaN(recordTime) && nowMs - recordTime > MAX_STALENESS_MS;
  const isFuture = !isNaN(recordTime) && recordTime - nowMs > MAX_FUTURE_TOLERANCE_MS;

  const isOffline =
    raw.level === 'off' ||
    Boolean(raw.msg_fail && raw.msg_fail.trim() !== '') ||
    raw.depth === null ||
    raw.depth === undefined ||
    isNaN(Number(raw.depth)) ||
    isStale ||
    isFuture;

  const parsedDepth = isOffline ? null : Number(raw.depth);
  const { status, normalizedWaterLevelCm } = classifyBkkFloodStatus(parsedDepth, isOffline);

  const isTunnel =
    raw.kind === 2 ||
    (typeof raw.code === 'string' && raw.code.startsWith('TN.')) ||
    (typeof raw.name === 'string' && raw.name.includes('อุโมงค์'));

  const type: BkkSensorType = isTunnel ? 'tunnel' : 'road';

  return {
    id: String(raw.code || '').trim(),
    name: String(raw.name || '').trim(),
    district: String(raw.district || '').replace(/^เขต/, '').trim(),
    type,
    lat: Number(raw.lat),
    lng: Number(raw.lng),
    waterLevelCm: normalizedWaterLevelCm,
    status,
    updatedAt: parsedUpdatedAt,
  };
}

/**
 * Fallback sensors from verified static BMA dataset if upstream network is completely unreachable.
 */
export function getStaticFallbackBkkSensors(): BkkRoadFloodSensor[] {
  const staticSensors: any[] = (bmaProfilesDataset as any).sensors || [];
  return staticSensors.map((p) => {
    const isTunnel =
      (typeof p.code === 'string' && p.code.startsWith('TN.')) ||
      (typeof p.name === 'string' && p.name.includes('อุโมงค์'));

    return {
      id: String(p.code || `FL.BKK.${p.id}`),
      name: String(p.name || 'จุดตรวจวัดน้ำท่วมถนน'),
      district: String(p.district || '').replace(/^เขต/, '').trim(),
      type: isTunnel ? 'tunnel' : 'road',
      lat: Number(p.latitude),
      lng: Number(p.longitude),
      waterLevelCm: null,
      status: 'offline' as BkkSensorStatus,
      updatedAt: null,
    };
  });
}

/**
 * Secondary direct BMA DDS fallback when POPNIX mirror is unreachable, stale, or failing.
 */
async function fetchDirectBmaRoadFloodFallback(timeoutMs: number): Promise<{
  sensors: BkkRoadFloodSensor[];
  updatedAt: string | null;
  source: string;
} | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(BMA_RECORD_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ThailandFloodTracker/2.0',
        'Referer': 'https://floodbangkok.bangkok.go.th/',
        'Accept': 'application/json',
      },
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const json = await res.json();
    const records: any[] = Array.isArray(json?.data) ? json.data : [];
    if (records.length === 0) return null;

    const recordByCode = new Map<string, any>();
    for (const r of records) {
      const code = r?.sensor_profile?.code;
      if (code) recordByCode.set(String(code), r);
    }

    const nowMs = Date.now();
    const staticSensors: any[] = (bmaProfilesDataset as any).sensors || [];
    let latestUpdatedAt: string | null = null;

    const sensors: BkkRoadFloodSensor[] = staticSensors.map((p) => {
      const code = String(p.code || `FL.BKK.${p.id}`);
      const rec = recordByCode.get(code);
      const parsedUpdatedAt = parseRoadTimestamp(rec?.timestamp, 'Z');
      const recordTime = parsedUpdatedAt ? new Date(parsedUpdatedAt).getTime() : NaN;
      const isStale = !isNaN(recordTime) && nowMs - recordTime > MAX_STALENESS_MS;
      const isFuture = !isNaN(recordTime) && recordTime - nowMs > MAX_FUTURE_TOLERANCE_MS;
      const devStatus = rec?.sensor_profile?.device_status;
      const isMalfunction = devStatus === 'malfunction' || devStatus === 'temporary_malfunction';
      const rawFlood = rec?.flood_now;
      const hasFlood = rawFlood !== null && rawFlood !== undefined && rawFlood !== '' && !isNaN(Number(rawFlood));

      const isOffline = !rec || !parsedUpdatedAt || !hasFlood || isMalfunction || isStale || isFuture;
      const { status, normalizedWaterLevelCm } = classifyBkkFloodStatus(
        isOffline ? null : Number(rawFlood),
        isOffline
      );

      if (!isOffline && parsedUpdatedAt && (!latestUpdatedAt || parsedUpdatedAt > latestUpdatedAt)) {
        latestUpdatedAt = parsedUpdatedAt;
      }

      const isTunnel =
        code.startsWith('TN.') ||
        (typeof p.name === 'string' && p.name.includes('อุโมงค์'));

      return {
        id: code,
        name: String(p.name || 'จุดตรวจวัดน้ำท่วมถนน'),
        district: String(p.district || '').replace(/^เขต/, '').trim(),
        type: isTunnel ? 'tunnel' : 'road',
        lat: Number(p.latitude),
        lng: Number(p.longitude),
        waterLevelCm: normalizedWaterLevelCm,
        status,
        updatedAt: parsedUpdatedAt,
      };
    });

    if (!latestUpdatedAt) return null;

    return {
      sensors,
      updatedAt: latestUpdatedAt,
      source: 'BMA DDS Direct (Fallback)',
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

/**
 * Fetches and normalizes Bangkok road & underpass flood sensor data without Next.js Data Cache.
 */
async function fetchNormalizedBkkRoadFloodsUncached(timeoutMs: number = 8000): Promise<{
  sensors: BkkRoadFloodSensor[];
  updatedAt: string | null;
  source: string;
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const res = await fetch(POP_ROADS_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ThailandFloodTracker/2.0',
        'Accept': 'application/json',
      },
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}: ${res.statusText}`);
    }

    const json = await res.json();
    const rawList: RawPopRoadRecord[] = Array.isArray(json?.roads) ? json.roads : [];

    if (rawList.length === 0) {
      throw new Error('Upstream returned empty roads array');
    }

    if (json?.summary?.scrape_failing === true || json?.summary?.stale === true) {
      const directFallback = await fetchDirectBmaRoadFloodFallback(Math.min(timeoutMs, 5000));
      if (directFallback) {
        return directFallback;
      }
    }

    const nowMs = Date.now();
    const sensors = rawList.map((r) => normalizeBkkRoadSensor(r, nowMs));
    const updatedAt =
      parseRoadTimestamp(json?.summary?.latest, '+07:00') ||
      sensors.find((s) => s.updatedAt)?.updatedAt ||
      new Date().toISOString();

    return {
      sensors,
      updatedAt,
      source: 'POPNIX Flood & BMA DDS',
    };
  } catch (err: any) {
    console.warn(`[bkk-road-flood] POPNIX fetch failed (${err?.message}), trying direct BMA DDS fallback`);
    const directFallback = await fetchDirectBmaRoadFloodFallback(Math.min(timeoutMs, 5000));
    if (directFallback) {
      return directFallback;
    }

    console.warn('[bkk-road-flood] Direct BMA DDS fallback failed, using static fallback profiles');
    const fallbackSensors = getStaticFallbackBkkSensors();
    return {
      sensors: fallbackSensors,
      updatedAt: null,
      source: 'BMA DDS (Static Verified Profiles)',
    };
  }
}

const BKK_ROAD_CACHE_KEY = 'bkk-road-flood';
const BKK_ROAD_CACHE_TTL_SECONDS = 180; // 3 minutes blocking in-memory cache

/**
 * Fetches Bangkok road & underpass flood sensor data using blocking in-memory cache.
 * When the cache expires, this waits for fresh upstream data before returning instead of
 * serving stale overnight observations via stale-while-revalidate.
 */
export async function fetchNormalizedBkkRoadFloods(timeoutMs: number = 8000): Promise<{
  sensors: BkkRoadFloodSensor[];
  updatedAt: string | null;
  source: string;
}> {
  const cached = await getWithCache<BkkRoadFloodSensor[]>(
    BKK_ROAD_CACHE_KEY,
    async () => {
      const result = await fetchNormalizedBkkRoadFloodsUncached(timeoutMs);
      const hasLiveSensors = result.sensors.some((s) => s.status !== 'offline');
      return {
        data: result.sensors,
        source: result.source,
        sourceAgency: 'BMA',
        status: hasLiveSensors ? 'LIVE' : 'UNAVAILABLE',
        fetchedAt: new Date().toISOString(),
        observedAt: result.updatedAt,
        error: hasLiveSensors ? undefined : 'No live BKK road sensor readings available',
      };
    },
    { ttlSeconds: BKK_ROAD_CACHE_TTL_SECONDS }
  );

  return {
    sensors: cached.data ?? [],
    updatedAt: cached.observedAt,
    source: cached.source,
  };
}
