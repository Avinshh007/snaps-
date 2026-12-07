import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';

const UUID = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/;
const TOKEN = /^[\w-]+\.[\w-]+\.[\w-]+$/;
const MANAGERS = new Set(['owner', 'content_editor']);
const FORMATS = { image: ['jpg', 'jpeg', 'png', 'webp'], video: ['mp4', 'mov'] };
const MIMES = { image: ['image/jpeg', 'image/png', 'image/webp'], video: ['video/mp4', 'video/quicktime'] };
const MAX_BYTES = { image: 8_000_000, video: 80_000_000 };
const MAX_STREAM = 18_000_000; // leave headroom under Netlify's 20 MB streamed response limit
const MAX_DURATION = 90;
const COOKIE = '__Secure-snaps-media-preview';
const PREVIEW_LIFE = 300;
const CATEGORIES = new Set(['Weddings','Birthdays','Engagements','Pre-wedding','Corporate events','Car deliveries','Other events']);
const noStore = {
  'Cache-Control': 'no-store, private',
  'Netlify-CDN-Cache-Control': 'no-store',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

class KnownError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new KnownError(status, message); };
const json = (data, status = 200, additional = {}) => Response.json(data, {
  status, headers: { ...noStore, ...additional },
});

function settings() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const cloud = process.env.VITE_CLOUDINARY_CLOUD_NAME;
  const cloudKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!url || !/^https:\/\/[\w-]+\.supabase\.co\/?$/.test(url) ||
      !key || !/^sb_publishable_[\w-]+$/.test(key) || !cloud || !/^[\w-]+$/.test(cloud) || !cloudKey || !secret) {
    fail(503, 'Media tools are not configured for this deployment.');
  }
  return { url: url.replace(/\/$/, ''), key, cloud, cloudKey, secret };
}

function bearer(request) {
  const auth = request.headers.get('Authorization');
  if (!auth) return null;
  const token = auth.match(/^Bearer (.+)$/i)?.[1];
  if (!token || token.length > 3500 || !TOKEN.test(token)) fail(401, 'Sign in again to continue.');
  return token;
}

async function getJson(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') || '')) {
    fail(415, 'Send JSON for this request.');
  }
  if (!request.body) fail(400, 'The request body is missing.');
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let raw = '', count = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    count += value.length;
    if (count > 12_000) { await reader.cancel(); fail(413, 'Request is too large.'); }
    raw += decoder.decode(value, { stream: true });
  }
  let parsed;
  try { parsed = JSON.parse(raw + decoder.decode()); } catch { fail(400, 'Invalid request body.'); }
  if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') fail(400, 'Invalid request body.');
  return parsed;
}

function idOf(id) {
  if (typeof id !== 'string' || !UUID.test(id)) fail(400, 'Invalid media ID.');
  return id;
}
const assetId = id => 'snaps_cms/' + id;

async function sb(config, path, { token, body, method = 'GET', prefer } = {}) {
  const headers = { apikey: config.key };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;
  return fetch(config.url + path, {
    headers, method, body: body ? JSON.stringify(body) : undefined,
    redirect: 'error', signal: AbortSignal.timeout(8_000),
  });
}

async function manager(config, token, ownerOnly = false) {
  if (!token) fail(401, 'Sign in to manage media.');
  const userResult = await sb(config, '/auth/v1/user', { token });
  if (userResult.status === 401 || userResult.status === 403) fail(401, 'Your session expired. Sign in again.');
  if (!userResult.ok) fail(503, 'Could not verify your session. Try again.');
  const { id } = await userResult.json();
  if (!UUID.test(id || '')) fail(401, 'Sign in again to continue.');
  const profileResult = await sb(config, '/rest/v1/profiles?select=role,active&id=eq.' + id, { token });
  if (!profileResult.ok) fail(503, 'Could not verify media permissions. Try again.');
  const [profile] = await profileResult.json();
  if (!profile?.active || !MANAGERS.has(profile.role) || (ownerOnly && profile.role !== 'owner')) {
    fail(403, ownerOnly ? 'Only an owner can permanently delete media.' : 'You do not have media management access.');
  }
  return { token, id, role: profile.role };
}

