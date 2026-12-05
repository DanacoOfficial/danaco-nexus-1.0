// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/audit-trace.test.tsx
// Responsibility:   Implements audit-trace.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminError } from '../client/admin-client';
import { count, messages } from '../i18n/messages';
import { fakeClient, ORG, type Overrides } from '../test-support/fake-client';
import type { ComponentType } from 'react';
import { AuditPanel } from './audit-panel';
import type { PanelProps } from './panel';
import { TracePanel } from './trace-panel';

const t = messages('pl');
const downloads: { filename: string; text: string }[] = [];

function readText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(String(reader.result));
    };
    reader.onerror = () => {
      reject(new Error('The file could not be read'));
    };
    reader.readAsText(blob);
  });
}

beforeEach(() => {
  downloads.length = 0;
  const blobs = new Map<string, Blob>();
  let counter = 0;
  vi.stubGlobal('URL', {
    createObjectURL: (blob: Blob) => {
      counter += 1;
      blobs.set(`blob:${String(counter)}`, blob);
      return `blob:${String(counter)}`;
    },
    revokeObjectURL: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    const blob = blobs.get(this.href);
    // jsdom's Blob has no `text()`; a FileReader reads it the way a browser would.
    if (blob) void readText(blob).then((text) => downloads.push({ filename: this.download, text }));
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function panel(Component: ComponentType<PanelProps>, overrides: Overrides = {}) {
  const api = fakeClient(overrides);
  const onError = vi.fn();
  render(<Component client={api} organization={ORG} t={t} onError={onError} />);
  return { api, onError };
}

/** The organization's audit; the audit of services below it shows a count of its own. */
const organizationAudit = () => within(screen.getByRole('region', { name: t.audit }));

describe('audit', () => {
  it('shows the audit with refusals and their reasons', async () => {
    const { api } = panel(AuditPanel);
    expect(await screen.findByText('domains.write (x.example)')).toBeTruthy();
    expect(api.audit).toHaveBeenCalledWith(ORG, 500);
    expect(screen.getByText(`${t.denied} — operation`)).toBeTruthy();
    // The word is also an option of the outcome filter; the table cell is the one that shows the outcome.
    expect(screen.getAllByText(t.allowed).some((element) => element.tagName === 'TD')).toBe(true);
    expect(organizationAudit().getByText(fillCount(2, 2))).toBeTruthy();
  });

  it('filters by outcome, who, operation and dates and clears the filters', async () => {
    panel(AuditPanel);
    await screen.findByText('domains.write (x.example)');
    // The first filter form belongs to the organization's audit; the audit of services has its own below it.
    const filters = screen.getAllByRole('form', { name: t.auditFilters })[0]!;
    fireEvent.change(within(filters).getByLabelText(t.auditOutcome), { target: { value: 'denied' } });
    expect(screen.queryByText('domains.read')).toBeNull();
    expect(organizationAudit().getByText(fillCount(1, 2))).toBeTruthy();
    fireEvent.change(within(filters).getByLabelText(t.auditOutcome), { target: { value: '' } });
    fireEvent.change(within(filters).getByLabelText(t.auditActor), { target: { value: 'ME' } });
    expect(screen.queryByText('domains.write (x.example)')).toBeNull();
    fireEvent.change(within(filters).getByLabelText(t.auditActor), { target: { value: '' } });
    fireEvent.change(within(filters).getByLabelText(t.auditOperation), { target: { value: 'write' } });
    expect(screen.getByText('domains.write (x.example)')).toBeTruthy();
    expect(screen.queryByText('domains.read')).toBeNull();
    fireEvent.change(within(filters).getByLabelText(t.auditOperation), { target: { value: '' } });
    fireEvent.change(within(filters).getByLabelText(t.auditFrom), { target: { value: '2026-09-30' } });
    expect(screen.queryByText('domains.read')).toBeNull();
    fireEvent.change(within(filters).getByLabelText(t.auditFrom), { target: { value: '' } });
    fireEvent.change(within(filters).getByLabelText(t.auditTo), { target: { value: '2026-09-29' } });
    expect(screen.queryByText('domains.write (x.example)')).toBeNull();
    fireEvent.click(within(filters).getByRole('button', { name: t.clearFilters }));
    expect(organizationAudit().getByText(fillCount(2, 2))).toBeTruthy();
  });

  it('says so when no entry matches', async () => {
    panel(AuditPanel);
    await screen.findByText('domains.write (x.example)');
    const filters = screen.getAllByRole('form', { name: t.auditFilters })[0]!;
    fireEvent.change(within(filters).getByLabelText(t.auditActor), { target: { value: 'nobody' } });
    expect(screen.getByText(t.empty)).toBeTruthy();
  });

  it('exports the filtered entries as CSV', async () => {
    panel(AuditPanel);
    await screen.findByText('domains.write (x.example)');
    const filters = screen.getAllByRole('form', { name: t.auditFilters })[0]!;
    fireEvent.change(within(filters).getByLabelText(t.auditOutcome), { target: { value: 'denied' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.exportCsv })[0]!);
    await waitFor(() => {
      expect(downloads).toHaveLength(1);
    });
    expect(downloads[0]?.filename).toBe('audyt.csv');
    expect(downloads[0]?.text).toContain('helper');
    expect(downloads[0]?.text).toContain('domains.write');
    expect(downloads[0]?.text).not.toContain('domains.read');
  });

  it('shows the audit of the control plane to platform roles, filters and exports it', async () => {
    const { api } = panel(AuditPanel);
    const services = await screen.findByRole('region', { name: t.auditServices });
    await within(services).findByText('retention.run');
    expect(api.platformAudit).toHaveBeenCalledWith(500);
    const filters = within(services).getByRole('form', { name: t.auditServicesFilters });
    expect(within(filters).queryByLabelText(t.auditOutcome)).toBeNull();
    fireEvent.change(within(filters).getByLabelText(t.auditOperation), { target: { value: 'probation' } });
    expect(within(services).queryByText('retention.run')).toBeNull();
    fireEvent.click(within(services).getByRole('button', { name: t.exportCsv }));
    await waitFor(() => {
      expect(downloads).toHaveLength(1);
    });
    expect(downloads[0]?.filename).toBe('audyt-uslug.csv');
    expect(downloads[0]?.text).toContain('probation.end');
  });

  it('lists the security log of the mail server for platform roles with a one-day period at first', async () => {
    const { api } = panel(AuditPanel);
    const log = await screen.findByRole('region', { name: t.securityEvents });
    await within(log).findByText(t.securityEventFailed);
    expect(within(log).getByText(t.securityEventBlocked)).toBeTruthy();
    expect(within(log).getByText('anna@nexus.mail.pl')).toBeTruthy();
    const [range, limit] = api.securityEvents.mock.calls[0] ?? [];
    expect(limit).toBe(500);
    const span = Date.now() - Date.parse(range?.from ?? '');
    expect(span).toBeGreaterThan(86_400_000 - 60_000);
    expect(span).toBeLessThan(86_400_000 + 60_000);
  });

  it('asks again for a longer period and filters the log by account and event', async () => {
    const { api } = panel(AuditPanel);
    const log = await screen.findByRole('region', { name: t.securityEvents });
    await within(log).findByText(t.securityEventFailed);
    fireEvent.change(within(log).getByLabelText(t.securityPeriod), { target: { value: '7' } });
    await waitFor(() => {
      expect(api.securityEvents).toHaveBeenCalledTimes(2);
    });
    const span = Date.now() - Date.parse(api.securityEvents.mock.calls[1]?.[0]?.from ?? '');
    expect(Math.round(span / 86_400_000)).toBe(7);
    await within(log).findByText(t.securityEventFailed);
    fireEvent.change(within(log).getByLabelText(t.securityAccountPart), { target: { value: 'anna' } });
    expect(within(log).queryByText(t.securityEventBlocked)).toBeNull();
    fireEvent.change(within(log).getByLabelText(t.securityAccountPart), { target: { value: '' } });
    fireEvent.change(within(log).getByLabelText(t.securityEventPart), { target: { value: 'zbyt' } });
    expect(within(log).queryByText(t.securityEventFailed)).toBeNull();
    expect(within(log).getByText(t.securityEventBlocked)).toBeTruthy();
  });

  it('exports the security log as CSV with the details of each event', async () => {
    panel(AuditPanel);
    const log = await screen.findByRole('region', { name: t.securityEvents });
    await within(log).findByText(t.securityEventFailed);
    fireEvent.click(within(log).getByRole('button', { name: t.exportCsv }));
    await waitFor(() => {
      expect(downloads).toHaveLength(1);
    });
    expect(downloads[0]?.filename).toBe('dziennik-bezpieczenstwa.csv');
    expect(downloads[0]?.text).toContain(`${t.when},${t.event},${t.securityEventType},${t.securityAccount}`);
    expect(downloads[0]?.text).toContain('auth.failed');
    expect(downloads[0]?.text).toContain('192.0.2.41');
    expect(downloads[0]?.text).toContain('attempt');
  });

  it('explains that the security log needs a platform role without raising a notice or showing the filters', async () => {
    const { onError } = panel(AuditPanel, { securityEvents: vi.fn().mockRejectedValue(new AdminError(403)) });
    const log = await screen.findByRole('region', { name: t.securityEvents });
    expect(await within(log).findByText(t.platformOnly)).toBeTruthy();
    expect(within(log).queryByLabelText(t.securityPeriod)).toBeNull();
    expect(onError).not.toHaveBeenCalled();
  });

  it('says that the security log is empty', async () => {
    panel(AuditPanel, { securityEvents: vi.fn().mockResolvedValue([]) });
    const log = await screen.findByRole('region', { name: t.securityEvents });
    expect(await within(log).findByText(t.empty)).toBeTruthy();
  });

  it('explains that the audit of services needs a platform role without raising a notice', async () => {
    const { onError } = panel(AuditPanel, { platformAudit: vi.fn().mockRejectedValue(new AdminError(403)) });
    expect(await screen.findByText(t.platformOnly)).toBeTruthy();
    expect(onError).not.toHaveBeenCalled();
  });

  it('reports a failed audit and offers to retry', async () => {
    const audit = vi.fn().mockRejectedValueOnce(new AdminError(502)).mockResolvedValue([]);
    const { onError } = panel(AuditPanel, { audit });
    fireEvent.click(await screen.findByRole('button', { name: t.retry }));
    await waitFor(() => {
      expect(audit).toHaveBeenCalledTimes(2);
    });
    expect(onError).toHaveBeenCalled();
  });
});

function fillCount(shown: number, total: number): string {
  return count(t, 'auditCount', total, { n: shown });
}

describe('message trace', () => {
  function search(overrides: Overrides = {}) {
    const opened = panel(TracePanel, overrides);
    fireEvent.change(screen.getByLabelText(t.traceSearch), { target: { value: 'ewa@a.example' } });
    fireEvent.click(screen.getByRole('button', { name: t.search }));
    return opened;
  }

  it('shows the events of a message as a timeline in time order with the delay after the first event', async () => {
    const { api } = search();
    expect(await screen.findByRole('region', { name: '<m1@example>' })).toBeTruthy();
    expect(api.trace).toHaveBeenCalledWith(ORG, 'ewa@a.example');
    const steps = within(screen.getByRole('list', { name: t.traceTimeline })).getAllByRole('listitem');
    expect(steps[0]?.textContent).toContain('received');
    expect(steps[1]?.textContent).toContain('delivered');
    expect(steps[1]?.textContent).toContain('+5 s');
    expect(steps[1]?.textContent).toContain('250 OK');
    expect(steps[0]?.textContent).not.toContain('+0 s');
  });

  it('separates messages and names events without a message identifier', async () => {
    const trace = vi.fn().mockResolvedValue([
      {
        at: '2026-09-30T10:00:00.000Z',
        event: 'rejected',
        queueId: null,
        messageId: null,
        sender: 'a@x.example',
        recipient: null,
        status: null,
      },
      {
        at: '2026-09-30T10:01:00.000Z',
        event: 'received',
        queueId: 'q2',
        messageId: '<m2@example>',
        sender: null,
        recipient: 'b@a.example',
        status: null,
      },
    ]);
    search({ trace });
    expect(await screen.findByRole('region', { name: t.traceUnknownMessage })).toBeTruthy();
    expect(screen.getByRole('region', { name: '<m2@example>' })).toBeTruthy();
  });

  it('says so when there are no events, and exports the events as CSV', async () => {
    const trace = vi.fn().mockResolvedValueOnce([]);
    search({ trace });
    expect(await screen.findByText(t.empty)).toBeTruthy();
    cleanup();
    search();
    await screen.findByRole('region', { name: '<m1@example>' });
    fireEvent.click(screen.getByRole('button', { name: t.exportCsv }));
    await waitFor(() => {
      expect(downloads).toHaveLength(1);
    });
    expect(downloads[0]?.filename).toBe('slad-wiadomosci.csv');
    expect(downloads[0]?.text).toContain('<m1@example>');
    expect(downloads[0]?.text).toContain('250 OK');
  });

  it('ignores an empty search and reports a failed one', async () => {
    const { api, onError } = panel(TracePanel, {
      trace: vi.fn().mockRejectedValue(new AdminError(502)),
    });
    fireEvent.click(screen.getByRole('button', { name: t.search }));
    expect(api.trace).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(t.traceSearch), { target: { value: '<x@y>' } });
    fireEvent.click(screen.getByRole('button', { name: t.search }));
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    expect((screen.getByRole('button', { name: t.search }) as HTMLButtonElement).disabled).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
