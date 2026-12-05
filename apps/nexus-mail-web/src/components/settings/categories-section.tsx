// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/categories-section.tsx
// Responsibility:   Implements categories-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { CATEGORY_COLOR_NAMES, newCategoryId } from '@nexus-mail/domain';
import { useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { categoryColor } from '../category-chip';
import type { SettingsContext } from './context';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

/** Categories: coloured labels for messages, kept in the settings and applied as keywords. */
export function CategoriesSection({ t, settings, updateSettings }: SettingsContext) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>('blue');
  const [problem, setProblem] = useState<string | null>(null);
  const { categories } = settings;
  const exists = (value: string) =>
    categories.some((category) => category.name.trim().toLowerCase() === value.trim().toLowerCase());

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{t.categoriesIntro}</p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) {
            setProblem(t.categoryNameEmpty);
            return;
          }
          if (exists(name)) {
            setProblem(t.categoryExists);
            return;
          }
          setProblem(null);
          void updateSettings({
            categories: [...categories, { id: newCategoryId(name, categories), name: name.trim(), color }],
          });
          setName('');
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.categoryName}</span>
          <input
            className={field}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.categoryColor}</span>
          <select
            className={field}
            value={color}
            onChange={(event) => {
              setColor(event.target.value);
            }}
          >
            {CATEGORY_COLOR_NAMES.map((option) => (
              <option key={option} value={option}>
                {t[`color_${option}` as MessageKey]}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent">
          {t.addCategory}
        </button>
      </form>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      {categories.length === 0 ? <p className="text-muted">{t.noCategories}</p> : null}
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {categories.map((category) => (
          <li key={category.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
            <span
              aria-hidden="true"
              className="size-3 rounded-full"
              style={{ background: categoryColor(category) }}
            />
            <input
              aria-label={t.categoryName}
              className={`${field} flex-1`}
              defaultValue={category.name}
              onBlur={(event) => {
                const next = event.target.value.trim();
                if (next && next !== category.name)
                  void updateSettings({
                    categories: categories.map((entry) =>
                      entry.id === category.id ? { ...entry, name: next } : entry,
                    ),
                  });
              }}
            />
            <select
              aria-label={t.categoryColor}
              className={field}
              value={category.color}
              onChange={(event) => {
                void updateSettings({
                  categories: categories.map((entry) =>
                    entry.id === category.id ? { ...entry, color: event.target.value } : entry,
                  ),
                });
              }}
            >
              {CATEGORY_COLOR_NAMES.map((option) => (
                <option key={option} value={option}>
                  {t[`color_${option}` as MessageKey]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="rounded-lg px-3 py-1 text-danger hover:bg-hover"
              onClick={() =>
                void updateSettings({ categories: categories.filter((entry) => entry.id !== category.id) })
              }
            >
              {t.delete}
              <span className="nm-sr-only"> {category.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
