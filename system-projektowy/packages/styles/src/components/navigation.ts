import { stateLayerCss } from '../state-layer.js';

export const navigationCss = `
.nx-tabs { position: relative; display: flex; gap: var(--nx-space-100); border-bottom: var(--nx-border-width-thin) solid var(--nx-color-border-default); }
.nx-tabs__tab {
  height: var(--nx-size-control-lg); padding: 0 var(--nx-space-400);
  border: none; border-radius: var(--nx-radius-md) var(--nx-radius-md) 0 0;
  background: transparent; color: var(--nx-color-fg-muted);
  font: var(--nx-typography-label); cursor: pointer;
}
.nx-tabs__tab[aria-selected='true'] { color: var(--nx-color-accent-fg); }
.nx-tabs__tab:focus-visible { outline-offset: calc(-1 * var(--nx-size-focus-ring)); }
/* The indicator is 1px wide and scaled to the tab width so that moving it is a pure transform. */
.nx-tabs__indicator {
  position: absolute; left: 0; bottom: -1px; width: 1px; height: 2px;
  background: var(--nx-color-accent-default);
  transform-origin: left center;
  transform: translateX(var(--nx-tab-x, 0px)) scaleX(var(--nx-tab-width, 0));
  transition: transform var(--nx-motion-duration-moderate) var(--nx-motion-easing-standard);
}
${stateLayerCss('.nx-tabs__tab')}
`;
