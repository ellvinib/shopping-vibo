interface StoreItem {
  name: string;
  price: number;
  quantity: number;
}

interface StoreBreakdownProps {
  storeName: string;
  chain: string;
  items: StoreItem[];
  subtotal: number;
}

const chainColors: Record<string, string> = {
  colruyt: '#00843D',
  ah: '#00ADE6',
  delhaize: '#E31837',
  aldi: '#00005F',
  carrefour: '#004E9A',
};

export default function StoreBreakdown({ storeName, chain, items, subtotal }: StoreBreakdownProps) {
  const color = chainColors[chain] || '#666';

  return (
    <div className="store-breakdown">
      <div className="store-breakdown-header" style={{ background: color }}>
        <span>{storeName}</span>
        <span>&euro;{subtotal.toFixed(2)}</span>
      </div>
      <div className="store-breakdown-items">
        {items.map((item, i) => (
          <div key={i} className="store-breakdown-item">
            <span>
              {item.name} {item.quantity > 1 && `x${item.quantity}`}
            </span>
            <span>&euro;{(item.price * item.quantity).toFixed(2)}</span>
          </div>
        ))}
      </div>
      <div className="store-breakdown-total">
        <span>Subtotaal</span>
        <span>&euro;{subtotal.toFixed(2)}</span>
      </div>
    </div>
  );
}
