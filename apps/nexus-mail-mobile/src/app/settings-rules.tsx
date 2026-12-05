// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/settings-rules.tsx
// Responsibility:   Implements settings-rules.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  Button,
  Chip,
  ConfirmAction,
  Input,
  type NativeTheme,
  Select,
  useStyles,
} from '@nexus-mail/design-system/native-ui';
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
import type { Mailbox } from '@nexus-mail/jmap-client';
import { Screen } from '../components/screen';
import { LoadingState } from '../components/states';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    body: { gap: space[4], padding: space[4] },
    hint: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    rule: {
      gap: space[3],
      padding: space[3],
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: theme.radius.md,
      backgroundColor: color.surface,
    },
    group: { gap: space[2] },
    heading: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: fontWeight.semibold,
    },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    status: { color: color.text, fontFamily: theme.fontFamily },
  } as const;
}

type Translate = (key: ClientMessageKey, params?: Record<string, string | number>) => string;

function Conditions(props: {
  t: Translate;
  list: Condition[];
  title: string;
  add: string;
  onChange: (list: Condition[]) => void;
}) {
  const styles = useStyles(createStyles);
  const { t, list, onChange } = props;
  const set = (index: number, next: Condition) => {
    onChange(list.map((entry, position) => (position === index ? next : entry)));
  };
  return (
    <View style={styles.group}>
      <Text style={styles.heading}>{props.title}</Text>
      {list.map((condition, index) => (
        <View key={index} style={styles.group}>
          <Chip
            title={t('rules.not')}
            selected={condition.negate ?? false}
            onPress={() => {
              set(index, { ...condition, negate: !(condition.negate ?? false) });
            }}
          />
          <Select
            label={t('rules.field')}
            value={condition.field}
            closeLabel={t('actions.close')}
            options={CONDITION_FIELDS.map((field) => ({
              value: field,
              label: t(`rules.field.${field}` as ClientMessageKey),
            }))}
            onChange={(value) => {
              set(index, withField(condition, value as ConditionField));
            }}
          />
          {condition.field === 'header' ? (
            <Input
              label={t('rules.headerName')}
              value={condition.header ?? ''}
              autoCapitalize="none"
              onChangeText={(header) => {
                set(index, { ...condition, header });
              }}
            />
          ) : null}
          <Select
            label={t('rules.match')}
            value={condition.operator}
            closeLabel={t('actions.close')}
            options={OPERATORS_BY_FIELD[condition.field].map((operator) => ({
              value: operator,
              label: t(`rules.op.${operator}` as ClientMessageKey),
            }))}
            onChange={(value) => {
              set(index, { ...condition, operator: value as Condition['operator'] });
            }}
          />
          {condition.operator === 'exists' ? null : (
            <Input
              label={t('rules.value')}
              value={condition.value}
              autoCapitalize="none"
              onChangeText={(value) => {
                set(index, { ...condition, value });
              }}
            />
          )}
          <Button
            title={t('rules.removeCondition')}
            size="sm"
            variant="ghost"
            onPress={() => {
              onChange(list.filter((_, position) => position !== index));
            }}
          />
        </View>
      ))}
      <Button
        title={props.add}
        size="sm"
        variant="ghost"
        onPress={() => {
          onChange([...list, blankCondition()]);
        }}
      />
    </View>
  );
}

