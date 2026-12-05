// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/dns-records.tsx
// Responsibility:   Implements dns-records.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useEffect, useRef, useState } from 'react';

/** A record of the DNS wizard as the control plane sends it; the fields depend on `type`. */
export interface DnsRecord {
  type: string;
  name: string;
  ttl: number;
  address?: string;
  target?: string;
  priority?: number;
  exchange?: string;
  text?: string;
  weight?: number;
  port?: number;
  flags?: number;
  tag?: string;
  value?: string;
  usage?: number;
  selector?: number;
  matchingType?: number;
  certificateHex?: string;
}

export interface ZoneRecord {
  record: DnsRecord;
  purpose: string;
  required: boolean;
}

/** The value column of a record in the form registrars ask for it. */
export function recordValue(record: DnsRecord): string {
  switch (record.type) {
    case 'A':
    case 'AAAA':
      return record.address ?? '';
    case 'CNAME':
      return record.target ?? '';
    case 'MX':
      return `${record.priority ?? 0} ${record.exchange ?? ''}`;
    case 'TXT':
      return record.text ?? '';
    case 'SRV':
      return `${record.priority ?? 0} ${record.weight ?? 0} ${record.port ?? 0} ${record.target ?? ''}`;
    case 'CAA':
      return `${record.flags ?? 0} ${record.tag ?? ''} "${record.value ?? ''}"`;
    case 'TLSA':
      return `${record.usage ?? 0} ${record.selector ?? 0} ${record.matchingType ?? 0} ${record.certificateHex ?? ''}`;
    default:
      return '';
  }
}

/** Order in which the groups are shown: what blocks mail first, then what improves it. */
export const PURPOSE_ORDER = [
  'ownership',
  'mail-routing',
  'host',
  'spf',
  'dkim',
  'dmarc',
  'mta-sts',
  'tls-rpt',
  'client-discovery',
  'certificate-authority',
  'dane',
  'bimi',
] as const;

export type DnsPurpose = (typeof PURPOSE_ORDER)[number];

export interface RecordGroup {
  purpose: string;
  records: ZoneRecord[];
}

/** Groups the records by purpose in the display order; unknown purposes go last in arrival order. */
export function groupByPurpose(records: readonly ZoneRecord[]): RecordGroup[] {
  const groups = new Map<string, ZoneRecord[]>();
  for (const entry of records) groups.set(entry.purpose, [...(groups.get(entry.purpose) ?? []), entry]);
  const rank = (purpose: string) => {
    const index = (PURPOSE_ORDER as readonly string[]).indexOf(purpose);
    return index === -1 ? PURPOSE_ORDER.length : index;
  };
  return [...groups]
    .sort(([left], [right]) => rank(left) - rank(right))
    .map(([purpose, grouped]) => ({ purpose, records: grouped }));
}

export interface DnsRecordsLabels {
  required: string;
  recommended: string;
  name: string;
  value: string;
  copy: string;
  copied: string;
  /** Heading of each purpose group; a purpose without one is shown under its own code. */
  purposes: Partial<Record<DnsPurpose, string>>;
}

const CONFIRMATION_MS = 2000;

/** Copies `value` to the clipboard and confirms it for a moment; `label` is read out for assistive technology. */
function CopyButton({
  value,
  label,
  idle,
  done,
}: {
  value: string;
  label: string;
  idle: string;
  done: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <button
      type="button"
      aria-label={`${label}: ${value.slice(0, 40)}`}
      className="nm-dns-copy"
      onClick={() => {
        void navigator.clipboard
          .writeText(value)
          .then(() => {
            setCopied(true);
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => {
              setCopied(false);
            }, CONFIRMATION_MS);
          })
          .catch(() => {
            setCopied(false);
          });
      }}
    >
      <span aria-live="polite">{copied ? done : idle}</span>
    </button>
  );
}

/** Records of the DNS wizard grouped by purpose, each with its name and value ready to copy. */
export function DnsRecords({
  labels,
  records,
}: {
  labels: DnsRecordsLabels;
  records: readonly ZoneRecord[];
}) {
  return (
    <div className="nm-dns">
      {groupByPurpose(records).map((group) => (
        <section key={group.purpose} className="nm-dns-group">
          <h4 className="nm-dns-heading">{labels.purposes[group.purpose as DnsPurpose] ?? group.purpose}</h4>
          <ul className="nm-dns-list">
            {group.records.map((entry, index) => (
              <li
                key={`${entry.record.type}-${entry.record.name}-${String(index)}`}
                className="nm-dns-record"
              >
                <div className="nm-dns-meta">
                  <span className="nm-dns-type">{entry.record.type}</span>
                  <span className="nm-dns-need">{entry.required ? labels.required : labels.recommended}</span>
                </div>
                {(
                  [
                    [labels.name, entry.record.name],
                    [labels.value, recordValue(entry.record)],
                  ] as const
                ).map(([label, text]) => (
                  <div key={label} className="nm-dns-row">
                    <span className="nm-dns-label">{label}</span>
                    <code className="nm-dns-text">{text}</code>
                    <CopyButton
                      value={text}
                      label={`${labels.copy} ${label}`}
                      idle={labels.copy}
                      done={labels.copied}
                    />
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
