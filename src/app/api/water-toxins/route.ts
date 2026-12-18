import { NextRequest, NextResponse } from 'next/server';
import { fetchPcdWaterQuality } from '@/lib/providers/pcd-wqi';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const forceRefresh = new URL(req.url).searchParams.get('refresh') === '1';
  const result = await fetchPcdWaterQuality({ forceRefresh });

  return NextResponse.json(result, {
    status: result.ok ? 200 : 502,
    headers: {
      'Cache-Control': forceRefresh
        ? 'no-store'
        : 'public, s-maxage=900, stale-while-revalidate=1800',
    },
  });
}
