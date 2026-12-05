import React, { useState } from 'react';
import { Quote } from 'lucide-react';
import { TESTIMONIALS } from '../data/mockData';
import { useBackgroundMusic } from '../hooks/useBackgroundMusic';
import type { TestimonialScreenshot } from './Testimonials/TestimonialCard';
import { TestimonialModal } from './Testimonials/TestimonialModal';

// Import Screenshot Review Images from Assets
import review1 from '../assets/testimonials/review1.png';
import review2 from '../assets/testimonials/review2.png';
import review3 from '../assets/testimonials/review3.png';
import review4 from '../assets/testimonials/review4.png';
import review5 from '../assets/testimonials/review5.png';

interface TestimonialsProps {
  onPlayVideoTestimonial: (title: string, clientName: string, avatar: string, thumbnail: string) => void;
}

// Screenshot Testimonial Data Set
const SCREENSHOT_TESTIMONIALS: TestimonialScreenshot[] = [
  {
    id: 'sc-1',
    image: review1,
    clientName: 'Bhargava Veduru & Team',
    eventType: 'Wedding Reel Edit',
    rating: 5,
    highlightText: 'Quality is too good as well as the editing... First client, first smile! So grateful!',
    platform: 'WhatsApp',
  },
  {
    id: 'sc-2',
    image: review2,
    clientName: 'Nihal & Ananya',
    eventType: 'Anniversary Special Reel',
    rating: 5,
    highlightText: 'Baboi ah clarity yekda... Super Bro... Pichi lepav!',
    platform: 'WhatsApp',
  },
  {
    id: 'sc-3',
    image: review3,
    clientName: 'Bhargav & Family',
    eventType: 'First Event Reel',
    rating: 5,
    highlightText: 'Super Bhargav... Excellent... Nak ela kavalanukunnano ala vachindi!',
    platform: 'WhatsApp',
  },
  {
    id: 'sc-4',
    image: review4,
    clientName: 'SnapStories Client',
    eventType: 'Event Reel Shoot',
    rating: 5,
    highlightText: 'Hard work pays off – another client crushing it with SnapStories! Chala satisfied!',
    platform: 'WhatsApp',
  },
  {
    id: 'sc-5',
    image: review5,
    clientName: 'Range Rover Event Client',
    eventType: 'Car & Event Shoot',
    rating: 5,
    highlightText: 'Super andi... Chla baga chasaru... Thank you so much for the lovely feedback!',
    platform: 'WhatsApp',
  },
];

export const Testimonials: React.FC<TestimonialsProps> = ({ onPlayVideoTestimonial }) => {
  // Modal & Audio state management
  const [modalOpen, setModalOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  // Background Music Hook (Soft romantic instrumental with 2s fade-in & fade-out)
  const { playMusic, stopMusic } = useBackgroundMusic();

  const [showAll,setShowAll] = useState(false);
  const handleOpenScreenshot = (index: number) => {
    setActiveIdx(index);
    setModalOpen(true);
    playMusic();
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    stopMusic();
  };

  const handleNext = () => {
    setActiveIdx((prev) => (prev + 1) % SCREENSHOT_TESTIMONIALS.length);
  };

  const handlePrev = () => {
    setActiveIdx((prev) => (prev - 1 + SCREENSHOT_TESTIMONIALS.length) % SCREENSHOT_TESTIMONIALS.length);
  };

  return (
    <section id="testimonials" className="section-wrap review-section"><p className="kicker">In their words</p>
      <h2>Stories from<br/><em>our clients.</em></h2>
      <div className="quote-grid">{TESTIMONIALS.map(t=><article key={t.id}><Quote aria-hidden="true"/><blockquote>{t.comment}</blockquote>
        <header><img loading="lazy" src={t.avatar} alt=""/><div><b>{t.clientName}</b><br/><small>{t.event} &middot; {t.city} &middot; {t.rating}/5</small></div></header>
        {t.hasVideo && t.videoThumbnail && <button onClick={()=>onPlayVideoTestimonial(t.event,t.clientName,t.avatar,t.videoThumbnail!)}>Watch review</button>}</article>)}
        {SCREENSHOT_TESTIMONIALS.slice(0,showAll?undefined:3).map((t,i)=><article key={t.id}><Quote aria-hidden="true"/><blockquote>{t.highlightText}</blockquote>
          <b>{t.clientName}</b><small>{t.eventType} &middot; {t.rating}/5</small><button onClick={()=>handleOpenScreenshot(i)}>Read original review</button></article>)}</div>
      <div className="actions"><button className="pill" onClick={()=>setShowAll(!showAll)}>{showAll?'Show fewer reviews':'See all reviews'}</button></div>
      {/* 3. Fullscreen Lightbox Modal with Background Music */}
      <TestimonialModal
        isOpen={modalOpen}
        currentIndex={activeIdx}
        testimonials={SCREENSHOT_TESTIMONIALS}
        onClose={handleCloseModal}
        onPrev={handlePrev}
        onNext={handleNext}
      />
    </section>
  );
};
