// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/(tabs)/contacts.tsx
// Responsibility:   Implements contacts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import {
  Button,
  Dialog,
  EmptyState,
  Input,
  type NativeTheme,
  Select,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import {
  type ContactContext,
  type ContactDraft,
  type ContactsController,
  type LabelledValue,
  MAX_PHOTO_BYTES,
  cardFromDraft,
  contactDraftFromCard,
  contactDraftProblem,
  describeError,
  emptyContactDraft,
  toBase64,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { type ContactCard, type DirectoryEntry, contactName } from '@nexus-mail/jmap-client';
import { Screen } from '../../components/screen';
import { ConnectionNotice } from '../../components/connection-notice';
import { LoadingState } from '../../components/states';
import { useAccount } from '../../runtime/account-provider';
import { pickFiles, pickPhotos, readFile, saveToCache } from '../../share/files';
import { hand } from '../../share/pending-compose';
import { useUi } from '../../runtime/ui-context';

const DIRECTORY = 'directory';
const GROUP_PREFIX = 'group:';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    tools: { gap: space[2], padding: space[3], borderBottomWidth: 1, borderBottomColor: color.border },
    card: {
      minHeight: theme.control.lg + space[4],
      justifyContent: 'center',
      paddingHorizontal: space[4],
      paddingVertical: space[2],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
    },
    name: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    address: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    form: { gap: space[3] },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    member: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    photo: { width: 64, height: 64, borderRadius: 32 },
  } as const;
}

export default function ContactsScreen() {
  const { collaboration } = useAccount();
  const { translator } = useUi();
  if (!collaboration.people) return <EmptyState title={translator.t('errors.moduleUnavailable')} />;
  return <Contacts people={collaboration.people} />;
}

