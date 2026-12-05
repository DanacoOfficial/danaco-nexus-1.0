// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/rules-panel.tsx
// Responsibility:   Implements rules-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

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
  ruleMatches,
} from '@nexus-mail/domain';
import type { Category, Identity, MailApi, Mailbox } from '@nexus-mail/jmap-client';
import { useEffect, useState } from 'react';
import { mailboxPath, mailboxTree } from '../client/mail-state';
import type { MessageKey } from '../i18n/messages';
import { panelFrame } from './panel-frame';

/** Name of the account's Sieve script that holds the rules edited here. */
export const RULES_SCRIPT = 'nexus-rules';

const FIELDS: readonly ConditionField[] = [
  'from',
  'to',
  'cc',
  'subject',
  'body',
  'header',
  'size',
  'senderDomain',
];
const ACTIONS: readonly RuleAction['type'][] = [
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

/** Sets or, for an empty value, removes the first or last day a rule is in force. */
export function withDay(rule: Rule, key: 'activeFrom' | 'activeTo', value: string): Rule {
  const next = { ...rule };
  if (value) next[key] = value;
  else Reflect.deleteProperty(next, key);
  return next;
}

interface ConditionsProps {
  t: Record<MessageKey, string>;
  list: Condition[];
  title: string;
  add: string;
  onChange: (list: Condition[]) => void;
}

function Conditions({ t, list, title, add, onChange }: ConditionsProps) {
  const input = 'rounded-lg border border-line bg-canvas px-2 py-1';
  const set = (index: number, next: Condition) => {
    onChange(list.map((entry, position) => (position === index ? next : entry)));
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-semibold">{title}</legend>
      {list.map((condition, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={condition.negate ?? false}
              onChange={(event) => {
                set(index, { ...condition, negate: event.target.checked });
              }}
            />
            <span>{t.ruleNot}</span>
          </label>
          <select
            aria-label={t.ruleField}
            className={input}
            value={condition.field}
            onChange={(event) => {
              const field = event.target.value as ConditionField;
              set(index, { field, operator: OPERATORS_BY_FIELD[field][0] ?? 'contains', value: '' });
            }}
          >
            {FIELDS.map((field) => (
              <option key={field} value={field}>
                {t[`ruleField_${field}` as MessageKey]}
              </option>
            ))}
          </select>
          {condition.field === 'header' ? (
            <input
              aria-label={t.ruleHeaderName}
              className={input}
              value={condition.header ?? ''}
              onChange={(event) => {
                set(index, { ...condition, header: event.target.value });
              }}
            />
          ) : null}
          <select
            aria-label={t.ruleMatch}
            className={input}
            value={condition.operator}
            onChange={(event) => {
              set(index, { ...condition, operator: event.target.value as Condition['operator'] });
            }}
          >
            {OPERATORS_BY_FIELD[condition.field].map((operator) => (
              <option key={operator} value={operator}>
                {t[`ruleOp_${operator}` as MessageKey]}
              </option>
            ))}
          </select>
          {condition.operator === 'exists' ? null : (
            <input
              aria-label={t.ruleValue}
              className={input}
              value={condition.value}
              onChange={(event) => {
                set(index, { ...condition, value: event.target.value });
              }}
            />
          )}
          <button
            type="button"
            aria-label={t.removeCondition}
            className="rounded-lg px-2 py-1 hover:bg-hover"
            onClick={() => {
              onChange(list.filter((_, position) => position !== index));
            }}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      ))}
      <button
        type="button"
        className="self-start rounded-lg px-2 py-1 text-accent hover:bg-hover"
        onClick={() => {
          onChange([...list, { field: 'from', operator: 'contains', value: '' }]);
        }}
      >
        {add}
      </button>
    </fieldset>
  );
}

interface ActionsProps {
  t: Record<MessageKey, string>;
  list: RuleAction[];
  folders: string[];
  categories: readonly Category[];
  onChange: (list: RuleAction[]) => void;
}

function Actions({ t, list, folders, categories, onChange }: ActionsProps) {
  const input = 'rounded-lg border border-line bg-canvas px-2 py-1';
  const set = (index: number, next: RuleAction) => {
    onChange(list.map((entry, position) => (position === index ? next : entry)));
  };
  const firstFolder = folders[0] ?? '';
  const firstLabel = categories[0] ? categoryKeyword(categories[0].id) : '';
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-semibold">{t.ruleActions}</legend>
      {list.map((action, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t.ruleAction}
            className={input}
            value={action.type}
            onChange={(event) => {
              set(index, blankAction(event.target.value as RuleAction['type'], firstFolder, firstLabel));
            }}
          >
            {ACTIONS.map((type) => (
              <option key={type} value={type}>
                {t[`ruleAction_${type}` as MessageKey]}
              </option>
            ))}
          </select>
          {action.type === 'move' || action.type === 'copy' ? (
            <select
              aria-label={t.moveTo}
              className={input}
              value={action.folder}
              onChange={(event) => {
                set(index, { ...action, folder: event.target.value });
              }}
            >
              {folders.map((folder) => (
                <option key={folder} value={folder}>
                  {folder}
                </option>
              ))}
            </select>
          ) : null}
          {action.type === 'label' ? (
            <select
              aria-label={t.categories}
              className={input}
              value={action.keyword}
              onChange={(event) => {
                set(index, { ...action, keyword: event.target.value });
              }}
            >
              {categories.map((category) => (
                <option key={category.id} value={categoryKeyword(category.id)}>
                  {category.name}
                </option>
              ))}
            </select>
          ) : null}
          {action.type === 'forward' ? (
            <input
              aria-label={t.ruleForwardTo}
              className={input}
              value={action.address}
              onChange={(event) => {
                set(index, { ...action, address: event.target.value });
              }}
            />
          ) : null}
          {action.type === 'reject' ? (
            <input
              aria-label={t.ruleRejectMessage}
              className={input}
              value={action.message}
              onChange={(event) => {
                set(index, { ...action, message: event.target.value });
              }}
            />
          ) : null}
          {action.type === 'vacation' ? (
            <>
              <input
                aria-label={t.subject}
                className={input}
                value={action.subject}
                onChange={(event) => {
                  set(index, { ...action, subject: event.target.value });
                }}
              />
              <input
                aria-label={t.vacationText}
                className={input}
                value={action.text}
                onChange={(event) => {
                  set(index, { ...action, text: event.target.value });
                }}
              />
            </>
          ) : null}
          <button
            type="button"
            aria-label={t.removeAction}
            className="rounded-lg px-2 py-1 hover:bg-hover"
            onClick={() => {
              onChange(list.filter((_, position) => position !== index));
            }}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      ))}
      <button
        type="button"
        className="self-start rounded-lg px-2 py-1 text-accent hover:bg-hover"
        onClick={() => {
          onChange([...list, blankAction('move', firstFolder, firstLabel)]);
        }}
      >
        {t.addAction}
      </button>
    </fieldset>
  );
}

