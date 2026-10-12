import { useEffect, useState } from 'react';
import { Button, Dialog, Input, Select } from '@nexus-mail/design-system/web';
import type { CalendarController } from '@nexus-mail/client-core';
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

/** The calendars of the person: show or hide, rename, create, delete, and share each with other people. */
export function CalendarsDialog({
  planner,
  calendars,
  principals,
  onClose,
  onProblem,
}: CalendarsDialogProps) {
  const { translator } = useApp();
  const t = translator.t;
  const [name, setName] = useState('');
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

  const share = async () => {
    const person = await principals?.byEmail(address.trim());
    if (!person || !sharing) throw new Error('unknown person');
    await planner.shareCalendar(sharing.id, person.id, CALENDAR_ACCESS[access]);
    setAddress('');
  };

  return (
    <>
      <Dialog
        open={deleting === null}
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
        <Button
          variant="primary"
          disabled={name.trim() === ''}
          onClick={() => {
            run(() => planner.createCalendar(name.trim(), 'blue'));
            setName('');
          }}
        >
          {t('calendar.newCalendar')}
        </Button>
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
