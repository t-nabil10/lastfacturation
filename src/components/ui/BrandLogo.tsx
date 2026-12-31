interface BrandLogoProps {
  compact?: boolean;
  tone?: 'light' | 'dark';
  showTagline?: boolean;
}

export function BrandLogo({
  compact = false,
  tone = 'light',
  showTagline = false,
}: BrandLogoProps) {
  return (
    <div className="fp-brand">
      <div
        className={`fp-brand-mark${tone === 'dark' ? ' is-navy' : ''}`}
        aria-hidden="true"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M5 4.5C5 3.67157 5.67157 3 6.5 3H14.5L19 7.5V19.5C19 20.3284 18.3284 21 17.5 21H6.5C5.67157 21 5 20.3284 5 19.5V4.5Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M14 3V8H19" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <path
            d="M8.5 12.5H15.5M8.5 16H12.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="fp-brand-text">
          <span className={`fp-brand-name${tone === 'dark' ? ' is-dark' : ''}`}>
            Facturation<span className="fp-brand-accent">Pro</span>
          </span>
          {showTagline && <span className="fp-brand-tag">Maroc · SaaS</span>}
        </div>
      )}
    </div>
  );
}
