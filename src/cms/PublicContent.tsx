import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { BASE_PRICES, CITIES, EVENT_CATEGORIES, FAQS, GALLERY_ITEMS, PACKAGE_PRESETS, TESTIMONIALS } from '../data/mockData';
import type { EventCategory, FAQItem, GalleryItem, PackagePreset } from '../types';
import { SCREENSHOT_TESTIMONIALS } from './legacyReviews';
import { mediaUrl, publicSupabase } from './client';
import './public.css';

export const reelCategories = ['Weddings', 'Birthdays', 'Engagements', 'Pre-wedding', 'Corporate events', 'Car deliveries', 'Other events'] as const;
type ReelCategory = typeof reelCategories[number];
export function reelCategory(raw: string): ReelCategory {
  const key = raw.toLowerCase();
  return reelCategories.find(c => c.toLowerCase() === key) ?? (
    ['wedding', 'sangeet', 'reception', 'haldi', 'mehendi'].includes(key) ? 'Weddings' :
    ['birthday', 'birthday celebration'].includes(key) ? 'Birthdays' : key === 'engagement' ? 'Engagements' :
    key.startsWith('pre-wedding') ? 'Pre-wedding' : key === 'corporate event' ? 'Corporate events' :
    key === 'car shoot' ? 'Car deliveries' : 'Other events');
}
export function indiaMonth(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).formatToParts(date);
  return parts.find(p => p.type === 'year')?.value + '-' + parts.find(p => p.type === 'month')?.value;
}
export const monthLabel = (month: string) => new Intl.DateTimeFormat('en-IN', { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(month.slice(0,7) + '-01T00:00:00Z'));
export type PublicReel = GalleryItem & { eventCategory: ReelCategory; description: string; eventDate: string | null };
export type PublicPackage = PackagePreset & { price: number | null; reelCount: number | null; bookingOnly: boolean };
type PublicReview = {id: string; name: string; event: string; description: string; city: string; rating: number; avatar?: string; screenshot?: string; video?: GalleryItem};
type Settings = {phone?: string; whatsapp?: string; whatsappUrl?: string; instagram?: string; email?: string; announcement?: string; social: [string,string][]};
type Offer = {id: string; title: string; description: string; starts_at: string | null; ends_at: string | null};
export type Album = {id: string; month: string; title: string; description: string};
type Content = {eventCategories:EventCategory[];mode: 'loading'|'legacy'|'cms'|'error'; reels: PublicReel[]; packages: PublicPackage[]; reviews: PublicReview[]; faqs: FAQItem[]; cities: string[]; marqueeCities: string[]; offers: Offer[]; settings: Settings};
const blank = (mode: Content['mode']): Content => ({mode,eventCategories:[], reels: [], packages: [], reviews: [], faqs: [], cities: [], marqueeCities: [], offers: [], settings: {social: []}});
const generic = [
  {title:'4 Hours Express', duration:'1x 4K Master Reel + Teaser', reelCount:1},
  {title:'8 Hours Full Day', duration:'3x 4K Master Reels + Raw Footages', reelCount:3},
  {title:'12 Hours Grand Production', duration:'5x 4K Reels + Drone Cinema', reelCount:5},
];
const legacy: Content = {
  mode: 'legacy', eventCategories:EVENT_CATEGORIES,
  reels: GALLERY_ITEMS.filter(i => i.instagramUrl || i.videoUrl).map(i => ({...i, eventCategory: reelCategory(i.category), description: '', eventDate: null})),
  packages: [
    ...PACKAGE_PRESETS.map(p => ({...p, price: BASE_PRICES[p.category], bookingOnly: false, reelCount: null})),
    ...EVENT_CATEGORIES.flatMap(category => generic.map((p, i) => ({...p,id:'generic-'+category+'-'+i,category,deliverables:[],image:'',price:BASE_PRICES[category],bookingOnly:true}))),
  ],
  reviews: [
    ...TESTIMONIALS.map(t => ({id:t.id, name:t.clientName, event:t.event, description:t.comment, city:t.city, rating:t.rating, avatar:t.avatar,
      video:t.hasVideo && t.videoThumbnail && t.instagramUrl ? {id:t.id,title:t.event+' client review',category:'Other' as const,creatorName:t.clientName,creatorAvatar:t.avatar,thumbnail:t.videoThumbnail,instagramUrl:t.instagramUrl,isReel:true,aspectRatio:'9:16' as const} : undefined})),
    ...SCREENSHOT_TESTIMONIALS.map(t=>({id:t.id,name:t.clientName,event:t.eventType,description:t.highlightText ?? '',city:'',rating:t.rating,screenshot:t.image})),
  ],
  faqs: FAQS, cities: CITIES, marqueeCities: [...new Set(['Kakinada','Hyderabad','Bengaluru','Chennai','Kochi','Visakhapatnam','Mysuru','Coimbatore','Thiruvananthapuram','Madurai','Vijayawada','Mangaluru',...CITIES])],
  settings: { phone: '+91 8247432669', whatsapp: '918247432669', whatsappUrl: 'https://wa.me/918247432669', instagram: 'https://www.instagram.com/snaps._.stories/', email: 'bhargav@snapstories.in', social: [] },
  offers: [],
};
const bundled = import.meta.glob('../assets/{reels,testimonials}/*', { eager: true, import: 'default' }) as Record<string, string>;
const assets = Object.fromEntries(Object.entries(bundled).map(([key,value])=>[key.split('/').at(-1),value]));
function https(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  try {const url = new URL(raw);return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined;} catch {return undefined;}
}
function instagram(raw: unknown): string | undefined {
  const url = https(raw);
  if (url && ['instagram.com','www.instagram.com'].includes(new URL(url).hostname)) return url;
}
const asset = (value?: string | null) => value ? assets[value] ?? https(value) : undefined;
const phone = (value: unknown) => typeof value === 'string' && /^\+?[\d ()-]+$/.test(value) && /^\d{8,15}$/.test(value.replace(/\D/g,'')) ? value : undefined;
type MediaRow = { id:string; title:string; category:string; description:string; event_date:string|null; public_id:string|null; thumbnail_id:string|null; legacy_url:string|null; legacy_thumbnail:string|null };
const mediaFields = 'id,title,category,description,event_date,public_id,thumbnail_id,legacy_url,legacy_thumbnail';
function asReel(row: MediaRow): PublicReel | undefined {
  const instagramUrl = instagram(row.legacy_url);
  const videoUrl = row.public_id ? mediaUrl(row.id) : instagramUrl ? undefined : https(row.legacy_url);
  if (!instagramUrl && !videoUrl) return;
  return {id:row.id,title:row.title,category:row.category as EventCategory,eventCategory:reelCategory(row.category), description:row.description, eventDate:row.event_date,
    creatorName:'Snap Stories',creatorAvatar:'',thumbnail:(row.thumbnail_id ? mediaUrl(row.thumbnail_id,'thumbnail') : row.public_id ? mediaUrl(row.id,'thumbnail') : asset(row.legacy_thumbnail)) ?? '', instagramUrl,videoUrl,isReel:true,aspectRatio:'9:16'};
}
function readSettings(rows: {key:string;value:unknown}[]): Settings {
  const settings = Object.fromEntries(rows.map(s=>[s.key,s.value]));
  const whatsapp = phone(settings.whatsapp_number)?.replace(/\D/g,'');
  return {phone:phone(settings.contact_number), whatsapp, whatsappUrl:whatsapp ? 'https://wa.me/'+whatsapp : undefined,
    email:typeof settings.contact_email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.contact_email) ? settings.contact_email : undefined,
    instagram:instagram(settings.instagram_url), announcement:typeof settings.announcement === 'string' ? settings.announcement : undefined,
    social: settings.social_links && typeof settings.social_links === 'object' && !Array.isArray(settings.social_links) ? Object.entries(settings.social_links).flatMap(([name,raw]) => {const url = https(raw);return url ? [[name,url] as [string,string]] : [];}) : [],
  };
}
async function loadHome(signal: AbortSignal, alreadyLive: boolean): Promise<Content> {
  if (!publicSupabase) return legacy;
  const api = publicSupabase;
  const query = await api.from('site_settings').select('key,value').eq('status','published').abortSignal(signal);
  if (query.error) throw query.error;
  const settings = query.data;
  const enabled = settings.find(r=>r.key === 'cms_enabled');
  // A missing marker is a configuration error, not consent to expose legacy data.
  if (!enabled || typeof enabled.value !== 'boolean') throw new Error('CMS cutover not configured');
  if (!enabled.value) {
    if (alreadyLive) throw new Error('CMS cutover cannot be reversed');
    return legacy;
  }
  const [home, packs, reviews, faqs, cities, offers] = await Promise.all([
    api.from('homepage_reels').select('id,media_library!inner('+mediaFields+')').eq('status','published').order('display_order').order('id').abortSignal(signal),
    api.from('packages').select('id,title,category,price,duration,reel_count,inclusions,featured,available,image,badge,booking_only').eq('status','published').eq('available',true).order('display_order').order('id').abortSignal(signal),
    api.from('reviews').select('id,customer_name,event_type,rating,description,photo_id,legacy_photo,legacy_video_url,city,platform').eq('status','published').order('display_order').order('id').abortSignal(signal),
    api.from('faqs').select('id,question,answer,category').eq('status','published').order('display_order').order('id').abortSignal(signal),
    api.from('service_locations').select('name,booking_available').eq('status','published').order('display_order').order('id').abortSignal(signal),
    api.from('offers').select('id,title,description,starts_at,ends_at').eq('status','published').order('display_order').order('id').limit(20).abortSignal(signal),
  ]);
  for (const part of [home,packs,reviews,faqs,cities,offers]) if (part.error) throw part.error;
  const reels = (home.data as unknown as {media_library:MediaRow}[]).flatMap(r=>asReel(r.media_library) ?? []);
  const categories = [...new Set(packs.data!.map(p=>p.category as EventCategory))];
  return {mode:'cms', reels,eventCategories:[...EVENT_CATEGORIES.filter(c=>categories.includes(c)),...categories.filter(c=>!EVENT_CATEGORIES.includes(c))],
    packages: packs.data!.map(p => ({id:p.id,title:p.title,category:p.category as EventCategory,price:p.price === null ? null : Number(p.price),duration:p.duration,reelCount:p.reel_count,deliverables:p.inclusions,popular:p.featured,image:asset(p.image) ?? '',badge:p.badge,bookingOnly:p.booking_only})),
    reviews: reviews.data!.map(r=>{
      const image = (r.photo_id ? mediaUrl(r.photo_id,'thumbnail') : asset(r.legacy_photo));
      const instagramUrl = instagram(r.legacy_video_url);
      return {id:r.id,name:r.customer_name,event:r.event_type,description:r.description,city:r.city,rating:r.rating,avatar:r.platform === 'WhatsApp' ? undefined : image,screenshot:r.platform === 'WhatsApp' ? image : undefined,
        video:instagramUrl ? {id:r.id,title:r.event_type+' client review',category:'Other',creatorName:r.customer_name,creatorAvatar:image ?? '',thumbnail:image ?? '',instagramUrl,isReel:true,aspectRatio:'9:16'} : undefined};
    }),
    faqs:faqs.data!, cities:cities.data!.filter(x=>x.booking_available).map(x=>x.name), marqueeCities:cities.data!.map(x=>x.name), offers:offers.data!, settings:readSettings(settings)};
}
const Context = createContext<Content>(publicSupabase ? blank('loading') : legacy);
export const usePublicContent = () => useContext(Context);
export function PublicContentProvider({children}:{children:ReactNode}) {
  const [content,setContent] = useState<Content>(()=>publicSupabase ? blank('loading') : legacy);
  useEffect(()=>{
    if (!publicSupabase) return;
    let seenLive = false;
    let controller: AbortController | undefined;
    const refresh = () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      const timeout = setTimeout(()=>{request.abort();setContent(blank('error'));}, 12000);
      void loadHome(request.signal, seenLive).then(next => {
        if (request.signal.aborted) return;
        if (next.mode === 'cms') seenLive = true;
        setContent(next);
      }).catch(() => {if(!request.signal.aborted)setContent(blank('error'));}).finally(()=>clearTimeout(timeout));
    };
    refresh();
    const timer = window.setInterval(()=>{if(!document.hidden)refresh();},45000);
    const visibility = () => {if(!document.hidden)refresh();};
    document.addEventListener('visibilitychange',visibility);
    return ()=>{controller?.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',visibility);};
  },[]);
  return <Context.Provider value={content}>{children}</Context.Provider>;
}
export const priceLabel = (price: number | null) => price === null ? 'Contact for price' : '₹'+price.toLocaleString('en-IN');

