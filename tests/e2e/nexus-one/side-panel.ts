// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/nexus-one/side-panel.ts
// Responsibility:   Implements side-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { BrowserContext, CDPSession, Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const CALL_TIMEOUT_MS = 20_000;

/**
 * Side panels are top-chrome WebUIs; the browser kills them when they are opened in a regular
 * tab, and they are not tabs, so Playwright pages cannot reach them. The panel is opened with a
 * real X11 key press (xdotool under Xvfb, headed browser) and driven through its CDP target.
 */
export class SidePanel {
  private next = 1;
  private readonly pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >();

  private constructor(
    private readonly cdp: CDPSession,
    private readonly sessionId: string,
  ) {}

  /** Presses Ctrl+Shift+. in the browser window and attaches to the panel whose URL matches. */
  static async open(context: BrowserContext, tab: Page, url: RegExp): Promise<SidePanel> {
    await tab.bringToFront();
    // Each test runs its own Xvfb display (xvfb-run -a), so the newest window is this browser's.
    const window = execFileSync('xdotool', ['search', '--onlyvisible', '--class', 'chrom'])
      .toString()
      .trim()
      .split('\n')
      .at(-1)!;
    // Plain Xvfb has no window manager: focus the window directly.
    execFileSync('xdotool', ['windowfocus', '--sync', window]);
    execFileSync('xdotool', ['key', '--clearmodifiers', 'ctrl+shift+period']);
    const cdp = await context.newCDPSession(tab);
    let targetId: string | undefined;
    for (let attempt = 0; attempt < 50 && !targetId; attempt++) {
      const { targetInfos } = await cdp.send('Target.getTargets');
      targetId = targetInfos.find((t) => t.type === 'browser_ui' && url.test(t.url))?.targetId;
      if (!targetId) await new Promise((resolve) => setTimeout(resolve, 200));
    }
    if (!targetId) throw new Error(`No side panel target matching ${url}`);
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: false });
    const panel = new SidePanel(cdp, sessionId);
    cdp.on('Target.receivedMessageFromTarget', (event) => {
      if (event.sessionId !== sessionId) return;
      const message = JSON.parse(event.message) as {
        id?: number;
        result?: unknown;
        error?: { message: string };
      };
      const waiter = message.id === undefined ? undefined : panel.pending.get(message.id);
      if (!waiter) return;
      panel.pending.delete(message.id!);
      if (message.error) waiter.reject(new Error(message.error.message));
      else waiter.resolve(message.result);
    });
    return panel;
  }

  /** Evaluates `expression` (awaiting promises) in the panel and returns its JSON value. */
  async evaluate<T>(expression: string): Promise<T> {
    const id = this.next++;
    const result = new Promise<unknown>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (this.pending.delete(id)) reject(new Error(`Panel evaluation timed out: ${expression}`));
      }, CALL_TIMEOUT_MS);
    });
    await this.cdp.send('Target.sendMessageToTarget', {
      sessionId: this.sessionId,
      message: JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: { expression, awaitPromise: true, returnByValue: true },
      }),
    });
    const { result: value, exceptionDetails } = (await result) as {
      result: { value: T };
      exceptionDetails?: { text: string; exception?: { description?: string } };
    };
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    return value.value;
  }

  async close() {
    await this.cdp.send('Target.detachFromTarget', { sessionId: this.sessionId }).catch(() => {});
    await this.cdp.detach().catch(() => {});
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
