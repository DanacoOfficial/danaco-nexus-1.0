// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/preview/page.ts
// Responsibility:   Implements page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { DarkVariant, ProfileKind, SyncStatus } from '../src/browser-bridge.js';
import { setLanguage, setStrings } from '../src/i18n.js';
import { setPageBridge } from '../src/page.js';
import strings from '../../app/strings.json';
import { type Language } from './data-demo.js';
import { PreviewBridge } from './most-demo.js';
import { previewFetch, type PlanMode } from './service-demo.js';

const BODIES: Record<string, string> = {
  settings: '<nexus-settings-app></nexus-settings-app>',
  welcome: '<nexus-welcome-app></nexus-welcome-app>',
  history: '<nexus-history-app></nexus-history-app>',
  notes: '<nexus-collections-app mode="notes"></nexus-collections-app>',
  collections:
    '<nexus-collections-app></nexus-collections-app><nexus-workspaces-section></nexus-workspaces-section>',
  assistant: '<nexus-assistant-app></nexus-assistant-app>',
  cloud: '<nexus-cloud-app></nexus-cloud-app>',
  newtab: '<nexus-newtab-app></nexus-newtab-app>',
  'protection-warning': '<nexus-protection-warning-app></nexus-protection-warning-app>',
  'access-blocked': '<nexus-access-blocked-app></nexus-access-blocked-app>',
};

const params = new URLSearchParams(location.search);
const page = params.get('page') ?? 'settings';
const lang: Language = params.get('lang') === 'en' ? 'en' : 'pl';
const theme = params.get('theme') ?? 'light';

const translated: Record<string, string> = {};
for (const message of strings.messages) {
  if ('js' in message) translated[message.js as string] = message[lang];
}
setStrings(translated);
setLanguage(lang);

setPageBridge(
  new PreviewBridge({
    lang,
    variant: (['dark', 'amoled', 'midnight'].includes(theme) ? theme : 'dark') as DarkVariant,
    signedIn: params.get('signed') !== '0',
    sync: (params.get('sync') ?? 'active') as SyncStatus,
    full: params.get('data') !== 'empty',
    profileKind: (params.get('kind') ?? 'personal') as ProfileKind,
  }),
);
globalThis.fetch = previewFetch(lang, (params.get('plan') ?? 'pro') as PlanMode);

document.body.insertAdjacentHTML('afterbegin', BODIES[page] ?? BODIES['settings']!);
await import(`../src/pages/${page}/main.ts`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
