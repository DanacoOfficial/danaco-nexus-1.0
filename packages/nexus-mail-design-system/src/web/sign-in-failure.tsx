// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/sign-in-failure.tsx
// Responsibility:   Implements sign-in-failure.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { LinkButton } from './button.js';

export interface SignInFailureProps {
  /** The brand mark; absent while none was generated. */
  logo?: ReactNode;
  title: string;
  /** What went wrong, in words for a person, never the code the identity provider returned. */
  message: string;
  retry: { label: string; href: string };
  /** For the person who has no account: where to create one. */
  registration?: { text: string; linkLabel: string; href: string };
}

/** The page a person sees when signing in failed: what happened, a way to try again, a way to get an account. */
export function SignInFailure({ logo, title, message, retry, registration }: SignInFailureProps) {
  return (
    <main className="nm-sign-in-failure">
      <div className="nm-sign-in-failure-panel">
        {logo}
        <h1 className="nm-sign-in-failure-title">{title}</h1>
        <p className="nm-sign-in-failure-message">{message}</p>
        <LinkButton href={retry.href} variant="primary">
          {retry.label}
        </LinkButton>
        {registration ? (
          <p className="nm-sign-in-failure-message">
            {registration.text}{' '}
            <a className="nm-sign-in-failure-link" href={registration.href}>
              {registration.linkLabel}
            </a>
          </p>
        ) : null}
      </div>
    </main>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
