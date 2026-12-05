import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GALLERY_ITEMS } from '../data/mockData';
const features = [
  ['Wedding coverage','Capture the entrance, vows and reactions with the Wedding Reel Deluxe package.'],
  ['Beat-synced edits','Our Haldi and Mehendi package pairs the energy of the celebration with a rhythmic edit.'],
  ['Vertical reels','See how each celebration looks in a portrait frame in our reel gallery.'],
  ['Raw footage','The Wedding Reel Deluxe package includes an on-site raw footage handoff.'],
  ['Event time slots','Pick a date and a morning, afternoon, evening or night slot.'],
  ['Venue selection','Search for a venue, use GPS or enter its coordinates.'],
  ['Package comparison','Check the hours, inclusions and price before selecting coverage.'],
  ['WhatsApp requests','Review your details and send them straight to the Snap Stories team.']
];
export function Features(){
  const [hover,setHover]=useState<number|null>(null);
  const [pinned,setPinned]=useState<number|null>(null);
  const active=hover??pinned;
  return <section id="features" className="section-wrap feature-section"><p className="kicker">Features</p><h2>Your reel shoot,<br/><em>from start to finish.</em></h2>
    <div className="number-grid">{features.map(([title,body],i)=><button key={title} className="number-card" aria-pressed={pinned===i}
      onPointerEnter={e=>{if(e.pointerType==='mouse')setHover(i)}} onPointerLeave={()=>setHover(null)}
      onClick={()=>{setHover(null);setPinned(pinned===i?null:i)}} onKeyDown={e=>{if(e.key==='Escape'){setHover(null);setPinned(null)}}}>
      <strong aria-hidden="true">{String(i+1).padStart(2,'0')}</strong><h3>{title}</h3><p>{body}</p>
      <AnimatePresence>{active===i && <motion.span className="feature-preview" initial={{opacity:0,rotate:-7,scale:.93}} animate={{opacity:1,rotate:0,scale:1}} exit={{opacity:0,rotate:5}} transition={{duration:.2}}>
      <img src={GALLERY_ITEMS[i%4].thumbnail} alt=""/><b>{title}</b></motion.span>}</AnimatePresence>
    </button>)}</div></section>;
}
