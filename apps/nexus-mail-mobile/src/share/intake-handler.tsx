// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/share/intake-handler.tsx
// Responsibility:   Implements intake-handler.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import { useAccount } from '../runtime/account-provider';
import { composeFromShare } from './share-intake';
import { hand } from './pending-compose';

/**
 * Turns what other apps share with Nexus Mail (text, links, files from the system share sheet) into a new
 * message. It renders nothing.
 */
export function IntakeHandler() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const { identities } = useAccount();
  const router = useRouter();

  useEffect(() => {
    const identity = identities[0];
    if (!hasShareIntent || !identity) return;
    const { fields, files } = composeFromShare(
      {
        text: shareIntent.text,
        webUrl: shareIntent.webUrl,
        title: shareIntent.meta?.title ?? null,
        files: shareIntent.files,
      },
      identity,
    );
    hand(fields, files);
    resetShareIntent();
    router.push('/compose?shared=1');
  }, [hasShareIntent, shareIntent, identities, resetShareIntent, router]);

  return null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
