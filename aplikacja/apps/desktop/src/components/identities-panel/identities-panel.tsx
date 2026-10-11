import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, EmptyState, Input } from '@nexus-mail/design-system/web';
import { describeError, loadIdentities } from '@nexus-mail/client-core';
import {
  formatAddress,
  htmlToText,
  parseAddressList,
  sanitizeOutgoingHtml,
  textToHtml,
} from '@nexus-mail/domain';
import type { Identity } from '@nexus-mail/jmap-client';
import type { Editor } from '@tiptap/react';
import { useApp } from '../../app-context.js';
import { RichEditor } from '../rich-editor/rich-editor.js';

function IdentityForm(props: { identity: Identity | null; onSaved: () => void; onCancel: () => void }) {
  const { ownAccount, translator } = useApp();
  const t = translator.t;
  const { identity } = props;
  const editorRef = useRef<Editor | null>(null);
  const [name, setName] = useState(identity?.name ?? '');
  const [email, setEmail] = useState(identity?.email ?? '');
  const [replyTo, setReplyTo] = useState(identity?.replyTo?.map(formatAddress).join(', ') ?? '');
  const [bcc, setBcc] = useState(identity?.bcc?.map(formatAddress).join(', ') ?? '');
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    const reply = parseAddressList(replyTo);
    const copy = parseAddressList(bcc);
    if (reply.invalid.length + copy.invalid.length > 0 || (!identity && email.trim() === '')) {
      setProblem(t('identities.invalid'));
      return;
    }
    const html = sanitizeOutgoingHtml(editorRef.current?.getHTML() ?? '', window);
    try {
      await ownAccount.mail.saveIdentity({
        ...(identity ? { id: identity.id } : { email: email.trim() }),
        name: name.trim(),
        replyTo: reply.valid.length > 0 ? reply.valid : null,
        bcc: copy.valid.length > 0 ? copy.valid : null,
        textSignature: htmlToText(html, window),
        htmlSignature: html,
      });
      props.onSaved();
    } catch {
      setProblem(t('identities.saveFailed'));
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Input
        label={t('identities.name')}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      {identity ? (
        <p>
          {t('identities.address')}: {identity.email}
        </p>
      ) : (
        <Input
          label={t('identities.address')}
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
      )}
      <Input
        label={t('identities.replyTo')}
        value={replyTo}
        onChange={(event) => {
          setReplyTo(event.target.value);
        }}
      />
      <Input
        label={t('identities.bcc')}
        value={bcc}
        onChange={(event) => {
          setBcc(event.target.value);
        }}
      />
      <p>{t('identities.signature')}</p>
      <RichEditor
        translator={translator}
        label={t('identities.signature')}
        initialHtml={identity ? identity.htmlSignature || textToHtml(identity.textSignature) : '<p></p>'}
        editorRef={editorRef}
        onChange={() => {
          setProblem(null);
        }}
        onProblem={setProblem}
      />
      {problem ? <p role="alert">{problem}</p> : null}
      <Button type="submit" variant="primary">
        {t('actions.save')}
      </Button>
      <Button onClick={props.onCancel}>{t('actions.cancel')}</Button>
    </form>
  );
}

/** Sender identities: name, reply-to, automatic Bcc and the HTML signature; the default sender. */
export function IdentitiesPanel() {
  const { ownAccount, translator } = useApp();
  const t = translator.t;
  const [list, setList] = useState<Identity[] | null>(null);
  const [defaultId, setDefaultId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(() => {
    setEditing(null);
    void Promise.all([
      loadIdentities(ownAccount, localStorage),
      ownAccount.settings().then((api) => api.load()),
    ]).then(
      ([identities, settings]) => {
        setList(identities);
        setDefaultId(settings.defaultIdentityId);
      },
      (error: unknown) => {
        const human = describeError(error);
        setFailed(t(human.key, human.params));
      },
    );
  }, [ownAccount, t]);
  useEffect(load, [load]);

  if (failed) return <p role="alert">{failed}</p>;
  if (!list) return <p role="status">{t('states.loading')}</p>;
  const current = list.find((entry) => entry.id === editing) ?? null;
  return (
    <div>
      {list.length === 0 ? <EmptyState title={t('identities.loadFailed')} /> : null}
      <ul>
        {list.map((identity) => (
          <li key={identity.id}>
            <span>{formatAddress(identity)}</span>{' '}
            <label>
              <input
                type="radio"
                name="default-identity"
                checked={(defaultId ?? list[0]?.id) === identity.id}
                onChange={() => {
                  void ownAccount
                    .settings()
                    .then((api) => api.update({ defaultIdentityId: identity.id }))
                    .then((saved) => {
                      setDefaultId(saved.defaultIdentityId);
                    });
                }}
              />{' '}
              {t('identities.default')}
            </label>{' '}
            <Button
              size="sm"
              aria-label={`${t('identities.edit')} ${identity.email}`}
              onClick={() => {
                setEditing(identity.id);
              }}
            >
              {t('identities.edit')}
            </Button>{' '}
            {identity.mayDelete ? (
              <Button
                size="sm"
                variant="danger"
                aria-label={`${t('actions.delete')} ${identity.email}`}
                onClick={() => {
                  void ownAccount.mail.deleteIdentity(identity.id).then(load, () => {
                    setFailed(t('identities.saveFailed'));
                  });
                }}
              >
                {t('actions.delete')}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      <Button
        onClick={() => {
          setEditing('new');
        }}
      >
        {t('identities.add')}
      </Button>
      {editing === 'new' ? (
        <IdentityForm
          key="new"
          identity={null}
          onSaved={load}
          onCancel={() => {
            setEditing(null);
          }}
        />
      ) : current ? (
        <IdentityForm
          key={current.id}
          identity={current}
          onSaved={load}
          onCancel={() => {
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}
