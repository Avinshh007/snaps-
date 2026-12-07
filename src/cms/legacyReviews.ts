import type { TestimonialScreenshot } from '../components/Testimonials/TestimonialCard';
// Import Screenshot Review Images from Assets
import review1 from '../assets/testimonials/review1.png';
import review2 from '../assets/testimonials/review2.png';
import review3 from '../assets/testimonials/review3.png';
import review4 from '../assets/testimonials/review4.png';
import review5 from '../assets/testimonials/review5.png';

// Screenshot Testimonial Data Set
export const SCREENSHOT_TESTIMONIALS: TestimonialScreenshot[] = [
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
