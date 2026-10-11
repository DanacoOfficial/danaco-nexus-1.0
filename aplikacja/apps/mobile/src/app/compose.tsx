import { useEffect, useReducer, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Button,
  type Contact,
  ContactPicker,
  Dialog,
  Editor,
  Input,
  type NativeTheme,
  Select,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import {
  type ClientTranslator,
  type ComposeSeed,
  Composer,
  ComposeSession,
  describeError,
  type HumanError,
  mailboxWithRole,
  seedToFields,
  uiLabels,
  UNDO_SECONDS,
} from '@nexus-mail/client-core';
import { formatAddress, parseAddressList } from '@nexus-mail/domain';
import type { Identity } from '@nexus-mail/jmap-client';
import { Screen } from '../components/screen';
import { FailureState, LoadingState } from '../components/states';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';
import { pickFiles, pickPhotos, readFile } from '../share/files';
import { take } from '../share/pending-compose';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    fields: { gap: space[3] },
    attachments: { gap: space[2], paddingHorizontal: space[4], paddingBottom: space[3] },
    attachment: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space[2],
      padding: space[2],
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: theme.radius.md,
    },
    attachmentName: { flex: 1, color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  } as const;
}

const toContacts = (text: string): Contact[] =>
  parseAddressList(text).valid.map((address) => ({
    id: address.email,
    name: address.name,
    email: address.email,
  }));
const fromContacts = (contacts: readonly Contact[]) =>
  contacts.map((contact) => formatAddress({ name: contact.name, email: contact.email })).join(', ');

export default function ComposeScreen() {
  const params = useLocalSearchParams<{
    mailto?: string;
    reply?: string;
    all?: string;
    forward?: string;
    draft?: string;
    shared?: string;
  }>();
  const { account, repository, identities } = useAccount();
  const { translator } = useUi();
  const [session, setSession] = useState<ComposeSession | null>(null);
  const [failure, setFailure] = useState<HumanError | null>(null);

  useEffect(() => {
    let current = true;
    const isCurrent = () => current;
    (async () => {
      const identity = identities[0];
      if (!account) throw Object.assign(new Error('offline'), { offline: true });
      if (!identity) throw new Error('no-identity');
      const mailboxes = await account.mail.mailboxes();
      const drafts = mailboxWithRole(mailboxes.list, 'drafts');
      const sent = mailboxWithRole(mailboxes.list, 'sent');
      if (!drafts || !sent) throw new Error('no-mailbox');
      const handed = params.shared === '1' ? take() : null;
      const seed: ComposeSeed = params.mailto
        ? { kind: 'mailto', url: params.mailto }
        : params.reply
          ? { kind: 'reply', emailId: params.reply, all: params.all === '1' }
          : params.forward
            ? { kind: 'forward', emailId: params.forward }
            : params.draft
              ? { kind: 'draft', emailId: params.draft }
              : handed
                ? { kind: 'fields', fields: handed.fields }
                : (() => {
                    const pending = take();
                    return pending
                      ? { kind: 'fields' as const, fields: pending.fields }
                      : { kind: 'new' as const };
                  })();
      const { fields, draftId } = await seedToFields(seed, {
        identity,
        translator,
        loadEmail: async (id) => {
          const email = await repository.message(id);
          return { accountId: account.mail.accountId, state: '', list: email ? [email] : [], notFound: [] };
        },
      });
      const composer = new Composer(account.mail, { drafts: drafts.id, sent: sent.id });
      if (draftId) composer.adopt(draftId);
      const core = await account.client.connect();
      const created = new ComposeSession(
        {
          composer,
          identities,
          upload: async (bytes, name, type) => {
            const uploaded = await account.client.upload(account.mail.accountId, bytes, type);
            return { blobId: uploaded.blobId, type: uploaded.type, name, size: uploaded.size };
          },
          pickFiles,
          readFile,
          maxUploadBytes: core.capabilities['urn:ietf:params:jmap:core'].maxSizeUpload,
        },
        fields,
      );
      if (handed && handed.files.length > 0) {
        // Shared files are attached once the form exists.
        void Promise.all(
          handed.files.map(async (file) => {
            const bytes = await readFile(file.path);
            const uploaded = await account.client.upload(account.mail.accountId, bytes, file.type);
            created.update({
              attachments: [
                ...created.fields.attachments,
                { blobId: uploaded.blobId, type: uploaded.type, name: file.name, size: uploaded.size },
              ],
            });
          }),
        );
      }
      if (isCurrent()) setSession(created);
    })().catch((error: unknown) => {
      if (!isCurrent()) return;
      setFailure(
        error instanceof Error && 'offline' in error
          ? { key: 'mail.notCached', retry: false, signIn: false }
          : describeError(error),
      );
    });
    return () => {
      current = false;
    };
  }, [
    account,
    repository,
    identities,
    translator,
    params.mailto,
    params.reply,
    params.all,
    params.forward,
    params.draft,
    params.shared,
  ]);

  useEffect(
    () => () => {
      session?.dispose();
    },
    [session],
  );

  if (failure) {
    return (
      <Screen edges={['top', 'bottom']}>
        <FailureState error={failure} />
      </Screen>
    );
  }
  if (!session) {
    return (
      <Screen edges={['top', 'bottom']}>
        <LoadingState />
      </Screen>
    );
  }
  return <ComposeForm session={session} identities={identities} translator={translator} />;
}

