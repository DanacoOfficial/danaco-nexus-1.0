// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/participants-field.tsx
// Responsibility:   Implements participants-field.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { DirectoryEntry, Participant } from '@nexus-mail/jmap-client';
import { useEffect, useState } from 'react';
import type { Suggestion } from '@nexus-mail/client-core';
import type { MessageKey } from '../../i18n/messages';

const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

export interface ParticipantsFieldProps {
  t: Record<MessageKey, string>;
  participants: Record<string, Participant>;
  suggest: (text: string) => Promise<Suggestion[]>;
  /** Rooms and equipment of the organization; null when the server offers no catalog. */
  resources: (() => Promise<DirectoryEntry[]>) | null;
  onAdd: (person: { name: string; email: string; kind?: Participant['kind'] }) => void;
  onRemove: (key: string) => void;
  readOnly?: boolean;
}

const STATUS: Record<NonNullable<Participant['participationStatus']>, MessageKey> = {
  'needs-action': 'rsvpPending',
  accepted: 'rsvpAccepted',
  declined: 'rsvpDeclined',
  tentative: 'rsvpTentative',
  delegated: 'rsvpPending',
};

/** People and rooms invited to an event: typed addresses, contacts, the organization's list, and the catalog of rooms. */
export function ParticipantsField({
  t,
  participants,
  suggest,
  resources,
  onAdd,
  onRemove,
  readOnly,
}: ParticipantsFieldProps) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<Suggestion[]>([]);
  const [rooms, setRooms] = useState<DirectoryEntry[] | null>(null);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (text.trim().length < 2) {
      setFound([]);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      suggest(text).then(
        (entries) => {
          if (!cancelled) setFound(entries);
        },
        () => undefined,
      );
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text, suggest]);

  function add(person: { name: string; email: string }) {
    if (!ADDRESS.test(person.email.trim())) {
      setProblem(t.recipientsInvalid);
      return;
    }
    setProblem(null);
    onAdd({ name: person.name, email: person.email.trim() });
    setText('');
    setFound([]);
  }

  const people = Object.entries(participants).filter(([key]) => key !== 'owner');
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-muted">{t.eventGuests}</legend>
      {readOnly ? null : (
        <div className="flex flex-col gap-1">
          <div className="flex gap-2">
            <input
              type="text"
              className={`${field} min-w-0 flex-1`}
              aria-label={t.eventGuests}
              placeholder={t.eventGuestsHint}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  add({ name: '', email: text });
                }
              }}
            />
            <button
              type="button"
              className="rounded-lg px-3 py-2 text-accent hover:bg-hover"
              onClick={() => {
                add({ name: '', email: text });
              }}
            >
              {t.addPerson}
            </button>
          </div>
          {found.length > 0 ? (
            <ul
              role="listbox"
              aria-label={t.suggestions}
              className="max-h-40 overflow-y-auto rounded-lg border border-line"
            >
              {found.map((entry) => (
                <li key={entry.email} role="option" aria-selected={false}>
                  <button
                    type="button"
                    className="flex w-full flex-col px-3 py-1.5 text-left hover:bg-hover"
                    onClick={() => {
                      add(entry);
                    }}
                  >
                    <span>{entry.name || entry.email}</span>
                    <span className="text-xs text-muted">
                      {entry.email} · {entry.source === 'contact' ? t.sourceContact : t.sourceDirectory}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {problem ? (
            <p role="alert" className="text-danger">
              {problem}
            </p>
          ) : null}
        </div>
      )}
      <ul className="flex flex-col gap-1">
        {people.map(([key, participant]) => (
          <li
            key={key}
            className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-1.5"
          >
            <span className="min-w-0">
              <span className="block truncate">
                {participant.name ?? participant.calendarAddress.replace(/^mailto:/i, '')}
              </span>
              <span className="block truncate text-xs text-muted">
                {participant.calendarAddress.replace(/^mailto:/i, '')}
                {participant.kind === 'location' || participant.kind === 'resource'
                  ? ` · ${t.resourceKind}`
                  : ''}
                {' · '}
                {t[STATUS[participant.participationStatus ?? 'needs-action']]}
              </span>
            </span>
            {readOnly ? null : (
              <button
                type="button"
                aria-label={`${t.remove} ${participant.name ?? participant.calendarAddress}`}
                className="rounded px-2 hover:bg-hover"
                onClick={() => {
                  onRemove(key);
                }}
              >
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
      {resources && !readOnly ? (
        <div className="flex flex-col gap-1">
          <button
            type="button"
            aria-expanded={roomsOpen}
            className="self-start rounded-lg px-3 py-1.5 text-accent hover:bg-hover"
            onClick={() => {
              setRoomsOpen(!roomsOpen);
              if (rooms === null)
                resources().then(setRooms, () => {
                  setRooms([]);
                });
            }}
          >
            {t.addRoom}
          </button>
          {roomsOpen ? (
            rooms === null ? (
              <p className="text-muted">{t.loading}</p>
            ) : rooms.length === 0 ? (
              <p className="text-muted">{t.noRooms}</p>
            ) : (
              <ul className="max-h-40 overflow-y-auto rounded-lg border border-line">
                {rooms.map((room) => (
                  <li key={room.id}>
                    <button
                      type="button"
                      className="flex w-full flex-col px-3 py-1.5 text-left hover:bg-hover"
                      onClick={() => {
                        onAdd({
                          name: room.name,
                          email: room.email,
                          kind: room.type === 'location' ? 'location' : 'resource',
                        });
                      }}
                    >
                      <span>{room.name}</span>
                      {room.description ? (
                        <span className="text-xs text-muted">{room.description}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
      ) : null}
    </fieldset>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
