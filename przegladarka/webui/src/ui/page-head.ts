import { html, nothing } from 'lit';
import { brandMark } from '../brand-mark.js';
import './page-head.css';

/** Head of a full-tab page: mark and wordmark, title (the page's h1) and an optional lead. */
export function pageHead(id: string, title: string, lead?: string, orbit = false) {
  return html`<header class="page-head">
    <div class="page-head__brand">
      ${brandMark(id, orbit)}
      <p class="page-head__wordmark"><span>nexus</span> <strong>one</strong></p>
    </div>
    <h1 class="page-head__title">${title}</h1>
    ${lead ? html`<p class="page-head__lead">${lead}</p>` : nothing}
  </header>`;
}

/** The Laguna background shared by full-tab pages (rules in page.css). */
export function ambientBackground() {
  return html`<div class="ambient" aria-hidden="true">
    <span class="ambient__blob ambient__blob--1"></span>
    <span class="ambient__blob ambient__blob--2"></span>
    <span class="ambient__blob ambient__blob--3"></span>
  </div>`;
}
