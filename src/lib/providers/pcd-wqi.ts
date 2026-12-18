/**
 * Pollution Control Department (PCD) Surface Water Quality Index (WQI) Provider
 * กรมควบคุมมลพิษ - ศูนย์ข้อมูลเปิดภาครัฐ (pcd.gdcatalog.go.th)
 * Fetches live official WQI dataset via CKAN API (no static/mocked heavy-metal data).
 */

import pcdWqiSnapshot from '@/data/pcd-wqi-2568.json';

const PCD_WQI_PACKAGE_URL =
  'https://pcd.gdcatalog.go.th/api/3/action/package_show?id=c6497144-662f-4195-8da2-a7fef7012131';
const PCD_WQI_DIRECT_CSV_URL =
  'https://pcd.gdcatalog.go.th/dataset/c6497144-662f-4195-8da2-a7fef7012131/resource/1234a906-0ff1-4ee0-a2b7-03b0878f7b5b/download/wqi_2568.csv';
const PCD_DATASET_PAGE_URL =
  'https://pcd.gdcatalog.go.th/dataset/c6497144-662f-4195-8da2-a7fef7012131';

export type WqiRating = 'good' | 'fair' | 'poor';

export interface WaterQualityRecord {
  id: string;
  sourceName: string;
  riverMatchName: string | null;
  wqi: number;
  qualityLabelTh: string;
  rating: WqiRating;
}

export interface PcdWqiResult {
  ok: boolean;
  apiStatus: 'LIVE' | 'CACHED_OFFICIAL' | 'ERROR';
  datasetTitle: string;
  resourceName: string;
  resourceUrl: string;
  lastModified: string | null;
  fetchedAt: string;
  latencyMs: number;
  sourceUrl: string;
  records: WaterQualityRecord[];
  summary: {
    total: number;
    good: number;
    fair: number;
    poor: number;
    avgWqi: number | null;
    lowest: WaterQualityRecord | null;
  };
  error?: string;
}

// Maps PCD surface water source names to river names in rivers-major-lite.json (`properties.th`)
const RIVER_MATCH_RULES: Array<{ pattern: RegExp; riverTh: string }> = [
  { pattern: /^เจ้าพระยา/, riverTh: 'แม่น้ำเจ้าพระยา' },
  { pattern: /^ท่าจีน/, riverTh: 'แม่น้ำท่าจีน' },
  { pattern: /^บางปะกง/, riverTh: 'แม่น้ำบางปะกง' },
  { pattern: /^ปราจีนบุรี/, riverTh: 'แม่น้ำปราจีนบุรี' },
  { pattern: /^นครนายก/, riverTh: 'แม่น้ำนครนายก' },
  { pattern: /^ป่าสัก/, riverTh: 'แม่น้ำป่าสัก' },
  { pattern: /^สะแกกรัง/, riverTh: 'แม่น้ำสะแกกรัง' },
  { pattern: /^ปิง/, riverTh: 'แม่น้ำปิง' },
  { pattern: /^วัง/, riverTh: 'แม่น้ำวัง' },
  { pattern: /^ยม/, riverTh: 'แม่น้ำยม' },
  { pattern: /^น่าน/, riverTh: 'แม่น้ำน่าน' },
  { pattern: /^กก/, riverTh: 'แม่น้ำกก' },
  { pattern: /^อิง/, riverTh: 'แม่น้ำอิง' },
  { pattern: /^แม่กลอง/, riverTh: 'แม่น้ำแม่กลอง' },
  { pattern: /^แควใหญ่/, riverTh: 'แม่น้ำแควใหญ่' },
  { pattern: /^แควน้อย/, riverTh: 'แม่น้ำแควน้อย' },
  { pattern: /^เพชรบุรี/, riverTh: 'แม่น้ำเพชรบุรี' },
  { pattern: /^ปราณบุรี/, riverTh: 'แม่น้ำปราณบุรี' },
  { pattern: /^ชี$/, riverTh: 'แม่น้ำชี' },
  { pattern: /^มูล$/, riverTh: 'แม่น้ำมูล' },
  { pattern: /^เลย$/, riverTh: 'แม่น้ำเลย' },
  { pattern: /^สงคราม/, riverTh: 'แม่น้ำสงคราม' },
  { pattern: /^ตาปี/, riverTh: 'แม่น้ำตาปี' },
  { pattern: /^ตรัง/, riverTh: 'แม่น้ำตรัง' },
  { pattern: /^ปัตตานี/, riverTh: 'แม่น้ำปัตตานี' },
  { pattern: /^สายบุรี/, riverTh: 'แม่น้ำสายบุรี' },
];

