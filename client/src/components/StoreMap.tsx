import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix Leaflet default marker icon issue with bundlers
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)['_getIconUrl'];
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const storeColors: Record<string, string> = {
  colruyt: '#00843D',
  ah: '#00ADE6',
  delhaize: '#E31837',
  aldi: '#00005F',
  carrefour: '#004E9A',
};

function createStoreIcon(chain: string) {
  return L.divIcon({
    className: 'store-marker',
    html: `<div style="background:${storeColors[chain] || '#666'};width:24px;height:24px;border-radius:50%;border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3)"></div>`,
    iconSize: [24, 24],
  });
}

export interface Store {
  id: string;
  chain: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distance_km?: number;
}

interface StoreMapProps {
  stores: Store[];
  onStoreSelect?: (store: Store) => void;
  center?: [number, number];
}

export default function StoreMap({ stores, onStoreSelect, center = [50.85, 4.35] }: StoreMapProps) {
  return (
    <MapContainer center={center} zoom={12} style={{ height: '400px', width: '100%', borderRadius: '8px' }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {stores.map((store) => (
        <Marker
          key={store.id}
          position={[store.lat, store.lng]}
          icon={createStoreIcon(store.chain)}
          eventHandlers={{ click: () => onStoreSelect?.(store) }}
        >
          <Popup>
            <strong>{store.name}</strong><br />
            {store.address}<br />
            {store.distance_km != null && `${store.distance_km.toFixed(1)} km`}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
