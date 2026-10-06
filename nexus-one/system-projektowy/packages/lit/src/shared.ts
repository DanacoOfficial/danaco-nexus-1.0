import { componentCss } from '@nexus/styles';
import { css, unsafeCSS } from 'lit';

/**
 * One constructable stylesheet shared by every component: Lit caches the CSSResult, so all
 * shadow roots adopt the same CSSStyleSheet instead of parsing a copy each.
 */
export const componentStyles = [
  unsafeCSS(componentCss),
  // The host box is removed from layout so the rendered markup lays out exactly like the React
  // implementation, which renders the same elements without a wrapper.
  css`
    :host {
      display: contents;
    }
    :host([hidden]) {
      display: none !important;
    }
  `,
];