function Actions(props: {
  t: Translate;
  list: RuleAction[];
  folders: string[];
  onChange: (list: RuleAction[]) => void;
}) {
  const styles = useStyles(createStyles);
  const { categories } = useAccount();
  const { t, list, folders, onChange } = props;
  const set = (index: number, next: RuleAction) => {
    onChange(list.map((entry, position) => (position === index ? next : entry)));
  };
  const firstFolder = folders[0] ?? '';
  const label = firstLabel(categories);
  return (
    <View style={styles.group}>
      <Text style={styles.heading}>{t('rules.actions')}</Text>
      {list.map((action, index) => (
        <View key={index} style={styles.group}>
          <Select
            label={t('rules.action')}
            value={action.type}
            closeLabel={t('actions.close')}
            options={RULE_ACTIONS.map((type) => ({
              value: type,
              label: t(`rules.act.${type}` as ClientMessageKey),
            }))}
            onChange={(value) => {
              set(index, blankAction(value as RuleAction['type'], firstFolder, label));
            }}
          />
          {action.type === 'move' || action.type === 'copy' ? (
            <Select
              label={t('rules.folder')}
              value={action.folder}
              closeLabel={t('actions.close')}
              options={folders.map((folder) => ({ value: folder, label: folder }))}
              onChange={(folder) => {
                set(index, { ...action, folder });
              }}
            />
          ) : null}
          {action.type === 'label' ? (
            <Select
              label={t('rules.category')}
              value={action.keyword}
              closeLabel={t('actions.close')}
              options={categories.map((category) => ({
                value: categoryKeyword(category.id),
                label: category.name,
              }))}
              onChange={(keyword) => {
                set(index, { ...action, keyword });
              }}
            />
          ) : null}
          {action.type === 'forward' ? (
            <Input
              label={t('rules.forwardTo')}
              value={action.address}
              keyboardType="email-address"
              autoCapitalize="none"
              onChangeText={(address) => {
                set(index, { ...action, address });
              }}
            />
          ) : null}
          {action.type === 'reject' ? (
            <Input
              label={t('rules.rejectMessage')}
              value={action.message}
              onChangeText={(message) => {
                set(index, { ...action, message });
              }}
            />
          ) : null}
          {action.type === 'vacation' ? (
            <>
              <Input
                label={t('vacation.subject')}
                value={action.subject}
                onChangeText={(subject) => {
                  set(index, { ...action, subject });
                }}
              />
              <Input
                label={t('vacation.text')}
                value={action.text}
                multiline
                onChangeText={(text) => {
                  set(index, { ...action, text });
                }}
              />
            </>
          ) : null}
          <Button
            title={t('rules.removeAction')}
            size="sm"
            variant="ghost"
            onPress={() => {
              onChange(list.filter((_, position) => position !== index));
            }}
          />
        </View>
      ))}
      <Button
        title={t('rules.addAction')}
        size="sm"
        variant="ghost"
        onPress={() => {
          onChange([...list, blankAction('move', firstFolder, label)]);
        }}
      />
    </View>
  );
}

