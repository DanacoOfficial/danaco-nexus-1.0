// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/folder-manager.tsx
// Responsibility:   Implements folder-manager.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import {
  Button,
  Dialog,
  Input,
  type NativeTheme,
  Select,
  Sheet,
  useStyles,
} from '@nexus-mail/design-system/native-ui';
import { type FolderEntry, folderLabelKey, type ClientTranslator } from '@nexus-mail/client-core';
import type { MailApi } from '@nexus-mail/jmap-client';

type Action =
  | { kind: 'create'; parentId: string | null }
  | { kind: 'rename'; entry: FolderEntry }
  | { kind: 'move'; entry: FolderEntry }
  | { kind: 'delete'; entry: FolderEntry };

export interface FolderManagerProps {
  visible: boolean;
  onClose: () => void;
  entries: readonly FolderEntry[];
  api: Pick<MailApi, 'createMailbox' | 'renameMailbox' | 'moveMailbox' | 'setSubscribed' | 'destroyMailbox'>;
  translator: ClientTranslator;
  /** Called after the server accepted a change, so the folder list is read again. */
  onChanged: () => void;
  /** Called with the failure when the server or the network refused. */
  onProblem: (error: unknown) => void;
}

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    row: { gap: space[1], paddingVertical: space[2], borderBottomWidth: 1, borderBottomColor: color.border },
    name: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.lg },
    tools: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    switchLabel: { flex: 1, color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
  } as const;
}

/** Ids of a folder and everything below it: a folder cannot be moved into itself or its own subfolders. */
function branchIds(entries: readonly FolderEntry[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  for (const entry of entries) {
    if (entry.parentId !== null && ids.has(entry.parentId)) ids.add(entry.id);
  }
  return ids;
}

/** The folders of the person: create, rename, move, subscribe and delete (the folders with a role stay as they are). */
export function FolderManager({ visible, onClose, entries, api, translator, onChanged, onProblem }: FolderManagerProps) {
  const styles = useStyles(createStyles);
  const t = translator.t;
  const [action, setAction] = useState<Action | null>(null);
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [withMessages, setWithMessages] = useState(false);

  const label = (entry: FolderEntry) => {
    const key = folderLabelKey(entry.role);
    return key ? t(key) : entry.name;
  };

  const open = (next: Action) => {
    setName(next.kind === 'rename' ? next.entry.name : '');
    setParent(next.kind === 'move' ? (next.entry.parentId ?? '') : '');
    setWithMessages(false);
    setAction(next);
  };

  const run = (work: () => Promise<unknown>) => {
    setAction(null);
    void work().then(onChanged, onProblem);
  };

  const confirm = () => {
    if (!action) return;
    if (action.kind === 'create') run(() => api.createMailbox(name.trim(), action.parentId));
    else if (action.kind === 'rename') run(() => api.renameMailbox(action.entry.id, name.trim()));
    else if (action.kind === 'move') run(() => api.moveMailbox(action.entry.id, parent === '' ? null : parent));
    else run(() => api.destroyMailbox(action.entry.id, withMessages));
  };

  const parentOptions =
    action?.kind === 'move'
      ? [
          { value: '', label: t('folders.moveTop') },
          ...entries
            .filter((entry) => !branchIds(entries, action.entry.id).has(entry.id))
            .map((entry) => ({ value: entry.id, label: label(entry) })),
        ]
      : [];

  return (
    <>
      <Sheet visible={visible} onClose={onClose} title={t('folders.title')} closeLabel={t('actions.close')}>
        <Button
          title={t('folders.new')}
          variant="secondary"
          onPress={() => {
            open({ kind: 'create', parentId: null });
          }}
        />
        {entries.map((entry) => (
          <View key={entry.id} style={[styles.row, { paddingLeft: entry.depth * 16 }]}>
            <Text style={styles.name}>{label(entry)}</Text>
            {entry.system ? null : (
              <View style={styles.tools}>
                <Button
                  title={t('folders.newChild')}
                  size="sm"
                  onPress={() => {
                    open({ kind: 'create', parentId: entry.id });
                  }}
                />
                <Button
                  title={t('folders.rename')}
                  size="sm"
                  onPress={() => {
                    open({ kind: 'rename', entry });
                  }}
                />
                <Button
                  title={t('folders.move')}
                  size="sm"
                  onPress={() => {
                    open({ kind: 'move', entry });
                  }}
                />
                <Button
                  title={entry.subscribed ? t('folders.unsubscribe') : t('folders.subscribe')}
                  size="sm"
                  onPress={() => {
                    run(() => api.setSubscribed(entry.id, !entry.subscribed));
                  }}
                />
                <Button
                  title={t('actions.delete')}
                  size="sm"
                  variant="danger"
                  onPress={() => {
                    open({ kind: 'delete', entry });
                  }}
                />
              </View>
            )}
          </View>
        ))}
      </Sheet>
      <Dialog
        visible={action !== null}
        onClose={() => {
          setAction(null);
        }}
        title={
          action?.kind === 'rename'
            ? t('folders.rename')
            : action?.kind === 'move'
              ? t('folders.move')
              : action?.kind === 'delete'
                ? t('folders.deleteTitle', { name: action.entry.name })
                : t(action?.kind === 'create' && action.parentId !== null ? 'folders.newChild' : 'folders.new')
        }
        closeLabel={t('actions.close')}
        footer={
          <Button
            title={action?.kind === 'delete' ? t('folders.deleteConfirm') : t('actions.save')}
            variant={action?.kind === 'delete' ? 'danger' : 'primary'}
            disabled={(action?.kind === 'create' || action?.kind === 'rename') && name.trim() === ''}
            onPress={confirm}
          />
        }
      >
        {action?.kind === 'create' || action?.kind === 'rename' ? (
          <Input label={t('folders.name')} value={name} onChangeText={setName} />
        ) : null}
        {action?.kind === 'move' ? (
          <Select
            label={t('folders.move')}
            value={parent}
            options={parentOptions}
            onChange={setParent}
            closeLabel={t('actions.close')}
          />
        ) : null}
        {action?.kind === 'delete' ? (
          <View style={styles.switchRow}>
            <Switch value={withMessages} onValueChange={setWithMessages} />
            <Text style={styles.switchLabel}>{t('folders.deleteWithMessages')}</Text>
          </View>
        ) : null}
      </Dialog>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
