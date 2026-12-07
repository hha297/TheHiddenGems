import { createHash } from 'node:crypto';

export type DestroyCloudinaryResult = {
  publicId: string;
  ok: boolean;
  alreadyGone?: boolean;
  error?: string;
};

/**
 * Destroy a Cloudinary asset with the Admin API (server-only).
 * Idempotent: missing assets are treated as success (alreadyGone).
 */
export async function destroyCloudinaryAsset(input: {
  publicId: string;
  resourceType?: 'image' | 'video' | 'raw';
}): Promise<DestroyCloudinaryResult> {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const publicId = input.publicId.trim();
  const resourceType = input.resourceType ?? 'image';

  if (!cloudName || !apiKey || !apiSecret) {
    return { publicId, ok: false, error: 'cloudinary_not_configured' };
  }
  if (!publicId) {
    return { publicId, ok: false, error: 'missing_public_id' };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash('sha1').update(toSign).digest('hex');

  const body = new URLSearchParams({
    public_id: publicId,
    api_key: apiKey,
    timestamp: String(timestamp),
    signature,
  });

  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      },
    );
    const payload = (await response.json()) as {
      result?: string;
      error?: { message?: string };
    };

    if (!response.ok) {
      return {
        publicId,
        ok: false,
        error: payload.error?.message || `destroy_http_${response.status}`,
      };
    }

    const result = (payload.result ?? '').toLowerCase();
    if (result === 'ok' || result === 'not found') {
      return { publicId, ok: true, alreadyGone: result === 'not found' };
    }

    return { publicId, ok: false, error: payload.result || 'destroy_failed' };
  } catch (err) {
    return {
      publicId,
      ok: false,
      error: err instanceof Error ? err.message : 'destroy_network_error',
    };
  }
}
