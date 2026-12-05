// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/calendars-dialog/calendars-dialog.tsx
// Responsibility:   Implements calendars-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { Button, Dialog, Input, Select } from '@nexus-mail/design-system/web';
import {
  type CalendarController,
  type ClientMessageKey,
  FeedNotReadError,
  subscribeFeed,
  unsubscribeFeed,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { CATEGORY_COLOR_NAMES } from '@nexus-mail/domain';
import {
  accessOf,
  CALENDAR_ACCESS,
  type Calendar,
  type CalendarAccess,
  type DirectoryEntry,
  type PrincipalsApi,
} from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';

export interface CalendarsDialogProps {
  planner: CalendarController;
  calendars: readonly Calendar[];
  principals: PrincipalsApi | null;
  onClose: () => void;
  onProblem: (error: unknown) => void;
}

const ACCESS: readonly CalendarAccess[] = ['free-busy', 'read', 'write'];

/** The calendars of the person: show or hide, rename and colour, create, delete, share each with other people, and subscribe to calendars on the web. */
export function CalendarsDialog({
  planner,
  calendars,
  principals,
  onClose,
  onProblem,
}: CalendarsDialogProps) {
  const { translator, userSettings, ownAccount, reloadUserSettings } = useApp();
  const t = translator.t;
  const planned = useObservable(planner);
  const colors = CATEGORY_COLOR_NAMES.map((value) => ({
    value,
    label: t(`categories.color.${value}` as ClientMessageKey),
  }));
  const [name, setName] = useState('');
  const [newColor, setNewColor] = useState('blue');
  const [editing, setEditing] = useState<{ calendar: Calendar; name: string; color: string } | null>(null);
  const [feedUrl, setFeedUrl] = useState('');
  const [feedName, setFeedName] = useState('');
  const [feedProblem, setFeedProblem] = useState<string | null>(null);
  const [sharing, setSharing] = useState<Calendar | null>(null);
  const [deleting, setDeleting] = useState<Calendar | null>(null);
  const [address, setAddress] = useState('');
  const [access, setAccess] = useState<CalendarAccess>('read');
  const [people, setPeople] = useState<Record<string, DirectoryEntry>>({});
  const shared = Object.entries(sharing?.shareWith ?? {});
  const sharedKey = shared.map(([id]) => id).join('|');

  useEffect(() => {
    const ids = sharedKey === '' ? [] : sharedKey.split('|');
    if (!principals || ids.length === 0) return;
    void principals.byIds(ids).then(
      (entries) => {
        setPeople(Object.fromEntries(entries.map((entry) => [entry.id, entry])));
      },
      () => undefined,
    );
  }, [principals, sharedKey]);

  const run = (work: () => Promise<unknown>) => {
    void work().catch(onProblem);
  };

  const subscribe = async () => {
    setFeedProblem(null);
    try {
      await subscribeFeed(planner, await ownAccount.settings(), userSettings.calendarFeeds, feedName, feedUrl);
      reloadUserSettings();
      setFeedUrl('');
      setFeedName('');
    } catch (error) {
      if (error instanceof FeedNotReadError) setFeedProblem(t('calendar.subscribeFailed'));
      else onProblem(error);
    }
  };

  const share = async () => {
    const person = await principals?.byEmail(address.trim());
    if (!person || !sharing) throw new Error('unknown person');
    await planner.shareCalendar(sharing.id, person.id, CALENDAR_ACCESS[access]);
    setAddress('');
  };

  return (
    <>
      <Dialog
        open={deleting === null && editing === null}
        onClose={onClose}
        title={t('calendar.calendars')}
        closeLabel={t('actions.close')}
      >
        <ul>
          {calendars.map((calendar) => (
            <li key={calendar.id}>
              <label>
                <input
                  type="checkbox"
                  checked={calendar.isVisible !== false}
                  onChange={(event) => {
                    run(() => planner.updateCalendar(calendar.id, { isVisible: event.target.checked }));
                  }}
                />{' '}
                {calendar.name}
              </label>{' '}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditing({ calendar, name: calendar.name, color: calendar.color ?? 'blue' });
                }}
              >
                {t('calendar.edit')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSharing(calendar);
                }}
              >
                {t('calendar.share')}
              </Button>
              {calendar.isDefault ? null : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDeleting(calendar);
                  }}
                >
                  {t('actions.delete')}
                </Button>
              )}
            </li>
          ))}
        </ul>
        <Input
          label={t('calendar.calendarName')}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <Select
          label={t('calendar.color')}
          value={newColor}
          options={colors}
          onChange={(event) => {
            setNewColor(event.target.value);
          }}
        />
        <Button
          variant="primary"
          disabled={name.trim() === ''}
          onClick={() => {
            run(() => planner.createCalendar(name.trim(), newColor));
            setName('');
          }}
        >
          {t('calendar.newCalendar')}
        </Button>
        <h3>{t('calendar.webCalendars')}</h3>
        <ul>
          {userSettings.calendarFeeds.map((feed) => (
            <li key={feed.id}>
              <label>
                <input
                  type="checkbox"
                  checked={!planned.hiddenFeeds.includes(feed.id)}
                  onChange={(event) => {
                    planner.setFeedHidden(feed.id, !event.target.checked);
                  }}
                />{' '}
                {feed.name}
              </label>{' '}
              <Button
                size="sm"
                variant="ghost"
                aria-label={`${t('calendar.unsubscribe')}: ${feed.name}`}
                onClick={() => {
                  run(async () => {
                    await unsubscribeFeed(planner, await ownAccount.settings(), userSettings.calendarFeeds, feed.id);
                    reloadUserSettings();
                  });
                }}
              >
                {t('calendar.unsubscribe')}
              </Button>
            </li>
          ))}
        </ul>
        <p>{t('calendar.subscribeHint')}</p>
        <Input
          label={t('calendar.feedUrl')}
          value={feedUrl}
          placeholder="https://"
          onChange={(event) => {
            setFeedUrl(event.target.value);
          }}
        />
        <Input
          label={t('calendar.calendarName')}
          value={feedName}
          onChange={(event) => {
            setFeedName(event.target.value);
          }}
        />
        {feedProblem ? <p role="alert">{feedProblem}</p> : null}
        <Button
          disabled={feedUrl.trim() === ''}
          onClick={() => {
            void subscribe();
          }}
        >
          {t('calendar.subscribe')}
        </Button>
      </Dialog>
      <Dialog
        open={editing !== null}
        onClose={() => {
          setEditing(null);
        }}
        title={t('calendar.edit')}
        closeLabel={t('actions.close')}
        footer={
          <>
            <Button
              onClick={() => {
                setEditing(null);
              }}
            >
              {t('actions.cancel')}
            </Button>
            <Button
              variant="primary"
              disabled={editing === null || editing.name.trim() === ''}
              onClick={() => {
                if (editing) {
                  const { calendar, name: changed, color } = editing;
                  run(() => planner.updateCalendar(calendar.id, { name: changed.trim(), color }));
                }
                setEditing(null);
              }}
            >
              {t('actions.save')}
            </Button>
          </>
        }
      >
        <Input
          label={t('calendar.calendarName')}
          value={editing?.name ?? ''}
          onChange={(event) => {
            setEditing((current) => (current ? { ...current, name: event.target.value } : current));
          }}
        />
        <Select
          label={t('calendar.color')}
          value={editing?.color ?? 'blue'}
          options={colors}
          onChange={(event) => {
            setEditing((current) => (current ? { ...current, color: event.target.value } : current));
          }}
        />
      </Dialog>
      <Dialog
        open={sharing !== null}
        onClose={() => {
          setSharing(null);
        }}
        title={t('calendar.shareTitle', { name: sharing?.name ?? '' })}
        closeLabel={t('actions.close')}
      >
        <ul>
          {shared.map(([id, rights]) => (
            <li key={id}>
              {people[id]?.name ?? id} — {t(`calendar.access.${accessOf(rights)}`)}{' '}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (sharing) run(() => planner.shareCalendar(sharing.id, id, null));
                }}
              >
                {t('calendar.unshare')}
              </Button>
            </li>
          ))}
        </ul>
        {principals ? (
          <>
            <Input
              label={t('calendar.guestAddress')}
              type="email"
              value={address}
              onChange={(event) => {
                setAddress(event.target.value);
              }}
            />
            <Select
              label={t('calendar.shareAccess')}
              value={access}
              options={ACCESS.map((entry) => ({ value: entry, label: t(`calendar.access.${entry}`) }))}
              onChange={(event) => {
                setAccess(event.target.value as CalendarAccess);
              }}
            />
            <Button variant="primary" disabled={address.trim() === ''} onClick={() => {
                run(share);
              }}>
              {t('calendar.share')}
            </Button>
          </>
        ) : null}
      </Dialog>
      <Dialog
        open={deleting !== null}
        onClose={() => {
          setDeleting(null);
        }}
        title={t('calendar.deleteCalendarTitle', { name: deleting?.name ?? '' })}
        closeLabel={t('actions.close')}
        footer={
          <>
            <Button
              onClick={() => {
                setDeleting(null);
              }}
            >
              {t('actions.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleting) run(() => planner.removeCalendar(deleting.id));
                setDeleting(null);
              }}
            >
              {t('calendar.deleteCalendar')}
            </Button>
          </>
        }
      >
        <p>{t('calendar.deleteCalendarWarning')}</p>
      </Dialog>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
