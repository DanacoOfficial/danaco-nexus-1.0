// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/search-help.ts
// Responsibility:   Implements search-help.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { parityPl } from './messages-parity.js';

/** Search operators with an example and the key of the text that says what they find; the same list in every reader. */
export const SEARCH_HELP: readonly (readonly [string, keyof typeof parityPl])[] = [
  ['from:anna', 'search.help.from'],
  ['to:jan', 'search.help.to'],
  ['subject:"umowa"', 'search.help.subject'],
  ['has:attachment', 'search.help.attachment'],
  ['is:unread', 'search.help.unread'],
  ['is:flagged', 'search.help.flagged'],
  ['is:pinned', 'search.help.pinned'],
  ['label:Pilne', 'search.help.label'],
  ['in:inbox', 'search.help.in'],
  ['after:2026-01-01', 'search.help.date'],
  ['newer_than:7d', 'search.help.newer'],
  ['larger:5M', 'search.help.larger'],
  ['-from:anna', 'search.help.not'],
  ['from:anna OR from:jan', 'search.help.or'],
];

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
