// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/contact-picker.tsx
// Responsibility:   Implements contact-picker.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { type ChangeEvent, type KeyboardEvent, useId, useState } from 'react';
import { Chip } from './chip.js';
import { Field } from './field.js';
import { isEmailAddress, personLabel } from './format.js';

export { isEmailAddress };

export interface Contact {
  id: string;
  name: string | null;
  email: string;
}

export interface ContactPickerLabels {
  /** Visible label of the field, for example "Do". */
  field: string;
  /** Accessible name of a chip's remove button. */
  remove: (display: string) => string;
  /** Text of the empty result list. */
  noResults: string;
  /** Spoken after typing, for example "3 podpowiedzi". */
  resultCount: (count: number) => string;
  /** Error for text that is not an e-mail address. */
  invalid: (value: string) => string;
}

export interface ContactPickerProps {
  selected: readonly Contact[];
  suggestions: readonly Contact[];
  query: string;
  labels: ContactPickerLabels;
  onQueryChange: (query: string) => void;
  onChange: (selected: readonly Contact[]) => void;
  /** Lets the user add an address that is not a known contact. */
  allowFreeform?: boolean;
  id?: string;
}

/**
 * Recipient field following the ARIA combobox pattern with a list box: the input keeps focus, the arrow
 * keys move through suggestions, Enter or a comma commits, and Backspace on an empty field removes the last chip.
 */
export function ContactPicker({
  selected,
  suggestions,
  query,
  labels,
  onQueryChange,
  onChange,
  allowFreeform = true,
  id,
}: ContactPickerProps) {
  const generated = useId();
  const inputId = id ?? generated;
  const listId = `${inputId}-list`;
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const taken = new Set(selected.map((contact) => contact.email.toLowerCase()));
  const options = suggestions.filter((contact) => !taken.has(contact.email.toLowerCase()));
  const expanded = open && query.trim().length > 0;

  const add = (contact: Contact) => {
    onChange([...selected, contact]);
    onQueryChange('');
    setActive(-1);
    setError(undefined);
  };

  const commitTyped = (): boolean => {
    const typed = query.trim();
    if (!typed) return false;
    if (!allowFreeform || !isEmailAddress(typed)) {
      setError(labels.invalid(typed));
      return true;
    }
    if (!taken.has(typed.toLowerCase())) add({ id: typed, name: null, email: typed });
    else onQueryChange('');
    return true;
  };

  const keydown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setOpen(true);
        setActive((current) => (options.length === 0 ? -1 : (current + 1) % options.length));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActive((current) => (options.length === 0 ? -1 : (current - 1 + options.length) % options.length));
        break;
      case 'Enter':
      case ',':
      case ';': {
        const choice = options[active];
        if (expanded && choice && event.key === 'Enter') {
          event.preventDefault();
          add(choice);
        } else if (query.trim()) {
          event.preventDefault();
          commitTyped();
        }
        break;
      }
      case 'Escape':
        if (expanded) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          setActive(-1);
        }
        break;
      case 'Backspace':
        if (query === '' && selected.length > 0) onChange(selected.slice(0, -1));
        break;
      default:
        break;
    }
  };

  const type = (event: ChangeEvent<HTMLInputElement>) => {
    onQueryChange(event.target.value);
    setOpen(true);
    setActive(-1);
    setError(undefined);
  };

  const activeId = expanded && active >= 0 ? `${inputId}-option-${active}` : undefined;
  return (
    <Field id={inputId} label={labels.field} error={error}>
      <div className="nm-contacts">
        <div className="nm-contacts-box">
          {selected.map((contact) => (
            <Chip
              key={contact.id}
              removeLabel={labels.remove(personLabel(contact))}
              onRemove={() => {
                onChange(selected.filter((item) => item.id !== contact.id));
              }}
            >
              {personLabel(contact)}
            </Chip>
          ))}
          <input
            id={inputId}
            className="nm-contacts-input"
            type="text"
            role="combobox"
            autoComplete="off"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            aria-describedby={error ? `${inputId}-error` : undefined}
            aria-invalid={error ? true : undefined}
            value={query}
            onChange={type}
            onKeyDown={keydown}
            onBlur={() => {
              setOpen(false);
              setActive(-1);
            }}
          />
        </div>
        <ul
          className="nm-contacts-list"
          id={listId}
          role="listbox"
          aria-label={labels.field}
          hidden={!expanded}
        >
          {options.map((contact, index) => (
            <li
              key={contact.id}
              id={`${inputId}-option-${index}`}
              role="option"
              aria-selected={index === active}
              className="nm-contacts-option"
              onMouseDown={(event) => {
                event.preventDefault();
                add(contact);
              }}
            >
              <span className="nm-contacts-name">{personLabel(contact)}</span>
              {contact.name ? <span className="nm-contacts-email">{contact.email}</span> : null}
            </li>
          ))}
          {options.length === 0 ? <li className="nm-contacts-empty">{labels.noResults}</li> : null}
        </ul>
        <p className="nm-sr-only" role="status">
          {expanded ? labels.resultCount(options.length) : ''}
        </p>
      </div>
    </Field>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
