module.exports = [
  93695,
  (a, b, c) => {
    b.exports = a.x('next/dist/shared/lib/no-fallback-error.external.js', () =>
      require('next/dist/shared/lib/no-fallback-error.external.js'),
    );
  },
  68826,
  (a) => {
    'use strict';
    var b = a.i(4161),
      c = a.i(89115),
      d = a.i(17664);
    let e = {
      pl: { title: 'Nie udało się zalogować', retry: 'Zaloguj ponownie' },
      en: { title: 'Sign-in failed', retry: 'Sign in again' },
    };
    async function f({ searchParams: a }) {
      let g = e[(0, d.localeFromLanguage)((await (0, c.headers)()).get('accept-language'))],
        { reason: h } = await a;
      return (0, b.jsx)('main', {
        className: 'grid h-full place-items-center p-8',
        children: (0, b.jsxs)('div', {
          className:
            'flex max-w-md flex-col items-center gap-4 rounded-2xl bg-surface p-8 text-center shadow-lg',
          children: [
            (0, b.jsx)('h1', { className: 'text-xl font-semibold', children: g.title }),
            h ? (0, b.jsx)('p', { className: 'text-muted', children: h }) : null,
            (0, b.jsx)('a', {
              href: '/auth/login',
              className: 'rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent',
              children: g.retry,
            }),
          ],
        }),
      });
    }
    a.s(['default', 0, f, 'dynamic', 0, 'force-dynamic']);
  },
  1257,
  function (a) {
    a.n(a.i(68826));
  },
  17664,
  (a) => {
    'use strict';
    a.s([
      'localeFromLanguage',
      0,
      function (a) {
        return a?.toLowerCase().startsWith('en') ? 'en' : 'pl';
      },
    ]);
  },
  49874,
  (a) => {
    'use strict';
    var b = a.i(70580),
      c = a.i(29608),
      d = a.i(81682);
    a.i(6598);
    let e = (0, b.instrumentModuleGetter)(() => a.r(62629)),
      f = (0, b.instrumentModuleGetter)(() => a.r(88447)),
      g = (0, b.instrumentModuleGetter)(() => a.r(71316)),
      h = (0, b.instrumentModuleGetter)(() => a.r(75104)),
      i = (0, b.instrumentModuleGetter)(() => a.r(4575)),
      j = [
        '',
        {
          children: [
            'signed-out',
            {
              children: [
                '__PAGE__',
                {},
                {
                  metadata: {},
                  page: [
                    (0, b.instrumentModuleGetter)(() => a.r(1257)),
                    '[project]/apps/account-center/src/app/signed-out/page.tsx',
                  ],
                },
                [],
              ],
            },
            { metadata: {} },
            [],
          ],
        },
        {
          layout: [e, '[project]/apps/account-center/src/app/layout.tsx'],
          'not-found': [
            f,
            '[project]/node_modules/.pnpm/next@16.3.7_@playwright+test@1.63.0_@types+node@24.19.0_react-dom@19.3.0_react@19.3.0__react@19.3.0/node_modules/next/dist/client/components/builtin/not-found.js',
          ],
          forbidden: [
            g,
            '[project]/node_modules/.pnpm/next@16.3.7_@playwright+test@1.63.0_@types+node@24.19.0_react-dom@19.3.0_react@19.3.0__react@19.3.0/node_modules/next/dist/client/components/builtin/forbidden.js',
          ],
          unauthorized: [
            h,
            '[project]/node_modules/.pnpm/next@16.3.7_@playwright+test@1.63.0_@types+node@24.19.0_react-dom@19.3.0_react@19.3.0__react@19.3.0/node_modules/next/dist/client/components/builtin/unauthorized.js',
          ],
          'global-error': [
            i,
            '[project]/node_modules/.pnpm/next@16.3.7_@playwright+test@1.63.0_@types+node@24.19.0_react-dom@19.3.0_react@19.3.0__react@19.3.0/node_modules/next/dist/client/components/builtin/global-error.js',
          ],
        },
        [],
      ],
      k = a.r.bind(a),
      l = a.l.bind(a),
      m = (0, c.createAppPageEntrypoint)({
        tree: j,
        page: '/signed-out/page',
        pathname: '/signed-out',
        require: k,
        loadChunk: l,
        interopDefault: d.interopDefault,
      }),
      n = m.__next_app__,
      o = m.routeModule,
      p = m.handler;
    (a.s(['__next_app__', 0, n, 'handler', 0, p, 'routeModule', 0, o], 21365), a.i(21365));
    var q = a.i(67783);
    a.s(
      [
        'ClientPageRoot',
        () => q.ClientPageRoot,
        'ClientSegmentRoot',
        () => q.ClientSegmentRoot,
        'Fragment',
        () => q.Fragment,
        'HTTPAccessFallbackBoundary',
        () => q.HTTPAccessFallbackBoundary,
        'InstantValidation',
        () => q.InstantValidation,
        'LayoutRouter',
        () => q.LayoutRouter,
        'LoadingBoundaryProvider',
        () => q.LoadingBoundaryProvider,
        'Postpone',
        () => q.Postpone,
        'RenderFromTemplateContext',
        () => q.RenderFromTemplateContext,
        'RootLayoutBoundary',
        () => q.RootLayoutBoundary,
        'SegmentViewNode',
        () => q.SegmentViewNode,
        'SegmentViewStateNode',
        () => q.SegmentViewStateNode,
        '__next_app__',
        0,
        n,
        'captureOwnerStack',
        () => q.captureOwnerStack,
        'collectPrefetchHints',
        () => q.collectPrefetchHints,
        'collectSegmentData',
        () => q.collectSegmentData,
        'createElement',
        () => q.createElement,
        'createMetadataComponents',
        () => q.createMetadataComponents,
        'createPrerenderParamsForClientSegment',
        () => q.createPrerenderParamsForClientSegment,
        'createPrerenderSearchParamsForClientPage',
        () => q.createPrerenderSearchParamsForClientPage,
        'createServerParamsForServerSegment',
        () => q.createServerParamsForServerSegment,
        'createServerSearchParamsForServerPage',
        () => q.createServerSearchParamsForServerPage,
        'createTemporaryReferenceSet',
        () => q.createTemporaryReferenceSet,
        'decodeAction',
        () => q.decodeAction,
        'decodeFormState',
        () => q.decodeFormState,
        'decodeReply',
        () => q.decodeReply,
        'handler',
        0,
        p,
        'isEmptyHTMLPrelude',
        () => q.isEmptyHTMLPrelude,
        'patchFetch',
        () => q.patchFetch,
        'preconnect',
        () => q.preconnect,
        'preloadFont',
        () => q.preloadFont,
        'preloadStyle',
        () => q.preloadStyle,
        'prerender',
        () => q.prerender,
        'prerenderToNodeStream',
        () => q.prerenderToNodeStream,
        'renderToPipeableStream',
        () => q.renderToPipeableStream,
        'renderToReadableStream',
        () => q.renderToReadableStream,
        'routeModule',
        0,
        o,
        'serverHooks',
        () => q.serverHooks,
        'taintObjectReference',
        () => q.taintObjectReference,
      ],
      49874,
    );
  },
];

//# sourceMappingURL=%5Broot-of-the-server%5D__0plba5s._.js.map
