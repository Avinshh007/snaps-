import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import sign from '../functions/media-sign.mjs';
import finalize from '../functions/media-finalize.mjs';
import serve from '../functions/media-delivery.mjs';
import remove from '../functions/media-delete.mjs';
import preview from '../functions/media-preview.mjs';
import { cloudDeliveryUrl } from '../functions/_shared/media.mjs';

const id = '12345678-1234-5678-9876-123456789abc';
const user = '31234567-1234-5678-9876-123456789abc';
const token = 'jwt.payload.sign';
const origin = 'https://deploy-preview.example.org';
const delivery = '/.netlify/functions/media-delivery?id=' + id;
const public_id = 'snaps_cms/' + id;
const secret = 'fake-only-for-tests';
const key = 'sb_publishable_test';
const validUpload = {
  title: 'Sample wedding', category: 'Weddings', resource_type: 'video', display_order: 10,
  event_date: '2026-01-01', file_type: 'video/mp4', file_size: 111,
};
const config = {
  VITE_SUPABASE_URL: 'https://testing.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: key,
  VITE_CLOUDINARY_CLOUD_NAME: 'test-cloud', CLOUDINARY_API_KEY: '123456789', CLOUDINARY_API_SECRET: secret,
};
for (const [k, v] of Object.entries(config)) process.env[k] = v;

function post(path, body, auth = true, extra = {}) {
  return new Request(origin + '/.netlify/functions/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + token } : {}), ...extra },
    body: JSON.stringify(body),
  });
}

let calls = [], role, active, show, row, file, destroyResult, rowUpdateResult;
const originalFetch = globalThis.fetch;
test.beforeEach(() => {
  calls = []; role = 'content_editor'; active = true; show = true;
  row = { id, public_id, resource_type: 'video', asset_state: 'ready', status: 'published',
    version: 100, created_by: user, created_at: '2026-01-01T10:00:00Z' };
  file = { public_id, type: 'authenticated', resource_type: 'video', format: 'mp4', bytes: 1234,
    version: 100, duration: 32 };
  destroyResult = 'ok'; rowUpdateResult = 200;
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(input);
    const { method, headers, body } = init;
    calls.push({ url, method, headers, body });
    if (url.hostname === 'res.cloudinary.com') {
      assert.match(url.pathname, /\/authenticated\/s--[a-zA-Z0-9_-]{32}--\//);
      return new Response(method === 'HEAD' ? null : new Uint8Array([1,2]), {
        status: headers?.Range ? 206 : 200,
        headers: { 'Content-Type': url.pathname.endsWith('.jpg') ? 'image/jpeg' : 'video/mp4',
          'Content-Length': 2, 'Accept-Ranges': 'bytes',
          ...(headers?.Range ? { 'Content-Range': 'bytes 0-1/2' } : {}), 'Cache-Control': 'max-age=300',
          'X-Internal': 'must-not-leak',
        },
      });
    }
    if (url.hostname === 'api.cloudinary.com') {
      if (url.pathname.endsWith('/destroy')) {
        assert.equal(body.get('type'), 'authenticated');
        assert.equal(body.get('public_id'), public_id);
        return Response.json({ result: destroyResult });
      }
      assert.equal(headers.Authorization, 'Basic ' + Buffer.from(config.CLOUDINARY_API_KEY + ':' + secret).toString('base64'));
      return file ? Response.json(file) : new Response(null, { status: 404 });
    }
    assert.equal(headers.apikey, key);
    if (url.pathname === '/auth/v1/user') return token && headers.Authorization === 'Bearer ' + token
      ? Response.json({ id: user }) : new Response(null, { status: 401 });
    if (url.pathname.endsWith('/profiles')) return Response.json([{ role, active }]);
    if (url.pathname.endsWith('/rpc/can_view_media')) return Response.json(show);
    if (url.pathname.endsWith('/rpc/begin_media_delete')) return row.status === 'archived'
      ? Response.json({ ...row, asset_state: 'deleting' }) : new Response(null, { status: 409 });
    if (url.pathname.endsWith('/rpc/finish_media_delete')) return new Response(null, { status: 204 });
    if (url.pathname.endsWith('/media_library')) {
      if (method === 'POST') return new Response(null, { status: 201 });
      if (method === 'PATCH') return Response.json([{ ...row, ...JSON.parse(body) }], { status: rowUpdateResult });
      if (url.searchParams.get('asset_state') === 'eq.pending' && url.searchParams.has('created_by')) return Response.json([]);
      return Response.json(row ? [row] : []);
    }
    throw new Error('Unexpected call to ' + url);
  };
});
test.afterEach(() => { globalThis.fetch = originalFetch; });

