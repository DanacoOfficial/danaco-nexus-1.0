// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/rules-editor/rules-editor.tsx
// Responsibility:   Implements rules-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useMemo, useState } from 'react';
import { Button, ConfirmAction, Input, Select } from '@nexus-mail/design-system/web';
import {
  blankAction,
  blankCondition,
  CONDITION_FIELDS,
  type ClientMessageKey,
  describeError,
  editableRules,
  firstLabel,
  folderPaths,
  loadRules,
  moveRule,
  newRule,
  OPERATORS_BY_FIELD,
  RULE_ACTIONS,
  rulesActingOn,
  ruleProblemKey,
  saveRules,
  withDay,
  withField,
} from '@nexus-mail/client-core';
import {
  categoryKeyword,
  type Condition,
  type ConditionField,
  type Rule,
  type RuleAction,
} from '@nexus-mail/domain';
import { useApp } from '../../app-context.js';
import './rules-editor.css';

type Translate = (key: ClientMessageKey, params?: Record<string, string | number>) => string;

function ConditionRows(props: {
  t: Translate;
  list: Condition[];
  title: string;
  add: string;
  onChange: (list: Condition[]) => void;
}) {
  const { t, list, onChange } = props;
  const set = (index: number, next: Condition) => {
    onChange(list.map((entry, position) => (position === index ? next : entry)));
  };
  return (
    <fieldset className="rules-editor-group">
      <legend>{props.title}</legend>
      {list.map((condition, index) => (
        <div key={index} className="rules-editor-row">
          <label className="rules-editor-check">
            <input
              type="checkbox"
              checked={condition.negate ?? false}
              onChange={(event) => {
                set(index, { ...condition, negate: event.target.checked });
              }}
            />
            {t('rules.not')}
          </label>
          <Select
            label={t('rules.field')}
            value={condition.field}
            options={CONDITION_FIELDS.map((field) => ({
              value: field,
              label: t(`rules.field.${field}` as ClientMessageKey),
            }))}
            onChange={(event) => {
              set(index, withField(condition, event.target.value as ConditionField));
            }}
          />
          {condition.field === 'header' ? (
            <Input
              label={t('rules.headerName')}
              value={condition.header ?? ''}
              onChange={(event) => {
                set(index, { ...condition, header: event.target.value });
              }}
            />
          ) : null}
          <Select
            label={t('rules.match')}
            value={condition.operator}
            options={OPERATORS_BY_FIELD[condition.field].map((operator) => ({
              value: operator,
              label: t(`rules.op.${operator}` as ClientMessageKey),
            }))}
            onChange={(event) => {
              set(index, { ...condition, operator: event.target.value as Condition['operator'] });
            }}
          />
          {condition.operator === 'exists' ? null : (
            <Input
              label={t('rules.value')}
              value={condition.value}
              onChange={(event) => {
                set(index, { ...condition, value: event.target.value });
              }}
            />
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              onChange(list.filter((_, position) => position !== index));
            }}
          >
            {t('rules.removeCondition')}
          </Button>
        </div>
      ))}
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          onChange([...list, blankCondition()]);
        }}
      >
        {props.add}
      </Button>
    </fieldset>
  );
}

