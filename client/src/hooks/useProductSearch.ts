import { useState, useEffect, useRef } from 'react';
import { searchProducts } from '../api/products';
import type { Product } from '../api/products';

export function useProductSearch(query: string) {
  const [results, setResults] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (query.length < 2) {
      setResults([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    const timer = setTimeout(() => {
      // Cancel previous request
      if (abortRef.current) {
        abortRef.current.abort();
      }
      abortRef.current = new AbortController();

      searchProducts(query)
        .then((data) => {
          setResults(data);
          setIsLoading(false);
        })
        .catch((err) => {
          if (err.name !== 'CanceledError') {
            setIsLoading(false);
          }
        });
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  return { results, isLoading };
}
