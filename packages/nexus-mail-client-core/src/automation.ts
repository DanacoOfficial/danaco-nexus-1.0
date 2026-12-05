// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/automation.ts
// Responsibility:   Implements automation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  categoryKeyword,
  checkRule,
  type Condition,
  type ConditionField,
  decodeRules,
  emptyRule,
  encodeRules,
  isManagedVacation,
  OPERATORS_BY_FIELD,
  type Rule,
  type RuleAction,
  type RuleProblem,
  ruleMatches,
  splitVacationRules,
} from '@nexus-mail/domain';
import type { Category, MailApi, Mailbox, VacationResponse } from '@nexus-mail/jmap-client';
import type { ClientMessageKey } from './messages.js';

/**
 * Message rules and the automatic reply of the native clients. They are the same data as in the webmail: one Sieve
 * script of the account (`nexus-rules`) that the server runs on arriving mail, and the JMAP vacation response.
 */

/** Name of the account's Sieve script that holds the rules. */
export const RULES_SCRIPT = 'nexus-rules';

export const CONDITION_FIELDS: readonly ConditionField[] = [
  'from',
  'to',
  'cc',
  'subject',
  'body',
  'header',
  'size',
  'senderDomain',
];

export const RULE_ACTIONS: readonly RuleAction['type'][] = [
  'move',
  'copy',
  'flag',
  'read',
  'label',
  'forward',
  'reject',
  'discard',
  'vacation',
];

export { OPERATORS_BY_FIELD };

type RulesApi = Pick<MailApi, 'sieveScript' | 'saveSieveScript'>;
type VacationApi = Pick<MailApi, 'vacation' | 'setVacation' | 'sieveScript' | 'saveSieveScript'>;

/** Action of a type with its argument empty, ready to be filled in. */
export function blankAction(type: RuleAction['type'], folder: string, keyword: string): RuleAction {
  switch (type) {
    case 'move':
    case 'copy':
      return { type, folder };
    case 'label':
      return { type, keyword };
    case 'forward':
      return { type, address: '' };
    case 'reject':
      return { type, message: '' };
    case 'vacation':
      return { type, subject: '', text: '', days: 1 };
    default:
      return { type };
  }
}

export function blankCondition(): Condition {
  return { field: 'from', operator: 'contains', value: '' };
}

/** The condition changed to another field: the operator becomes the first one that field offers. */
export function withField(condition: Condition, field: ConditionField): Condition {
  const { negate } = condition;
  return {
    field,
    operator: OPERATORS_BY_FIELD[field][0] ?? 'contains',
    value: '',
    ...(negate ? { negate } : {}),
  };
}

/** Sets or, for an empty value, removes the first or last day a rule is in force. */
export function withDay(rule: Rule, key: 'activeFrom' | 'activeTo', value: string): Rule {
  const next = { ...rule };
  if (value) next[key] = value;
  else Reflect.deleteProperty(next, key);
  return next;
}

/** A new rule with one empty condition and one action that moves the message to the first folder. */
export function newRule(folder: string): Rule {
  return { ...emptyRule(), actions: [blankAction('move', folder, '')] };
}

/** Folder names as the Sieve script writes them: the path of the folder with slashes. */
export function folderPaths(mailboxes: readonly Mailbox[]): string[] {
  const byId = new Map(mailboxes.map((mailbox) => [mailbox.id, mailbox]));
  const path = (mailbox: Mailbox): string => {
    const parent = mailbox.parentId ? byId.get(mailbox.parentId) : undefined;
    return parent ? `${path(parent)}/${mailbox.name}` : mailbox.name;
  };
  return mailboxes.map(path).sort((a, b) => a.localeCompare(b));
}

/** Keyword of the first category, the default argument of a new "label" action. */
export function firstLabel(categories: readonly Category[]): string {
  const first = categories[0];
  return first ? categoryKeyword(first.id) : '';
}

/** Every rule of the account, including the ones the automatic reply maintains. */
export async function loadRules(api: Pick<MailApi, 'sieveScript'>): Promise<Rule[]> {
  return decodeRules((await api.sieveScript(RULES_SCRIPT))?.content);
}

/** Rules the person edits: without the ones that belong to the automatic reply, with their place in the list. */
export function editableRules(rules: readonly Rule[]): { rule: Rule; index: number }[] {
  return rules.flatMap((rule, index) => (isManagedVacation(rule) ? [] : [{ rule, index }]));
}

export interface RuleFailure {
  /** Position of the rule in the list that was checked. */
  index: number;
  problem: RuleProblem;
}

/** The first rule that would be useless or dangerous, or null when all can be saved. */
export function firstRuleFailure(rules: readonly Rule[], ownAddresses: readonly string[] = []): RuleFailure | null {
  for (const [index, rule] of rules.entries()) {
    const problem = checkRule(rule, ownAddresses)[0];
    if (problem) return { index, problem };
  }
  return null;
}

