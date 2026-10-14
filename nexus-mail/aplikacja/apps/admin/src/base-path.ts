/**
 * Path of the admin portal on the webmail host (`https://poczta.danaco-nexus.pl/admin`):
 * Next.js prefixes its own routes and links, client calls of the BFF use `withBasePath`.
 */
export const BASE_PATH = '/admin';

export function withBasePath(path: string): string {
  return `${BASE_PATH}${path}`;
}
