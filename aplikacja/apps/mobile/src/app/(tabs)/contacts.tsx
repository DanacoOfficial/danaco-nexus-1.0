import { useEffect, useState } from 'react';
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
  contactForm,
  contactInput,
  describeError,
  isContactEmpty,
  NeedsConnectionError,
} from '@nexus-mail/client-core';
import { useLoad } from '@nexus-mail/client-core/react';
import { type ContactCard, contactName } from '@nexus-mail/jmap-client';
import { Screen } from '../../components/screen';
import { FailureState, LoadingState } from '../../components/states';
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
  const styles = useStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const { account } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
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

  const loaded = useLoad(async () => {
    if (!account) throw new NeedsConnectionError();
    const api = await account.contacts();
    const [cards, books] = await Promise.all([api.search(debounced, 300), api.addressBooks()]);
    return { cards, books };
  }, [account, debounced]);

  const fail = (error: unknown) => {
    const human = describeError(error);
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const save = async () => {
    if (!editing || !account || loaded.status !== 'ready' || isContactEmpty(editing.form)) return;
    const book = loaded.data.books.find((entry) => entry.isDefault) ?? loaded.data.books[0];
    if (!book) return;
    try {
      await (await account.contacts()).save(contactInput(editing.form, book.id), editing.card?.id);
      setEditing(null);
      loaded.reload();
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
      {loaded.status === 'loading' ? <LoadingState /> : null}
      {loaded.status === 'failed' ? <FailureState error={loaded.error} onRetry={loaded.reload} /> : null}
      {loaded.status === 'ready' ? (
        <FlatList
          data={loaded.data.cards}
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
                      await (await account?.contacts())?.remove(editing.card?.id ?? '');
                      setEditing(null);
                      loaded.reload();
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
