import { useState, useRef, useEffect } from 'react';
import { useProductSearch } from '../hooks/useProductSearch';

interface SearchBarProps {
  onSelect?: (product: { id: string; name: string; category?: string }) => void;
}

export default function SearchBar({ onSelect }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const { results, isLoading } = useProductSearch(query);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (product: { id: string; name: string; category?: string }) => {
    onSelect?.(product);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <div className="search-container" ref={containerRef}>
      <svg className="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="8" />
        <path d="M21 21l-4.35-4.35" />
      </svg>
      <input
        className="search-input"
        type="text"
        placeholder="Wat staat op je lijstje?"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => {
          if (query.length >= 2) setIsOpen(true);
        }}
      />

      {isOpen && query.length >= 2 && (
        <div className="search-dropdown">
          {isLoading && (
            <div className="search-result">
              <span className="search-result-name">Zoeken...</span>
            </div>
          )}
          {!isLoading && results.length === 0 && (
            <div className="search-result">
              <span className="search-result-name">Geen resultaten</span>
            </div>
          )}
          {results.map((product) => (
            <div
              key={product.id}
              className="search-result"
              onClick={() => handleSelect(product)}
            >
              <div>
                <div className="search-result-name">{product.name}</div>
                <div className="search-result-meta">
                  {[product.category, product.quality_tier].filter(Boolean).join(' \u00B7 ')}
                </div>
              </div>
              <span className="search-result-add">+ Toevoegen</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
