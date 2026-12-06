import { ArrowUpRight } from 'lucide-react';
import { Logo } from './Logo';
export function Navbar({onOpenBooking,isSubpage=false}:{onOpenBooking:()=>void;isSubpage?:boolean}) {
  return <header className="masthead"><div><a href={isSubpage ? "/" : "#home"} aria-label="Snap Stories home"><Logo size="sm"/></a>
    <nav aria-label="Main navigation"><a className="pill monthly-link" href="/monthly-gallery" aria-current={isSubpage?'page':undefined}>Monthly Gallery</a><a className="pill" href={isSubpage ? "/#contact" : "#contact"}>Contact us</a>
    <button className="pill primary" onClick={onOpenBooking}>Book now <ArrowUpRight/></button></nav></div></header>;
}
