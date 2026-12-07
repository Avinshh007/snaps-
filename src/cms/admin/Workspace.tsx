import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { supabase } from '../client';
import { EVENT_CATEGORIES } from '../../data/mockData';
import { categories, nav, statuses, tables, settings, orderField, statusField, type Field, type Row, type Role, type Section } from './fields';
import { mediaRequest, uploadAsset, validateFile } from './media';
export { nav, type Section, type Role } from './fields';

type ContentTable = keyof typeof tables;
const pageSize = 24;
const string = (value: unknown) => value == null ? '' : String(value);
const describe = (error: unknown) => error instanceof Error ? error.message : (error && typeof error === 'object' && 'message' in error) ? String(error.message) : 'The change could not be completed.';
const fail = (error: unknown) => { if (error) throw error; };
const db = () => { if (!supabase) throw new Error('Supabase is not configured.'); return supabase; };
const dateMonth = () => new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date());
const defaults = (table: string, order: number): Row => ({
  id: '', status: 'draft', display_order: order, available: true, booking_available: true, rating: 5,
  ...(table === 'monthly_albums' ? { month: dateMonth() + '-01' } : {}),
  ...(table === 'media_library' ? { category: 'Other events' } : {}),
});
type PickerItem = Row & { title: string; status: string; resource_type: string };
type Pickers = { media: PickerItem[]; albums: Row[] };
type Destination = { homepage: boolean; portfolio: boolean; album_ids: string[] };
const emptyDestinations = (): Destination => ({ homepage: false, portfolio: false, album_ids: [] });

function formatInput(value: unknown, field: Field) {
  if (field.type === 'list') return Array.isArray(value) ? value.join('\n') : string(value);
  if (field.type === 'month') return string(value).slice(0, 7);
  if (field.type === 'datetime' && value) {
    const date = new Date(string(value));
    return Number.isFinite(date.valueOf()) ? new Date(date.valueOf() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '';
  }
  return string(value);
}

function Inputs({ fields, row, set, picker, disabled = false }: { fields: Field[]; row: Row; set: (k: string, v: unknown) => void; picker: Pickers; disabled?: boolean }) {
  const id = useId();
  return <>{fields.map(field => {
    const value = formatInput(row[field.key], field);
    const change = (next: string) => {
      if (field.type === 'number') set(field.key, next === '' ? null : Number(next));
      else if (field.type === 'month') set(field.key, next ? next + '-01' : null);
      else if (field.type === 'date') set(field.key, next || null);
      else if (field.type === 'datetime') set(field.key, next ? new Date(next).toISOString() : null);
      else if (field.type === 'list') set(field.key, next);
      else set(field.key, next);
    };
    const inputId = id + '-' + field.key;
    const accessible = { id: inputId, 'aria-describedby': field.help ? inputId + '-help' : undefined };
    return <label key={field.key} htmlFor={inputId}>
      {field.type !== 'boolean' && <span>{field.label}</span>}
      {field.type === 'boolean' ? <><input {...accessible} aria-label={field.label} type="checkbox" checked={Boolean(row[field.key])} onChange={e => set(field.key, e.target.checked)} disabled={disabled}/>{field.label}</> :
        field.type === 'long' || field.type === 'list' ? <textarea {...accessible} aria-label={field.label} value={value} onChange={e => change(e.target.value)} required={field.required} maxLength={field.type === 'list' ? 3000 : 5000} disabled={disabled}/> :
        field.type === 'choices' ? <select {...accessible} aria-label={field.label} value={value} onChange={e => change(e.target.value)} required={field.required} disabled={disabled}>
          <option value="">Choose one</option>{[...new Set([...(field.values ?? []), ...(value ? [value] : [])])].map(option => <option key={option} value={option}>{field.key === 'status' ? option[0].toUpperCase() + option.slice(1) : option}</option>)}
        </select> :
        field.type === 'media' || field.type === 'image' ? <select {...accessible} aria-label={field.label} value={value} onChange={e => set(field.key, e.target.value || null)} required={field.required} disabled={disabled}>
          <option value="">{field.required ? 'Choose a reel' : 'No image'}</option>
          {value && !picker.media.some(item => item.id === value) && <option value={value}>Currently selected asset</option>}
          {picker.media.filter(item => item.resource_type === (field.type === 'media' ? 'video' : 'image')).map(item => <option key={item.id} value={item.id}>{item.title} ({item.status})</option>)}
        </select> :
        <input {...accessible} aria-label={field.label} type={field.type === 'datetime' ? 'datetime-local' : field.type ?? 'text'} value={value} onChange={e => change(e.target.value)} required={field.required} min={field.min} max={field.max} step={field.key === 'price' ? '.01' : undefined} maxLength={field.type ? undefined : 500} disabled={disabled}/>}
      {field.help && <small id={inputId + '-help'}>{field.help}</small>}
    </label>;
  })}</>;
}

function useLocalPreview(file?: File) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) { setUrl(''); return; }
    const localUrl = URL.createObjectURL(file);
    setUrl(localUrl);
    return () => URL.revokeObjectURL(localUrl);
  }, [file]);
  return url;
}

