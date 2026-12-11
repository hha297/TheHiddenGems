import { apiFetch } from '@/lib/api-client';

export type UploadedImage = {
  publicId: string;
  url: string;
  secureUrl: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  mimeType: string | null;
};

type SignResponse = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  error?: string;
};

const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export type PickedImage = {
  uri: string;
  mimeType: string;
  fileName?: string | null;
  fileSize?: number | null;
};

export function assertPickedImage(file: PickedImage) {
  if (!ALLOWED.has(file.mimeType)) {
    throw new Error('unsupported_type');
  }
  if (file.fileSize != null && file.fileSize > MAX_BYTES) {
    throw new Error('too_large');
  }
}

async function requestSignParams(folder?: string): Promise<SignResponse> {
  const response = await apiFetch('/api/cloudinary/sign', {
    method: 'POST',
    body: JSON.stringify({ folder, resourceType: 'image' }),
  });
  const data = (await response.json()) as SignResponse;
  if (!response.ok) throw new Error(data.error || 'sign_failed');
  return data;
}

export async function uploadPickedImage(
  file: PickedImage,
  folder?: string,
): Promise<UploadedImage> {
  assertPickedImage(file);
  const signed = await requestSignParams(folder);

  const form = new FormData();
  form.append('file', {
    uri: file.uri,
    name: file.fileName ?? 'upload.jpg',
    type: file.mimeType,
  } as unknown as Blob);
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
    mimeType: file.mimeType,
  };
}

export async function registerPendingUploads(publicIds: string[]): Promise<void> {
  const ids = [...new Set(publicIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return;
  await apiFetch('/api/cloudinary/pending', {
    method: 'POST',
    body: JSON.stringify({ action: 'register', publicIds: ids }),
  });
}

export async function commitPendingUploads(publicIds: string[]): Promise<void> {
  const ids = [...new Set(publicIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return;
  await apiFetch('/api/cloudinary/pending', {
    method: 'POST',
    body: JSON.stringify({ action: 'commit', publicIds: ids }),
  });
}

export async function destroyCloudinaryAssets(publicIds: string[]): Promise<void> {
  const ids = [...new Set(publicIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return;
  await apiFetch('/api/cloudinary/destroy', {
    method: 'POST',
    body: JSON.stringify({ publicIds: ids, requireUnreferenced: true }),
  });
}

export async function uploadImagesTracked(
  files: PickedImage[],
  folder?: string,
): Promise<UploadedImage[]> {
  const uploaded: UploadedImage[] = [];
  try {
    for (const file of files) {
      uploaded.push(await uploadPickedImage(file, folder));
    }
    await registerPendingUploads(uploaded.map((item) => item.publicId));
    return uploaded;
  } catch (error) {
    if (uploaded.length > 0) {
      await destroyCloudinaryAssets(uploaded.map((item) => item.publicId)).catch(() => undefined);
    }
    throw error;
  }
}
