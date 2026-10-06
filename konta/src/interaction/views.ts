export type ViewLocale = 'pl' | 'en';

const TEXT = {
  pl: {
    signIn: 'Zaloguj się',
    signInTo: 'Zaloguj się do',
    email: 'Adres e-mail',
    password: 'Hasło',
    submit: 'Dalej',
    passkey: 'Zaloguj się kluczem dostępu',
    forgot: 'Nie pamiętasz hasła?',
    register: 'Utwórz konto',
    secondFactor: 'Weryfikacja dwuetapowa',
    code: 'Kod z aplikacji uwierzytelniającej',
    backupCode: 'Kod zapasowy',
    useBackup: 'Użyj kodu zapasowego',
    usePasskey: 'Użyj klucza dostępu',
    enroll: 'Włącz weryfikację dwuetapową',
    enrollIntro:
      'Twoja organizacja wymaga weryfikacji dwuetapowej. Dodaj ten klucz w aplikacji uwierzytelniającej, a następnie wpisz wygenerowany kod.',
    secret: 'Klucz konfiguracji',
    consent: 'Udziel dostępu',
    consentIntro: 'Aplikacja prosi o dostęp do Twojego konta:',
    allow: 'Zezwól',
    deny: 'Odmów',
    cancel: 'Anuluj',
    error: 'Nie udało się zalogować',
  },
  en: {
    signIn: 'Sign in',
    signInTo: 'Sign in to',
    email: 'E-mail address',
    password: 'Password',
    submit: 'Continue',
    passkey: 'Sign in with a passkey',
    forgot: 'Forgot your password?',
    register: 'Create an account',
    secondFactor: 'Two-step verification',
    code: 'Code from your authenticator app',
    backupCode: 'Backup code',
    useBackup: 'Use a backup code',
    usePasskey: 'Use a passkey',
    enroll: 'Turn on two-step verification',
    enrollIntro:
      'Your organization requires two-step verification. Add this key to your authenticator app, then enter the generated code.',
    secret: 'Setup key',
    consent: 'Grant access',
    consentIntro: 'The application asks for access to your account:',
    allow: 'Allow',
    deny: 'Deny',
    cancel: 'Cancel',
    error: 'Sign-in failed',
  },
} as const;

export type ViewText = (typeof TEXT)[ViewLocale];

export function text(locale: ViewLocale): ViewText {
  return TEXT[locale];
}

export function localeFromHeader(header: string | undefined): ViewLocale {
  const first = header?.split(',')[0]?.trim().toLowerCase() ?? '';
  return first.startsWith('en') ? 'en' : 'pl';
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"'`]/g, (character) => `&#${character.charCodeAt(0)};`);
}

/**
 * Colours are the semantic tokens of the Nexus Mail design system (light and dark themes, ADR-0014),
 * whose text/background pairs are verified for WCAG 2.2 AA; spacing follows its 4/8 px scale.
 */
const STYLE = `
:root{color-scheme:light dark;--bg:#F9FAFE;--surface:#FFFFFF;--text:#191B25;--muted:#5C5F6B;--border:#D3D6E0;--accent:#6A45F5;--accent-text:#FFFFFF;--danger:#B3261E}
@media (prefers-color-scheme:dark){:root{--bg:#0D0F17;--surface:#191B25;--text:#F9FAFE;--muted:#B4B8C5;--border:#2A2C36;--accent:#9377FF;--accent-text:#0D0F17;--danger:#FF8A92}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--text);font:16px/1.5 Figtree,Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:min(400px,100% - 32px);background:var(--surface);border:1px solid var(--border);border-radius:20px;padding:32px}
h1{font-size:24px;margin:0 0 8px}p{color:var(--muted);margin:0 0 16px}label{display:block;font-weight:600;margin:16px 0 4px}
input{width:100%;padding:10px 12px;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text);font:inherit}
input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
button{width:100%;margin-top:24px;padding:10px 16px;border:0;border-radius:8px;background:var(--accent);color:var(--accent-text);font:inherit;font-weight:600;cursor:pointer}
button.secondary{background:transparent;color:var(--accent);border:1px solid var(--border);margin-top:12px}
.error{color:var(--danger);font-weight:600}nav{display:flex;justify-content:space-between;margin-top:16px;font-size:14px}a{color:var(--accent)}
code{display:block;padding:12px;border-radius:8px;background:var(--bg);word-break:break-all;font-size:15px}ul{padding-left:20px}
@media (prefers-reduced-motion:no-preference){button{transition:opacity .15s cubic-bezier(.2,0,0,1)}button:hover{opacity:.9}}
`;