function Overview({ role, selectSection }: { role: Role; selectSection: (s: Section) => void }) {
  return <>
    <h1>Welcome to Snap Stories</h1><p className="cms-muted">Manage the website from your phone or laptop. Published changes are read by the website without a GitHub push.</p>
    <div className="cms-grid">
      {nav.filter(s => s.id !== 'overview' && (!s.owner || role === 'owner')).map(s => <button type="button" key={s.id} className="cms-panel cms-overview-link" onClick={() => selectSection(s.id)}><h2>{s.label}</h2><p>{s.description}</p></button>)}
    </div>
  </>;
}

function UserEditor({ userId }: { userId: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [entry, setEntry] = useState<Row>();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(true);
  const [page, setPage] = useState(0);
  const [count, setCount] = useState(0);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    setBusy(true);
    void db().from('profiles').select('id,display_name,role,active', { count: 'exact' }).order('display_name').order('id').range(page * pageSize, (page + 1) * pageSize - 1).then(({ data, error, count }) => {
      if (!active) return;
      setBusy(false);
      if (error) setError(describe(error)); else { setRows(data ?? []); setCount(count ?? 0); }
    });
    return () => { active = false; };
  }, [refresh, page]);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!entry || busy) return;
    setError(''); setSuccess(''); setBusy(true);
    try {
      const previous = rows.find(row => row.id === entry.id);
      if (entry.id === userId && (entry.role !== 'owner' || !entry.active)) throw new Error('You cannot remove your own access.');
      const payload = { display_name: string(entry.display_name).trim(), role: entry.role, active: entry.active };
      const { error } = previous ? await db().from('profiles').update(payload).eq('id', entry.id).select('id').single() : await db().from('profiles').insert({ id: entry.id, ...payload }).select('id').single();
      fail(error);
      setEntry(undefined); setSuccess('Access updated.'); setRefresh(v => v + 1);
    } catch (error) { setError(describe(error)); }
    finally { setBusy(false); }
  }
  return <section className="cms-panel">
    <p>First create the account in Supabase under <strong>Authentication → Users</strong>. Copy its User UID here to grant access. Never send passwords or reset links through this dashboard.</p>
    {error && <p className="cms-error" role="alert">{error}</p>}
    {success && <p className="cms-success" role="status">{success}</p>}
    <button className="cms-button primary" type="button" onClick={() => setEntry({ id: '', display_name: '', role: 'content_editor', active: true })}>Grant access</button>
    {entry && <form className="cms-form" onSubmit={save}>
      <label>Supabase User UID<input value={entry.id} pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}" required readOnly={rows.some(row => row.id === entry.id)} onChange={e => setEntry({ ...entry, id: e.target.value.trim() })}/></label>
      <Inputs row={entry} set={(key, value) => setEntry({ ...entry, [key]: value })} picker={{ media: [], albums: [] }} disabled={busy} fields={[
        { key: 'display_name', label: 'Display name', required: true }, { key: 'role', label: 'Role', type: 'choices', values: ['content_editor', 'owner'], required: true }, { key: 'active', label: 'Dashboard access enabled', type: 'boolean' },
      ]}/>
      <div className="cms-actions"><button className="cms-button primary" disabled={busy}>Save access</button><button type="button" className="cms-button" onClick={() => setEntry(undefined)} disabled={busy}>Cancel</button></div>
    </form>}
    <ul className="cms-list">{rows.map(row => <li className="cms-entry" key={row.id}><div><strong>{string(row.display_name) || 'Management account'}</strong><small>{row.role === 'owner' ? 'Owner' : 'Content editor'} · {row.active ? 'Access enabled' : 'Access revoked'}{row.id === userId ? ' · You' : ''}</small></div><button type="button" className="cms-button" onClick={() => setEntry(row)}>Edit access</button></li>)}</ul>
    <Pager {...{ page, count, setPage, busy }}/>
  </section>;
}

