export default function PricingPage() {
  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '2rem 1rem' }}>
      <h2 style={{ textAlign: 'center', marginBottom: '0.5rem' }}>Kies je plan</h2>
      <p style={{ textAlign: 'center', color: 'var(--text-light)', marginBottom: '2rem' }}>
        Start gratis en upgrade wanneer je wilt.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
        {/* Free Tier */}
        <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ margin: 0 }}>Gratis</h3>
          <div style={{ fontSize: '2rem', fontWeight: 700, margin: '1rem 0' }}>
            &euro;0<span style={{ fontSize: '1rem', fontWeight: 400 }}>/maand</span>
          </div>
          <ul style={{ listStyle: 'none', padding: 0, flex: 1 }}>
            <li style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
              &#10003; Prijsvergelijking (5 producten)
            </li>
            <li style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
              &#10003; 1 boodschappenlijst
            </li>
            <li style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
              &#10003; Winkelzoeker
            </li>
            <li style={{ padding: '0.5rem 0', color: 'var(--text-light)' }}>
              &#10007; Prijsgeschiedenis
            </li>
            <li style={{ padding: '0.5rem 0', color: 'var(--text-light)' }}>
              &#10007; Multi-winkel optimalisatie
            </li>
          </ul>
          <button className="btn" style={{ marginTop: '1.5rem', width: '100%' }}>
            Huidig plan
          </button>
        </div>

        {/* Premium Tier */}
        <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', border: '2px solid var(--primary)' }}>
          <h3 style={{ margin: 0, color: 'var(--primary)' }}>Premium</h3>
          <div style={{ fontSize: '2rem', fontWeight: 700, margin: '1rem 0' }}>
            &euro;2,99<span style={{ fontSize: '1rem', fontWeight: 400 }}>/maand</span>
          </div>
          <ul style={{ listStyle: 'none', padding: 0, flex: 1 }}>
            <li style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
              &#10003; Onbeperkt producten vergelijken
            </li>
            <li style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
              &#10003; Onbeperkt lijsten
            </li>
            <li style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
              &#10003; Winkelzoeker
            </li>
            <li style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
              &#10003; Prijsgeschiedenis (30 dagen)
            </li>
            <li style={{ padding: '0.5rem 0' }}>
              &#10003; Multi-winkel optimalisatie
            </li>
          </ul>
          <button className="btn btn-primary" style={{ marginTop: '1.5rem', width: '100%' }}>
            Binnenkort beschikbaar
          </button>
        </div>
      </div>
    </div>
  );
}
