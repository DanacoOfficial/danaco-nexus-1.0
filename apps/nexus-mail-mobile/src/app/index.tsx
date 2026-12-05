// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import { useSyncExternalStore } from 'react';
import { Redirect } from 'expo-router';
import { auth } from '../runtime/auth';

export default function Index() {
  const state = useSyncExternalStore(
    (listener) => auth.subscribe(listener),
    () => auth.state,
  );
  return <Redirect href={state === 'signed-in' ? '/mail' : '/sign-in'} />;
}
