import { describe, expect, it } from 'vitest';
import type { AuditRecord, ServiceAuditEntry, TraceEvent } from '../client/admin-client';
import { auditRows, filterAudit, filterServiceAudit, NO_FILTERS, serviceAuditRows } from './audit-filter';
import { toCsv } from './csv';
import { fromFields, toFields } from './limits';
import { messageTimelines, traceRows } from './trace-timeline';

describe('toCsv', () => {
  it('writes a header and rows with CRLF and a mark for Excel', () => {
    expect(toCsv(['a', 'b'], [['1', '2']])).toBe('\uFEFFa,b\r\n1,2\r\n');
  });

  it('quotes cells with separators, quotes and line breaks', () => {
    expect(toCsv(['x'], [['a,b'], ['say "hi"'], ['two\nlines'], ['semi;colon']])).toBe(
      '\uFEFFx\r\n"a,b"\r\n"say ""hi"""\r\n"two\nlines"\r\n"semi;colon"\r\n',
    );
  });

  it.each(['=SUM(A1)', '+1', '-1', '@cmd', '\tx'])('keeps %j from being read as a formula', (value) => {
    const cell = toCsv(['x'], [[value]]).split('\r\n')[1] ?? '';
    expect(cell.replaceAll('"', '').startsWith("'")).toBe(true);
  });
});

const record = (overrides: Partial<AuditRecord>): AuditRecord => ({
  id: '1',
  at: '2026-09-29T12:00:00.000Z',
  actor: 'anna',
  role: 'admin',
  operation: 'domains.write',
  target: 'a.example',
  outcome: 'allowed',
  ...overrides,
});

describe('audit filters', () => {
  const records = [
    record({ id: '1' }),
    record({ id: '2', actor: 'ben', outcome: 'denied', reason: 'operation', at: '2026-09-30T23:59:00.000Z' }),
    record({ id: '3', operation: 'users.read', at: '2026-09-28T01:00:00.000Z', target: null, role: null }),
  ];

  it('keeps everything without filters', () => {
    expect(filterAudit(records, NO_FILTERS)).toHaveLength(3);
  });

  it('filters by outcome, and by a part of the actor or operation without regard to case', () => {
    expect(filterAudit(records, { ...NO_FILTERS, outcome: 'denied' }).map((entry) => entry.id)).toEqual([
      '2',
    ]);
    expect(filterAudit(records, { ...NO_FILTERS, actor: ' BE ' }).map((entry) => entry.id)).toEqual(['2']);
    expect(filterAudit(records, { ...NO_FILTERS, operation: 'READ' }).map((entry) => entry.id)).toEqual([
      '3',
    ]);
  });

  it('includes the whole of the last day of the range', () => {
    const shown = filterAudit(records, { ...NO_FILTERS, from: '2026-09-29', to: '2026-09-30' });
    expect(shown.map((entry) => entry.id)).toEqual(['1', '2']);
    expect(filterAudit(records, { ...NO_FILTERS, to: '2026-09-28' }).map((entry) => entry.id)).toEqual(['3']);
  });

  it('turns entries into rows with empty cells for missing values', () => {
    expect(auditRows([records[2] as AuditRecord])).toEqual([
      ['2026-09-28T01:00:00.000Z', 'anna', '', 'users.read', '', 'allowed', ''],
    ]);
    expect(auditRows([records[1] as AuditRecord])[0]?.at(-1)).toBe('operation');
  });
});

describe('service audit filters', () => {
  const entries: ServiceAuditEntry[] = [
    { id: 2, at: '2026-09-30T04:00:00.000Z', actor: 'job:retention', action: 'retention.run', target: 'all' },
    { id: 1, at: '2026-09-20T04:00:00.000Z', actor: 'job:probation', action: 'probation.end', target: 'm1' },
  ];

  it('filters by actor, action and dates', () => {
    expect(filterServiceAudit(entries, { actor: 'probation', operation: '', from: '', to: '' })).toHaveLength(
      1,
    );
    expect(filterServiceAudit(entries, { actor: '', operation: 'run', from: '', to: '' })).toHaveLength(1);
    expect(
      filterServiceAudit(entries, { actor: '', operation: '', from: '2026-09-25', to: '' }),
    ).toHaveLength(1);
    expect(serviceAuditRows(entries)[0]).toEqual([
      '2026-09-30T04:00:00.000Z',
      'job:retention',
      'retention.run',
      'all',
    ]);
  });
});

