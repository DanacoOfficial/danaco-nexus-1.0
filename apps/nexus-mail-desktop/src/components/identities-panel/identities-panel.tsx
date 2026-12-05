// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/identities-panel/identities-panel.tsx
// Responsibility:   Implements identities-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, ConfirmAction, EmptyState, Input } from '@nexus-mail/design-system/web';
import './identities-panel.css';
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
      className="identities-panel-form"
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
        <p className="identities-panel-fixed">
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
      <p className="identities-panel-label">{t('identities.signature')}</p>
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
      {problem ? (
        <p role="alert" className="identities-panel-problem">
          {problem}
        </p>
      ) : null}
      <div className="identities-panel-actions">
        <Button type="submit" variant="primary">
          {t('actions.save')}
        </Button>
        <Button onClick={props.onCancel}>{t('actions.cancel')}</Button>
      </div>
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
    <div className="identities-panel">
      {list.length === 0 ? <EmptyState title={t('identities.loadFailed')} /> : null}
      <ul className="identities-panel-list">
        {list.map((identity) => (
          <li key={identity.id} className="identities-panel-item">
            <span className="identities-panel-address">{formatAddress(identity)}</span>
            <label className="identities-panel-default">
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
              />
              {t('identities.default')}
            </label>
            <Button
              size="sm"
              aria-label={`${t('identities.edit')} ${identity.email}`}
              onClick={() => {
                setEditing(identity.id);
              }}
            >
              {t('identities.edit')}
            </Button>
            {identity.mayDelete ? (
              <ConfirmAction
                label={t('actions.delete')}
                accessibleName={`${t('actions.delete')} ${identity.email}`}
                title={t('confirm.removeIdentityTitle')}
                description={t('confirm.irreversible')}
                target={identity.email}
                confirmLabel={t('actions.delete')}
                cancelLabel={t('actions.cancel')}
                closeLabel={t('actions.close')}
                variant="danger"
                size="sm"
                onConfirm={() =>
                  ownAccount.mail.deleteIdentity(identity.id).then(load, () => {
                    setFailed(t('identities.saveFailed'));
                  })
                }
              />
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
