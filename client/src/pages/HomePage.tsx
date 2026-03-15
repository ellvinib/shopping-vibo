import SearchBar from '../components/SearchBar';
import AdBanner from '../components/AdBanner';
import { useShoppingList } from '../context/ShoppingListContext';

export default function HomePage() {
  const { addItem } = useShoppingList();

  return (
    <div>
      <div className="home-hero">
        <h1>Boodschappen vergelijken</h1>
        <p>
          Vind de beste prijzen bij Colruyt, Albert Heijn, Delhaize, Aldi en Carrefour.
          Bespaar op je wekelijkse boodschappen.
        </p>
        <SearchBar onSelect={addItem} />
      </div>

      <div className="home-features">
        <div className="home-feature card">
          <div className="home-feature-icon">&#128269;</div>
          <h3>Zoek producten</h3>
          <p>Doorzoek duizenden producten van alle Belgische supermarkten.</p>
        </div>
        <div className="home-feature card">
          <div className="home-feature-icon">&#128203;</div>
          <h3>Maak je lijst</h3>
          <p>Voeg producten toe aan je boodschappenlijst en vergelijk automatisch.</p>
        </div>
        <div className="home-feature card">
          <div className="home-feature-icon">&#128176;</div>
          <h3>Bespaar geld</h3>
          <p>Ontdek welke winkel het goedkoopst is voor jouw specifieke boodschappen.</p>
        </div>
      </div>

      <AdBanner slot="home-bottom" />
    </div>
  );
}
