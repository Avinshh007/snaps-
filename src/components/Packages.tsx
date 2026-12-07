import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Check } from 'lucide-react';
import { priceLabel, usePublicContent } from '../cms/PublicContent';
import type { PackagePreset } from '../types';

const groups = [
  { name: 'Wedding & engagement', categories: ['Engagement','Wedding'] },
  { name: 'Ceremonies', categories: ['Haldi','Other'] },
  { name: 'Celebrations', categories: ['Birthday','Baby Shower'] }
];
export function Packages({onSelectPackageBooking}: {onSelectPackageBooking:(pkg:PackagePreset)=>void}) {
  const {packages,mode} = usePublicContent();
  const catalog=packages.filter(p=>!p.bookingOnly);
  const categories=Array.from(new Set<string>(catalog.map(p=>p.category)));
  const other=categories.filter(c=>!groups.some(g=>g.categories.includes(c)));
  const allGroups=other.length?[...groups,{name:'Other events',categories:other}]:groups;
  const [activeName,setActive] = useState(groups[0].name);
  const active=allGroups.find(g=>g.name===activeName) ?? allGroups[0];
  return <section id="packages" className="plans section-wrap">
    <p className="kicker">Packages</p><h2>Choose your coverage.<br/><em>Find your reel package.</em></h2>
    <p className="plan-intro">Compare coverage, reel counts and delivery for your event.</p>
    <div className="filters">{allGroups.map(g=><button key={g.name} aria-pressed={g.name===active.name} onClick={()=>setActive(g.name)}>{g.name}</button>)}</div>
    <motion.div className="plan-grid" key={active.name} initial={{opacity:.35,y:8}} animate={{opacity:1,y:0}}>
    {catalog.filter(p=>active.categories.includes(p.category)).map(p=><article key={p.id} className={'plan '+(p.popular?'featured':'')}>
      <div className="plan-meta"><small>{p.category}</small>{p.badge && <span>{p.badge}</span>}</div>
      <h3>{p.title}</h3><p>{p.duration}</p><strong className="price">{priceLabel(p.price)}</strong>
      {p.reelCount!==null && <small>{p.reelCount} {p.reelCount===1?'reel':'reels'}</small>}<small>What’s included</small><ul>{p.deliverables.map(item=><li key={item}><Check size={16}/>{item}</li>)}</ul>
      <button className={'pill '+(p.popular?'primary':'')} onClick={()=>onSelectPackageBooking(p)}>Book this package <ArrowUpRight/></button>
    </article>)}</motion.div>{!catalog.some(p=>active.categories.includes(p.category)) && <p role="status">{mode==='loading' ? 'Loading packages…' : mode==='error' ? 'Packages are temporarily unavailable.' : 'No packages available in this category.'}</p>}</section>;
}
