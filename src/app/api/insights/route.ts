import { NextResponse } from 'next/server';
import { getWithCache } from '@/lib/cache/server-cache';
import { DataResult } from '@/lib/providers/types';
import { fetchAir4ThaiSummary } from '@/lib/providers/air4thai';
import { fetchMainDamsAndDrought, fetchRainForecast3d, fetchThaiWaterStorms } from '@/lib/providers/insights';
import { InsightsApiResponse } from '@/types/insights';

export const dynamic = 'force-dynamic';

function wrapResult<T>(
  data: T,
  status: DataResult<T>['status'],
  source: string,
  sourceAgency: string,
  observedAt: string | null
): DataResult<T> {
  return {
    data: status === 'UNAVAILABLE' ? null : data,
    source,
    sourceAgency,
    status,
    fetchedAt: new Date().toISOString(),
    observedAt,
  };
}

export async function GET() {
  try {
    const [airRes, stormRes, damRes, rainRes] = await Promise.allSettled([
      getWithCache(
        'insights_air4thai',
        async () => {
          const d = await fetchAir4ThaiSummary();
          return wrapResult(
            d,
            d.status,
            d.source,
            d.source.includes('Open-Meteo') ? 'Open-Meteo' : 'PCD',
            d.observedAt
          );
        },
        { ttlSeconds: 900 }
      ),
      getWithCache(
        'insights_storms',
        async () => {
          const d = await fetchThaiWaterStorms();
          return wrapResult(d, d.status, d.source, 'HII', d.observedAt);
        },
        { ttlSeconds: 1800 }
      ),
      getWithCache(
        'insights_main_dams',
        async () => {
          const d = await fetchMainDamsAndDrought();
          return wrapResult(
            d,
            d.chaoPhrayaDams.status,
            d.chaoPhrayaDams.source,
            'HII/RID',
            d.chaoPhrayaDams.observedAt
          );
        },
        { ttlSeconds: 1800 }
      ),
      getWithCache(
        'insights_rain_3d',
        async () => {
          const d = await fetchRainForecast3d();
          return wrapResult(d, d.status, d.source, 'Open-Meteo', d.observedAt);
        },
        { ttlSeconds: 1800 }
      ),
    ]);

    const airData = airRes.status === 'fulfilled' ? airRes.value.data : null;
    const stormData = stormRes.status === 'fulfilled' ? stormRes.value.data : null;
    const damData = damRes.status === 'fulfilled' ? damRes.value.data : null;
    const rainData = rainRes.status === 'fulfilled' ? rainRes.value.data : null;

    const airQuality = airData
      ? {
          ...airData,
          status: airRes.status === 'fulfilled' ? airRes.value.status : 'UNAVAILABLE',
        }
      : {
          status: 'UNAVAILABLE' as const,
          source: 'กรมควบคุมมลพิษ (Air4Thai)',
          isFallback: false,
          aqiScale: 'TH_AQI' as const,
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

    const storms = stormData
      ? {
          ...stormData,
          status: stormRes.status === 'fulfilled' ? stormRes.value.status : 'UNAVAILABLE',
        }
      : {
          status: 'UNAVAILABLE' as const,
          source: 'สสน. (ThaiWater Storm Tracking)',
          activeCount: 0,
          storms: [],
          observedAt: null,
        };

    const chaoPhrayaDams = damData
      ? {
          ...damData.chaoPhrayaDams,
          status: damRes.status === 'fulfilled' ? damRes.value.status : 'UNAVAILABLE',
        }
      : {
          status: 'UNAVAILABLE' as const,
          source: 'สสน. (ThaiWater) / กรมชลประทาน',
          observedAt: null,
          dams: [],
          totalStorageMcm: 0,
          totalNormalStorageMcm: 0,
          totalStoragePercent: 0,
          totalUsableWaterMcm: null,
          totalInflowMcmDay: 0,
          totalReleasedMcmDay: 0,
        };

    const droughtWatch = damData
      ? {
          ...damData.droughtWatch,
          status: damRes.status === 'fulfilled' ? damRes.value.status : 'UNAVAILABLE',
        }
      : {
          status: 'UNAVAILABLE' as const,
          source: 'สสน. (ThaiWater 35 เขื่อนหลัก)',
          observedAt: null,
          totalDamsChecked: 0,
          criticalLowDamsCount: 0,
          watchLowDamsCount: 0,
          lowDams: [],
        };

    const rainForecast3d = rainData
      ? {
          ...rainData,
          status: rainRes.status === 'fulfilled' ? rainRes.value.status : 'UNAVAILABLE',
        }
      : {
          status: 'UNAVAILABLE' as const,
          source: 'Open-Meteo (พยากรณ์ 6 ภูมิภาค)',
          observedAt: null,
          regions: [],
          highestRiskRegion: null,
        };

    const payload: InsightsApiResponse = {
      airQuality,
      storms,
      chaoPhrayaDams,
      droughtWatch,
      rainForecast3d,
      generatedAt: new Date().toISOString(),
    };

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to load insights' },
      { status: 500 }
    );
  }
}
