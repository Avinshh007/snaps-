import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { EventCategory, TimeSlotId, Booking, EventLocation } from '../types';
import { TIME_SLOTS } from '../data/mockData';
import { priceLabel, usePublicContent } from '../cms/PublicContent';
import { EventLocationPicker } from './EventLocationPicker';
import { hasLocationCoordinates } from '../services/venueLocation';
import { WhatsAppService } from '../services/whatsappService';
import { generateBookingId } from '../services/invoiceService';
import { earliestBookingDate, isFutureBookingDate } from '../services/bookingDate';
import {
  X,
  CheckCircle2,
  Calendar as CalendarIcon,
  MapPin,
  Clock,
  User,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  PartyPopper,
  AlertCircle,
  MessageSquare,
  Send,
  ExternalLink,
  Users,
  FileText,
  Download,
  Phone,
} from 'lucide-react';

interface BookingSystemProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedDate?: string;
  preselectedSlot?: TimeSlotId;
  preselectedCategory?: EventCategory;
  preselectedPackage?: string;
  preselectedCity?: string;
}

export const BookingSystem: React.FC<BookingSystemProps> = ({
  isOpen,
  onClose,
  preselectedDate,
  preselectedSlot = 'evening',
  preselectedCategory,
  preselectedPackage, preselectedCity,
}) => {


  const {packages,settings,mode,eventCategories}=usePublicContent();
  const initialEvent = (preselectedCategory && eventCategories.includes(preselectedCategory) ? preselectedCategory : eventCategories.includes('Wedding') ? 'Wedding' : eventCategories[0]) ?? 'Wedding';
  const packageFor = (category:EventCategory, title?:string) => {
    const options=packages.filter(p=>p.category===category);
    return options.find(p=>p.title===title) ?? options.find(p=>p.title==='4 Hours Express') ?? options[0];
  };

  // 6 Steps:
  // 1: Event Type & Duration
  // 2: Date & Slot
  // 3: Customer Contact Details
  // 4: Event Location (Google Maps)
  // 5: Booking Summary & WhatsApp Confirmation
  // 6: Confirmation Ticket Pass
  const [step, setStep] = useState<number>(1);

  // Form states
  const [eventType, setEventType] = useState<EventCategory>(initialEvent);
  const [duration, setDuration] = useState<string>(()=>packageFor(initialEvent,preselectedPackage)?.title??'');
  const [date, setDate] = useState<string>(() => isFutureBookingDate(preselectedDate) ? preselectedDate : "");
  const [timeSlot, setTimeSlot] = useState<TimeSlotId>(preselectedSlot);

  useEffect(() => {
    if (isOpen) {
      setEventType(initialEvent); setStep(1); setDuration(packageFor(initialEvent,preselectedPackage)?.title ?? '');
      if (preselectedCity) {setCity(preselectedCity); setEventLocation(null);}
      if (completedBooking) {setGuestsCount('');setCity(preselectedCity || '');setCompletedBooking(null);setStep(1);setCustomerName("");setCustomerPhone("");setCustomerEmail("");setAdditionalNotes("");setEventLocation(null);setTermsAccepted(false);}
      setDate(isFutureBookingDate(preselectedDate) ? preselectedDate : "");
      setValidationError(null);
    }
  }, [isOpen, preselectedCategory, preselectedPackage, preselectedCity, preselectedDate]);

  // Customer Details
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [guestsCount, setGuestsCount] = useState<string>('');
  const [additionalNotes, setAdditionalNotes] = useState<string>('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [city,setCity] = useState(preselectedCity || '');
  // Location state
  const [eventLocation, setEventLocation] = useState<EventLocation | null>(null);

  // Validation Error State
  const [validationError, setValidationError] = useState<string | null>(null);
  const [completedBooking, setCompletedBooking] = useState<Booking | null>(null);

  useEffect(()=>{
    if(!isOpen || step!==1 || packages.some(p=>p.category===eventType && p.title===duration))return;
    const next=eventCategories.includes(eventType)?eventType:initialEvent;
    setEventType(next);
    setDuration(packageFor(next)?.title??'');
  },[isOpen,step,eventType,duration,packages,initialEvent]);
  const selectedPackage=packages.find(p=>p.category===eventType && p.title===duration);
  const totalAmount=selectedPackage?.price ?? 0;
  function lowestPrice(category:EventCategory) {
    const prices=packages.filter(p=>p.category===category && p.price!==null).map(p=>p.price!);
    return prices.length ? Math.min(...prices) : null;
  }


  const handleNextStep = () => {
    setValidationError(null);

    if (step === 1 && !selectedPackage) {setValidationError('Select an available package to continue.');return;}
    if (step === 2 && !isFutureBookingDate(date)) {setValidationError("Choose a date from tomorrow onward.");return;}
    if (step === 3 && (!customerName.trim() || !/^\+?\d{10,15}$/.test(customerPhone.replace(/[ ()-]/g,"")) || (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)))) {setValidationError("Enter your name, a valid mobile number and a valid email if supplied.");return;}
    if (step === 3 && !termsAccepted) {setValidationError('Please accept the Terms & Conditions to continue.');return;}

    if (step === 4) {
      if (!eventLocation?.formattedAddress.trim()) {
        setValidationError('Enter your venue address or select a location.');
        return;
      }
      if (!eventLocation.confirmed) {
        setValidationError('Please click "Confirm Location" on the location card before proceeding.');
        return;
      }
    }

    if (step < 5) setStep(step + 1);
  };

  const handleBackStep = () => {
    setValidationError(null);
    if (step > 1) setStep(step - 1);
  };

  const handleConfirmWhatsAppBooking = () => {
    setValidationError(null);

    if (!termsAccepted) {setValidationError('Please accept the Terms & Conditions to continue.');setStep(3);return;}

    if (!settings.whatsapp) {setValidationError('The booking number is temporarily unavailable. Please try again later.');return;}
    if (!selectedPackage) {setValidationError('This package is no longer available. Choose another package.');setStep(1);return;}

    // Validation check
    if (!customerName.trim() || !customerPhone.trim()) {
      setValidationError('Please enter your Full Name and Mobile Number.');
      setStep(3);
      return;
    }

    if (!eventLocation?.formattedAddress.trim() || !eventLocation.confirmed) {
      setValidationError('Please select and confirm your shoot location before submitting.');
      setStep(4);
      return;
    }

    if (!isFutureBookingDate(date)) {setStep(2);setValidationError("Choose a date from tomorrow onward.");return;}
    const slotObj = TIME_SLOTS.find((s) => s.id === timeSlot);
    const slotLabel = slotObj?.label || 'Evening Prime';
    const timeRange = slotObj?.timeRange || '4:00 PM - 8:00 PM';
    const creatorName = 'Snap Stories 4K Team';

    // Create Booking object for local state display
    const newBookingObj: Booking = {
      id: `bk-${Date.now()}`,
      bookingNumber: generateBookingId(),
      customerName,
      customerEmail,
      customerPhone,
      creatorId: 'team-pro',
      creatorName,
      creatorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
      eventType,
      city: eventLocation.city || city,
      date,
      slot: timeSlot,
      slotLabel,
      timeRange,
      totalAmount,
      advancePaid: 0,
      balanceAmount: totalAmount,
      paymentMethod: 'UPI',
      paymentStatus: 'Pending',
      status: 'Request prepared',
      createdAt: new Date().toISOString().split('T')[0],
      deliverablesDueDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
      eventLocation,
      duration,
      guestsCount,
      notes: additionalNotes,
      termsAccepted,
    };

    // Open WhatsApp during the user's click gesture, before any asynchronous work.
    if (!WhatsAppService.sendBookingToAdmin(newBookingObj,settings.whatsapp)) {setValidationError("Allow WhatsApp to open, then try again.");return;}
    setCompletedBooking(newBookingObj);
    setStep(6);
  };

  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (isOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [isOpen]);
  return (
    <AnimatePresence>
      <dialog ref={dialog} className="booking-dialog" aria-label="Book a reel shoot" onCancel={onClose}>


        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="booking-dialog-panel relative w-full max-w-3xl bg-[#121212] border border-neutral-800 rounded-3xl overflow-hidden shadow-2xl z-10 my-auto text-white flex flex-col"
        >
          {/* Header */}
          <div className="p-5 shrink-0 border-b border-neutral-800 flex items-center justify-between bg-neutral-900/80">
            <div className="flex items-center space-x-2.5">
              <span className="bg-gradient-brand text-white text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Step {step} of 6
              </span>
              <h2 className="font-space font-bold text-base sm:text-lg text-white">
                {step === 1 && '1. Choose Event Type'}
                {step === 2 && '2. Choose Event Date & Time'}
                {step === 3 && '3. Customer Details'}
                {step === 4 && '4. Where is your event?'}
                {step === 5 && '5. Review Booking & Send'}
                {step === 6 && '6. Booking Request Prepared'}
              </h2>
            </div>

            <button
              aria-label="Close booking" onClick={onClose}
              className="p-2 rounded-full bg-black/60 hover:bg-black text-neutral-400 hover:text-white border border-neutral-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Progress Bar Indicator */}
          <div className="w-full h-1 shrink-0 bg-neutral-900">
            <div
              className="h-full bg-gradient-brand transition-all duration-300 shadow-[0_0_10px_var(--brand-orange)]"
              style={{ width: `${(step / 6) * 100}%` }}
            />
          </div>

          {/* Body Scrollable Area */}
          <div className="p-5 sm:p-6 min-h-0 overflow-y-auto overscroll-contain flex-1 space-y-6">
            {/* Validation Banner */}
            {validationError && (
              <div role="alert" className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/40 text-red-400 text-xs font-mono flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{validationError}</span>
              </div>
            )}

            {/* STEP 1: EVENT TYPE & DURATION */}
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h3 className="font-space font-bold text-sm text-white mb-1">
                    Select Your Event Category *
                  </h3>
                  <p className="text-xs text-neutral-400 font-inter">
                    Pick the special occasion you want our 4K Reel production crew to shoot.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {!eventCategories.length && <p role="status">{mode==='loading'?'Loading packages…':'Packages are temporarily unavailable.'}</p>}
                  {eventCategories.map((ev) => (
                    <button
                      key={ev}
                      type="button"
                      onClick={() => {setEventType(ev);setDuration(packageFor(ev)?.title??'');}}
                      className={`p-3.5 rounded-2xl border text-left transition flex flex-col justify-between h-24 ${eventType === ev
                        ? 'bg-gradient-brand text-white border-amber-400 font-bold shadow-[0_0_20px_rgba(255,59,0,0.4)]'
                        : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                        }`}
                    >
                      <PartyPopper className={`w-4 h-4 ${eventType === ev ? 'text-white' : 'text-amber-400'}`} />
                      <div>
                        <span className="font-space text-xs font-semibold block">{ev}</span>
                        <span className="text-[10px] font-mono opacity-80">
                          {lowestPrice(ev)===null?'Contact for price':'From '+priceLabel(lowestPrice(ev))}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Duration / Package option */}
                <div className="pt-4 border-t border-neutral-800 space-y-2">
                  <label className="text-xs font-mono uppercase text-amber-400 font-bold block">
                    Choose Coverage Duration / Package
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {packages.filter(p=>p.category===eventType).map(p=>({label:p.title,detail:p.duration,price:p.price,reelCount:p.reelCount})).map((pkg) => (
                      <button
                        key={pkg.label}
                        type="button"
                        onClick={() => setDuration(pkg.label)}
                        className={`p-3 rounded-2xl border text-left transition ${duration === pkg.label
                          ? 'bg-gradient-brand text-white border-amber-400 font-bold'
                          : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                          }`}
                      >
                        <div className="font-space text-xs font-bold">{pkg.label}</div>
                        <div className="text-[10px] text-neutral-400 mt-0.5">{pkg.detail}{mode==='cms' && pkg.reelCount!==null && <> · {pkg.reelCount} {pkg.reelCount===1?'reel':'reels'}</>}</div>{mode==='cms' && <div className="text-[10px]">{priceLabel(pkg.price)}</div>}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: CHOOSE DATE & TIME */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-space font-bold text-sm text-white mb-1">
                    Select Event Date & Time Slot *
                  </h3>
                  <p className="text-xs text-neutral-400 font-inter">
                    Choose when your event is scheduled.
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="booking-event-date" className="block text-xs font-mono uppercase text-amber-400 font-bold">
                    Event date
                  </label>
                  <input
                    id="booking-event-date" type="date" min={earliestBookingDate()} required
                    aria-describedby="booking-event-date-help" value={date}
                    onChange={event => {
                      setDate(event.target.value);
                      setValidationError(null);
                    }}
                    className="block w-full min-w-0 rounded-xl border border-neutral-700 bg-black px-3 py-3 text-base text-white [color-scheme:dark]"
                  />
                  <p id="booking-event-date-help" className="text-xs text-neutral-400">
                    Bookings start tomorrow.
                  </p>
                </div>

                {/* Time Slot Picker */}
                <div className="space-y-3">
                  <label className="text-xs font-mono uppercase text-amber-400 font-bold block">
                    Select Event Time Slot *
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setTimeSlot(slot.id)}
                        className={`p-4 rounded-2xl border text-left transition flex items-center justify-between ${timeSlot === slot.id
                          ? 'bg-gradient-brand text-white border-amber-400 font-bold shadow-[0_0_20px_rgba(255,59,0,0.4)]'
                          : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                          }`}
                      >
                        <div className="flex items-center space-x-3">
                          <Clock className={`w-5 h-5 ${timeSlot === slot.id ? 'text-white' : 'text-amber-400'}`} />
                          <div>
                            <div className="font-space text-xs font-bold">{slot.label}</div>
                            <div className="text-[11px] opacity-80">{slot.timeRange}</div>
                          </div>
                        </div>

                        <span className="text-[10px] font-mono uppercase bg-black/40 px-2 py-0.5 rounded-full">
                          OPEN
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: CUSTOMER DETAILS */}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h3 className="font-space font-bold text-sm text-white mb-1">
                    Customer & Event Contact Information
                  </h3>
                  <p className="text-xs text-neutral-400 font-inter">
                    Please share your details so our team can coordinate the reel shoot.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-mono text-neutral-300 block mb-1">
                      Full Name *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        aria-label="Full name" value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Rahul Kumar"
                        className="w-full bg-black/80 border border-neutral-800 rounded-2xl pl-9 pr-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-mono text-neutral-300 block mb-1">
                      Mobile Number (WhatsApp) *
                    </label>
                    <input
                      type="text"
                      required
                      aria-label="Mobile number" value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="e.g. +91 8247432669"
                      className="w-full bg-black/80 border border-neutral-800 rounded-2xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-mono text-neutral-400 block mb-1">
                      Email Address (Optional)
                    </label>
                    <input
                      type="email"
                      aria-label="Email address" value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="rahul@example.com"
                      className="w-full bg-black/80 border border-neutral-800 rounded-2xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-mono text-neutral-400 block mb-1 flex items-center space-x-1">
                      <Users className="w-3.5 h-3.5 text-amber-400" />
                      <span>Number of Guests (Optional)</span>
                    </label>
                    <input
                      type="text"
                      aria-label="Number of guests" value={guestsCount}
                      onChange={(e) => setGuestsCount(e.target.value)}
                      placeholder="e.g. 150 Guests"
                      className="w-full bg-black/80 border border-neutral-800 rounded-2xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-mono text-neutral-400 block mb-1 flex items-center space-x-1">
                    <FileText className="w-3.5 h-3.5 text-amber-400" />
                    <span>Additional Requirements / Notes</span>
                  </label>
                  <textarea
                    rows={3}
                    aria-label="Additional notes" value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder="Specify special songs, bride/groom entry, drone footage requests, or lighting notes..."
                    className="w-full bg-black/80 border border-neutral-800 rounded-2xl p-3 text-xs text-white focus:outline-none focus:border-amber-500 font-inter resize-none"
                  />
                </div>

                <section className="rounded-2xl border border-orange-500/40 bg-orange-500/[0.07] p-4 sm:p-5 space-y-3" aria-labelledby="booking-terms-heading">
                  <h3 id="booking-terms-heading" className="font-space font-bold text-sm text-white">Important Terms &amp; Conditions</h3>
                  <ul className="space-y-2 text-xs sm:text-sm leading-relaxed text-neutral-200">
                    <li className="flex gap-2"><span aria-hidden="true" className="text-orange-400 shrink-0">★</span><span>For event coverage exceeding 4 hours, an additional charge of ₹500 per extra hour will apply.</span></li>
                    <li className="flex gap-2"><span aria-hidden="true" className="text-orange-400 shrink-0">★</span><span>Reels will be posted only after full payment has been received.</span></li>
                  </ul>
                  <label className="flex items-start gap-3 pt-2 border-t border-orange-500/20 text-xs sm:text-sm leading-relaxed text-neutral-100 cursor-pointer">
                    <input type="checkbox" checked={termsAccepted} onChange={(e) => {setTermsAccepted(e.target.checked);setValidationError(null);}} className="mt-0.5 h-4 w-4 shrink-0 accent-orange-500" />
                    <span>I have read and agree to the above Terms &amp; Conditions. <span className="text-orange-400">*</span></span>
                  </label>
                  {!termsAccepted && customerName.trim() && /^\+?\d{10,15}$/.test(customerPhone.replace(/[ ()-]/g,"")) && (!customerEmail || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) && <p className="text-xs text-orange-300" role="status">Please accept the Terms &amp; Conditions to continue.</p>}
                </section>
              </div>
            )}

            {/* STEP 4: EVENT LOCATION (GOOGLE MAPS) */}
            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-space font-bold text-sm text-white mb-1">
                    Where is your event? *
                  </h3>
                  <p className="text-xs text-neutral-400 font-inter">
                    Enter your venue address, or use search, GPS or a map pin to help find it.
                  </p>
                </div>

                <EventLocationPicker initialCity={city}
                  location={eventLocation}
                  onChangeLocation={(loc) => setEventLocation(loc)}
                  onConfirmLocation={() => {
                    if (eventLocation) {
                      setEventLocation({ ...eventLocation, confirmed: true });
                    }
                  }}
                />
              </div>
            )}

            {/* STEP 5: REVIEW BOOKING & WHATSAPP CHECKOUT */}
            {step === 5 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-space font-bold text-sm text-white mb-1">
                    Review Booking & Submit via WhatsApp
                  </h3>
                  <p className="text-xs text-neutral-400 font-inter">
                    Verify your booking details before sending directly to our WhatsApp booking desk.
                  </p>
                </div>

                {/* Summary Card */}
                <div className="glass-card p-5 rounded-3xl border border-neutral-800 space-y-3 bg-neutral-900/90">
                  <div className="flex justify-between items-center pb-3 border-b border-neutral-800">
                    <div>
                      <span className="text-[10px] font-mono text-neutral-400 uppercase">Event Coverage</span>
                      <h4 className="font-space font-bold text-base text-amber-400">{eventType} Reel Shoot</h4>
                    </div>
                    <span className="bg-amber-500/20 text-amber-300 font-mono text-xs font-bold px-3 py-1 rounded-full border border-amber-500/40">
                      {priceLabel(selectedPackage?.price ?? null)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                    <div>
                      <span className="text-neutral-400 font-mono text-[10px]">CUSTOMER NAME:</span>
                      <div className="font-bold text-white">{customerName}</div>
                    </div>
                    <div>
                      <span className="text-neutral-400 font-mono text-[10px]">MOBILE NUMBER:</span>
                      <div className="font-bold text-white">{customerPhone}</div>
                    </div>
                    <div>
                      <span className="text-neutral-400 font-mono text-[10px]">EVENT DATE & TIME:</span>
                      <div className="font-bold text-white">{date} ({timeSlot})</div>
                    </div>
                    <div>
                      <span className="text-neutral-400 font-mono text-[10px]">PACKAGE / COVERAGE:</span>
                      <div className="font-bold text-white">{duration}</div>
                    </div>
                  </div>
                  {termsAccepted && <div className="pt-3 border-t border-neutral-800 text-xs"><span className="text-neutral-400 font-mono">Terms &amp; Conditions:</span> <span className="font-bold text-emerald-400">Accepted ✓</span></div>}

                  {eventLocation && (
                    <div className="pt-3 border-t border-neutral-800 space-y-2 text-xs">
                      <p>{[customerEmail,guestsCount,additionalNotes].filter(Boolean).join(" ? ")}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-neutral-400 font-mono text-[10px] uppercase">📍 Shoot Location:</span>
                        {hasLocationCoordinates(eventLocation) && (
                          <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border border-emerald-500/40">
                            ✔ LOCATION PIN INCLUDED
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-white text-sm">{eventLocation.venueName || 'Selected Venue'}</div>
                      <div className="break-words text-neutral-300 text-xs font-inter">{eventLocation.formattedAddress}</div>
                      <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-amber-400 gap-2 pt-1 border-t border-neutral-800/80">
                        {hasLocationCoordinates(eventLocation) && <span>Lat: {eventLocation.latitude.toFixed(6)}, Lng: {eventLocation.longitude.toFixed(6)}</span>}
                        <a
                          href={eventLocation.googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-amber-400 hover:underline flex items-center space-x-1 font-bold"
                        >
                          <span>Open in Google Maps</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  )}
                </div>



                <p className="text-[11px] text-neutral-400 text-center font-inter">
                  Continue opens WhatsApp with your booking details filled in. Tap Send in WhatsApp to submit your request.
                </p>
              </div>
            )}

            {/* STEP 6: BOOKING REQUEST PREPARED */}
            {step === 6 && completedBooking && (
              <div className="text-center space-y-6">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500 text-emerald-400 flex items-center justify-center mx-auto glow-orange">
                  <MessageSquare className="w-8 h-8 text-emerald-400" />
                </div>

                <div className="space-y-2">
                  <span className="bg-emerald-500/20 text-emerald-400 font-mono text-xs px-3.5 py-1 rounded-full border border-emerald-500/40 uppercase font-bold">
                    Booking request prepared
                  </span>
                  <h3 className="font-bebas text-3xl sm:text-4xl text-white mt-2">
                    Thank You, {completedBooking.customerName}!
                  </h3>
                  <p className="text-sm text-neutral-300 font-inter max-w-lg mx-auto leading-relaxed">
                    Booking request prepared. Tap Send in WhatsApp to deliver it to our team.
                  </p>
                  <p className="text-xs font-mono text-amber-400 pt-1">
                    Booking Reference: <span className="font-bold text-white bg-neutral-900 px-2.5 py-1 rounded-lg border border-neutral-800">{completedBooking.bookingNumber}</span>
                  </p>
                </div>

                {/* Booking Summary Card */}
                <div className="glass-card p-6 rounded-3xl border border-neutral-800 text-left space-y-3">
                  <div className="flex justify-between items-center text-xs pb-3 border-b border-neutral-800">
                    <span className="text-neutral-400">Customer Details</span>
                    <span className="font-bold text-white">{completedBooking.customerName} ({completedBooking.customerPhone})</span>
                  </div>

                  <div className="flex justify-between items-center text-xs pb-3 border-b border-neutral-800">
                    <span className="text-neutral-400">Event & Schedule</span>
                    <span className="font-bold text-amber-400">
                      {completedBooking.eventType} - {completedBooking.date} ({completedBooking.slotLabel})
                    </span>
                  </div>

                  {completedBooking.eventLocation && (
                    <div className="flex justify-between items-center text-xs pb-3 border-b border-neutral-800">
                      <span className="text-neutral-400">Shoot Location</span>
                      <a
                        href={completedBooking.eventLocation.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-amber-400 hover:underline flex items-center space-x-1"
                      >
                        <span>{completedBooking.eventLocation.venueName || 'View on Google Maps'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}

                  {completedBooking.notes && (
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-neutral-400">Special Notes</span>
                      <span className="text-neutral-300 font-inter">{completedBooking.notes}</span>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={!settings.phone} onClick={()=>{if(settings.phone)WhatsAppService.callAdmin(settings.phone);}}
                    className="py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-space font-bold text-xs uppercase tracking-wider transition flex items-center justify-center space-x-1.5 shadow-lg"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call Snap Stories</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {if (completedBooking.termsAccepted && settings.whatsapp) WhatsAppService.sendBookingToAdmin(completedBooking,settings.whatsapp);}}
                    className="py-3 px-3 rounded-2xl bg-emerald-700 hover:bg-emerald-600 text-white font-space font-bold text-xs uppercase tracking-wider transition flex items-center justify-center space-x-1.5 shadow-lg"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Send via WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="py-3 px-3 rounded-2xl bg-gradient-brand text-white font-space font-bold text-xs uppercase tracking-wider shadow-lg hover:brightness-110 transition flex items-center justify-center space-x-1.5"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Return to Home</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Navigation Buttons (Steps 1 to 5) */}
          {step < 6 && (
            <div className="booking-dialog-footer shrink-0 border-t border-neutral-800 bg-neutral-900 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleBackStep}
                disabled={step === 1}
                className="min-h-11 px-5 py-2.5 rounded-full border border-neutral-700 text-xs font-semibold text-neutral-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center space-x-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              {step < 5 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  disabled={(step === 2 && !isFutureBookingDate(date)) || (step === 3 && (!termsAccepted || !customerName.trim() || !/^\+?\d{10,15}$/.test(customerPhone.replace(/[ ()-]/g,"")) || (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)))) || (step === 4 && (!eventLocation?.formattedAddress.trim() || !eventLocation.confirmed))}
                  className="min-h-11 px-6 py-2.5 rounded-full bg-gradient-brand text-white text-xs font-bold font-space uppercase tracking-wider shadow-lg hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center space-x-2"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmWhatsAppBooking}
                  className="px-6 py-2.5 rounded-full bg-emerald-600 text-white text-xs font-bold font-space uppercase tracking-wider shadow-lg hover:bg-emerald-500 transition flex items-center space-x-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Continue</span>
                </button>
              )}
            </div>
          )}
        </motion.div>
      </dialog>
    </AnimatePresence>
  );
};
