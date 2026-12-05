// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/trace-panel.tsx
// Responsibility:   Implements trace-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button, Card, Input } from '@nexus-mail/design-system/web';
import { useState } from 'react';
import type { TraceEvent } from '../client/admin-client';
import { format } from '../i18n/messages';
import { messageTimelines, traceRows } from '../lib/trace-timeline';
import { CsvExportButton } from './csv-export-button';
import type { PanelProps } from './panel';

const at = (value: string) => value.replace('T', ' ').slice(0, 19);

/** Message trace of the last day, limited by admin-api to the organization's domains, as a timeline per message. */
export function TracePanel({ client, organization, t, onError }: PanelProps) {
  const [search, setSearch] = useState('');
  const [events, setEvents] = useState<TraceEvent[] | null>(null);
  const [busy, setBusy] = useState(false);
  const timelines = events ? messageTimelines(events) : [];
  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!search.trim()) return;
          setBusy(true);
          client
            .trace(organization, search)
            .then(setEvents, onError)
            .finally(() => {
              setBusy(false);
            });
        }}
      >
        <Input
          className="min-w-64 flex-1"
          label={t.traceSearch}
          labelHidden
          placeholder={t.traceSearch}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
          }}
        />
        <Button type="submit" variant="primary" loading={busy}>
          {busy ? t.loading : t.search}
        </Button>
        {events ? (
          <CsvExportButton
            label={t.exportCsv}
            filename={t.traceCsvFile}
            header={[
              t.when,
              t.event,
              t.sender,
              t.recipient,
              t.status,
              t.traceMessageId,
              t.traceQueueId,
              t.traceHost,
            ]}
            rows={traceRows(events)}
          />
        ) : null}
      </form>
      {events?.length === 0 ? <p className="text-muted">{t.empty}</p> : null}
      {timelines.map((timeline) => (
        <Card key={timeline.key} aria-label={timeline.messageId ?? t.traceUnknownMessage}>
          <h2 className="break-all font-semibold">{timeline.messageId ?? t.traceUnknownMessage}</h2>
          <ol aria-label={t.traceTimeline} className="flex flex-col gap-2 border-l-2 border-line pl-4">
            {timeline.steps.map((step, index) => (
              <li key={`${step.at}-${String(index)}`} className="flex flex-col">
                <span className="flex flex-wrap items-baseline gap-x-3">
                  <strong>{step.event}</strong>
                  <span className="text-muted">
                    {at(step.at)}
                    {index > 0 ? ` (${format(t, 'traceAfter', { n: step.offsetSeconds })})` : ''}
                  </span>
                  {step.status ? <span>{step.status}</span> : null}
                </span>
                <span className="break-all text-muted">
                  {step.sender ?? '—'} → {step.recipient ?? '—'}
                </span>
              </li>
            ))}
          </ol>
        </Card>
      ))}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
