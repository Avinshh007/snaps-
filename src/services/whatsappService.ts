import { hasLocationCoordinates } from './venueLocation';
import type { Booking } from '../types';

const ADMIN_WHATSAPP_NUMBER = '918247432669';
const COMPANY_NAME = 'Snap Stories';
const MAX_MESSAGE_LENGTH = 1500;

function formatValue(value: string | number | undefined | null, fallback: string, maxLength: number): string {
  if (maxLength <= 0) return '';

  const text = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\*/g, '').trim() || fallback;
  if (text.length <= maxLength) return text;
  if (maxLength <= 3) return text.slice(0, maxLength);
  return `${text.slice(0, maxLength - 3)}...`;
}

/** Frontend-only WhatsApp integration. The customer must tap Send in WhatsApp. */
export class WhatsAppService {
  static readonly ADMIN_PHONE = '+91 8247432669';

  static buildAdminMessage(booking: Booking): string {
    const location = booking.eventLocation;
    const mapsUrl = location?.googleMapsUrl || (
      hasLocationCoordinates(location)
        ? `https://maps.google.com/?q=${location.latitude},${location.longitude}`
        : 'Not provided'
    );

    const time = [booking.slotLabel, booking.timeRange].filter(Boolean).join(' ');
    const lines = [
      `*NEW BOOKING REQUEST - ${COMPANY_NAME}*`,
      '',
      `*Booking ID:* ${formatValue(booking.bookingNumber, 'Not provided', 40)}`,
      `*Customer:* ${formatValue(booking.customerName, 'Not provided', 80)}`,
      `*Phone:* ${formatValue(booking.customerPhone, 'Not provided', 32)}`,
      `*Email:* ${formatValue(booking.customerEmail, 'Not provided', 100)}`,
      '',
      `*Event:* ${formatValue(booking.eventType, 'Not provided', 60)}`,
      `*Package:* ${formatValue(booking.duration, '4K Master Reel Coverage', 70)}`,
      `*Date:* ${formatValue(booking.date, 'Not provided', 20)}`,
      `*Time:* ${formatValue(time, 'Not provided', 60)}`,
      `*Guests:* ${formatValue(booking.guestsCount, 'Not provided', 32)}`,
      '',
      `*City:* ${formatValue(booking.city, "Not provided", 64)}`,
      `*Venue:* ${formatValue(location?.venueName, 'Selected Venue', 80)}`,
      `*Address:* ${formatValue(location?.formattedAddress, 'Selected Address', 160)}`,
      `*Google Maps:* ${mapsUrl.length <= 250 ? mapsUrl : 'Search the venue address above'}`,
    ];

    const termsSection = [
      '──────────────',
      '*TERMS & CONDITIONS*',
      '',
      '★ Additional ₹500 per hour after 4 hours of event coverage.',
      '',
      '★ Reels will be posted only after full payment has been received.',
      '',
      `✅ *Terms & Conditions Accepted: ${booking.termsAccepted === true ? 'YES' : 'NO'}*`,
      '──────────────',
    ].join('\n');
    const messageWithoutNotes = lines.join('\n');
    const notesLabel = '*Special Notes:* ';
    const availableNotesLength = Math.max(0, MAX_MESSAGE_LENGTH - messageWithoutNotes.length - termsSection.length - notesLabel.length - 2);
    const notes = formatValue(booking.notes, 'None', availableNotesLength);
    const bookingSection = `${messageWithoutNotes}\n${notesLabel}${notes}`;
    const availableBookingLength = Math.max(0, MAX_MESSAGE_LENGTH - termsSection.length - 2);
    const boundedBookingSection = bookingSection.length <= availableBookingLength
      ? bookingSection
      : bookingSection.slice(0, availableBookingLength);
    return `${boundedBookingSection}\n\n${termsSection}`;
  }

  static buildUrl(text: string, phone: string = ADMIN_WHATSAPP_NUMBER): string {
    const digits = phone.replace(/\D/g, '');
    if (!/^\d{8,15}$/.test(digits)) throw new Error('A valid WhatsApp phone number is required.');
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }

  /** Call synchronously from the confirm click so mobile browsers allow the WhatsApp window. */
  static sendBookingToAdmin(booking: Booking, phone?: string): boolean {
    if (booking.termsAccepted !== true) return false;
    try {
      const url = this.buildUrl(this.buildAdminMessage(booking), phone);
      const whatsappWindow = window.open(url, '_blank');
      if (whatsappWindow) whatsappWindow.opener = null;
      return Boolean(whatsappWindow);
    } catch (error) {
      console.warn('Could not open WhatsApp:', error);
      return false;
    }
  }

  static callAdmin(phone = WhatsAppService.ADMIN_PHONE): void {
    const normalized = phone.replace(/[^+\d]/g, '');
    if (/^\+?\d{8,15}$/.test(normalized)) window.open(`tel:${normalized}`);
  }
}
