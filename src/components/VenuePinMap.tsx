import { useEffect, useRef, useState } from 'react';
import { icon, map as createMap, marker, tileLayer, type Map, type Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import pinImage from 'leaflet/dist/images/marker-icon.png';
import pinImageRetina from 'leaflet/dist/images/marker-icon-2x.png';
import pinShadow from 'leaflet/dist/images/marker-shadow.png';

type Point = { lat: number; lng: number };
type Props = {
  start: Point;
  zoom: number;
  draft: Point | null;
  onPick: (point: Point) => void;
  onCenterChange: (point: Point) => void;
};

const defaultTileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const markerIcon = icon({
  iconUrl: pinImage, iconRetinaUrl: pinImageRetina, shadowUrl: pinShadow,
  iconSize: [25, 41], iconAnchor: [12, 41], shadowSize: [41, 41],
});

export default function VenuePinMap({ start, zoom, draft, onPick, onCenterChange }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const activeMarker = useRef<Marker | null>(null);
  const pick = useRef(onPick);
  const centerChanged = useRef(onCenterChange);
  const [tilesUnavailable, setTilesUnavailable] = useState(false);

  useEffect(() => { pick.current = onPick; centerChanged.current = onCenterChange; }, [onPick, onCenterChange]);

  useEffect(() => {
    if (!container.current) return;
    const instance = createMap(container.current, { scrollWheelZoom: false, minZoom: 3, maxZoom: 19 });
    map.current = instance;
    const tiles = tileLayer(import.meta.env.VITE_VENUE_TILE_URL || defaultTileUrl, {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      referrerPolicy: 'strict-origin-when-cross-origin',
    });
    let loaded = false;
    tiles.on('tileload', () => { loaded = true; setTilesUnavailable(false); });
    tiles.on('loading', () => { loaded = false; });
    tiles.on('load', () => setTilesUnavailable(!loaded));
    tiles.addTo(instance);
    instance.on('click', event => pick.current(event.latlng.wrap()));
    instance.on('moveend', () => centerChanged.current(instance.getCenter().wrap()));
    return () => {
      instance.remove();
      map.current = null;
      activeMarker.current = null;
    };
  }, []);

  useEffect(() => {
    map.current?.setView(start, zoom, { animate: false });
  }, [start.lat, start.lng, zoom]);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    if (!draft) {
      activeMarker.current?.remove();
      activeMarker.current = null;
      return;
    }
    if (activeMarker.current) {
      activeMarker.current.setLatLng(draft);
      return;
    }
    const pin = marker(draft, { icon: markerIcon, draggable: true, alt: 'Venue pin' }).addTo(instance);
    pin.on('dragend', () => pick.current(pin.getLatLng().wrap()));
    activeMarker.current = pin;
  }, [draft?.lat, draft?.lng]);

  return <>
    <div ref={container} aria-label="Interactive venue map" role="region" className="relative z-0 h-full w-full bg-neutral-800" />
    {tilesUnavailable && <p role="status" className="absolute bottom-7 left-2 right-2 z-10 rounded-lg bg-black/90 p-2 text-xs text-white">
      Map images couldn’t load. You can still type your venue address.
    </p>}
  </>;
}
