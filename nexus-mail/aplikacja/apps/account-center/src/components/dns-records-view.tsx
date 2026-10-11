import type { MessageKey } from '../i18n/messages';
import {
  groupByPurpose,
  PURPOSE_KEYS,
  type PurposeKey,
  recordValue,
  type ZoneRecord,
} from '../lib/dns-records';
import { CopyButton } from './copy-button';

/** Records of the DNS wizard grouped by purpose, each with its name and value ready to copy. */
export function DnsRecordsView({
  t,
  records,
}: {
  t: Record<MessageKey, string>;
  records: readonly ZoneRecord[];
}) {
  return (
    <div className="flex flex-col gap-5">
      {groupByPurpose(records).map((group) => {
        const heading = PURPOSE_KEYS[group.purpose as keyof typeof PURPOSE_KEYS] as PurposeKey | undefined;
        return (
          <section key={group.purpose} className="flex flex-col gap-2">
            <h4 className="font-semibold">{heading ? t[heading] : group.purpose}</h4>
            <ul className="flex flex-col gap-2">
              {group.records.map((entry, index) => {
                const value = recordValue(entry.record);
                return (
                  <li
                    key={`${entry.record.type}-${entry.record.name}-${index}`}
                    className="flex flex-col gap-2 rounded-xl border border-line bg-canvas p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-subtle px-2 py-0.5 text-sm font-semibold">
                        {entry.record.type}
                      </span>
                      <span className="text-muted">
                        {entry.required ? t.recordRequired : t.recordRecommended}
                      </span>
                    </div>
                    {(
                      [
                        [t.recordName, entry.record.name],
                        [t.recordValue, value],
                      ] as const
                    ).map(([label, text]) => (
                      <div key={label} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="w-16 text-muted">{label}</span>
                        <code className="min-w-0 flex-1 break-all text-sm">{text}</code>
                        <CopyButton value={text} label={`${t.copy} ${label}`} idle={t.copy} done={t.copied} />
                      </div>
                    ))}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
