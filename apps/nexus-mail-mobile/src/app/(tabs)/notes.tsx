// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/(tabs)/notes.tsx
// Responsibility:   Implements notes.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Button,
  Chip,
  Dialog,
  EmptyState,
  Input,
  type NativeTheme,
  Select,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import { describeError, saveFormattedNote } from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import {
  addLink,
  cleanTag,
  eventLink,
  filterNotes,
  noteExcerpt,
  removeLink,
  tagCounts,
} from '@nexus-mail/domain';
import type { Note, NoteFolder, NoteLink } from '@nexus-mail/jmap-client';
import { Screen } from '../../components/screen';
import { ConnectionNotice } from '../../components/connection-notice';
import { LoadingState } from '../../components/states';
import { useAccount } from '../../runtime/account-provider';
import { useUi } from '../../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    tools: { gap: space[2], padding: space[3], borderBottomWidth: 1, borderBottomColor: color.border },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    item: {
      minHeight: theme.control.lg + space[4],
      justifyContent: 'center',
      gap: 2,
      paddingHorizontal: space[4],
      paddingVertical: space[2],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
    },
    title: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: fontWeight.semibold,
    },
    date: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    form: { gap: space[3] },
  } as const;
}

interface Draft {
  /** The note being edited; null for a new one. */
  note: Note | null;
  title: string;
  text: string;
  tags: string[];
  tagText: string;
}