/** Message rules of the account: the same Sieve script the webmail edits, run by the server on arriving mail. */
export default function RulesScreen() {
  const styles = useStyles(createStyles);
  const { ownAccount, ownRepository, identities } = useAccount();
  const ownAddresses = identities.map((identity) => identity.email);
  const { translator } = useUi();
  const t = translator.t as Translate;
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [own, setOwn] = useState<readonly Mailbox[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [sample, setSample] = useState({ from: '', subject: '', body: '' });
  const folders = useMemo(() => folderPaths(own), [own]);

  useEffect(() => {
    void ownRepository.mailboxes().then(setOwn, () => undefined);
    void loadRules(ownAccount.mail).then(setRules, (error: unknown) => {
      const human = describeError(error);
      setStatus(t(human.key, human.params));
    });
  }, [ownAccount, ownRepository, t]);

  if (!rules)
    return <Screen>{status ? <Text style={styles.status}>{status}</Text> : <LoadingState />}</Screen>;

  const visible = editableRules(rules);
  const change = (index: number, next: Rule) => {
    setRules(rules.map((rule, position) => (position === index ? next : rule)));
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
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.hint}>{t('rules.intro')}</Text>
        {visible.length === 0 ? <Text style={styles.hint}>{t('rules.empty')}</Text> : null}
        {visible.map(({ rule, index }, position) => (
          <View key={index} style={styles.rule}>
            <Chip
              title={t('rules.enabled')}
              selected={rule.enabled}
              onPress={() => {
                change(index, { ...rule, enabled: !rule.enabled });
              }}
            />
            <Input
              label={t('rules.name')}
              value={rule.name}
              onChangeText={(name) => {
                change(index, { ...rule, name });
              }}
            />
            <View style={styles.row}>
              <Button
                title={t('rules.moveUp')}
                size="sm"
                variant="ghost"
                disabled={position === 0}
                onPress={() => {
                  const before = visible[position - 1];
                  if (before) setRules(moveRule(rules, index, before.index));
                }}
              />
              <Button
                title={t('rules.moveDown')}
                size="sm"
                variant="ghost"
                disabled={position === visible.length - 1}
                onPress={() => {
                  const after = visible[position + 1];
                  if (after) setRules(moveRule(rules, index, after.index));
                }}
              />
              <ConfirmAction
                label={t('rules.remove')}
                accessibilityLabel={`${t('rules.remove')} ${rule.name}`}
                title={t('confirm.removeRuleTitle')}
                description={t('confirm.irreversible')}
                target={rule.name}
                confirmLabel={t('rules.remove')}
                cancelLabel={t('actions.cancel')}
                closeLabel={t('actions.close')}
                size="sm"
                variant="danger"
                onConfirm={() => {
                  setRules(rules.filter((_, at) => at !== index));
                }}
              />
            </View>
            <Select
              label={t('rules.when')}
              value={rule.match}
              closeLabel={t('actions.close')}
              options={[
                { value: 'all', label: t('rules.all') },
                { value: 'any', label: t('rules.any') },
              ]}
              onChange={(match) => {
                change(index, { ...rule, match: match as Rule['match'] });
              }}
            />
            <Conditions
              t={t}
              list={rule.conditions}
              title={t('rules.conditions')}
              add={t('rules.addCondition')}
              onChange={(conditions) => {
                change(index, { ...rule, conditions });
              }}
            />
            <Conditions
              t={t}
              list={rule.exceptions}
              title={t('rules.exceptions')}
              add={t('rules.addException')}
              onChange={(exceptions) => {
                change(index, { ...rule, exceptions });
              }}
            />
            <Actions
              t={t}
              list={rule.actions}
              folders={folders}
              onChange={(actions) => {
                change(index, { ...rule, actions });
              }}
            />
            <Chip
              title={t('rules.stop')}
              selected={rule.stop}
              onPress={() => {
                change(index, { ...rule, stop: !rule.stop });
              }}
            />
            <Input
              label={`${t('rules.activeFrom')} (RRRR-MM-DD)`}
              value={rule.activeFrom ?? ''}
              autoCapitalize="none"
              onChangeText={(value) => {
                change(index, withDay(rule, 'activeFrom', value));
              }}
            />
            <Input
              label={`${t('rules.activeTo')} (RRRR-MM-DD)`}
              value={rule.activeTo ?? ''}
              autoCapitalize="none"
              onChangeText={(value) => {
                change(index, withDay(rule, 'activeTo', value));
              }}
            />
          </View>
        ))}
        <View style={styles.row}>
          <Button
            title={t('rules.add')}
            onPress={() => {
              setRules([...rules, newRule(folders[0] ?? '')]);
              setStatus(null);
            }}
          />
          <Button title={t('actions.save')} variant="primary" onPress={() => void save()} />
        </View>
        <View style={styles.rule}>
          <Text style={styles.heading}>{t('rules.test')}</Text>
          <Input
            label={t('rules.field.from')}
            value={sample.from}
            autoCapitalize="none"
            onChangeText={(from) => {
              setSample({ ...sample, from });
            }}
          />
          <Input
            label={t('rules.field.subject')}
            value={sample.subject}
            onChangeText={(subject) => {
              setSample({ ...sample, subject });
            }}
          />
          <Input
            label={t('rules.testBody')}
            value={sample.body}
            onChangeText={(body) => {
              setSample({ ...sample, body });
            }}
          />
          <Text style={styles.status} accessibilityLiveRegion="polite">
            {matching.length === 0
              ? t('rules.testNone')
              : t('rules.testMatches', {
                  names: matching.map((rule) => rule.name || t('rules.name')).join(', '),
                })}
          </Text>
        </View>
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {status}
        </Text>
      </ScrollView>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