function Contacts({ people }: { people: ContactsController }) {
  const styles = useStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const { translator } = useUi();
  const t = translator.t;
  const state = useObservable(people);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [source, setSource] = useState('');
  const [directory, setDirectory] = useState<DirectoryEntry[]>([]);
  const [editing, setEditing] = useState<{ card: ContactCard | null; draft: ContactDraft } | null>(null);
  const [group, setGroup] = useState<{ card: ContactCard | null; name: string; members: string[] } | null>(
    null,
  );
  const [duplicates, setDuplicates] = useState<ReturnType<ContactsController['duplicates']> | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(query);
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  const groups = useMemo(() => state.cards.filter((card) => card.kind === 'group'), [state.cards]);

  useEffect(() => {
    if (source !== DIRECTORY) return;
    let current = true;
    void people.browseDirectory(debounced).then((entries) => {
      if (current) setDirectory(entries);
    });
    return () => {
      current = false;
    };
  }, [people, source, debounced]);

  const openedGroup = source.startsWith(GROUP_PREFIX)
    ? groups.find((card) => card.id === source.slice(GROUP_PREFIX.length))
    : undefined;

  const cards = useMemo(() => {
    const needle = debounced.trim().toLowerCase();
    const members = openedGroup ? new Set(Object.keys(openedGroup.members ?? {})) : null;
    const real = state.cards.filter(
      (card) =>
        card.kind !== 'group' && (members === null || (card.uid !== undefined && members.has(card.uid))),
    );
    const matching =
      needle === ''
        ? real
        : real.filter((card) =>
            [contactName(card), ...Object.values(card.emails ?? {}).map((entry) => entry.address)].some(
              (text) => text.toLowerCase().includes(needle),
            ),
          );
    return matching.sort((a, b) => contactName(a).localeCompare(contactName(b)));
  }, [state.cards, openedGroup, debounced]);

  const bookId = people.defaultBook()?.id ?? '';

  const fail = (error: unknown) => {
    const human = describeError(error);
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const save = async () => {
    if (!editing) return;
    const problem = contactDraftProblem(editing.draft);
    if (problem) {
      toast.show({
        title: t(problem === 'empty' ? 'contacts.emptyContact' : 'contacts.invalidEmail'),
        tone: 'danger',
      });
      return;
    }
    if (editing.draft.bookId === '') return;
    try {
      await people.saveCard(cardFromDraft(editing.draft, editing.card), editing.card ?? undefined);
      setEditing(null);
    } catch (error) {
      fail(error);
    }
  };

  const set = (patch: Partial<ContactDraft>) => {
    setEditing((current) => (current ? { ...current, draft: { ...current.draft, ...patch } } : current));
  };
  const setValue = (key: 'emails' | 'phones', index: number, patch: Partial<LabelledValue>) => {
    setEditing((current) =>
      current
        ? {
            ...current,
            draft: {
              ...current.draft,
              [key]: current.draft[key].map((entry, at) => (at === index ? { ...entry, ...patch } : entry)),
            },
          }
        : current,
    );
  };
  const addValue = (key: 'emails' | 'phones') => {
    setEditing((current) =>
      current
        ? {
            ...current,
            draft: {
              ...current.draft,
              [key]: [...current.draft[key], { value: '', context: '' as ContactContext }],
            },
          }
        : current,
    );
  };

  const contextOptions = [
    { value: '', label: t('contacts.contextNone') },
    { value: 'work', label: t('contacts.contextWork') },
    { value: 'private', label: t('contacts.contextPrivate') },
  ];

  const importFile = async () => {
    if (bookId === '') return;
    try {
      const [file] = await pickFiles();
      if (!file) return;
      const kind = /\.csv$/i.test(file.name) ? 'csv' : 'vcard';
      const count = await people.importFile(
        new TextDecoder().decode(await readFile(file.path)),
        kind,
        bookId,
      );
      toast.show({ title: t('contacts.imported', { count }), tone: 'success' });
    } catch (error) {
      fail(error);
    }
  };

  const exportFile = async (kind: 'vcard' | 'csv') => {
    try {
      const uri = saveToCache(
        kind === 'vcard' ? 'kontakty.vcf' : 'kontakty.csv',
        new TextEncoder().encode(people.exportFile(kind, [])),
      );
      await Sharing.shareAsync(uri, {
        mimeType: kind === 'vcard' ? 'text/vcard' : 'text/csv',
        dialogTitle: t('contacts.export'),
      });
    } catch (error) {
      fail(error);
    }
  };

  const choosePhoto = async () => {
    try {
      const [file] = await pickPhotos();
      if (!file) return;
      const bytes = await readFile(file.path);
      if (bytes.length > MAX_PHOTO_BYTES) {
        toast.show({ title: t('contacts.photoFailed'), tone: 'danger' });
        return;
      }
      set({ photo: `data:${file.type ?? 'image/jpeg'};base64,${toBase64(bytes)}` });
    } catch {
      toast.show({ title: t('contacts.photoFailed'), tone: 'danger' });
    }
  };

  const everyone = state.cards.filter((card) => card.kind !== 'group' && card.uid !== undefined);
  const sourceOptions = [
    { value: '', label: t('contacts.sourceAll') },
    { value: DIRECTORY, label: t('contacts.sourceDirectory') },
    ...groups.map((card) => ({ value: `${GROUP_PREFIX}${card.id}`, label: contactName(card) })),
  ];

  const runGroup = async (action: () => Promise<void>) => {
    try {
      await action();
      setGroup(null);
    } catch (error) {
      fail(error);
    }
  };

  return (
    <Screen>
      <ConnectionNotice />
      <View style={styles.tools}>
        <Input label={t('contacts.search')} value={query} onChangeText={setQuery} autoCapitalize="none" />
        <Select
          label={t('contacts.title')}
          value={source}
          closeLabel={t('actions.close')}
          options={sourceOptions}
          onChange={setSource}
        />
        <View style={styles.row}>
          <Button
            title={t('contacts.new')}
            variant="primary"
            onPress={() => {
              setEditing({ card: null, draft: emptyContactDraft(bookId) });
            }}
          />
          <Button
            title={t('contacts.newGroup')}
            onPress={() => {
              setGroup({ card: null, name: '', members: [] });
            }}
          />
          {openedGroup ? (
            <Button
              title={t('contacts.groupMembers')}
              onPress={() => {
                setGroup({
                  card: openedGroup,
                  name: contactName(openedGroup),
                  members: Object.keys(openedGroup.members ?? {}),
                });
              }}
            />
          ) : null}
        </View>
        <View style={styles.row}>
          <Button title={t('contacts.import')} size="sm" onPress={() => void importFile()} />
          <Button title={t('contacts.exportVcard')} size="sm" onPress={() => void exportFile('vcard')} />
          <Button title={t('contacts.exportCsv')} size="sm" onPress={() => void exportFile('csv')} />
          <Button
            title={t('contacts.duplicates')}
            size="sm"
            onPress={() => {
              setDuplicates(people.duplicates());
            }}
          />
        </View>
      </View>
      {!state.loaded ? <LoadingState /> : null}
      {state.loaded && source === DIRECTORY ? (
        <FlatList
          data={directory}
          keyExtractor={(entry) => entry.id}
          ListEmptyComponent={<EmptyState title={t('contacts.empty')} />}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              style={styles.card}
              onPress={() => {
                hand({ to: item.email });
                router.push('/compose');
              }}
            >
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.address}>{item.email}</Text>
            </Pressable>
          )}
        />
      ) : null}
      {state.loaded && source !== DIRECTORY ? (
        <FlatList
          data={cards}
          keyExtractor={(card) => card.id}
          ListEmptyComponent={<EmptyState title={t('contacts.empty')} />}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              style={styles.card}
              onPress={() => {
                setEditing({ card: item, draft: contactDraftFromCard(item) });
              }}
            >
              <Text style={styles.name}>{contactName(item)}</Text>
              <Text style={styles.address}>{Object.values(item.emails ?? {})[0]?.address ?? ''}</Text>
            </Pressable>
          )}
        />
      ) : null}
      <Dialog
        visible={editing !== null}
        onClose={() => {
          setEditing(null);
        }}
        title={editing?.card ? contactName(editing.card) : t('contacts.new')}
        closeLabel={t('actions.close')}
        dismissOnBackdrop={false}
        footer={
          <>
            {editing?.card ? (
              <Button
                title={t('contacts.delete')}
                variant="danger"
                onPress={() => {
                  void (async () => {
                    try {
                      await people.removeCard(editing.card?.id ?? '');
                      setEditing(null);
                    } catch (error) {
                      fail(error);
                    }
                  })();
                }}
              />
            ) : null}
            <Button title={t('actions.save')} variant="primary" onPress={() => void save()} />
          </>
        }
      >
        {editing ? (
          <ScrollView contentContainerStyle={styles.form}>
            <View style={styles.row}>
              {editing.draft.photo ? (
                <Image
                  source={{ uri: editing.draft.photo }}
                  style={styles.photo}
                  accessibilityLabel={t('contacts.photo')}
                />
              ) : null}
              <Button title={t('contacts.photoChoose')} size="sm" onPress={() => void choosePhoto()} />
              {editing.draft.photo ? (
                <Button
                  title={t('contacts.photoRemove')}
                  size="sm"
                  onPress={() => {
                    set({ photo: null });
                  }}
                />
              ) : null}
            </View>
            <Input
              label={t('contacts.given')}
              value={editing.draft.given}
              onChangeText={(given) => {
                set({ given });
              }}
            />
            <Input
              label={t('contacts.surname')}
              value={editing.draft.surname}
              onChangeText={(surname) => {
                set({ surname });
              }}
            />
            <Input
              label={t('contacts.nickname')}
              value={editing.draft.nickname}
              onChangeText={(nickname) => {
                set({ nickname });
              }}
            />
            <Input
              label={t('contacts.organization')}
              value={editing.draft.organization}
              onChangeText={(organization) => {
                set({ organization });
              }}
            />
            <Input
              label={t('contacts.jobTitle')}
              value={editing.draft.title}
              onChangeText={(title) => {
                set({ title });
              }}
            />
            {editing.draft.emails.map((entry, index) => (
              <View key={`e${String(index)}`} style={styles.form}>
                <Input
                  label={t('contacts.email')}
                  value={entry.value}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  onChangeText={(value) => {
                    setValue('emails', index, { value });
                  }}
                />
                <Select
                  label={t('contacts.contextNone')}
                  value={entry.context}
                  closeLabel={t('actions.close')}
                  options={contextOptions}
                  onChange={(context) => {
                    setValue('emails', index, { context: context as ContactContext });
                  }}
                />
              </View>
            ))}
            <Button
              title={t('contacts.addEmail')}
              size="sm"
              onPress={() => {
                addValue('emails');
              }}
            />
            {editing.draft.phones.map((entry, index) => (
              <View key={`p${String(index)}`} style={styles.form}>
                <Input
                  label={t('contacts.phone')}
                  value={entry.value}
                  keyboardType="phone-pad"
                  onChangeText={(value) => {
                    setValue('phones', index, { value });
                  }}
                />
                <Select
                  label={t('contacts.contextNone')}
                  value={entry.context}
                  closeLabel={t('actions.close')}
                  options={contextOptions}
                  onChange={(context) => {
                    setValue('phones', index, { context: context as ContactContext });
                  }}
                />
              </View>
            ))}
            <Button
              title={t('contacts.addPhone')}
              size="sm"
              onPress={() => {
                addValue('phones');
              }}
            />
            <Input
              label={t('contacts.street')}
              value={editing.draft.street}
              onChangeText={(street) => {
                set({ street });
              }}
            />
            <Input
              label={t('contacts.postcode')}
              value={editing.draft.postcode}
              onChangeText={(postcode) => {
                set({ postcode });
              }}
            />
            <Input
              label={t('contacts.city')}
              value={editing.draft.city}
              onChangeText={(city) => {
                set({ city });
              }}
            />
            <Input
              label={t('contacts.country')}
              value={editing.draft.country}
              onChangeText={(country) => {
                set({ country });
              }}
            />
            <Input
              label={t('contacts.birthday')}
              value={editing.draft.birthday}
              placeholder="RRRR-MM-DD"
              keyboardType="numbers-and-punctuation"
              onChangeText={(birthday) => {
                set({ birthday });
              }}
            />
            <Input
              label={t('contacts.url')}
              value={editing.draft.url}
              autoCapitalize="none"
              keyboardType="url"
              onChangeText={(url) => {
                set({ url });
              }}
            />
            <Input
              label={t('contacts.note')}
              multiline
              value={editing.draft.notes}
              onChangeText={(notes) => {
                set({ notes });
              }}
            />
            {editing.draft.emails[0]?.value ? (
              <View style={styles.row}>
                <Button
                  title={t('contacts.write')}
                  onPress={() => {
                    hand({ to: editing.draft.emails[0]?.value ?? '' });
                    setEditing(null);
                    router.push('/compose');
                  }}
                />
              </View>
            ) : null}
          </ScrollView>
        ) : null}
      </Dialog>
      <Dialog
        visible={group !== null}
        onClose={() => {
          setGroup(null);
        }}
        title={group?.card ? contactName(group.card) : t('contacts.newGroup')}
        closeLabel={t('actions.close')}
        dismissOnBackdrop={false}
        footer={
          <>
            {group?.card ? (
              <Button
                title={t('contacts.deleteGroup')}
                variant="danger"
                onPress={() => {
                  const existing = group.card;
                  if (existing) void runGroup(() => people.removeCard(existing.id));
                }}
              />
            ) : null}
            <Button
              title={t('contacts.saveGroup')}
              variant="primary"
              disabled={!group || group.name.trim() === ''}
              onPress={() => {
                if (group)
                  void runGroup(() =>
                    people.saveGroup(group.name.trim(), group.members, group.card ?? undefined),
                  );
              }}
            />
          </>
        }
      >
        {group ? (
          <ScrollView contentContainerStyle={styles.form}>
            <Input
              label={t('contacts.groupName')}
              value={group.name}
              onChangeText={(name) => {
                setGroup({ ...group, name });
              }}
            />
            {everyone.map((card) => {
              const uid = card.uid ?? '';
              return (
                <View key={card.id} style={styles.member}>
                  <Switch
                    value={group.members.includes(uid)}
                    accessibilityLabel={contactName(card)}
                    onValueChange={(on) => {
                      setGroup({
                        ...group,
                        members: on
                          ? [...group.members, uid]
                          : group.members.filter((entry) => entry !== uid),
                      });
                    }}
                  />
                  <Text style={styles.name}>{contactName(card)}</Text>
                </View>
              );
            })}
          </ScrollView>
        ) : null}
      </Dialog>
      <Dialog
        visible={duplicates !== null}
        onClose={() => {
          setDuplicates(null);
        }}
        title={t('contacts.duplicates')}
        closeLabel={t('actions.close')}
      >
        {duplicates ? (
          <ScrollView contentContainerStyle={styles.form}>
            <Text style={styles.address}>
              {duplicates.length === 0 ? t('contacts.duplicatesNone') : t('contacts.duplicatesIntro')}
            </Text>
            {duplicates.map((found) => (
              <View key={found.ids.join('|')} style={styles.form}>
                {found.ids.map((id) => {
                  const card = state.cards.find((entry) => entry.id === id);
                  return card ? (
                    <Text key={id} style={styles.name}>
                      {contactName(card)}
                    </Text>
                  ) : null;
                })}
                <Text style={styles.address}>
                  {found.reasons
                    .map((reason) =>
                      t(
                        reason === 'email'
                          ? 'contacts.reasonEmail'
                          : reason === 'phone'
                            ? 'contacts.reasonPhone'
                            : 'contacts.reasonName',
                      ),
                    )
                    .join(', ')}
                </Text>
                <Button
                  title={t('contacts.merge')}
                  size="sm"
                  onPress={() => {
                    const [primary, ...others] = found.ids;
                    if (primary === undefined) return;
                    void people
                      .merge(primary, others)
                      .then(() => {
                        setDuplicates(people.duplicates());
                      })
                      .catch(fail);
                  }}
                />
              </View>
            ))}
          </ScrollView>
        ) : null}
      </Dialog>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
