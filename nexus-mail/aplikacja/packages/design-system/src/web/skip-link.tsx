import type { ReactNode } from 'react';

/** First tab stop of a page: hidden until focused, then jumps over the navigation to the content. */
export function SkipLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="nm-skip-link" href={href}>
      {children}
    </a>
  );
}
