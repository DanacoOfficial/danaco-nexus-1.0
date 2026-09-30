module.exports = [
  44312,
  (a) => {
    'use strict';
    var b = a.i(82235),
      c = a.i(47229);
    let d = {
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
      e = {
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
      f = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };
    function g({ t: a, mailboxId: d, aliases: e, onChange: h }) {
      let [i, j] = (0, c.useState)(''),
        [k, l] = (0, c.useState)(null);
      async function m(a) {
        l(null);
        let b = await fetch(`/api/mailboxes/${encodeURIComponent(d)}/aliases`, {
            method: 'PUT',
            headers: f,
            body: JSON.stringify({ aliases: a }),
          }),
          c = await b.json().catch(() => ({}));
        b.ok ? (j(''), h(c.aliases ?? a)) : l(c.title ?? `HTTP ${b.status}`);
      }
      return (0, b.jsxs)('div', {
        className: 'mt-2 flex flex-col gap-2',
        children: [
          (0, b.jsx)('span', { className: 'text-muted', children: a.aliases }),
          (0, b.jsx)('ul', {
            className: 'flex flex-wrap gap-2',
            children: e.map((c) =>
              (0, b.jsxs)(
                'li',
                {
                  className: 'flex items-center gap-1 rounded-full bg-subtle px-3 py-1',
                  children: [
                    (0, b.jsx)('span', { children: c }),
                    (0, b.jsx)('button', {
                      type: 'button',
                      'aria-label': `${a.removeAlias} ${c}`,
                      onClick: () => void m(e.filter((a) => a !== c)),
                      children: '×',
                    }),
                  ],
                },
                c,
              ),
            ),
          }),
          (0, b.jsxs)('form', {
            className: 'flex gap-2',
            onSubmit: (a) => {
              (a.preventDefault(), i.trim() && m([...e, i.trim()]));
            },
            children: [
              (0, b.jsxs)('label', {
                className: 'flex flex-1 flex-col',
                children: [
                  (0, b.jsx)('span', { className: 'nm-sr-only', children: a.newAlias }),
                  (0, b.jsx)('input', {
                    className: 'rounded-lg border border-line bg-canvas px-3 py-1',
                    value: i,
                    placeholder: a.newAlias,
                    onChange: (a) => {
                      j(a.target.value);
                    },
                  }),
                ],
              }),
              (0, b.jsx)('button', {
                type: 'submit',
                className: 'rounded-lg px-3 py-1 text-accent',
                children: a.addAlias,
              }),
            ],
          }),
          k ? (0, b.jsx)('p', { role: 'alert', className: 'text-danger', children: k }) : null,
        ],
      });
    }
    let h = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };
    function i(a) {
      return `${(a / 0x40000000).toFixed(a < 0x40000000 ? 2 : 1)} GB`;
    }
    async function j(a) {
      let b = await a.json().catch(() => ({}));
      return 'string' == typeof b.title ? b.title : `HTTP ${a.status}`;
    }
    a.s(
      [
        'MailboxManager',
        0,
        function ({ name: a, locale: f }) {
          let k = 'en' === f ? e : d,
            [l, m] = (0, c.useState)(null),
            [n, o] = (0, c.useState)(''),
            [p, q] = (0, c.useState)(''),
            [r, s] = (0, c.useState)(null),
            [t, u] = (0, c.useState)(!1),
            [v, w] = (0, c.useState)(null),
            [x, y] = (0, c.useState)(null),
            z = (0, c.useCallback)(async () => {
              let a = await fetch('/api/mailboxes', { headers: h });
              if (401 === a.status) return void window.location.assign('/auth/login');
              if (!a.ok) return void w(await j(a));
              let b = await a.json();
              (m(b), q((a) => a || (b.domains[0] ?? '')));
            }, []);
          async function A() {
            w(null);
            let b = await fetch('/api/mailboxes', {
              method: 'POST',
              headers: h,
              body: JSON.stringify({ localPart: n.trim(), domain: p, displayName: a }),
            });
            b.ok ? (y((await b.json()).address), o(''), await z()) : w(await j(b));
          }
          ((0, c.useEffect)(() => {
            z();
          }, [z]),
            (0, c.useEffect)(() => {
              if ((s(null), !n.trim() || !p)) return;
              u(!0);
              let a = setTimeout(() => {
                let a = new URLSearchParams({ localPart: n.trim(), domain: p });
                fetch(`/api/availability?${a.toString()}`, { headers: h })
                  .then(async (a) => (a.ok ? await a.json() : null))
                  .then((a) => {
                    (s(a), u(!1));
                  });
              }, 300);
              return () => {
                clearTimeout(a);
              };
            }, [n, p]));
          let B = 'rounded-lg border border-line bg-canvas px-3 py-2';
          return (0, b.jsxs)('main', {
            className: 'mx-auto flex max-w-2xl flex-col gap-6 p-8',
            children: [
              (0, b.jsxs)('header', {
                className: 'flex items-center justify-between',
                children: [
                  (0, b.jsx)('h1', { className: 'text-2xl font-semibold', children: k.title }),
                  (0, b.jsx)('span', { className: 'text-muted', children: a }),
                ],
              }),
              v
                ? (0, b.jsxs)('p', { role: 'alert', className: 'text-danger', children: [k.error, ': ', v] })
                : null,
              x && l
                ? (0, b.jsxs)('p', {
                    role: 'status',
                    className: 'flex items-center justify-between gap-4 rounded-xl bg-subtle px-4 py-3',
                    children: [
                      (0, b.jsxs)('span', {
                        children: [k.created, ' ', (0, b.jsx)('strong', { children: x })],
                      }),
                      (0, b.jsx)('a', {
                        className: 'rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent',
                        href: l.webmailUrl,
                        children: k.openMail,
                      }),
                    ],
                  })
                : null,
              (0, b.jsxs)('section', {
                'aria-labelledby': 'nm-mailboxes',
                className: 'flex flex-col gap-2',
                children: [
                  (0, b.jsx)('h2', {
                    id: 'nm-mailboxes',
                    className: 'text-lg font-semibold',
                    children: k.mailboxes,
                  }),
                  l && 0 === l.mailboxes.length
                    ? (0, b.jsx)('p', { className: 'text-muted', children: k.none })
                    : null,
                  (0, b.jsx)('ul', {
                    className: 'flex flex-col gap-2',
                    children: l?.mailboxes.map((a) =>
                      (0, b.jsxs)(
                        'li',
                        {
                          className: 'flex flex-col rounded-xl bg-surface px-4 py-3',
                          children: [
                            (0, b.jsxs)('div', {
                              className: 'flex justify-between',
                              children: [
                                (0, b.jsx)('span', { children: a.address }),
                                (0, b.jsxs)('span', {
                                  className: 'text-muted',
                                  children: [i(a.usedBytes), ' / ', i(a.quotaBytes), ' ', k.used],
                                }),
                              ],
                            }),
                            (0, b.jsx)(g, {
                              t: k,
                              mailboxId: a.id,
                              aliases: a.aliases ?? [],
                              onChange: (b) => {
                                m((c) =>
                                  c
                                    ? {
                                        ...c,
                                        mailboxes: c.mailboxes.map((c) =>
                                          c.id === a.id ? { ...c, aliases: b } : c,
                                        ),
                                      }
                                    : c,
                                );
                              },
                            }),
                          ],
                        },
                        a.id,
                      ),
                    ),
                  }),
                ],
              }),
              (0, b.jsxs)('form', {
                className: 'flex flex-col gap-3 rounded-2xl bg-surface p-6',
                onSubmit: (a) => {
                  (a.preventDefault(), A());
                },
                children: [
                  (0, b.jsx)('h2', { className: 'text-lg font-semibold', children: k.create }),
                  (0, b.jsxs)('div', {
                    className: 'flex flex-wrap items-end gap-2',
                    children: [
                      (0, b.jsxs)('label', {
                        className: 'flex flex-1 flex-col gap-1',
                        children: [
                          (0, b.jsx)('span', { children: k.name }),
                          (0, b.jsx)('input', {
                            className: B,
                            value: n,
                            autoComplete: 'off',
                            'aria-describedby': 'nm-availability',
                            onChange: (a) => {
                              o(a.target.value);
                            },
                          }),
                        ],
                      }),
                      (0, b.jsx)('span', { className: 'pb-2', children: '@' }),
                      (0, b.jsxs)('label', {
                        className: 'flex flex-col gap-1',
                        children: [
                          (0, b.jsx)('span', { children: k.domain }),
                          (0, b.jsx)('select', {
                            className: B,
                            value: p,
                            onChange: (a) => {
                              q(a.target.value);
                            },
                            children: l?.domains.map((a) =>
                              (0, b.jsx)('option', { value: a, children: a }, a),
                            ),
                          }),
                        ],
                      }),
                    ],
                  }),
                  (0, b.jsx)('p', {
                    id: 'nm-availability',
                    role: 'status',
                    className: r?.available === !1 ? 'text-danger' : 'text-muted',
                    children: t
                      ? k.checking
                      : r
                        ? r.available
                          ? `${k.available}: ${r.address}`
                          : r.reason
                        : '',
                  }),
                  (0, b.jsx)('button', {
                    type: 'submit',
                    disabled: !r?.available,
                    className:
                      'self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50',
                    children: k.create,
                  }),
                ],
              }),
              (0, b.jsx)('form', {
                onSubmit: (a) => {
                  (a.preventDefault(),
                    fetch('/auth/logout', { method: 'POST', headers: h })
                      .then((a) => a.json())
                      .then((a) => {
                        window.location.assign(a.location);
                      }));
                },
                children: (0, b.jsx)('button', {
                  type: 'submit',
                  className: 'text-accent',
                  children: k.signOut,
                }),
              }),
            ],
          });
        },
      ],
      44312,
    );
  },
];

//# sourceMappingURL=apps_account-center_src_components_mailbox-manager_tsx_10-ehn3._.js.map
