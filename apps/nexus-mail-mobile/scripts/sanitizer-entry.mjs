// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/scripts/sanitizer-entry.mjs
// Responsibility:   Implements sanitizer-entry.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Runs inside the hidden sanitizer WebView of the reader: the same sanitising as the webmail
// (`@nexus-mail/domain`, DOMPurify) on a real DOM, which React Native itself does not have.
import { frameDocument, imageMarker, sanitizeEmailHtml } from '@nexus-mail/domain';

window.__sanitize = (job) => {
  let answer;
  try {
    const result = sanitizeEmailHtml(job.html, window, {
      allowRemote: job.allowRemote,
      // A remote image the person allowed is not loaded from its sender: it gets a marker address, and the app
      // replaces the marker with the image fetched through the server (ADR-0077).
      proxy: imageMarker,
      inline: (contentId) => job.inline[contentId],
    });
    answer = {
      id: job.id,
      // No origin for images: the reading WebView shows only `data:` images, so it contacts nobody.
      document: frameDocument(result.html, '', job.scheme),
      blockedRemote: result.blockedRemote,
    };
  } catch {
    answer = { id: job.id, failed: true };
  }
  window.ReactNativeWebView.postMessage(JSON.stringify(answer));
};
window.ReactNativeWebView.postMessage(JSON.stringify({ ready: true }));

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