export async function loadAlbums(signal: AbortSignal) {
  if (!publicSupabase) return [];
  const {data,error}=await publicSupabase.from('monthly_albums').select('id,month,title,description').eq('status','published').order('month',{ascending:false}).abortSignal(signal);
  if(error)throw error;
  return data as Album[];
}
export async function loadAlbumReels(albumId: string, signal: AbortSignal, page: number, category = 'All') {
  if (!publicSupabase) return {reels:[],more:false};
  const size = 12;
  const query=publicSupabase.from('album_reels').select('id,media_library!inner('+mediaFields+')').eq('album_id',albumId).eq('status','published');
  const labels = [...reelCategories, ...EVENT_CATEGORIES];
  if(category !== 'All') query.in('media_library.category',labels.filter(label=>reelCategory(label)===category));
  const {data,error}=await query.order('display_order').order('id').range(page*size,(page+1)*size).abortSignal(signal);
  if(error)throw error;
  return {reels:(data.slice(0,size) as unknown as {media_library:MediaRow}[]).flatMap(r=>asReel(r.media_library)??[]),more:data.length>size};
}
export async function loadPortfolio(signal: AbortSignal, page: number) {
  if (!publicSupabase) return {reels:[],more:false};
  const size = 12;
  const {data,error}=await publicSupabase.from('media_library').select(mediaFields).eq('portfolio',true).eq('status','published').eq('resource_type','video').order('display_order').order('id').range(page*size,(page+1)*size).abortSignal(signal);
  if(error)throw error;
  return {reels:(data.slice(0,size) as MediaRow[]).flatMap(r=>asReel(r)??[]),more:data.length>size};
}
