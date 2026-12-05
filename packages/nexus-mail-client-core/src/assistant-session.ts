// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/assistant-session.ts
// Responsibility:   Implements assistant-session.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type {
  AssistantCalendarItem,
  AssistantEvent,
  AssistantMail,
  AssistantRequest,
  ProposedAction,
} from './assistant.js';
import { Observable } from './collab/observable.js';
import { describeError, type HumanError } from './errors.js';

/** What the assistant needs from the app to gather material and to carry out what the person confirmed. */
export interface AssistantHost {
  /** The best matches in the whole mailbox for a question. */
  searchMailbox: (question: string) => Promise<AssistantMail[]>;
  /** The newest unread messages of the inbox. */
  unread: () => Promise<AssistantMail[]>;
  /** The coming week; null when the account has no calendar. */
  calendar: (() => Promise<AssistantCalendarItem[]>) | null;
  categories: { id: string; name: string }[];
  timeZone: string;
  now: () => Date;
  addEvent: (event: { title: string; start: string; durationMinutes: number }) => Promise<void>;
  addTask: (task: { title: string; due?: string | undefined; notes?: string | undefined }) => Promise<void>;
  reschedule: (move: { eventId: string; start: string; durationMinutes: number }) => Promise<void>;
  categorize: (emailId: string, categoryId: string) => Promise<void>;
}

export type AssistantStatus = 'idle' | 'running' | 'done' | 'failed';

export interface AssistantSessionState {
  status: AssistantStatus;
  text: string;
  actions: ProposedAction[];
  /** Proposals the person already carried out. */
  done: number[];
  /** Why the task failed, ready to show. */
  failure: HumanError | null;
  /** A confirmed change was refused. */
  problem: boolean;
}

export type RunRequest = (
  request: AssistantRequest,
  onEvent: (event: AssistantEvent) => void,
  signal: AbortSignal,
) => Promise<void>;

/**
 * One assistant conversation step at a time: runs a task the person picked, collects the streamed answer and the
 * proposals, and carries out a proposal only when the person confirms that one.
 */
export class AssistantSession extends Observable<AssistantSessionState> {
  private abort: AbortController | null = null;

  constructor(
    private readonly run: RunRequest,
    readonly host: AssistantHost,
  ) {
    super({ status: 'idle', text: '', actions: [], done: [], failure: null, problem: false });
  }

  /** Runs the task; `gather` fetches the material that task needs from the mailbox or the calendar. */
  async start(request: AssistantRequest, gather?: () => Promise<Partial<AssistantRequest>>): Promise<void> {
    this.abort?.abort();
    const controller = new AbortController();
    this.abort = controller;
    this.set({ status: 'running', text: '', actions: [], done: [], failure: null, problem: false });
    let full = request;
    try {
      if (gather) full = { ...request, ...(await gather()) };
    } catch (error) {
      this.set({ status: 'failed', failure: describeError(error) });
      return;
    }
    const base = { now: this.host.now().toISOString(), timeZone: this.host.timeZone };
    try {
      await this.run(
        { ...base, ...full },
        (event) => {
          if (event.type === 'text') this.set({ text: this.snapshot().text + event.text });
          else if (event.type === 'actions') this.set({ actions: event.actions });
          else if (event.type === 'done')
            this.set({ text: event.text || this.snapshot().text, status: 'done' });
        },
        controller.signal,
      );
      if (this.snapshot().status === 'running' && !controller.signal.aborted) this.set({ status: 'done' });
    } catch (error) {
      if (!controller.signal.aborted) this.set({ status: 'failed', failure: describeError(error) });
    }
  }

  /** Stops a running task. */
  stop(): void {
    this.abort?.abort();
    if (this.snapshot().status === 'running') this.set({ status: 'idle' });
  }

  /** Carries out one proposal after the person confirmed it. */
  async confirm(index: number, work: () => Promise<void> | void): Promise<void> {
    this.set({ problem: false });
    try {
      await work();
      this.set({ done: [...this.snapshot().done, index] });
    } catch {
      this.set({ problem: true });
    }
  }
}

