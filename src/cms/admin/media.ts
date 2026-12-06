const base = '/.netlify/functions/';
const limit = { video: 80_000_000, image: 8_000_000 };
const extensions = { video: /\.(mp4|mov)$/i, image: /\.(jpe?g|png|webp)$/i };
const defaultMime = (file: File) => {
  const ext = file.name.split('.').at(-1)?.toLowerCase();
  return ({ mp4: 'video/mp4', mov: 'video/quicktime', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as Record<string, string>)[ext ?? ''];
};

export async function mediaRequest<T>(action: 'sign' | 'finalize' | 'preview' | 'delete', accessToken: string, body: object): Promise<T> {
  const result = await fetch(base + 'media-' + action, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await result.json().catch(() => null);
  if (!result.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'Media service is unavailable. Please try again.');
  if (!data || typeof data !== 'object') throw new Error('Media service returned an unexpected response.');
  return data as T;
}

export function validateFile(file: File, kind: 'video' | 'image') {
  if (!extensions[kind].test(file.name)) throw new Error(kind === 'video' ? 'Choose an MP4 or MOV video.' : 'Choose a JPEG, PNG or WebP image.');
  if (file.size <= 0 || file.size > limit[kind]) throw new Error(`Choose a file under ${kind === 'video' ? '80 MB' : '8 MB'}.`);
}

type Metadata = { title: string; category: string; event_date?: string | null; description: string; display_order: number };
export async function uploadAsset(file: File, kind: 'video' | 'image', metadata: Metadata, accessToken: string, onProgress: (percent: number) => void) {
  validateFile(file, kind);
  const { id, uploadUrl, fields } = await mediaRequest<{ id: string; uploadUrl: string; fields: Record<string, string> }>('sign', accessToken, {
    ...metadata, resource_type: kind, file_type: file.type || defaultMime(file), file_size: file.size,
  });
  if (!id || typeof uploadUrl !== 'string' || new URL(uploadUrl).origin !== 'https://api.cloudinary.com' || !fields) throw new Error('Could not start a secure upload.');
  try {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', uploadUrl);
      xhr.timeout = 300_000;
      xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.min(99, Math.round(e.loaded / e.total * 100))); };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error('Cloudinary rejected the file. Check its format and size, then try again.'));
      };
      xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(new Error('Upload interrupted. Check your connection and try again.'));
      const payload = new FormData();
      Object.entries(fields).forEach(([key, value]) => payload.set(key, String(value)));
      payload.set('file', file);
      xhr.send(payload);
    });
    const response = await mediaRequest<{ media: { id: string; asset_state: string } }>('finalize', accessToken, { id });
    if (response.media?.id !== id || response.media.asset_state !== 'ready') throw new Error('Cloudinary could not verify the upload.');
    onProgress(100);
    return id;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not upload the file.';
    throw new Error(`${message} An unfinished draft may be visible in the Media Library.`);
  }
}
