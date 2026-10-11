import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Button,
  Dialog,
  EmptyState,
  Input,
  type NativeTheme,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import {
  type ContactForm,
  type ContactsController,
  contactForm,
  contactInput,
  describeError,
  isContactEmpty,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { type ContactCard, contactName } from '@nexus-mail/jmap-client';
import { Screen } from '../../components/screen';
import { LoadingState } from '../../components/states';
import { useAccount } from '../../runtime/account-provider';
import { hand } from '../../share/pending-compose';
import { useUi } from '../../runtime/ui-context';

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
  const [editing, setEditing] = useState<{ card: ContactCard | null; form: ContactForm } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(query);
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  const cards = useMemo(() => {
    const needle = debounced.trim().toLowerCase();
    const real = state.cards.filter((card) => card.kind !== 'group');
    const matching =
      needle === ''
        ? real
        : real.filter((card) =>
            [contactName(card), ...Object.values(card.emails ?? {}).map((entry) => entry.address)].some(
              (text) => text.toLowerCase().includes(needle),
            ),
          );
    return matching.sort((a, b) => contactName(a).localeCompare(contactName(b)));
  }, [state.cards, debounced]);

  const fail = (error: unknown) => {
    const human = describeError(error);
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const save = async () => {
    const book = people.defaultBook();
    if (!editing || !book || isContactEmpty(editing.form)) return;
    try {
      await people.saveCard(contactInput(editing.form, book.id), editing.card ?? undefined);
      setEditing(null);
    } catch (error) {
      fail(error);
    }
  };

  const set = (patch: Partial<ContactForm>) => {
    setEditing((current) => (current ? { ...current, form: { ...current.form, ...patch } } : current));
  };

  return (
    <Screen>
      <View style={styles.tools}>
        <Input label={t('contacts.search')} value={query} onChangeText={setQuery} autoCapitalize="none" />
        <Button
          title={t('contacts.new')}
          variant="primary"
          onPress={() => {
            setEditing({ card: null, form: contactForm(null) });
          }}
        />
      </View>
      {!state.loaded ? <LoadingState /> : null}
      {state.loaded ? (
        <FlatList
          data={cards}
          keyExtractor={(card) => card.id}
          ListEmptyComponent={<EmptyState title={t('contacts.empty')} />}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              style={styles.card}
              onPress={() => {
                setEditing({ card: item, form: contactForm(item) });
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
            <Button
              title={t('actions.save')}
              variant="primary"
              disabled={editing ? isContactEmpty(editing.form) : true}
              onPress={() => void save()}
            />
          </>
        }
      >
        {editing ? (
          <ScrollView contentContainerStyle={styles.form}>
            <Input
              label={t('contacts.name')}
              value={editing.form.name}
              onChangeText={(name) => {
                set({ name });
              }}
            />
            <Input
              label={t('contacts.email')}
              value={editing.form.email}
              autoCapitalize="none"
              keyboardType="email-address"
              onChangeText={(email) => {
                set({ email });
              }}
            />
            <Input
              label={t('contacts.phone')}
              value={editing.form.phone}
              keyboardType="phone-pad"
              onChangeText={(phone) => {
                set({ phone });
              }}
            />
            <Input
              label={t('contacts.organization')}
              value={editing.form.organization}
              onChangeText={(organization) => {
                set({ organization });
              }}
            />
            <Input
              label={t('contacts.note')}
              multiline
              value={editing.form.note}
              onChangeText={(note) => {
                set({ note });
              }}
            />
            {editing.form.email ? (
              <View style={styles.row}>
                <Button
                  title={t('contacts.write')}
                  onPress={() => {
                    hand({ to: editing.form.email });
                    setEditing(null);
                    router.push('/compose');
                  }}
                />
              </View>
            ) : null}
          </ScrollView>
        ) : null}
      </Dialog>
    </Screen>
  );
}
