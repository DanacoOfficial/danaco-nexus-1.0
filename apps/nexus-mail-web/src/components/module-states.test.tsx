// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/module-states.test.tsx
// Responsibility:   Implements module-states.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { EmptyState, ModuleError, ModuleSkeleton, OfflineNotice } from './module-states';

const t = messages('pl');

afterEach(cleanup);

describe('states of a module', () => {
  it('shows placeholders while loading and tells screen readers', () => {
    render(<ModuleSkeleton t={t} rows={3} />);
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText(t.loading)).toBeTruthy();
    cleanup();
    render(<ModuleSkeleton t={t} label="Kalendarz" />);
    expect(screen.getByText('Kalendarz')).toBeTruthy();
  });

  it('says nothing when online with nothing to send, and otherwise what is going on', () => {
    const { container } = render(<OfflineNotice t={t} pending={0} online />);
    expect(container.textContent).toBe('');
    cleanup();
    render(<OfflineNotice t={t} pending={3} online={false} />);
    expect(screen.getByRole('status').textContent).toBe(
      `${t.moduleOffline} ${t.modulePending.replace('{count}', '3')}`,
    );
    cleanup();
    render(<OfflineNotice t={t} pending={2} online />);
    expect(screen.getByRole('status').textContent).toContain(t.moduleSyncing);
    cleanup();
    render(<OfflineNotice t={t} pending={0} online={false} />);
    expect(screen.getByRole('status').textContent).toBe(t.moduleOffline);
  });

  it('offers a retry after an error', () => {
    const retry = vi.fn();
    render(<ModuleError t={t} onRetry={retry} />);
    expect(screen.getByRole('alert').textContent).toContain(t.moduleLoadFailed);
    fireEvent.click(screen.getByRole('button', { name: t.retry }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('explains an empty list and can offer an action', () => {
    render(<EmptyState title="Pusto" hint="Dodaj coś" action={<button type="button">Dodaj</button>} />);
    expect(screen.getByText('Pusto')).toBeTruthy();
    expect(screen.getByText('Dodaj coś')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dodaj' })).toBeTruthy();
    cleanup();
    render(<EmptyState title="Samo" />);
    expect(screen.queryByText('Dodaj coś')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
