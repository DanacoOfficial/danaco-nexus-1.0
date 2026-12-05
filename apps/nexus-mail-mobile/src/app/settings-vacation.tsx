// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/settings-vacation.tsx
// Responsibility:   Implements settings-vacation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button, Chip, Input, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import {
  describeError,
  domainOf,
  EMPTY_VACATION,
  loadVacation,
  saveVacation,
  type VacationForm,
} from '@nexus-mail/client-core';
import { DateTimeField } from '../components/date-time-field';
import { Screen } from '../components/screen';
import { LoadingState } from '../components/states';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    body: { gap: space[3], padding: space[4] },
    hint: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    status: { color: color.text, fontFamily: theme.fontFamily },
  } as const;
}

const toUtc = (date: Date) => date.toISOString().replace(/\.\d{3}Z$/, 'Z');

/** The automatic reply: one text, or one for the own domain and one for everybody else; the server sends it. */
export default function VacationScreen() {
  const styles = useStyles(createStyles);
  const { ownAccount, identities } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const [form, setForm] = useState<VacationForm>(EMPTY_VACATION);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void loadVacation(ownAccount.mail).then(
      (value) => {
        setForm(value);
        setLoaded(true);
      },
      (error: unknown) => {
        const human = describeError(error);
        setStatus(t(human.key, human.params));
      },
    );
  }, [ownAccount, t]);

  const set = (patch: Partial<VacationForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setStatus(null);
  };

  const save = async () => {
    try {
      await saveVacation(ownAccount.mail, form, {
        ownDomain: domainOf(identities[0]?.email ?? ''),
        names: [t('vacation.internalRule'), t('vacation.externalRule')],
      });
      setStatus(t('vacation.saved'));
    } catch {
      setStatus(t('vacation.saveFailed'));
    }
  };

  if (!loaded)
    return <Screen>{status ? <Text style={styles.status}>{status}</Text> : <LoadingState />}</Screen>;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.hint}>{t('vacation.intro')}</Text>
        <Chip
          title={t('vacation.enabled')}
          selected={form.enabled}
          onPress={() => {
            set({ enabled: !form.enabled });
          }}
        />
        <View style={styles.row}>
          {form.from ? (
            <DateTimeField
              label={t('vacation.from')}
              value={new Date(form.from)}
              onChange={(value) => {
                set({ from: toUtc(value) });
              }}
            />
          ) : (
            <Button
              title={t('vacation.from')}
              size="sm"
              onPress={() => {
                set({ from: toUtc(new Date()) });
              }}
            />
          )}
          {form.to ? (
            <DateTimeField
              label={t('vacation.to')}
              value={new Date(form.to)}
              onChange={(value) => {
                set({ to: toUtc(value) });
              }}
            />
          ) : (
            <Button
              title={t('vacation.to')}
              size="sm"
              onPress={() => {
                set({ to: toUtc(new Date(Date.now() + 7 * 86_400_000)) });
              }}
            />
          )}
          {form.from || form.to ? (
            <Button
              title={t('actions.cancel')}
              size="sm"
              variant="ghost"
              onPress={() => {
                set({ from: null, to: null });
              }}
            />
          ) : null}
        </View>
        <Input label={t('vacation.subject')} value={form.subject} onChangeText={(subject) => { set({ subject }); }} />
        <Chip
          title={t('vacation.split')}
          selected={form.split}
          onPress={() => {
            set({ split: !form.split });
          }}
        />
        {form.split ? (
          <>
            <Input
              label={t('vacation.internal')}
              multiline
              value={form.internal}
              onChangeText={(internal) => {
                set({ internal });
              }}
            />
            <Input
              label={t('vacation.external')}
              multiline
              value={form.external}
              onChangeText={(external) => {
                set({ external });
              }}
            />
          </>
        ) : (
          <Input
            label={t('vacation.text')}
            multiline
            value={form.text}
            onChangeText={(text) => {
              set({ text });
            }}
          />
        )}
        <Button title={t('actions.save')} variant="primary" onPress={() => void save()} />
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
