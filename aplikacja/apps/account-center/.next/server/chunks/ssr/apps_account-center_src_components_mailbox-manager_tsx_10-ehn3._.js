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
      },
      f = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };
    function g(a) {
      return `${(a / 0x40000000).toFixed(a < 0x40000000 ? 2 : 1)} GB`;
    }
    async function h(a) {
      let b = await a.json().catch(() => ({}));
      return 'string' == typeof b.title ? b.title : `HTTP ${a.status}`;
    }
    a.s(
      [
        'MailboxManager',
        0,
        function ({ name: a, locale: i }) {
          let j = 'en' === i ? e : d,
            [k, l] = (0, c.useState)(null),
            [m, n] = (0, c.useState)(''),
            [o, p] = (0, c.useState)(''),
            [q, r] = (0, c.useState)(null),
            [s, t] = (0, c.useState)(!1),
            [u, v] = (0, c.useState)(null),
            [w, x] = (0, c.useState)(null),
            y = (0, c.useCallback)(async () => {
              let a = await fetch('/api/mailboxes', { headers: f });
              if (401 === a.status) return void window.location.assign('/auth/login');
              if (!a.ok) return void v(await h(a));
              let b = await a.json();
              (l(b), p((a) => a || (b.domains[0] ?? '')));
            }, []);
          async function z() {
            v(null);
            let b = await fetch('/api/mailboxes', {
              method: 'POST',
              headers: f,
              body: JSON.stringify({ localPart: m.trim(), domain: o, displayName: a }),
            });
            b.ok ? (x((await b.json()).address), n(''), await y()) : v(await h(b));
          }
          ((0, c.useEffect)(() => {
            y();
          }, [y]),
            (0, c.useEffect)(() => {
              if ((r(null), !m.trim() || !o)) return;
              t(!0);
              let a = setTimeout(() => {
                let a = new URLSearchParams({ localPart: m.trim(), domain: o });
                fetch(`/api/availability?${a.toString()}`, { headers: f })
                  .then(async (a) => (a.ok ? await a.json() : null))
                  .then((a) => {
                    (r(a), t(!1));
                  });
              }, 300);
              return () => {
                clearTimeout(a);
              };
            }, [m, o]));
          let A = 'rounded-lg border border-line bg-canvas px-3 py-2';
          return (0, b.jsxs)('main', {
            className: 'mx-auto flex max-w-2xl flex-col gap-6 p-8',
            children: [
              (0, b.jsxs)('header', {
                className: 'flex items-center justify-between',
                children: [
                  (0, b.jsx)('h1', { className: 'text-2xl font-semibold', children: j.title }),
                  (0, b.jsx)('span', { className: 'text-muted', children: a }),
                ],
              }),
              u
                ? (0, b.jsxs)('p', { role: 'alert', className: 'text-danger', children: [j.error, ': ', u] })
                : null,
              w && k
                ? (0, b.jsxs)('p', {
                    role: 'status',
                    className: 'flex items-center justify-between gap-4 rounded-xl bg-subtle px-4 py-3',
                    children: [
                      (0, b.jsxs)('span', {
                        children: [j.created, ' ', (0, b.jsx)('strong', { children: w })],
                      }),
                      (0, b.jsx)('a', {
                        className: 'rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent',
                        href: k.webmailUrl,
                        children: j.openMail,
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
                    children: j.mailboxes,
                  }),
                  k && 0 === k.mailboxes.length
                    ? (0, b.jsx)('p', { className: 'text-muted', children: j.none })
                    : null,
                  (0, b.jsx)('ul', {
                    className: 'flex flex-col gap-2',
                    children: k?.mailboxes.map((a) =>
                      (0, b.jsxs)(
                        'li',
                        {
                          className: 'flex justify-between rounded-xl bg-surface px-4 py-3',
                          children: [
                            (0, b.jsx)('span', { children: a.address }),
                            (0, b.jsxs)('span', {
                              className: 'text-muted',
                              children: [g(a.usedBytes), ' / ', g(a.quotaBytes), ' ', j.used],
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
                  (a.preventDefault(), z());
                },
                children: [
                  (0, b.jsx)('h2', { className: 'text-lg font-semibold', children: j.create }),
                  (0, b.jsxs)('div', {
                    className: 'flex flex-wrap items-end gap-2',
                    children: [
                      (0, b.jsxs)('label', {
                        className: 'flex flex-1 flex-col gap-1',
                        children: [
                          (0, b.jsx)('span', { children: j.name }),
                          (0, b.jsx)('input', {
                            className: A,
                            value: m,
                            autoComplete: 'off',
                            'aria-describedby': 'nm-availability',
                            onChange: (a) => {
                              n(a.target.value);
                            },
                          }),
                        ],
                      }),
                      (0, b.jsx)('span', { className: 'pb-2', children: '@' }),
                      (0, b.jsxs)('label', {
                        className: 'flex flex-col gap-1',
                        children: [
                          (0, b.jsx)('span', { children: j.domain }),
                          (0, b.jsx)('select', {
                            className: A,
                            value: o,
                            onChange: (a) => {
                              p(a.target.value);
                            },
                            children: k?.domains.map((a) =>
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
                    className: q?.available === !1 ? 'text-danger' : 'text-muted',
                    children: s
                      ? j.checking
                      : q
                        ? q.available
                          ? `${j.available}: ${q.address}`
                          : q.reason
                        : '',
                  }),
                  (0, b.jsx)('button', {
                    type: 'submit',
                    disabled: !q?.available,
                    className:
                      'self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50',
                    children: j.create,
                  }),
                ],
              }),
              (0, b.jsx)('form', {
                onSubmit: (a) => {
                  (a.preventDefault(),
                    fetch('/auth/logout', { method: 'POST', headers: f })
                      .then((a) => a.json())
                      .then((a) => {
                        window.location.assign(a.location);
                      }));
                },
                children: (0, b.jsx)('button', {
                  type: 'submit',
                  className: 'text-accent',
                  children: j.signOut,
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
