// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import type { TurnstileApi } from '../lib/turnstile';
import { MailboxCreateForm } from './mailbox-create-form';

const t = messages('pl');
const AVAILABLE = { address: 'ewa@example.com', available: true, reasonCode: null };

interface Widget {
  options: Parameters<TurnstileApi['render']>[1] | null;
  render: ReturnType<typeof vi.fn>;
  reset: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
}

function installTurnstile(): Widget {
  const widget: Widget = {
    options: null,
    render: vi.fn((_element: HTMLElement, options: Widget['options']) => {
      widget.options = options;
      return 'widget-1';
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  window.turnstile = widget as unknown as TurnstileApi;
  return widget;
}

function stubFetch(respond: (url: string, init?: RequestInit) => Response) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), ...(init ? { init } : {}) });
      return Promise.resolve(respond(String(input), init));
    }),
  );
  return calls;
}

const availabilityCalls = (calls: { url: string }[]) => calls.filter((call) => call.url.includes('/api/availability'));

function renderForm(captchaSiteKey?: string | null) {
  const onCreated = vi.fn();
  render(
    <MailboxCreateForm
      t={t}
      domains={['example.com']}
      displayName="Ewa"
      heading={t.create}
      captchaSiteKey={captchaSiteKey}
      onCreated={onCreated}
    />,
  );
  return onCreated;
}

const type = (value: string) => {
  fireEvent.change(screen.getByLabelText(t.name), { target: { value } });
};

beforeEach(() => {
  delete window.turnstile;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete window.turnstile;
});

