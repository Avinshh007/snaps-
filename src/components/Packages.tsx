import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Check } from 'lucide-react';
import { PACKAGE_PRESETS, BASE_PRICES } from '../data/mockData';
import type { PackagePreset } from '../types';

const groups = [
  { name: 'Wedding & engagement', categories: ['Engagement','Wedding'] },
  { name: 'Ceremonies', categories: ['Haldi','Other'] },
  { name: 'Celebrations', categories: ['Birthday','Baby Shower'] }
];
export function Packages({onSelectPackageBooking}: {onSelectPackageBooking:(pkg:PackagePreset)=>void}) {
  const [active,setActive] = useState(groups[0]);
  return <section id="packages" className="plans section-wrap">
    <p className="kicker">Packages</p><h2>Choose your coverage.<br/><em>Find your reel package.</em></h2>
    <p className="plan-intro">Compare coverage, reel counts and delivery for your event.</p>
    <div className="filters">{groups.map(g=><button key={g.name} aria-pressed={g===active} onClick={()=>setActive(g)}>{g.name}</button>)}</div>
    <motion.div className="plan-grid" key={active.name} initial={{opacity:.35,y:8}} animate={{opacity:1,y:0}}>
    {PACKAGE_PRESETS.filter(p=>active.categories.includes(p.category)).map(p=><article key={p.id} className={'plan '+(p.popular?'featured':'')}>
      <div className="plan-meta"><small>{p.category}</small>{p.badge && <span>{p.badge}</span>}</div>
      <h3>{p.title}</h3><p>{p.duration}</p><strong className="price">₹{BASE_PRICES[p.category].toLocaleString('en-IN')}</strong>
      <small>What’s included</small><ul>{p.deliverables.map(item=><li key={item}><Check size={16}/>{item}</li>)}</ul>
      <button className={'pill '+(p.popular?'primary':'')} onClick={()=>onSelectPackageBooking(p)}>Book this package <ArrowUpRight/></button>
    </article>)}</motion.div></section>;
}