function boundedString(value, max, name, required = false) {
  if (value == null && !required) return '';
  if (typeof value !== 'string') fail(400, 'Enter a valid ' + name + '.');
  const trimmed = value.trim();
  if ((required && !trimmed) || trimmed.length > max) fail(400, 'Enter a valid ' + name + '.');
  return trimmed;
}

function validateUpload(body) {
  const resource_type = body.resource_type;
  if (resource_type !== 'video' && resource_type !== 'image') fail(400, 'Select a supported image or video.');
  if (!MIMES[resource_type].includes(body.file_type)) {
    fail(400, resource_type === 'video' ? 'Choose an MP4 or MOV reel.' : 'Choose a JPEG, PNG, or WebP image.');
  }
  if (!Number.isSafeInteger(body.file_size) || body.file_size < 1 || body.file_size > MAX_BYTES[resource_type]) {
    fail(413, resource_type === 'video' ? 'Choose a reel smaller than 80 MB.' : 'Choose an image smaller than 8 MB.');
  }
  const title = boundedString(body.title, 160, 'title', true);
  const category = body.category ?? 'Other events';
  if (!CATEGORIES.has(category)) fail(400, 'Choose a valid event category.');
  const event_date = body.event_date || null;
  if (event_date !== null) {
    if (typeof event_date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(event_date)) fail(400, 'Enter a valid event date.');
    const date = new Date(event_date + 'T00:00:00Z');
    if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== event_date) fail(400, 'Enter a valid event date.');
  }
  const description = boundedString(body.description, 4_000, 'description');
  const display_order = body.display_order ?? 0;
  if (!Number.isInteger(display_order) || display_order < 0 || display_order > 10_000) fail(400, 'Enter a display order from 0 to 10000.');
  return { title, category, event_date, description, display_order, resource_type };
}

function cloudSignature(fields, secret) {
  return createHash('sha256').update(Object.keys(fields).sort().map(k => k + '=' + fields[k]).join('&') + secret).digest('hex');
}

export function cloudDeliveryUrl(config, { public_id, resource_type, version }, thumbnail) {
  const img = resource_type === 'image';
  const transform = img
    ? thumbnail ? 'c_limit,w_480,h_640,q_auto:eco' : 'c_limit,w_1200,h_1600,q_auto:good'
    : thumbnail ? 'c_fill,w_480,h_640,so_0,q_auto:eco' : 'c_limit,w_720,h_1280,br_1000k,vc_h264,ac_aac';
  const source = public_id + (img || thumbnail ? '.jpg' : '.mp4');
  const path = transform + '/v' + version + '/' + source;
  // Version is part of the delivery URL but not Cloudinary's signature source.
  const sig = createHash('sha256').update(transform + '/' + source + config.secret).digest('base64url').slice(0, 32);
  return 'https://res.cloudinary.com/' + config.cloud + '/' + resource_type + '/authenticated/s--' + sig + '--/' + path;
}

function cloudUploadUrl(config, resourceType, operation) {
  return 'https://api.cloudinary.com/v1_1/' + config.cloud + '/' + resourceType + '/' + operation;
}

async function destroy(config, row) {
  const payload = {
    public_id: assetId(row.id), type: 'authenticated', invalidate: 'true',
    timestamp: String(Math.floor(Date.now() / 1_000)),
  };
  const result = await fetch(cloudUploadUrl(config, row.resource_type, 'destroy'), {
    method: 'POST',
    body: new URLSearchParams({ ...payload, api_key: config.cloudKey, signature: cloudSignature(payload, config.secret) }),
    redirect: 'error', signal: AbortSignal.timeout(10_000),
  });
  if (!result.ok || !['ok', 'not found'].includes((await result.json()).result)) {
    fail(502, 'Cloudinary could not remove this file. It remains hidden; retry deletion.');
  }
}

const fetchRow = (config, id, token) =>
  sb(config, '/rest/v1/media_library?select=*&id=eq.' + id + '&limit=1', { token });

