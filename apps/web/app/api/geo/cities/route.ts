import { NextResponse } from 'next/server';
import { geoProvider } from '@/lib/geo';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';

export async function GET(request: Request) {
  const limited = checkRateLimit({
    key: `geo-cities:${clientIpFromRequest(request)}`,
    limit: 120,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  const { searchParams } = new URL(request.url);
  const country = searchParams.get('country')?.trim();
  const region = searchParams.get('region')?.trim() || null;
  if (!country) {
    return NextResponse.json({ error: 'country is required' }, { status: 400 });
  }

  try {
    const cities = await geoProvider.listCities(country, region);
    return NextResponse.json(
      { cities },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
        },
      },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load cities' },
      { status: 502 },
    );
  }
}
