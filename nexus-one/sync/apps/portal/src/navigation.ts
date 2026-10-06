/**
 * Full-page navigation to another origin (payment provider, identity provider). Kept behind an
 * object so tests can observe it: `location.assign` itself cannot be replaced in a real browser.
 */
export const externalNavigation = {
  assign(url: string): void {
    globalThis.location.assign(url);
  },
};
