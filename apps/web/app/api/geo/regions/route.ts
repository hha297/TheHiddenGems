import { NextResponse } from 'next/server';
import { geoProvider } from '@/lib/geo';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const country = searchParams.get('country')?.trim();
  if (!country) {
    return NextResponse.json({ error: 'country is required' }, { status: 400 });
  }

  try {
    const regions = await geoProvider.listRegions(country);
    return NextResponse.json(
      { regions },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
        },
      },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load regions' },
      { status: 502 },
    );
  }
}