async function sign({ config, auth, body }) {
  const values = validateUpload(body);
  // Avoid creating unbounded abandoned uploads from a buggy client repeatedly hitting Sign.
  const since = new Date(Date.now() - 60 * 60_000).toISOString();
  const recent = await sb(config, '/rest/v1/media_library?select=id&asset_state=eq.pending&created_by=eq.' +
    auth.id + '&created_at=gte.' + encodeURIComponent(since) + '&limit=12', { token: auth.token });
  if (!recent.ok) fail(503, 'Could not check active uploads. Try again.');
  if ((await recent.json()).length >= 12) fail(429, 'Too many unfinished uploads. Finish or review them before starting another.');
  const id = randomUUID();
  const reserve = await sb(config, '/rest/v1/media_library', {
    token: auth.token, method: 'POST', prefer: 'return=minimal',
    body: { ...values, id, public_id: assetId(id), asset_state: 'pending', status: 'draft' },
  });
  if (!reserve.ok) fail(502, 'Could not reserve this upload. Nothing was published.');
  const params = {
    public_id: assetId(id), type: 'authenticated', overwrite: 'false',
    allowed_formats: FORMATS[values.resource_type].join(','),
    timestamp: String(Math.floor(Date.now() / 1_000)),
  };
  return json({
    id, uploadUrl: cloudUploadUrl(config, values.resource_type, 'upload'),
    fields: { ...params, api_key: config.cloudKey, signature: cloudSignature(params, config.secret) },
  }, 201);
}

async function finalize({ config, auth, body }) {
  const id = idOf(body.id);
  const existing = await fetchRow(config, id, auth.token);
  if (!existing.ok) fail(502, 'Could not check the pending upload.');
  const [row] = await existing.json();
  if (!row || row.public_id !== assetId(id) || !Object.hasOwn(FORMATS, row.resource_type) ||
      (auth.role !== 'owner' && row.created_by !== auth.id)) fail(404, 'Pending upload not found.');
  if (row.asset_state === 'ready') return json({ media: row });
  if (row.asset_state !== 'pending' || row.status !== 'draft') fail(409, 'This upload is not pending.');
  const path = '/resources/' + row.resource_type + '/authenticated/' + encodeURIComponent(assetId(id)) + '?media_metadata=true';
  const remote = await fetch('https://api.cloudinary.com/v1_1/' + config.cloud + path, {
    headers: { Authorization: 'Basic ' + Buffer.from(config.cloudKey + ':' + config.secret).toString('base64') },
    redirect: 'error', signal: AbortSignal.timeout(10_000),
  });
  if (remote.status === 404) fail(409, 'The file has not reached Cloudinary. Finish the upload and retry.');
  if (!remote.ok) fail(502, 'Cloudinary could not verify this upload. Retry without uploading the file again.');
  const asset = await remote.json();
  const duration = Number(asset.duration ?? asset.media_metadata?.duration);
  if (asset.public_id !== assetId(id) || asset.type !== 'authenticated' || asset.resource_type !== row.resource_type ||
      !FORMATS[row.resource_type].includes(asset.format) || !Number.isSafeInteger(asset.bytes) ||
      asset.bytes < 1 || asset.bytes > MAX_BYTES[row.resource_type] ||
      !Number.isSafeInteger(asset.version) || asset.version <= 0 ||
      (row.resource_type === 'video' && (!Number.isFinite(duration) || duration <= 0 || duration > MAX_DURATION))) {
    // Do not destroy here: a concurrent, valid finalization must never lose its asset.
    fail(422, 'Cloudinary returned an unsupported file. For video, use a supported reel no longer than 90 seconds. Archive this pending upload before retrying with another file.');
  }
  const updated = await sb(config, '/rest/v1/media_library?id=eq.' + id + '&asset_state=eq.pending&status=eq.draft', {
    token: auth.token, method: 'PATCH', prefer: 'return=representation',
    body: { asset_state: 'ready', format: asset.format, bytes: asset.bytes, version: asset.version },
  });
  if (!updated.ok) fail(502, 'File uploaded but could not be added to the library. Retry finishing the upload.');
  const [media] = await updated.json();
  if (!media) fail(409, 'Upload status changed. Refresh the library and retry.');
  return json({ media });
}

