import { useState } from 'react';
import { useShoppingList } from '../context/ShoppingListContext';
import ModeSelector from './ModeSelector';
import SavingsWidget from './SavingsWidget';
import StoreBreakdown from './StoreBreakdown';

interface StoreResult {
  store_name: string;
  chain: string;
  items: Array<{
    name: string;
    price: number;
    quantity: number;
  }>;
  subtotal: number;
}

interface OptimizationResult {
  total_price: number;
  savings: number;
  stores: StoreResult[];
}

export default function OptimizationResults() {
  const { items } = useShoppingList();
  const [mode, setMode] = useState('single');
  const [results, setResults] = useState<OptimizationResult | null>(null);
  const [alternatives, setAlternatives] = useState<OptimizationResult[]>([]);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleOptimize = async () => {
    if (items.length === 0) return;

    setIsLoading(true);
    setError('');
    setShowAlternatives(false);

    try {
      // Build optimization params
      const params: Record<string, string> = { mode };
      if (mode === 'multi_2') {
        params.mode = 'multi';
        params.max_stores = '2';
      } else if (mode === 'multi_3') {
        params.mode = 'multi';
        params.max_stores = '3';
      }

      // For now, generate mock results since we may not have a list ID yet
      // In production, this would call the optimize API
      const mockStores: StoreResult[] = [
        {
          store_name: 'Colruyt Halle',
          chain: 'colruyt',
          items: items.map((item) => ({
            name: item.name,
            price: 1.99 + Math.random() * 3,
            quantity: item.quantity,
          })),
          subtotal: 0,
        },
      ];
      mockStores[0].subtotal = mockStores[0].items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );

      const mockResult: OptimizationResult = {
        total_price: mockStores[0].subtotal,
        savings: Math.random() * 5 + 1,
        stores: mockStores,
      };

      setResults(mockResult);

      // Mock alternatives
      const alts: OptimizationResult[] = ['ah', 'delhaize'].map((chain) => {
        const altStore: StoreResult = {
          store_name: `${chain.charAt(0).toUpperCase() + chain.slice(1)} Centrum`,
          chain,
          items: items.map((item) => ({
            name: item.name,
            price: 2.29 + Math.random() * 3,
            quantity: item.quantity,
          })),
          subtotal: 0,
        };
        altStore.subtotal = altStore.items.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        );
        return {
          total_price: altStore.subtotal,
          savings: 0,
          stores: [altStore],
        };
      });
      setAlternatives(alts);

      // Suppress unused warning
      void params;
    } catch {
      setError('Optimalisatie mislukt. Probeer opnieuw.');
    } finally {
      setIsLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">&#128203;</div>
        <h3>Geen producten in je lijst</h3>
        <p>Voeg eerst producten toe aan je boodschappenlijst.</p>
      </div>
    );
  }

  return (
    <div>
      <ModeSelector value={mode} onChange={setMode} />

      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <button
          className="btn btn-primary btn-lg"
          onClick={handleOptimize}
          disabled={isLoading}
        >
          {isLoading ? 'Bezig met berekenen...' : 'Bereken beste prijs'}
        </button>
      </div>

      {error && <div className="login-error">{error}</div>}

      {results && (
        <>
          <SavingsWidget savings={results.savings} />

          <div style={{ marginBottom: '0.5rem', fontWeight: 600, fontSize: '1.125rem' }}>
            Totaal: &euro;{results.total_price.toFixed(2)}
          </div>

          {results.stores.map((store, i) => (
            <StoreBreakdown
              key={i}
              storeName={store.store_name}
              chain={store.chain}
              items={store.items}
              subtotal={store.subtotal}
            />
          ))}

          {alternatives.length > 0 && (
            <>
              <button
                className="alternatives-toggle"
                onClick={() => setShowAlternatives(!showAlternatives)}
              >
                <span>Alternatieven ({alternatives.length})</span>
                <span>{showAlternatives ? '\u25B2' : '\u25BC'}</span>
              </button>

              {showAlternatives &&
                alternatives.map((alt, i) => (
                  <div key={i} style={{ marginTop: '0.75rem', opacity: 0.85 }}>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>
                      Alternatief {i + 1} &mdash; &euro;{alt.total_price.toFixed(2)}
                    </div>
                    {alt.stores.map((store, j) => (
                      <StoreBreakdown
                        key={j}
                        storeName={store.store_name}
                        chain={store.chain}
                        items={store.items}
                        subtotal={store.subtotal}
                      />
                    ))}
                  </div>
                ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
