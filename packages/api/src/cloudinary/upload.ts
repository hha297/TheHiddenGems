/**
 * Cloudinary integration boundary.
 * Uploads must use signed uploads or a trusted server/edge function —
 * never unrestricted unsigned public credentials in production clients.
 */

export type CloudinaryConfig = {
  cloudName: string;
  /** Optional upload preset for constrained unsigned uploads in development only. */
  uploadPreset?: string;
  apiBaseUrl?: string;
};

export type CloudinaryUploadResult = {
  publicId: string;
  url: string;
  secureUrl: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  format: string | null;
  resourceType: 'image' | 'video' | 'raw' | string;
};

export type SignedUploadParams = {
  timestamp: number;
  signature: string;
  apiKey: string;
  folder?: string;
};

export function buildDeliveryUrl(
  config: CloudinaryConfig,
  publicId: string,
  options?: { transformation?: string; resourceType?: 'image' | 'video' },
): string {
  const resourceType = options?.resourceType ?? 'image';
  const transformation = options?.transformation ? `${options.transformation}/` : '';
  return `https://res.cloudinary.com/${config.cloudName}/${resourceType}/upload/${transformation}${publicId}`;
}

/**
 * Builds common responsive image transformation URLs.
 * Actual upload should happen via a signed endpoint (Edge Function / server route).
 */
export function thumbnailUrl(config: CloudinaryConfig, publicId: string): string {
  return buildDeliveryUrl(config, publicId, {
    transformation: 'c_fill,w_400,h_300,q_auto,f_auto',
  });
}

export function cardImageUrl(config: CloudinaryConfig, publicId: string): string {
  return buildDeliveryUrl(config, publicId, {
    transformation: 'c_fill,w_800,h_600,q_auto,f_auto',
  });
}

export function heroImageUrl(config: CloudinaryConfig, publicId: string): string {
  return buildDeliveryUrl(config, publicId, {
    transformation: 'c_fill,w_1600,h_900,q_auto,f_auto',
  });
}

/**
 * Placeholder for signed upload flow.
 * Implementations should POST to a server endpoint that returns SignedUploadParams,
 * then upload the file to Cloudinary with those params.
 */
export async function requestSignedUploadParams(_args: {
  folder?: string;
  resourceType?: 'image' | 'video';
}): Promise<SignedUploadParams> {
  throw new Error(
    'requestSignedUploadParams must be implemented by a trusted server/edge endpoint',
  );
}
