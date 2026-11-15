// Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
import { MOBILE_IDENTITY } from '../config';

/** Outside links as routes; the sign-in return stays with the browser session that awaits it. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const lower = path.toLowerCase();
  if (lower.startsWith('mailto:')) return `/compose?mailto=${encodeURIComponent(path)}`;
  if (lower.startsWith(MOBILE_IDENTITY.redirectUri)) return '/';
  return path;
}