export interface PageOptions {
  locale: ViewLocale;
  title: string;
  nonce: string;
  body: string;
  script?: string;
}

export function page(options: PageOptions): string {
  const script = options.script ? `<script nonce="${options.nonce}">${options.script}</script>` : '';
  return `<!doctype html><html lang="${options.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>${escapeHtml(options.title)} — Nexus</title><style nonce="${options.nonce}">${STYLE}</style></head><body><main>${options.body}</main>${script}</body></html>`;
}

function errorLine(error: string | undefined): string {
  return error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : '';
}

/** Browser half of the WebAuthn ceremony: base64url ↔ ArrayBuffer conversion around navigator.credentials. */
export const PASSKEY_SCRIPT = `
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')), c => c.charCodeAt(0));
const u64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
async function passkey(base) {
  const options = await (await fetch(base + '/passkey/options', { method: 'POST', credentials: 'same-origin' })).json();
  options.challenge = b64(options.challenge);
  (options.allowCredentials || []).forEach((c) => { c.id = b64(c.id); });
  const credential = await navigator.credentials.get({ publicKey: options });
  const r = credential.response;
  const body = { id: credential.id, rawId: u64(credential.rawId), type: credential.type, clientExtensionResults: credential.getClientExtensionResults(),
    response: { clientDataJSON: u64(r.clientDataJSON), authenticatorData: u64(r.authenticatorData), signature: u64(r.signature), userHandle: r.userHandle ? u64(r.userHandle) : undefined } };
  const result = await fetch(base + '/passkey', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await result.json();
  if (data.redirectTo) location.assign(data.redirectTo); else document.getElementById('passkey-error').textContent = data.title || 'Error';
}
document.querySelectorAll('[data-passkey]').forEach((button) => button.addEventListener('click', () => passkey(button.dataset.passkey).catch((e) => { document.getElementById('passkey-error').textContent = e.message; })));
`;

export function loginView(
  locale: ViewLocale,
  nonce: string,
  uid: string,
  clientName: string,
  accountCenterUrl: string,
  email = '',
  error?: string,
): string {
  const t = text(locale);
  return page({
    locale,
    nonce,
    title: t.signIn,
    script: PASSKEY_SCRIPT,
    body: `<h1>${t.signIn}</h1><p>${t.signInTo} ${escapeHtml(clientName)}</p>${errorLine(error)}
<form method="post" action="/interaction/${escapeHtml(uid)}/login" autocomplete="on">
<label for="email">${t.email}</label><input id="email" name="email" type="email" autocomplete="username webauthn" required value="${escapeHtml(email)}" autofocus>
<label for="password">${t.password}</label><input id="password" name="password" type="password" autocomplete="current-password" required>
<button type="submit">${t.submit}</button></form>
<button type="button" class="secondary" data-passkey="/interaction/${escapeHtml(uid)}">${t.passkey}</button><p class="error" id="passkey-error" role="alert"></p>
<nav><a href="${escapeHtml(accountCenterUrl)}/reset-password">${t.forgot}</a><a href="${escapeHtml(accountCenterUrl)}/register">${t.register}</a></nav>`,
  });
}

