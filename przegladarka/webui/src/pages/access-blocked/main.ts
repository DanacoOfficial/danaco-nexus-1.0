import '../../page.css';
import { startPage } from '../../page.js';
import { defineAccessBlockedApp } from './access-blocked-app.js';

void startPage(defineAccessBlockedApp, 'accessBlockedTitle');
