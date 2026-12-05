// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/state-views.tsx
// Responsibility:   Implements state-views.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Button, EmptyState, SkeletonList } from '@nexus-mail/design-system/web';
import type { HumanError } from '@nexus-mail/client-core';
import { useApp } from '../app-context.js';

/** Error with what the person can do about it: try again or sign in again. */
export function FailureView({ error, onRetry }: { error: HumanError; onRetry?: () => void }) {
  const { translator, signOut } = useApp();
  const t = translator.t;
  const action = error.signIn ? (
    <Button variant="primary" onClick={signOut}>
      {t('signin.action')}
    </Button>
  ) : error.retry && onRetry ? (
    <Button onClick={onRetry}>{t('actions.retry')}</Button>
  ) : undefined;
  return <EmptyState title={t(error.key, error.params)} {...(action ? { action } : {})} />;
}

export function LoadingView() {
  const { translator } = useApp();
  return <SkeletonList label={translator.t('states.loading')} />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