const event = (overrides: Partial<TraceEvent>): TraceEvent => ({
  at: '2026-09-30T10:00:00.000Z',
  event: 'received',
  queueId: 'q1',
  messageId: '<a@x>',
  sender: 's@x',
  recipient: 'r@y',
  status: null,
  ...overrides,
});

describe('message timelines', () => {
  it('groups events by message, orders them in time and counts seconds from the first event', () => {
    const timelines = messageTimelines([
      event({ at: '2026-09-30T10:00:07.400Z', event: 'delivered' }),
      event({ at: '2026-09-30T10:00:00.000Z' }),
      event({ at: '2026-09-30T09:00:00.000Z', messageId: '<b@x>', queueId: 'q2', event: 'received' }),
    ]);
    expect(timelines.map((timeline) => timeline.messageId)).toEqual(['<b@x>', '<a@x>']);
    expect(timelines[1]?.steps.map((step) => [step.event, step.offsetSeconds])).toEqual([
      ['received', 0],
      ['delivered', 7],
    ]);
  });

  it('falls back to the queue id and then to one group of events without identifiers', () => {
    const timelines = messageTimelines([
      event({ messageId: null, queueId: 'q9' }),
      event({ messageId: null, queueId: null, at: '2026-09-30T11:00:00.000Z' }),
    ]);
    expect(timelines).toHaveLength(2);
    expect(timelines[0]?.queueId).toBe('q9');
    expect(timelines[1]?.messageId).toBeNull();
    expect(messageTimelines([])).toEqual([]);
  });

  it('turns events into rows', () => {
    expect(traceRows([event({ remoteHost: 'mx.example.net' })])[0]).toEqual([
      '2026-09-30T10:00:00.000Z',
      'received',
      's@x',
      'r@y',
      '',
      '<a@x>',
      'q1',
      'mx.example.net',
    ]);
  });
});

describe('sending limit fields', () => {
  it('shows bytes as whole megabytes and empty fields for the defaults', () => {
    expect(
      toFields({ dailyRecipients: 500, maxMessageBytes: 10 * 1024 * 1024, maxRecipients: null }),
    ).toEqual({
      dailyRecipients: '500',
      maxMessageMegabytes: '10',
      maxRecipients: '',
    });
  });

  it('converts fields back and refuses anything outside the ranges', () => {
    expect(fromFields({ dailyRecipients: '', maxMessageMegabytes: '', maxRecipients: '' })).toEqual({
      dailyRecipients: null,
      maxMessageBytes: null,
      maxRecipients: null,
    });
    expect(
      fromFields({ dailyRecipients: ' 20 ', maxMessageMegabytes: '2047', maxRecipients: '1000' }),
    ).toEqual({
      dailyRecipients: 20,
      maxMessageBytes: 2047 * 1024 * 1024,
      maxRecipients: 1000,
    });
    for (const bad of [
      { dailyRecipients: '0', maxMessageMegabytes: '', maxRecipients: '' },
      { dailyRecipients: '1000001', maxMessageMegabytes: '', maxRecipients: '' },
      { dailyRecipients: '', maxMessageMegabytes: '2048', maxRecipients: '' },
      { dailyRecipients: '', maxMessageMegabytes: '', maxRecipients: '1001' },
      { dailyRecipients: '1.5', maxMessageMegabytes: '', maxRecipients: '' },
      { dailyRecipients: '', maxMessageMegabytes: 'abc', maxRecipients: '' },
    ])
      expect(fromFields(bad)).toBeNull();
  });
});
