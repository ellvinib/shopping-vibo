import ShoppingList from '../components/ShoppingList';
import SearchBar from '../components/SearchBar';
import { useShoppingList } from '../context/ShoppingListContext';

export default function ListPage() {
  const { addItem } = useShoppingList();

  return (
    <div className="shopping-list">
      <h2>Mijn Boodschappenlijst</h2>
      <SearchBar onSelect={addItem} />
      <div style={{ marginTop: '1.5rem' }}>
        <ShoppingList />
      </div>
    </div>
  );
}
