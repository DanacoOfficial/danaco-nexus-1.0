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

/** Message key of the heading of a purpose group. */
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
} as const;

export type PurposeKey = (typeof PURPOSE_KEYS)[keyof typeof PURPOSE_KEYS];
