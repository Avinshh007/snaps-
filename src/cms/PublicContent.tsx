import { createContext, useContext, type ReactNode } from 'react';
import { BASE_PRICES, CITIES, EVENT_CATEGORIES, FAQS, GALLERY_ITEMS, PACKAGE_PRESETS } from '../data/mockData';
import type { EventCategory, FAQItem, GalleryItem, PackagePreset } from '../types';
import { SCREENSHOT_TESTIMONIALS } from './legacyReviews';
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
const generic = [
  {title:'4 Hours Express', duration:'1x 4K Master Reel + Teaser', reelCount:1},
  {title:'8 Hours Full Day', duration:'3x 4K Master Reels + Raw Footages', reelCount:3},
  {title:'12 Hours Grand Production', duration:'5x 4K Reels + Drone Cinema', reelCount:5},
];
// This shipped catalog is the public source of truth until a new CMS is selected.
const staticContent: Content = {
  mode: 'legacy', eventCategories:EVENT_CATEGORIES,
  reels: GALLERY_ITEMS.filter(i => i.instagramUrl || i.videoUrl).map(i => ({...i, eventCategory: reelCategory(i.category), description: '', eventDate: null})),
  packages: [
    ...PACKAGE_PRESETS.map(p => ({...p, price: BASE_PRICES[p.category], bookingOnly: false, reelCount: null})),
    ...EVENT_CATEGORIES.flatMap(category => generic.map((p, i) => ({...p,id:'generic-'+category+'-'+i,category,deliverables:[],image:'',price:BASE_PRICES[category],bookingOnly:true}))),
  ],
  // Use the previously published screenshot reviews, not sample text testimonials.
  reviews: SCREENSHOT_TESTIMONIALS.map(t => ({
    id: t.id, name: t.clientName, event: t.eventType, description: t.highlightText ?? '',
    city: '', rating: t.rating, screenshot: t.image,
  })),
  faqs: FAQS, cities: CITIES, marqueeCities: [...new Set(['Kakinada','Hyderabad','Bengaluru','Chennai','Kochi','Visakhapatnam','Mysuru','Coimbatore','Thiruvananthapuram','Madurai','Vijayawada','Mangaluru',...CITIES])],
  settings: { phone: '+91 8247432669', whatsapp: '918247432669', whatsappUrl: 'https://wa.me/918247432669', instagram: 'https://www.instagram.com/snaps._.stories/', email: 'bhargav@snapstories.in', social: [] },
  offers: [],
};
const Context = createContext<Content>(staticContent);
export const usePublicContent = () => useContext(Context);
export function PublicContentProvider({children}: {children: ReactNode}) {
  return <Context.Provider value={staticContent}>{children}</Context.Provider>;
}
export const priceLabel = (price: number | null) => price === null ? 'Contact for price' : '₹'+price.toLocaleString('en-IN');

type ReelPage = {reels: PublicReel[]; more: boolean};
// Existing monthly/portfolio views keep their API without guessing which previously
// managed entries are safe to publish. Only import a reviewed public export later.
export async function loadAlbums(_signal: AbortSignal): Promise<Album[]> {
  return [];
}
export async function loadAlbumReels(_albumId: string, _signal: AbortSignal, _page: number, _category = 'All'): Promise<ReelPage> {
  return {reels: [], more: false};
}
export async function loadPortfolio(_signal: AbortSignal, _page: number): Promise<ReelPage> {
  return {reels: [], more: false};
}
