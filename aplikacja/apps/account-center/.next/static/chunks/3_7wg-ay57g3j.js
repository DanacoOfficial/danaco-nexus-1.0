(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([
  'object' == typeof document ? document.currentScript : void 0,
  4412,
  (e) => {
    'use strict';
    var a = e.i(78029),
      t = e.i(63555);
    let s = {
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
      l = {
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
      n = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };
    function i(e) {
      return `${(e / 0x40000000).toFixed(e < 0x40000000 ? 2 : 1)} GB`;
    }
    async function o(e) {
      let a = await e.json().catch(() => ({}));
      return 'string' == typeof a.title ? a.title : `HTTP ${e.status}`;
    }
    e.s(
      [
        'MailboxManager',
        0,
        function ({ name: e, locale: r }) {
          let c = 'en' === r ? l : s,
            [d, u] = (0, t.useState)(null),
            [x, m] = (0, t.useState)(''),
            [h, b] = (0, t.useState)(''),
            [p, f] = (0, t.useState)(null),
            [j, g] = (0, t.useState)(!1),
            [y, N] = (0, t.useState)(null),
            [w, v] = (0, t.useState)(null),
            S = (0, t.useCallback)(async () => {
              let e = await fetch('/api/mailboxes', { headers: n });
              if (401 === e.status) return void window.location.assign('/auth/login');
              if (!e.ok) return void N(await o(e));
              let a = await e.json();
              (u(a), b((e) => e || (a.domains[0] ?? '')));
            }, []);
          async function k() {
            N(null);
            let a = await fetch('/api/mailboxes', {
              method: 'POST',
              headers: n,
              body: JSON.stringify({ localPart: x.trim(), domain: h, displayName: e }),
            });
            a.ok ? (v((await a.json()).address), m(''), await S()) : N(await o(a));
          }
          ((0, t.useEffect)(() => {
            S();
          }, [S]),
            (0, t.useEffect)(() => {
              if ((f(null), !x.trim() || !h)) return;
              g(!0);
              let e = setTimeout(() => {
                let e = new URLSearchParams({ localPart: x.trim(), domain: h });
                fetch(`/api/availability?${e.toString()}`, { headers: n })
                  .then(async (e) => (e.ok ? await e.json() : null))
                  .then((e) => {
                    (f(e), g(!1));
                  });
              }, 300);
              return () => {
                clearTimeout(e);
              };
            }, [x, h]));
          let z = 'rounded-lg border border-line bg-canvas px-3 py-2';
          return (0, a.jsxs)('main', {
            className: 'mx-auto flex max-w-2xl flex-col gap-6 p-8',
            children: [
              (0, a.jsxs)('header', {
                className: 'flex items-center justify-between',
                children: [
                  (0, a.jsx)('h1', { className: 'text-2xl font-semibold', children: c.title }),
                  (0, a.jsx)('span', { className: 'text-muted', children: e }),
                ],
              }),
              y
                ? (0, a.jsxs)('p', { role: 'alert', className: 'text-danger', children: [c.error, ': ', y] })
                : null,
              w && d
                ? (0, a.jsxs)('p', {
                    role: 'status',
                    className: 'flex items-center justify-between gap-4 rounded-xl bg-subtle px-4 py-3',
                    children: [
                      (0, a.jsxs)('span', {
                        children: [c.created, ' ', (0, a.jsx)('strong', { children: w })],
                      }),
                      (0, a.jsx)('a', {
                        className: 'rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent',
                        href: d.webmailUrl,
                        children: c.openMail,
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
                    children: c.mailboxes,
                  }),
                  d && 0 === d.mailboxes.length
                    ? (0, a.jsx)('p', { className: 'text-muted', children: c.none })
                    : null,
                  (0, a.jsx)('ul', {
                    className: 'flex flex-col gap-2',
                    children: d?.mailboxes.map((e) =>
                      (0, a.jsxs)(
                        'li',
                        {
                          className: 'flex justify-between rounded-xl bg-surface px-4 py-3',
                          children: [
                            (0, a.jsx)('span', { children: e.address }),
                            (0, a.jsxs)('span', {
                              className: 'text-muted',
                              children: [i(e.usedBytes), ' / ', i(e.quotaBytes), ' ', c.used],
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
                  (e.preventDefault(), k());
                },
                children: [
                  (0, a.jsx)('h2', { className: 'text-lg font-semibold', children: c.create }),
                  (0, a.jsxs)('div', {
                    className: 'flex flex-wrap items-end gap-2',
                    children: [
                      (0, a.jsxs)('label', {
                        className: 'flex flex-1 flex-col gap-1',
                        children: [
                          (0, a.jsx)('span', { children: c.name }),
                          (0, a.jsx)('input', {
                            className: z,
                            value: x,
                            autoComplete: 'off',
                            'aria-describedby': 'nm-availability',
                            onChange: (e) => {
                              m(e.target.value);
                            },
                          }),
                        ],
                      }),
                      (0, a.jsx)('span', { className: 'pb-2', children: '@' }),
                      (0, a.jsxs)('label', {
                        className: 'flex flex-col gap-1',
                        children: [
                          (0, a.jsx)('span', { children: c.domain }),
                          (0, a.jsx)('select', {
                            className: z,
                            value: h,
                            onChange: (e) => {
                              b(e.target.value);
                            },
                            children: d?.domains.map((e) =>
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
                    className: p?.available === !1 ? 'text-danger' : 'text-muted',
                    children: j
                      ? c.checking
                      : p
                        ? p.available
                          ? `${c.available}: ${p.address}`
                          : p.reason
                        : '',
                  }),
                  (0, a.jsx)('button', {
                    type: 'submit',
                    disabled: !p?.available,
                    className:
                      'self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50',
                    children: c.create,
                  }),
                ],
              }),
              (0, a.jsx)('form', {
                onSubmit: (e) => {
                  (e.preventDefault(),
                    fetch('/auth/logout', { method: 'POST', headers: n })
                      .then((e) => e.json())
                      .then((e) => {
                        window.location.assign(e.location);
                      }));
                },
                children: (0, a.jsx)('button', {
                  type: 'submit',
                  className: 'text-accent',
                  children: c.signOut,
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