test('staff only; validate MIME and limit before issuing any signature', async () => {
  assert.equal((await sign(post('media-sign', validUpload, false))).status, 401);
  assert.equal(calls.length, 0);
  active = false;
  assert.equal((await sign(post('media-sign', validUpload))).status, 403);
  active = true;
  assert.equal((await sign(post('media-sign', { ...validUpload, file_type: 'image/svg+xml' }))).status, 400);
  assert.equal((await sign(post('media-sign', { ...validUpload, file_size: 80_000_001 }))).status, 413);
  assert.equal((await sign(post('media-sign', { ...validUpload, event_date: '2026-02-31' }))).status, 400);
  assert.ok(calls.every(c => c.url.hostname === 'testing.supabase.co' && c.method !== 'POST'));
});

test('signs only authenticated, once-created files and reserves an unpublished draft', async () => {
  const res = await sign(post('media-sign', validUpload));
  assert.equal(res.status, 201);
  const { fields: { signature, api_key, ...params }, id: reserved, uploadUrl } = await res.json();
  assert.match(uploadUrl, /^https:\/\/api\.cloudinary\.com\/v1_1\/test-cloud\/video\/upload$/);
  assert.equal(api_key, config.CLOUDINARY_API_KEY);
  assert.equal(params.public_id, 'snaps_cms/' + reserved);
  assert.equal(params.type, 'authenticated');
  assert.equal(params.overwrite, 'false');
  const signingText = Object.keys(params).sort().map(k => k + '=' + params[k]).join('&') + secret;
  assert.equal(signature, createHash('sha256').update(signingText).digest('hex'));
  const reserve = calls.at(-1);
  assert.equal(reserve.method, 'POST');
  assert.equal(JSON.parse(reserve.body).status, 'draft');
  assert.equal(JSON.parse(reserve.body).asset_state, 'pending');
});

test('finish verifies Cloudinary independently and never publishes or trusts client metadata', async () => {
  row.asset_state = 'pending'; row.status = 'draft';
  const res = await finalize(post('media-finalize', { id, bytes: 999 }));
  assert.equal(res.status, 200);
  const { media } = await res.json();
  assert.equal(media.asset_state, 'ready');
  assert.equal(media.status, 'draft');
  assert.equal(media.bytes, file.bytes);
  assert.equal(media.format, file.format);
  const cloud = calls.find(c => c.url.hostname === 'api.cloudinary.com');
  assert.equal(cloud.url.pathname, '/v1_1/test-cloud/resources/video/authenticated/' + encodeURIComponent(public_id));
  assert.equal(cloud.url.searchParams.get('media_metadata'), 'true');
});

test('finish rejects missing, oversized and unverified files and notifies DB write failure', async () => {
  row.asset_state = 'pending'; row.status = 'draft';
  const original = file;
  file = null;
  assert.equal((await finalize(post('media-finalize', { id }))).status, 409);
  file = { ...original, duration: 100 };
  assert.equal((await finalize(post('media-finalize', { id }))).status, 422);
  file = { ...original, type: 'upload' };
  assert.equal((await finalize(post('media-finalize', { id }))).status, 422);
  file = { ...original, bytes: 80_000_001 };
  assert.equal((await finalize(post('media-finalize', { id }))).status, 422);
  assert.ok(!calls.some(c => c.method === 'PATCH'));
  file = original; rowUpdateResult = 500;
  assert.equal((await finalize(post('media-finalize', { id }))).status, 502);
});

