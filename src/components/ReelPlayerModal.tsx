import { useEffect, useRef } from 'react';
import type { GalleryItem } from '../types';
import { X } from 'lucide-react';

export function ReelPlayerModal({reel, onClose}: {reel: GalleryItem | null; onClose: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if(reel) dialog.current?.showModal(); else dialog.current?.close(); }, [reel]);
  return <dialog ref={dialog} className="player" onCancel={onClose} onClick={e=>{if(e.target===dialog.current) onClose();}}>
    {reel && <><header><strong>{reel.title}</strong><button autoFocus aria-label="Close reel" onClick={onClose}><X/></button></header>
    {reel.videoUrl ? <video controls playsInline preload="metadata" src={reel.videoUrl} poster={reel.thumbnail}/> :
      reel.instagramUrl && <iframe title={reel.title} src={new URL('embed/', reel.instagramUrl.split('?')[0]).href} allow="autoplay; fullscreen" allowFullScreen/>}
    {reel.instagramUrl && <a href={reel.instagramUrl} target="_blank" rel="noreferrer">Watch on Instagram ↗</a>}</>}
  </dialog>;
}
