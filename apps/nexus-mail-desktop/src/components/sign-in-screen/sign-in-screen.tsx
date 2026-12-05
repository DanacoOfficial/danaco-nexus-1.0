// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/sign-in-screen/sign-in-screen.tsx
// Responsibility:   Implements sign-in-screen.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Button, Logo } from '@nexus-mail/design-system/web';
import { describeError, type ClientTranslator } from '@nexus-mail/client-core';
import { brandMark } from '../../brand-mark.js';
import './sign-in-screen.css';

export interface SignInScreenProps {
  translator: ClientTranslator;
  waiting: boolean;
  failure: unknown;
  onSignIn: () => void;
  /** Creating an account is registering at Nexus Home (decision 34); the app then signs in with it. */
  onRegister: () => void;
  onCancel: () => void;
}

export function SignInScreen({ translator, waiting, failure, onSignIn, onRegister, onCancel }: SignInScreenProps) {
  const t = translator.t;
  const problem = failure === null ? null : describeError(failure);
  return (
    <main className="sign-in-screen">
      <section className="sign-in-screen-panel" aria-labelledby="sign-in-title">
        {brandMark ? <Logo mark={brandMark} variant="horizontal" height={48} label="" /> : null}
        <h1 id="sign-in-title" className="sign-in-screen-title">
          {t('signin.title')}
        </h1>
        <p className="sign-in-screen-text">{t('signin.description')}</p>
        {problem ? (
          <p className="sign-in-screen-problem" role="alert">
            {t(problem.key, problem.params)}
          </p>
        ) : null}
        {waiting ? (
          <>
            <p className="sign-in-screen-text" role="status">
              {t('signin.waiting')}
            </p>
            <Button onClick={onCancel}>{t('actions.cancel')}</Button>
          </>
        ) : (
          <>
            <Button variant="primary" size="lg" onClick={onSignIn}>
              {t('signin.action')}
            </Button>
            <Button size="lg" onClick={onRegister}>
              {t('signin.register')}
            </Button>
            <p className="sign-in-screen-text">{t('signin.registerHint')}</p>
          </>
        )}
      </section>
    </main>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