export function matchRiverGeoName(sourceName: string): string | null {
  const clean = sourceName.trim();
  for (const rule of RIVER_MATCH_RULES) {
    if (rule.pattern.test(clean)) {
      return rule.riverTh;
    }
  }
  return null;
}

export function classifyWqi(wqi: number, rawLabel?: string): { rating: WqiRating; labelTh: string } {
  if (wqi <= 60) {
    return { rating: 'poor', labelTh: rawLabel || 'เสื่อมโทรม' };
  }
  if (wqi <= 70) {
    return { rating: 'fair', labelTh: rawLabel || 'พอใช้' };
  }
  return { rating: 'good', labelTh: rawLabel || 'ดี' };
}

function parseWqiCsv(csvText: string): WaterQualityRecord[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length <= 1) return [];

  const records: WaterQualityRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',').map((p) => p.trim());
    if (parts.length < 2) continue;

    const sourceName = parts[0];
    const wqi = Number(parts[1]);
    const rawLabel = parts[2] || '';
    if (!sourceName || isNaN(wqi)) continue;

    const { rating, labelTh } = classifyWqi(wqi, rawLabel);
    records.push({
      id: `pcd-wqi-${i}-${sourceName}`,
      sourceName,
      riverMatchName: matchRiverGeoName(sourceName),
      wqi,
      qualityLabelTh: labelTh,
      rating,
    });
  }

  // Sort lowest WQI (most degraded) first so critical rivers appear at the top
  records.sort((a, b) => a.wqi - b.wqi || a.sourceName.localeCompare(b.sourceName, 'th'));
  return records;
}

let cachedResult: { value: PcdWqiResult; expiresAt: number } | null = null;
const CACHE_TTL_MS = 15 * 60 * 1000;

