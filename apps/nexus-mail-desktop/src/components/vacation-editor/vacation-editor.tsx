// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/vacation-editor/vacation-editor.tsx
// Responsibility:   Implements vacation-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { Button, Input, Textarea } from '@nexus-mail/design-system/web';
import {
  describeError,
  domainOf,
  EMPTY_VACATION,
  loadVacation,
  localInputToUtc,
  saveVacation,
  utcToLocalInput,
  type VacationForm,
} from '@nexus-mail/client-core';
import { useApp } from '../../app-context.js';
import './vacation-editor.css';

/** The automatic reply: one text, or one for the own domain and one for everybody else; the server sends it. */
export function VacationEditor() {
  const { ownAccount, ownAddress, translator } = useApp();
  const t = translator.t;
  const [form, setForm] = useState<VacationForm>(EMPTY_VACATION);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void loadVacation(ownAccount.mail).then(
      (value) => {
        setForm(value);
        setLoaded(true);
      },
      (error: unknown) => {
        const human = describeError(error);
        setStatus(t(human.key, human.params));
      },
    );
  }, [ownAccount, t]);

  const set = (patch: Partial<VacationForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setStatus(null);
  };

  const save = async () => {
    try {
      await saveVacation(ownAccount.mail, form, {
        ownDomain: domainOf(ownAddress),
        names: [t('vacation.internalRule'), t('vacation.externalRule')],
      });
      setStatus(t('vacation.saved'));
    } catch {
      setStatus(t('vacation.saveFailed'));
    }
  };

  if (!loaded) return <p role="status">{status ?? t('states.loading')}</p>;
  return (
    <form
      className="vacation-editor"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <p className="vacation-editor-hint">{t('vacation.intro')}</p>
      <label className="vacation-editor-check">
        <input
          type="checkbox"
          checked={form.enabled}
          onChange={(event) => {
            set({ enabled: event.target.checked });
          }}
        />
        {t('vacation.enabled')}
      </label>
      <div className="vacation-editor-row">
        <Input
          label={t('vacation.from')}
          type="datetime-local"
          value={utcToLocalInput(form.from)}
          onChange={(event) => {
            set({ from: localInputToUtc(event.target.value) });
          }}
        />
        <Input
          label={t('vacation.to')}
          type="datetime-local"
          value={utcToLocalInput(form.to)}
          onChange={(event) => {
            set({ to: localInputToUtc(event.target.value) });
          }}
        />
      </div>
      <Input
        label={t('vacation.subject')}
        value={form.subject}
        onChange={(event) => {
          set({ subject: event.target.value });
        }}
      />
      <label className="vacation-editor-check">
        <input
          type="checkbox"
          checked={form.split}
          onChange={(event) => {
            set({ split: event.target.checked });
          }}
        />
        {t('vacation.split')}
      </label>
      {form.split ? (
        <>
          <Textarea
            label={t('vacation.internal')}
            rows={5}
            value={form.internal}
            onChange={(event) => {
              set({ internal: event.target.value });
            }}
          />
          <Textarea
            label={t('vacation.external')}
            rows={5}
            value={form.external}
            onChange={(event) => {
              set({ external: event.target.value });
            }}
          />
        </>
      ) : (
        <Textarea
          label={t('vacation.text')}
          rows={8}
          value={form.text}
          onChange={(event) => {
            set({ text: event.target.value });
          }}
        />
      )}
      <div className="vacation-editor-row">
        <Button type="submit" variant="primary">
          {t('actions.save')}
        </Button>
      </div>
      <p role="status">{status}</p>
    </form>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
