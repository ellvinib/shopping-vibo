import { useNavigate } from 'react-router-dom';
import { useShoppingList } from '../context/ShoppingListContext';

export default function ShoppingList() {
  const { items, removeItem, updateQuantity, clearList, itemCount } = useShoppingList();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">&#128722;</div>
        <h3>Je lijst is leeg</h3>
        <p>Zoek producten hierboven en voeg ze toe aan je lijst.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="shopping-list-header">
        <span>{itemCount} {itemCount === 1 ? 'product' : 'producten'}</span>
        <button className="btn btn-sm btn-secondary" onClick={clearList}>
          Lijst wissen
        </button>
      </div>

      {items.map((item) => (
        <div key={item.id} className="list-item">
          <div style={{ flex: 1 }}>
            <div className="list-item-name">{item.name}</div>
            {item.category && <div className="list-item-meta">{item.category}</div>}
          </div>
          <div className="list-item-controls">
            <button onClick={() => updateQuantity(item.id, item.quantity - 1)}>
              &minus;
            </button>
            <span className="list-item-quantity">{item.quantity}</span>
            <button onClick={() => updateQuantity(item.id, item.quantity + 1)}>
              +
            </button>
          </div>
          <button className="list-item-remove" onClick={() => removeItem(item.id)}>
            &#10005;
          </button>
        </div>
      ))}

      <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        <button
          className="btn btn-primary btn-lg"
          onClick={() => navigate('/list/optimize')}
        >
          Vergelijk prijzen
        </button>
      </div>
    </div>
  );
}
