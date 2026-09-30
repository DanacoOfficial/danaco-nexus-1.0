(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([
  'object' == typeof document ? document.currentScript : void 0,
  4412,
  (e) => {
    'use strict';
    var a = e.i(78029),
      s = e.i(63555);
    let l = {
        title: 'Konto Nexus',
        mailboxes: 'Twoje skrzynki',
        none: 'Nie masz jeszcze skrzynki pocztowej.',
        create: 'Utwórz skrzynkę',
        name: 'Nazwa',
        domain: 'Domena',
        available: 'Adres jest dostępny',
        checking: 'Sprawdzanie…',
        created: 'Skrzynka została utworzona.',
        openMail: 'Przejdź do poczty',
        used: 'zajęte',
        signOut: 'Wyloguj',
        error: 'Wystąpił błąd',
        aliases: 'Aliasy',
        newAlias: 'Nowy alias',
        addAlias: 'Dodaj alias',
        removeAlias: 'Usuń alias',
      },
      t = {
        title: 'Nexus account',
        mailboxes: 'Your mailboxes',
        none: 'You have no mailbox yet.',
        create: 'Create mailbox',
        name: 'Name',
        domain: 'Domain',
        available: 'The address is available',
        checking: 'Checking…',
        created: 'The mailbox was created.',
        openMail: 'Go to mail',
        used: 'used',
        signOut: 'Sign out',
        error: 'An error occurred',
        aliases: 'Aliases',
        newAlias: 'New alias',
        addAlias: 'Add alias',
        removeAlias: 'Remove alias',
      },
      n = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };
    function i({ t: e, mailboxId: l, aliases: t, onChange: o }) {
      let [r, c] = (0, s.useState)(''),
        [d, x] = (0, s.useState)(null);
      async function u(e) {
        x(null);
        let a = await fetch(`/api/mailboxes/${encodeURIComponent(l)}/aliases`, {
            method: 'PUT',
            headers: n,
            body: JSON.stringify({ aliases: e }),
          }),
          s = await a.json().catch(() => ({}));
        a.ok ? (c(''), o(s.aliases ?? e)) : x(s.title ?? `HTTP ${a.status}`);
      }
      return (0, a.jsxs)('div', {
        className: 'mt-2 flex flex-col gap-2',
        children: [
          (0, a.jsx)('span', { className: 'text-muted', children: e.aliases }),
          (0, a.jsx)('ul', {
            className: 'flex flex-wrap gap-2',
            children: t.map((s) =>
              (0, a.jsxs)(
                'li',
                {
                  className: 'flex items-center gap-1 rounded-full bg-subtle px-3 py-1',
                  children: [
                    (0, a.jsx)('span', { children: s }),
                    (0, a.jsx)('button', {
                      type: 'button',
                      'aria-label': `${e.removeAlias} ${s}`,
                      onClick: () => void u(t.filter((e) => e !== s)),
                      children: '×',
                    }),
                  ],
                },
                s,
              ),
            ),
          }),
          (0, a.jsxs)('form', {
            className: 'flex gap-2',
            onSubmit: (e) => {
              (e.preventDefault(), r.trim() && u([...t, r.trim()]));
            },
            children: [
              (0, a.jsxs)('label', {
                className: 'flex flex-1 flex-col',
                children: [
                  (0, a.jsx)('span', { className: 'nm-sr-only', children: e.newAlias }),
                  (0, a.jsx)('input', {
                    className: 'rounded-lg border border-line bg-canvas px-3 py-1',
                    value: r,
                    placeholder: e.newAlias,
                    onChange: (e) => {
                      c(e.target.value);
                    },
                  }),
                ],
              }),
              (0, a.jsx)('button', {
                type: 'submit',
                className: 'rounded-lg px-3 py-1 text-accent',
                children: e.addAlias,
              }),
            ],
          }),
          d ? (0, a.jsx)('p', { role: 'alert', className: 'text-danger', children: d }) : null,
        ],
      });
    }
    let o = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };
    function r(e) {
      return `${(e / 0x40000000).toFixed(e < 0x40000000 ? 2 : 1)} GB`;
    }
    async function c(e) {
      let a = await e.json().catch(() => ({}));
      return 'string' == typeof a.title ? a.title : `HTTP ${e.status}`;
    }
    e.s(
      [
        'MailboxManager',
        0,
        function ({ name: e, locale: n }) {
          let d = 'en' === n ? t : l,
            [x, u] = (0, s.useState)(null),
            [m, p] = (0, s.useState)(''),
            [h, b] = (0, s.useState)(''),
            [f, j] = (0, s.useState)(null),
            [g, y] = (0, s.useState)(!1),
            [N, w] = (0, s.useState)(null),
            [v, S] = (0, s.useState)(null),
            k = (0, s.useCallback)(async () => {
              let e = await fetch('/api/mailboxes', { headers: o });
              if (401 === e.status) return void window.location.assign('/auth/login');
              if (!e.ok) return void w(await c(e));
              let a = await e.json();
              (u(a), b((e) => e || (a.domains[0] ?? '')));
            }, []);
          async function A() {
            w(null);
            let a = await fetch('/api/mailboxes', {
              method: 'POST',
              headers: o,
              body: JSON.stringify({ localPart: m.trim(), domain: h, displayName: e }),
            });
            a.ok ? (S((await a.json()).address), p(''), await k()) : w(await c(a));
          }
          ((0, s.useEffect)(() => {
            k();
          }, [k]),
            (0, s.useEffect)(() => {
              if ((j(null), !m.trim() || !h)) return;
              y(!0);
              let e = setTimeout(() => {
                let e = new URLSearchParams({ localPart: m.trim(), domain: h });
                fetch(`/api/availability?${e.toString()}`, { headers: o })
                  .then(async (e) => (e.ok ? await e.json() : null))
                  .then((e) => {
                    (j(e), y(!1));
                  });
              }, 300);
              return () => {
                clearTimeout(e);
              };
            }, [m, h]));
          let z = 'rounded-lg border border-line bg-canvas px-3 py-2';
          return (0, a.jsxs)('main', {
            className: 'mx-auto flex max-w-2xl flex-col gap-6 p-8',
            children: [
              (0, a.jsxs)('header', {
                className: 'flex items-center justify-between',
                children: [
                  (0, a.jsx)('h1', { className: 'text-2xl font-semibold', children: d.title }),
                  (0, a.jsx)('span', { className: 'text-muted', children: e }),
                ],
              }),
              N
                ? (0, a.jsxs)('p', { role: 'alert', className: 'text-danger', children: [d.error, ': ', N] })
                : null,
              v && x
                ? (0, a.jsxs)('p', {
                    role: 'status',
                    className: 'flex items-center justify-between gap-4 rounded-xl bg-subtle px-4 py-3',
                    children: [
                      (0, a.jsxs)('span', {
                        children: [d.created, ' ', (0, a.jsx)('strong', { children: v })],
                      }),
                      (0, a.jsx)('a', {
                        className: 'rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent',
                        href: x.webmailUrl,
                        children: d.openMail,
                      }),
                    ],
                  })
                : null,
              (0, a.jsxs)('section', {
                'aria-labelledby': 'nm-mailboxes',
                className: 'flex flex-col gap-2',
                children: [
                  (0, a.jsx)('h2', {
                    id: 'nm-mailboxes',
                    className: 'text-lg font-semibold',
                    children: d.mailboxes,
                  }),
                  x && 0 === x.mailboxes.length
                    ? (0, a.jsx)('p', { className: 'text-muted', children: d.none })
                    : null,
                  (0, a.jsx)('ul', {
                    className: 'flex flex-col gap-2',
                    children: x?.mailboxes.map((e) =>
                      (0, a.jsxs)(
                        'li',
                        {
                          className: 'flex flex-col rounded-xl bg-surface px-4 py-3',
                          children: [
                            (0, a.jsxs)('div', {
                              className: 'flex justify-between',
                              children: [
                                (0, a.jsx)('span', { children: e.address }),
                                (0, a.jsxs)('span', {
                                  className: 'text-muted',
                                  children: [r(e.usedBytes), ' / ', r(e.quotaBytes), ' ', d.used],
                                }),
                              ],
                            }),
                            (0, a.jsx)(i, {
                              t: d,
                              mailboxId: e.id,
                              aliases: e.aliases ?? [],
                              onChange: (a) => {
                                u((s) =>
                                  s
                                    ? {
                                        ...s,
                                        mailboxes: s.mailboxes.map((s) =>
                                          s.id === e.id ? { ...s, aliases: a } : s,
                                        ),
                                      }
                                    : s,
                                );
                              },
                            }),
                          ],
                        },
                        e.id,
                      ),
                    ),
                  }),
                ],
              }),
              (0, a.jsxs)('form', {
                className: 'flex flex-col gap-3 rounded-2xl bg-surface p-6',
                onSubmit: (e) => {
                  (e.preventDefault(), A());
                },
                children: [
                  (0, a.jsx)('h2', { className: 'text-lg font-semibold', children: d.create }),
                  (0, a.jsxs)('div', {
                    className: 'flex flex-wrap items-end gap-2',
                    children: [
                      (0, a.jsxs)('label', {
                        className: 'flex flex-1 flex-col gap-1',
                        children: [
                          (0, a.jsx)('span', { children: d.name }),
                          (0, a.jsx)('input', {
                            className: z,
                            value: m,
                            autoComplete: 'off',
                            'aria-describedby': 'nm-availability',
                            onChange: (e) => {
                              p(e.target.value);
                            },
                          }),
                        ],
                      }),
                      (0, a.jsx)('span', { className: 'pb-2', children: '@' }),
                      (0, a.jsxs)('label', {
                        className: 'flex flex-col gap-1',
                        children: [
                          (0, a.jsx)('span', { children: d.domain }),
                          (0, a.jsx)('select', {
                            className: z,
                            value: h,
                            onChange: (e) => {
                              b(e.target.value);
                            },
                            children: x?.domains.map((e) =>
                              (0, a.jsx)('option', { value: e, children: e }, e),
                            ),
                          }),
                        ],
                      }),
                    ],
                  }),
                  (0, a.jsx)('p', {
                    id: 'nm-availability',
                    role: 'status',
                    className: f?.available === !1 ? 'text-danger' : 'text-muted',
                    children: g
                      ? d.checking
                      : f
                        ? f.available
                          ? `${d.available}: ${f.address}`
                          : f.reason
                        : '',
                  }),
                  (0, a.jsx)('button', {
                    type: 'submit',
                    disabled: !f?.available,
                    className:
                      'self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50',
                    children: d.create,
                  }),
                ],
              }),
              (0, a.jsx)('form', {
                onSubmit: (e) => {
                  (e.preventDefault(),
                    fetch('/auth/logout', { method: 'POST', headers: o })
                      .then((e) => e.json())
                      .then((e) => {
                        window.location.assign(e.location);
                      }));
                },
                children: (0, a.jsx)('button', {
                  type: 'submit',
                  className: 'text-accent',
                  children: d.signOut,
                }),
              }),
            ],
          });
        },
      ],
      4412,
    );
  },
]);
