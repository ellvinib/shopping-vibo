interface SavingsWidgetProps {
  savings: number;
}

export default function SavingsWidget({ savings }: SavingsWidgetProps) {
  if (savings <= 0) return null;

  return (
    <div className="savings-widget">
      <div className="savings-label">Je bespaart</div>
      <div className="savings-amount">&euro;{savings.toFixed(2)}!</div>
    </div>
  );
}
