// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/monitoring-panel.test.tsx
// Responsibility:   Implements monitoring-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminError } from '../client/admin-client';
import { messages } from '../i18n/messages';
import { confirmIn } from '../test-support/confirm';
import { fakeClient, ORG, type Overrides } from '../test-support/fake-client';
import { MonitoringPanel } from './monitoring-panel';

const t = messages('pl');

afterEach(cleanup);

function open(overrides: Overrides = {}) {
  const api = fakeClient(overrides);
  const onError = vi.fn();
  const onSaved = vi.fn();
  render(<MonitoringPanel client={api} organization={ORG} t={t} onError={onError} onSaved={onSaved} />);
  return { api, onError, onSaved };
}

describe('platform health', () => {
  it('shows the state of the database, mail server, queue, certificates and report collection', async () => {
    open();
    const health = await screen.findByRole('region', { name: t.monitoringHealth });
    await within(health).findByRole('region', { name: t.monitoringMailServer });
    expect(within(health).getByRole('region', { name: t.monitoringDatabase }).textContent).toContain(
      t.statusOk,
    );
    expect(within(health).getByRole('region', { name: t.monitoringMailServer }).textContent).toContain(
      '12 ms',
    );
    const queue = within(health).getByRole('region', { name: t.monitoringQueue });
    expect(queue.textContent).toContain('5');
    // `formatDuration` of the language: two hours are "2 godz." in Polish.
    expect(queue.textContent).toContain('2 godz.');
    const certificates = within(health).getByRole('region', { name: t.monitoringCertificates });
    expect(certificates.textContent).toContain('60');
    expect(within(certificates).getByText(t.certError)).toBeTruthy();
    const reports = within(health).getByRole('region', { name: t.monitoringReports });
    expect(reports.textContent).toContain(`1 ${t.reportsFailedMailboxes}`);
  });

  it('marks a database or mail server that is down and a missing queue figure', async () => {
    open({
      platformMonitoring: vi.fn().mockResolvedValue({
        checkedAt: '2026-09-30T10:00:00.000Z',
        database: 'down',
        mailServer: { ok: false, latencyMs: null },
        queue: null,
        certificates: [],
        reports: { lastCollectedAt: null, failedMailboxes: null },
      }),
    });
    const health = await screen.findByRole('region', { name: t.monitoringHealth });
    await within(health).findByRole('region', { name: t.monitoringMailServer });
    expect(within(health).getAllByText(t.statusDown)).toHaveLength(2);
    expect(within(health).getByText(t.unavailable)).toBeTruthy();
    expect(within(health).getByText(new RegExp(t.reportsNever))).toBeTruthy();
  });

  it('explains that platform data needs a platform role, without a notice', async () => {
    const forbidden = vi.fn().mockRejectedValue(new AdminError(403));
    const { onError } = open({ platformMonitoring: forbidden, queue: forbidden });
    expect(await screen.findAllByText(t.platformOnly)).toHaveLength(2);
    expect(onError).not.toHaveBeenCalled();
  });
});

