import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { CITIES } from '../data/mockData';

const shootCities = [...new Set([
  'Kakinada', 'Hyderabad', 'Bengaluru', 'Chennai', 'Kochi', 'Visakhapatnam', 'Mysuru',
  'Coimbatore', 'Thiruvananthapuram', 'Madurai', 'Vijayawada', 'Mangaluru', ...CITIES,
])];

export function ShootCities({ onBook }: { onBook: (city: string) => void }) {
  const viewport = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);

  useEffect(() => {
    const box = viewport.current;
    if (!box || paused || reduced || interacting) return;
    let frame = 0;
    let last = 0;
    let position = box.scrollLeft;
    let visible = false;
    function tick(now: number) {
      const rowWidth = box!.firstElementChild!.getBoundingClientRect().width;
      if (last && rowWidth) {
        position = (position + Math.min(now - last, 64) * .037) % rowWidth;
        box!.scrollLeft = position;
      }
      last = now;
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      position = box!.scrollLeft;
      if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(box);
    document.addEventListener('visibilitychange', sync);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); document.removeEventListener('visibilitychange', sync); };
  }, [paused, reduced, interacting]);

  return <div className="cities">
    <p className="kicker">Where we shoot {!reduced && <button type="button" className="city-pause"
      aria-label={paused ? 'Resume city scrolling' : 'Pause city scrolling'} onClick={() => setPaused(!paused)}>
      {paused ? <Play size={13}/> : <Pause size={13}/>}
    </button>}</p>
    <div className="city-viewport" ref={viewport} onPointerEnter={() => setInteracting(true)}
      onPointerLeave={e => setInteracting(e.currentTarget.matches(':focus-within'))}
      onFocus={() => setInteracting(true)} onBlur={e => {if (!e.currentTarget.contains(e.relatedTarget)) setInteracting(e.currentTarget.matches(':hover'));}}>
      {(reduced ? [false] : [false,true]).map(copy => <div key={String(copy)} className="city-row" aria-hidden={copy || undefined}>
        {shootCities.map(city => <button type="button" key={city} tabIndex={copy ? -1 : 0} onClick={() => onBook(city)}>{city}</button>)}
      </div>)}
    </div>
  </div>;
}
