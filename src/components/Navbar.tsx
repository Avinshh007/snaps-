import { ArrowUpRight } from 'lucide-react';
import { Logo } from './Logo';
export function Navbar({onOpenBooking}:{onOpenBooking:()=>void}) {
  return <header className="masthead"><div><a href="#home" aria-label="Snap Stories home"><Logo size="sm"/></a>
    <nav aria-label="Main navigation"><a className="pill" href="#contact">Contact us</a>
    <button className="pill primary" onClick={onOpenBooking}>Book now <ArrowUpRight/></button></nav></div></header>;
}
