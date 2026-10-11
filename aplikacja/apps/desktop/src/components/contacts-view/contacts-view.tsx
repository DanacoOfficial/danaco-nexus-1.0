import { useEffect, useMemo, useState } from 'react';
import { Avatar, Button, EmptyState, Input, Textarea, useToast } from '@nexus-mail/design-system/web';
import {
  type ContactForm,
  contactForm,
  type ContactsController,
  contactInput,
  describeError,
  isContactEmpty,
} from '@nexus-mail/client-core';
import { type ContactCard, contactName } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { useObservable } from '@nexus-mail/client-core/react';
import { LoadingView } from '../state-views.js';
import './contacts-view.css';

export function ContactsView() {
  const { collaboration, translator } = useApp();
  if (!collaboration.people) return <EmptyState title={translator.t('errors.moduleUnavailable')} />;
  return <Contacts people={collaboration.people} />;
}

function Contacts({ people }: { people: ContactsController }) {
  const { translator, openCompose, signedOut } = useApp();
  const t = translator.t;
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [selected, setSelected] = useState<ContactCard | 'new' | null>(null);
  const [form, setForm] = useState<ContactForm>(contactForm(null));

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(query);
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  const state = useObservable(people);
  const cards = useMemo(() => {
    const needle = debounced.trim().toLowerCase();
    const real = state.cards.filter((card) => card.kind !== 'group');
    const matching =
      needle === ''
        ? real
        : real.filter((card) =>
            [contactName(card), ...Object.values(card.emails ?? {}).map((entry) => entry.address)].some(
              (text) => text.toLowerCase().includes(needle),
            ),
          );
    return matching.sort((a, b) => contactName(a).localeCompare(contactName(b)));
  }, [state.cards, debounced]);

  const choose = (card: ContactCard | 'new') => {
    setSelected(card);
    setForm(contactForm(card === 'new' ? null : card));
  };

  const fail = (error: unknown) => {
    const human = describeError(error);
    if (human.signIn) signedOut();
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const save = async () => {
    const book = people.defaultBook();
    if (isContactEmpty(form) || !book) return;
    try {
      await people.saveCard(contactInput(form, book.id), selected && selected !== 'new' ? selected : undefined);
      setSelected(null);
    } catch (error) {
      fail(error);
    }
  };

  const remove = async () => {
    if (!selected || selected === 'new') return;
    try {
      await people.removeCard(selected.id);
      setSelected(null);
    } catch (error) {
      fail(error);
    }
  };

  const set = (patch: Partial<ContactForm>) => {
    setForm((current) => ({ ...current, ...patch }));
  };

  return (
    <section className="contacts-view" aria-label={t('contacts.title')}>
      <div className="contacts-view-list">
        <div className="contacts-view-tools">
          <Input
            label={t('contacts.search')}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
          <Button
            variant="primary"
            onClick={() => {
              choose('new');
            }}
          >
            {t('contacts.new')}
          </Button>
        </div>
        {!state.loaded ? <LoadingView /> : null}
        {state.loaded && cards.length === 0 ? <EmptyState title={t('contacts.empty')} /> : null}
        {state.loaded ? (
          <ul className="contacts-view-cards">
            {cards.map((card) => {
              const address = Object.values(card.emails ?? {})[0]?.address ?? '';
              return (
                <li key={card.id}>
                  <button
                    type="button"
                    className="contacts-view-card"
                    aria-current={
                      selected !== null && selected !== 'new' && selected.id === card.id ? 'true' : undefined
                    }
                    onClick={() => {
                      choose(card);
                    }}
                  >
                    <Avatar name={contactName(card)} email={address} />
                    <span className="contacts-view-card-text">
                      <span>{contactName(card)}</span>
                      <span className="contacts-view-card-address">{address}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      <div className="contacts-view-detail">
        {selected ? (
          <form
            className="contacts-view-form"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <Input
              label={t('contacts.name')}
              value={form.name}
              onChange={(event) => {
                set({ name: event.target.value });
              }}
            />
            <Input
              label={t('contacts.email')}
              type="email"
              value={form.email}
              onChange={(event) => {
                set({ email: event.target.value });
              }}
            />
            <Input
              label={t('contacts.phone')}
              type="tel"
              value={form.phone}
              onChange={(event) => {
                set({ phone: event.target.value });
              }}
            />
            <Input
              label={t('contacts.organization')}
              value={form.organization}
              onChange={(event) => {
                set({ organization: event.target.value });
              }}
            />
            <Textarea
              label={t('contacts.note')}
              value={form.note}
              onChange={(event) => {
                set({ note: event.target.value });
              }}
            />
            <div className="contacts-view-actions">
              <Button type="submit" variant="primary" disabled={isContactEmpty(form)}>
                {t('actions.save')}
              </Button>
              {form.email ? (
                <Button
                  onClick={() => {
                    openCompose({ kind: 'fields', fields: { to: form.email } });
                  }}
                >
                  {t('contacts.write')}
                </Button>
              ) : null}
              {selected !== 'new' ? (
                <Button variant="danger" onClick={() => void remove()}>
                  {t('contacts.delete')}
                </Button>
              ) : null}
            </div>
          </form>
        ) : (
          <EmptyState title={t('contacts.title')} />
        )}
      </div>
    </section>
  );
}