function ActionRows(props: {
  t: Translate;
  list: RuleAction[];
  folders: string[];
  onChange: (list: RuleAction[]) => void;
}) {
  const { t, list, folders, onChange } = props;
  const { categories } = useApp();
  const set = (index: number, next: RuleAction) => {
    onChange(list.map((entry, position) => (position === index ? next : entry)));
  };
  const firstFolder = folders[0] ?? '';
  const label = firstLabel(categories);
  return (
    <fieldset className="rules-editor-group">
      <legend>{t('rules.actions')}</legend>
      {list.map((action, index) => (
        <div key={index} className="rules-editor-row">
          <Select
            label={t('rules.action')}
            value={action.type}
            options={RULE_ACTIONS.map((type) => ({
              value: type,
              label: t(`rules.act.${type}` as ClientMessageKey),
            }))}
            onChange={(event) => {
              set(index, blankAction(event.target.value as RuleAction['type'], firstFolder, label));
            }}
          />
          {action.type === 'move' || action.type === 'copy' ? (
            <Select
              label={t('rules.folder')}
              value={action.folder}
              options={folders.map((folder) => ({ value: folder, label: folder }))}
              onChange={(event) => {
                set(index, { ...action, folder: event.target.value });
              }}
            />
          ) : null}
          {action.type === 'label' ? (
            <Select
              label={t('rules.category')}
              value={action.keyword}
              options={categories.map((category) => ({
                value: categoryKeyword(category.id),
                label: category.name,
              }))}
              onChange={(event) => {
                set(index, { ...action, keyword: event.target.value });
              }}
            />
          ) : null}
          {action.type === 'forward' ? (
            <Input
              label={t('rules.forwardTo')}
              value={action.address}
              onChange={(event) => {
                set(index, { ...action, address: event.target.value });
              }}
            />
          ) : null}
          {action.type === 'reject' ? (
            <Input
              label={t('rules.rejectMessage')}
              value={action.message}
              onChange={(event) => {
                set(index, { ...action, message: event.target.value });
              }}
            />
          ) : null}
          {action.type === 'vacation' ? (
            <>
              <Input
                label={t('vacation.subject')}
                value={action.subject}
                onChange={(event) => {
                  set(index, { ...action, subject: event.target.value });
                }}
              />
              <Input
                label={t('vacation.text')}
                value={action.text}
                onChange={(event) => {
                  set(index, { ...action, text: event.target.value });
                }}
              />
            </>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              onChange(list.filter((_, position) => position !== index));
            }}
          >
            {t('rules.removeAction')}
          </Button>
        </div>
      ))}
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          onChange([...list, blankAction('move', firstFolder, label)]);
        }}
      >
        {t('rules.addAction')}
      </Button>
    </fieldset>
  );
}

/**
 * Message rules of the account: the same Sieve script the webmail edits, run by the server on arriving mail.
 * Saving writes the whole list; a sample message shows which rules would act on it.
 */
