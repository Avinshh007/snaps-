import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { ThemeProvider } from '../context/ThemeContext';
import { Navbar } from '../components/Navbar';
import { ReelPlayerModal } from '../components/ReelPlayerModal';
import type { GalleryItem } from '../types';
import { indiaMonth, loadAlbumReels, loadAlbums, loadPortfolio, monthLabel, reelCategories, type Album, type PublicReel, usePublicContent } from './PublicContent';

function ReelGrid({reels,onOpen}:{reels:PublicReel[];onOpen:(reel:GalleryItem)=>void}) {
  return <div className="month-reels">{reels.map(reel=><motion.article key={reel.id} initial={{opacity:0,y:10}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{duration:.25}}>
    <button type="button" onClick={()=>onOpen(reel)} aria-label={'Play '+reel.title}>
      {reel.thumbnail && <img src={reel.thumbnail} alt="" loading="lazy" decoding="async"/>}<Play aria-hidden="true"/>
    </button><div><small>{reel.eventCategory}</small><h3>{reel.title}</h3>{reel.description && <p>{reel.description}</p>}</div>
  </motion.article>)}</div>;
}

function Listings({load,onOpen,empty}:{load:(s:AbortSignal,p:number)=>Promise<{reels:PublicReel[];more:boolean}>;onOpen:(r:GalleryItem)=>void;empty:string}) {
  const [page,setPage]=useState(0);
  const [retry,setRetry]=useState(0);
  const [items,setItems]=useState<PublicReel[]>([]);
  const [status,setStatus]=useState<'loading'|'error'|'ready'>('loading');
  const [more,setMore]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>{controller.abort();setStatus('error');},12000);
    setStatus('loading');
    void load(controller.signal,page).then(data=>{
      if(controller.signal.aborted)return;
      setItems(old=>page===0 ? data.reels : [...old,...data.reels.filter(x=>!old.some(y=>x.id===y.id))]);
      setMore(data.more);
      setStatus('ready');
    }).catch(()=>{if(!controller.signal.aborted)setStatus('error');}).finally(()=>clearTimeout(timeout));
    return()=>{clearTimeout(timeout);controller.abort();};
  },[load,page,retry]);
  return <>{items.length>0 && <ReelGrid reels={items} onOpen={onOpen}/>}
    {status==='loading' && <p role="status">Loading reels…</p>}
    {status==='error' && <p role="alert">Couldn’t load reels. <button className="pill" onClick={()=>setRetry(n=>n+1)}>Try again</button></p>}
    {status==='ready' && (!items.length ? <p>{empty}</p> : more && <button className="pill" onClick={()=>setPage(n=>n+1)}>Load more reels</button>)}
  </>;
}
function AlbumReels({album,category,onOpen}:{album:Album;category:string;onOpen:(r:GalleryItem)=>void}) {
  const [load] = useState(()=> (signal:AbortSignal,page:number)=>loadAlbumReels(album.id,signal,page,category));
  return <Listings load={load} onOpen={onOpen} empty="No highlights match this filter yet."/>;
}

export function Portfolio({onOpenReel}:{onOpenReel:(r:GalleryItem)=>void}) {
  const {mode}=usePublicContent();
  if(mode!=='cms')return null;
  return <section id="portfolio" className="section-wrap monthly-site"><p className="kicker">Portfolio</p><h2>More stories.</h2>
    <Listings load={loadPortfolio} onOpen={onOpenReel} empty="No portfolio reels have been published yet."/>
  </section>;
}

export default function MonthlyGallery() {
  return <ThemeProvider><MotionConfig reducedMotion="user"><MonthlyGalleryPage/></MotionConfig></ThemeProvider>;
}

function MonthlyGalleryPage() {
  const {mode}=usePublicContent();
  const [albums,setAlbums]=useState<Album[]>([]);
  const [state,setState]=useState<'loading'|'ready'|'error'>('loading');
  const [attempt,setAttempt]=useState(0);
  const [month,setMonth]=useState(indiaMonth);
  const [category,setCategory]=useState('All');
  const [reel,setReel]=useState<GalleryItem|null>(null);
  const current=indiaMonth();
  const [year]=month.split('-');
  const years=[...new Set([current.slice(0,4),...albums.map(a=>a.month.slice(0,4))])].sort().reverse();
  const active=albums.find(a=>a.month.slice(0,7)===month);
  useEffect(()=>{
    const previous=document.title;
    document.title='Monthly Gallery | Snap Stories';
    return()=>{document.title=previous;};
  },[]);
  useEffect(()=>{
    if(mode==='legacy') {setAlbums([]);setState('ready');return;}
    if(mode!=='cms')return;
    const controller=new AbortController();
    const timeout=setTimeout(()=>{controller.abort();setState('error');},12000);
    setState('loading');
    void loadAlbums(controller.signal).then(next=>{
      if(controller.signal.aborted)return;
      setAlbums(next);setState('ready');
    }).catch(()=>{if(!controller.signal.aborted)setState('error');}).finally(()=>clearTimeout(timeout));
    return()=>{clearTimeout(timeout);controller.abort();};
  },[mode,attempt]);
  return <div className="story-site"><Navbar onOpenBooking={()=>window.location.assign('/#booking')} isSubpage/>
    <main className="section-wrap monthly-site monthly-page" id="main">
      <p className="kicker">Monthly Gallery</p><h1>Moments of the Month.</h1><p>Every month. New moments. Unforgettable stories.</p>
      <div className="monthly-filters">
        <label>Year<select aria-label="Year" value={year} onChange={e=>{setMonth(albums.find(a=>a.month.startsWith(e.target.value))?.month.slice(0,7) ?? (e.target.value===current.slice(0,4) ? current : e.target.value+'-01'));setReel(null);}}>{years.map(y=><option key={y}>{y}</option>)}</select></label>
        <label>Month<select aria-label="Month" value={month} onChange={e=>{setMonth(e.target.value);setReel(null);}}>{Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0')).map(m=><option key={m} value={m}>{monthLabel(m).split(/[\s,]+/)[0]}</option>)}</select></label>
        <label>Event category<select aria-label="Event category" value={category} onChange={e=>{setCategory(e.target.value);setReel(null);}}><option value="All">All events</option>{reelCategories.map(c=><option key={c}>{c}</option>)}</select></label>
      </div>
      <h2>{monthLabel(month)}</h2>
      {mode==='error' ? <p role="alert">The gallery is temporarily unavailable. <button className="pill" onClick={()=>window.location.reload()}>Reload page</button></p> : state==='loading' || mode==='loading' ? <p role="status">Loading monthly highlights…</p> :
        state==='error' ? <p role="alert">Couldn’t load monthly highlights. <button className="pill" onClick={()=>setAttempt(n=>n+1)}>Try again</button></p> :
        active ? <><h3>{active.title}</h3>{active.description && <p>{active.description}</p>}<AlbumReels key={active.id+category} album={active} category={category} onOpen={setReel}/></> :
        <p>No highlights have been published for this month yet.</p>}
      {mode==='cms' && state==='ready' && albums.some(a=>a.month.slice(0,7)<current) && <aside className="month-archives"><h2>Previous months</h2><ul>
        {albums.filter(a=>a.month.slice(0,7)<current).map(a=><li key={a.id}><button aria-pressed={a.month.startsWith(month)} className="pill" onClick={()=>{setMonth(a.month.slice(0,7));setReel(null);}}>{monthLabel(a.month)}</button></li>)}
      </ul></aside>}
    </main>
    <ReelPlayerModal reel={mode==='error'?null:reel} onClose={()=>setReel(null)}/>
  </div>;
}
