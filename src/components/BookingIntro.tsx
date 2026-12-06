import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CITIES, EVENT_CATEGORIES, GALLERY_ITEMS, PACKAGE_PRESETS } from '../data/mockData';
import type { EventCategory } from '../types';
import { earliestBookingDate, isFutureBookingDate } from '../services/bookingDate';
export interface BookingSelection { city?:string; category?:EventCategory; packageName?:string; date?:string }
export function Promo(){
  return <section id="reel-preview" className="phone-section" aria-label="Snap Stories reels on mobile">
    <div className="phones" aria-hidden="true">{[1,0].map((index,i)=><div className={'phone phone-'+i} key={index}><div className="speaker"/><img loading="lazy" src={GALLERY_ITEMS[index].thumbnail} alt=""/><b>Snap Stories</b></div>)}</div>
    <a className="pill" href="#gallery">Explore our reels ↗</a>
  </section>;
}
export function BookingIntro({onBook}:{onBook:(selection:BookingSelection)=>void}){
  const [category,setCategory]=useState<EventCategory>('Wedding');
  const [pkg,setPkg]=useState('');
  const [city,setCity]=useState(CITIES[0]);
  const [date,setDate]=useState('');
  return <section id="booking" className="section-wrap booking-invite"><p className="kicker">Book your session</p><h2>Plan your shoot.</h2><p>Choose your coverage and venue city, then complete your request with our team on WhatsApp.</p>
    <form onSubmit={e=>{e.preventDefault();if (date && !isFutureBookingDate(date)) return;onBook({category,city,date:date||undefined,packageName:pkg||undefined})}}>
    <label>Event type<select value={category} onChange={e=>{setCategory(e.target.value as EventCategory);setPkg('')}}>{EVENT_CATEGORIES.map(e=><option key={e}>{e}</option>)}</select></label>
    <label>Package<select value={pkg} onChange={e=>setPkg(e.target.value)}><option value="">Choose during booking</option>{PACKAGE_PRESETS.filter(p=>p.category===category).map(p=><option key={p.id}>{p.title}</option>)}</select></label>
    <label>Service city<select value={city} onChange={e=>setCity(e.target.value)}>{CITIES.map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Event date<input type="date" min={earliestBookingDate()} value={date} onChange={e=>setDate(e.target.value)}/></label><button className="pill primary">Continue booking <ArrowUpRight/></button></form></section>;
}