export function RulesEditor() {
  const { ownAccount, mailboxes, translator, ownAddress, identities } = useApp();
  const ownAddresses = [ownAddress, ...identities.map((identity) => identity.email)];
  const t = translator.t as Translate;
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [sample, setSample] = useState({ from: '', subject: '', body: '' });
  const folders = useMemo(() => folderPaths(mailboxes), [mailboxes]);

  useEffect(() => {
    void loadRules(ownAccount.mail).then(setRules, (error: unknown) => {
      const human = describeError(error);
      setStatus(t(human.key, human.params));
    });
  }, [ownAccount, t]);

  if (!rules) return <p role="status">{status ?? t('states.loading')}</p>;

  const visible = editableRules(rules);
  const change = (index: number, next: Rule) => {
    setRules(rules.map((rule, position) => (position === index ? next : rule)));
    setStatus(null);
  };
  const swap = (index: number, other: number) => {
    setRules(moveRule(rules, index, other));
    setStatus(null);
  };

  const save = async () => {
    try {
      const failure = await saveRules(ownAccount.mail, rules, ownAddresses);
      setStatus(
        failure
          ? t('rules.invalid', { number: failure.index + 1, problem: t(ruleProblemKey(failure.problem)) })
          : t('rules.saved'),
      );
    } catch {
      setStatus(t('rules.saveFailed'));
    }
  };

  const matching = rulesActingOn(
    visible.map(({ rule }) => rule),
    sample,
  );

  return (
    <div className="rules-editor">
      <p className="rules-editor-hint">{t('rules.intro')}</p>
      {visible.length === 0 ? <p>{t('rules.empty')}</p> : null}
      <ol className="rules-editor-list">
        {visible.map(({ rule, index }, position) => (
          <li key={index} className="rules-editor-rule">
            <div className="rules-editor-row">
              <label className="rules-editor-check">
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={(event) => {
                    change(index, { ...rule, enabled: event.target.checked });
                  }}
                />
                {t('rules.enabled')}
              </label>
              <Input
                label={t('rules.name')}
                value={rule.name}
                onChange={(event) => {
                  change(index, { ...rule, name: event.target.value });
                }}
              />
              <Button
                size="sm"
                variant="ghost"
                disabled={position === 0}
                onClick={() => {
                  const before = visible[position - 1];
                  if (before) swap(index, before.index);
                }}
              >
                {t('rules.moveUp')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={position === visible.length - 1}
                onClick={() => {
                  const after = visible[position + 1];
                  if (after) swap(index, after.index);
                }}
              >
                {t('rules.moveDown')}
              </Button>
              <ConfirmAction
                label={t('rules.remove')}
                accessibleName={`${t('rules.remove')} ${rule.name}`}
                title={t('confirm.removeRuleTitle')}
                description={t('confirm.irreversible')}
                target={rule.name}
                confirmLabel={t('rules.remove')}
                cancelLabel={t('actions.cancel')}
                closeLabel={t('actions.close')}
                variant="danger"
                size="sm"
                onConfirm={() => {
                  setRules(rules.filter((_, at) => at !== index));
                  setStatus(null);
                }}
              />
            </div>
            <Select
              label={t('rules.when')}
              value={rule.match}
              options={[
                { value: 'all', label: t('rules.all') },
                { value: 'any', label: t('rules.any') },
              ]}
              onChange={(event) => {
                change(index, { ...rule, match: event.target.value as Rule['match'] });
              }}
            />
            <ConditionRows
              t={t}
              list={rule.conditions}
              title={t('rules.conditions')}
              add={t('rules.addCondition')}
              onChange={(conditions) => {
                change(index, { ...rule, conditions });
              }}
            />
            <ConditionRows
              t={t}
              list={rule.exceptions}
              title={t('rules.exceptions')}
              add={t('rules.addException')}
              onChange={(exceptions) => {
                change(index, { ...rule, exceptions });
              }}
            />
            <ActionRows
              t={t}
              list={rule.actions}
              folders={folders}
              onChange={(actions) => {
                change(index, { ...rule, actions });
              }}
            />
            <div className="rules-editor-row">
              <label className="rules-editor-check">
                <input
                  type="checkbox"
                  checked={rule.stop}
                  onChange={(event) => {
                    change(index, { ...rule, stop: event.target.checked });
                  }}
                />
                {t('rules.stop')}
              </label>
              <Input
                label={t('rules.activeFrom')}
                type="date"
                value={rule.activeFrom ?? ''}
                onChange={(event) => {
                  change(index, withDay(rule, 'activeFrom', event.target.value));
                }}
              />
              <Input
                label={t('rules.activeTo')}
                type="date"
                value={rule.activeTo ?? ''}
                onChange={(event) => {
                  change(index, withDay(rule, 'activeTo', event.target.value));
                }}
              />
            </div>
          </li>
        ))}
      </ol>
      <div className="rules-editor-row">
        <Button
          onClick={() => {
            setRules([...rules, newRule(folders[0] ?? '')]);
            setStatus(null);
          }}
        >
          {t('rules.add')}
        </Button>
        <Button variant="primary" onClick={() => void save()}>
          {t('actions.save')}
        </Button>
      </div>
      <fieldset className="rules-editor-group">
        <legend>{t('rules.test')}</legend>
        <div className="rules-editor-row">
          <Input
            label={t('rules.field.from')}
            value={sample.from}
            onChange={(event) => {
              setSample({ ...sample, from: event.target.value });
            }}
          />
          <Input
            label={t('rules.field.subject')}
            value={sample.subject}
            onChange={(event) => {
              setSample({ ...sample, subject: event.target.value });
            }}
          />
          <Input
            label={t('rules.testBody')}
            value={sample.body}
            onChange={(event) => {
              setSample({ ...sample, body: event.target.value });
            }}
          />
        </div>
        <p role="status">
          {matching.length === 0
            ? t('rules.testNone')
            : t('rules.testMatches', {
                names: matching.map((rule) => rule.name || t('rules.name')).join(', '),
              })}
        </p>
      </fieldset>
      <p role="status">{status}</p>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