export async function fetchPcdWaterQuality(options?: {
  forceRefresh?: boolean;
}): Promise<PcdWqiResult> {
  if (!options?.forceRefresh && cachedResult && Date.now() < cachedResult.expiresAt) {
    return cachedResult.value;
  }

  const startedAt = Date.now();
  const fetchedAt = new Date().toISOString();

  try {
    // Fast path: fetch the known latest PCD WQI CSV directly (1 hop instead of 2 sequential hops)
    let csvUrl = PCD_WQI_DIRECT_CSV_URL;
    let resourceName = 'ข้อมูลลำดับคุณภาพน้ำตามดัชนีคุณภาพน้ำแหล่งน้ำผิวดินรายแหล่งน้ำ ปี 2568';
    let lastModified: string | null = '2026-12-15T09:39:44.152605';
    let datasetTitle = 'ข้อมูลคุณภาพน้ำตามดัชนีคุณภาพน้ำแหล่งน้ำผิวดินรายแหล่งน้ำ';

    let csvText = '';
    const directRes = await fetch(csvUrl, {
      signal: AbortSignal.timeout(4000),
      headers: { 'User-Agent': 'ThailandFloodTracker/2.0' },
      next: { revalidate: 3600 },
    });

    if (directRes.ok) {
      csvText = await directRes.text();
      const headerLm = directRes.headers.get('last-modified');
      if (headerLm) {
        const parsedLm = new Date(headerLm);
        if (!isNaN(parsedLm.getTime())) lastModified = parsedLm.toISOString();
      }
    } else {
      // Fallback: discover latest CSV via CKAN package_show
      const pkgRes = await fetch(PCD_WQI_PACKAGE_URL, {
        signal: AbortSignal.timeout(4000),
        headers: { Accept: 'application/json', 'User-Agent': 'ThailandFloodTracker/2.0' },
        next: { revalidate: 3600 },
      });
      if (!pkgRes.ok) {
        throw new Error(`PCD CKAN HTTP ${pkgRes.status}`);
      }
      const pkgJson = await pkgRes.json();
      const pkg = pkgJson?.result;
      datasetTitle = pkg?.title || datasetTitle;
      const resources: any[] = Array.isArray(pkg?.resources) ? pkg.resources : [];
      const csvResources = resources
        .filter((r) => String(r?.format || '').toUpperCase() === 'CSV' && r?.url)
        .sort((a, b) => {
          const ta = new Date(a.last_modified || a.created || 0).getTime();
          const tb = new Date(b.last_modified || b.created || 0).getTime();
          return tb - ta;
        });

      const latestResource = csvResources[0];
      if (!latestResource?.url) {
        throw new Error('No CSV resource found in PCD WQI package');
      }
      csvUrl = latestResource.url;
      resourceName = latestResource.name || resourceName;
      lastModified = latestResource.last_modified || pkg?.metadata_modified || lastModified;

      const csvRes = await fetch(csvUrl, {
        signal: AbortSignal.timeout(8500),
        headers: { 'User-Agent': 'ThailandFloodTracker/2.0' },
        next: { revalidate: 3600 },
      });
      if (!csvRes.ok) {
        throw new Error(`PCD CSV HTTP ${csvRes.status}`);
      }
      csvText = await csvRes.text();
    }

    const records = parseWqiCsv(csvText);

    if (records.length === 0) {
      throw new Error('Parsed 0 records from PCD WQI CSV');
    }

    const good = records.filter((r) => r.rating === 'good').length;
    const fair = records.filter((r) => r.rating === 'fair').length;
    const poor = records.filter((r) => r.rating === 'poor').length;
    const avgWqi = Math.round(
      records.reduce((acc, r) => acc + r.wqi, 0) / records.length
    );

    const result: PcdWqiResult = {
      ok: true,
      apiStatus: 'LIVE',
      datasetTitle,
      resourceName,
      resourceUrl: csvUrl,
      lastModified,
      fetchedAt,
      latencyMs: Date.now() - startedAt,
      sourceUrl: PCD_DATASET_PAGE_URL,
      records,
      summary: {
        total: records.length,
        good,
        fair,
        poor,
        avgWqi,
        lowest: records[0] || null,
      },
    };

    cachedResult = {
      value: result,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };

    return result;
  } catch (err) {
    if (cachedResult) {
      return cachedResult.value;
    }

    // Verified official snapshot fallback when pcd.gdcatalog.go.th blocks/times out from overseas IPs
    const snapshotRows: WaterQualityRecord[] = (pcdWqiSnapshot.rows || [])
      .map((r, i) => {
        const { rating, labelTh } = classifyWqi(r.wqi, r.qualityLabelTh);
        return {
          id: `pcd-wqi-snap-${i}-${r.sourceName}`,
          sourceName: r.sourceName,
          riverMatchName: matchRiverGeoName(r.sourceName),
          wqi: r.wqi,
          qualityLabelTh: labelTh,
          rating,
        };
      })
      .sort((a, b) => a.wqi - b.wqi || a.sourceName.localeCompare(b.sourceName, 'th'));

    const good = snapshotRows.filter((r) => r.rating === 'good').length;
    const fair = snapshotRows.filter((r) => r.rating === 'fair').length;
    const poor = snapshotRows.filter((r) => r.rating === 'poor').length;
    const avgWqi = snapshotRows.length
      ? Math.round(snapshotRows.reduce((acc, r) => acc + r.wqi, 0) / snapshotRows.length)
      : null;

    const fallbackResult: PcdWqiResult = {
      ok: true,
      apiStatus: 'CACHED_OFFICIAL',
      datasetTitle: 'ข้อมูลคุณภาพน้ำตามดัชนีคุณภาพน้ำแหล่งน้ำผิวดินรายแหล่งน้ำ',
      resourceName: pcdWqiSnapshot.resourceName,
      resourceUrl: PCD_WQI_DIRECT_CSV_URL,
      lastModified: pcdWqiSnapshot.lastModified,
      fetchedAt,
      latencyMs: Date.now() - startedAt,
      sourceUrl: pcdWqiSnapshot.sourceUrl,
      records: snapshotRows,
      summary: {
        total: snapshotRows.length,
        good,
        fair,
        poor,
        avgWqi,
        lowest: snapshotRows[0] || null,
      },
      error: err instanceof Error ? err.message : 'Upstream timeout',
    };

    cachedResult = {
      value: fallbackResult,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };

    return fallbackResult;
  }
}
