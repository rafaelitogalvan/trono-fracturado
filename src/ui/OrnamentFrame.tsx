import type { JSX, ReactNode } from 'react';

interface OrnamentFrameProps {
  children: ReactNode;
  className?: string;
  tone?: 'iron' | 'parchment' | 'gold';
  label?: string;
}

export function OrnamentFrame({ children, className = '', tone = 'iron', label }: OrnamentFrameProps): JSX.Element {
  return (
    <section className={`ornament-frame is-${tone} ${className}`.trim()} aria-label={label}>
      <span className="ornament-corner is-tl" aria-hidden="true" />
      <span className="ornament-corner is-tr" aria-hidden="true" />
      <span className="ornament-corner is-bl" aria-hidden="true" />
      <span className="ornament-corner is-br" aria-hidden="true" />
      <span className="ornament-rivet is-n" aria-hidden="true" />
      <span className="ornament-rivet is-e" aria-hidden="true" />
      <span className="ornament-rivet is-s" aria-hidden="true" />
      <span className="ornament-rivet is-w" aria-hidden="true" />
      <div className="ornament-body">{children}</div>
    </section>
  );
}

export function OrnamentDivider(): JSX.Element {
  return (
    <div className="ornament-divider" aria-hidden="true">
      <span className="ornament-divider-line" />
      <span className="ornament-divider-glyph">❖</span>
      <span className="ornament-divider-line" />
    </div>
  );
}
