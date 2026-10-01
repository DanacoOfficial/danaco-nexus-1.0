import '../../page.css';
import { startPage } from '../../page.js';
import { defineCollectionsApp } from './collections-app.js';
import { defineAppearanceSection } from './appearance-section.js';
import { defineWorkspacesSection } from './workspaces-section.js';

void startPage(() => {
  defineCollectionsApp();
  defineWorkspacesSection();
  defineAppearanceSection();
}, 'collectionsTitle');
