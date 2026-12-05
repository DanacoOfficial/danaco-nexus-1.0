// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/settings-categories.tsx
// Responsibility:   Implements settings-categories.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  Button,
  ConfirmAction,
  Input,
  type NativeTheme,
  Select,
  useStyles,
} from '@nexus-mail/design-system/native-ui';
import {
  addCategory,
  type ClientMessageKey,
  recolorCategory,
  removeCategory,
  renameCategory,
  saveCategories,
} from '@nexus-mail/client-core';
import { CATEGORY_COLOR_NAMES, CATEGORY_COLORS, type CategoryColor } from '@nexus-mail/domain';
import { Screen } from '../components/screen';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    body: { gap: space[3], padding: space[4] },
    hint: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    item: {
      gap: space[2],
      padding: space[3],
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: theme.radius.md,
    },
    swatch: { width: space[5], height: space[5], borderRadius: theme.radius.full },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    status: { color: color.text, fontFamily: theme.fontFamily },
  } as const;
}

/** Coloured categories of the person, stored in the account settings so every client shows the same. */
export default function CategoriesScreen() {
  const styles = useStyles(createStyles);
  const { ownAccount, categories, reloadCategories } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [name, setName] = useState('');
  const [color, setColor] = useState<CategoryColor>('blue');
  const [status, setStatus] = useState<string | null>(null);
  const colors = CATEGORY_COLOR_NAMES.map((value) => ({
    value,
    label: t(`categories.color.${value}` as ClientMessageKey),
  }));

  const store = async (next: ReturnType<typeof addCategory>) => {
    try {
      await saveCategories(await ownAccount.settings(), next);
      reloadCategories();
      setStatus(t('categories.saved'));
    } catch {
      setStatus(t('categories.saveFailed'));
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.hint}>{t('categories.intro')}</Text>
        {categories.length === 0 ? <Text style={styles.hint}>{t('categories.empty')}</Text> : null}
        {categories.map((category) => (
          <View key={category.id} style={styles.item}>
            <View style={styles.row}>
              <View
                style={[
                  styles.swatch,
                  {
                    backgroundColor:
                      category.color in CATEGORY_COLORS
                        ? CATEGORY_COLORS[category.color as CategoryColor]
                        : category.color,
                  },
                ]}
              />
              <Text style={styles.status}>{category.name}</Text>
            </View>
            <Input
              label={t('categories.rename')}
              value={drafts[category.id] ?? category.name}
              onChangeText={(value) => {
                setDrafts({ ...drafts, [category.id]: value });
              }}
            />
            {drafts[category.id] !== undefined && drafts[category.id] !== category.name ? (
              <Button
                title={t('actions.save')}
                size="sm"
                onPress={() => {
                  void store(renameCategory(categories, category.id, drafts[category.id] ?? category.name));
                  setDrafts(Object.fromEntries(Object.entries(drafts).filter(([id]) => id !== category.id)));
                }}
              />
            ) : null}
            <Select
              label={t('categories.color')}
              value={category.color}
              closeLabel={t('actions.close')}
              options={colors}
              onChange={(value) => {
                void store(recolorCategory(categories, category.id, value));
              }}
            />
            <ConfirmAction
              label={t('categories.remove')}
              accessibilityLabel={`${t('categories.remove')} ${category.name}`}
              title={t('confirm.removeCategoryTitle')}
              description={t('confirm.irreversible')}
              target={category.name}
              confirmLabel={t('categories.remove')}
              cancelLabel={t('actions.cancel')}
              closeLabel={t('actions.close')}
              size="sm"
              variant="danger"
              onConfirm={() => store(removeCategory(categories, category.id))}
            />
          </View>
        ))}
        <View style={styles.item}>
          <Input label={t('categories.name')} value={name} onChangeText={setName} />
          <Select
            label={t('categories.color')}
            value={color}
            closeLabel={t('actions.close')}
            options={colors}
            onChange={(value) => {
              setColor(value as CategoryColor);
            }}
          />
          <Button
            title={t('categories.add')}
            variant="primary"
            disabled={name.trim() === ''}
            onPress={() => {
              void store(addCategory(categories, name, color));
              setName('');
            }}
          />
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
