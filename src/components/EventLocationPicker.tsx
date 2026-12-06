import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { APIProvider, Map, AdvancedMarker, Marker, Pin, useMap } from '@vis.gl/react-google-maps';
import { AlertCircle, CheckCircle2, ExternalLink, MapPin, Navigation, Search } from 'lucide-react';
import type { EventLocation } from '../types';
import { hasLocationCoordinates, venueMapUrl } from '../services/venueLocation';

const API_KEY = process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  import.meta.env.VITE_GOOGLE_MAPS_PLATFORM_KEY || '';
const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || '';
const hasMapKey = Boolean(API_KEY && API_KEY !== 'YOUR_API_KEY');
const defaultCenter = { lat: 17.4325, lng: 78.4071 };
const VenuePinMap = lazy(() => import('./VenuePinMap'));

type Point = { lat: number; lng: number };
type VenueResult = Point & { id: string; name: string; address: string };

interface EventLocationPickerProps {
  initialCity?: string;
  location: EventLocation | null;
  onChangeLocation: (loc: EventLocation | null) => void;
  onConfirmLocation: () => void;
}

function MapRecenter({ point, zoom }: { point: Point; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (map && point) {
      map.panTo(point);
      map.setZoom(zoom);
    }
  }, [map, point.lat, point.lng, zoom]);
  return null;
}

function validPoint(point: Point): boolean {
  return Number.isFinite(point.lat) && Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
}

