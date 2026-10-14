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
