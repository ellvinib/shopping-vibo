import OptimizationResults from '../components/OptimizationResults';
import AdBanner from '../components/AdBanner';

export default function OptimizePage() {
  return (
    <div className="optimize-container">
      <h2>Prijsvergelijking</h2>
      <OptimizationResults />
      <AdBanner slot="optimize-bottom" />
    </div>
  );
}
