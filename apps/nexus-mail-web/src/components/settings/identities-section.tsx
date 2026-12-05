// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/identities-section.tsx
// Responsibility:   Implements identities-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  formatAddress,
  htmlToText,
  parseAddressList,
  sanitizeOutgoingHtml,
  textToHtml,
} from '@nexus-mail/domain';
import type { Identity } from '@nexus-mail/jmap-client';
import type { Editor } from '@tiptap/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { insertBrandFooter } from '../../client/brand-footer';
import { RichEditor } from '../rich-editor';
import type { SettingsContext } from './context';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

function IdentityForm({
  ctx,
  identity,
  onSaved,
}: {
  ctx: SettingsContext;
  identity: Identity | null;
  onSaved: () => void;
}) {
  const { t } = ctx;
  const editorRef = useRef<Editor | null>(null);
  const [name, setName] = useState(identity?.name ?? '');
  const [email, setEmail] = useState(identity?.email ?? '');
  const [replyTo, setReplyTo] = useState(identity?.replyTo?.map(formatAddress).join(', ') ?? '');
  const [bcc, setBcc] = useState(identity?.bcc?.map(formatAddress).join(', ') ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save() {
    const reply = parseAddressList(replyTo);
    const copy = parseAddressList(bcc);
    if (reply.invalid.length + copy.invalid.length > 0 || (!identity && !email.trim())) {
      setProblem(t.recipientsInvalid);
      return;
    }
    const html = sanitizeOutgoingHtml(editorRef.current?.getHTML() ?? '', window);
    try {
      await ctx.mail.saveIdentity({
        ...(identity ? { id: identity.id } : { email: email.trim() }),
        name: name.trim(),
        replyTo: reply.valid.length > 0 ? reply.valid : null,
        bcc: copy.valid.length > 0 ? copy.valid : null,
        textSignature: htmlToText(html, window),
        htmlSignature: html,
      });
      setProblem(null);
      setSaved(true);
      onSaved();
    } catch {
      setProblem(t.saveFailed);
    }
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-line p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.identityName}</span>
        <input
          className={field}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setSaved(false);
          }}
        />
      </label>
      {identity ? (
        <p>
          <span className="text-muted">{t.identityAddress}: </span>
          {identity.email}
        </p>
      ) : (
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.identityAddress}</span>
          <input
            type="email"
            className={field}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.replyTo}</span>
        <input
          className={field}
          value={replyTo}
          onChange={(event) => {
            setReplyTo(event.target.value);
            setSaved(false);
          }}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.identityBcc}</span>
        <input
          className={field}
          value={bcc}
          onChange={(event) => {
            setBcc(event.target.value);
            setSaved(false);
          }}
        />
      </label>
      <div className="flex flex-col gap-1">
        <span className="text-muted">{t.signature}</span>
        <RichEditor
          t={t}
          initialHtml={identity ? identity.htmlSignature || textToHtml(identity.textSignature) : '<p></p>'}
          editorRef={editorRef}
          onChange={() => {
            setSaved(false);
          }}
          onProblem={setProblem}
        />
        <button
          type="button"
          className="self-start rounded-lg border border-line px-3 py-1 font-semibold"
          onClick={() => {
            const editor = editorRef.current;
            if (!editor) return;
            void insertBrandFooter(editor, t.brandFooterText).then((inserted) => {
              if (inserted) setSaved(false);
              else setProblem(t.saveFailed);
            });
          }}
        >
          {t.insertBrandFooter}
        </button>
      </div>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      {saved ? <p role="status">{t.saved}</p> : null}
      <button
        type="submit"
        className="self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
      >
        {t.save}
      </button>
    </form>
  );
}

/** Sender identities: name, reply-to, automatic Bcc and the HTML signature; the default sender. */
export function IdentitiesSection(ctx: SettingsContext) {
  const { t, settings } = ctx;
  const [list, setList] = useState<Identity[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const loadIdentities = ctx.identities;
  const load = useCallback(() => {
    loadIdentities().then(setList, () => {
      setFailed(true);
    });
  }, [loadIdentities]);
  useEffect(load, [load]);

  if (failed)
    return (
      <p role="alert" className="text-danger">
        {t.error}
      </p>
    );
  if (!list)
    return (
      <p role="status" className="text-muted">
        {t.loading}
      </p>
    );
  const current = list.find((entry) => entry.id === editing) ?? null;
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {list.map((identity) => (
          <li key={identity.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1 truncate">{formatAddress(identity)}</span>
            <label className="flex items-center gap-1">
              <input
                type="radio"
                name="default-identity"
                checked={(settings.defaultIdentityId ?? list[0]?.id) === identity.id}
                onChange={() => void ctx.updateSettings({ defaultIdentityId: identity.id })}
              />
              <span>{t.defaultIdentity}</span>
            </label>
            <button
              type="button"
              className="rounded-lg px-3 py-1 text-accent hover:bg-hover"
              onClick={() => {
                setEditing(identity.id);
              }}
            >
              {t.edit}
              <span className="nm-sr-only"> {identity.email}</span>
            </button>
            {identity.mayDelete ? (
              <button
                type="button"
                className="rounded-lg px-3 py-1 text-danger hover:bg-hover"
                onClick={() => {
                  ctx.mail.deleteIdentity(identity.id).then(load, () => {
                    setFailed(true);
                  });
                }}
              >
                {t.delete}
                <span className="nm-sr-only"> {identity.email}</span>
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="self-start rounded-lg px-3 py-2 font-semibold text-accent hover:bg-hover"
        onClick={() => {
          setEditing('new');
        }}
      >
        {t.addIdentity}
      </button>
      {editing === 'new' ? (
        <IdentityForm key="new" ctx={ctx} identity={null} onSaved={load} />
      ) : current ? (
        <IdentityForm key={current.id} ctx={ctx} identity={current} onSaved={load} />
      ) : null}
      {ctx.accountSettingsUrl ? (
        <a href={ctx.accountSettingsUrl} className="self-start text-accent">
          {t.mailboxSettings}
        </a>
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
