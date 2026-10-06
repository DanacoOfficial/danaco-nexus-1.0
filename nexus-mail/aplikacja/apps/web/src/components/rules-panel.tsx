'use client';

import { checkRule, decodeRules, encodeRules, type Rule, type RuleAction } from '@nexus-mail/domain';
import type { MailApi, Mailbox } from '@nexus-mail/jmap-client';
import { useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';

/** Name of the account's Sieve script that holds the rules edited here. */
export const RULES_SCRIPT = 'nexus-rules';

type ActionKind = RuleAction['type'];

function emptyRule(folder: string): Rule {
  return {
    name: '',
    field: 'from',
    match: 'contains',
    value: '',
    actions: [{ type: 'move', folder }],
    stop: false,
  };
}

/** The single action a rule row edits (the editor offers one action per rule). */
export function withAction(rule: Rule, kind: ActionKind, argument: string): Rule {
  const action: RuleAction =
    kind === 'move'
      ? { type: 'move', folder: argument }
      : kind === 'forward'
        ? { type: 'forward', address: argument }
        : { type: kind };
  return { ...rule, actions: [action] };
}

function argumentOf(action: RuleAction | undefined): string {
  if (action?.type === 'move') return action.folder;
  if (action?.type === 'forward') return action.address;
  return '';
}

/**
 * Message rules: each row matches sender, recipient or subject and performs one action. Saving
 * writes the whole list as the account's Sieve script, so rules also run while nobody is signed in.
 */
export function RulesPanel({
  t,
  api,
  folders,
  onClose,
}: {
  t: Record<MessageKey, string>;
  api: Pick<MailApi, 'sieveScript' | 'saveSieveScript'>;
  folders: readonly Mailbox[];
  onClose: () => void;
}) {
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const defaultFolder = folders[0]?.name ?? '';

  useEffect(() => {
    void api.sieveScript(RULES_SCRIPT).then((script) => {
      setRules(decodeRules(script?.content));
    });
  }, [api]);

  if (!rules) return null;
  const change = (index: number, next: Rule) => {
    setRules(rules.map((rule, position) => (position === index ? next : rule)));
    setStatus(null);
  };

  async function save(list: Rule[]) {
    const invalid = list.findIndex((rule) => checkRule(rule).length > 0);
    if (invalid >= 0) {
      setStatus(`${t.ruleInvalid} ${invalid + 1}`);
      return;
    }
    try {
      await api.saveSieveScript(RULES_SCRIPT, encodeRules(list));
      setStatus(t.saved);
    } catch (error) {
      setStatus(`${t.saveFailed} ${error instanceof Error ? error.message : ''}`.trim());
    }
  }

  const input = 'rounded-lg border border-line bg-canvas px-2 py-1';
  return (
    <section
      role="dialog"
      aria-labelledby="nm-rules-title"
      className="nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(720px,calc(100vw-2rem))] flex-col gap-3 overflow-y-auto rounded-2xl border border-line bg-raised p-5 shadow-xl"
    >
      <h2 id="nm-rules-title" className="text-lg font-semibold">
        {t.rules}
      </h2>
      {rules.length === 0 ? <p className="text-muted">{t.noRules}</p> : null}
      <ol className="flex flex-col gap-3">
        {rules.map((rule, index) => {
          const action = rule.actions[0];
          const kind = action?.type ?? 'move';
          return (
            <li key={index} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface p-3">
              <input
                aria-label={t.ruleName}
                className={input}
                placeholder={t.ruleName}
                value={rule.name}
                onChange={(event) => {
                  change(index, { ...rule, name: event.target.value });
                }}
              />
              <select
                aria-label={t.ruleField}
                className={input}
                value={rule.field}
                onChange={(event) => {
                  change(index, { ...rule, field: event.target.value as Rule['field'] });
                }}
              >
                <option value="from">{t.from}</option>
                <option value="to">{t.to}</option>
                <option value="subject">{t.subject}</option>
              </select>
              <select
                aria-label={t.ruleMatch}
                className={input}
                value={rule.match}
                onChange={(event) => {
                  change(index, { ...rule, match: event.target.value as Rule['match'] });
                }}
              >
                <option value="contains">{t.contains}</option>
                <option value="is">{t.equals}</option>
              </select>
              <input
                aria-label={t.ruleValue}
                className={input}
                value={rule.value}
                onChange={(event) => {
                  change(index, { ...rule, value: event.target.value });
                }}
              />
              <select
                aria-label={t.ruleAction}
                className={input}
                value={kind}
                onChange={(event) => {
                  const next = event.target.value as ActionKind;
                  change(index, withAction(rule, next, next === 'move' ? defaultFolder : ''));
                }}
              >
                <option value="move">{t.moveTo}</option>
                <option value="flag">{t.flag}</option>
                <option value="read">{t.markRead}</option>
                <option value="forward">{t.forward}</option>
                <option value="discard">{t.delete}</option>
              </select>
              {kind === 'move' ? (
                <select
                  aria-label={t.folders}
                  className={input}
                  value={argumentOf(action)}
                  onChange={(event) => {
                    change(index, withAction(rule, 'move', event.target.value));
                  }}
                >
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.name}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              ) : null}
              {kind === 'forward' ? (
                <input
                  aria-label={t.to}
                  className={input}
                  value={argumentOf(action)}
                  onChange={(event) => {
                    change(index, withAction(rule, 'forward', event.target.value));
                  }}
                />
              ) : null}
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={rule.stop}
                  onChange={(event) => {
                    change(index, { ...rule, stop: event.target.checked });
                  }}
                />
                <span>{t.stopRules}</span>
              </label>
              <button
                type="button"
                className="text-danger"
                onClick={() => {
                  setRules(rules.filter((_rule, position) => position !== index));
                }}
              >
                {t.delete}
              </button>
            </li>
          );
        })}
      </ol>
      <p role="status" className="text-muted">
        {status}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-lg px-3 py-2 hover:bg-hover"
          onClick={() => {
            setRules([...rules, emptyRule(defaultFolder)]);
          }}
        >
          {t.addRule}
        </button>
        <button
          type="button"
          className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
          onClick={() => void save(rules)}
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
