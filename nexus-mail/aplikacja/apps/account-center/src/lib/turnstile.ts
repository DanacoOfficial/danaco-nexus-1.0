/** Origin that serves the Turnstile widget; the page policy opens it through `contentSecurityPolicy` of `@nexus-mail/bff`. */
const CAPTCHA_ORIGIN = 'https://challenges.cloudflare.com';

/** The part of the Cloudflare Turnstile browser API this application uses. */
export interface TurnstileApi {
  render(
    element: HTMLElement,
    options: {
      sitekey: string;
      appearance: 'always' | 'execute' | 'interaction-only';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL = `${CAPTCHA_ORIGIN}/turnstile/v0/api.js?render=explicit`;

let loading: Promise<TurnstileApi> | null = null;

/**
 * Loads the Turnstile script once. The script is added by our own nonced script, which the page policy
 * (`strict-dynamic`) trusts. A failed load is not remembered, so a later call tries again.
 */
export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else {
        loading = null;
        reject(new Error('The captcha script loaded without its API'));
      }
    };
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('The captcha script could not be loaded'));
    };
    document.head.append(script);
  });
  return loading;
}