describe('availability check limits', () => {
  it('shows how long to wait when the platform refuses more checks and does not ask again meanwhile', async () => {
    const calls = stubFetch(() =>
      Response.json(
        { type: 'https://docs.danaco-nexus.pl/problems/too-many-attempts', title: 'x', status: 429, retryAfterSeconds: 30 },
        { status: 429, headers: { 'retry-after': '30' } },
      ),
    );
    renderForm();
    type('ewa');
    const wait = await screen.findByText(/Zbyt wiele prób\. Spróbuj ponownie za/);
    expect(wait.textContent).toContain('30');
    expect(availabilityCalls(calls)).toHaveLength(1);
    type('ewa2');
    expect(await screen.findByText(/Zbyt wiele prób/)).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(availabilityCalls(calls)).toHaveLength(1);
    expect((screen.getByRole('button', { name: t.create }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('falls back to a minute when the refusal does not say when', async () => {
    stubFetch(() =>
      Response.json(
        { type: 'https://docs.danaco-nexus.pl/problems/too-many-attempts', title: 'x', status: 429 },
        { status: 429 },
      ),
    );
    renderForm();
    type('ewa');
    const wait = await screen.findByText(/Zbyt wiele prób/);
    expect(wait.textContent).toMatch(/60|1/);
  });
});

describe('captcha off', () => {
  it('shows no widget and sends no token', async () => {
    const calls = stubFetch((url) =>
      url.includes('/api/availability') ? Response.json(AVAILABLE) : Response.json({ id: 'm', address: 'ewa@example.com' }),
    );
    const onCreated = renderForm(null);
    type('ewa');
    expect(await screen.findByText(`${t.available}: ewa@example.com`)).toBeTruthy();
    expect(availabilityCalls(calls)[0]?.url).not.toContain('captchaToken');
    fireEvent.click(screen.getByRole('button', { name: t.create }));
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalled();
    });
    const body = JSON.parse(String(calls.at(-1)?.init?.body)) as Record<string, unknown>;
    expect(body).not.toHaveProperty('captchaToken');
    expect(screen.queryByText(t.captchaWaiting)).toBeNull();
  });
});

describe('captcha on', () => {
  it('waits for the widget, then sends one token with each check and with the creation', async () => {
    const widget = installTurnstile();
    const calls = stubFetch((url) =>
      url.includes('/api/availability') ? Response.json(AVAILABLE) : Response.json({ id: 'm', address: 'ewa@example.com' }),
    );
    const onCreated = renderForm('0x4AAAA-site');
    await waitFor(() => {
      expect(widget.render).toHaveBeenCalledTimes(1);
    });
    expect(widget.render.mock.calls[0]?.[1]).toMatchObject({ sitekey: '0x4AAAA-site', appearance: 'interaction-only' });
    type('ewa');
    expect(await screen.findByText(t.captchaWaiting)).toBeTruthy();
    expect(screen.getByText(t.checking)).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(availabilityCalls(calls)).toHaveLength(0);

    act(() => {
      widget.options?.callback('token-check');
    });
    expect(await screen.findByText(`${t.available}: ewa@example.com`)).toBeTruthy();
    expect(availabilityCalls(calls)).toHaveLength(1);
    expect(availabilityCalls(calls)[0]?.url).toContain('captchaToken=token-check');
    expect(widget.reset).toHaveBeenCalledTimes(1);
    // The token is used up: creating waits for the next one, and the same address is not checked again with it.
    expect((screen.getByRole('button', { name: t.create }) as HTMLButtonElement).disabled).toBe(true);
    act(() => {
      widget.options?.callback('token-create');
    });
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(availabilityCalls(calls)).toHaveLength(1);
    await waitFor(() => {
      expect((screen.getByRole('button', { name: t.create }) as HTMLButtonElement).disabled).toBe(false);
    });
    fireEvent.click(screen.getByRole('button', { name: t.create }));
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalled();
    });
    const body = JSON.parse(String(calls.at(-1)?.init?.body)) as Record<string, unknown>;
    expect(body).toMatchObject({ localPart: 'ewa', domain: 'example.com', captchaToken: 'token-create' });
    expect(widget.reset).toHaveBeenCalledTimes(2);
  });

  it('drops an expired token and asks the widget for a new one', async () => {
    const widget = installTurnstile();
    stubFetch(() => Response.json(AVAILABLE));
    renderForm('0x4AAAA-site');
    await waitFor(() => {
      expect(widget.render).toHaveBeenCalled();
    });
    act(() => {
      widget.options?.callback('old');
    });
    act(() => {
      widget.options?.['expired-callback']();
    });
    expect(widget.reset).toHaveBeenCalledWith('widget-1');
    type('ewa');
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(screen.getByText(t.checking)).toBeTruthy();
  });

  it('says so when the widget fails and loads it again on request', async () => {
    const widget = installTurnstile();
    stubFetch(() => Response.json(AVAILABLE));
    renderForm('0x4AAAA-site');
    await waitFor(() => {
      expect(widget.render).toHaveBeenCalledTimes(1);
    });
    act(() => {
      widget.options?.['error-callback']();
    });
    expect(await screen.findByText(t.captchaUnavailable)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.captchaRetry }));
    await waitFor(() => {
      expect(widget.render).toHaveBeenCalledTimes(2);
    });
    expect(widget.remove).toHaveBeenCalledWith('widget-1');
  });

  it('says so when the script cannot be loaded', async () => {
    stubFetch(() => Response.json(AVAILABLE));
    vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
      for (const node of nodes) if (node instanceof HTMLScriptElement) node.onerror?.(new Event('error'));
    });
    renderForm('0x4AAAA-site');
    expect(await screen.findByText(t.captchaUnavailable)).toBeTruthy();
    expect((screen.getByRole('button', { name: t.create }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows the sentence of a refused captcha when creating', async () => {
    const widget = installTurnstile();
    stubFetch((url) =>
      url.includes('/api/availability')
        ? Response.json(AVAILABLE)
        : Response.json(
            { type: 'https://docs.danaco-nexus.pl/problems/captcha-failed', title: 'x', status: 400 },
            { status: 400 },
          ),
    );
    renderForm('0x4AAAA-site');
    await waitFor(() => {
      expect(widget.render).toHaveBeenCalled();
    });
    act(() => {
      widget.options?.callback('t1');
    });
    type('ewa');
    await screen.findByText(`${t.available}: ewa@example.com`);
    act(() => {
      widget.options?.callback('t2');
    });
    await waitFor(() => {
      expect((screen.getByRole('button', { name: t.create }) as HTMLButtonElement).disabled).toBe(false);
    });
    fireEvent.click(screen.getByRole('button', { name: t.create }));
    expect(await screen.findByText(t.problemCaptcha)).toBeTruthy();
  });
});
