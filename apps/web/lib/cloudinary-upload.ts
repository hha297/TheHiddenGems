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

const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export function assertImageFile(file: File) {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('unsupported_type');
  }
  if (file.size > MAX_BYTES) {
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
