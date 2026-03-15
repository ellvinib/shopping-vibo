import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getNearbyStores } from '../api/stores';
import StoreMap from '../components/StoreMap';
import type { Store } from '../components/StoreMap';

const BELGIUM_CENTER: [number, number] = [50.85, 4.35];

export default function StoresPage() {
  const [center, setCenter] = useState<[number, number]>(BELGIUM_CENTER);
  const [searchInput, setSearchInput] = useState('');

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCenter([pos.coords.latitude, pos.coords.longitude]);
        },
        () => {
          // geolocation denied, keep default
        }
      );
    }
  }, []);

  const { data: stores = [], isLoading } = useQuery({
    queryKey: ['nearby-stores', center[0], center[1]],
    queryFn: () => getNearbyStores(center[0], center[1], 15),
  });

  const handleSearch = () => {
    const postcodeMap: Record<string, [number, number]> = {
      'brussel': [50.8503, 4.3517],
      'bruxelles': [50.8503, 4.3517],
      'antwerpen': [51.2194, 4.4025],
      'gent': [51.0543, 3.7174],
      'leuven': [50.8798, 4.7005],
      'brugge': [51.2093, 3.2247],
      'luik': [50.6292, 5.5797],
      'liège': [50.6292, 5.5797],
      'namen': [50.4674, 4.8720],
      'namur': [50.4674, 4.8720],
      'mechelen': [51.0259, 4.4776],
      'hasselt': [50.9311, 5.3378],
    };

    const query = searchInput.toLowerCase().trim();
    const match = postcodeMap[query];
    if (match) {
      setCenter(match);
    }
  };

  return (
    <div className="store-map-container">
      <h2>Winkels in de buurt</h2>

      <div className="map-search">
        <input
          type="text"
          placeholder="Zoek op stad (bv. Brussel, Antwerpen, Gent...)"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
        />
        <button className="btn btn-primary" onClick={handleSearch}>
          Zoek
        </button>
      </div>

      <StoreMap stores={stores as Store[]} center={center} />

      {isLoading && <div className="loading"><span className="spinner" /> Winkels laden...</div>}

      <div className="store-list-sidebar">
        {(stores as Store[]).map((store) => (
          <div key={store.id} className="store-card">
            <div
              className="store-chain-dot"
              style={{ background: getChainColor(store.chain) }}
            />
            <div className="store-card-info">
              <div className="store-card-name">{store.name}</div>
              <div className="store-card-address">{store.address}</div>
            </div>
            {store.distance_km != null && (
              <div className="store-card-distance">
                {store.distance_km.toFixed(1)} km
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function getChainColor(chain: string): string {
  const colors: Record<string, string> = {
    colruyt: '#00843D',
    ah: '#00ADE6',
    delhaize: '#E31837',
    aldi: '#00005F',
    carrefour: '#004E9A',
  };
  return colors[chain] || '#666';
}
