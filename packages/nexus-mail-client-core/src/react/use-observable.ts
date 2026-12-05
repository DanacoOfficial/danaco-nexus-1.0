// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/react/use-observable.ts
// Responsibility:   Implements use-observable.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useSyncExternalStore } from 'react';
import type { Observable } from '../collab/observable.js';

/** The current state of a controller of the offline copies; the component renders again when it changes. */
export function useObservable<S extends object>(source: Observable<S>): S {
  return useSyncExternalStore(source.subscribe, source.snapshot, source.snapshot);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