export interface RulesPanelProps {
  t: Record<MessageKey, string>;
  api: Pick<MailApi, 'sieveScript' | 'saveSieveScript'>;
  folders: readonly Mailbox[];
  categories?: readonly Category[];
  /** The sender identities of the account: a rule may not forward mail to any of them. */
  identities?: () => Promise<Identity[]>;
  onClose: () => void;
  embedded?: boolean;
}

/**
 * Message rules: each rule has conditions (all or any of them), exceptions and actions, and they run
 * in the order listed. Saving writes the whole list as the account's Sieve script, so the rules
 * also run while nobody is signed in. A sample message shows which rules would act on it.
 */
export function RulesPanel({
  t,
  api,
  folders,
  categories = [],
  identities,
  onClose,
  embedded,
}: RulesPanelProps) {
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [sample, setSample] = useState({ from: '', subject: '', body: '' });
  const paths = mailboxTree(folders, true).map(({ mailbox }) =>
    mailboxPath(folders, mailbox).replace(/ \/ /g, '/'),
  );

  useEffect(() => {
    void api.sieveScript(RULES_SCRIPT).then((script) => {
      setRules(decodeRules(script?.content));
    });
  }, [api]);

  if (!rules) return null;
  const visible = rules
    .map((rule, index) => ({ rule, index }))
    .filter(({ rule }) => !isManagedVacation(rule));
  const change = (index: number, next: Rule) => {
    setRules(rules.map((rule, position) => (position === index ? next : rule)));
    setStatus(null);
  };
  const swap = (index: number, other: number) => {
    const next = [...rules];
    const a = next[index];
    const b = next[other];
    if (!a || !b) return;
    next[index] = b;
    next[other] = a;
    setRules(next);
    setStatus(null);
  };

  async function save(list: Rule[]) {
    const own = ((await identities?.().catch(() => [])) ?? []).map((identity) => identity.email);
    const invalid = list.findIndex((rule) => checkRule(rule, own).length > 0);
    if (invalid >= 0) {
      const problem = checkRule(list[invalid] ?? emptyRule(), own)[0];
      setStatus(
        `${t.ruleInvalid} ${invalid + 1}: ${problem ? t[`ruleProblem_${problem}` as MessageKey] : ''}`,
      );
      return;
    }
    try {
      await api.saveSieveScript(RULES_SCRIPT, encodeRules(list));
      setStatus(t.saved);
    } catch {
      setStatus(t.saveFailed);
    }
  }

  const matching = visible.filter(({ rule }) =>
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
  const input = 'rounded-lg border border-line bg-canvas px-2 py-1';
  return (
    <section
      aria-labelledby="nm-rules-title"
      {...panelFrame(
        embedded,
        'nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(720px,calc(100vw-2rem))] flex-col gap-3 overflow-y-auto rounded-2xl border border-line bg-raised p-5 shadow-xl',
      )}
    >
      <h2 id="nm-rules-title" className="text-lg font-semibold">
        {t.rules}
      </h2>
      {visible.length === 0 ? <p className="text-muted">{t.noRules}</p> : null}
      <ol className="flex flex-col gap-3">
        {visible.map(({ rule, index }, position) => (
          <li key={index} className="flex flex-col gap-3 rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={(event) => {
                    change(index, { ...rule, enabled: event.target.checked });
                  }}
                />
                <span>{t.ruleEnabled}</span>
              </label>
              <input
                aria-label={t.ruleName}
                placeholder={t.ruleName}
                className={`${input} flex-1`}
                value={rule.name}
                onChange={(event) => {
                  change(index, { ...rule, name: event.target.value });
                }}
              />
              <button
                type="button"
                aria-label={`${t.moveUp}: ${rule.name}`}
                disabled={position === 0}
                className="rounded-lg px-2 py-1 hover:bg-hover disabled:opacity-40"
                onClick={() => {
                  const before = visible[position - 1];
                  if (before) swap(index, before.index);
                }}
              >
                <span aria-hidden="true">↑</span>
              </button>
              <button
                type="button"
                aria-label={`${t.moveDown}: ${rule.name}`}
                disabled={position === visible.length - 1}
                className="rounded-lg px-2 py-1 hover:bg-hover disabled:opacity-40"
                onClick={() => {
                  const after = visible[position + 1];
                  if (after) swap(index, after.index);
                }}
              >
                <span aria-hidden="true">↓</span>
              </button>
              <button
                type="button"
                aria-label={`${t.delete}: ${rule.name}`}
                className="rounded-lg px-2 py-1 text-danger hover:bg-hover"
                onClick={() => {
                  setRules(rules.filter((_, at) => at !== index));
                  setStatus(null);
                }}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
            <label className="flex items-center gap-2">
              <span>{t.ruleWhen}</span>
              <select
                className={input}
                value={rule.match}
                onChange={(event) => {
                  change(index, { ...rule, match: event.target.value as Rule['match'] });
                }}
              >
                <option value="all">{t.ruleAll}</option>
                <option value="any">{t.ruleAny}</option>
              </select>
            </label>
            <Conditions
              t={t}
              list={rule.conditions}
              title={t.ruleConditions}
              add={t.addCondition}
              onChange={(conditions) => {
                change(index, { ...rule, conditions });
              }}
            />
            <Conditions
              t={t}
              list={rule.exceptions}
              title={t.ruleExceptions}
              add={t.addException}
              onChange={(exceptions) => {
                change(index, { ...rule, exceptions });
              }}
            />
            <Actions
              t={t}
              list={rule.actions}
              folders={paths}
              categories={categories}
              onChange={(actions) => {
                change(index, { ...rule, actions });
              }}
            />
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={rule.stop}
                  onChange={(event) => {
                    change(index, { ...rule, stop: event.target.checked });
                  }}
                />
                <span>{t.stopRules}</span>
              </label>
              <label className="flex items-center gap-2">
                <span>{t.ruleActiveFrom}</span>
                <input
                  type="date"
                  className={input}
                  value={rule.activeFrom ?? ''}
                  onChange={(event) => {
                    change(index, withDay(rule, 'activeFrom', event.target.value));
                  }}
                />
              </label>
              <label className="flex items-center gap-2">
                <span>{t.ruleActiveTo}</span>
                <input
                  type="date"
                  className={input}
                  value={rule.activeTo ?? ''}
                  onChange={(event) => {
                    change(index, withDay(rule, 'activeTo', event.target.value));
                  }}
                />
              </label>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="self-start rounded-lg px-3 py-2 font-semibold text-accent hover:bg-hover"
        onClick={() => {
          setRules([...rules, { ...emptyRule(), actions: [blankAction('move', paths[0] ?? '', '')] }]);
          setStatus(null);
        }}
      >
        {t.addRule}
      </button>
      <fieldset className="flex flex-col gap-2 rounded-xl bg-subtle p-3">
        <legend className="font-semibold">{t.ruleTest}</legend>
        <div className="flex flex-wrap gap-2">
          <input
            aria-label={t.from}
            placeholder={t.from}
            className={input}
            value={sample.from}
            onChange={(event) => {
              setSample({ ...sample, from: event.target.value });
            }}
          />
          <input
            aria-label={t.subject}
            placeholder={t.subject}
            className={input}
            value={sample.subject}
            onChange={(event) => {
              setSample({ ...sample, subject: event.target.value });
            }}
          />
          <input
            aria-label={t.ruleTestBody}
            placeholder={t.ruleTestBody}
            className={input}
            value={sample.body}
            onChange={(event) => {
              setSample({ ...sample, body: event.target.value });
            }}
          />
        </div>
        <p role="status">
          {matching.length === 0
            ? t.ruleTestNone
            : `${t.ruleTestMatches}: ${matching.map(({ rule }) => rule.name || t.ruleName).join(', ')}`}
        </p>
      </fieldset>
      <p role="status" className="text-muted">
        {status}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
          onClick={() => {
            void save(rules);
          }}
        >
          {t.save}
        </button>
        <button type="button" className="rounded-lg px-3 py-2 hover:bg-hover" onClick={onClose}>
          {t.close}
        </button>
      </div>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
