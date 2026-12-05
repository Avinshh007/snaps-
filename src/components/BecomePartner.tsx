import { useState } from 'react';
import { ArrowUpRight, Camera, Clock, Instagram, MapPin, Smartphone, Sparkles } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { deviceRequirement } from '../services/creatorApplicationService';
import { CreatorApplicationModal } from './CreatorApplicationModal';
import './partner.css';

const qualifications = [
  {icon:Smartphone, title:deviceRequirement, description:'Capture professional reels with your iPhone.'},
  {icon:Camera, title:'Strong Content Knowledge', description:'Understand framing, editing and trending audio.'},
  {icon:MapPin, title:'Local Availability', description:'Ready to take up local event shoots.'},
  {icon:Clock, title:'Work Ethic', description:'Professional, punctual and reliable.'},
  {icon:Instagram, title:'Instagram Profile', description:'Public profile or previous reel samples.'},
  {icon:Sparkles, title:'Creativity', description:'Bring fresh ideas to every shoot.'},
];

export function BecomePartner() {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const entrance = reduce ? false : {opacity:0, y:12};
  return <section id="partner" className="partner" aria-labelledby="partner-title"><div className="section-wrap">
    <motion.div initial={entrance} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{duration:.36}}>
      <p className="kicker">Become a Partner</p>
      <h2 id="partner-title">Turn your iPhone into<br/><em>an income machine.</em></h2>
      <p className="partner-intro">Join Snap Stories as a reel creator. Capture unforgettable moments, create engaging content and turn your creativity into earning opportunities.</p>
      <button className="pill primary" onClick={() => setOpen(true)}>Apply now <ArrowUpRight size={17}/></button>
    </motion.div>
    <div className="partner-grid">{qualifications.map(({icon:Icon,title,description},i) =>
      <motion.article key={title} initial={entrance} whileInView={{opacity:1,y:0}} viewport={{once:true}}
        transition={{duration:.32, delay:reduce ? 0 : i%3*.055}}>
        <Icon size={26} strokeWidth={1.6} aria-hidden="true"/><h3>{title}</h3><p>{description}</p>
      </motion.article>)}</div>
    {open && <CreatorApplicationModal onClose={() => setOpen(false)}/>}
  </div></section>;
}