function ComposeForm({
  session,
  identities,
  translator,
}: {
  session: ComposeSession;
  identities: readonly Identity[];
  translator: ClientTranslator;
}) {
  const styles = useStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const { account } = useAccount();
  const t = translator.t;
  const [, redraw] = useReducer((value: number) => value + 1, 0);
  const [queries, setQueries] = useState({ to: '', cc: '', bcc: '' });
  const [suggestions, setSuggestions] = useState<Contact[]>([]);
  const [showCopies, setShowCopies] = useState(session.fields.cc !== '' || session.fields.bcc !== '');
  const [confirming, setConfirming] = useState(false);
  const { fields, status, error } = session;
  const labels = uiLabels(translator).contacts;

  useEffect(() => session.subscribe(redraw), [session]);

  useEffect(() => {
    const active = (['to', 'cc', 'bcc'] as const).find((name) => queries[name].length > 1);
    if (!active || !account) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      void account
        .contacts()
        .then((api) => api.search(queries[active], 6))
        .then((cards) => {
          setSuggestions(
            cards.flatMap((card) => {
              const email = Object.values(card.emails ?? {})[0]?.address;
              return email ? [{ id: card.id, name: card.name?.full ?? null, email }] : [];
            }),
          );
        })
        .catch(() => {
          setSuggestions([]);
        });
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [queries, account]);

  const send = async () => {
    if (!(await session.send())) return;
    router.back();
    toast.show({
      title: t('mail.undoSend'),
      tone: 'info',
      durationMs: UNDO_SECONDS * 1000,
      action: {
        label: t('actions.undo'),
        onAction: () => {
          void session.undoSend().then((undone) => {
            if (undone) toast.show({ title: t('mail.sendUndone'), tone: 'success' });
          });
        },
      },
    });
  };

  const picker = (name: 'to' | 'cc' | 'bcc', label: string) => (
    <ContactPicker
      selected={toContacts(fields[name])}
      suggestions={queries[name].length > 1 ? suggestions : []}
      query={queries[name]}
      labels={{ ...labels, field: label }}
      allowFreeform
      onQueryChange={(query) => {
        setQueries((current) => ({ ...current, [name]: query }));
      }}
      onChange={(selected) => {
        session.update({ [name]: fromContacts(selected) });
      }}
    />
  );

  const status_ =
    status === 'saving'
      ? t('compose.saving')
      : status === 'saved'
        ? t('states.saved')
        : status === 'sending'
          ? t('states.sending')
          : error
            ? t(error.key, error.params)
            : '';

  return (
    <Screen edges={['top', 'bottom']}>
      <Editor
        label={t('mail.newMessage')}
        status={status_}
        fields={
          <View style={styles.fields}>
            <Select
              label={t('compose.from')}
              value={fields.identityId}
              closeLabel={t('actions.close')}
              options={identities.map((identity) => ({
                value: identity.id,
                label: `${identity.name} <${identity.email}>`,
              }))}
              onChange={(value) => {
                session.update({ identityId: value });
              }}
            />
            {picker('to', t('mail.to'))}
            {showCopies ? (
              <>
                {picker('cc', t('mail.cc'))}
                {picker('bcc', t('mail.bcc'))}
              </>
            ) : (
              <Button
                title={t('compose.showCopies')}
                variant="ghost"
                size="sm"
                onPress={() => {
                  setShowCopies(true);
                }}
              />
            )}
            <Input
              label={t('mail.subject')}
              value={fields.subject}
              onChangeText={(subject) => {
                session.update({ subject });
              }}
            />
          </View>
        }
        toolbar={
          <View style={styles.row}>
            <Button title={t('compose.attach')} size="sm" onPress={() => void session.attach()} />
            <Button
              title={t('compose.attachFromGallery')}
              size="sm"
              onPress={() => void attachPhotos(session)}
            />
          </View>
        }
        footer={
          <>
            <Button
              title={t('actions.send')}
              variant="primary"
              loading={status === 'sending'}
              onPress={() => void send()}
            />
            <Button title={t('actions.saveDraft')} onPress={() => void session.saveNow()} />
            <Button
              title={t('actions.discard')}
              variant="ghost"
              onPress={() => {
                setConfirming(true);
              }}
            />
          </>
        }
      >
        <Input
          label={t('compose.message')}
          multiline
          value={fields.text}
          onChangeText={(text) => {
            session.update({ text });
          }}
        />
        {fields.attachments.length > 0 ? (
          <ScrollView contentContainerStyle={styles.attachments} accessibilityLabel={t('mail.attachments')}>
            {fields.attachments.map((attachment) => (
              <View key={attachment.blobId} style={styles.attachment}>
                <Text
                  style={styles.attachmentName}
                  numberOfLines={1}
                >{`${attachment.name} (${translator.formatBytes(attachment.size)})`}</Text>
                <Button
                  title={t('actions.delete')}
                  size="sm"
                  variant="ghost"
                  accessibilityLabel={t('compose.removeAttachment', { name: attachment.name })}
                  onPress={() => {
                    session.removeAttachment(attachment.blobId);
                  }}
                />
              </View>
            ))}
          </ScrollView>
        ) : null}
      </Editor>
      <Dialog
        visible={confirming}
        onClose={() => {
          setConfirming(false);
        }}
        title={t('compose.discardTitle')}
        description={t('compose.discardBody')}
        closeLabel={t('actions.close')}
        footer={
          <>
            <Button
              title={t('compose.keepEditing')}
              onPress={() => {
                setConfirming(false);
              }}
            />
            <Button
              title={t('actions.discard')}
              variant="danger"
              onPress={() => {
                setConfirming(false);
                void session.discard().then(() => {
                  router.back();
                });
              }}
            />
          </>
        }
      >
        {null}
      </Dialog>
    </Screen>
  );
}

async function attachPhotos(session: ComposeSession): Promise<void> {
  const photos = await pickPhotos();
  await session.attachPicked(photos);
}