test('delivery never returns a Cloudinary URL; anonymous visibility is checked on every request', async () => {
  const res = await serve(new Request(origin + delivery, { headers: { Range: 'bytes=0-' } }));
  assert.equal(res.status, 206);
  assert.deepEqual(await res.arrayBuffer().then(b => Array.from(new Uint8Array(b))), [1,2]);
  assert.equal(res.headers.get('Content-Type'), 'video/mp4');
  assert.equal(res.headers.get('Content-Range'), 'bytes 0-1/2');
  assert.equal(res.headers.get('Cross-Origin-Resource-Policy'), 'same-origin');
  assert.equal(res.headers.get('Cache-Control'), 'no-store, private');
  assert.equal(res.headers.get('Location'), null);
  assert.equal(res.headers.get('X-Internal'), null);
  const mediaFetch = calls.at(-1);
  assert.equal(mediaFetch.headers.Range, 'bytes=0-17999999');
  assert.ok(calls.some(c => c.url.pathname.endsWith('rpc/can_view_media') && !c.headers.Authorization));
  show = false;
  assert.equal((await serve(new Request(origin + delivery))).status, 404);
  assert.equal(calls.filter(c => c.url.hostname === 'res.cloudinary.com').length, 1);
});

test('uses the documented URL signature including extension but excluding version', () => {
  const opts = { cloud: 'test-cloud', secret };
  const out = cloudDeliveryUrl(opts, { public_id, resource_type: 'video', version: 200 }, true);
  const parts = new URL(out).pathname.split('/');
  const sig = createHash('sha256').update(parts[5] + '/' + public_id + '.jpg' + secret).digest('base64url').slice(0,32);
  assert.equal(parts[4], 's--' + sig + '--');
  assert.equal(parts[6], 'v200');
});

test('same-origin only, private preview cookies not interchangeable with public links', async () => {
  assert.equal((await serve(new Request(origin + delivery, { headers: { 'Sec-Fetch-Site': 'cross-site' } }))).status, 403);
  assert.equal((await serve(new Request(origin + delivery, { headers: { 'Origin': 'https://other.example.org' } }))).status, 403);
  assert.equal((await sign(post('media-sign', validUpload, true, { 'Sec-Fetch-Site': 'same-site' }))).status, 403);
  const res = await preview(post('media-preview', { id }));
  assert.equal(res.status, 200);
  const cookie = res.headers.get('Set-Cookie');
  assert.match(cookie, /HttpOnly; Secure; SameSite=Strict/);
  assert.match(cookie, /Max-Age=300/);
  assert.ok(!cookie.includes(token));
  const { thumbnailUrl, url } = await res.json();
  assert.equal(url, delivery + '&preview=1');
  const headers = { Cookie: cookie.split(';')[0], 'Sec-Fetch-Site': 'same-origin' };
  const thumb = await serve(new Request(origin + thumbnailUrl, { headers }));
  assert.equal(thumb.status, 200);
  assert.equal(thumb.headers.get('Content-Type'), 'image/jpeg');
  assert.ok(calls.some(c => c.url.pathname.endsWith('rpc/can_view_media') && c.headers.Authorization === 'Bearer ' + token));
  assert.equal((await serve(new Request(origin + url))).status, 401);
  const clear = await preview(post('media-preview', { clear: true }, false));
  assert.match(clear.headers.get('Set-Cookie'), /=; Max-Age=0; Path=\/\.netlify\/functions\/media-delivery;/);
  show = false;
  assert.equal((await serve(new Request(origin + delivery, { headers }))).status, 404);
  active = false;
  assert.equal((await serve(new Request(origin + url, { headers }))).status, 403);
});

test('owner-only deletion locks archived media first, handles failure, then retries cleanly', async () => {
  assert.equal((await remove(post('media-delete', { id }))).status, 403);
  role = 'owner';
  assert.equal((await remove(post('media-delete', { id }))).status, 409);
  assert.ok(calls.every(c => c.url.hostname !== 'api.cloudinary.com'));
  row.status = 'archived'; destroyResult = 'failed';
  assert.equal((await remove(post('media-delete', { id }))).status, 502);
  assert.ok(!calls.some(c => c.url.pathname.endsWith('finish_media_delete')));
  destroyResult = 'not found'; // a retry after successful bytes deletion can finish its DB record
  assert.equal((await remove(post('media-delete', { id }))).status, 200);
  assert.equal(calls.at(-1).url.pathname, '/rest/v1/rpc/finish_media_delete');
});