async function getOsmJson(path: string, params: Record<string, string>, signal: AbortSignal) {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/${path}?${new URLSearchParams({ format: 'json', ...params })}`,
    { signal },
  );
  if (!response.ok) throw new Error(`Address lookup returned ${response.status}`);
  return response.json();
}

async function searchVenues(query: string, signal: AbortSignal): Promise<VenueResult[]> {
  const maps = window.google?.maps;
  if (maps?.Geocoder) {
    try {
      const { results } = await new maps.Geocoder().geocode({
        address: query, componentRestrictions: { country: 'IN' },
      });
      const matches = results.map(result => ({
        id: result.place_id,
        name: result.formatted_address.split(',')[0],
        address: result.formatted_address,
        lat: result.geometry.location.lat(),
        lng: result.geometry.location.lng(),
      })).filter(validPoint);
      if (matches.length) return matches;
    } catch {
      // The address form remains usable if neither provider is available.
    }
  }
  const results: unknown = await getOsmJson('search', { q: query, limit: '5', countrycodes: 'in' }, signal);
  if (!Array.isArray(results)) throw new Error('Invalid address results');
  return results.flatMap(item => {
    if (typeof item?.display_name !== 'string' || !item.display_name.trim()) return [];
    const result = {
      id: String(item.place_id), name: item.name || item.display_name.split(',')[0],
      address: item.display_name, lat: Number.parseFloat(item.lat), lng: Number.parseFloat(item.lon),
    };
    return validPoint(result) ? [result] : [];
  });
}

export function EventLocationPicker({
  initialCity = '', location, onChangeLocation, onConfirmLocation,
}: EventLocationPickerProps) {
  const [address, setAddress] = useState(hasLocationCoordinates(location) ? '' : location?.formattedAddress ?? '');
  const [query, setQuery] = useState('');
  const [coordinates, setCoordinates] = useState('');
  const [coordinateError, setCoordinateError] = useState('');
  const [results, setResults] = useState<VenueResult[]>([]);
  const [searchMessage, setSearchMessage] = useState('');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsMessage, setGpsMessage] = useState('');
  const [mapError, setMapError] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinStart, setPinStart] = useState({ point: defaultCenter, zoom: 11 });
  const [mapCenter, setMapCenter] = useState<Point>(defaultCenter);
  const [pinDraft, setPinDraft] = useState<Point | null>(null);
  const [pinMessage, setPinMessage] = useState('');
  const pinRequest = useRef(0);
  const selectionVersion = useRef(0);
  const searchController = useRef<AbortController | null>(null);
  const reverseController = useRef<AbortController | null>(null);
  const manualInput = useRef<HTMLTextAreaElement>(null);
  const point = hasLocationCoordinates(location) ? { lat: location.latitude, lng: location.longitude } : null;

  useEffect(() => () => {
    selectionVersion.current++;
    pinRequest.current++;
    const pendingSearch = searchController.current;
    searchController.current = null;
    pendingSearch?.abort();
    reverseController.current?.abort();
  }, []);

  function cancelLocationLookup() {
    selectionVersion.current++;
    reverseController.current?.abort();
    setLocating(false);
    setGpsMessage('');
  }

  function selectPoint(point: Point, venueName: string, formattedAddress: string, accuracy?: number, confirmed = false) {
    onChangeLocation({
      venueName, formattedAddress, latitude: point.lat, longitude: point.lng,
      googleMapsUrl: venueMapUrl(`${point.lat},${point.lng}`), city: initialCity,
      confirmed, accuracy,
    });
  }

  async function runSearch() {
    const term = query.trim();
    if (term.length < 3 || searching) return;
    searchController.current?.abort();
    const controller = new AbortController();
    searchController.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 7000);
    setResults([]);
    setSearchMessage('');
    setSearching(true);
    try {
      const aborted = new Promise<never>((_, reject) => controller.signal.addEventListener('abort', () => reject(new Error('Search cancelled')), { once: true }));
      const matches = await Promise.race([searchVenues(term, controller.signal), aborted]);
      if (searchController.current !== controller) return;
      setResults(matches);
      setSearchMessage(matches.length ? '' : 'No venues found. Try another search or enter your address above.');
    } catch {
      if (searchController.current === controller) setSearchMessage('Address search is unavailable right now. Enter your venue address above to continue.');
    } finally {
      window.clearTimeout(timer);
      if (searchController.current === controller) setSearching(false);
    }
  }

  function useAddress() {
    const formattedAddress = address.trim().replace(/\s+/g, ' ');
    if (!formattedAddress) return;
    cancelLocationLookup();
    closePinPicker();
    onChangeLocation({
      formattedAddress, googleMapsUrl: venueMapUrl(formattedAddress), confirmed: true,
    });
  }

  function useGps() {
    cancelLocationLookup();
    if (!navigator.geolocation) {
      setGpsMessage('GPS is unavailable. You can enter your venue address instead.');
      return;
    }
    const version = selectionVersion.current;
    setLocating(true);
    setGpsMessage('Finding your current location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (selectionVersion.current !== version) return;
        const p = { lat: coords.latitude, lng: coords.longitude };
        if (!validPoint(p)) {
          setLocating(false);
          setGpsMessage('GPS couldn’t find your location. You can enter your venue address instead.');
          return;
        }
        selectPoint(p, 'Current location', `Coordinates: ${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`, Math.round(coords.accuracy));
        setLocating(false);
        setGpsMessage('GPS pin found. Confirm it if this is your venue.');
        // The pin is usable immediately, even if reverse geocoding times out.
        const controller = new AbortController();
        reverseController.current = controller;
        const timer = window.setTimeout(() => controller.abort(), 5000);
        getOsmJson('reverse', { lat: String(p.lat), lon: String(p.lng) }, controller.signal)
          .then(data => {
            if (selectionVersion.current === version && typeof data?.display_name === 'string' && data.display_name.trim()) {
              selectPoint(p, data.display_name.split(',')[0], data.display_name, Math.round(coords.accuracy));
            }
          }).catch(() => {}).finally(() => window.clearTimeout(timer));
      },
      error => {
        if (selectionVersion.current !== version) return;
        setLocating(false);
        setGpsMessage(error.code === 1
          ? 'Location permission was denied. You can enter your venue address instead.'
          : 'GPS couldn’t find your location. You can enter your venue address instead.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  function chooseMapPin(p: Point) {
    if (!validPoint(p)) return;
    cancelLocationLookup();
    selectPoint(p, 'Map pin', `Coordinates: ${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`);
  }

  function closePinPicker() {
    pinRequest.current++;
    setPinOpen(false);
  }

  function centerOnCurrentLocation() {
    const request = ++pinRequest.current;
    if (!navigator.geolocation) {
      setPinMessage('GPS is unavailable. You can move the map to your venue.');
      return;
    }
    setPinMessage('Finding your current location…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request !== pinRequest.current) return;
      const start = { lat: coords.latitude, lng: coords.longitude };
      if (!validPoint(start)) {
        setPinMessage('GPS couldn’t find your location. You can move the map to your venue.');
        return;
      }
      setPinStart({ point: start, zoom: 16 });
      setMapCenter(start);
      setPinMessage('Map centered near you. Move to the venue, then tap or drop the pin.');
    }, () => {
      if (request === pinRequest.current) {
        setPinMessage('GPS wasn’t available. You can still move the map to your venue or type its address.');
      }
    }, { enableHighAccuracy: true, timeout: 7000, maximumAge: 30000 });
  }

  function openPinPicker() {
    cancelLocationLookup();
    const start = point ?? defaultCenter;
    setPinStart({ point: start, zoom: point ? 16 : 11 });
    setMapCenter(start);
    setPinDraft(point);
    setPinMessage('');
    setPinOpen(true);
    if (!point) centerOnCurrentLocation();
  }

  function pickDraft(p: Point) {
    if (!validPoint(p)) return;
    pinRequest.current++;
    setPinDraft(p);
    setPinMessage('Pin placed. Drag it to adjust, or choose Use this pin.');
  }

  function useDraftPin() {
    if (!pinDraft) return;
    cancelLocationLookup();
    selectPoint(pinDraft, 'Dropped venue pin', `Coordinates: ${pinDraft.lat.toFixed(6)}, ${pinDraft.lng.toFixed(6)}`, undefined, true);
    closePinPicker();
  }

  return <div className="space-y-4">
    <button type="button" aria-expanded={pinOpen} aria-controls={pinOpen ? 'venue-pin-picker' : undefined}
      className="pill primary" onClick={pinOpen ? closePinPicker : openPinPicker}>
      <MapPin size={16} /> {pinOpen ? 'Close map' : 'Drop a pin'}
    </button>
    {pinOpen && <section id="venue-pin-picker" aria-label="Choose a venue pin" className="space-y-3 rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3">
      <p className="text-sm text-white">Tap the venue on the map, or drag the pin to move it. Your current location only sets the starting view.</p>
      <div className="relative h-[min(45dvh,22rem)] min-h-48 overflow-hidden rounded-xl border border-neutral-700">
        {hasMapKey && !mapError ? (
          <APIProvider apiKey={API_KEY} onError={() => setMapError(true)}>
            <Map defaultCenter={pinStart.point} defaultZoom={pinStart.zoom} mapId={MAP_ID || undefined}
              gestureHandling="greedy"
              onCenterChanged={event => setMapCenter(event.detail.center)}
              onClick={event => { if (event.detail.latLng) pickDraft(event.detail.latLng); }}>
              <MapRecenter point={pinStart.point} zoom={pinStart.zoom} />
              {pinDraft && MAP_ID && <AdvancedMarker position={pinDraft} draggable onDragEnd={event => {
                if (event.latLng) pickDraft({ lat: event.latLng.lat(), lng: event.latLng.lng() });
              }}><Pin /></AdvancedMarker>}
              {pinDraft && !MAP_ID && <Marker position={pinDraft} draggable onDragEnd={event => {
                if (event.latLng) pickDraft({ lat: event.latLng.lat(), lng: event.latLng.lng() });
              }} />}
            </Map>
          </APIProvider>
        ) : (
          <Suspense fallback={<p role="status" className="p-3 text-sm text-neutral-300">Loading map…</p>}>
            <VenuePinMap start={pinStart.point} zoom={pinStart.zoom} draft={pinDraft} onPick={pickDraft} onCenterChange={setMapCenter} />
          </Suspense>
        )}
        {!pinDraft && <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/80 p-1 text-white"><MapPin size={18} /></span>}
      </div>
      {pinMessage && <p role="status" className="text-sm text-neutral-300">{pinMessage}</p>}
      {pinDraft && <p className="text-xs text-neutral-300">Selected pin: {pinDraft.lat.toFixed(6)}, {pinDraft.lng.toFixed(6)}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="pill" onClick={centerOnCurrentLocation}>
          <Navigation size={16} /> Center near me
        </button>
        <button type="button" className="pill" onClick={() => pickDraft(mapCenter)}>Place pin at center</button>
        <button type="button" className="pill primary" onClick={useDraftPin} disabled={!pinDraft}>Use this pin</button>
      </div>
    </section>}
    <div className="space-y-2 rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4">
      <label htmlFor="venue-address" className="block font-bold text-sm text-white">Venue address</label>
      <p id="venue-address-help" className="text-xs text-neutral-300">Include the venue name, street or landmark, and city. No location permission needed.</p>
      <textarea
        id="venue-address" ref={manualInput} rows={3} maxLength={160} value={address} aria-describedby="venue-address-help"
        placeholder="e.g. Venue name, street, city"
        onChange={event => {
          setAddress(event.target.value);
          if (location && !point) onChangeLocation(null);
        }}
        className="block w-full rounded-xl border border-neutral-700 bg-black p-3 text-base text-white"
      />
      <button type="button" className="pill primary" onClick={useAddress} disabled={!address.trim()}>
        <MapPin size={16} /> Use this address
      </button>
    </div>

    <details className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4">
      <summary className="cursor-pointer font-bold text-sm text-white">Search for a venue or use GPS</summary>
      <div className="mt-4 space-y-3">
        <label htmlFor="venue-search" className="block text-xs font-bold text-white">Search for a venue</label>
        <div className="flex flex-wrap items-center gap-2">
          <input id="venue-search" value={query} placeholder="Venue name, street or city"
            onChange={event => {
              const previous = searchController.current;
              searchController.current = null;
              previous?.abort();
              setQuery(event.target.value);
              setResults([]);
              setSearchMessage('');
              setSearching(false);
            }}
            onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void runSearch(); } }}
            className="min-w-0 flex-1 rounded-xl border border-neutral-700 bg-black p-3 text-base text-white"
          />
          <button type="button" className="pill" onClick={runSearch} disabled={searching || query.trim().length < 3}>
            <Search size={16} /> {searching ? 'Searching…' : 'Search'}
          </button>
        </div>
        {searchMessage && <p role="status" className="flex items-start gap-2 text-sm text-amber-300"><AlertCircle size={16} className="shrink-0" />{searchMessage}</p>}
        {results.length > 0 && <ul aria-label="Venue search results" className="space-y-2">
          {results.map(result => <li key={result.id}>
            <button type="button" onClick={() => {
              cancelLocationLookup();
              setResults([]);
              selectPoint(result, result.name, result.address);
            }} className="w-full rounded-xl border border-neutral-700 bg-black p-3 text-left text-sm text-white">{result.address}</button>
          </li>)}
        </ul>}

        <button type="button" className="pill" onClick={useGps} disabled={locating}>
          <Navigation size={16} /> Use Current Location
        </button>
        {gpsMessage && <p role="status" className="text-sm text-neutral-300">{gpsMessage}</p>}

        <div className="space-y-2">
          <label htmlFor="venue-coordinates" className="block text-xs font-bold text-white">Venue coordinates (optional)</label>
          <input id="venue-coordinates" value={coordinates} placeholder="Latitude, longitude"
            onChange={event => { setCoordinates(event.target.value); setCoordinateError(''); }}
            className="w-full rounded-xl border border-neutral-700 bg-black p-3 text-base text-white" />
          <button type="button" className="pill" disabled={!coordinates.trim()} onClick={() => {
            const parts = coordinates.split(',').map(part => part.trim());
            const p = { lat: Number(parts[0]), lng: Number(parts[1]) };
            if (parts.length !== 2 || parts.some(part => !part) || !validPoint(p)) {
              setCoordinateError('Enter valid latitude and longitude, separated by a comma.');
              return;
            }
            setCoordinateError('');
            chooseMapPin(p);
          }}>Use coordinates</button>
          {coordinateError && <p role="alert" className="text-sm text-amber-300">{coordinateError}</p>}
        </div>
      </div>
    </details>

    {location && <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-neutral-900 p-4">
      <h4 className="font-bold text-sm text-white">{location.confirmed ? 'Location confirmed' : 'Is this your venue?'}</h4>
      <p className="break-words text-sm text-white">{location.formattedAddress}</p>
      {point && <p className="text-xs text-neutral-300">{point.lat.toFixed(6)}, {point.lng.toFixed(6)}
        {location.accuracy ? ` (GPS accuracy ±${location.accuracy} m)` : ''}</p>}
      <a href={location.googleMapsUrl} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-sm text-amber-400">Open in Google Maps <ExternalLink size={14} /></a>
      <div className="flex flex-wrap gap-2">
        {!location.confirmed && <button type="button" className="pill primary" onClick={() => {
          cancelLocationLookup();
          onConfirmLocation();
        }}><CheckCircle2 size={16} /> Confirm Location</button>}
        <button type="button" className="pill" onClick={() => manualInput.current?.focus()}>Edit or enter address</button>
      </div>
    </div>}
  </div>;
}
