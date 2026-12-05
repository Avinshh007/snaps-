import { ArrowDown, ArrowUpRight } from 'lucide-react';

interface HeroProps {
  onOpenBooking: () => void;
  onExploreCreators: () => void;
}

export function Hero({ onOpenBooking, onExploreCreators }: HeroProps) {
  return <section id="home" className="story-hero">
    <p className="kicker">Event reel creators</p>
    <h1>Your moments deserve<br/><em>extraordinary reels.</em></h1>
    <p className="hero-copy">Book a reel creator for your wedding, celebration or brand shoot. Choose your coverage and share your plans with Snap Stories.</p>
    <div className="actions"><button className="pill primary" onClick={onOpenBooking}>Book now <ArrowUpRight/></button>
      <button className="pill" onClick={onExploreCreators}>View packages <ArrowDown/></button></div>
  </section>;
}
