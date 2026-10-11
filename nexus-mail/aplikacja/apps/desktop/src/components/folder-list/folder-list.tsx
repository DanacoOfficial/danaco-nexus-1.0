import { type CSSProperties, useState } from 'react';
import { Button, CountBadge, Dialog, Input } from '@nexus-mail/design-system/web';
import { type FolderEntry, folderLabelKey } from '@nexus-mail/client-core';
import { useApp } from '../../app-context.js';
import './folder-list.css';

export interface FolderListProps {
  entries: readonly FolderEntry[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onCompose: () => void;
  onCreate: (name: string, parentId: string | null) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

type Editing = { kind: 'create'; parentId: string | null } | { kind: 'rename'; entry: FolderEntry };

export function FolderList({
  entries,
  activeId,
  onSelect,
  onCompose,
  onCreate,
  onRename,
  onDelete,
}: FolderListProps) {
  const { translator } = useApp();
  const t = translator.t;
  const [editing, setEditing] = useState<Editing | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const label = (entry: FolderEntry) => {
    const key = folderLabelKey(entry.role);
    return key ? t(key) : entry.name;
  };

  const close = () => {
    setEditing(null);
    setName('');
  };

  const submit = async () => {
    if (!editing || name.trim() === '') return;
    setBusy(true);
    try {
      if (editing.kind === 'create') await onCreate(name.trim(), editing.parentId);
      else await onRename(editing.entry.id, name.trim());
      close();
    } finally {
      setBusy(false);
    }
  };

  return (
    <nav className="folder-list" aria-label={t('folders.title')}>
      <div className="folder-list-compose">
        <Button variant="primary" onClick={onCompose}>
          {t('actions.compose')}
        </Button>
      </div>
      <ul className="folder-list-items">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="folder-list-item"
            style={{ '--folder-depth': entry.depth } as CSSProperties}
          >
            <button
              type="button"
              className="folder-list-button"
              aria-current={entry.id === activeId ? 'page' : undefined}
              onClick={() => {
                onSelect(entry.id);
              }}
            >
              <span className="folder-list-name">{label(entry)}</span>
              {entry.unread > 0 ? <CountBadge count={entry.unread} label={t('mail.unread')} /> : null}
            </button>
            {entry.system ? null : (
              <span className="folder-list-tools">
                <button
                  type="button"
                  className="folder-list-tool"
                  aria-label={`${t('folders.rename')}: ${entry.name}`}
                  onClick={() => {
                    setName(entry.name);
                    setEditing({ kind: 'rename', entry });
                  }}
                >
                  {t('folders.rename')}
                </button>
                <button
                  type="button"
                  className="folder-list-tool"
                  aria-label={`${t('folders.delete')}: ${entry.name}`}
                  onClick={() => {
                    void onDelete(entry.id);
                  }}
                >
                  {t('actions.delete')}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="folder-list-footer">
        <Button
          variant="ghost"
          onClick={() => {
            setEditing({ kind: 'create', parentId: null });
          }}
        >
          {t('folders.new')}
        </Button>
      </div>
      <Dialog
        open={editing !== null}
        onClose={close}
        title={editing?.kind === 'rename' ? t('folders.rename') : t('folders.new')}
        closeLabel={t('actions.close')}
        footer={
          <>
            <Button onClick={close}>{t('actions.cancel')}</Button>
            <Button variant="primary" loading={busy} onClick={() => void submit()}>
              {t('actions.save')}
            </Button>
          </>
        }
      >
        <Input
          label={t('folders.name')}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </Dialog>
    </nav>
  );
}
