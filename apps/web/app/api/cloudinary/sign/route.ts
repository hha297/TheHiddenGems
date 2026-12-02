import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { constrainCloudinaryFolder } from '@/lib/cloudinary-folder';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';

type SignBody = {
  folder?: string;
  resourceType?: 'image' | 'video';
};

/**
 * Returns Cloudinary signed upload params for the authenticated user.
 * Secret never leaves the server. Folder is forced under hiddengems/{uid}/.
 */
export async function POST(request: Request) {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json(
      { error: 'Cloudinary signing is not configured' },
      { status: 503 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const limited = checkRateLimit({
    key: `cloudinary-sign:${user.id}:${clientIpFromRequest(request)}`,
    limit: 30,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many upload requests. Try again shortly.' },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  let body: SignBody = {};
  try {
    body = (await request.json()) as SignBody;
  } catch {
    body = {};
  }

  const folder = constrainCloudinaryFolder(
    user.id,
    typeof body.folder === 'string' ? body.folder : null,
  );

  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash('sha1').update(toSign).digest('hex');

  return NextResponse.json({
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    resourceType: body.resourceType === 'video' ? 'video' : 'image',
  });
}
