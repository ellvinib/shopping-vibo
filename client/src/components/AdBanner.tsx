interface AdBannerProps {
  slot?: string;
}

export default function AdBanner({ slot = 'default' }: AdBannerProps) {
  return (
    <div
      className="ad-banner"
      data-ad-slot={slot}
      style={{
        background: 'var(--bg-secondary, #f3f4f6)',
        border: '1px dashed var(--border, #d1d5db)',
        borderRadius: '0.5rem',
        padding: '1rem',
        textAlign: 'center',
        color: 'var(--text-light, #6b7280)',
        fontSize: '0.75rem',
        margin: '1rem 0',
      }}
    >
      Advertisement
    </div>
  );
}
