import { DnsRecords, type DnsRecordsLabels, type ZoneRecord } from '@nexus-mail/design-system/web';
import type { MessageKey } from '../i18n/messages';

/** Message key of the heading of each purpose group. */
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
} as const satisfies DnsPurposeKeys;

type DnsPurposeKeys = Record<keyof DnsRecordsLabels['purposes'], MessageKey>;

/** Records of the DNS wizard in the language of the page; the list itself is the design system's `DnsRecords`. */
export function DnsRecordsView({
  t,
  records,
}: {
  t: Record<MessageKey, string>;
  records: readonly ZoneRecord[];
}) {
  const purposes = Object.fromEntries(
    Object.entries(PURPOSE_KEYS).map(([purpose, key]) => [purpose, t[key]]),
  ) as DnsRecordsLabels['purposes'];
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