export function ruleProblemKey(problem: RuleProblem): ClientMessageKey {
  return `rules.problem.${problem}` as ClientMessageKey;
}

/** Saves the whole list as the account's script; a rule that does not pass the check is reported instead. */
export async function saveRules(
  api: RulesApi,
  rules: readonly Rule[],
  ownAddresses: readonly string[] = [],
): Promise<RuleFailure | null> {
  const failure = firstRuleFailure(rules, ownAddresses);
  if (failure) return failure;
  await api.saveSieveScript(RULES_SCRIPT, encodeRules(rules));
  return null;
}

/** Rules that would act on a sample message, in order, for trying the list before saving it. */
export function rulesActingOn(
  rules: readonly Rule[],
  sample: { from: string; subject: string; body: string },
): Rule[] {
  return rules.filter(
    (rule) =>
      rule.enabled &&
      ruleMatches(rule, {
        from: sample.from,
        to: '',
        cc: '',
        subject: sample.subject,
        body: sample.body,
        size: sample.body.length,
        headers: {},
      }),
  );
}

/** Moves a rule up or down in the list; the list is returned unchanged at the ends. */
export function moveRule(rules: readonly Rule[], index: number, other: number): Rule[] {
  const next = [...rules];
  const a = next[index];
  const b = next[other];
  if (!a || !b) return next;
  next[index] = b;
  next[other] = a;
  return next;
}

/** The automatic reply as the form shows it. */
export interface VacationForm {
  enabled: boolean;
  /** UTC date-time (JMAP `UTCDate`) the reply starts, or null for "now". */
  from: string | null;
  to: string | null;
  subject: string;
  text: string;
  /** Two replies: one for senders of the own domain, one for the rest (kept as rules of the script). */
  split: boolean;
  internal: string;
  external: string;
}

export const EMPTY_VACATION: VacationForm = {
  enabled: false,
  from: null,
  to: null,
  subject: '',
  text: '',
  split: false,
  internal: '',
  external: '',
};

export async function loadVacation(api: Pick<MailApi, 'vacation' | 'sieveScript'>): Promise<VacationForm> {
  const [current, rules] = await Promise.all([api.vacation(), loadRules(api)]);
  const managed = rules.filter(isManagedVacation);
  const texts = managed.map((rule) => rule.actions.find((action) => action.type === 'vacation'));
  const first = texts[0];
  const second = texts[1];
  const split = managed.length === 2;
  return {
    enabled: split ? managed.some((rule) => rule.enabled) : (current?.isEnabled ?? false),
    from: current?.fromDate ?? null,
    to: current?.toDate ?? null,
    subject: current?.subject ?? (first?.type === 'vacation' ? first.subject : ''),
    text: current?.textBody ?? '',
    split,
    internal: first?.type === 'vacation' ? first.text : '',
    external: second?.type === 'vacation' ? second.text : '',
  };
}

/**
 * Saves the automatic reply. One text goes to the JMAP vacation response; two texts are written as two managed rules
 * of the script (the server answers each sender once per period), and the vacation response is then switched off.
 */
export async function saveVacation(
  api: VacationApi,
  form: VacationForm,
  options: { ownDomain: string; names: readonly [string, string] },
): Promise<void> {
  const rules = await loadRules(api);
  const others = rules.filter((rule) => !isManagedVacation(rule));
  const managed =
    form.split && form.enabled
      ? splitVacationRules({
          subject: form.subject,
          internalText: form.internal,
          externalText: form.external,
          ownDomain: options.ownDomain,
          names: options.names,
          ...(form.from ? { activeFrom: form.from.slice(0, 10) } : {}),
          ...(form.to ? { activeTo: form.to.slice(0, 10) } : {}),
        })
      : [];
  await api.saveSieveScript(RULES_SCRIPT, encodeRules([...managed, ...others]));
  const patch: Partial<Omit<VacationResponse, 'id'>> = {
    isEnabled: form.enabled && !form.split,
    fromDate: form.from,
    toDate: form.to,
    subject: form.subject || null,
    textBody: form.split ? null : form.text || null,
    htmlBody: null,
  };
  await api.setVacation(patch);
}

/** Domain of an address, for telling "inside" senders from the others. */
export function domainOf(address: string): string {
  return address.slice(address.lastIndexOf('@') + 1).toLowerCase();
}

/** `YYYY-MM-DDTHH:mm` in the local zone of a UTC date-time, the value of a date-time field. */
export function utcToLocalInput(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

/** UTC date-time (JMAP `UTCDate`) of the value of a local date-time field, or null when empty. */
export function localInputToUtc(value: string): string | null {
  return value ? new Date(value).toISOString().replace(/\.\d{3}Z$/, 'Z') : null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
