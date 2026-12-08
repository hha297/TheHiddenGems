export type UploadedImage = {
  publicId: string;
  url: string;
  secureUrl: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  format: string | null;
};

type SignResponse = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  resourceType: 'image' | 'video';
  error?: string;
};

export const IMAGE_UPLOAD_MAX_BYTES = 8 * 1024 * 1024;
export const IMAGE_UPLOAD_ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif' as const;
export const IMAGE_UPLOAD_ACCEPT_LABEL = 'JPEG, PNG, WebP, GIF';
export const IMAGE_UPLOAD_MAX_MB = IMAGE_UPLOAD_MAX_BYTES / (1024 * 1024);

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export function assertImageFile(file: File) {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('unsupported_type');
  }
  if (file.size > IMAGE_UPLOAD_MAX_BYTES) {
    throw new Error('too_large');
  }
}

async function requestSignParams(folder?: string): Promise<SignResponse> {
  const response = await fetch('/api/cloudinary/sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folder, resourceType: 'image' }),
  });
  const data = (await response.json()) as SignResponse;
  if (!response.ok) {
    throw new Error(data.error || 'sign_failed');
  }
  return data;
}

/** Signed Cloudinary upload for a single image file. */
export async function uploadImageFile(file: File, folder?: string): Promise<UploadedImage> {
  assertImageFile(file);
  const signed = await requestSignParams(folder);

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signed.apiKey);
  form.append('timestamp', String(signed.timestamp));
  form.append('signature', signed.signature);
  form.append('folder', signed.folder);

  const uploadUrl = `https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`;
  const response = await fetch(uploadUrl, { method: 'POST', body: form });
  const payload = (await response.json()) as {
    public_id?: string;
    secure_url?: string;
    url?: string;
    width?: number;
    height?: number;
    bytes?: number;
    format?: string;
    error?: { message?: string };
  };

  if (!response.ok || !payload.public_id || !payload.secure_url) {
    throw new Error(payload.error?.message || 'upload_failed');
  }

  return {
    publicId: payload.public_id,
    url: payload.url ?? payload.secure_url,
    secureUrl: payload.secure_url,
    width: payload.width ?? null,
    height: payload.height ?? null,
    bytes: payload.bytes ?? null,
    format: payload.format ?? null,
  };
}

export async function uploadImageFiles(files: File[], folder?: string): Promise<UploadedImage[]> {
  const uploaded: UploadedImage[] = [];
  for (const file of files) {
    uploaded.push(await uploadImageFile(file, folder));
  }
  return uploaded;
}

/** Register Cloudinary public_ids as pending until a DB commit succeeds. */
export async function registerPendingUploads(publicIds: string[]): Promise<void> {
  const ids = [...new Set(publicIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return;
  const response = await fetch('/api/cloudinary/pending', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'register', publicIds: ids }),
  });
  if (!response.ok) {
    console.error('[cloudinary] pending register failed', await response.text());
  }
}

/** Mark pending uploads as committed after DB persistence succeeds. */
export async function commitPendingUploads(publicIds: string[]): Promise<void> {
  const ids = [...new Set(publicIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return;
  const response = await fetch('/api/cloudinary/pending', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'commit', publicIds: ids }),
  });
  if (!response.ok) {
    console.error('[cloudinary] pending commit failed', await response.text());
  }
}

/**
 * Best-effort server-side destroy for abandoned / replaced assets.
 * Never throws — callers use this for compensation paths.
 */
export async function destroyCloudinaryAssets(
  publicIds: string[],
  options?: { requireUnreferenced?: boolean },
): Promise<void> {
  const ids = [...new Set(publicIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return;
  try {
    const response = await fetch('/api/cloudinary/destroy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        publicIds: ids,
        requireUnreferenced: options?.requireUnreferenced !== false,
      }),
    });
    if (!response.ok) {
      console.error('[cloudinary] destroy request failed', await response.text());
    }
  } catch (err) {
    console.error('[cloudinary] destroy network error', err);
  }
}

/**
 * Upload files, register them as pending, and return public IDs for later commit/destroy.
 */
export async function uploadImageFilesTracked(
  files: File[],
  folder?: string,
): Promise<UploadedImage[]> {
  const uploaded = await uploadImageFiles(files, folder);
  await registerPendingUploads(uploaded.map((image) => image.publicId));
  return uploaded;
}
