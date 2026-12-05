// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/categories-editor/categories-editor.tsx
// Responsibility:   Implements categories-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Button, ConfirmAction, Input, Select } from '@nexus-mail/design-system/web';
import {
  addCategory,
  type ClientMessageKey,
  recolorCategory,
  removeCategory,
  renameCategory,
  saveCategories,
} from '@nexus-mail/client-core';
import { CATEGORY_COLOR_NAMES, CATEGORY_COLORS, type CategoryColor } from '@nexus-mail/domain';
import { useApp } from '../../app-context.js';
import './categories-editor.css';

/** Coloured categories of the person, stored in the account settings so every client shows the same. */
export function CategoriesEditor() {
  const { ownAccount, categories, reloadCategories, translator } = useApp();
  const t = translator.t;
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
    <div className="categories-editor">
      <p className="categories-editor-hint">{t('categories.intro')}</p>
      {categories.length === 0 ? <p>{t('categories.empty')}</p> : null}
      <ul className="categories-editor-list">
        {categories.map((category) => (
          <li key={category.id} className="categories-editor-row">
            <span
              className="categories-editor-swatch"
              style={{
                background:
                  category.color in CATEGORY_COLORS
                    ? CATEGORY_COLORS[category.color as CategoryColor]
                    : category.color,
              }}
              aria-hidden="true"
            />
            <Input
              label={t('categories.rename')}
              defaultValue={category.name}
              onBlur={(event) => {
                if (event.target.value.trim() !== '' && event.target.value !== category.name)
                  void store(renameCategory(categories, category.id, event.target.value));
              }}
            />
            <Select
              label={t('categories.color')}
              value={category.color}
              options={colors}
              onChange={(event) => {
                void store(recolorCategory(categories, category.id, event.target.value));
              }}
            />
            <ConfirmAction
              label={t('categories.remove')}
              accessibleName={`${t('categories.remove')} ${category.name}`}
              title={t('confirm.removeCategoryTitle')}
              description={t('confirm.irreversible')}
              target={category.name}
              confirmLabel={t('categories.remove')}
              cancelLabel={t('actions.cancel')}
              closeLabel={t('actions.close')}
              variant="danger"
              size="sm"
              onConfirm={() => store(removeCategory(categories, category.id))}
            />
          </li>
        ))}
      </ul>
      <form
        className="categories-editor-row"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim() === '') return;
          void store(addCategory(categories, name, color));
          setName('');
        }}
      >
        <Input
          label={t('categories.name')}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <Select
          label={t('categories.color')}
          value={color}
          options={colors}
          onChange={(event) => {
            setColor(event.target.value as CategoryColor);
          }}
        />
        <Button type="submit" variant="primary" disabled={name.trim() === ''}>
          {t('categories.add')}
        </Button>
      </form>
      <p role="status">{status}</p>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
