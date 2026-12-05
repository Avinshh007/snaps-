import { Camera, Check, Clock, MapPin } from 'lucide-react';
import { BASE_PRICES, CITIES, PACKAGE_PRESETS, TIME_SLOTS } from '../data/mockData';
import type { PackagePreset } from '../types';

const benefits = [
  {icon:Camera,title:'Coverage for your event',body:'From a ring exchange to a full wedding day, choose the hours you need.'},
  {icon:Clock,title:'Edited for sharing',body:'Find the reel count, edit style and delivery details in each package.'},
  {icon:MapPin,title:'At your venue',body:'Share a map pin or venue coordinates with your booking request.'}
];
export function Benefits({onBook}:{onBook:(city?:string)=>void}) {
  return <section id="benefits" className="benefits"><div className="section-wrap"><div className="feature-row">{benefits.map(b=><article key={b.title}><h3>{b.title}</h3><p>{b.body}</p></article>)}</div>
    <button className="pill primary" onClick={()=>onBook()}>Book now ↗</button></div>
    <div className="cities"><p className="kicker">Where we shoot</p><div>{CITIES.map(city=><button key={city} onClick={()=>onBook(city)}>{city}</button>)}</div></div></section>;
}
export function LuxuryBanner({onBook}:{onBook:(p:PackagePreset)=>void}) {
  const p=PACKAGE_PRESETS.find(p=>p.title==='Wedding Reel Deluxe');
  if(!p)return null;
  return <aside className="luxury section-wrap"><div><p className="kicker">Wedding coverage</p><h2>{p.title}</h2><p>{p.duration}</p><strong>₹{BASE_PRICES[p.category].toLocaleString('en-IN')}</strong></div>
    <div><ul>{p.deliverables.map(d=><li key={d}><Check size={15}/>{d}</li>)}</ul><button className="pill" onClick={()=>onBook(p)}>Book wedding coverage ↗</button></div></aside>;
}
export function WhyChooseUs(){
  return <section id="why-us" className="section-wrap"><div className="why-columns"><div><p className="kicker">Why Snap Stories</p><h2>More than<br/><em>the highlights.</em></h2><p>Choose how your event is filmed, edited and shared, from candid reactions to the closing celebration.</p></div>
    <div>{benefits.map(({icon:Icon,title,body})=><article key={title}><Icon/><div><h3>{title}</h3><p>{body}</p></div></article>)}</div></div>
    <div className="facts">{[[CITIES.length,'Service cities'],[PACKAGE_PRESETS.length,'Event packages'],[TIME_SLOTS.length,'Daily time slots'],[6,'Booking steps']].map(([value,label])=><div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div></section>;
}