async function deleteMedia({ config, auth, body }) {
  const id = idOf(body.id);
  const existing = await fetchRow(config, id, auth.token);
  if (!existing.ok) fail(502, 'Could not check this media item.');
  const [before] = await existing.json();
  if (!before) fail(404, 'Media not found.');
  if (before.public_id && Date.now() - Date.parse(before.created_at) < 65 * 60_000) {
    fail(409, 'Archive the item now. Permanent deletion opens 65 minutes after upload signing.');
  }
  const begin = await sb(config, '/rest/v1/rpc/begin_media_delete', { token: auth.token, method: 'POST', body: { media_id: id } });
  if (begin.status === 400 || begin.status === 409) fail(409, 'Archive this item and remove all placements and thumbnail references before deleting it.');
  if (!begin.ok) fail(502, 'Could not lock the media record for deletion.');
  const row = await begin.json();
  if (row.id !== id) fail(502, 'Could not verify the media record.');
  if (row.public_id) {
    if (row.public_id !== assetId(id) || !Object.hasOwn(FORMATS, row.resource_type)) fail(409, 'This file requires manual cleanup.');
    await destroy(config, row);
  }
  const end = await sb(config, '/rest/v1/rpc/finish_media_delete', { token: auth.token, method: 'POST', body: { media_id: id } });
  if (!end.ok) fail(502, 'File removed but the record is still pending deletion. Retry to finish.');
  return json({ deleted: true });
}

function encryptPreview(token, secret) {
  const key = createHash('sha256').update('snaps preview v1:' + secret).digest();
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  const enc = Buffer.concat([cipher.update(JSON.stringify({ token, expiry: Date.now() + PREVIEW_LIFE * 1000 })), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), enc]).toString('base64url');
}

function previewToken(req, secret) {
  const value = req.headers.get('Cookie')?.split(';').map(a => a.trim()).find(a => a.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  if (!value || value.length > 5_000 || !/^[\w-]+$/.test(value)) return null;
  try {
    const raw = Buffer.from(value, 'base64url');
    const key = createHash('sha256').update('snaps preview v1:' + secret).digest();
    const dec = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
    dec.setAuthTag(raw.subarray(12, 28));
    const { token, expiry } = JSON.parse(Buffer.concat([dec.update(raw.subarray(28)), dec.final()]));
    return expiry > Date.now() && TOKEN.test(token) ? token : null;
  } catch { return null; }
}

const deliveryPath = '/.netlify/functions/media-delivery';
const previewCookie = (value, age) => COOKIE + '=' + value + '; Max-Age=' + age + '; Path=' + deliveryPath + '; HttpOnly; Secure; SameSite=Strict';

async function preview({ config, auth, body }) {
  const id = idOf(body.id);
  const exists = await fetchRow(config, id, auth.token);
  if (!exists.ok) fail(502, 'Could not check this media item.');
  const [row] = await exists.json();
  if (!row || row.asset_state !== 'ready' || row.public_id !== assetId(id)) fail(404, 'This file is not ready to preview.');
  const encrypted = encryptPreview(auth.token, config.secret);
  if (encrypted.length > 3850) fail(400, 'Your session is too large for private playback. Sign in again.');
  const base = deliveryPath + '?id=' + id + '&preview=1';
  return json({ url: base, thumbnailUrl: base + '&variant=thumbnail' }, 200, {
    'Set-Cookie': previewCookie(encrypted, PREVIEW_LIFE),
  });
}

function normalizedRange(value) {
  if (!value) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!m || (!m[1] && !m[2])) fail(416, 'Unsupported media range.');
  const lo = m[1] ? Number(m[1]) : null, hi = m[2] ? Number(m[2]) : null;
  if ((lo !== null && (!Number.isSafeInteger(lo) || lo > MAX_BYTES.video)) ||
      (hi !== null && !Number.isSafeInteger(hi)) || (lo !== null && hi !== null && lo > hi) ||
      (lo === null && hi < 1)) fail(416, 'Unsupported media range.');
  return lo === null ? 'bytes=-' + Math.min(hi, MAX_STREAM) :
    'bytes=' + lo + '-' + Math.min(hi ?? Infinity, lo + MAX_STREAM - 1);
}