export function secondFactorView(
  locale: ViewLocale,
  nonce: string,
  uid: string,
  methods: string[],
  error?: string,
): string {
  const t = text(locale);
  const totp = methods.includes('totp')
    ? `<form method="post" action="/interaction/${escapeHtml(uid)}/mfa"><input type="hidden" name="method" value="totp"><label for="code">${t.code}</label><input id="code" name="code" inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" required autofocus><button type="submit">${t.submit}</button></form>`
    : '';
  const passkey = methods.includes('passkey')
    ? `<button type="button" class="secondary" data-passkey="/interaction/${escapeHtml(uid)}">${t.usePasskey}</button><p class="error" id="passkey-error" role="alert"></p>`
    : '<p id="passkey-error"></p>';
  const backup = methods.includes('backup_code')
    ? `<details><summary>${t.useBackup}</summary><form method="post" action="/interaction/${escapeHtml(uid)}/mfa"><input type="hidden" name="method" value="backup_code"><label for="backup">${t.backupCode}</label><input id="backup" name="code" autocomplete="off" required><button type="submit">${t.submit}</button></form></details>`
    : '';
  return page({
    locale,
    nonce,
    title: t.secondFactor,
    script: PASSKEY_SCRIPT,
    body: `<h1>${t.secondFactor}</h1>${errorLine(error)}${totp}${passkey}${backup}`,
  });
}

export function enrollView(
  locale: ViewLocale,
  nonce: string,
  uid: string,
  secret: string,
  error?: string,
): string {
  const t = text(locale);
  return page({
    locale,
    nonce,
    title: t.enroll,
    body: `<h1>${t.enroll}</h1><p>${t.enrollIntro}</p>${errorLine(error)}<label>${t.secret}</label><code>${escapeHtml(secret)}</code>
<form method="post" action="/interaction/${escapeHtml(uid)}/enroll"><label for="code">${t.code}</label><input id="code" name="code" inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" required autofocus><button type="submit">${t.submit}</button></form>`,
  });
}

export function consentView(
  locale: ViewLocale,
  nonce: string,
  uid: string,
  clientName: string,
  scopes: string[],
): string {
  const t = text(locale);
  return page({
    locale,
    nonce,
    title: t.consent,
    body: `<h1>${t.consent}</h1><p>${escapeHtml(clientName)} — ${t.consentIntro}</p><ul>${scopes.map((scope) => `<li>${escapeHtml(scope)}</li>`).join('')}</ul>
<form method="post" action="/interaction/${escapeHtml(uid)}/consent"><button type="submit">${t.allow}</button></form>
<form method="post" action="/interaction/${escapeHtml(uid)}/abort"><button type="submit" class="secondary">${t.deny}</button></form>`,
  });
}

/**
 * Sign-out confirmation of the provider (RP-initiated logout). `form` is the provider's hidden form
 * with its anti-forgery field; the buttons submit it with or without ending the session.
 */
export function logoutView(locale: ViewLocale, nonce: string, form: string): string {
  const t = LOGOUT_TEXT[locale];
  return page({
    locale,
    title: t.title,
    nonce,
    body: `${form}<h1>${t.title}</h1><p>${t.intro}</p>
<button type="submit" form="op.logoutForm" name="logout" value="yes" autofocus>${t.confirm}</button>
<button type="submit" form="op.logoutForm" class="secondary">${t.stay}</button>`,
  });
}

/** Shown when sign-out finished without a return address. */
export function signedOutView(locale: ViewLocale, nonce: string): string {
  const t = LOGOUT_TEXT[locale];
  return page({ locale, title: t.done, nonce, body: `<h1>${t.done}</h1><p>${t.doneIntro}</p>` });
}

const LOGOUT_TEXT = {
  pl: {
    title: 'Wylogowanie',
    intro: 'Czy wylogować Cię ze wszystkich aplikacji Nexus w tej przeglądarce?',
    confirm: 'Wyloguj się',
    stay: 'Pozostań zalogowany',
    done: 'Wylogowano',
    doneIntro: 'Możesz zamknąć tę kartę.',
  },
  en: {
    title: 'Sign out',
    intro: 'Sign out of all Nexus applications in this browser?',
    confirm: 'Sign out',
    stay: 'Stay signed in',
    done: 'Signed out',
    doneIntro: 'You can close this tab.',
  },
} as const;

export function errorView(locale: ViewLocale, nonce: string, message: string): string {
  const t = text(locale);
  return page({
    locale,
    nonce,
    title: t.error,
    body: `<h1>${t.error}</h1><p class="error" role="alert">${escapeHtml(message)}</p>`,
  });
}
