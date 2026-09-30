module.exports = [
  41612,
  (e, t, r) => {
    t.exports = e.x('ioredis-096014d3d14b29ea', () => require('ioredis-096014d3d14b29ea'));
  },
  70406,
  (e, t, r) => {
    t.exports = e.x('next/dist/compiled/@opentelemetry/api', () =>
      require('next/dist/compiled/@opentelemetry/api'),
    );
  },
  18622,
  (e, t, r) => {
    t.exports = e.x('next/dist/compiled/next-server/app-page-turbo.runtime.prod.js', () =>
      require('next/dist/compiled/next-server/app-page-turbo.runtime.prod.js'),
    );
  },
  56704,
  (e, t, r) => {
    t.exports = e.x('next/dist/server/app-render/work-async-storage.external.js', () =>
      require('next/dist/server/app-render/work-async-storage.external.js'),
    );
  },
  32319,
  (e, t, r) => {
    t.exports = e.x('next/dist/server/app-render/work-unit-async-storage.external.js', () =>
      require('next/dist/server/app-render/work-unit-async-storage.external.js'),
    );
  },
  59043,
  (e, t, r) => {
    t.exports = e.x('next/dist/server/runtime-reacts.external.js', () =>
      require('next/dist/server/runtime-reacts.external.js'),
    );
  },
  93695,
  (e, t, r) => {
    t.exports = e.x('next/dist/shared/lib/no-fallback-error.external.js', () =>
      require('next/dist/shared/lib/no-fallback-error.external.js'),
    );
  },
  66680,
  (e, t, r) => {
    t.exports = e.x('node:crypto', () => require('node:crypto'));
  },
  81111,
  (e, t, r) => {
    t.exports = e.x('node:stream', () => require('node:stream'));
  },
  16146,
  (e) => {
    'use strict';
    var t = e.i(79399);
    async function r(e, { params: a }) {
      return (0, t.aliases)(e, (await a).id);
    }
    e.s(['PUT', 0, r, 'dynamic', 0, 'force-dynamic']);
  },
  4156,
  (e) => {
    'use strict';
    var t = e.i(10825),
      r = e.i(8692),
      a = e.i(58213),
      n = e.i(77481),
      i = e.i(65215),
      s = e.i(80692),
      o = e.i(53482),
      l = e.i(37519),
      d = e.i(22263),
      u = e.i(83342),
      p = e.i(67944),
      c = e.i(61091),
      h = e.i(6230),
      x = e.i(5311),
      R = e.i(60808),
      v = e.i(93695);
    e.i(91854);
    var m = e.i(88126);
    let g = new t.AppRouteRouteModule({
        definition: {
          kind: r.RouteKind.APP_ROUTE,
          page: '/api/mailboxes/[id]/aliases/route',
          pathname: '/api/mailboxes/[id]/aliases',
          filename: 'route',
          bundlePath: '',
        },
        distDir: '.next',
        relativeProjectDir: '',
        resolvedPagePath: '[project]/apps/account-center/src/app/api/mailboxes/[id]/aliases/route.ts',
        nextConfigOutput: '',
        userland: () => e.r(16146),
        ...{},
      }),
      { workAsyncStorage: f, workUnitAsyncStorage: w, serverHooks: E } = g;
    async function C(e, t, a) {
      (a.requestMeta && (0, n.setRequestMeta)(e, a.requestMeta),
        g.isDev && (0, n.addRequestMeta)(e, 'devRequestTimingInternalsEnd', process.hrtime.bigint()));
      let f = '/api/mailboxes/[id]/aliases/route';
      f = f.replace(/\/index$/, '') || '/';
      let w = await g.prepare(e, t, { srcPage: f, multiZoneDraftMode: !1 });
      if (!w)
        return (
          (t.statusCode = 400),
          t.end('Bad Request'),
          null == a.waitUntil || a.waitUntil.call(a, Promise.resolve()),
          null
        );
      let {
          buildId: E,
          deploymentId: C,
          params: y,
          nextConfig: b,
          parsedUrl: A,
          isDraftMode: T,
          prerenderManifest: q,
          routerServerContext: P,
          isOnDemandRevalidate: S,
          revalidateOnlyGenerated: N,
          resolvedPathname: _,
          clientReferenceManifest: O,
          serverActionsManifest: k,
        } = w,
        H = (0, o.normalizeAppPath)(f),
        j = !!(q.dynamicRoutes[H] || q.routes[_]),
        I = async () => (
          (null == P ? void 0 : P.render404)
            ? await P.render404(e, t, A, !1)
            : t.end('This page could not be found'),
          null
        );
      if (j && !T) {
        let e = !!q.routes[_],
          t = q.dynamicRoutes[H];
        if (t && !1 === t.fallback && !e) {
          if (b.adapterPath) return await I();
          throw new v.NoFallbackError();
        }
      }
      let M = null;
      !j || g.isDev || T || (M = '/index' === (M = _) ? '/' : M);
      let U = !0 === g.isDev || !j,
        D = j && !U;
      k &&
        O &&
        (0, s.setManifestsSingleton)({ page: f, clientReferenceManifest: O, serverActionsManifest: k });
      let F = e.method || 'GET',
        K = (0, i.getTracer)(),
        L = K.getActiveScopeSpan(),
        $ = !!(null == P ? void 0 : P.isWrappedByNextServer),
        B = !!(0, n.getRequestMeta)(e, 'minimalMode'),
        G = (0, n.getRequestMeta)(e, 'incrementalCache') || (await g.getIncrementalCache(e, b, q, B));
      (null == G || G.resetRequestCache(), (globalThis.__incrementalCache = G));
      let V = {
          params: y,
          previewProps: q.preview,
          renderOpts: {
            experimental: {
              authInterrupts: !!b.experimental.authInterrupts,
              useCacheTimeout: b.experimental.useCacheTimeout,
            },
            cacheComponents: !!b.cacheComponents,
            validationLevel: b.experimental.instantInsights.validationLevel,
            supportsDynamicResponse: U,
            incrementalCache: G,
            hmrRefreshHash: (0, n.getRequestMeta)(e, 'hmrRefreshHash'),
            cacheLifeProfiles: b.cacheLife,
            staticPageGenerationTimeout: b.staticPageGenerationTimeout,
            waitUntil: a.waitUntil,
            onClose: (e) => {
              t.on('close', e);
            },
            onAfterTaskError: void 0,
            onInstrumentationRequestError: (t, r, a, n) => g.onRequestError(e, t, a, n, P),
          },
          sharedContext: { buildId: E, deploymentId: C },
        },
        X = new l.NodeNextRequest(e),
        W = new l.NodeNextResponse(t),
        z = d.NextRequestAdapter.fromNodeNextRequest(X, (0, d.signalFromNodeResponse)(t)),
        Z = async ({ previousCacheEntry: r }) => {
          try {
            if (!B && S && N && !r)
              return (
                (t.statusCode = 404),
                t.setHeader('x-nextjs-cache', 'REVALIDATED'),
                t.end('This page could not be found'),
                null
              );
            let n = await g.handle(z, V);
            e.fetchMetrics = V.renderOpts.fetchMetrics;
            let i = V.renderOpts.pendingWaitUntil;
            i && a.waitUntil && (a.waitUntil(i), (i = void 0));
            let s = V.renderOpts.collectedTags;
            if (!j) return (await (0, c.sendResponse)(X, W, n, i), null);
            {
              let e = await n.blob(),
                t = (0, h.toNodeOutgoingHttpHeaders)(n.headers);
              (s && (t[R.NEXT_CACHE_TAGS_HEADER] = s),
                !t['content-type'] && e.type && (t['content-type'] = e.type));
              let r =
                  void 0 !== V.renderOpts.collectedRevalidate &&
                  !(V.renderOpts.collectedRevalidate >= R.INFINITE_CACHE) &&
                  V.renderOpts.collectedRevalidate,
                a =
                  void 0 === V.renderOpts.collectedExpire || V.renderOpts.collectedExpire >= R.INFINITE_CACHE
                    ? !1 !== r && r > 0
                      ? b.expireTime
                      : void 0
                    : V.renderOpts.collectedExpire;
              return {
                value: {
                  kind: m.CachedRouteKind.APP_ROUTE,
                  status: n.status,
                  body: Buffer.from(await e.arrayBuffer()),
                  headers: t,
                },
                cacheControl: { revalidate: r, expire: a },
              };
            }
          } catch (t) {
            throw (
              (null == r ? void 0 : r.isStale) &&
                (await g.onRequestError(
                  e,
                  t,
                  {
                    routerKind: 'App Router',
                    routePath: f,
                    routeType: 'route',
                    revalidateReason: (0, p.getRevalidateReason)({
                      isStaticGeneration: D,
                      isOnDemandRevalidate: S,
                    }),
                  },
                  !1,
                  P,
                )),
              t
            );
          }
        },
        J = async (n, s) => {
          try {
            var o, l;
            let n = await g.handleResponse({
              req: e,
              nextConfig: b,
              cacheKey: M,
              routeKind: r.RouteKind.APP_ROUTE,
              isFallback: !1,
              prerenderManifest: q,
              isRoutePPREnabled: !1,
              isOnDemandRevalidate: S,
              revalidateOnlyGenerated: N,
              responseGenerator: Z,
              waitUntil: a.waitUntil,
              isMinimalMode: B,
            });
            if (!j) return;
            if ((null == n || null == (o = n.value) ? void 0 : o.kind) !== m.CachedRouteKind.APP_ROUTE)
              throw Object.defineProperty(
                Error(
                  `Invariant: app-route received invalid cache entry ${null == n || null == (l = n.value) ? void 0 : l.kind}`,
                ),
                '__NEXT_ERROR_CODE',
                { value: 'E701', enumerable: !1, configurable: !0 },
              );
            (B ||
              t.setHeader(
                'x-nextjs-cache',
                S ? 'REVALIDATED' : n.isMiss ? 'MISS' : n.isStale ? 'STALE' : 'HIT',
              ),
              T && t.setHeader('Cache-Control', 'private, no-cache, no-store, max-age=0, must-revalidate'));
            let i = (0, h.fromNodeOutgoingHttpHeaders)(n.value.headers);
            ((B && j) || i.delete(R.NEXT_CACHE_TAGS_HEADER),
              !n.cacheControl ||
                t.getHeader('Cache-Control') ||
                i.get('Cache-Control') ||
                i.set('Cache-Control', (0, x.getCacheControlHeader)(n.cacheControl)),
              await (0, c.sendResponse)(
                X,
                W,
                new Response(n.value.body, { headers: i, status: n.value.status || 200 }),
              ));
            return;
          } catch (t) {
            if (
              (t instanceof v.NoFallbackError ||
                (await g.onRequestError(
                  e,
                  t,
                  {
                    routerKind: 'App Router',
                    routePath: H,
                    routeType: 'route',
                    revalidateReason: (0, p.getRevalidateReason)({
                      isStaticGeneration: D,
                      isOnDemandRevalidate: S,
                    }),
                  },
                  !1,
                  P,
                )),
              j)
            )
              throw t;
            await (0, c.sendResponse)(X, W, new Response(null, { status: 500 }));
            return;
          } finally {
            (() => {
              if (!n) return;
              let e = t.statusCode;
              (n.setAttributes({ 'http.status_code': e, 'next.rsc': !1 }),
                e &&
                  e >= 500 &&
                  (n.setStatus({ code: i.SpanStatusCode.ERROR }),
                  n.setAttribute('error.type', e.toString())));
              let r = K.getRootSpanAttributes();
              if (!r) return;
              if (r.get('next.span_type') !== u.BaseServerSpan.handleRequest)
                return console.warn(
                  `Unexpected root span type '${r.get('next.span_type')}'. Please report this Next.js issue https://github.com/vercel/next.js`,
                );
              let a = r.get('next.route') || H,
                o = `${F} ${a}`;
              (n.setAttributes({ 'next.route': a, 'http.route': a, 'next.span_name': o }),
                n.updateName(o),
                s && s !== n && (s.setAttribute('http.route', a), s.updateName(o)));
            })();
          }
        };
      if ($ && L) await J(L, void 0);
      else {
        let t = K.getActiveScopeSpan();
        await K.withPropagatedContext(
          e.headers,
          () =>
            K.trace(
              u.BaseServerSpan.handleRequest,
              {
                spanName: `${F} ${f}`,
                kind: i.SpanKind.SERVER,
                attributes: { 'http.method': F, 'http.target': e.url },
              },
              (e) => J(e, t),
            ),
          void 0,
          !$,
        );
      }
    }
    e.s([
      'handler',
      0,
      C,
      'patchFetch',
      0,
      function () {
        return (0, a.patchFetch)({ workAsyncStorage: f, workUnitAsyncStorage: w });
      },
      'routeModule',
      0,
      g,
      'serverHooks',
      0,
      E,
      'workAsyncStorage',
      0,
      f,
      'workUnitAsyncStorage',
      0,
      w,
    ]);
  },
];

//# sourceMappingURL=%5Broot-of-the-server%5D__1au5tzl._.js.map
