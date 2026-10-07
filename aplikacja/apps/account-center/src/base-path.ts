/**
 * Path of the settings application on the webmail host (`https://poczta.danaco-nexus.pl/ustawienia`):
 * Next.js prefixes its own routes and links, client calls of the BFF use `withBasePath`.
 */
export const BASE_PATH = '/ustawienia';

export function withBasePath(path: string): string {
  return `${BASE_PATH}${path}`;
}
