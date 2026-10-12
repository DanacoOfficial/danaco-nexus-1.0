import { readLogoMark } from '@nexus-mail/design-system/brand-server';
import { homeRegistrationUrl, Logo, SignInFailure } from '@nexus-mail/design-system/web';
import { localeFromAcceptLanguage, signInFailureText } from '@nexus-mail/i18n';
import { headers } from 'next/headers';
import { withBasePath } from '../../base-path';
import { messages } from '../../i18n/messages';
import { centerConfig } from '../../server/config';

export const dynamic = 'force-dynamic';

export default async function SignedOut({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const t = messages(localeFromAcceptLanguage((await headers()).get('accept-language')));
  const { reason } = await searchParams;
  const mark = readLogoMark();
  return (
    <SignInFailure
      logo={mark ? <Logo mark={mark} variant="horizontal" height={40} /> : null}
      title={t.signInFailedTitle}
      message={signInFailureText(t, reason)}
      retry={{ label: t.signInRetry, href: withBasePath('/auth/login') }}
      registration={{
        text: t.signedOutRegister,
        linkLabel: t.registerAccount,
        href: homeRegistrationUrl(centerConfig().HOME_ACCOUNT_URL),
      }}
    />
  );
}