/** A proposal as the screen shows it: what it is, what it does, and the one button that carries it out. */
export interface ActionCard {
  title: string;
  body: string;
  label: string;
  warning?: string;
  work: () => Promise<void> | void;
}

export interface ActionContext {
  t: (key: ActionKey, params?: Record<string, string | number>) => string;
  host: AssistantHost;
  /** The newest message of the conversation the assistant was asked about. */
  last: { id: string; subject: string | null; replyTo: string | null } | null;
  events: readonly AssistantCalendarItem[];
  /** Opens a proposed reply in the editor; the person reviews and sends it. */
  onDraft: (draft: { to: string[]; subject: string; text: string }) => void;
}

export type ActionKey =
  | 'assistant.draftProposal'
  | 'assistant.useDraft'
  | 'assistant.unknownRecipients'
  | 'assistant.quickReply'
  | 'assistant.eventProposal'
  | 'assistant.addEvent'
  | 'assistant.taskProposal'
  | 'assistant.addTask'
  | 'assistant.reminderProposal'
  | 'assistant.addReminder'
  | 'assistant.classifyProposal'
  | 'assistant.applyCategory'
  | 'assistant.rescheduleProposal'
  | 'assistant.moveEvent'
  | 'mail.to';

const when = (value: string) => value.replace('T', ' ').slice(0, 16);

export function actionCard(action: ProposedAction, context: ActionContext): ActionCard {
  const { t, host, last } = context;
  switch (action.type) {
    case 'draft_reply':
      return {
        title: t('assistant.draftProposal'),
        body: `${t('mail.to')}: ${action.to.join(', ')}\n${action.body}`,
        label: t('assistant.useDraft'),
        ...(action.unknownRecipients
          ? { warning: `${t('assistant.unknownRecipients')}: ${action.unknownRecipients.join(', ')}` }
          : {}),
        work: () => {
          context.onDraft({ to: action.to, subject: action.subject, text: action.body });
        },
      };
    case 'quick_reply':
      return {
        title: t('assistant.quickReply'),
        body: action.text,
        label: t('assistant.useDraft'),
        work: () => {
          if (last)
            context.onDraft({
              to: last.replyTo ? [last.replyTo] : [],
              subject: `Re: ${last.subject ?? ''}`,
              text: action.text,
            });
        },
      };
    case 'create_event':
      return {
        title: t('assistant.eventProposal'),
        body: `${action.title} — ${when(action.start)} (${String(action.durationMinutes)} min)`,
        label: t('assistant.addEvent'),
        work: () => host.addEvent(action),
      };
    case 'create_task':
      return {
        title: t('assistant.taskProposal'),
        body: `${action.title}${action.due ? ` — ${when(action.due)}` : ''}`,
        label: t('assistant.addTask'),
        work: () => host.addTask({ title: action.title, due: action.due, notes: action.notes }),
      };
    case 'set_reminder':
      return {
        title: t('assistant.reminderProposal'),
        body: `${action.title} — ${when(action.at)}`,
        label: t('assistant.addReminder'),
        work: () => host.addTask({ title: action.title, due: action.at }),
      };
    case 'classify': {
      const category = host.categories.find((entry) => entry.id === action.category);
      return {
        title: t('assistant.classifyProposal'),
        body: `${category?.name ?? action.category}${action.priority ? ` · ${action.priority}` : ''}`,
        label: t('assistant.applyCategory'),
        work: () => (last ? host.categorize(last.id, action.category) : Promise.resolve()),
      };
    }
    case 'reschedule_event': {
      const event = context.events.find((entry) => entry.id === action.eventId);
      return {
        title: t('assistant.rescheduleProposal'),
        body: `${event?.title ?? action.eventId}: ${event ? `${when(event.start)} → ` : ''}${when(action.start)}`,
        label: t('assistant.moveEvent'),
        work: () => host.reschedule(action),
      };
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
