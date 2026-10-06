import { describe, expect, it, vi } from 'vitest';
import { desktopNotifier, mailChanged } from './desktop-notifications';

describe('desktopNotifier', () => {
  it('is null outside the desktop app', () => {
    expect(desktopNotifier(undefined)).toBeNull();
    expect(desktopNotifier({})).toBeNull();
  });

  it('sends a notification through the Tauri notification plugin', () => {
    const invoke = vi.fn().mockResolvedValue(undefined);
    desktopNotifier({ __TAURI_INTERNALS__: { invoke } })?.('Nexus Mail', 'Nowa wiadomość');
    expect(invoke).toHaveBeenCalledWith('plugin:notification|notify', {
      options: { title: 'Nexus Mail', body: 'Nowa wiadomość' },
    });
  });

  it('ignores a refused notification', async () => {
    const invoke = vi.fn().mockRejectedValue(new Error('denied'));
    desktopNotifier({ __TAURI_INTERNALS__: { invoke } })?.('a', 'b');
    await Promise.resolve();
    expect(invoke).toHaveBeenCalledOnce();
  });
});

describe('mailChanged', () => {
  it('detects Email among the changed types', () => {
    expect(mailChanged({ u1: { Email: 's2', Mailbox: 's3' } })).toBe(true);
    expect(mailChanged({ u1: { CalendarEvent: 's1' } })).toBe(false);
  });
});
