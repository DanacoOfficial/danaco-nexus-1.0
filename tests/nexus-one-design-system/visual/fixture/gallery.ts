// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-one-design-system/visual/fixture/gallery.ts
// Responsibility:   Implements gallery.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * One declarative description of every component state, rendered by both implementations.
 * The Playwright suite screenshots each section per theme and compares Lit and React against
 * the same baseline, so the two libraries cannot drift apart visually.
 */
export type Props = Record<string, string | number | boolean | undefined | object[]>;

export interface Sample {
  component: string;
  props: Props;
  text?: string;
}

export const gallery: Record<string, Sample[]> = {
  button: [
    ...(['primary', 'secondary', 'ghost', 'danger'] as const).flatMap((variant): Sample[] =>
      (['sm', 'md', 'lg'] as const).map((size) => ({
        component: 'button',
        props: { variant, size },
        text: 'Action',
      })),
    ),
    { component: 'button', props: { variant: 'primary', disabled: true }, text: 'Disabled' },
    { component: 'button', props: { variant: 'primary', loading: true }, text: 'Loading' },
  ],
  field: [
    {
      component: 'text-field',
      props: { label: 'E-mail', value: 'ada@example.com', hint: 'Used for sign-in' },
    },
    {
      component: 'text-field',
      props: {
        label: 'Password',
        value: 'secret',
        error: 'At least 12 characters',
        required: true,
        type: 'password',
      },
    },
    {
      component: 'text-field',
      props: { label: 'Notes', multiline: true, placeholder: 'Write something' },
    },
    {
      component: 'select',
      props: {
        label: 'Theme',
        value: 'dark',
        options: [
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ],
      },
    },
  ],
  choice: [
    { component: 'checkbox', props: { checked: true }, text: 'Sync passwords' },
    { component: 'checkbox', props: { checked: false }, text: 'Sync history' },
    { component: 'switch', props: { checked: true }, text: 'Private mode' },
    { component: 'switch', props: { checked: false, disabled: true }, text: 'Unavailable' },
  ],
  display: [
    { component: 'badge', props: { tone: 'neutral' }, text: 'Neutral' },
    { component: 'badge', props: { tone: 'accent' }, text: 'Pro' },
    { component: 'badge', props: { tone: 'success' }, text: 'Synced' },
    { component: 'badge', props: { tone: 'warning' }, text: 'Quota 90%' },
    { component: 'badge', props: { tone: 'danger' }, text: 'Blocked' },
    { component: 'badge', props: { tone: 'info' }, text: 'Beta' },
    { component: 'avatar', props: { name: 'Ada Lovelace', size: 'lg' } },
    { component: 'avatar', props: { name: 'Grace Hopper', size: 'md' } },
    { component: 'spinner', props: { size: 'md', label: 'Loading' } },
    { component: 'progress', props: { label: 'Upload', value: 64, max: 100 } },
  ],
  feedback: [
    {
      component: 'alert',
      props: { tone: 'info', heading: 'Sync paused' },
      text: 'Resume from the account menu.',
    },
    {
      component: 'alert',
      props: { tone: 'success', heading: 'Backup complete' },
      text: 'Profile saved to Nexus Cloud.',
    },
    {
      component: 'alert',
      props: { tone: 'warning', heading: 'Storage almost full' },
      text: '4.6 GB of 5 GB used.',
    },
    {
      component: 'alert',
      props: { tone: 'danger', heading: 'Upload failed' },
      text: 'The file was flagged by the virus scanner.',
    },
  ],
  card: [
    {
      component: 'card',
      props: { heading: 'Workspaces' },
      text: 'Group tabs into projects and restore them on any device.',
    },
    {
      component: 'empty-state',
      props: { heading: 'No downloads yet', description: 'Files you download appear here.' },
    },
  ],
  tabs: [
    {
      component: 'tabs',
      props: {
        label: 'Settings',
        selected: 'privacy',
        tabs: [
          { id: 'general', label: 'General' },
          { id: 'privacy', label: 'Privacy' },
          { id: 'sync', label: 'Sync' },
        ],
      },
    },
  ],
  menu: [
    {
      component: 'menu',
      props: {
        open: true,
        label: 'File',
        items: [
          { id: 'open', label: 'Open' },
          { id: 'share', label: 'Share link' },
          { id: 'rename', label: 'Rename', disabled: true },
          { id: 'delete', label: 'Move to trash', tone: 'danger', separatorBefore: true },
        ],
      },
    },
  ],
  dialog: [
    {
      component: 'dialog',
      props: { open: true, heading: 'Delete 3 files?' },
      text: 'Files stay in the trash for 30 days.',
    },
  ],
  toast: [
    { component: 'toast', props: { tone: 'success', message: 'Link copied', duration: 0 } },
    { component: 'toast', props: { tone: 'danger', message: 'Could not connect', duration: 0 } },
  ],
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
