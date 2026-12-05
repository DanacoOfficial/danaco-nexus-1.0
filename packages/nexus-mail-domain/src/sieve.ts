// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/sieve.ts
// Responsibility:   Implements sieve.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Message rules edited in the webmail and stored on the server as one Sieve script (RFC 5228), so
 * they apply to every client and to mail that arrives while nobody is signed in.
 */
export type ConditionField = 'from' | 'to' | 'cc' | 'subject' | 'body' | 'header' | 'size' | 'senderDomain';
export type ConditionOperator =
  'contains' | 'is' | 'startsWith' | 'endsWith' | 'matches' | 'over' | 'under' | 'exists';

/** Operators that make sense for each field, in the order the editor offers them. */
export const OPERATORS_BY_FIELD: Record<ConditionField, readonly ConditionOperator[]> = {
  from: ['contains', 'is', 'startsWith', 'endsWith', 'matches'],
  to: ['contains', 'is', 'startsWith', 'endsWith', 'matches'],
  cc: ['contains', 'is', 'startsWith', 'endsWith', 'matches'],
  subject: ['contains', 'is', 'startsWith', 'endsWith', 'matches'],
  body: ['contains', 'matches'],
  header: ['contains', 'is', 'startsWith', 'endsWith', 'matches', 'exists'],
  size: ['over', 'under'],
  senderDomain: ['is'],
};

export interface Condition {
  field: ConditionField;
  operator: ConditionOperator;
  /** Text to look for; a size such as `5M` for `size`; a domain for `senderDomain`; unused for `exists`. */
  value: string;
  /** Header name, for `header` conditions. */
  header?: string;
  /** The condition holds when the test does not. */
  negate?: boolean;
}

export type RuleAction =
  | { type: 'move'; folder: string }
  | { type: 'copy'; folder: string }
  | { type: 'flag' }
  | { type: 'read' }
  | { type: 'label'; keyword: string }
  | { type: 'forward'; address: string }
  | { type: 'discard' }
  | { type: 'reject'; message: string }
  | { type: 'vacation'; subject: string; text: string; days: number };

export interface Rule {
  name: string;
  enabled: boolean;
  /** `all` conditions must hold, or `any` of them. */
  match: 'all' | 'any';
  conditions: Condition[];
  /** The rule does not apply when any of these holds. */
  exceptions: Condition[];
  actions: RuleAction[];
  /** Stop evaluating the following rules once this one matched. */
  stop: boolean;
  /** First and last day (YYYY-MM-DD, server date) the rule is in force. */
  activeFrom?: string;
  activeTo?: string;
  /** Set on rules the vacation editor maintains. */
  managed?: 'vacation';
}

export function emptyRule(name = ''): Rule {
  return {
    name,
    enabled: true,
    match: 'all',
    conditions: [{ field: 'from', operator: 'contains', value: '' }],
    exceptions: [],
    actions: [],
    stop: false,
  };
}

/** Sieve quoted string: backslash and double quote are the only characters that need escaping. */
export function quote(value: string): string {
  return `"${value.replace(/[\\"]/g, (character) => `\\${character}`)}"`;
}

