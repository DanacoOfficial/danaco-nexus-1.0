// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/dns-records-view.tsx
// Responsibility:   Implements dns-records-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { DnsRecords, type DnsPurpose, type ZoneRecord } from './dns-records.js';

/** Message key of the heading of each purpose group in an application's text catalog. */
export const PURPOSE_KEYS = {
  ownership: 'purposeOwnership',
  'mail-routing': 'purposeMailRouting',
  spf: 'purposeSpf',
  dkim: 'purposeDkim',
  dmarc: 'purposeDmarc',
  'mta-sts': 'purposeMtaSts',
  'tls-rpt': 'purposeTlsRpt',
  dane: 'purposeDane',
  'client-discovery': 'purposeClientDiscovery',
  bimi: 'purposeBimi',
  'certificate-authority': 'purposeCertificateAuthority',
  host: 'purposeHost',
} as const satisfies Record<DnsPurpose, string>;

type PurposeKey = (typeof PURPOSE_KEYS)[DnsPurpose];

/** The texts of the DNS wizard; the text catalogs of the portals have these keys. */
export type DnsRecordsTexts = Readonly<
  Record<'recordRequired' | 'recordRecommended' | 'recordName' | 'recordValue' | 'copy' | 'copied', string> &
    Record<PurposeKey, string>
>;

/** Records of the DNS wizard in the language of the page, with the texts read from a catalog. */
export function DnsRecordsView({ t, records }: { t: DnsRecordsTexts; records: readonly ZoneRecord[] }) {
  const purposes = Object.fromEntries(
    Object.entries(PURPOSE_KEYS).map(([purpose, key]) => [purpose, t[key]]),
  ) as Record<DnsPurpose, string>;
  return (
    <DnsRecords
      labels={{
        required: t.recordRequired,
        recommended: t.recordRecommended,
        name: t.recordName,
        value: t.recordValue,
        copy: t.copy,
        copied: t.copied,
        purposes,
      }}
      records={records}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
