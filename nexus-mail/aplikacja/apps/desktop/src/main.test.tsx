// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ label: 'main' }));

vi.mock('@tauri-apps/api/webviewWindow', () => ({ getCurrentWebviewWindow: () => ({ label: mocks.label }) }));
vi.mock('./windows/main-window.js', () => ({ MainWindow: () => <p>okno główne</p> }));
vi.mock('./windows/compose-host.js', () => ({ ComposeHost: () => <p>okno wiadomości</p> }));

beforeEach(() => {
  vi.resetModules();
  document.body.innerHTML = '';
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('start of the desktop app', () => {
  it('shows the main window in the window the shell opens first', async () => {
    mocks.label = 'main';
    document.body.innerHTML = '<div id="root"></div>';
    await import('./main.js');
    await vi.waitFor(() => {
      expect(document.body.textContent).toBe('okno główne');
    });
  });

  it('shows the message window in a window whose label starts with compose-', async () => {
    mocks.label = 'compose-7';
    document.body.innerHTML = '<div id="root"></div>';
    await import('./main.js');
    await vi.waitFor(() => {
      expect(document.body.textContent).toBe('okno wiadomości');
    });
  });

  it('refuses to start in a page without the root element', async () => {
    mocks.label = 'main';
    await expect(import('./main.js')).rejects.toThrow('The page has no #root element');
  });
});
