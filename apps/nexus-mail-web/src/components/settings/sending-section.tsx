// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/sending-section.tsx
// Responsibility:   Implements sending-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { MAX_UNDO_SECONDS, type ReceiptPolicy } from '@nexus-mail/jmap-client';
import { useState } from 'react';
import type { SettingsContext } from './context';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

/** Sending: how long a sent message can be taken back, read receipts, the phishing report address. */
export function SendingSection({ t, settings, updateSettings }: SettingsContext) {
  const [report, setReport] = useState(settings.phishingReportAddress);
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.undoWindow}</span>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={MAX_UNDO_SECONDS}
            step={5}
            value={settings.undoSeconds}
            aria-valuetext={settings.undoSeconds === 0 ? t.undoOff : `${String(settings.undoSeconds)} s`}
            onChange={(event) => void updateSettings({ undoSeconds: Number(event.target.value) })}
          />
          <output>{settings.undoSeconds === 0 ? t.undoOff : `${String(settings.undoSeconds)} s`}</output>
        </div>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.receiptPolicy}</span>
        <select
          className={field}
          value={settings.receiptPolicy}
          onChange={(event) => void updateSettings({ receiptPolicy: event.target.value as ReceiptPolicy })}
        >
          <option value="ask">{t.receiptAsk}</option>
          <option value="always">{t.receiptAlways}</option>
          <option value="never">{t.receiptNever}</option>
        </select>
      </label>
      <form
        className="flex flex-col gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          void updateSettings({ phishingReportAddress: report.trim() });
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.phishingAddress}</span>
          <input
            type="email"
            className={field}
            value={report}
            onChange={(event) => {
              setReport(event.target.value);
            }}
          />
        </label>
        <p className="text-muted">{t.phishingAddressHint}</p>
        <button
          type="submit"
          className="self-start rounded-lg px-3 py-2 font-semibold text-accent hover:bg-hover"
        >
          {t.save}
        </button>
      </form>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
