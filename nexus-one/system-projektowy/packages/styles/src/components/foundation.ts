/**
 * Rules every component needs even inside a shadow root, where document-level resets and
 * focus styles from baseCss do not apply.
 */
export const foundationCss = `
:where([class^='nx-'], [class*=' nx-']),
:where([class^='nx-'], [class*=' nx-'])::before,
:where([class^='nx-'], [class*=' nx-'])::after { box-sizing: border-box; }
:where(.nx-button, .nx-icon-button, .nx-menu__item, .nx-tabs__tab, .nx-checkbox__input, .nx-switch__input, .nx-card[data-interactive]):focus-visible {
  outline: var(--nx-size-focus-ring) solid var(--nx-color-border-focus);
  outline-offset: var(--nx-size-focus-offset);
}
`;