function SiteSettings() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    void db().from('site_settings').select('key,value,status').in('key', settings.map(([key]) => key)).then(({ data, error }) => {
      if (!active) return;
      setBusy(false);
      if (error) setError(describe(error));
      else {
        setValues(Object.fromEntries((data ?? []).map(row => [row.key, typeof row.value === 'string' ? row.value : row.key === 'social_links' && row.value && typeof row.value === 'object' ? Object.entries(row.value).map(([label, url]) => label + ' | ' + url).join('\n') : ''])));
        setStatuses(Object.fromEntries((data ?? []).map(row => [row.key, string(row.status)])));
        setLoaded(true);
      }
    });
    return () => { active = false; };
  }, []);
  async function save(e: FormEvent) {
    e.preventDefault(); if (!loaded || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      for (const key of ['contact_number', 'whatsapp_number']) {
        if (values[key] && !/^\+?[1-9][0-9]{7,14}$/.test(values[key].replace(/[ .()-]/g, ''))) throw new Error('Enter a phone number with country code and 8–15 digits.');
      }
      for (const [key, , type] of settings) {
        if (type === 'url' && values[key] && !/^https:\/\//i.test(values[key])) throw new Error('Social media links must start with https://.');
      }
      const rows = settings.filter(([key]) => key in values || key in statuses).map(([key, label], display_order) => {
        const input = (values[key] ?? '').trim();
        const value = ['contact_number', 'whatsapp_number'].includes(key) ? input.replace(/[ .()-]/g, '')
          : key === 'social_links' ? Object.fromEntries(input.split('\n').map(line => line.trim()).filter(Boolean).map(line => {
            const bar = line.indexOf('|');
            const label = line.slice(0, bar).trim();
            const url = bar >= 0 ? line.slice(bar + 1).trim() : '';
            if (!label || label.length > 80 || !safeLegacyMedia(url) || !url.startsWith('https://')) throw new Error('Write each social link as Label | https://…');
            return [label, url];
          })) : input;
        if (['contact_number', 'whatsapp_number', 'contact_email', 'instagram_url'].includes(key) && !value) throw new Error(label + ' cannot be blank. Change its publishing status to Draft to hide it.');
        return { key, value, status: statuses[key] || 'published', display_order };
      });
      if (!rows.length) return;
      const { error } = await db().from('site_settings').upsert(rows, { onConflict: 'key' }).select('id');
      fail(error); setNotice('Website settings saved.');
    } catch (error) { setError(describe(error)); }
    finally { setBusy(false); }
  }
  return <section className="cms-panel">
    {busy && !loaded && <p role="status">Loading settings…</p>}
    {error && <p className="cms-error" role="alert">{error}</p>}
    {notice && <p className="cms-success" role="status">{notice}</p>}
    {loaded && <form className="cms-form" onSubmit={save}>{settings.map(([key, label, type]) =>
      <fieldset key={key}><legend>{label}</legend>
        <label>{label}{type === 'long' || type === 'links' ? <textarea value={values[key] ?? ''} onChange={e => setValues({ ...values, [key]: e.target.value })}/> : <input type={key === 'contact_email' ? 'email' : type} value={values[key] ?? ''} onChange={e => setValues({ ...values, [key]: e.target.value })}/>}</label>
        <label>Publishing status<select value={statuses[key] ?? 'published'} onChange={e => setStatuses({ ...statuses, [key]: e.target.value })}>{['published', 'draft', 'archived'].map(s => <option key={s}>{s}</option>)}</select></label>
      </fieldset>)}
      <button className="cms-button primary" disabled={busy}>Save website settings</button>
    </form>}
  </section>;
}

function Pager({ page, count, setPage, busy }: { page: number; count: number; busy: boolean; setPage: (page: number) => void }) {
  if (count <= pageSize && page === 0) return null;
  return <div className="cms-actions">
    <button type="button" className="cms-button" disabled={busy || page <= 0} onClick={() => setPage(page - 1)}>Previous page</button>
    <span>Page {page + 1} of {Math.max(1, Math.ceil(count / pageSize))}</span>
    <button type="button" className="cms-button" disabled={busy || (page + 1) * pageSize >= count} onClick={() => setPage(page + 1)}>Next page</button>
  </div>;
}

function Activity() {
  const [page, setPage] = useState(0);
  const [count, setCount] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setBusy(true);
    void db().from('activity_logs').select('id,actor_id,table_name,record_id,action,created_at', { count: 'exact' }).order('created_at', { ascending: false }).range(page * pageSize, (page + 1) * pageSize - 1).then(({ data, error, count }) => {
      if (!live) return;
      setBusy(false);
      if (error) setError(describe(error)); else { setRows(data ?? []); setCount(count ?? 0); }
    });
    return () => { live = false; };
  }, [page]);
  return <section className="cms-panel">
    {error && <p className="cms-error" role="alert">{error}</p>}
    {busy ? <p role="status">Loading activity…</p> : rows.length === 0 && !error ? <p>No changes recorded yet.</p> : null}
    <ul className="cms-list">{rows.map(row => <li className="cms-entry" key={row.id}><div>
      <strong>{string(row.action).replaceAll('_', ' ')} · {string(row.table_name).replaceAll('_', ' ')}</strong>
      <small>{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(string(row.created_at)))} IST</small>
      <small>Account: {string(row.actor_id) || 'System'} · Item: {string(row.record_id)}</small>
    </div></li>)}</ul>
    <Pager {...{ page, count, setPage, busy }}/>
  </section>;
}

