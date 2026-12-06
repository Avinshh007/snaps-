import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { usePublicContent } from '../cms/PublicContent';
import type { GalleryItem } from '../types';

export function Gallery({ onOpenReelModal, modalOpen }: { onOpenReelModal: (item: GalleryItem) => void; modalOpen: boolean }) {
  const {reels:available,mode} = usePublicContent();
  const stage = useRef<HTMLDivElement>(null);
  const offset = useRef(0);
  const [width,setWidth] = useState(1280);
  const [category,setCategory] = useState('All');
  const [paused,setPaused] = useState(false);
  const [interacting,setInteracting] = useState(false);
  const [visible,setVisible] = useState(true);
  const reduced = useReducedMotion();
  const selected = available.some(i=>i.category===category) ? category : 'All';
  const items = available.filter(item => selected === 'All' || item.category === selected);
  const cardWidth = Math.min(290,Math.max(145,width * .181));
  const pitch = cardWidth + Math.min(26, width * .022);
  const count = items.length ? Math.ceil((Math.ceil(width / pitch) + 3) / items.length) * items.length : 0;
  const [revision,redraw] = useState(0);
  useEffect(() => {
    const element = stage.current!;
    const sizes = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    const visibility = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    sizes.observe(element); visibility.observe(element);
    return () => { sizes.disconnect(); visibility.disconnect(); };
  }, []);
  useEffect(() => {
    if (!count || !stage.current) return;
    const cards = Array.from(stage.current.children) as HTMLButtonElement[];
    const cycle = count * pitch;
    let frame = 0;
    let last = 0;
    function paint(time: number) {
      const moving = !paused && !reduced && !interacting && !modalOpen && visible;
      if (last && moving) offset.current += Math.min(50,time-last) * .034;
      last = time;
      cards.forEach((card,i) => {
        const delta = i*pitch - offset.current;
        const x = ((delta % cycle + cycle) % cycle) - pitch;
        const distance = (x + cardWidth/2 - width/2) / (width/2 + cardWidth/2);
        card.style.transform = 'translate3d('+x+'px,'+(7+distance*distance*width*.034)+'px,0) rotate('+(distance*7)+'deg)';
        const onscreen = x < width && x+cardWidth > 0;
        card.tabIndex = onscreen ? 0 : -1;
        card.setAttribute('aria-hidden', String(!onscreen));
      });
      if (moving) frame = requestAnimationFrame(paint);
    }
    paint(0);
    return () => cancelAnimationFrame(frame);
  }, [width,count,cardWidth,pitch,paused,reduced,interacting,modalOpen,visible,revision,selected,available]);
  function advance(direction: number) {offset.current += direction*pitch;redraw(n=>n+1);}
  return <section id="gallery" aria-label="Snap Stories reel gallery" className="arc-gallery">
    <div className="arc-stage" ref={stage} style={{height:cardWidth*16/9+width*.045+20}}
      onPointerEnter={e=>{if(e.pointerType==='mouse')setInteracting(true)}} onPointerLeave={()=>setInteracting(false)}
      onFocus={()=>setInteracting(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setInteracting(false)}}>
      {Array.from({length:count},(_,i)=>{const reel=items[i%items.length];return <button key={i} className="arc-reel" style={{width:cardWidth}} aria-label={'Play '+reel.title} onClick={()=>onOpenReelModal(reel)}>
        {reel.thumbnail && <img src={reel.thumbnail} alt="" loading={mode==='cms'?'lazy':undefined} decoding="async"/>}<span><Play size={16}/>{reel.title}</span>
      </button>})}
    </div>
    {!count && <p role="status" className="text-center">{mode==='loading' ? 'Loading reels…' : mode==='error' ? 'Reels are temporarily unavailable.' : 'New reels coming soon.'}</p>}
    {count>0 && <div className="arc-controls"><select value={selected} aria-label="Filter reels" onChange={e=>{offset.current=0;setCategory(e.target.value)}}>{['All',...new Set(available.map(i=>i.category))].map(c=><option key={c} value={c}>{c==='All'?'All reels':c}</option>)}</select>
    <button aria-label="Previous reel" onClick={()=>advance(-1)}><ChevronLeft/></button>
    {!reduced && <button aria-label={paused?'Resume reel stream':'Pause reel stream'} onClick={()=>setPaused(p=>!p)}>{paused?<Play/>:<Pause/>}</button>}
    <button aria-label="Next reel" onClick={()=>advance(1)}><ChevronRight/></button></div>}
  </section>;
}
