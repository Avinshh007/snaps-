import { useEffect, useState } from 'react';
import { Quote } from 'lucide-react';
import { usePublicContent } from '../cms/PublicContent';
import type { GalleryItem } from '../types';
import { useBackgroundMusic } from '../hooks/useBackgroundMusic';
import { TestimonialModal } from './Testimonials/TestimonialModal';

type Props = {onOpenReel?: (reel:GalleryItem)=>void; onPlayVideoTestimonial?: (title:string,name:string,avatar:string,thumbnail:string)=>void};
export function Testimonials({onOpenReel,onPlayVideoTestimonial}:Props) {
  const {reviews,mode}=usePublicContent();
  const screenshot=reviews.filter(r=>r.screenshot).map(r=>({
    id:r.id,image:r.screenshot!,clientName:r.name,eventType:r.event,rating:r.rating,highlightText:r.description,platform:'WhatsApp' as const,
  }));
  const {playMusic,stopMusic}=useBackgroundMusic();
  const [active,setActive]=useState<string|null>(null);
  const [showAll,setShowAll]=useState(false);
  const index=screenshot.findIndex(r=>r.id===active);
  useEffect(()=>{if(active && index<0){stopMusic();setActive(null);}},[active,index,stopMusic]);
  const visible=mode==='legacy'&&!showAll ? reviews.filter(r=>!r.screenshot || screenshot.slice(0,3).some(s=>s.id===r.id)) : showAll ? reviews : reviews.slice(0,6);
  function move(delta:number) {
    const item=screenshot[(index+delta+screenshot.length)%screenshot.length];
    if(item)setActive(item.id);
  }
  return <section id="testimonials" className="section-wrap review-section"><p className="kicker">In their words</p>
    <h2>Stories from<br/><em>our clients.</em></h2>
    {reviews.length===0 && <p role="status">{mode==='loading'?'Loading reviews…':mode==='error'?'Reviews are temporarily unavailable.':'No reviews have been published yet.'}</p>}
    <div className="quote-grid">{visible.map(t=><article key={t.id}><Quote aria-hidden="true"/><blockquote>{t.description}</blockquote>
      {t.screenshot ? <><b>{t.name}</b><small>{t.event} &middot; {t.rating}/5</small><button onClick={()=>{setActive(t.id);playMusic();}}>Read original review</button></> :
        <header>{t.avatar && <img loading="lazy" src={t.avatar} alt=""/>}<div><b>{t.name}</b><br/><small>{[t.event,t.city,t.rating+'/5'].filter(Boolean).join(' · ')}</small></div></header>}
      {t.video && <button onClick={()=>{if(onOpenReel)onOpenReel(t.video!);else onPlayVideoTestimonial?.(t.event,t.name,t.video!.creatorAvatar,t.video!.thumbnail);}}>Watch review</button>}
    </article>)}</div>
    {(mode==='legacy'?screenshot.length>3:reviews.length>6) && <div className="actions"><button className="pill" onClick={()=>setShowAll(!showAll)}>{showAll?'Show fewer reviews':'See all reviews'}</button></div>}
    <TestimonialModal isOpen={index>=0} currentIndex={index} testimonials={screenshot} onClose={()=>{setActive(null);stopMusic();}} onPrev={()=>move(-1)} onNext={()=>move(1)}/>
  </section>;
}
