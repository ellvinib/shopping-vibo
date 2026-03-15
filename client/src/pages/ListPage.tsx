export default function ListPage() {
  return (
    <div className="shopping-list">
      <h2>Mijn Boodschappenlijst</h2>
      <div className="empty-state">
        <div className="empty-state-icon">&#128722;</div>
        <h3>Je lijst is leeg</h3>
        <p>Zoek producten en voeg ze toe aan je lijst.</p>
      </div>
    </div>
  );
}
