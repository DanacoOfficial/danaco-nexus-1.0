/**
 * Full-page navigation (sign-in on the Account portal, signed download links). Kept behind an
 * object so tests can observe it: `location.assign` cannot be replaced in a real browser.
 */
export const navigation = {
  assign(url: string): void {
    globalThis.location.assign(url);
  },
};
