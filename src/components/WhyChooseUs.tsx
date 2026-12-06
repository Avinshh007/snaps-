import { Camera, Check, Clock, MapPin } from 'lucide-react';
import { TIME_SLOTS } from '../data/mockData';
import { priceLabel, usePublicContent } from '../cms/PublicContent';
import { ShootCities } from './ShootCities';
import type { PackagePreset } from '../types';

const benefits = [
  {icon:Camera,title:'Coverage for your event',body:'From a ring exchange to a full wedding day, choose the hours you need.'},
  {icon:Clock,title:'Edited for sharing',body:'Find the reel count, edit style and delivery details in each package.'},
  {icon:MapPin,title:'At your venue',body:'Share a map pin or venue coordinates with your booking request.'}
];
export function Benefits({onBook}:{onBook:(city?:string)=>void}) {
  const {settings,offers}=usePublicContent();
  const now=Date.now();
  const current=offers.filter(o=>(!o.starts_at || Date.parse(o.starts_at)<=now) && (!o.ends_at || Date.parse(o.ends_at)>now));
  return <section id="benefits" className="benefits">{(settings.announcement || current.length>0) && <aside className="cms-announcement" aria-label="Snap Stories announcements">{settings.announcement && <p>{settings.announcement}</p>}{current.map(o=><article key={o.id}><b>{o.title}</b><p>{o.description}</p></article>)}</aside>}<div className="section-wrap"><div className="feature-row">{benefits.map(b=><article key={b.title}><h3>{b.title}</h3><p>{b.body}</p></article>)}</div>
    <button className="pill primary" onClick={()=>onBook()}>Book now ↗</button></div>
    <ShootCities onBook={onBook}/></section>;
}
export function LuxuryBanner({onBook}:{onBook:(p:PackagePreset)=>void}) {
  const {packages}=usePublicContent();
  const p=packages.find(p=>p.title==='Wedding Reel Deluxe') ?? packages.find(p=>p.category==='Wedding' && p.popular && !p.bookingOnly);
  if(!p)return null;
  return <aside className="luxury section-wrap"><div><p className="kicker">Wedding coverage</p><h2>{p.title}</h2><p>{p.duration}</p><strong>{priceLabel(p.price)}</strong></div>
    <div><ul>{p.deliverables.map(d=><li key={d}><Check size={15}/>{d}</li>)}</ul><button className="pill" onClick={()=>onBook(p)}>Book wedding coverage ↗</button></div></aside>;
}
export function WhyChooseUs(){
  const {cities,packages}=usePublicContent();
  return <section id="why-us" className="section-wrap"><div className="why-columns"><div><p className="kicker">Why Snap Stories</p><h2>More than<br/><em>the highlights.</em></h2><p>Choose how your event is filmed, edited and shared, from candid reactions to the closing celebration.</p></div>
    <div>{benefits.map(({icon:Icon,title,body})=><article key={title}><Icon/><div><h3>{title}</h3><p>{body}</p></div></article>)}</div></div>
    <div className="facts">{[[cities.length,'Service cities'],[packages.filter(p=>!p.bookingOnly).length,'Event packages'],[TIME_SLOTS.length,'Daily time slots'],[6,'Booking steps']].map(([value,label])=><div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div></section>;
}