export default function NotesScreen() {
  const styles = useStyles(createStyles);
  const toast = useToast();
  const router = useRouter();
  const { collaboration } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const controller = collaboration.notes;
  const state = useObservable(controller);
  const [query, setQuery] = useState('');
  const [folderId, setFolderId] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [folderDialog, setFolderDialog] = useState<{ folder: NoteFolder | null; name: string } | null>(null);

  const root = controller.rootFolder();
  const notes = useMemo(
    () => filterNotes(state.notes, { text: query, tag, folderId, pinnedOnly }),
    [state.notes, query, tag, folderId, pinnedOnly],
  );
  const tags = useMemo(() => tagCounts(state.notes), [state.notes]);
  const events = (collaboration.planner?.snapshot().objects ?? [])
    .filter((object) => object['@type'] !== 'Task')
    .sort((a, b) => (b.start ?? '').localeCompare(a.start ?? ''))
    .flatMap((object) => eventLink(object) ?? [])
    .slice(0, 50);
  // The note as it is stored now: pin, folder and links change at once, text and labels with "Save".
  const current = draft?.note ? (state.notes.find((note) => note.id === draft.note?.id) ?? draft.note) : null;

  const fail = (error: unknown) => {
    const human = describeError(error);
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const save = async () => {
    if (!draft) return;
    try {
      await saveFormattedNote(
        controller,
        { title: draft.title.trim(), text: draft.text, tags: draft.tags.map(cleanTag).filter(Boolean) },
        current,
        folderId,
      );
      setDraft(null);
    } catch (error) {
      fail(error);
    }
  };

  const guarded = (work: Promise<unknown>) => {
    work.catch(fail);
  };

  const remove = async () => {
    if (!current) return;
    try {
      await controller.remove(current);
      setDraft(null);
    } catch (error) {
      fail(error);
    }
  };

  const open = (note: Note) => {
    setDraft({ note, title: note.title, text: note.text, tags: note.tags, tagText: '' });
  };

  const addTag = () => {
    if (!draft) return;
    const added = cleanTag(draft.tagText);
    if (!added || draft.tags.some((entry) => entry.toLowerCase() === added.toLowerCase())) {
      setDraft({ ...draft, tagText: '' });
      return;
    }
    setDraft({ ...draft, tags: [...draft.tags, added], tagText: '' });
  };

  const openLink = (link: NoteLink) => {
    setDraft(null);
    if (link.type === 'message') router.push({ pathname: '/(tabs)/mail', params: { q: link.title } });
    else router.push('/(tabs)/calendar');
  };

  const mark = (insert: string) => {
    if (!draft) return;
    const separator = draft.text === '' || draft.text.endsWith('\n') ? '' : '\n';
    setDraft({
      ...draft,
      text: `${draft.text}${insert.startsWith('\n') ? separator : ''}${insert.replace(/^\n/, '')}`,
    });
  };

  const linkOptions = events.filter(
    (link) => !current?.links.some((entry) => entry.type === link.type && entry.ref === link.ref),
  );

  return (
    <Screen>
      <ConnectionNotice />
      <View style={styles.tools}>
        <Input label={t('notes.search')} value={query} onChangeText={setQuery} autoCapitalize="none" />
        <Select
          label={t('notes.folders')}
          value={folderId ?? ''}
          closeLabel={t('actions.close')}
          options={[
            { value: '', label: t('notes.all') },
            ...state.folders.map((folder) => ({
              value: folder.id,
              label: folder.id === root?.id ? t('notes.title') : folder.name,
            })),
          ]}
          onChange={(value) => {
            setFolderId(value === '' ? null : value);
          }}
        />
        <View style={styles.row}>
          <Chip
            title={t('notes.pinnedOnly')}
            selected={pinnedOnly}
            onPress={() => {
              setPinnedOnly(!pinnedOnly);
            }}
          />
          {tags.map((entry) => (
            <Chip
              key={entry.tag}
              title={`${entry.tag} ${String(entry.count)}`}
              selected={tag === entry.tag}
              onPress={() => {
                setTag(tag === entry.tag ? null : entry.tag);
              }}
            />
          ))}
        </View>
        <View style={styles.row}>
          <Button
            title={t('notes.new')}
            variant="primary"
            disabled={!root}
            onPress={() => {
              setDraft({ note: null, title: '', text: '', tags: [], tagText: '' });
            }}
          />
          <Button
            title={t('notes.folderNew')}
            disabled={!state.online}
            onPress={() => {
              setFolderDialog({ folder: null, name: '' });
            }}
          />
          {folderId !== null && folderId !== root?.id ? (
            <Button
              title={t('notes.folderRename')}
              disabled={!state.online}
              onPress={() => {
                const folder = state.folders.find((entry) => entry.id === folderId) ?? null;
                if (folder) setFolderDialog({ folder, name: folder.name });
              }}
            />
          ) : null}
        </View>
      </View>
      {!state.loaded ? <LoadingState /> : null}
      {state.loaded ? (
        <FlatList
          data={notes}
          keyExtractor={(note) => note.id}
          ListEmptyComponent={
            <EmptyState title={state.notes.length === 0 ? t('notes.empty') : t('notes.noResults')} />
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              style={styles.item}
              onPress={() => {
                open(item);
              }}
            >
              <Text style={styles.title} numberOfLines={1}>
                {item.pinned ? `${t('notes.pinnedOnly')} · ` : ''}
                {item.title || t('notes.untitled')}
              </Text>
              <Text style={styles.date} numberOfLines={2}>
                {noteExcerpt(item)}
              </Text>
              <Text style={styles.date}>
                {translator.formatDate(item.updatedAt, 'date')}
                {item.tags.length > 0 ? ` · ${item.tags.join(', ')}` : ''}
              </Text>
            </Pressable>
          )}
        />
      ) : null}
      <Dialog
        visible={draft !== null}
        onClose={() => {
          setDraft(null);
        }}
        title={draft?.note ? draft.title || t('notes.untitled') : t('notes.new')}
        closeLabel={t('actions.close')}
        dismissOnBackdrop={false}
        footer={
          <>
            {current ? (
              <Button title={t('notes.delete')} variant="danger" onPress={() => void remove()} />
            ) : null}
            <Button title={t('actions.save')} variant="primary" onPress={() => void save()} />
          </>
        }
      >
        {draft ? (
          <ScrollView contentContainerStyle={styles.form}>
            <Input
              label={t('notes.noteTitle')}
              value={draft.title}
              onChangeText={(title) => {
                setDraft({ ...draft, title });
              }}
            />
            <View style={styles.row}>
              <Button
                title="B"
                size="sm"
                accessibilityLabel={t('notes.bold')}
                onPress={() => {
                  mark('**tekst**');
                }}
              />
              <Button
                title="I"
                size="sm"
                accessibilityLabel={t('notes.italic')}
                onPress={() => {
                  mark('*tekst*');
                }}
              />
              <Button
                title="H"
                size="sm"
                accessibilityLabel={t('notes.heading')}
                onPress={() => {
                  mark('\n# ');
                }}
              />
              <Button
                title="•"
                size="sm"
                accessibilityLabel={t('notes.list')}
                onPress={() => {
                  mark('\n- ');
                }}
              />
              <Button
                title="1."
                size="sm"
                accessibilityLabel={t('notes.numbered')}
                onPress={() => {
                  mark('\n1. ');
                }}
              />
              <Button
                title=">"
                size="sm"
                accessibilityLabel={t('notes.quote')}
                onPress={() => {
                  mark('\n> ');
                }}
              />
            </View>
            <Input
              label={t('notes.text')}
              hint={t('notes.formatHint')}
              multiline
              value={draft.text}
              onChangeText={(text) => {
                setDraft({ ...draft, text });
              }}
            />
            <View style={styles.row}>
              {draft.tags.map((entry) => (
                <Chip
                  key={entry}
                  title={entry}
                  selected
                  removeLabel={t('notes.tagRemove', { tag: entry })}
                  onRemove={() => {
                    setDraft({ ...draft, tags: draft.tags.filter((item) => item !== entry) });
                  }}
                />
              ))}
            </View>
            <Input
              label={t('notes.tagAdd')}
              value={draft.tagText}
              autoCapitalize="none"
              onChangeText={(tagText) => {
                setDraft({ ...draft, tagText });
              }}
              onSubmitEditing={addTag}
            />
            {current ? (
              <>
                <View style={styles.row}>
                  <Button
                    title={current.pinned ? t('notes.unpin') : t('notes.pin')}
                    variant={current.pinned ? 'primary' : 'secondary'}
                    onPress={() => {
                      guarded(controller.setPinned(current, !current.pinned));
                    }}
                  />
                </View>
                <Select
                  label={t('notes.folder')}
                  value={current.folderId}
                  closeLabel={t('actions.close')}
                  options={state.folders.map((folder) => ({ value: folder.id, label: folder.name }))}
                  onChange={(value) => {
                    guarded(controller.move(current, value));
                  }}
                />
                <Text style={styles.title}>{t('notes.links')}</Text>
                {current.links.map((link) => (
                  <View key={`${link.type}:${link.ref}`} style={styles.row}>
                    <Button
                      title={`${link.type === 'message' ? t('notes.linkMessage') : t('notes.linkEvent')}: ${link.title || t('notes.untitled')}`}
                      size="sm"
                      onPress={() => {
                        openLink(link);
                      }}
                    />
                    <Button
                      title="×"
                      size="sm"
                      accessibilityLabel={t('notes.linkRemove', { title: link.title })}
                      onPress={() => {
                        guarded(controller.setLinks(current, removeLink(current.links, link)));
                      }}
                    />
                  </View>
                ))}
                {linkOptions.length > 0 ? (
                  <Select
                    label={t('notes.linkAdd')}
                    value=""
                    closeLabel={t('actions.close')}
                    placeholder={t('notes.linkAdd')}
                    options={linkOptions.map((link, index) => ({
                      value: String(index),
                      label: `${t('notes.linkEvent')}: ${link.title || t('notes.untitled')}`,
                    }))}
                    onChange={(value) => {
                      const chosen = linkOptions[Number(value)];
                      if (chosen) guarded(controller.setLinks(current, addLink(current.links, chosen)));
                    }}
                  />
                ) : null}
              </>
            ) : null}
          </ScrollView>
        ) : null}
      </Dialog>
      <Dialog
        visible={folderDialog !== null}
        onClose={() => {
          setFolderDialog(null);
        }}
        title={folderDialog?.folder ? t('notes.folderRename') : t('notes.folderNew')}
        closeLabel={t('actions.close')}
        footer={
          <>
            {folderDialog?.folder ? (
              <Button
                title={t('notes.folderDelete')}
                variant="danger"
                onPress={() => {
                  const target = folderDialog.folder;
                  if (!target) return;
                  controller.removeFolder(target.id).then(() => {
                    setFolderDialog(null);
                    setFolderId(null);
                  }, fail);
                }}
              />
            ) : null}
            <Button
              title={t('actions.save')}
              variant="primary"
              disabled={!folderDialog || folderDialog.name.trim() === ''}
              onPress={() => {
                if (!folderDialog) return;
                const { folder, name } = folderDialog;
                const work = folder
                  ? controller.renameFolder(folder.id, name.trim())
                  : controller.createFolder(name.trim(), folderId ?? undefined);
                work.then(() => {
                  setFolderDialog(null);
                }, fail);
              }}
            />
          </>
        }
      >
        {folderDialog ? (
          <Input
            label={t('notes.folderName')}
            value={folderDialog.name}
            onChangeText={(name) => {
              setFolderDialog({ ...folderDialog, name });
            }}
          />
        ) : null}
      </Dialog>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
