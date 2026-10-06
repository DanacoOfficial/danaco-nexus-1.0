/**
 * Interactive surfaces signal hover and press through a pseudo-element whose opacity animates.
 * Colour itself never transitions: the motion system only animates transform and opacity,
 * which stay on the compositor and never trigger paint.
 */
export const stateLayerCss = (selector: string) => `
${selector} { position: relative; isolation: isolate; }
${selector}::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: currentColor;
  opacity: 0;
  pointer-events: none;
  z-index: -1;
  transition: opacity var(--nx-motion-duration-fast) var(--nx-motion-easing-standard);
}
${selector}:hover:not(:disabled, [aria-disabled='true'])::before { opacity: var(--nx-opacity-state-hover); }
${selector}:active:not(:disabled, [aria-disabled='true'])::before { opacity: var(--nx-opacity-state-pressed); }
`;