const ADDRESS = /^[^\s@<>(),;:"]+@[^\s@<>(),;:".]+(?:\.[^\s@<>(),;:".]+)+$/;
const SIZE = /^(\d+)([KMG]?)$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const HEADER_NAME = /^[!-9;-~]+$/;

/** Escapes the wildcards of `:matches` so user text is taken literally. */
function literal(value: string): string {
  return value.replace(/[\\*?]/g, (character) => `\\${character}`);
}

/** Match type and arguments of a string test: `:contains "key" "text"`; `key` is a header or address part. */
function comparison(operator: ConditionOperator, value: string, key?: string): string {
  const target = key === undefined ? '' : `${quote(key)} `;
  switch (operator) {
    case 'is':
      return `:is ${target}${quote(value)}`;
    case 'startsWith':
      return `:matches ${target}${quote(`${literal(value)}*`)}`;
    case 'endsWith':
      return `:matches ${target}${quote(`*${literal(value)}`)}`;
    case 'matches':
      return `:matches ${target}${quote(value)}`;
    default:
      return `:contains ${target}${quote(value)}`;
  }
}

/** `5M` as a Sieve number; the unit is optional. */
function sizeNumber(value: string): string {
  const match = SIZE.exec(value.trim());
  return match ? `${match[1] ?? '0'}${(match[2] ?? '').toUpperCase()}` : '0';
}

function test(condition: Condition): string {
  const value = condition.value.trim();
  let text: string;
  switch (condition.field) {
    case 'size':
      text = `size ${condition.operator === 'under' ? ':under' : ':over'} ${sizeNumber(value)}`;
      break;
    case 'senderDomain':
      text = `address :domain :is "from" ${quote(value)}`;
      break;
    case 'body':
      text = `body :text ${comparison(condition.operator, value)}`;
      break;
    case 'subject':
      text = `header ${comparison(condition.operator, value, 'subject')}`;
      break;
    case 'header': {
      const name = (condition.header ?? '').trim();
      text =
        condition.operator === 'exists'
          ? `exists ${quote(name)}`
          : `header ${comparison(condition.operator, value, name)}`;
      break;
    }
    default:
      text = `address ${comparison(condition.operator, value, condition.field)}`;
  }
  return condition.negate ? `not ${text}` : text;
}

function action(entry: RuleAction): string {
  switch (entry.type) {
    case 'move':
      return `fileinto ${quote(entry.folder)};`;
    case 'copy':
      return `fileinto :copy ${quote(entry.folder)};`;
    case 'flag':
      return 'addflag "\\\\Flagged";';
    case 'read':
      return 'addflag "\\\\Seen";';
    case 'label':
      return `addflag ${quote(entry.keyword)};`;
    case 'forward':
      return `redirect :copy ${quote(entry.address)};`;
    case 'discard':
      return 'discard;';
    case 'reject':
      return `reject ${quote(entry.message)};`;
    case 'vacation':
      return `vacation :days ${String(Math.max(1, Math.round(entry.days)))} :subject ${quote(entry.subject)} ${quote(entry.text)};`;
  }
}

const FLAG_ACTIONS = new Set<RuleAction['type']>(['flag', 'read', 'label']);

export type RuleProblem =
  | 'no-conditions'
  | 'empty-value'
  | 'invalid-size'
  | 'invalid-header'
  | 'no-actions'
  | 'invalid-forward'
  | 'forward-to-self'
  | 'empty-folder'
  | 'empty-keyword'
  | 'empty-message'
  | 'reject-combined'
  | 'invalid-date'
  | 'invalid-name';

function conditionProblems(condition: Condition): RuleProblem[] {
  const problems: RuleProblem[] = [];
  if (condition.field === 'header' && !HEADER_NAME.test((condition.header ?? '').trim()))
    problems.push('invalid-header');
  if (condition.field === 'size') {
    if (!SIZE.test(condition.value.trim())) problems.push('invalid-size');
  } else if (condition.operator !== 'exists' && !condition.value.trim()) problems.push('empty-value');
  return problems;
}

/** Problems that would make a rule useless or dangerous; an empty list means the rule is valid. */
export function checkRule(rule: Rule, ownAddresses: readonly string[] = []): RuleProblem[] {
  const own = new Set(ownAddresses.map((address) => address.trim().toLowerCase()));
  const problems = new Set<RuleProblem>();
  if (!rule.name.trim()) problems.add('invalid-name');
  if (rule.conditions.length === 0) problems.add('no-conditions');
  for (const condition of [...rule.conditions, ...rule.exceptions])
    for (const problem of conditionProblems(condition)) problems.add(problem);
  if (rule.actions.length === 0) problems.add('no-actions');
  for (const entry of rule.actions) {
    if (entry.type === 'forward' && !ADDRESS.test(entry.address.trim())) problems.add('invalid-forward');
    // A message forwarded to the mailbox it came to would come back for ever; the server limits loops too.
    if (entry.type === 'forward' && own.has(entry.address.trim().toLowerCase())) problems.add('forward-to-self');
    if ((entry.type === 'move' || entry.type === 'copy') && !entry.folder.trim())
      problems.add('empty-folder');
    if (entry.type === 'label' && !entry.keyword.trim()) problems.add('empty-keyword');
    if (
      (entry.type === 'reject' && !entry.message.trim()) ||
      (entry.type === 'vacation' && !entry.text.trim())
    )
      problems.add('empty-message');
  }
  if (rule.actions.some((entry) => entry.type === 'reject') && rule.actions.length > 1)
    problems.add('reject-combined');
  for (const day of [rule.activeFrom, rule.activeTo])
    if (day !== undefined && day !== '' && !DAY.test(day)) problems.add('invalid-date');
  return [...problems];
}

function ruleTest(rule: Rule): string {
  const own = rule.conditions.map(test);
  const parts: string[] = [];
  if (own.length > 0)
    parts.push(
      own.length === 1 ? (own[0] ?? '') : `${rule.match === 'any' ? 'anyof' : 'allof'}(${own.join(', ')})`,
    );
  if (rule.exceptions.length > 0) parts.push(`not anyof(${rule.exceptions.map(test).join(', ')})`);
  if (rule.activeFrom) parts.push(`currentdate :value "ge" "date" ${quote(rule.activeFrom)}`);
  if (rule.activeTo) parts.push(`currentdate :value "le" "date" ${quote(rule.activeTo)}`);
  if (parts.length === 0) return 'true';
  return parts.length === 1 ? (parts[0] ?? 'true') : `allof(${parts.join(', ')})`;
}

function extensions(rules: readonly Rule[]): string[] {
  const needed = new Set<string>();
  for (const rule of rules) {
    if (rule.conditions.some((condition) => condition.field === 'body')) needed.add('body');
    if (rule.activeFrom || rule.activeTo) {
      needed.add('date');
      needed.add('relational');
    }
    for (const entry of rule.actions) {
      if (entry.type === 'move' || entry.type === 'copy') needed.add('fileinto');
      if (entry.type === 'copy' || entry.type === 'forward') needed.add('copy');
      if (FLAG_ACTIONS.has(entry.type)) needed.add('imap4flags');
      if (entry.type === 'reject') needed.add('reject');
      if (entry.type === 'vacation') needed.add('vacation');
    }
  }
  return [...needed].sort();
}

/**
 * Renders the enabled rules in order. Flag actions come first, because Sieve applies the flags set
 * so far to the message when it is filed. Forwarding keeps a copy (`redirect :copy`, RFC 3894) and
 * the server adds loop protection, so a forward to an address that forwards back does not bounce forever.
 */
export function rulesToSieve(rules: readonly Rule[]): string {
  const active = rules.filter((rule) => rule.enabled);
  const required = extensions(active);
  const lines = required.length > 0 ? [`require [${required.map(quote).join(', ')}];`] : [];
  for (const rule of active) {
    const ordered = [
      ...rule.actions.filter((entry) => FLAG_ACTIONS.has(entry.type)),
      ...rule.actions.filter((entry) => !FLAG_ACTIONS.has(entry.type)),
    ];
    lines.push('', `# ${rule.name.replace(/[\r\n]+/g, ' ')}`, `if ${ruleTest(rule)} {`);
    for (const entry of ordered) lines.push(`  ${action(entry)}`);
    if (rule.stop) lines.push('  stop;');
    lines.push('}');
  }
  return `${lines.join('\n')}\n`;
}

const MARKER = '# nexus-rules ';

/**
 * The script carries its rules as a JSON comment on the first line, so the editor reads back exactly
 * what the person saved rather than parsing Sieve.
 */
export function encodeRules(rules: readonly Rule[]): string {
  return `${MARKER}${JSON.stringify(rules)}\n${rulesToSieve(rules)}`;
}

interface LegacyRule {
  name: string;
  field: 'from' | 'to' | 'subject';
  match: 'contains' | 'is';
  value: string;
  actions: RuleAction[];
  stop: boolean;
}

function upgrade(entry: Rule | LegacyRule): Rule {
  if ('conditions' in entry) return { ...entry, enabled: entry.enabled, exceptions: entry.exceptions };
  return {
    name: entry.name,
    enabled: true,
    match: 'all',
    conditions: [{ field: entry.field, operator: entry.match, value: entry.value }],
    exceptions: [],
    actions: entry.actions,
    stop: entry.stop,
  };
}

/** Reads the rules back; scripts saved by the first version (one condition per rule) are upgraded. */
export function decodeRules(script: string | null | undefined): Rule[] {
  const first = script?.split('\n', 1)[0] ?? '';
  if (!first.startsWith(MARKER)) return [];
  try {
    const parsed: unknown = JSON.parse(first.slice(MARKER.length));
    return Array.isArray(parsed) ? (parsed as (Rule | LegacyRule)[]).map(upgrade) : [];
  } catch {
    return [];
  }
}

/** A message as far as rules look at it, for trying a rule before saving it. */
export interface RuleSample {
  from: string;
  to: string;
  cc: string;
  subject: string;
  body: string;
  /** Size in bytes. */
  size: number;
  headers: Record<string, string>;
}

function wildcard(pattern: string): RegExp {
  let source = '';
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index] ?? '';
    if (character === '\\') {
      index += 1;
      source += (pattern[index] ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    } else if (character === '*') source += '[\\s\\S]*';
    else if (character === '?') source += '[\\s\\S]';
    else source += character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${source}$`, 'i');
}

function sizeBytes(value: string): number {
  const match = SIZE.exec(value.trim());
  if (!match) return Number.NaN;
  const unit = { '': 1, K: 1024, M: 1024 ** 2, G: 1024 ** 3 }[
    (match[2] ?? '').toUpperCase() as '' | 'K' | 'M' | 'G'
  ];
  return Number(match[1]) * unit;
}

function holds(condition: Condition, sample: RuleSample): boolean {
  const value = condition.value.trim();
  const lower = value.toLowerCase();
  const outcome = (result: boolean) => (condition.negate === true ? !result : result);
  let subject: string;
  switch (condition.field) {
    case 'size': {
      const limit = sizeBytes(value);
      return outcome(condition.operator === 'under' ? sample.size < limit : sample.size > limit);
    }
    case 'senderDomain':
      return outcome(sample.from.slice(sample.from.lastIndexOf('@') + 1).toLowerCase() === lower);
    case 'header': {
      const header = (condition.header ?? '').toLowerCase();
      const found = Object.entries(sample.headers).find(([name]) => name.toLowerCase() === header)?.[1];
      if (condition.operator === 'exists') return outcome(found !== undefined);
      subject = found ?? '';
      break;
    }
    default:
      subject = sample[condition.field];
  }
  const text = subject.toLowerCase();
  switch (condition.operator) {
    case 'is':
      return outcome(text === lower);
    case 'startsWith':
      return outcome(text.startsWith(lower));
    case 'endsWith':
      return outcome(text.endsWith(lower));
    case 'matches':
      return outcome(wildcard(value).test(subject));
    default:
      return outcome(text.includes(lower));
  }
}

/** Whether the rule would act on the message (ignoring its date window). */
export function ruleMatches(rule: Rule, sample: RuleSample): boolean {
  if (!rule.enabled || rule.conditions.length === 0) return false;
  const results = rule.conditions.map((condition) => holds(condition, sample));
  const main = rule.match === 'any' ? results.some(Boolean) : results.every(Boolean);
  return main && !rule.exceptions.some((condition) => holds(condition, sample));
}

export const VACATION_RULE_DAYS = 1;

export interface SplitVacation {
  subject: string;
  /** Reply to senders of the user's own domain. */
  internalText: string;
  /** Reply to everyone else. */
  externalText: string;
  ownDomain: string;
  /** Names of the two rules as the user sees them: internal, external. */
  names: readonly [string, string];
  activeFrom?: string;
  activeTo?: string;
}

/** Two managed rules that answer own-domain senders and all others with different texts. */
export function splitVacationRules(options: SplitVacation): Rule[] {
  const window = {
    ...(options.activeFrom ? { activeFrom: options.activeFrom } : {}),
    ...(options.activeTo ? { activeTo: options.activeTo } : {}),
  };
  const reply = (text: string): RuleAction => ({
    type: 'vacation',
    subject: options.subject,
    text,
    days: VACATION_RULE_DAYS,
  });
  const base = (name: string, negate: boolean, text: string): Rule => ({
    ...emptyRule(name),
    conditions: [{ field: 'senderDomain', operator: 'is', value: options.ownDomain, negate }],
    actions: [reply(text)],
    managed: 'vacation',
    ...window,
  });
  return [
    base(options.names[0], false, options.internalText),
    base(options.names[1], true, options.externalText),
  ];
}

export function isManagedVacation(rule: Rule): boolean {
  return rule.managed === 'vacation';
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