describe('queue', () => {
  it('lists queued messages and removes one', async () => {
    const { api, onSaved } = open();
    const queue = await screen.findByRole('region', { name: t.queueTitle });
    expect(await within(queue).findByText('x@other.example')).toBeTruthy();
    expect(within(queue).getByText('20 KB')).toBeTruthy();
    fireEvent.click(within(queue).getByRole('button', { name: new RegExp(`^${t.queueCancel}`) }));
    expect(api.cancelQueued).not.toHaveBeenCalled();
    confirmIn(t.confirmQueueAction);
    await waitFor(() => {
      expect(api.cancelQueued).toHaveBeenCalledWith('q1');
    });
    expect(onSaved).toHaveBeenCalled();
    await waitFor(() => {
      expect(api.queue).toHaveBeenCalledTimes(2);
    });
  });

  it('says when the queue is empty and reports a failed removal', async () => {
    open({ queue: vi.fn().mockResolvedValue([]) });
    expect(await screen.findByText(t.queueEmpty)).toBeTruthy();
    cleanup();
    const { onError } = open({ cancelQueued: vi.fn().mockRejectedValue(new AdminError(502)) });
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^${t.queueCancel}`) }));
    confirmIn(t.confirmQueueAction);
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
  });
});

describe('reports', () => {
  it('draws DMARC from the summary of the API: figures, daily bars, sources and a data table', async () => {
    const { api } = open();
    const reports = await screen.findByRole('region', { name: t.reportsTitle });
    const dmarc = await within(reports).findByRole('region', { name: t.dmarcTitle });
    expect(api.dmarcReport).toHaveBeenCalledWith(
      ORG,
      'a.example',
      expect.objectContaining({ from: expect.any(String) }),
    );
    expect(dmarc.textContent).toContain('100');
    expect(dmarc.textContent).toContain('90');
    expect(within(dmarc).getByRole('img').getAttribute('aria-label')).toContain('100');
    expect(within(dmarc).getAllByText(t.dmarcPass).length).toBeGreaterThan(1);
    expect(within(dmarc).getByText('192.0.2.1')).toBeTruthy();
    // The disclosure of the chart data; the data table repeats the text as its caption for screen readers.
    expect(within(dmarc).getByText(`${t.chartData}: ${t.dmarcByDay}`, { selector: 'summary' })).toBeTruthy();
    // The date is also an axis label of the chart; the data table repeats it in a cell.
    expect(within(dmarc).getAllByText('2026-09-29').some((element) => element.closest('table') !== null)).toBe(true);
    const bars = within(dmarc).getByRole('img').querySelectorAll('rect');
    expect(bars.length).toBe(4);
  });

  it('shows the TLS-RPT summary with the causes of failures', async () => {
    open();
    const tls = await screen.findByRole('region', { name: t.tlsTitle });
    expect(tls.textContent).toContain('500');
    expect(within(tls).getByText('certificate-expired')).toBeTruthy();
  });

  it('asks again when the domain or the period changes', async () => {
    const { api } = open();
    await screen.findByRole('region', { name: t.dmarcTitle });
    fireEvent.change(screen.getByLabelText(t.reportsRange), { target: { value: '90' } });
    await waitFor(() => {
      expect(api.dmarcReport).toHaveBeenCalledTimes(2);
    });
    expect(api.tlsReport).toHaveBeenCalledTimes(2);
  });

  it('says when there are no reports and when the organization has no verified domain', async () => {
    open({
      dmarcReport: vi.fn().mockResolvedValue({ reports: 0 }),
      tlsReport: vi.fn().mockResolvedValue({ reports: 0 }),
    });
    expect(await screen.findByText(t.reportsEmpty)).toBeTruthy();
    expect(screen.queryByRole('region', { name: t.tlsTitle })).toBeNull();
    cleanup();
    open({
      domains: vi.fn().mockResolvedValue([{ name: 'b.example', organizationId: ORG, verified: false }]),
    });
    expect(await screen.findByText(t.domainsEmpty)).toBeTruthy();
  });

  it('explains a refused report and retries a failed one', async () => {
    const dmarc = vi.fn().mockRejectedValueOnce(new AdminError(403));
    open({ dmarcReport: dmarc });
    expect(await screen.findByText(t.forbidden)).toBeTruthy();
    cleanup();
    const failing = vi
      .fn()
      .mockRejectedValueOnce(new AdminError(502))
      .mockResolvedValue({
        domain: 'a.example',
        from: '2026-09-01T00:00:00Z',
        to: '2026-09-30T00:00:00Z',
        reports: 0,
        messages: 0,
        dmarcPass: 0,
        dmarcFail: 0,
        quarantined: 0,
        rejected: 0,
        bySource: [],
        byDay: [],
      });
    const { onError } = open({ dmarcReport: failing });
    fireEvent.click(await screen.findByRole('button', { name: t.retry }));
    await waitFor(() => {
      expect(failing).toHaveBeenCalledTimes(2);
    });
    expect(onError).toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
