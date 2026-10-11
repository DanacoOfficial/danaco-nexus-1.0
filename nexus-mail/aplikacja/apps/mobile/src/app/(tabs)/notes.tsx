import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import {
  Button,
  Dialog,
  EmptyState,
  Input,
  type NativeTheme,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import { describeError, savePlainNoteOffline } from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { sortNotes } from '@nexus-mail/domain';
import type { Note } from '@nexus-mail/jmap-client';
import { Screen } from '../../components/screen';
import { LoadingState } from '../../components/states';
import { useAccount } from '../../runtime/account-provider';
import { useUi } from '../../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    tools: { padding: space[3], borderBottomWidth: 1, borderBottomColor: color.border },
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
}

export default function NotesScreen() {
  const styles = useStyles(createStyles);
  const toast = useToast();
  const { collaboration } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const controller = collaboration.notes;
  const state = useObservable(controller);
  const notes = useMemo(() => sortNotes(state.notes), [state.notes]);
  const [draft, setDraft] = useState<Draft | null>(null);

  const fail = (error: unknown) => {
    const human = describeError(error);
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const save = async () => {
    if (!draft) return;
    try {
      await savePlainNoteOffline(controller, draft.title, draft.text, draft.note);
      setDraft(null);
    } catch (error) {
      fail(error);
    }
  };

  const remove = async () => {
    if (!draft?.note) return;
    try {
      await controller.remove(draft.note);
      setDraft(null);
    } catch (error) {
      fail(error);
    }
  };

  const open = (note: Note) => {
    setDraft({ note, title: note.title, text: note.text });
  };

  return (
    <Screen>
      <View style={styles.tools}>
        <Button
          title={t('notes.new')}
          variant="primary"
          onPress={() => {
            setDraft({ note: null, title: '', text: '' });
          }}
        />
      </View>
      {!state.loaded ? <LoadingState /> : null}
      {state.loaded ? (
        <FlatList
          data={notes}
          keyExtractor={(note) => note.id}
          ListEmptyComponent={<EmptyState title={t('notes.empty')} />}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              style={styles.item}
              onPress={() => {
                open(item);
              }}
            >
              <Text style={styles.title} numberOfLines={1}>
                {item.title || t('notes.untitled')}
              </Text>
              <Text style={styles.date}>{translator.formatDate(item.updatedAt, 'date')}</Text>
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
            {draft?.note ? (
              <Button title={t('notes.delete')} variant="danger" onPress={() => void remove()} />
            ) : null}
            <Button title={t('actions.save')} variant="primary" onPress={() => void save()} />
          </>
        }
      >
        {draft ? (
          <View style={styles.form}>
            <Input
              label={t('notes.noteTitle')}
              value={draft.title}
              onChangeText={(title) => {
                setDraft({ ...draft, title });
              }}
            />
            <Input
              label={t('notes.text')}
              multiline
              value={draft.text}
              onChangeText={(text) => {
                setDraft({ ...draft, text });
              }}
            />
          </View>
        ) : null}
      </Dialog>
    </Screen>
  );
}
