import '../../page.css';
import { startPage } from '../../page.js';
import { defineCollectionsApp } from './collections-app.js';
import { defineWorkspacesSection } from './workspaces-section.js';

void startPage(() => {
  defineCollectionsApp();
  defineWorkspacesSection();
}, 'collectionsTitle');
