import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, X } from 'lucide-react';
import { usePublicContent } from '../cms/PublicContent';
import { creatorApplicationUrl } from '../services/creatorApplicationService';

export function CreatorApplicationModal({ onClose }: { onClose: () => void }) {
  const { settings } = usePublicContent();
  const dialog = useRef<HTMLDialogElement>(null);
  const reduce = useReducedMotion();
  const [prepared, setPrepared] = useState(false);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    for (const input of Array.from(form.querySelectorAll<HTMLInputElement>('input'))) {
      const value = input.value.trim();
      let error = '';
      if (input.required && !value) error = 'Please complete this field.';
      else if (input.name === 'mobile' && !/^\+?\d{10,15}$/.test(value.replace(/[ ()-]/g,''))) error = 'Enter a valid mobile number, including the country code if applicable.';
      else if (input.type === 'url' && value && !/^https?:\/\//i.test(value)) error = 'Enter a link starting with https:// or http://.';
      else if (input.name === 'instagram' && value && !/^(www\.)?instagram\.com$/i.test(new URL(value).hostname)) error = 'Enter an Instagram profile link.';
      else if (input.name === 'portfolio' && !value && !String(data.get('instagram')).trim()) error = 'Add an Instagram profile or a portfolio link.';
      if (error) { input.setCustomValidity(error); input.reportValidity(); return; }
    }
    if (!settings.whatsapp) return;
    window.open(creatorApplicationUrl(data, settings.whatsapp), '_blank', 'noopener,noreferrer');
    setPrepared(true);
  }
  return <dialog ref={dialog} className="creator-dialog" aria-labelledby="creator-title"
    onCancel={event => {event.preventDefault(); onClose();}}
    onClick={event => {if (event.target === event.currentTarget) onClose();}}>
    <motion.div className="creator-panel" initial={reduce ? false : {opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.2}}>
      <header><h2 id="creator-title">Creator application</h2><button autoFocus type="button" aria-label="Close application" onClick={onClose}><X/></button></header>
      <form onSubmit={apply} onInput={event => {
        const form = event.currentTarget;
        form.querySelectorAll('input').forEach(input => input.setCustomValidity(''));
        setPrepared(false);
      }}>
        <label>Full name<input name="name" autoComplete="name" required maxLength={90}/></label>
        <label>Mobile number<input name="mobile" type="tel" autoComplete="tel" required maxLength={24}/></label>
        <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={150}/></label>
        <label>City<input name="city" autoComplete="address-level2" required maxLength={80}/></label>
        <label>iPhone or camera model<input name="device" required maxLength={100}/></label>
        <label>Experience level<select name="experience" defaultValue="" required>
          <option value="" disabled>Select experience</option><option>Getting started</option><option>Experienced hobbyist</option><option>Professional creator</option>
        </select></label>
        <p className="creator-wide" id="creator-links">Include an Instagram profile or a reel sample.</p>
        <label>Instagram profile URL<input name="instagram" type="url" aria-describedby="creator-links" placeholder="https://www.instagram.com/…" maxLength={500}/></label>
        <label>Portfolio or reel sample URL<input name="portfolio" type="url" aria-describedby="creator-links" placeholder="https://…" maxLength={500}/></label>
        <label className="creator-wide">Availability<input name="availability" required maxLength={160} placeholder="e.g. Weekends in Hyderabad"/></label>
        <label className="creator-wide">Additional information (optional)<textarea name="notes" rows={2} maxLength={500}/></label>
        <button type="submit" disabled={!settings.whatsapp} className="pill primary">Open WhatsApp <ArrowUpRight size={16}/></button>
        {!settings.whatsapp && <p className="creator-wide" role="status">Applications are temporarily unavailable. Please try again later.</p>}
        {prepared && <p className="creator-wide" role="status">Your application is ready. Tap Send in WhatsApp to share it with Snap Stories.</p>}
      </form>
    </motion.div>
  </dialog>;
}
