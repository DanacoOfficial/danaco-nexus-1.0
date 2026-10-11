// Runs inside the hidden sanitizer WebView of the reader: the same sanitising as the webmail
// (`@nexus-mail/domain`, DOMPurify) on a real DOM, which React Native itself does not have.
import { frameDocument, sanitizeEmailHtml } from '@nexus-mail/domain';

window.__sanitize = (job) => {
  let answer;
  try {
    const result = sanitizeEmailHtml(job.html, window, {
      allowRemote: job.allowRemote,
      proxy: (url) => url,
      inline: (contentId) => job.inline[contentId],
    });
    answer = {
      id: job.id,
      document: frameDocument(result.html, job.allowRemote ? 'https:' : '', job.scheme),
      blockedRemote: result.blockedRemote,
    };
  } catch {
    answer = { id: job.id, failed: true };
  }
  window.ReactNativeWebView.postMessage(JSON.stringify(answer));
};
window.ReactNativeWebView.postMessage(JSON.stringify({ ready: true }));