const legacyThumbnailFiles = import.meta.glob('../../assets/reels/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
function safeLegacyMedia(url: unknown) {
  const text = string(url);
  if (/^\/(?!\/)/.test(text)) return text;
  try { const parsed = new URL(text); return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : ''; } catch { return ''; }
}

function Content({ section, role, accessToken }: { section: Section; role: Role; accessToken: string }) {
  const [album, setAlbum] = useState<Row>();
  const table = section === 'portfolio' ? 'media_library' : section === 'monthly_albums' && album ? 'album_reels' : section as ContentTable;
  const spec = tables[table]!;
  const [rows, setRows] = useState<Row[]>([]);
  const [picker, setPicker] = useState<Pickers>({ media: [], albums: [] });
  const [editing, setEditing] = useState<Row>();
  const [destinations, setDestinations] = useState<Destination>(emptyDestinations);
  const [showMonthly, setShowMonthly] = useState(false);
  const [seedFileType, setSeedFileType] = useState<'video' | 'image'>();
  const [file, setFile] = useState<File>();
  const [thumbnail, setThumbnail] = useState<File>();
  const [reviewPhoto, setReviewPhoto] = useState<File>();
  const [progress, setProgress] = useState<number>();
  const [chosenPreview, setChosenPreview] = useState<{ id: string; url: string; thumbnailUrl?: string; resourceType: string; legacy?: boolean }>();
  const localPreview = useLocalPreview(file);
  const localThumbnail = useLocalPreview(thumbnail);
  const localReviewPhoto = useLocalPreview(reviewPhoto);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [count, setCount] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const editor = useRef<HTMLDivElement>(null);
  const needsPickers = ['media_library', 'portfolio', 'homepage_reels', 'monthly_albums', 'reviews'].includes(section);
  const wantsMedia = table === 'media_library';
  const albumId = album?.id;
  useEffect(() => {
    let live = true;
    setLoading(true);
    let query = db().from(table).select('*', { count: 'exact' }).order('display_order').order('id').range(page * pageSize, (page + 1) * pageSize - 1);
    if (albumId) query = query.eq('album_id', albumId);
    if (section === 'portfolio') query = query.eq('portfolio', true);
    if (statusFilter !== 'all') query = query.eq('status', statusFilter);
    if (search.trim() && spec.labelKey !== 'media_id') query = query.ilike(spec.labelKey, '%' + search.trim().replace(/[%_*]/g, '') + '%');
    void query.then(({ data, error, count }) => {
      if (!live) return;
      setLoading(false);
      if (error) setError(describe(error)); else { setRows(data ?? []); setCount(count ?? 0); }
    });
    return () => { live = false; };
  }, [table, albumId, section, statusFilter, search, page, refresh, spec.labelKey]);

  useEffect(() => {
    if (!needsPickers) return;
    let active = true;
    // Picker identities only, not media URLs or file data. Pagination avoids Supabase's per-request row cap.
    const all = async (name: string, cols: string, order: string) => {
      const rows: Row[] = [];
      for (let start = 0;; start += 500) {
        const result = await db().from(name).select(cols).order(order).order('id').range(start, start + 499);
        fail(result.error);
        const part = (result.data ?? []) as unknown as Row[];
        rows.push(...part);
        if (part.length < 500 || !active) break;
      }
      return rows;
    };
    void Promise.all([all('media_library', 'id,title,status,resource_type,asset_state', 'title'), all('monthly_albums', 'id,title,month,status', 'month')]).then(([media, albums]) => {
      if (!active) return;
      setPicker({ media: (media as PickerItem[]).filter(item => item.asset_state === 'ready' || item.asset_state === 'none'), albums });
    }).catch(error => { if (active) setError(describe(error)); });
    return () => { active = false; };
  }, [needsPickers, refresh]);

  function clear() {
    setEditing(undefined); setSeedFileType(undefined); setFile(undefined); setThumbnail(undefined); setReviewPhoto(undefined);
    setProgress(undefined); setChosenPreview(undefined); setDestinations(emptyDestinations()); setShowMonthly(false);
  }
  function showEditor(entry: Row) {
    setEditing(entry);
    setTimeout(() => editor.current?.scrollIntoView({ block: 'nearest', behavior: 'auto' }), 30);
  }
  async function edit(row: Row) {
    if (busy || loading) return;
    clear(); setError(''); setNotice('');
    if (wantsMedia && row.resource_type === 'video') {
      setBusy(true);
      try {
        const [home, months] = await Promise.all([
          db().from('homepage_reels').select('id').eq('media_id', row.id).eq('status', 'published').maybeSingle(),
          db().from('album_reels').select('album_id').eq('media_id', row.id).eq('status', 'published'),
        ]);
        fail(home.error); fail(months.error);
        const value = { homepage: Boolean(home.data), portfolio: Boolean(row.portfolio), album_ids: (months.data ?? []).map(row => row.album_id as string) };
        setDestinations(value); setShowMonthly(value.album_ids.length > 0);
        showEditor(row);
      } catch (error) { setError(describe(error)); }
      finally { setBusy(false); }
    } else showEditor(row);
  }

  function add(kind?: 'video' | 'image') {
    clear(); setSeedFileType(kind); setError(''); setNotice('');
    showEditor(defaults(table, Math.min(1000000, Math.max(-1, ...rows.map(row => Number(row.display_order ?? 0))) + 1)));
  }

  async function update(id: string, payload: Record<string, unknown>) {
    const response = await db().from(table).update(payload).eq('id', id).select('id').single();
    fail(response.error);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing || busy) return;
    setBusy(true); setError(''); setNotice('');
    let draftId = editing.id;
    const fields = [
      ...spec.fields.map(x => x.key === 'category' && table === 'packages' ? { ...x, values: EVENT_CATEGORIES } : x),
      orderField, statusField,
    ];
    try {
      if (showMonthly && (wantsMedia && (seedFileType === 'video' || editing.resource_type === 'video')) && !destinations.album_ids.length) throw new Error('Choose at least one monthly album or deselect Monthly Gallery.');
      const payload = Object.fromEntries(fields.map(field => {
        const value = editing[field.key];
        if (field.type === 'list') return [field.key, formatInput(value, field).split('\n').map(v => v.trim()).filter(Boolean)];
        if (field.type === 'boolean') return [field.key, Boolean(value)];
        if (field.type === 'image') return [field.key, value || null];
        if (['tel', 'url', 'long'].includes(field.type ?? '') || typeof value === 'string') return [field.key, string(value).trim()];
        if (field.type === 'number' || field.type === 'datetime' || field.type === 'date') return [field.key, value ?? null];
        return [field.key, ''];
      }));
      if (fields.some(field => field.required && (payload[field.key] === '' || payload[field.key] === null))) throw new Error('Fill in the required fields.');
      if (table === 'reviews' && (payload.photo_id || reviewPhoto) && !payload.photo_consent) throw new Error('Confirm the customer gave permission before attaching their photo.');
      if (table === 'reviews' && !reviewPhoto && payload.photo_id && payload.status === 'published' && picker.media.find(m => m.id === payload.photo_id)?.status !== 'published') throw new Error('Set the customer photo to Published in the Media Library first, after confirming permission.');
      if (table === 'packages' && typeof payload.image === 'string' && payload.image && !safeLegacyMedia(payload.image)) throw new Error('The card image must use HTTPS.');
      if (table === 'offers' && payload.starts_at && payload.ends_at && string(payload.starts_at) > string(payload.ends_at)) throw new Error('The end date must come after the start date.');
      if (table === 'reviews' && reviewPhoto) {
        const photoId = await uploadAsset(reviewPhoto, 'image', {
          title: (string(payload.customer_name) + ' review photo').slice(0, 200),
          category: 'Other events', description: '', display_order: 0,
        }, accessToken, setProgress);
        const photo = await db().from('media_library').update({ status: 'published' }).eq('id', photoId).select('id').single();
        fail(photo.error);
        payload.photo_id = photoId;
        setEditing(old => old ? { ...old, photo_id: photoId } : old);
        setReviewPhoto(undefined); setRefresh(n => n + 1);
      }
      if (wantsMedia && (seedFileType || draftId)) {
        if (!draftId) {
          if (!file || !seedFileType) throw new Error('Choose a file to upload.');
          if (thumbnail) validateFile(thumbnail, 'image');
          const metadata = { title: string(payload.title), category: string(payload.category), event_date: string(payload.event_date) || null, description: string(payload.description), display_order: Number(payload.display_order) };
          draftId = await uploadAsset(file, seedFileType, metadata, accessToken, setProgress);
          setEditing({ ...editing, id: draftId, resource_type: seedFileType, asset_state: 'ready' }); setSeedFileType(undefined); setFile(undefined);
          if (thumbnail) {
            const thumbId = await uploadAsset(thumbnail, 'image', { ...metadata, title: metadata.title + ' thumbnail' }, accessToken, setProgress);
            payload.thumbnail_id = thumbId; setThumbnail(undefined);
            const result = await db().from('media_library').update({ status: 'published' }).eq('id', thumbId).select('id').single();
            fail(result.error);
            await update(draftId, { thumbnail_id: thumbId });
            setEditing(old => old ? { ...old, thumbnail_id: thumbId } : old);
          }
        }
        if (seedFileType === 'video' || editing.resource_type === 'video') {
          const result = await db().rpc('set_reel_destinations', { media_id: draftId, ...destinations, album_ids: showMonthly ? destinations.album_ids : [] });
          fail(result.error);
        }
        await update(draftId, payload);
      } else if (draftId) await update(draftId, payload);
      else {
        if (albumId) payload.album_id = albumId;
        const result = await db().from(table).insert(payload).select('id').single();
        fail(result.error);
      }
      clear(); setRefresh(v => v + 1); setNotice('Saved to Snap Stories.');
    } catch (error) {
      setError(describe(error) + (draftId && !editing.id ? ' The uploaded file is in the Media Library; retry its settings instead of uploading it again.' : ' Check the item and try again.'));
    } finally { setBusy(false); }
  }

  async function changeStatus(row: Row, next: string) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await update(row.id, { status: next });
      clear(); setRefresh(v => v + 1); setNotice(next === 'archived' ? 'Archived. You can recover it to Draft anytime.' : 'Moved to Draft.');
    } catch (error) { setError(describe(error)); }
    finally { setBusy(false); }
  }

  async function finishUpload(row: Row) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await mediaRequest<{ media: { id: string; asset_state: string } }>('finalize', accessToken, { id: row.id });
      if (response.media?.id !== row.id || response.media.asset_state !== 'ready') throw new Error('Could not verify this upload.');
      setRefresh(v => v + 1); setNotice('File verified. Edit it to publish.');
    } catch (error) { setError(describe(error)); }
    finally { setBusy(false); }
  }

  async function removeFromPortfolio(row: Row) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await update(row.id, { portfolio: false });
      clear(); setRefresh(v => v + 1); setNotice('Removed from the portfolio. Other destinations are unchanged.');
    } catch (error) { setError(describe(error)); }
    finally { setBusy(false); }
  }

  async function remove(row: Row) {
    if (busy || !window.confirm(wantsMedia ? 'Permanently delete this file? It cannot be recovered and must not be used by any other section.' : 'Permanently remove this gallery placement? The original video remains in the Media Library.')) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (wantsMedia) await mediaRequest('delete', accessToken, { id: row.id });
      else { const result = await db().from(table).delete().eq('id', row.id).select('id').single(); fail(result.error); }
      clear(); setRefresh(v => v + 1); setNotice(wantsMedia ? 'Media permanently deleted.' : 'Gallery placement removed.');
    } catch (error) { setError(describe(error)); }
    finally { setBusy(false); }
  }

  async function move(index: number, offset: number) {
    const ordered = [...rows];
    const target = index + offset;
    if (target < 0 || target >= ordered.length || busy) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await db().rpc('reorder_content', { table_name: table, ids: ordered.map(row => row.id) });
      fail(result.error);
      setRefresh(x => x + 1); setNotice('Display order updated.');
    } catch (error) { setError(describe(error)); }
    finally { setBusy(false); }
  }

  async function preview(row: Row) {
    if (busy) return;
    setBusy(true); setError(''); setChosenPreview(undefined);
    try {
      const id = wantsMedia ? row.id : string(row.media_id);
      const { data, error } = await db().from('media_library').select('id,resource_type,asset_state,legacy_url,legacy_thumbnail').eq('id', id).single();
      fail(error);
      if (data.asset_state === 'ready') {
        const result = await mediaRequest<{ url: string; thumbnailUrl?: string }>('preview', accessToken, { id });
        const sameOrigin = (url?: string) => Boolean(url && new URL(url, location.origin).origin === location.origin);
        if (!sameOrigin(result.url) || (result.thumbnailUrl && !sameOrigin(result.thumbnailUrl))) throw new Error('The preview service returned an invalid link.');
        setChosenPreview({ id, ...result, resourceType: data.resource_type });
      } else {
        const fileUrl = legacyThumbnailFiles['../../assets/reels/' + string(data.legacy_thumbnail)];
        const url = safeLegacyMedia(data.legacy_url || fileUrl);
        if (!url) throw new Error('This file is not available to preview.');
        setChosenPreview({ id, url, thumbnailUrl: safeLegacyMedia(fileUrl), resourceType: data.resource_type, legacy: true });
      }
    } catch (error) { setError(describe(error)); }
    finally { setBusy(false); }
  }

  const choose = (event: FormEvent<HTMLInputElement>, type: 'video' | 'image', setter: (file?: File) => void) => {
    setError(''); const file = event.currentTarget.files?.[0];
    try { if (file) validateFile(file, type); setter(file); }
    catch (error) { event.currentTarget.value = ''; setter(undefined); setError(describe(error)); }
  };
  const isVideo = wantsMedia && (seedFileType === 'video' || editing?.resource_type === 'video');
  const sortedFields = spec.fields.filter(field => !(field.key === 'photo_id' && reviewPhoto)).filter(field => !(field.key === 'thumbnail_id' && !isVideo)).map(field => field.key === 'category' && table === 'packages' ? { ...field, values: EVENT_CATEGORIES } : field);
  const canReorder = !loading && !search.trim() && statusFilter === 'all' && section !== 'portfolio';
  return <>
    {error && <p className="cms-error" role="alert">{error}</p>}
    {notice && <p className="cms-success" role="status">{notice}</p>}
    {album && <div className="cms-actions">
      <button type="button" className="cms-button" disabled={busy} onClick={() => { clear(); setAlbum(undefined); setPage(0); setRows([]); }}>Back to albums</button><strong>{string(album.title)} · {string(album.month).slice(0, 7)}</strong>
    </div>}
    {chosenPreview && <section className="cms-panel" aria-label="Media preview">
      <h2>Media preview</h2>
      {chosenPreview.legacy && chosenPreview.resourceType === 'video' ? <>
        {chosenPreview.thumbnailUrl && <img src={chosenPreview.thumbnailUrl} className="cms-preview" alt="Reel thumbnail"/>}
        <a className="cms-button" href={chosenPreview.url} target="_blank" rel="noreferrer">Open original reel</a>
      </> : chosenPreview.resourceType === 'video' ? <video className="cms-preview" src={chosenPreview.url} poster={chosenPreview.thumbnailUrl} controls playsInline preload="none"/> : <img className="cms-preview" src={chosenPreview.url} alt="Uploaded media preview"/>}
      <button type="button" className="cms-button" onClick={() => { setChosenPreview(undefined); void mediaRequest('preview', accessToken, { clear: true }).catch(() => {}); }}>Close preview</button>
    </section>}
    <section className="cms-panel">
      <div className="cms-actions">
        {section === 'portfolio' ? <p className="cms-muted">To add a reel to the portfolio, open it in the Media Library and select Main Portfolio.</p> : wantsMedia ? <>
          <button type="button" className="cms-button primary" onClick={() => add('video')} disabled={busy || loading}>Upload new reel</button>
          <button type="button" className="cms-button" onClick={() => add('image')} disabled={busy || loading}>Upload image</button>
        </> : <button type="button" className="cms-button primary" onClick={() => add()} disabled={busy || loading}>Add {spec.singular}</button>}
      </div>
      {editing && <div ref={editor} className="cms-editor">
        <h2>{editing.id ? 'Edit ' + spec.singular : seedFileType === 'video' ? 'Upload new reel' : seedFileType === 'image' ? 'Upload image' : 'Add ' + spec.singular}</h2>
        <form className="cms-form" onSubmit={event => void save(event)}>
          {seedFileType && <label>{seedFileType === 'video' ? 'Video file (MP4 or MOV, up to 80 MB and 90 seconds)' : 'Image file (JPEG, PNG or WebP, up to 8 MB)'}<input type="file" accept={seedFileType === 'video' ? '.mp4,.mov,video/mp4,video/quicktime' : '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'} required disabled={busy} onChange={event => choose(event, seedFileType, setFile)}/></label>}
          {localPreview && seedFileType === 'video' && <video className="cms-preview" src={localPreview} controls playsInline preload="metadata"/>}
          {localPreview && seedFileType === 'image' && <img className="cms-preview" src={localPreview} alt="Selected image preview"/>}
          {seedFileType === 'video' && <label>Upload a custom thumbnail (optional)<input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={busy} onChange={event => choose(event, 'image', setThumbnail)}/><small>If no thumbnail is selected, the video’s own thumbnail is used. A new custom image is published for use as a thumbnail, but is only publicly viewable when used by published content.</small></label>}
          {localThumbnail && <img className="cms-preview" src={localThumbnail} alt="Selected thumbnail preview"/>}
          {table === 'reviews' && <label>Upload customer photo (optional)<input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={busy} onChange={event => choose(event, 'image', setReviewPhoto)}/><small>Only upload a customer photo after they give permission.</small></label>}
          {localReviewPhoto && <img className="cms-preview" src={localReviewPhoto} alt="Selected review photo"/>}
          <Inputs fields={[...sortedFields.filter(field => field.key !== 'thumbnail_id' || !thumbnail), orderField, statusField]} row={editing} set={(key, value) => setEditing({ ...editing, [key]: value })} picker={picker} disabled={busy}/>
          {isVideo && <fieldset>
            <legend>Publishing destinations (use the uploaded file once)</legend>
            <label><input type="checkbox" checked={destinations.homepage} onChange={e => setDestinations({ ...destinations, homepage: e.target.checked })} disabled={busy}/>Homepage Animated Horizontal Reels</label>
            <label><input type="checkbox" checked={showMonthly} onChange={e => setShowMonthly(e.target.checked)} disabled={busy}/>Monthly Gallery</label>
            {showMonthly && (picker.albums.length ? picker.albums.map(album => <label key={album.id}><input type="checkbox" checked={destinations.album_ids.includes(album.id)} onChange={e => setDestinations({ ...destinations, album_ids: e.target.checked ? [...destinations.album_ids, album.id] : destinations.album_ids.filter(id => id !== album.id) })} disabled={busy}/>{string(album.title)} ({string(album.month).slice(0, 7)}, {string(album.status)})</label>) : <p>Create a monthly album first, or save this reel without Monthly Gallery.</p>)}
            <label><input type="checkbox" checked={destinations.portfolio} onChange={e => setDestinations({ ...destinations, portfolio: e.target.checked })} disabled={busy}/>Main Portfolio</label>
            <small>A reel must be published and fully uploaded to appear publicly. In Monthly Gallery, the album must be published too. Archiving a reel in the Media Library removes it from every public destination without deleting the file.</small>
          </fieldset>}
          {progress !== undefined && <label aria-live="polite">{progress === 100 ? 'File verified' : `Upload progress: ${progress}%`}<progress value={progress} max={100}/></label>}
          <div className="cms-actions"><button className="cms-button primary" disabled={busy}>{busy ? 'Saving…' : seedFileType ? 'Upload and save' : 'Save changes'}</button><button type="button" className="cms-button" disabled={busy} onClick={clear}>Cancel</button></div>
        </form>
      </div>}
      <div className="cms-filter">
        {spec.labelKey !== 'media_id' && <label>Find by name<input type="search" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }}/></label>}
        <label>Show by status<select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(0); }}><option value="all">All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}</select></label>
      </div>
      {loading ? <p role="status">Loading…</p> : rows.length === 0 ? <p>No items match this view.</p> : null}
      {(!canReorder || count > pageSize) && count > 1 && table !== 'media_library' && <p className="cms-muted">To change an item’s position across pages or filters, edit its display order.</p>}
      <ul className="cms-list">{rows.map((row, index) => {
        const title = spec.labelKey === 'media_id' ? picker.media.find(item => item.id === row.media_id)?.title || 'Reel' : string(row[spec.labelKey]);
        return <li className="cms-entry" key={row.id}><div><strong>{title || 'Untitled'}</strong><small>{string(row.status)}{row.month ? ' · ' + string(row.month).slice(0, 7) : ''}{row.asset_state === 'pending' ? ' · Upload incomplete' : ''} · Order {string(row.display_order)}</small></div>
          <div className="cms-actions">
            {(wantsMedia || spec.labelKey === 'media_id') && <button className="cms-button" type="button" disabled={busy || loading} onClick={() => void preview(row)}>Preview</button>}
            {table === 'monthly_albums' && <button className="cms-button" type="button" disabled={busy || loading} onClick={() => { clear(); setSearch(''); setPage(0); setRows([]); setAlbum(row); }}>Manage reels</button>}
            <button className="cms-button" type="button" disabled={busy || loading} onClick={() => void edit(row)}>{table === 'homepage_reels' ? 'Edit or replace' : 'Edit'}</button>
            {canReorder && <><button className="cms-button" aria-label={'Move ' + title + ' up'} type="button" onClick={() => void move(index, -1)} disabled={index === 0 || busy}><ArrowUp size={16}/></button>
              <button className="cms-button" aria-label={'Move ' + title + ' down'} type="button" onClick={() => void move(index, 1)} disabled={index === rows.length - 1 || busy}><ArrowDown size={16}/></button></>}
            {row.asset_state === 'pending' && row.status !== 'archived' && <button className="cms-button" type="button" disabled={busy || loading} onClick={() => void finishUpload(row)}>Check upload</button>}
            {section === 'portfolio' ? <button className="cms-button" type="button" disabled={busy || loading} onClick={() => void removeFromPortfolio(row)}>Remove from portfolio</button> : <button className="cms-button" type="button" disabled={busy || loading} onClick={() => void changeStatus(row, row.status === 'archived' ? 'draft' : 'archived')}>{row.status === 'archived' ? 'Recover to draft' : 'Archive'}</button>}
            {row.status === 'archived' && (role === 'owner' && (table === 'homepage_reels' || table === 'album_reels' || wantsMedia)) && <button className="cms-button danger" type="button" disabled={busy || loading} onClick={() => void remove(row)}>Delete permanently</button>}
          </div>
        </li>;
      })}</ul>
      <Pager {...{ page, count, setPage, busy: busy || loading }}/>
    </section>
  </>;
}

export function Workspace({ section, role, accessToken, userId, selectSection }: { section: Section; role: Role; accessToken: string; userId: string; selectSection: (s: Section) => void }) {
  if (section === 'overview') return <Overview {...{ role, selectSection }}/>;
  const current = nav.find(item => item.id === section)!;
  if (current.owner && role !== 'owner') return <p role="alert">This section is available only to the owner.</p>;
  return <><h1>{current.label}</h1><p className="cms-muted">{current.description}</p>
    {section === 'profiles' ? <UserEditor userId={userId}/> : section === 'site_settings' ? <SiteSettings/> : section === 'activity_logs' ? <Activity/> : <Content {...{ section, role, accessToken }}/>}
  </>;
}
