// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/index.ts
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
export * from './autoconfig.js';
export * from './factory.js';
export * from './net-guard.js';
export * from './oauth.js';
export * from './types.js';
export * from './vault.js';
export { EwsProvider } from './ews-provider.js';
export { GmailProvider } from './gmail-provider.js';
export { GraphProvider } from './graph-provider.js';
export { ImapProvider } from './imap-provider.js';
export { htmlToText, snippetOf } from './mime.js';

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
