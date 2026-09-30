module.exports = [
  21379,
  (a) => {
    'use strict';
    var b = a.i(4161),
      c = a.i(89115);
    async function d({ children: a }) {
      let e = (await (0, c.headers)()).get('x-nonce') ?? void 0;
      return (0, b.jsxs)('html', {
        lang: 'pl',
        suppressHydrationWarning: !0,
        children: [
          (0, b.jsx)('head', {
            children: (0, b.jsx)('script', {
              nonce: e,
              dangerouslySetInnerHTML: {
                __html:
                  "try{var t=localStorage.getItem('nm-theme');if(t)document.documentElement.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark'}catch(e){}",
              },
            }),
          }),
          (0, b.jsx)('body', { children: a }),
        ],
      });
    }
    a.s([
      'default',
      0,
      d,
      'metadata',
      0,
      {
        title: 'Konto Nexus',
        description: 'Skrzynki pocztowe, aliasy i domeny konta Nexus.',
        referrer: 'no-referrer',
      },
    ]);
  },
  62629,
  function (a) {
    a.n(a.i(21379));
  },
];

//# sourceMappingURL=apps_account-center_src_app_layout_tsx_0cuq65j._.js.map
