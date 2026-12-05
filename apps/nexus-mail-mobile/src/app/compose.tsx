// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/compose.tsx
// Responsibility:   Implements compose.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useReducer, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Button,
  Chip,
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
  LocalBlobs,
  mailboxWithRole,
  memoryLedger,
  seedToFields,
  sessionProtector,
  uiLabels,
  UNDO_SECONDS,
} from '@nexus-mail/client-core';
import { applyTemplateText, formatAddress, parseAddressList } from '@nexus-mail/domain';
import {
  bytesSource,
  type Identity,
  type Importance,
  type MailTemplate,
  TemplatesApi,
  uploadFile,
} from '@nexus-mail/jmap-client';
import { ComposeAssistant } from '../components/compose-assistant';
import { ComposeProtection } from '../components/compose-protection';
import { cryptoService } from '../runtime/crypto';
import { DateTimeField } from '../components/date-time-field';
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
  const { account, ownAccount, outbox, repository, identities, userSettings } = useAccount();
  const { translator } = useUi();
  // Read when the window opens: a change of the setting while writing does not rebuild the form.
  const preferences = useRef(userSettings);
  preferences.current = userSettings;
  const [session, setSession] = useState<ComposeSession | null>(null);
  const [failure, setFailure] = useState<HumanError | null>(null);
  const [templates, setTemplates] = useState<readonly MailTemplate[]>([]);

  useEffect(() => {
    let current = true;
    const isCurrent = () => current;
    (async () => {
      // The sender the person chose to write from first (the same choice as in the webmail), else the first one.
      const identity =
        identities.find((entry) => entry.id === preferences.current.defaultIdentityId) ?? identities[0];
      if (!identity) throw new Error('no-identity');
      // Folders come from the replica, so a message can be written without a connection.
      const mailboxes = await repository.mailboxes();
      const drafts = mailboxWithRole(mailboxes, 'drafts');
      const sent = mailboxWithRole(mailboxes, 'sent');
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
      const composer = new Composer(
        account.mail,
        { drafts: drafts.id, sent: sent.id },
        { undoSeconds: preferences.current.undoSeconds },
      );
      if (draftId) composer.adopt(draftId);
      const core = await account.client.connect().catch(() => null);
      const queued = crypto.randomUUID();
      const local = new LocalBlobs();
      // A file goes in chunks that the server joins; a lost connection costs one chunk, not the whole file.
      const ledger = memoryLedger();
      const upload = async (bytes: Uint8Array, name: string, type: string) => {
        const stored = await uploadFile(account.client, account.mail.accountId, bytesSource(bytes, { name, type }), {
          ledger,
        });
        return { blobId: stored.blobId, type: stored.type, name, size: stored.size };
      };
      const created = new ComposeSession(
        {
          composer,
          identities,
          // A message from a delegated mailbox cannot wait: the outbox sends as the person's own mailbox.
          ...(account === ownAccount
            ? {
                queue: {
                  keep: (message) =>
                    outbox.keep(queued, {
                      kind: message.kind,
                      fields: message.fields,
                      identityId: message.fields.identityId,
                      ...(message.sendAt ? { sendAt: message.sendAt } : {}),
                      ...(message.sealed ? { sealed: message.sealed } : {}),
                    }),
                  drop: () => outbox.drop(queued),
                },
              }
            : {}),
          upload,
          pickFiles,
          readFile,
          // Encrypted and signed messages are built here, with the keys of the person's own mailbox (ADR-0096).
          protect: sessionProtector({
            service: cryptoService(ownAccount),
            identities: () => identities,
            // Files of an encrypted message stay on the phone; only a blob never seen here is downloaded.
            loadBlob: local.loader(async (blobId) => {
              const response = await account.client.download(
                account.mail.accountId,
                blobId,
                'attachment',
                'application/octet-stream',
              );
              return new Uint8Array(await response.arrayBuffer());
            }),
          }),
          local,
          // With the agreement of the person, an ordinary message carries the public key (Autocrypt).
          autocrypt: (identityId) => {
            const email = identities.find((entry) => entry.id === identityId)?.email;
            return email ? cryptoService(ownAccount).autocryptForPlain(email) : Promise.resolve(null);
          },
          maxUploadBytes: core?.capabilities['urn:ietf:params:jmap:core'].maxSizeUpload ?? 25 * 1024 * 1024,
        },
        fields,
      );
      if (handed && handed.files.length > 0) {
        // Shared files are attached once the form exists.
        void Promise.all(
          handed.files.map(async (file) => {
            const uploaded = await upload(await readFile(file.path), file.name, file.type);
            created.update({ attachments: [...created.fields.attachments, uploaded] });
          }),
        );
      }
      // Templates come from the server; a message can be written without them, so the window does not wait for them.
      void TemplatesApi.open(account.client)
        .then((api) => api.list())
        .then((list) => {
          if (isCurrent()) setTemplates(list);
        })
        .catch(() => undefined);
      if (isCurrent()) setSession(created);
    })().catch((error: unknown) => {
      if (!isCurrent()) return;
      setFailure(describeError(error));
    });
    return () => {
      current = false;
    };
  }, [
    account,
    ownAccount,
    outbox,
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
  return <ComposeForm session={session} identities={identities} templates={templates} translator={translator} />;
}

function ComposeForm({
  session,
  identities,
  templates,
  translator,
}: {
  session: ComposeSession;
  identities: readonly Identity[];
  templates: readonly MailTemplate[];
  translator: ClientTranslator;
}) {
  const styles = useStyles(createStyles);
  const router = useRouter();
  const toast = useToast();
  const { collaboration, ownAccount } = useAccount();
  const t = translator.t;
  const [, redraw] = useReducer((value: number) => value + 1, 0);
  const [queries, setQueries] = useState({ to: '', cc: '', bcc: '' });
  const [suggestions, setSuggestions] = useState<Contact[]>([]);
  const [showCopies, setShowCopies] = useState(session.fields.cc !== '' || session.fields.bcc !== '');
  const [confirming, setConfirming] = useState(false);
  const [showOptions, setShowOptions] = useState(
    (session.fields.replyTo ?? '') !== '' ||
      (session.fields.importance ?? 'normal') !== 'normal' ||
      session.fields.readReceipt === true,
  );
  const [laterAt, setLaterAt] = useState(() => new Date(Date.now() + 3_600_000));
  const [laterOpen, setLaterOpen] = useState(false);
  const [laterProblem, setLaterProblem] = useState(false);
  const { fields, status, error } = session;
  const labels = uiLabels(translator).contacts;

  useEffect(() => session.subscribe(redraw), [session]);

  useEffect(() => {
    const active = (['to', 'cc', 'bcc'] as const).find((name) => queries[name].length > 1);
    const people = collaboration.people;
    if (!active || !people) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      void people.suggest(queries[active], 6).then(
        (found) => {
          setSuggestions(found.map((entry) => ({ id: entry.email, name: entry.name, email: entry.email })));
        },
        () => {
          setSuggestions([]);
        },
      );
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [queries, collaboration]);

  const send = async (at?: Date) => {
    if (!(await session.send(at))) return;
    router.back();
    if (session.status === 'queued') {
      toast.show({ title: t('offline.queued'), tone: 'info' });
      return;
    }
    // The person switched the time to take a message back off: it is gone, nothing to undo.
    if (!session.canUndo) {
      toast.show({ title: t('mail.sentNow'), tone: 'success' });
      return;
    }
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

  /** The text of a template goes under what is written; its variables take the values of this message. */
  const insertTemplate = (id: string) => {
    const template = templates.find((entry) => entry.id === id);
    if (!template) return;
    const identity = identities.find((entry) => entry.id === session.fields.identityId);
    const text = applyTemplateText(template.text, {
      name: identity?.name ?? '',
      email: identity?.email ?? '',
      recipient: session.fields.to.split(',')[0]?.trim() ?? '',
      date: new Date().toLocaleDateString(),
      subject: session.fields.subject,
    });
    session.update({ text: `${session.fields.text}${text}` });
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
            <Button
              title={t('compose.options')}
              variant="ghost"
              size="sm"
              onPress={() => {
                setShowOptions((open) => !open);
              }}
            />
            {showOptions ? (
              <>
                <Input
                  label={t('compose.replyTo')}
                  value={fields.replyTo ?? ''}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  onChangeText={(replyTo) => {
                    session.update({ replyTo });
                  }}
                />
                <Select
                  label={t('compose.importance')}
                  value={fields.importance ?? 'normal'}
                  closeLabel={t('actions.close')}
                  options={[
                    { value: 'high', label: t('compose.importanceHigh') },
                    { value: 'normal', label: t('compose.importanceNormal') },
                    { value: 'low', label: t('compose.importanceLow') },
                  ]}
                  onChange={(value) => {
                    session.update({ importance: value as Importance });
                  }}
                />
                <Chip
                  title={t('compose.receipt')}
                  selected={fields.readReceipt === true}
                  onPress={() => {
                    session.update({ readReceipt: fields.readReceipt !== true });
                  }}
                />
              </>
            ) : null}
          </View>
        }
        toolbar={
          <>
          <ComposeProtection session={session} service={cryptoService(ownAccount)} translator={translator} />
          <View style={styles.row}>
            <Button title={t('compose.attach')} size="sm" onPress={() => void session.attach()} />
            <Button
              title={t('compose.attachFromGallery')}
              size="sm"
              onPress={() => void attachPhotos(session)}
            />
            {templates.length > 0 ? (
              <Select
                label={t('compose.template')}
                value={null}
                placeholder={t('compose.template')}
                closeLabel={t('actions.close')}
                options={templates.map((template) => ({ value: template.id, label: template.name }))}
                onChange={insertTemplate}
              />
            ) : null}
          </View>
          </>
        }
        footer={
          <>
            <Button
              title={t('actions.send')}
              variant="primary"
              loading={status === 'sending'}
              onPress={() => void send()}
            />
            <Button
              title={t('compose.sendLater')}
              onPress={() => {
                setLaterOpen((open) => !open);
                setLaterProblem(false);
              }}
            />
            {laterOpen ? (
              <>
                <DateTimeField
                  label={t('compose.sendAt')}
                  value={laterAt}
                  onChange={(picked) => {
                    setLaterAt(picked);
                    setLaterProblem(false);
                  }}
                />
                {laterProblem ? <Text accessibilityRole="alert">{t('compose.sendAtPast')}</Text> : null}
                <Button
                  title={t('compose.sendAtConfirm')}
                  variant="primary"
                  onPress={() => {
                    if (laterAt.getTime() <= Date.now()) {
                      setLaterProblem(true);
                      return;
                    }
                    void send(laterAt);
                  }}
                />
              </>
            ) : null}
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
        {/* The text of a message that is to be encrypted is not given to the assistant (ADR-0073, ADR-0096). */}
        {fields.protection?.encrypt ? null : (
          <ComposeAssistant
            currentText={fields.text}
            apply={(text, mode) => {
              session.update({
                text: mode === 'replace' || !fields.text ? text : `${fields.text}\n\n${text}`,
              });
            }}
          />
        )}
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
