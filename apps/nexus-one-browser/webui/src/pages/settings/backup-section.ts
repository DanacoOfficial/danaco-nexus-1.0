// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/settings/backup-section.ts
// Responsibility:   Implements backup-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement, nothing } from 'lit';
import type { BrowserBridge } from '../../browser-bridge.js';
import { t } from '../../i18n.js';
import { defineElement, pageBridge } from '../../page.js';
import {
  BackupError,
  checkPassword,
  collectBackup,
  decryptBackup,
  encryptBackup,
  restoreBackup,
} from '../../profile-backup.js';
import { surfaceHead } from '../../ui/surface.js';
import './backup-section.css';

type Outcome = { tone: 'success' | 'danger'; message: string };

/**
 * Backup of the profile's Nexus data in a file encrypted with the user's password, and restore from
 * such a file (ADR-0055). The password never leaves the page: it derives the key in Web Crypto.
 */
export class NexusBackupSection extends LitElement {
  static override properties = {
    password: { state: true },
    repeat: { state: true },
    busy: { state: true },
    outcome: { state: true },
  };

  declare password: string;
  declare repeat: string;
  declare busy: boolean;
  declare outcome: Outcome | undefined;

  bridge: BrowserBridge = pageBridge();
  /** Key derivation cost; lowered by tests only. */
  iterations: number | undefined;
  /** Hands the finished file to the user; replaced in tests. */
  download = (name: string, blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  constructor() {
    super();
    this.password = '';
    this.repeat = '';
    this.busy = false;
  }

  protected override createRenderRoot() {
    return this;
  }

  private fail(error: unknown) {
    const message =
      error instanceof BackupError
        ? error.code === 'password_short'
          ? t('backupPasswordShort')
          : error.code === 'wrong_password'
            ? t('backupWrongPassword')
            : t('backupInvalid')
        : t('errorTitle');
    this.outcome = { tone: 'danger', message };
  }

  /** Encrypts the profile data and offers the file. */
  async save(now = new Date()) {
    this.outcome = undefined;
    try {
      checkPassword(this.password);
      if (this.password !== this.repeat) {
        this.outcome = { tone: 'danger', message: t('backupPasswordMismatch') };
        return;
      }
      this.busy = true;
      const data = await collectBackup(this.bridge, now);
      const file = await encryptBackup(data, this.password, this.iterations);
      const stamp = now.toISOString().slice(0, 19).replace(/[:T]/g, '-');
      this.download(
        `nexus-one-backup-${stamp}.json`,
        new Blob([JSON.stringify(file)], { type: 'application/json' }),
      );
      this.outcome = { tone: 'success', message: t('backupSaved') };
    } catch (error) {
      this.fail(error);
    } finally {
      this.busy = false;
    }
  }

  /** Decrypts a chosen file and restores the profile data from it. */
  async restoreFrom(file: File) {
    this.outcome = undefined;
    this.busy = true;
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse(await file.text());
      } catch {
        throw new BackupError('invalid', 'Not a Nexus One profile backup');
      }
      const data = await decryptBackup(parsed, this.password);
      const summary = await restoreBackup(this.bridge, data);
      const done = t('backupRestored', String(summary.collections), String(summary.workspaces));
      this.outcome = {
        tone: 'success',
        message: summary.profileKept ? `${done} ${t('backupProfileKept')}` : done,
      };
    } catch (error) {
      this.fail(error);
    } finally {
      this.busy = false;
    }
  }

  private choose(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) void this.restoreFrom(file);
  }

  protected override render() {
    return html`<section class="surface" id="settings-backup" aria-labelledby="backup-title">
      ${surfaceHead('backup', 'backup-title', t('backupTitle'), t('backupHint'))}
      <div class="surface__row">
        <div class="backup-fields">
          <nx-text-field
            type="password"
            autocomplete="new-password"
            label=${t('backupPassword')}
            hint=${t('backupPasswordHint')}
            .value=${this.password}
            @nx-input=${(e: CustomEvent<{ value: string }>) => (this.password = e.detail.value)}
          ></nx-text-field>
          <nx-text-field
            type="password"
            autocomplete="new-password"
            label=${t('backupPasswordRepeat')}
            .value=${this.repeat}
            @nx-input=${(e: CustomEvent<{ value: string }>) => (this.repeat = e.detail.value)}
          ></nx-text-field>
        </div>
      </div>
      <div class="surface__row">
        <div class="surface__actions">
          <nx-button variant="primary" ?disabled=${this.busy} @click=${() => void this.save()}
            >${t('backupExport')}</nx-button
          >
          <nx-button
            ?disabled=${this.busy || !this.password}
            @click=${() => this.querySelector<HTMLInputElement>('.backup-file')?.click()}
            >${t('backupImport')}</nx-button
          >
          <input
            class="backup-file"
            type="file"
            accept=".json,application/json"
            tabindex="-1"
            aria-hidden="true"
            @change=${(e: Event) => this.choose(e)}
          />
        </div>
      </div>
      ${
        this.outcome
          ? html`<div class="surface__row">
              <nx-alert class="backup-result" tone=${this.outcome.tone}
                >${this.outcome.message}</nx-alert
              >
            </div>`
          : nothing
      }
    </section>`;
  }
}

export function defineBackupSection(): void {
  defineElement('nexus-backup-section', NexusBackupSection);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
