module.exports = [
  77930,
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
        title: 'Nexus Mail',
        description: 'Poczta, kalendarz, zadania, kontakty i notatki ekosystemu Nexus.',
        icons: { icon: '/icons/favicon.svg', apple: '/icons/apple-touch-icon.png' },
        manifest: '/manifest.webmanifest',
        referrer: 'no-referrer',
      },
      'viewport',
      0,
      {
        themeColor: [
          { media: '(prefers-color-scheme: light)', color: '#F9FAFE' },
          { media: '(prefers-color-scheme: dark)', color: '#0D0F17' },
        ],
      },
    ]);
  },
  34005,
  function (a) {
    a.n(a.i(77930));
  },
];

//# sourceMappingURL=apps_web_src_app_layout_tsx_1yx9ufn._.js.map
