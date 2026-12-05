// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/main.tsx
// Responsibility:   Implements main.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import '@nexus-mail/design-system/tokens.css';
import '@nexus-mail/design-system/web.css';
import './styles/base.css';
import { ComposeHost } from './windows/compose-host.js';
import { MainWindow } from './windows/main-window.js';

// The shell opens the same page for every window; the label says which one this is.
const isMessageWindow = getCurrentWebviewWindow().label.startsWith('compose-');

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element');
createRoot(root).render(<StrictMode>{isMessageWindow ? <ComposeHost /> : <MainWindow />}</StrictMode>);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
