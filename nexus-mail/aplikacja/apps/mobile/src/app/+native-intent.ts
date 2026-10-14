/**
 * Links that arrive from outside become routes of the app: `mailto:` opens a new message with the fields of the
 * link; the compose link of the widget is a route already.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (path.toLowerCase().startsWith('mailto:')) return `/compose?mailto=${encodeURIComponent(path)}`;
  return path;
}