async function delivery(request, config) {
  const query = new URL(request.url).searchParams;
  const id = idOf(query.get('id'));
  const variant = query.get('variant') ?? 'original';
  if (variant !== 'original' && variant !== 'thumbnail') fail(400, 'Unknown media variant.');
  const staff = query.get('preview') === '1';
  let token;
  if (staff) {
    token = bearer(request) || previewToken(request, config.secret);
    await manager(config, token);
  }
  const allowed = await sb(config, '/rest/v1/rpc/can_view_media', { token, method: 'POST', body: { media_id: id } });
  if (!allowed.ok) fail(503, 'Could not check media availability.');
  if ((await allowed.json()) !== true) fail(404, 'Media is not available.');
  const result = await fetchRow(config, id, token);
  if (!result.ok) fail(503, 'Could not load the media record.');
  const [row] = await result.json();
  if (!row || row.asset_state !== 'ready' || row.public_id !== assetId(id) ||
      !Object.hasOwn(FORMATS, row.resource_type) || !Number.isSafeInteger(row.version) || row.version < 1) {
    fail(404, 'Media is not available.');
  }

  const range = normalizedRange(request.headers.get('Range'));
  const upstream = await fetch(cloudDeliveryUrl(config, row, variant === 'thumbnail'), {
    method: request.method, headers: range ? { Range: range } : undefined,
    redirect: 'error', signal: AbortSignal.timeout(55_000),
  });
  if (upstream.status === 416) return new Response(null, { status: 416, headers: noStore });
  if (upstream.status === 404) fail(404, 'The media file is missing.');
  if (!upstream.ok) fail(502, 'Media playback failed. Try again.');
  const expectedType = row.resource_type === 'video' && variant === 'original' ? 'video/mp4' : 'image/jpeg';
  const upstreamType = upstream.headers.get('Content-Type')?.split(';')[0];
  if (upstreamType !== expectedType) { await upstream.body?.cancel(); fail(502, 'Unexpected media format.'); }
  const length = upstream.headers.get('Content-Length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_STREAM)) {
    await upstream.body?.cancel();
    fail(502, 'This file rendition is oversized for playback. Try a smaller reel.');
  }
  const headers = { ...noStore, 'Content-Type': expectedType };
  if (length !== null) headers['Content-Length'] = length;
  for (const header of ['Content-Range', 'Accept-Ranges']) {
    const value = upstream.headers.get(header);
    if (value) headers[header] = value;
  }
  let sent = 0;
  const data = request.method === 'HEAD' || !upstream.body ? null : upstream.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      sent += chunk.byteLength;
      if (sent > MAX_STREAM) controller.error(new Error('Media exceeds streaming limit'));
      else controller.enqueue(chunk);
    },
  }));
  return new Response(data, { status: upstream.status, headers });
}

export function endpoint(action) {
  return async request => {
    try {
      const methods = action === 'delivery' ? ['GET', 'HEAD'] : ['POST'];
      if (!methods.includes(request.method)) return json({ error: 'Method not allowed.' }, 405, { Allow: methods.join(', ') });
      const origin = request.headers.get('Origin');
      const fetchSite = request.headers.get('Sec-Fetch-Site');
      if ((origin && origin !== new URL(request.url).origin) || fetchSite === 'cross-site' || fetchSite === 'same-site') {
        fail(403, 'Cross-origin media requests are not allowed.');
      }
      if (action === 'delivery') return await delivery(request, settings());
      const body = await getJson(request);
      if (action === 'preview' && body.clear === true) {
        return json({ cleared: true }, 200, { 'Set-Cookie': previewCookie('', 0) });
      }
      const config = settings();
      const auth = await manager(config, bearer(request), action === 'delete');
      const handler = { sign, finalize, delete: deleteMedia, preview }[action];
      return await handler({ config, auth, body });
    } catch (error) {
      if (error instanceof KnownError) return json({ error: error.message }, error.status);
      return json({ error: 'The media service could not complete this request. Try again.' }, 502);
    }
  };
}
