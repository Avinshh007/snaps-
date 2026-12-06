import type { EventLocation } from '../types';

export function hasLocationCoordinates(
  location: EventLocation | null | undefined,
): location is EventLocation & { latitude: number; longitude: number } {
  return Boolean(location &&
    typeof location.latitude === 'number' && typeof location.longitude === 'number' &&
    Number.isFinite(location.latitude) && Number.isFinite(location.longitude) &&
    Math.abs(location.latitude) <= 90 && Math.abs(location.longitude) <= 180);
}

export function venueMapUrl(query: string): string {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(Array.from(query, character => /^[\uD800-\uDFFF]$/.test(character) ? '\uFFFD' : character).join(''));
}
