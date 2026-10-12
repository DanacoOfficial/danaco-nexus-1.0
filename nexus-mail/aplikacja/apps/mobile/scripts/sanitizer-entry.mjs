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
