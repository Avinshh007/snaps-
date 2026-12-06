import { useState, lazy, Suspense } from 'react';
import { MotionConfig } from 'motion/react';
import { ThemeProvider } from './context/ThemeContext';
import { CinematicBackground } from './components/background/CinematicBackground';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { Gallery } from './components/Gallery';
import { Features } from './components/Features';
import { Promo, BookingIntro, type BookingSelection } from './components/BookingIntro';
import { CalendarDays, MessageCircle } from 'lucide-react';
import { Benefits, LuxuryBanner, WhyChooseUs } from './components/WhyChooseUs';
import { Packages } from './components/Packages';
import { BecomePartner } from './components/BecomePartner';
import { Testimonials } from './components/Testimonials';
import { FAQ } from './components/FAQ';
import { Footer } from './components/Footer';
import { ReelPlayerModal } from './components/ReelPlayerModal';
import { PublicContentProvider, usePublicContent } from './cms/PublicContent';
import type { GalleryItem } from './types';

const BookingSystem = lazy(()=>import('./components/BookingSystem').then(m=>({default:m.BookingSystem})));


const Admin = lazy(() => import('./cms/admin/Admin'));
const MonthlyGallery = lazy(() => import('./cms/MonthlyGallery'));
const Portfolio = lazy(() => import('./cms/MonthlyGallery').then(m => ({default:m.Portfolio})));

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const pending = <p role="status" className="loading-booking">Loading…</p>;
  if (path === '/admin') return <Suspense fallback={pending}><Admin/></Suspense>;
  return <PublicContentProvider><Suspense fallback={pending}>
    {path === '/monthly-gallery' ? <MonthlyGallery/> : <Home/>}
  </Suspense></PublicContentProvider>;
}

function Home() {
  const { settings } = usePublicContent();


  const [selection,setSelection] = useState<BookingSelection>({});
  const [open,setOpen] = useState(false);
  const [started,setStarted] = useState(false);
  const [reel,setReel] = useState<GalleryItem|null>(null);
  function book(next: BookingSelection = {}) {setSelection(next);setStarted(true);setOpen(true);}
  function navigate(id:string) {document.getElementById(id)?.scrollIntoView();}
  return <ThemeProvider><MotionConfig reducedMotion="user"><div className="story-site">
    {import.meta.env.VITE_CINEMATIC_BACKGROUND !== 'false' && <CinematicBackground/>}
    <a className="skip-link" href="#main">Skip to content</a>
    <Navbar onOpenBooking={()=>book()}/>
    <main id="main"><Hero onOpenBooking={()=>book()} onExploreCreators={()=>navigate('packages')}/>
    <Gallery modalOpen={Boolean(reel)||open} onOpenReelModal={setReel}/>
    <Suspense fallback={null}><Portfolio onOpenReel={setReel}/></Suspense>
    <Benefits onBook={city=>book({city})}/><Features/>
    <Packages onSelectPackageBooking={p=>book({category:p.category,packageName:p.title})}/>
    <LuxuryBanner onBook={p=>book({category:p.category,packageName:p.title})}/><WhyChooseUs/>
    <Testimonials onOpenReel={setReel}/><BecomePartner/><FAQ/><Promo/><BookingIntro onBook={book}/></main>
    <Footer onNavigate={navigate} onOpenBooking={()=>book()}/>
    <div className="quick-links"><button aria-label="Book now" onClick={()=>book()}><CalendarDays/><span>Book now</span></button>{settings.whatsappUrl && <a href={settings.whatsappUrl} aria-label="Chat on WhatsApp" target="_blank" rel="noreferrer"><MessageCircle/><span>Chat on WhatsApp</span></a>}</div>
    <ReelPlayerModal reel={reel} onClose={()=>setReel(null)}/>
    {started && <Suspense fallback={<p role="status" className="loading-booking">Opening booking…</p>}><BookingSystem isOpen={open} onClose={()=>setOpen(false)} preselectedCategory={selection.category} preselectedPackage={selection.packageName} preselectedCity={selection.city} preselectedDate={selection.date}/></Suspense>}
  </div></MotionConfig></ThemeProvider>;
}
