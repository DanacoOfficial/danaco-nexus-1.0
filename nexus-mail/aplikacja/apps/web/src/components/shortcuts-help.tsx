'use client';

import type { MessageKey } from '../i18n/messages';

/** Keys handled by the mail screen, in the order the help lists them. */
export const SHORTCUTS: readonly { keys: string; action: MessageKey }[] = [
  { keys: 'c', action: 'compose' },
  { keys: '/', action: 'search' },
  { keys: '↑ ↓', action: 'shortcutMove' },
  { keys: 'Enter', action: 'shortcutOpen' },
  { keys: 'Shift + ↑ ↓', action: 'shortcutSelect' },
  { keys: 'e', action: 'archive' },
  { keys: '# / Delete', action: 'delete' },
  { keys: 's', action: 'flag' },
  { keys: 'Ctrl + Enter', action: 'send' },
  { keys: 'Esc', action: 'close' },
  { keys: '?', action: 'shortcuts' },
];

/** Overlay listing the keyboard shortcuts (opened with "?"). */
export function ShortcutsHelp({ t, onClose }: { t: Record<MessageKey, string>; onClose: () => void }) {
  return (
    <section
      role="dialog"
      aria-labelledby="nm-shortcuts-title"
      className="nm-enter fixed top-16 left-1/2 flex w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 flex-col gap-3 rounded-2xl border border-line bg-raised p-5 shadow-xl"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
    >
      <h2 id="nm-shortcuts-title" className="text-lg font-semibold">
        {t.shortcuts}
      </h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {SHORTCUTS.map((shortcut) => (
          <div key={shortcut.keys} className="contents">
            <dt>
              <kbd className="rounded bg-subtle px-2 py-0.5 font-mono text-sm">{shortcut.keys}</kbd>
            </dt>
            <dd>{t[shortcut.action]}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        autoFocus
        className="self-end rounded-lg px-3 py-2 hover:bg-hover"
        onClick={onClose}
      >
        {t.close}
      </button>
    </section>
  );
}
