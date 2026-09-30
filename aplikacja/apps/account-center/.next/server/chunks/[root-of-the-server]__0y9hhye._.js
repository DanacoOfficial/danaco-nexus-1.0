module.exports = [
  61724,
  (t, r, n) => {
    r.exports = t.x('next/dist/compiled/next-server/app-route-turbo.runtime.prod.js', () =>
      require('next/dist/compiled/next-server/app-route-turbo.runtime.prod.js'),
    );
  },
  10825,
  (t, r, n) => {
    r.exports = t.r(61724);
  },
  79399,
  (t) => {
    'use strict';
    let r, n, i, a;
    (t.s(
      [
        '$ZodAsyncError',
        () => tF,
        '$ZodEncodeError',
        () => tG,
        '$brand',
        () => tJ,
        '$constructor',
        () => tB,
        'NEVER',
        () => tL,
        'config',
        () => tK,
        'globalConfig',
        () => tW,
      ],
      89409,
    ),
      t.s(
        [
          'BIGINT_FORMAT_RANGES',
          () => te,
          'CONSTANT_CATCH',
          () => tC,
          'Class',
          () => tE,
          'NUMBER_FORMAT_RANGES',
          () => e8,
          'aborted',
          () => td,
          'allowsEval',
          () => eH,
          'assert',
          () => ew,
          'assertEqual',
          () => e$,
          'assertIs',
          () => eb,
          'assertNever',
          () => ex,
          'assertNotEqual',
          () => ey,
          'assignProp',
          () => eT,
          'attachSchema',
          () => tp,
          'base64ToUint8Array',
          () => tw,
          'base64urlToUint8Array',
          () => tk,
          'cached',
          () => eN,
          'captureStackTrace',
          () => eK,
          'cleanEnum',
          () => tx,
          'cleanRegex',
          () => eP,
          'clone',
          () => e2,
          'cloneDef',
          () => eV,
          'codePointLength',
          () => t$,
          'constantCatch',
          () => tZ,
          'createTransparentProxy',
          () => e3,
          'defineLazy',
          () => ez,
          'defineLazyInternal',
          () => tj,
          'derived',
          () => tz,
          'esc',
          () => eG,
          'escapeRegex',
          () => e6,
          'explicitlyAborted',
          () => tc,
          'extend',
          () => ti,
          'finalizeIssue',
          () => tv,
          'floatSafeRemainder',
          () => eA,
          'getElementAtPath',
          () => eB,
          'getEnumValues',
          () => eI,
          'getLengthableOrigin',
          () => ty,
          'getParsedType',
          () => e0,
          'getSizableOrigin',
          () => tg,
          'hexToUint8Array',
          () => tO,
          'hide',
          () => tD,
          'installLazyProp',
          () => tR,
          'isObject',
          () => eq,
          'isPlainObject',
          () => eX,
          'issue',
          () => tb,
          'joinValues',
          () => ek,
          'jsonStringifyReplacer',
          () => eS,
          'members',
          () => tP,
          'merge',
          () => ts,
          'mergeDefs',
          () => eM,
          'normalizeParams',
          () => e9,
          'nullish',
          () => eE,
          'numKeys',
          () => eQ,
          'objectClone',
          () => eU,
          'omit',
          () => tn,
          'optionalKeys',
          () => e5,
          'own',
          () => tA,
          'parsedType',
          () => t_,
          'partial',
          () => tu,
          'pick',
          () => tt,
          'prefixIssues',
          () => tf,
          'primitiveTypes',
          () => e1,
          'promiseAllObject',
          () => eJ,
          'propertyKeyTypes',
          () => e4,
          'randomString',
          () => eF,
          'rawShape',
          () => ej,
          'required',
          () => tl,
          'safeExtend',
          () => to,
          'shallowClone',
          () => eY,
          'slugify',
          () => eW,
          'stringifyPrimitive',
          () => e7,
          'toZod',
          () => e_,
          'uint8ArrayToBase64',
          () => tI,
          'uint8ArrayToBase64url',
          () => tS,
          'uint8ArrayToHex',
          () => tN,
          'unwrapMessage',
          () => tm,
        ],
        85914,
      ));
    var o,
      s,
      u,
      l = t.i(66680);
    function d(t, r, n) {
      let i = (0, l.randomBytes)(12),
        a = (0, l.createCipheriv)('aes-256-gcm', t, i);
      return (
        a.setAAD(Buffer.from(n, 'utf8')),
        [i, Buffer.concat([a.update(r, 'utf8'), a.final()]), a.getAuthTag()]
          .map((t) => t.toString('base64url'))
          .join('.')
      );
    }
    function c(t, r, n) {
      let [i, a, o] = r.split('.');
      if (!i || !a || !o) throw Error('Malformed sealed value');
      let s = (0, l.createDecipheriv)('aes-256-gcm', t, Buffer.from(i, 'base64url'));
      return (
        s.setAAD(Buffer.from(n, 'utf8')),
        s.setAuthTag(Buffer.from(o, 'base64url')),
        Buffer.concat([s.update(Buffer.from(a, 'base64url')), s.final()]).toString('utf8')
      );
    }
    function f(t = 32) {
      return (0, l.randomBytes)(t).toString('base64url');
    }
    function m(t) {
      return `nexus-web:session:${(0, l.createHash)('sha256').update(t).digest('base64url')}`;
    }
    class p extends Error {
      static code = 'ERR_JOSE_GENERIC';
      code = 'ERR_JOSE_GENERIC';
      constructor(t, r) {
        (super(t, r), (this.name = this.constructor.name), Error.captureStackTrace?.(this, this.constructor));
      }
    }
    class v extends p {
      static code = 'ERR_JWT_CLAIM_VALIDATION_FAILED';
      code = 'ERR_JWT_CLAIM_VALIDATION_FAILED';
      claim;
      reason;
      payload;
      constructor(t, r, n = 'unspecified', i = 'unspecified') {
        (super(t, { cause: { claim: n, reason: i, payload: r } }),
          (this.claim = n),
          (this.reason = i),
          (this.payload = r));
      }
    }
    class g extends p {
      static code = 'ERR_JWT_EXPIRED';
      code = 'ERR_JWT_EXPIRED';
      claim;
      reason;
      payload;
      constructor(t, r, n = 'unspecified', i = 'unspecified') {
        (super(t, { cause: { claim: n, reason: i, payload: r } }),
          (this.claim = n),
          (this.reason = i),
          (this.payload = r));
      }
    }
    class h extends p {
      static code = 'ERR_JOSE_ALG_NOT_ALLOWED';
      code = 'ERR_JOSE_ALG_NOT_ALLOWED';
    }
    class $ extends p {
      static code = 'ERR_JOSE_NOT_SUPPORTED';
      code = 'ERR_JOSE_NOT_SUPPORTED';
    }
    class y extends p {
      static code = 'ERR_JWS_INVALID';
      code = 'ERR_JWS_INVALID';
    }
    class _ extends p {
      static code = 'ERR_JWT_INVALID';
      code = 'ERR_JWT_INVALID';
    }
    class b extends p {
      static code = 'ERR_JWKS_INVALID';
      code = 'ERR_JWKS_INVALID';
    }
    class x extends p {
      static code = 'ERR_JWKS_NO_MATCHING_KEY';
      code = 'ERR_JWKS_NO_MATCHING_KEY';
      constructor(t = 'no applicable key found in the JSON Web Key Set', r) {
        super(t, r);
      }
    }
    class w extends p {
      [Symbol.asyncIterator] = async function* () {};
      static code = 'ERR_JWKS_MULTIPLE_MATCHING_KEYS';
      code = 'ERR_JWKS_MULTIPLE_MATCHING_KEYS';
      constructor(t = 'multiple matching keys found in the JSON Web Key Set', r) {
        super(t, r);
      }
    }
    class I extends p {
      static code = 'ERR_JWKS_TIMEOUT';
      code = 'ERR_JWKS_TIMEOUT';
      constructor(t = 'request timed out', r) {
        super(t, r);
      }
    }
    class k extends p {
      static code = 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED';
      code = 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED';
      constructor(t = 'signature verification failed', r) {
        super(t, r);
      }
    }
    let S = new TextEncoder(),
      O = new TextDecoder(),
      N = new TextDecoder('utf-8', { fatal: !0 }),
      E = /[^\x00-\x7f]/;
    function P(t) {
      if ('string' == typeof t && t.length >= 128) {
        if (E.test(t)) throw TypeError('non-ASCII string encountered in encode()');
        return S.encode(t);
      }
      let r = new Uint8Array(t.length);
      for (let n = 0; n < t.length; n++) {
        let i = t.charCodeAt(n);
        if (i > 127) throw TypeError('non-ASCII string encountered in encode()');
        r[n] = i;
      }
      return r;
    }
    function A(t) {
      try {
        return (function (t, r = !1) {
          if (Uint8Array.fromBase64)
            return Uint8Array.fromBase64(t, { alphabet: r ? 'base64url' : 'base64' });
          if (r) {
            if (t.includes('+') || t.includes('/')) throw TypeError('Invalid base64url');
            t = t.replace(/-/g, '+').replace(/_/g, '/');
          }
          let n = atob(t),
            i = new Uint8Array(n.length);
          for (let t = 0; t < n.length; t++) i[t] = n.charCodeAt(t);
          return i;
        })('string' == typeof t ? t : O.decode(t), !0);
      } catch (t) {
        throw TypeError('The input to be decoded is not correctly encoded.', { cause: t });
      }
    }
    function D(t) {
      if ('object' != typeof t || null === t || '[object Object]' !== Object.prototype.toString.call(t))
        return !1;
      let r = Object.getPrototypeOf(t);
      return null === r || null === Object.getPrototypeOf(r);
    }
    function z(t) {
      return D(t) && Array.isArray(t.keys) && Array.from(t.keys).every(D);
    }
    function U(t, r, n) {
      try {
        return A(t);
      } catch {
        throw new n(`Failed to base64url decode the ${r}`);
      }
    }
    let T = { __proto__: null, b64: !0 };
    async function j(t, n, i) {
      let a,
        o,
        { alg: s, secret: u } = t,
        l = 'decrypt' === i || 'sign' === i;
      if (u && n instanceof Uint8Array) return n;
      if (D(n)) {
        if (
          'string' !=
          typeof (a = (function (t) {
            let r = V(t);
            if (void 0 !== r.ext && 'boolean' != typeof r.ext)
              throw TypeError('"ext" (Extractable) Parameter must be a boolean');
            if (void 0 !== r.key_ops) {
              let t = r.key_ops,
                n = Array.isArray(t) ? [...t] : void 0;
              if (!n || n.some((t) => 'string' != typeof t) || new Set(n).size !== n.length)
                throw TypeError('"key_ops" (Key Operations) Parameter must be an array of unique strings');
              r.key_ops = n;
            }
            return r;
          })(n)).kty
        )
          throw L(s, n, u);
        if (
          !(u
            ? 'oct' === a.kty && 'string' == typeof a.k
            : 'oct' !== a.kty &&
              (l
                ? ('AKP' === a.kty && 'string' == typeof a.priv) || 'string' == typeof a.d
                : void 0 === a.d && void 0 === a.priv))
        )
          throw TypeError(
            u
              ? 'JSON Web Key for symmetric algorithms must have JWK "kty" (Key Type) equal to "oct" and the JWK "k" (Key Value) present'
              : `JSON Web Key for this operation must be a ${l ? 'private' : 'public'} JWK`,
          );
        if (
          (((t, r, n) => {
            let { alg: i } = t;
            if (void 0 !== r.use) {
              let t = 'sign' === n || 'verify' === n ? 'sig' : 'enc';
              if (r.use !== t)
                throw TypeError(`Invalid key for this operation, its "use" must be "${t}" when present`);
            }
            if (void 0 !== r.alg && r.alg !== i)
              throw TypeError(`Invalid key for this operation, its "alg" must be "${i}" when present`);
            if (Array.isArray(r.key_ops)) {
              let i = 'encrypt' === n || 'decrypt' === n ? t.ops?.[+('encrypt' !== n)] : n;
              if (i && !r.key_ops.includes(i))
                throw TypeError(
                  `Invalid key for this operation, its "key_ops" must include "${i}" when present`,
                );
            }
          })(t, a, i),
          'oct' === a.kty)
        )
          return A(a.k);
        if (!Object.isFrozen(n)) {
          let { key_ops: t } = n;
          (Array.isArray(t) && Object.freeze(t), Object.freeze(n));
        }
      } else {
        if (!Z(n)) throw L(s, n, u);
        let t = u ? 'secret' : l ? 'private' : 'public';
        if (n.type !== t && (u || ['secret', 'public', 'private'].includes(n.type)))
          throw TypeError(`${n[Symbol.toStringTag]} instances must be of type "${t}" for the ${s} algorithm`);
        if (C(n)) return n;
        if ('secret' === (o = n).type) return o.export();
      }
      let d = (r ||= new WeakMap()).get(n);
      if (d?.[s]) return d[s];
      if ((d || r.set(n, (d = {})), o && 'function' == typeof o.toCryptoKey)) {
        let r = 'public' === o.type,
          n = R[o.asymmetricKeyDetails?.namedCurve],
          i = t.resolve?.({ crv: n, asymmetricKeyType: o.asymmetricKeyType }) ?? t.subtle;
        return (d[s] = o.toCryptoKey(i, r, t.usages[+!r]));
      }
      return (((a ??= o.export({ format: 'jwk' })).alg = s), (d[s] = await B(t, a)));
    }
    let R = { __proto__: null, prime256v1: 'P-256', secp384r1: 'P-384', secp521r1: 'P-521' },
      C = (t) => {
        if (t?.[Symbol.toStringTag] === 'CryptoKey') return !0;
        try {
          return t instanceof CryptoKey;
        } catch {
          return !1;
        }
      },
      Z = (t) => C(t) || t?.[Symbol.toStringTag] === 'KeyObject';
    function L(t, r, n) {
      let i = ['CryptoKey', 'KeyObject', 'JSON Web Key'];
      return (
        n && i.push('Uint8Array'),
        TypeError(
          (function (t, r, ...n) {
            if (n.length > 2) {
              let r = n.pop();
              t += `one of type ${n.join(', ')}, or ${r}.`;
            } else 2 === n.length ? (t += `one of type ${n[0]} or ${n[1]}.`) : (t += `of type ${n[0]}.`);
            return (
              null == r
                ? (t += ` Received ${r}`)
                : 'function' == typeof r && r.name
                  ? (t += ` Received function ${r.name}`)
                  : 'object' == typeof r &&
                    null != r &&
                    r.constructor?.name &&
                    (t += ` Received an instance of ${r.constructor.name}`),
              t
            );
          })(`Key for the ${t} algorithm must be `, r, ...i),
        )
      );
    }
    let M = (t, r = 'algorithm.name') =>
      TypeError(`CryptoKey does not support this operation, its ${r} must be ${t}`);
    function V(t) {
      return { __proto__: null, ...t };
    }
    async function B(t, r, n) {
      if (!t.kty.includes(r.kty)) throw new $('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
      let i = t.resolve?.({ kty: r.kty, crv: r.crv }) ?? t.subtle,
        a = !!(r.d || r.priv),
        o = { ...r, ext: n ?? r.ext };
      return (
        'AKP' !== o.kty && delete o.alg,
        delete o.use,
        crypto.subtle.importKey('jwk', o, i, o.ext ?? !a, r.key_ops ?? t.usages[+!!a])
      );
    }
    async function J(t, r, n, i = !1) {
      return (
        t instanceof Uint8Array && (t = await crypto.subtle.importKey('raw', t, r, i, [n])),
        (function (t, r, n) {
          let i = t.algorithm;
          if (i.name !== r.name) throw M(r.name);
          if (r.hash && i.hash?.name !== r.hash) throw M(r.hash, 'algorithm.hash');
          if (r.namedCurve && i.namedCurve !== r.namedCurve) throw M(r.namedCurve, 'algorithm.namedCurve');
          if (void 0 !== r.length && i.length !== r.length) throw M(r.length, 'algorithm.length');
          if (n && !t.usages.includes(n))
            throw TypeError(`CryptoKey does not support this operation, its usages must include ${n}.`);
        })(t, r, n),
        t
      );
    }
    let F = [['verify'], ['sign']];
    function G(t) {
      let r = { name: 'HMAC', hash: `SHA-${t}` };
      return { kty: ['oct'], secret: !0, subtle: r, signing: r, usages: F };
    }
    function W(t, r) {
      let n = { name: r ? 'RSA-PSS' : 'RSASSA-PKCS1-v1_5', hash: `SHA-${t}` };
      return {
        kty: ['RSA'],
        subtle: n,
        signing: r ? { ...n, saltLength: r } : n,
        usages: F,
        minRsaBits: 2048,
      };
    }
    function K(t, r) {
      return {
        kty: ['EC'],
        crv: t,
        subtle: { name: 'ECDSA', namedCurve: t },
        signing: { name: 'ECDSA', hash: `SHA-${r}` },
        usages: F,
      };
    }
    function q() {
      let t = { name: 'Ed25519' };
      return { kty: ['OKP'], crv: 'Ed25519', subtle: t, signing: t, usages: F };
    }
    function H(t) {
      let r = { name: `ML-DSA-${t}` };
      return { kty: ['AKP'], subtle: r, signing: r, usages: F };
    }
    let X = (function (t) {
      let r = { __proto__: null };
      for (let n in t) r[n] = { ...t[n], alg: n };
      return r;
    })({
      HS256: G(256),
      HS384: G(384),
      HS512: G(512),
      RS256: W(256),
      RS384: W(384),
      RS512: W(512),
      PS256: W(256, 32),
      PS384: W(384, 48),
      PS512: W(512, 64),
      ES256: K('P-256', 256),
      ES384: K('P-384', 384),
      ES512: K('P-521', 512),
      EdDSA: q(),
      Ed25519: q(),
      'ML-DSA-44': H(44),
      'ML-DSA-65': H(65),
      'ML-DSA-87': H(87),
    });
    async function Y(t, r, n) {
      let i = t.get(r) || t.set(r, {}).get(r),
        { alg: a } = n;
      if (void 0 === i[a]) {
        let t = B(n, r, !0)
          .then((t) => {
            if ('public' !== t.type) throw new b('JSON Web Key Set members must be public keys');
            return ((i[a] = t), t);
          })
          .catch((r) => {
            throw (i[a] === t && delete i[a], r);
          });
        i[a] = t;
      }
      return i[a];
    }
    function Q(t) {
      let r;
      try {
        r = structuredClone(t);
      } catch {}
      if (!z(r)) throw new b('JSON Web Key Set malformed');
      let n = r.keys.map((t) => {
          let r = V(t);
          return (Array.isArray(r.key_ops) && (r.key_ops = [...r.key_ops]), r);
        }),
        i = new WeakMap();
      return Object.defineProperty(
        async (t, a) => {
          let { alg: o, kid: s } = { ...t, ...a?.header },
            u = 'string' == typeof o ? X[o] : void 0;
          if (!u || u.secret) throw new $('Unsupported "alg" value for a JSON Web Key Set');
          let l = r.keys.filter((t, r) =>
              (function (t, r, n, i) {
                let { kty: a, key_ops: o, ext: s, kid: u, alg: l, use: d, crv: c } = t;
                return (
                  (void 0 === s || 'boolean' == typeof s) &&
                  (void 0 === o ||
                    (Array.isArray(o) &&
                      o.every((t, r) => 'string' == typeof t && o.indexOf(t) === r) &&
                      o.includes('verify'))) &&
                  r.kty.includes(a) &&
                  (void 0 === i || ('string' == typeof i && i === u)) &&
                  (void 0 === l ? 'AKP' !== a : n === l) &&
                  (void 0 === d || 'sig' === d) &&
                  (!r.crv || c === r.crv)
                );
              })(n[r], u, o, s),
            ),
            { 0: d, length: c } = l;
          if (!c) throw new x();
          if (1 !== c) {
            let t = new w();
            throw (
              (t[Symbol.asyncIterator] = async function* () {
                for (let t of l)
                  try {
                    yield await Y(i, t, u);
                  } catch {}
              }),
              t
            );
          }
          return Y(i, d, u);
        },
        'jwks',
        { value: () => structuredClone(r) },
      );
    }
    (typeof navigator > 'u' || !navigator.userAgent?.startsWith?.('Mozilla/5.0 ')) && (n = 'jose/v6.2.12');
    let ee = Symbol();
    async function et(t, r, n, i = fetch) {
      let a = await i(t, { method: 'GET', signal: n, redirect: 'manual', headers: r }).catch((t) => {
        throw 'TimeoutError' === t.name ? new I() : t;
      });
      if (200 !== a.status) throw new p('Expected 200 OK from the JSON Web Key Set HTTP response');
      try {
        return await a.json();
      } catch {
        throw new p('Failed to parse the JSON Web Key Set HTTP response as JSON');
      }
    }
    let er = Symbol();
    function en(t, r) {
      return Number.isFinite(t) && Date.now() < t + r;
    }
    function ei(t, r, n) {
      if (Number.isNaN(t)) throw TypeError(`"${n}" option must not be NaN`);
      return 'number' == typeof t ? t : r;
    }
    function ea(t) {
      try {
        return P(t);
      } catch {
        throw new y('JWS Compact Serialization payload must use only ASCII characters');
      }
    }
    async function eo(t, r, n, i, a) {
      let { protected: o, header: s, payload: u } = t,
        l =
          a ??
          (void 0 === o
            ? {}
            : (function (t, r, n) {
                let i;
                try {
                  i = JSON.parse(N.decode(A(t)));
                } catch {
                  throw new r(n);
                }
                if (!D(i)) throw new r(n);
                return i;
              })(o, y, 'JWS Protected Header is invalid'));
      if (
        !(function (...t) {
          let r = new Set();
          for (let n of t)
            if (n)
              for (let t of Object.keys(n)) {
                if (r.has(t)) return !1;
                r.add(t);
              }
          return !0;
        })(l, s)
      )
        throw new y('JWS Protected and JWS Unprotected Header Parameter names must be disjoint');
      let d = { ...l, ...s },
        c = (function (t, r) {
          if (r.includes('b64')) {
            let r = t.b64;
            if ('boolean' != typeof r)
              throw new y('The "b64" (base64url-encode payload) Header Parameter must be a boolean');
            return r;
          }
          return !0;
        })(
          l,
          (function (t, r, n, i, a) {
            if (void 0 !== a.crit && i?.crit === void 0)
              throw new t('"crit" (Critical) Header Parameter MUST be integrity protected');
            if (!i || void 0 === i.crit) return [];
            if (
              !Array.isArray(i.crit) ||
              0 === i.crit.length ||
              i.crit.some((t) => 'string' != typeof t || 0 === t.length)
            )
              throw new t(
                '"crit" (Critical) Header Parameter MUST be an array of non-empty strings when present',
              );
            let o = void 0 === n ? r : { __proto__: null, ...n, ...r };
            for (let r of i.crit) {
              if (!(r in o)) throw new $(`Extension Header Parameter "${r}" is not recognized`);
              if (!Object.hasOwn(a, r) || void 0 === a[r])
                throw new t(`Extension Header Parameter "${r}" is missing`);
              if (o[r] && (!Object.hasOwn(i, r) || void 0 === i[r]))
                throw new t(`Extension Header Parameter "${r}" MUST be integrity protected`);
            }
            return i.crit;
          })(y, T, r[1], l, d),
        ),
        { alg: f } = d;
      if ('string' != typeof f || !f)
        throw new y('JWS "alg" (Algorithm) Header Parameter missing or invalid');
      if (r[0] && !r[0].has(f)) throw new h('"alg" (Algorithm) Header Parameter value not allowed');
      if (c) {
        if ('string' != typeof u) throw new y('JWS Payload must be a string');
      } else if ('string' != typeof u && !(u instanceof Uint8Array))
        throw new y('JWS Payload must be a string or an Uint8Array instance');
      let m = c || 'string' != typeof u ? u : i(u),
        p = !1;
      'function' == typeof n && ((n = await n(l, t)), (p = !0));
      let v = (function (t) {
          let r = 'string' == typeof t ? X[t] : void 0;
          if (!r) throw new $(`alg ${t} is not supported either by JOSE or your javascript runtime`);
          return r;
        })(f),
        g = (function (...t) {
          let r = new Uint8Array(t.reduce((t, { length: r }) => t + r, 0)),
            n = 0;
          for (let i of t) (r.set(i, n), (n += i.length));
          return r;
        })(
          void 0 !== o ? P(o) : new Uint8Array(),
          P('.'),
          'string' == typeof m
            ? (r[2] ??= (function (t, r, n) {
                try {
                  return P(t);
                } catch {
                  throw new n(`The ${r} is not a valid base64url string`);
                }
              })(m, 'payload', y))
            : m,
        ),
        _ = U(t.signature, 'signature', y),
        b = await j(v, n, 'verify'),
        x = await J(b, v.subtle, 'verify');
      v.minRsaBits &&
        (function (t, r) {
          let { modulusLength: n } = r.algorithm;
          if ('number' != typeof n || n < 2048)
            throw TypeError(`${t} requires key modulusLength to be 2048 bits or larger`);
        })(v.alg, x);
      let w = !1;
      try {
        w = await crypto.subtle.verify(v.signing, x, _, g);
      } catch {}
      if (!w) throw new k();
      let I = { payload: 'string' == typeof m ? U(m, 'payload', y) : m };
      return (
        void 0 !== o && (I.protectedHeader = l),
        void 0 !== s && (I.unprotectedHeader = s),
        p ? [{ ...I, key: b }, c] : [I, c]
      );
    }
    async function es(t, r, n) {
      if ((t instanceof Uint8Array && (t = O.decode(t)), 'string' != typeof t))
        throw new y('Compact JWS must be a string or Uint8Array');
      let { 0: i, 1: a, 2: o, length: s } = t.split('.');
      if (3 !== s) throw new y('Invalid Compact JWS');
      return eo({ payload: a, protected: i, signature: o }, r, n, ea);
    }
    let eu = { s: 1, m: 60, h: 3600, d: 86400, w: 604800, y: 0x1e187e0 },
      el =
        /^(\+|\-)? ?(\d+|\d+\.\d+) ?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)(?: (ago|from now))?$/i,
      ed = 'check_failed';
    function ec() {
      throw TypeError('Invalid time period format');
    }
    function ef(t) {
      'string' != typeof t && ec();
      let r = el.exec(t);
      (!r || (r[4] && r[1])) && ec();
      let n = Math.round(parseFloat(r[2]) * eu[r[3][0].toLowerCase()]);
      return (Number.isFinite(n) || ec(), '-' === r[1] || 'ago' === r[4] ? -n : n);
    }
    function em(t, r) {
      if (!Number.isFinite(r)) throw TypeError(`Invalid ${t} input`);
      return r;
    }
    let ep = (t) => {
      let r = t.toLowerCase();
      return t.includes('/') ? r : `application/${r}`;
    };
    function ev(t, r, n = !1) {
      let i = t[r];
      if (!(void 0 === i && !n)) {
        if ('number' != typeof i) throw new v(`"${r}" claim must be a number`, t, r, 'invalid');
        return i;
      }
    }
    function eg(t, r) {
      throw new v(`unexpected "${r}" claim value`, t, r, ed);
    }
    async function eh(t, r, n) {
      let [i, a] = await es(
        t,
        [
          n &&
            (function (t, r) {
              if (void 0 !== r && (!Array.isArray(r) || r.some((t) => 'string' != typeof t)))
                throw TypeError(`"${t}" option must be an array of strings`);
              return void 0 === r ? void 0 : new Set(r);
            })('algorithms', n.algorithms),
          n?.crit,
        ],
        r,
      );
      if (!a) throw new _('JWTs MUST NOT use unencoded payload');
      let o = (function (t, r, n = {}) {
        let i, a, o;
        try {
          i = JSON.parse(N.decode(r));
        } catch {}
        if (!D(i)) throw new _('JWT Claims Set must be a top-level JSON object');
        let { typ: s } = n;
        if (void 0 !== s && ('string' != typeof t.typ || ep(t.typ) !== ep(s)))
          throw new v('unexpected "typ" JWT header value', i, 'typ', ed);
        let { requiredClaims: u = [], issuer: l, subject: d, audience: c, maxTokenAge: f } = n,
          m = [...u];
        for (let t of (void 0 !== f && m.push('iat'),
        void 0 !== c && m.push('aud'),
        void 0 !== d && m.push('sub'),
        void 0 !== l && m.push('iss'),
        new Set(m.reverse())))
          if (!Object.hasOwn(i, t)) throw new v(`missing required "${t}" claim`, i, t, 'missing');
        (void 0 === l || (Array.isArray(l) ? l : [l]).includes(i.iss) || eg(i, 'iss'),
          void 0 !== d && i.sub !== d && eg(i, 'sub'),
          void 0 === c ||
            ((a = i.aud),
            (o = 'string' == typeof c ? [c] : c),
            'string' == typeof a ? o.includes(a) : !!Array.isArray(a) && o.some((t) => a.includes(t))) ||
            eg(i, 'aud'));
        let { clockTolerance: p } = n,
          h = 0;
        if ('string' == typeof p) h = ef(p);
        else if (void 0 !== p) {
          if ('number' != typeof p) throw TypeError('Invalid clockTolerance option type');
          h = p;
        }
        em('clockTolerance option', h);
        let { currentDate: $ } = n,
          y = em('currentDate option', Math.floor((void 0 === $ ? new Date() : $).getTime() / 1e3)),
          b = ev(i, 'iat', void 0 !== f),
          x = ev(i, 'nbf');
        if (void 0 !== x && x > y + h) throw new v('"nbf" claim timestamp check failed', i, 'nbf', ed);
        let w = ev(i, 'exp');
        if (void 0 !== w && w <= y - h) throw new g('"exp" claim timestamp check failed', i, 'exp', ed);
        if (void 0 !== f) {
          let t = y - b;
          if (t - h > em('maxTokenAge option', 'number' == typeof f ? f : ef(f)))
            throw new g('"iat" claim timestamp check failed (too far in the past)', i, 'iat', ed);
          if (t < -h)
            throw new v('"iat" claim timestamp check failed (it should be in the past)', i, 'iat', ed);
        }
        return i;
      })(i.protectedHeader, i.payload, n);
      return { ...i, payload: o };
    }
    function e$(t) {
      return t;
    }
    function ey(t) {
      return t;
    }
    function e_() {
      return (t) => t;
    }
    function eb(t) {}
    function ex(t) {
      throw Error('Unexpected value in exhaustive check');
    }
    function ew(t) {}
    function eI(t) {
      let r = Object.values(t).filter((t) => 'number' == typeof t);
      return Object.entries(t)
        .filter(([t, n]) => -1 === r.indexOf(+t))
        .map(([t, r]) => r);
    }
    function ek(t, r = '|') {
      return t.map((t) => e7(t)).join(r);
    }
    function eS(t, r) {
      return 'bigint' == typeof r ? r.toString() : r;
    }
    (t.s([], 66242), t.i(66242), t.s([], 67930), t.i(67930));
    class eO {
      constructor(t) {
        ((this._getter = t), (this._value = void 0));
      }
      get value() {
        let t = this._getter;
        return (void 0 !== t && ((this._value = t()), (this._getter = void 0)), this._value);
      }
    }
    function eN(t) {
      return new eO(t);
    }
    function eE(t) {
      return null == t;
    }
    function eP(t) {
      let r = +!!t.startsWith('^'),
        n = t.endsWith('$') ? t.length - 1 : t.length;
      return t.slice(r, n);
    }
    function eA(t, r) {
      let n = t / r,
        i = Math.round(n),
        a = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
      return Math.abs(n - i) < a ? 0 : n - i;
    }
    let eD = Symbol('evaluating');
    function ez(t, r, n) {
      let i;
      Object.defineProperty(t, r, {
        get() {
          if (i !== eD) return (void 0 === i && ((i = eD), (i = n())), i);
        },
        set(n) {
          Object.defineProperty(t, r, { value: n });
        },
        configurable: !0,
      });
    }
    function eU(t) {
      return Object.create(Object.getPrototypeOf(t), Object.getOwnPropertyDescriptors(t));
    }
    function eT(t, r, n) {
      Object.defineProperty(t, r, { value: n, writable: !0, enumerable: !0, configurable: !0 });
    }
    function ej(t) {
      let r = Object.getOwnPropertyDescriptor(t, 'shape');
      return r?.get ? r.get.raw : r?.value;
    }
    function eR(t) {
      return ej(t._zod.def) ?? t._zod.def.shape;
    }
    function eC(t, r, n) {
      Object.defineProperty(t, r, {
        get() {
          let t = n();
          return (eT(this, r, t), t);
        },
        enumerable: !0,
        configurable: !0,
      });
    }
    function eZ(t, r, n) {
      r in t ? eT(t, r, n) : (t[r] = n);
    }
    function eL(t, r, n, i) {
      let a = eR(r);
      for (let o of n) {
        let n = Object.getOwnPropertyDescriptor(a, o);
        n.enumerable &&
          (n.get
            ? eC(t, o, () => {
                let t = r._zod.def.shape[o];
                return i ? i(t, o) : t;
              })
            : eZ(t, o, i ? i(n.value, o) : n.value));
      }
    }
    function eM(...t) {
      let r = {};
      for (let n of t) Object.assign(r, Object.getOwnPropertyDescriptors(n));
      return Object.defineProperties({}, r);
    }
    function eV(t) {
      return eM(t._zod.def);
    }
    function eB(t, r) {
      return r ? r.reduce((t, r) => t?.[r], t) : t;
    }
    function eJ(t) {
      let r = Object.keys(t);
      return Promise.all(r.map((r) => t[r])).then((t) => {
        let n = {};
        for (let i = 0; i < r.length; i++) n[r[i]] = t[i];
        return n;
      });
    }
    function eF(t = 10) {
      let r = 'abcdefghijklmnopqrstuvwxyz',
        n = '';
      for (let i = 0; i < t; i++) n += r[Math.floor(Math.random() * r.length)];
      return n;
    }
    function eG(t) {
      return JSON.stringify(t);
    }
    function eW(t) {
      return t
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
    }
    let eK = 'captureStackTrace' in Error ? Error.captureStackTrace : (...t) => {};
    function eq(t) {
      return 'object' == typeof t && null !== t && !Array.isArray(t);
    }
    let eH = eN(() => {
      if (tW.jitless || ('u' > typeof navigator && navigator?.userAgent?.includes('Cloudflare'))) return !1;
      try {
        return (Function(''), !0);
      } catch (t) {
        return !1;
      }
    });
    function eX(t) {
      if (!1 === eq(t)) return !1;
      let r = t.constructor;
      if (void 0 === r || 'function' != typeof r) return !0;
      let n = r.prototype;
      return !1 !== eq(n) && !1 !== Object.prototype.hasOwnProperty.call(n, 'isPrototypeOf');
    }
    function eY(t) {
      return eX(t)
        ? { ...t }
        : Array.isArray(t)
          ? [...t]
          : t instanceof Map
            ? new Map(t)
            : t instanceof Set
              ? new Set(t)
              : t;
    }
    function eQ(t) {
      let r = 0;
      for (let n in t) Object.prototype.hasOwnProperty.call(t, n) && r++;
      return r;
    }
    let e0 = (t) => {
        let r = typeof t;
        switch (r) {
          case 'undefined':
            return 'undefined';
          case 'string':
            return 'string';
          case 'number':
            return Number.isNaN(t) ? 'nan' : 'number';
          case 'boolean':
            return 'boolean';
          case 'function':
            return 'function';
          case 'bigint':
            return 'bigint';
          case 'symbol':
            return 'symbol';
          case 'object':
            if (Array.isArray(t)) return 'array';
            if (null === t) return 'null';
            if (t.then && 'function' == typeof t.then && t.catch && 'function' == typeof t.catch)
              return 'promise';
            if ('u' > typeof Map && t instanceof Map) return 'map';
            if ('u' > typeof Set && t instanceof Set) return 'set';
            if ('u' > typeof Date && t instanceof Date) return 'date';
            if ('u' > typeof File && t instanceof File) return 'file';
            return 'object';
          default:
            throw Error(`Unknown data type: ${r}`);
        }
      },
      e4 = new Set(['string', 'number', 'symbol']),
      e1 = new Set(['string', 'number', 'bigint', 'boolean', 'symbol', 'undefined']);
    function e6(t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    function e2(t, r, n) {
      let i = new t._zod.constr(r ?? t._zod.def);
      return ((!r || n?.parent) && (i._zod.parent = t), i);
    }
    function e9(t) {
      if (!t) return {};
      if ('string' == typeof t) return { error: () => t };
      if (t?.message !== void 0) {
        if (t?.error !== void 0) throw Error('Cannot specify both `message` and `error` params');
        t.error = t.message;
      }
      return (delete t.message, 'string' == typeof t.error) ? { ...t, error: () => t.error } : t;
    }
    function e3(t) {
      let r;
      return new Proxy(
        {},
        {
          get: (n, i, a) => (r ?? (r = t()), Reflect.get(r, i, a)),
          set: (n, i, a, o) => (r ?? (r = t()), Reflect.set(r, i, a, o)),
          has: (n, i) => (r ?? (r = t()), Reflect.has(r, i)),
          deleteProperty: (n, i) => (r ?? (r = t()), Reflect.deleteProperty(r, i)),
          ownKeys: (n) => (r ?? (r = t()), Reflect.ownKeys(r)),
          getOwnPropertyDescriptor: (n, i) => (r ?? (r = t()), Reflect.getOwnPropertyDescriptor(r, i)),
          defineProperty: (n, i, a) => (r ?? (r = t()), Reflect.defineProperty(r, i, a)),
        },
      );
    }
    function e7(t) {
      return 'bigint' == typeof t ? t.toString() + 'n' : 'string' == typeof t ? `"${t}"` : `${t}`;
    }
    function e5(t) {
      return Object.keys(t).filter((r) => void 0 !== t[r]._zod.optin && 'optional' === t[r]._zod.optout);
    }
    let e8 = {
        safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
        int32: [-0x80000000, 0x7fffffff],
        uint32: [0, 0xffffffff],
        float32: [-34028234663852886e22, 34028234663852886e22],
        float64: [-Number.MAX_VALUE, Number.MAX_VALUE],
      },
      te = {
        int64: [BigInt('-9223372036854775808'), BigInt('9223372036854775807')],
        uint64: [BigInt(0), BigInt('18446744073709551615')],
      };
    function tt(t, r) {
      let n = t._zod.def,
        i = n.checks;
      if (i && i.length > 0) throw Error('.pick() cannot be used on object schemas containing refinements');
      let a = {};
      return (eL(a, t, tr(t, r)), e2(t, eM(n, { shape: a, checks: [] })));
    }
    function tr(t, r) {
      let n = eR(t),
        i = [];
      for (let t of Reflect.ownKeys(r)) {
        if (!Object.getOwnPropertyDescriptor(n, t)?.enumerable)
          throw Error(`Unrecognized key: "${String(t)}"`);
        r[t] && i.push(t);
      }
      return i;
    }
    function tn(t, r) {
      let n = t._zod.def,
        i = n.checks;
      if (i && i.length > 0) throw Error('.omit() cannot be used on object schemas containing refinements');
      let a = new Set(tr(t, r)),
        o = {};
      return (
        eL(
          o,
          t,
          Reflect.ownKeys(eR(t)).filter((t) => !a.has(t)),
        ),
        e2(t, eM(n, { shape: o, checks: [] }))
      );
    }
    function ti(t, r) {
      if (!eX(r)) throw Error('Invalid input to extend: expected a plain object');
      let n = t._zod.def.checks;
      if (n && n.length > 0) {
        let n = eR(t);
        for (let t of Reflect.ownKeys(r))
          if (void 0 !== Object.getOwnPropertyDescriptor(n, t))
            throw Error(
              'Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.',
            );
      }
      return e2(t, eM(t._zod.def, { shape: ta(t, r) }));
    }
    function ta(t, r) {
      let n = {};
      eL(n, t, Reflect.ownKeys(eR(t)));
      for (let t of Reflect.ownKeys(r)) {
        let i = Object.getOwnPropertyDescriptor(r, t);
        i.enumerable && (i.get ? eC(n, t, () => r[t]) : eZ(n, t, i.value));
      }
      return n;
    }
    function to(t, r) {
      if (!eX(r)) throw Error('Invalid input to safeExtend: expected a plain object');
      return e2(t, eM(t._zod.def, { shape: ta(t, r) }));
    }
    function ts(t, r) {
      if (!r?._zod?.def)
        throw Error(
          'Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.',
        );
      if (t._zod.def.checks?.length)
        throw Error(
          '.merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.',
        );
      let n = {};
      (eL(n, t, Reflect.ownKeys(eR(t))), eL(n, r, Reflect.ownKeys(eR(r))));
      let i = eM(t._zod.def, {
        shape: n,
        get catchall() {
          return r._zod.def.catchall;
        },
        checks: r._zod.def.checks ?? [],
      });
      return e2(t, i);
    }
    function tu(t, r, n, i = 'partial') {
      let a = r._zod.def.checks;
      if (a && a.length > 0) throw Error(`.${i}() cannot be used on object schemas containing refinements`);
      let o = n ? new Set(tr(r, n)) : void 0,
        s = {};
      return (
        eL(
          s,
          r,
          Reflect.ownKeys(eR(r)),
          t && ((r, n) => (o && !o.has(n) ? r : new t({ type: 'optional', innerType: r }))),
        ),
        e2(r, eM(r._zod.def, { shape: s, checks: [] }))
      );
    }
    function tl(t, r, n) {
      let i = n ? new Set(tr(r, n)) : void 0,
        a = {};
      return (
        eL(a, r, Reflect.ownKeys(eR(r)), (r, n) =>
          i && !i.has(n) ? r : new t({ type: 'nonoptional', innerType: r }),
        ),
        e2(r, eM(r._zod.def, { shape: a }))
      );
    }
    function td(t, r = 0) {
      if (!0 === t.aborted) return !0;
      for (let n = r; n < t.issues.length; n++) if (t.issues[n]?.continue !== !0) return !0;
      return !1;
    }
    function tc(t, r = 0) {
      if (!0 === t.aborted) return !0;
      for (let n = r; n < t.issues.length; n++) if (t.issues[n]?.continue === !1) return !0;
      return !1;
    }
    function tf(t, r) {
      return r.map((r) => (r.path ?? (r.path = []), r.path.unshift(t), r));
    }
    function tm(t) {
      return 'string' == typeof t ? t : t?.message;
    }
    function tp(t, r, n) {
      var i;
      for (let a = r; a < t.length; a++) (i = t[a]).schema ?? (i.schema = n);
    }
    function tv(t, r, n) {
      let i = t.inst?._zod?.traits;
      i?.has('$ZodType') && (i.has('$ZodCheck') ? (t.schema ?? (t.schema = t.inst)) : (t.schema = t.inst));
      let a = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0,
        o = t.message
          ? t.message
          : (tm(t.inst?._zod.def?.error?.(t)) ??
            tm(a?.(t)) ??
            tm(r?.error?.(t)) ??
            tm(n.customError?.(t)) ??
            tm(n.localeError?.(t)) ??
            'Invalid input'),
        s = {};
      for (let r of Object.keys(t))
        'inst' !== r &&
          'schema' !== r &&
          'continue' !== r &&
          'input' !== r &&
          '__proto__' !== r &&
          (s[r] = t[r]);
      return (s.path ?? (s.path = []), (s.message = o), r?.reportInput && (s.input = t.input), s);
    }
    function tg(t) {
      return t instanceof Set ? 'set' : t instanceof Map ? 'map' : t instanceof File ? 'file' : 'unknown';
    }
    let th = /[\uD800-\uDBFF]/;
    function t$(t) {
      let r = t.length;
      if (!th.test(t)) return r;
      let n = r;
      for (let i = 0; i < r - 1; i++)
        (64512 & t.charCodeAt(i)) == 55296 && (64512 & t.charCodeAt(i + 1)) == 56320 && (n--, i++);
      return n;
    }
    function ty(t) {
      return Array.isArray(t) ? 'array' : 'string' == typeof t ? 'string' : 'unknown';
    }
    function t_(t) {
      let r = typeof t;
      switch (r) {
        case 'number':
          return Number.isNaN(t) ? 'nan' : 'number';
        case 'object':
          if (null === t) return 'null';
          if (Array.isArray(t)) return 'array';
          if (t && Object.getPrototypeOf(t) !== Object.prototype && 'constructor' in t && t.constructor)
            return t.constructor.name;
      }
      return r;
    }
    function tb(...t) {
      let [r, n, i] = t;
      return 'string' == typeof r ? { message: r, code: 'custom', input: n, inst: i } : { ...r };
    }
    function tx(t) {
      return Object.entries(t)
        .filter(([t, r]) => Number.isNaN(Number.parseInt(t, 10)))
        .map((t) => t[1]);
    }
    function tw(t) {
      let r = atob(t),
        n = new Uint8Array(r.length);
      for (let t = 0; t < r.length; t++) n[t] = r.charCodeAt(t);
      return n;
    }
    function tI(t) {
      let r = '';
      for (let n = 0; n < t.length; n++) r += String.fromCharCode(t[n]);
      return btoa(r);
    }
    function tk(t) {
      let r = t.replace(/-/g, '+').replace(/_/g, '/'),
        n = '='.repeat((4 - (r.length % 4)) % 4);
      return tw(r + n);
    }
    function tS(t) {
      return tI(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
    }
    function tO(t) {
      let r = t.replace(/^0x/, '');
      if (r.length % 2 != 0) throw Error('Invalid hex string length');
      let n = new Uint8Array(r.length / 2);
      for (let t = 0; t < r.length; t += 2) n[t / 2] = Number.parseInt(r.slice(t, t + 2), 16);
      return n;
    }
    function tN(t) {
      return Array.from(t)
        .map((t) => t.toString(16).padStart(2, '0'))
        .join('');
    }
    class tE {
      constructor(...t) {}
    }
    function tP(t, r) {
      for (let n in r) {
        let i = Object.getOwnPropertyDescriptor(r, n);
        i.get
          ? Object.defineProperty(t, n, { ...i, enumerable: !1 })
          : (function (t, r, n) {
              Object.defineProperty(t, r, {
                configurable: !0,
                get() {
                  return this == null ? n : tA(this, r, n.bind(this));
                },
                set(t) {
                  tA(this, r, t);
                },
              });
            })(t, n, i.value);
      }
    }
    function tA(t, r, n, i = !0) {
      return (Object.defineProperty(t, r, { configurable: !0, writable: !0, enumerable: i, value: n }), n);
    }
    function tD(t, r, n) {
      return tA(t, r, n, !1);
    }
    function tz(t, r) {
      for (let n in t) {
        let i = t[n];
        Object.defineProperty(r, n, {
          configurable: !0,
          enumerable: !0,
          get() {
            return tA(this, n, i(this));
          },
          set(t) {
            tA(this, n, t);
          },
        });
      }
      return r;
    }
    let tU = !1,
      tT = {
        configurable: !0,
        get() {
          tU = !0;
        },
      };
    function tj(t, r, n) {
      let a = Object.getPrototypeOf(t._zod);
      if (r in a && i !== t._zod) {
        i = void 0;
        return;
      }
      ((i = t._zod),
        Object.defineProperty(a, r, {
          configurable: !0,
          get() {
            Object.defineProperty(this, r, tT);
            let t = tU;
            tU = !1;
            try {
              let i = n(this);
              return (
                tU
                  ? delete this[r]
                  : Object.defineProperty(this, r, { configurable: !0, writable: !0, value: i }),
                (tU = tU || t),
                i
              );
            } catch (n) {
              throw (delete this[r], (tU = tU || t), n);
            }
          },
          set(t) {
            Object.defineProperty(this, r, { configurable: !0, writable: !0, value: t });
          },
        }));
    }
    function tR(t, r, n, i) {
      let a,
        o = r in (a = Object.getPrototypeOf(t)) ? void 0 : a;
      o &&
        Object.defineProperty(o, r, {
          configurable: !0,
          get() {
            let t = { configurable: !0, writable: !0, enumerable: i, value: void 0 };
            return (
              Object.defineProperty(this, r, t),
              (t.value = n(this)),
              Object.defineProperty(this, r, t),
              t.value
            );
          },
          set(t) {
            Object.defineProperty(this, r, { configurable: !0, writable: !0, enumerable: i, value: t });
          },
        });
    }
    let tC = '~constantCatch';
    function tZ(t) {
      let r = () => t;
      return ((r[tC] = !0), r);
    }
    let tL = Object.freeze({ status: 'aborted' }),
      tM = { value: void 0, enumerable: !1 },
      tV = 'captureStackTrace' in Error ? Error : null;
    function tB(t, r, n, i) {
      function a(t) {
        ((this.def = t), (this.constr = d), (this.traits = new Set()));
      }
      a.prototype = {};
      let o = n && new WeakSet();
      function s(i, s) {
        if (i._zod) {
          if (i._zod.traits.has(t)) return;
        } else {
          tM.value = new a(s);
          try {
            Object.defineProperty(i, '_zod', tM);
          } finally {
            tM.value = void 0;
          }
        }
        if ((i._zod.traits.add(t), r(i, s), o)) {
          let t = Object.getPrototypeOf(i),
            r = i._zod.constr.prototype,
            a = t;
          for (; a && a !== r;) a = Object.getPrototypeOf(a);
          let s = a ?? t;
          o.has(s) || (o.add(s), tP(s, n));
        }
        let u = d.prototype;
        for (let t in u) Object.prototype.hasOwnProperty.call(u, t) && (t in i || (i[t] = u[t].bind(i)));
      }
      let u = i?.Parent ?? Object;
      class l extends u {}
      function d(t) {
        let r = i?.Parent
          ? (function (t) {
              let r = tV;
              if (r) {
                let n = r.stackTraceLimit;
                if ('number' == typeof n) {
                  try {
                    r.stackTraceLimit = 0;
                  } catch {
                    return ((tV = null), new t());
                  }
                  try {
                    return new t();
                  } finally {
                    r.stackTraceLimit = n;
                  }
                }
              }
              return new t();
            })(l)
          : this;
        s(r, t);
        let n = r._zod.deferred;
        if (n) {
          for (let t of n) t();
          r._zod.deferred = void 0;
        }
        let a = globalThis.__zod_globalConfig?.postProcessor;
        return (a && a(r), r);
      }
      return (
        Object.defineProperty(l, 'name', { value: t }),
        Object.defineProperty(d, 'init', { value: s }),
        Object.defineProperty(d, Symbol.hasInstance, {
          value: (r) => (!!i?.Parent && r instanceof i.Parent) || r?._zod?.traits?.has(t),
        }),
        Object.defineProperty(d, 'name', { value: t }),
        d
      );
    }
    let tJ = Symbol('zod_brand');
    class tF extends Error {
      constructor() {
        super('Encountered Promise during synchronous parse. Use .parseAsync() instead.');
      }
    }
    class tG extends Error {
      constructor(t) {
        (super(`Encountered unidirectional transform during encode: ${t}`), (this.name = 'ZodEncodeError'));
      }
    }
    (o = globalThis).__zod_globalConfig ?? (o.__zod_globalConfig = {});
    let tW = globalThis.__zod_globalConfig;
    function tK(t) {
      return (t && Object.assign(tW, t), tW);
    }
    t.i(89409);
    let tq = {
        get: function () {
          let t = this._zod;
          return (t.message ?? (t.message = JSON.stringify(t.def, eS, 2)), t.message);
        },
        set: function (t) {
          this._zod.message = t;
        },
        enumerable: !0,
        configurable: !0,
      },
      tH = { value: void 0, enumerable: !1 },
      tX = new WeakSet([Object.prototype, Error.prototype]),
      tY = (t, r) => {
        ((t.name = '$ZodError'),
          (tH.value = r),
          Object.defineProperty(t, 'issues', tH),
          (tH.value = void 0),
          Object.defineProperty(t, 'message', tq));
        let n = Object.getPrototypeOf(t);
        tX.has(n) ||
          (tX.add(n),
          Object.defineProperty(n, 'toString', {
            configurable: !0,
            enumerable: !1,
            get() {
              let t = () => this.message;
              return (
                Object.defineProperty(this, 'toString', { value: t, configurable: !0, writable: !0 }),
                t
              );
            },
            set(t) {
              Object.defineProperty(this, 'toString', { value: t, configurable: !0, writable: !0 });
            },
          }));
      },
      tQ = tB('$ZodError', tY),
      t0 = tB('$ZodError', tY, void 0, { Parent: Error });
    function t4(t, r = (t) => t.message) {
      let n = {},
        i = [];
      for (let s of t.issues)
        if (s.path.length > 0) {
          var a, o;
          ((a = s.path[0]),
          (o = () => []),
          !Object.prototype.hasOwnProperty.call(n, a) &&
            ('__proto__' === a
              ? Object.defineProperty(n, a, { value: o(), writable: !0, enumerable: !0, configurable: !0 })
              : (n[a] = o())),
          n[a]).push(r(s));
        } else i.push(r(s));
      return { formErrors: i, fieldErrors: n };
    }
    function t1(t, r = (t) => t.message) {
      let n = { _errors: [] },
        i = (t, a = []) => {
          for (let o of t.issues)
            if ('invalid_union' === o.code && o.errors.length)
              o.errors.map((t) => i({ issues: t }, [...a, ...o.path]));
            else if ('invalid_key' === o.code) i({ issues: o.issues }, [...a, ...o.path]);
            else if ('invalid_element' === o.code) i({ issues: o.issues }, [...a, ...o.path]);
            else {
              let t = [...a, ...o.path];
              if (0 === t.length) n._errors.push(r(o));
              else {
                let i = n,
                  a = 0;
                for (; a < t.length;) {
                  let n = t[a],
                    s = a === t.length - 1;
                  if ('_errors' === n) {
                    (s && i._errors.push(r(o)), a++);
                    continue;
                  }
                  Object.prototype.hasOwnProperty.call(i, n) ||
                    Object.defineProperty(i, n, {
                      value: { _errors: [] },
                      enumerable: !0,
                      writable: !0,
                      configurable: !0,
                    });
                  let u = i[n];
                  (s && u._errors.push(r(o)), (i = u), a++);
                }
              }
            }
        };
      return (i(t), n);
    }
    function t6(t, r = (t) => t.message) {
      let n = { errors: [] },
        i = (t, a = []) => {
          var o;
          for (let s of t.issues)
            if ('invalid_union' === s.code && s.errors.length)
              s.errors.map((t) => i({ issues: t }, [...a, ...s.path]));
            else if ('invalid_key' === s.code) i({ issues: s.issues }, [...a, ...s.path]);
            else if ('invalid_element' === s.code) i({ issues: s.issues }, [...a, ...s.path]);
            else {
              let t = [...a, ...s.path];
              if (0 === t.length) {
                n.errors.push(r(s));
                continue;
              }
              let i = n,
                u = 0;
              for (; u < t.length;) {
                let n = t[u],
                  a = u === t.length - 1;
                ('string' == typeof n
                  ? (i.properties ?? (i.properties = {}),
                    Object.prototype.hasOwnProperty.call(i.properties, n) ||
                      Object.defineProperty(i.properties, n, {
                        value: { errors: [] },
                        enumerable: !0,
                        writable: !0,
                        configurable: !0,
                      }),
                    (i = i.properties[n]))
                  : (i.items ?? (i.items = []),
                    (o = i.items)[n] ?? (o[n] = { errors: [] }),
                    (i = i.items[n])),
                  a && i.errors.push(r(s)),
                  u++);
              }
            }
        };
      return (i(t), n);
    }
    function t2(t) {
      let r = [];
      for (let n of t.map((t) => ('object' == typeof t ? t.key : t)))
        'number' == typeof n
          ? r.push(`[${n}]`)
          : 'symbol' == typeof n
            ? r.push(`[${JSON.stringify(String(n))}]`)
            : /[^\w$]/.test(n)
              ? r.push(`[${JSON.stringify(n)}]`)
              : (r.length && r.push('.'), r.push(n));
      return r.join('');
    }
    function t9(t) {
      let r = [];
      for (let n of [...t.issues].sort((t, r) => (t.path ?? []).length - (r.path ?? []).length))
        (r.push(`✖ ${n.message}`), n.path?.length && r.push(`  → at ${t2(n.path)}`));
      return r.join('\n');
    }
    function t3(t, r) {
      return { callee: r?.callee ?? t, Err: r?.Err };
    }
    t.s(
      [
        '$ZodError',
        0,
        tQ,
        '$ZodRealError',
        0,
        t0,
        'flattenError',
        0,
        t4,
        'formatError',
        0,
        t1,
        'prettifyError',
        0,
        t9,
        'toDotPath',
        0,
        t2,
        'treeifyError',
        0,
        t6,
      ],
      31537,
    );
    let t7 = (t) => {
        let r = (n, i, a, o) => {
          let s = a ? { ...a, async: !1 } : { async: !1 },
            u = n._zod.run({ value: i, issues: [] }, s);
          if (u instanceof Promise) throw new tF();
          if (u.issues.length) {
            let n = new (o?.Err ?? t)(u.issues.map((t) => tv(t, s, tK())));
            throw (eK(n, o?.callee ?? r), n);
          }
          return u.value;
        };
        return r;
      },
      t5 = t7(t0),
      t8 = (t) => {
        let r = async (n, i, a, o) => {
          let s = a ? { ...a, async: !0 } : { async: !0 },
            u = n._zod.run({ value: i, issues: [] }, s);
          if ((u instanceof Promise && (u = await u), u.issues.length)) {
            let n = new (o?.Err ?? t)(u.issues.map((t) => tv(t, s, tK())));
            throw (eK(n, o?.callee ?? r), n);
          }
          return u.value;
        };
        return r;
      },
      re = t8(t0),
      rt = (t) => (r, n, i) => {
        let a = i ? { ...i, async: !1 } : { async: !1 },
          o = r._zod.run({ value: n, issues: [] }, a);
        if (o instanceof Promise) throw new tF();
        return o.issues.length ? rn(t, o.issues, a) : { success: !0, data: o.value };
      },
      rr = rt(t0);
    function rn(t, r, n) {
      let i;
      return {
        success: !1,
        get error() {
          return (i || ((i = new t(r.map((t) => tv(t, n, tK())))), (r = void 0), (n = void 0)), i);
        },
        set error(e) {
          ((i = e), (r = void 0), (n = void 0));
        },
      };
    }
    let ri = (t) => async (r, n, i) => {
        let a = i ? { ...i, async: !0 } : { async: !0 },
          o = r._zod.run({ value: n, issues: [] }, a);
        return (
          o instanceof Promise && (o = await o),
          o.issues.length ? rn(t, o.issues, a) : { success: !0, data: o.value }
        );
      },
      ra = ri(t0),
      ro = Symbol.for('zod.compile.invalid'),
      rs = Symbol.for('zod.compile.fallback'),
      ru = (t, r, n) => {
        let i = t._zod.bag.validator;
        if (void 0 !== i) {
          if (i(r) !== ro) return !0;
          if (!0 === i.definite && void 0 === n) return !1;
        }
        var a = t,
          o = r,
          s = n;
        let u,
          l = s ? { ...s, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 },
          d = a._zod.bag.fallbackRun;
        if (
          (d
            ? ((l[rs] = !0), (u = d({ value: o, issues: [] }, l)))
            : (u = a._zod.run({ value: o, issues: [] }, l)),
          u instanceof Promise)
        )
          throw new tF();
        return 0 === u.issues.length;
      },
      rl = async (t, r, n) => {
        let i = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 },
          a = t._zod.run({ value: r, issues: [] }, i);
        return (a instanceof Promise && (a = await a), 0 === a.issues.length);
      },
      rd = (t) => {
        let r = t7(t),
          n = (t, i, a, o) =>
            r(t, i, a ? { ...a, direction: 'backward' } : { direction: 'backward' }, t3(n, o));
        return n;
      },
      rc = rd(t0),
      rf = (t) => {
        let r = t7(t),
          n = (t, i, a, o) => r(t, i, a, t3(n, o));
        return n;
      },
      rm = rf(t0),
      rp = (t) => {
        let r = t8(t),
          n = async (t, i, a, o) => {
            let s = a ? { ...a, direction: 'backward' } : { direction: 'backward' };
            return await r(t, i, s, t3(n, o));
          };
        return n;
      },
      rv = rp(t0),
      rg = (t) => {
        let r = t8(t),
          n = async (t, i, a, o) => await r(t, i, a, t3(n, o));
        return n;
      },
      rh = rg(t0),
      r$ = (t) => (r, n, i) => {
        let a = i ? { ...i, direction: 'backward' } : { direction: 'backward' };
        return rt(t)(r, n, a);
      },
      ry = r$(t0),
      r_ = (t) => (r, n, i) => rt(t)(r, n, i),
      rb = r_(t0),
      rx = (t) => async (r, n, i) => {
        let a = i ? { ...i, direction: 'backward' } : { direction: 'backward' };
        return ri(t)(r, n, a);
      },
      rw = rx(t0),
      rI = (t) => async (r, n, i) => ri(t)(r, n, i),
      rk = rI(t0);
    (t.s(
      [
        '_decode',
        0,
        rf,
        '_decodeAsync',
        0,
        rg,
        '_encode',
        0,
        rd,
        '_encodeAsync',
        0,
        rp,
        '_parse',
        0,
        t7,
        '_parseAsync',
        0,
        t8,
        '_safeDecode',
        0,
        r_,
        '_safeDecodeAsync',
        0,
        rI,
        '_safeEncode',
        0,
        r$,
        '_safeEncodeAsync',
        0,
        rx,
        '_safeParse',
        0,
        rt,
        '_safeParseAsync',
        0,
        ri,
        'decode',
        0,
        rm,
        'decodeAsync',
        0,
        rh,
        'encode',
        0,
        rc,
        'encodeAsync',
        0,
        rv,
        'parse',
        0,
        t5,
        'parseAsync',
        0,
        re,
        'safeDecode',
        0,
        rb,
        'safeDecodeAsync',
        0,
        rk,
        'safeEncode',
        0,
        ry,
        'safeEncodeAsync',
        0,
        rw,
        'safeParse',
        0,
        rr,
        'safeParseAsync',
        0,
        ra,
        'validate',
        0,
        ru,
        'validateAsync',
        0,
        rl,
      ],
      12135,
    ),
      t.i(12135),
      t.i(31537));
    let rS = /^[cC][0-9a-z]{6,}$/,
      rO = /^[0-9a-z]+$/,
      rN = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/,
      rE = /^[0-9a-vA-V]{20}$/,
      rP = /^[A-Za-z0-9]{27}$/,
      rA = /^[a-zA-Z0-9_-]{21}$/;
    function rD(t) {
      return RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
    }
    let rz = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/,
      rU = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/,
      rT = (t) =>
        t
          ? RegExp(
              `^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`,
            )
          : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/,
      rj = rT(4),
      rR = rT(6),
      rC = rT(7),
      rZ =
        /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/,
      rL = /^[^\s@"]{1,64}@[^\s@]{1,255}$/u;
    function rM() {
      return RegExp(
        '^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$',
        'u',
      );
    }
    let rV =
        /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/,
      rB =
        /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/,
      rJ = (t) => {
        let r = e6(t ?? ':');
        return RegExp(`^(?:[0-9A-F]{2}${r}){5}[0-9A-F]{2}$|^(?:[0-9a-f]{2}${r}){5}[0-9a-f]{2}$`);
      },
      rF =
        /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/,
      rG =
        /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/,
      rW = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/,
      rK = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/,
      rq =
        /^(?=.{1,253}\.?$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[-0-9a-zA-Z]{0,61}[0-9a-zA-Z])?)*\.?$/,
      rH = /^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/,
      rX = /^https?$/,
      rY = /^\+[1-9]\d{6,14}$/,
      rQ = /^\d(?:[ -]?\d){11,18}$/,
      r0 =
        /^(?:AED|AFN|ALL|AMD|AOA|ARS|AUD|AWG|AZN|BAM|BBD|BDT|BHD|BIF|BMD|BND|BOB|BOV|BRL|BSD|BTN|BWP|BYN|BZD|CAD|CDF|CHE|CHF|CHW|CLF|CLP|CNY|COP|COU|CRC|CUP|CVE|CZK|DJF|DKK|DOP|DZD|EGP|ERN|ETB|EUR|FJD|FKP|GBP|GEL|GHS|GIP|GMD|GNF|GTQ|GYD|HKD|HNL|HTG|HUF|IDR|ILS|INR|IQD|IRR|ISK|JMD|JOD|JPY|KES|KGS|KHR|KMF|KPW|KRW|KWD|KYD|KZT|LAK|LBP|LKR|LRD|LSL|LYD|MAD|MDL|MGA|MKD|MMK|MNT|MOP|MRU|MUR|MVR|MWK|MXN|MXV|MYR|MZN|NAD|NGN|NIO|NOK|NPR|NZD|OMR|PAB|PEN|PGK|PHP|PKR|PLN|PYG|QAR|RON|RSD|RUB|RWF|SAR|SBD|SCR|SDG|SEK|SGD|SHP|SLE|SOS|SRD|SSP|STN|SVC|SYP|SZL|THB|TJS|TMT|TND|TOP|TRY|TTD|TWD|TZS|UAH|UGX|USD|USN|UYI|UYU|UYW|UZS|VED|VES|VND|VUV|WST|XAD|XAF|XAG|XAU|XBA|XBB|XBC|XBD|XCD|XCG|XDR|XOF|XPD|XPF|XPT|XSU|XTS|XUA|XXX|YER|ZAR|ZMW|ZWG)$/,
      r4 = /^[A-Z]{2}(?!00|01|99)\d{2}[A-Z0-9]{11,30}$/,
      r1 =
        '(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))',
      r6 = RegExp(`^${r1}$`);
    function r2(t) {
      let r = '(?:[01]\\d|2[0-3]):[0-5]\\d';
      return 'number' == typeof t.precision
        ? -1 === t.precision
          ? `${r}`
          : 0 === t.precision
            ? `${r}:[0-5]\\d`
            : `${r}:[0-5]\\d\\.\\d{${t.precision}}`
        : t.seconds
          ? `${r}:[0-5]\\d(?:\\.\\d+)?`
          : `${r}(?::[0-5]\\d(?:\\.\\d+)?)?`;
    }
    function r9(t) {
      return RegExp(`^${r2(t)}$`);
    }
    function r3(t) {
      let r = ['Z'];
      t.offset && r.push('([+-](?:[01]\\d|2[0-3]):[0-5]\\d)');
      let n = `${r2({ precision: t.precision, seconds: !0 })}(?:${r.join('|')})`,
        i = t.local ? `${n}|${r2({ precision: t.precision })}` : n;
      return RegExp(`^${r1}T(?:${i})$`);
    }
    let r7 = /^[\s\S]{0,}$/,
      r5 = (t) => {
        let r = t ? `[\\s\\S]{${t?.minimum ?? 0},${t?.maximum ?? ''}}` : '[\\s\\S]*';
        return RegExp(`^${r}$`);
      },
      r8 = /^-?\d+n?$/,
      ne = /^-?\d+$/,
      nt = /^-?\d+(?:\.\d+)?$/,
      nr = /^(?:true|false)$/i,
      nn = /^null$/i,
      ni = /^undefined$/i,
      na = /^[^A-Z]*$/,
      no = /^[^a-z]*$/,
      ns = /^[0-9a-fA-F]*$/;
    function nu(t, r) {
      return RegExp(`^[A-Za-z0-9+/]{${t}}${r}$`);
    }
    function nl(t) {
      return RegExp(`^[A-Za-z0-9_-]{${t}}$`);
    }
    let nd = nu(22, '=='),
      nc = nl(22),
      nf = nu(27, '='),
      nm = nl(27),
      np = nu(43, '='),
      nv = nl(43),
      ng = nu(64, ''),
      nh = nl(64),
      n$ = nu(86, '=='),
      ny = nl(86);
    t.s(
      [
        'anyString',
        0,
        r7,
        'base64',
        0,
        rW,
        'base64url',
        0,
        rK,
        'bigint',
        0,
        r8,
        'boolean',
        0,
        nr,
        'browserEmail',
        0,
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/,
        'cidrv4',
        0,
        rF,
        'cidrv6',
        0,
        rG,
        'creditCard',
        0,
        rQ,
        'cuid',
        0,
        rS,
        'cuid2',
        0,
        rO,
        'currencyCode',
        0,
        r0,
        'date',
        0,
        r6,
        'datetime',
        0,
        r3,
        'domain',
        0,
        rH,
        'duration',
        0,
        rz,
        'e164',
        0,
        rY,
        'email',
        0,
        rZ,
        'emoji',
        0,
        rM,
        'extendedDuration',
        0,
        /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/,
        'guid',
        0,
        rU,
        'hex',
        0,
        ns,
        'hostname',
        0,
        rq,
        'html5Email',
        0,
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/,
        'httpProtocol',
        0,
        rX,
        'iban',
        0,
        r4,
        'idnEmail',
        0,
        rL,
        'integer',
        0,
        ne,
        'ipv4',
        0,
        rV,
        'ipv6',
        0,
        rB,
        'ksuid',
        0,
        rP,
        'lowercase',
        0,
        na,
        'mac',
        0,
        rJ,
        'md5_base64',
        0,
        nd,
        'md5_base64url',
        0,
        nc,
        'md5_hex',
        0,
        /^[0-9a-fA-F]{32}$/,
        'nanoid',
        0,
        rA,
        'nanoidOfLength',
        0,
        rD,
        'null',
        0,
        nn,
        'number',
        0,
        nt,
        'rfc5322Email',
        0,
        /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
        'sha1_base64',
        0,
        nf,
        'sha1_base64url',
        0,
        nm,
        'sha1_hex',
        0,
        /^[0-9a-fA-F]{40}$/,
        'sha256_base64',
        0,
        np,
        'sha256_base64url',
        0,
        nv,
        'sha256_hex',
        0,
        /^[0-9a-fA-F]{64}$/,
        'sha384_base64',
        0,
        ng,
        'sha384_base64url',
        0,
        nh,
        'sha384_hex',
        0,
        /^[0-9a-fA-F]{96}$/,
        'sha512_base64',
        0,
        n$,
        'sha512_base64url',
        0,
        ny,
        'sha512_hex',
        0,
        /^[0-9a-fA-F]{128}$/,
        'string',
        0,
        r5,
        'time',
        0,
        r9,
        'ulid',
        0,
        rN,
        'undefined',
        0,
        ni,
        'unicodeEmail',
        0,
        rL,
        'uppercase',
        0,
        no,
        'uuid',
        0,
        rT,
        'uuid4',
        0,
        rj,
        'uuid6',
        0,
        rR,
        'uuid7',
        0,
        rC,
        'xid',
        0,
        rE,
      ],
      84078,
    );
    let n_ = tB('$ZodCheck', (t, r) => {
        var n;
        (t._zod ?? (t._zod = {}), (t._zod.def = r), (n = t._zod).onattach ?? (n.onattach = []));
      }),
      nb = (t) => {
        let r = t.value;
        return !eE(r) && void 0 !== r.size;
      },
      nx = (t) => {
        let r = t.value;
        return !eE(r) && void 0 !== r.length;
      },
      nw = { number: 'number', bigint: 'bigint', object: 'date' },
      nI = tB('$ZodCheckLessThan', (t, r) => {
        n_.init(t, r);
        let n = nw[typeof r.value];
        t._zod.check = (i) => {
          (r.inclusive ? i.value <= r.value : i.value < r.value) ||
            i.issues.push({
              origin: nw[typeof i.value] ?? n,
              code: 'too_big',
              maximum: 'object' == typeof r.value ? r.value.getTime() : r.value,
              input: i.value,
              inclusive: r.inclusive,
              inst: t,
              continue: !r.abort,
            });
        };
      }),
      nk = tB('$ZodCheckGreaterThan', (t, r) => {
        n_.init(t, r);
        let n = nw[typeof r.value];
        t._zod.check = (i) => {
          (r.inclusive ? i.value >= r.value : i.value > r.value) ||
            i.issues.push({
              origin: nw[typeof i.value] ?? n,
              code: 'too_small',
              minimum: 'object' == typeof r.value ? r.value.getTime() : r.value,
              input: i.value,
              inclusive: r.inclusive,
              inst: t,
              continue: !r.abort,
            });
        };
      }),
      nS = tB('$ZodCheckMultipleOf', (t, r) => {
        (n_.init(t, r),
          (t._zod.check = (n) => {
            if (typeof n.value != typeof r.value)
              throw Error('Cannot mix number and bigint in multiple_of check.');
            ('bigint' == typeof n.value
              ? r.value !== BigInt(0) && n.value % r.value === BigInt(0)
              : 0 === eA(n.value, r.value)) ||
              n.issues.push({
                origin: typeof n.value,
                code: 'not_multiple_of',
                divisor: r.value,
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      nO = tB('$ZodCheckNumberFormat', (t, r) => {
        (n_.init(t, r), (r.format = r.format || 'float64'));
        let n = r.format?.includes('int'),
          i = n ? 'int' : 'number',
          [a, o] = e8[r.format];
        t._zod.check = (s) => {
          let u = s.value;
          if (n) {
            if (!Number.isInteger(u))
              return void s.issues.push({
                expected: i,
                format: r.format,
                code: 'invalid_type',
                continue: !1,
                input: u,
                inst: t,
              });
            if (!Number.isSafeInteger(u))
              return void (u > 0
                ? s.issues.push({
                    input: u,
                    code: 'too_big',
                    maximum: Number.MAX_SAFE_INTEGER,
                    note: 'Integers must be within the safe integer range.',
                    inst: t,
                    origin: i,
                    inclusive: !0,
                    continue: !r.abort,
                  })
                : s.issues.push({
                    input: u,
                    code: 'too_small',
                    minimum: Number.MIN_SAFE_INTEGER,
                    note: 'Integers must be within the safe integer range.',
                    inst: t,
                    origin: i,
                    inclusive: !0,
                    continue: !r.abort,
                  }));
          }
          (u < a &&
            s.issues.push({
              origin: 'number',
              input: u,
              code: 'too_small',
              minimum: a,
              inclusive: !0,
              inst: t,
              continue: !r.abort,
            }),
            u > o &&
              s.issues.push({
                origin: 'number',
                input: u,
                code: 'too_big',
                maximum: o,
                inclusive: !0,
                inst: t,
                continue: !r.abort,
              }));
        };
      }),
      nN = tB('$ZodCheckBigIntFormat', (t, r) => {
        n_.init(t, r);
        let [n, i] = te[r.format];
        t._zod.check = (a) => {
          let o = a.value;
          (o < n &&
            a.issues.push({
              origin: 'bigint',
              input: o,
              code: 'too_small',
              minimum: n,
              inclusive: !0,
              inst: t,
              continue: !r.abort,
            }),
            o > i &&
              a.issues.push({
                origin: 'bigint',
                input: o,
                code: 'too_big',
                maximum: i,
                inclusive: !0,
                inst: t,
                continue: !r.abort,
              }));
        };
      }),
      nE = tB('$ZodCheckMaxSize', (t, r) => {
        var n;
        (n_.init(t, r),
          (n = t._zod.def).when ?? (n.when = nb),
          (t._zod.check = (n) => {
            let i = n.value;
            i.size <= r.maximum ||
              n.issues.push({
                origin: tg(i),
                code: 'too_big',
                maximum: r.maximum,
                inclusive: !0,
                input: i,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      nP = tB('$ZodCheckMinSize', (t, r) => {
        var n;
        (n_.init(t, r),
          (n = t._zod.def).when ?? (n.when = nb),
          (t._zod.check = (n) => {
            let i = n.value;
            i.size >= r.minimum ||
              n.issues.push({
                origin: tg(i),
                code: 'too_small',
                minimum: r.minimum,
                inclusive: !0,
                input: i,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      nA = tB('$ZodCheckSizeEquals', (t, r) => {
        var n;
        (n_.init(t, r),
          (n = t._zod.def).when ?? (n.when = nb),
          (t._zod.check = (n) => {
            let i = n.value,
              a = i.size;
            if (a === r.size) return;
            let o = a > r.size;
            n.issues.push({
              origin: tg(i),
              ...(o ? { code: 'too_big', maximum: r.size } : { code: 'too_small', minimum: r.size }),
              inclusive: !0,
              exact: !0,
              input: n.value,
              inst: t,
              continue: !r.abort,
            });
          }));
      }),
      nD = tB('$ZodCheckMaxLength', (t, r) => {
        var n;
        (n_.init(t, r),
          (n = t._zod.def).when ?? (n.when = nx),
          (t._zod.check = (n) => {
            let i = n.value,
              a = i.length;
            if (('string' == typeof i && a > r.maximum ? t$(i) : a) <= r.maximum) return;
            let o = ty(i);
            n.issues.push({
              origin: o,
              code: 'too_big',
              maximum: r.maximum,
              inclusive: !0,
              input: i,
              inst: t,
              continue: !r.abort,
            });
          }));
      }),
      nz = tB('$ZodCheckMinLength', (t, r) => {
        var n;
        (n_.init(t, r),
          (n = t._zod.def).when ?? (n.when = nx),
          (t._zod.check = (n) => {
            let i = n.value,
              a = i.length;
            if (('string' == typeof i && a >= r.minimum && a < 2 * r.minimum ? t$(i) : a) >= r.minimum)
              return;
            let o = ty(i);
            n.issues.push({
              origin: o,
              code: 'too_small',
              minimum: r.minimum,
              inclusive: !0,
              input: i,
              inst: t,
              continue: !r.abort,
            });
          }));
      }),
      nU = tB('$ZodCheckLengthEquals', (t, r) => {
        var n;
        (n_.init(t, r),
          (n = t._zod.def).when ?? (n.when = nx),
          (t._zod.check = (n) => {
            let i = n.value,
              a = i.length,
              o = 'string' == typeof i && a >= r.length && a <= 2 * r.length ? t$(i) : a;
            if (o === r.length) return;
            let s = ty(i),
              u = o > r.length;
            n.issues.push({
              origin: s,
              ...(u ? { code: 'too_big', maximum: r.length } : { code: 'too_small', minimum: r.length }),
              inclusive: !0,
              exact: !0,
              input: n.value,
              inst: t,
              continue: !r.abort,
            });
          }));
      }),
      nT = tB('$ZodCheckStringFormat', (t, r) => {
        var n, i;
        (n_.init(t, r),
          r.pattern
            ? ((n = t._zod).check ??
              (n.check = (n) => {
                ((r.pattern.lastIndex = 0),
                  r.pattern.test(n.value) ||
                    n.issues.push({
                      origin: 'string',
                      code: 'invalid_format',
                      format: r.format,
                      input: n.value,
                      ...(r.pattern ? { pattern: r.pattern.toString() } : {}),
                      inst: t,
                      continue: !r.abort,
                    }));
              }))
            : ((i = t._zod).check ?? (i.check = () => {})));
      }),
      nj = tB('$ZodCheckRegex', (t, r) => {
        (nT.init(t, r),
          (t._zod.check = (n) => {
            ((r.pattern.lastIndex = 0),
              r.pattern.test(n.value) ||
                n.issues.push({
                  origin: 'string',
                  code: 'invalid_format',
                  format: 'regex',
                  input: n.value,
                  pattern: r.pattern.toString(),
                  inst: t,
                  continue: !r.abort,
                }));
          }));
      }),
      nR = tB('$ZodCheckLowerCase', (t, r) => {
        (r.pattern ?? (r.pattern = na), nT.init(t, r));
      }),
      nC = tB('$ZodCheckUpperCase', (t, r) => {
        (r.pattern ?? (r.pattern = no), nT.init(t, r));
      }),
      nZ = tB('$ZodCheckIncludes', (t, r) => {
        n_.init(t, r);
        let n = e6(r.includes),
          i = new RegExp('number' == typeof r.position ? `^.{${r.position},}${n}` : n);
        ((r.pattern = i),
          (t._zod.check = (n) => {
            n.value.includes(r.includes, r.position) ||
              n.issues.push({
                origin: 'string',
                code: 'invalid_format',
                format: 'includes',
                includes: r.includes,
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      nL = tB('$ZodCheckStartsWith', (t, r) => {
        n_.init(t, r);
        let n = RegExp(`^${e6(r.prefix)}.*`);
        (r.pattern ?? (r.pattern = n),
          (t._zod.check = (n) => {
            n.value.startsWith(r.prefix) ||
              n.issues.push({
                origin: 'string',
                code: 'invalid_format',
                format: 'starts_with',
                prefix: r.prefix,
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      nM = tB('$ZodCheckEndsWith', (t, r) => {
        n_.init(t, r);
        let n = RegExp(`.*${e6(r.suffix)}$`);
        (r.pattern ?? (r.pattern = n),
          (t._zod.check = (n) => {
            n.value.endsWith(r.suffix) ||
              n.issues.push({
                origin: 'string',
                code: 'invalid_format',
                format: 'ends_with',
                suffix: r.suffix,
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      });
    function nV(t, r, n) {
      t.issues.length && r.issues.push(...tf(n, t.issues));
    }
    let nB = tB('$ZodCheckProperty', (t, r) => {
        (n_.init(t, r),
          (t._zod.check = (t) => {
            let n = r.schema._zod.run({ value: t.value[r.property], issues: [] }, {});
            if (n instanceof Promise) return n.then((n) => nV(n, t, r.property));
            nV(n, t, r.property);
          }));
      }),
      nJ = tB('$ZodCheckProperties', (t, r) => {
        let n;
        (n_.init(t, r),
          tD(t, Symbol.iterator, function* () {
            yield t;
          }),
          (t._zod.check = (i) => {
            let a;
            if (null == i.value)
              return void i.issues.push({
                expected: 'object',
                code: 'invalid_type',
                input: i.value,
                inst: t,
              });
            n ?? (n = Reflect.ownKeys(r.shape).map((t) => [t, r.shape[t]]));
            let o = i.value;
            for (let [t, r] of n) {
              let n = r._zod.run({ value: o[t], issues: [] }, {});
              n instanceof Promise ? (a ?? (a = []), a.push(n.then((r) => nV(r, i, t)))) : nV(n, i, t);
            }
            if (a) return Promise.all(a).then(() => void 0);
          }));
      }),
      nF = tB('$ZodCheckMimeType', (t, r) => {
        n_.init(t, r);
        let n = new Set(r.mime);
        t._zod.check = (i) => {
          n.has(i.value.type) ||
            i.issues.push({
              code: 'invalid_value',
              values: r.mime,
              input: i.value.type,
              inst: t,
              continue: !r.abort,
            });
        };
      }),
      nG = tB('$ZodCheckOverwrite', (t, r) => {
        (n_.init(t, r),
          (t._zod.check = (t) => {
            t.value = r.tx(t.value);
          }));
      });
    t.s(
      [
        '$ZodCheck',
        0,
        n_,
        '$ZodCheckBigIntFormat',
        0,
        nN,
        '$ZodCheckEndsWith',
        0,
        nM,
        '$ZodCheckGreaterThan',
        0,
        nk,
        '$ZodCheckIncludes',
        0,
        nZ,
        '$ZodCheckLengthEquals',
        0,
        nU,
        '$ZodCheckLessThan',
        0,
        nI,
        '$ZodCheckLowerCase',
        0,
        nR,
        '$ZodCheckMaxLength',
        0,
        nD,
        '$ZodCheckMaxSize',
        0,
        nE,
        '$ZodCheckMimeType',
        0,
        nF,
        '$ZodCheckMinLength',
        0,
        nz,
        '$ZodCheckMinSize',
        0,
        nP,
        '$ZodCheckMultipleOf',
        0,
        nS,
        '$ZodCheckNumberFormat',
        0,
        nO,
        '$ZodCheckOverwrite',
        0,
        nG,
        '$ZodCheckProperties',
        0,
        nJ,
        '$ZodCheckProperty',
        0,
        nB,
        '$ZodCheckRegex',
        0,
        nj,
        '$ZodCheckSizeEquals',
        0,
        nA,
        '$ZodCheckStartsWith',
        0,
        nL,
        '$ZodCheckStringFormat',
        0,
        nT,
        '$ZodCheckUpperCase',
        0,
        nC,
      ],
      57785,
    );
    class nW {
      constructor(t = [], r = {}) {
        ((this.content = []), (this.indent = 0), (this.args = t), (this.closed = r));
      }
      indented(t) {
        this.indent += 1;
        try {
          t(this);
        } finally {
          this.indent -= 1;
        }
      }
      write(t) {
        if ('function' == typeof t) {
          (t(this, { execution: 'sync' }), t(this, { execution: 'async' }));
          return;
        }
        let r = t.split('\n').filter((t) => t),
          n = Math.min(...r.map((t) => t.length - t.trimStart().length));
        for (let t of r.map((t) => t.slice(n)).map((t) => ' '.repeat(2 * this.indent) + t))
          this.content.push(t);
      }
      compile() {
        let t = Function,
          r = this?.content ?? [''];
        return new t(
          ...Object.keys(this.closed),
          `return function (${this.args.join(', ')}) {
${r.join('\n')}
};`,
        )(...Object.values(this.closed));
      }
    }
    t.s(['Doc', 0, nW], 63827);
    let nK = { major: 4, minor: 6, patch: 5 };
    t.s(['version', 0, nK], 53062);
    let nq = tB(
        '$ZodType',
        (t, r) => {
          var n;
          (t ?? (t = {}), (t._zod.def = r), (t._zod.bag = t._zod.bag || {}), (t._zod.version = nK));
          let i = t._zod.def.checks,
            a = t._zod.traits.has('$ZodCheck') ? [t, ...(i ?? [])] : i?.length ? [...i] : [];
          for (let r of a) for (let n of r._zod.onattach) n(t);
          if (0 === a.length)
            ((n = t._zod).deferred ?? (n.deferred = []),
              t._zod.deferred?.push(() => {
                t._zod.run = t._zod.parse;
              }));
          else {
            let r = (r, n, i) => {
                let a;
                if (r.memo) return r;
                let o = td(r);
                for (let s of n) {
                  if (s._zod.def.when) {
                    if (tc(r) || !s._zod.def.when(r)) continue;
                  } else if (o) continue;
                  let n = r.issues.length,
                    u = s._zod.check(r);
                  if (u instanceof Promise && i?.async === !1) throw new tF();
                  if (a || u instanceof Promise)
                    a = (a ?? Promise.resolve()).then(async () => {
                      (await u, r.issues.length !== n && (tp(r.issues, n, t), o || (o = td(r, n))));
                    });
                  else {
                    if (r.issues.length === n) continue;
                    (tp(r.issues, n, t), o || (o = td(r, n)));
                  }
                }
                return a ? a.then(() => r) : r;
              },
              n = (n, i, o) => {
                if (td(n)) return ((n.aborted = !0), n);
                let s = r(i, a, o);
                if (s instanceof Promise) {
                  if (!1 === o.async) throw new tF();
                  return s.then((r) => t._zod.parse(r, o));
                }
                return t._zod.parse(s, o);
              };
            t._zod.run = (i, o) => {
              if (o.skipChecks) return t._zod.parse(i, o);
              if ('backward' === o.direction) {
                let r = t._zod.parse({ value: i.value, issues: [] }, { ...o, skipChecks: !0 });
                return r instanceof Promise ? r.then((t) => n(t, i, o)) : n(r, i, o);
              }
              let s = t._zod.parse(i, o);
              if (s instanceof Promise) {
                if (!1 === o.async) throw new tF();
                return s.then((t) => r(t, a, o));
              }
              return r(s, a, o);
            };
          }
        },
        {
          get '~standard'() {
            return tD(this, '~standard', nY(this));
          },
          set '~standard'(value) {
            tA(this, '~standard', value);
          },
        },
      ),
      nH = (t, r) => (t.issues.length ? { issues: t.issues.map((t) => tv(t, r, tK())) } : { value: t.value });
    async function nX(t, r) {
      let n = { async: !0 };
      return nH(await t._zod.run({ value: r, issues: [] }, n), n);
    }
    function nY(t) {
      return {
        validate: (r) => {
          let n = { async: !1 };
          try {
            let i = t._zod.run({ value: r, issues: [] }, n);
            if (!(i instanceof Promise)) return nH(i, n);
          } catch (t) {}
          return nX(t, r);
        },
        vendor: 'zod',
        version: 1,
      };
    }
    let nQ = tB('$ZodString', (t, r) => {
        (nq.init(t, r),
          (t._zod.pattern = r.pattern ?? r7),
          (t._zod.parse = (n, i) => {
            if (r.coerce)
              try {
                n.value = String(n.value);
              } catch (t) {}
            return (
              'string' == typeof n.value ||
                n.issues.push({ expected: 'string', code: 'invalid_type', input: n.value, inst: t }),
              n
            );
          }));
      }),
      n0 = tB('$ZodStringFormat', (t, r) => {
        (nT.init(t, r), nQ.init(t, r));
      }),
      n4 = tB('$ZodGUID', (t, r) => {
        (r.pattern ?? (r.pattern = rU), n0.init(t, r));
      }),
      n1 = tB('$ZodUUID', (t, r) => {
        if (r.version) {
          let t = { v1: 1, v2: 2, v3: 3, v4: 4, v5: 5, v6: 6, v7: 7, v8: 8 }[r.version];
          if (void 0 === t) throw Error(`Invalid UUID version: "${r.version}"`);
          r.pattern ?? (r.pattern = rT(t));
        } else r.pattern ?? (r.pattern = rT());
        n0.init(t, r);
      }),
      n6 = tB('$ZodEmail', (t, r) => {
        (r.pattern ?? (r.pattern = rZ), n0.init(t, r));
      });
    function n2(t) {
      try {
        if ('u' > typeof URL && 'function' == typeof URL.canParse) return URL.canParse(t);
        return (new URL(t), !0);
      } catch {
        return !1;
      }
    }
    function n9(t, r) {
      return 'normalize' in r || 'hostname' in r || 'protocol' in r ? n3(t, r) : n2(t) || 2;
    }
    function n3(t, r) {
      if (!r.normalize && r.protocol?.source === rX.source && !/^https?:\/\//i.test(t)) return 1;
      try {
        if ('u' > typeof URL) {
          let r = URL;
          if ('function' == typeof r.parse) return r.parse(t) ?? 2;
        }
        return new URL(t);
      } catch {
        return 2;
      }
    }
    let n7 = /[\t\n\r]/g;
    function n5(t) {
      return t.replace(n7, '');
    }
    function n8(t, r) {
      return ((r.lastIndex = 0), r.test(t.hostname));
    }
    function ie(t, r) {
      return ((r.lastIndex = 0), r.test(t.protocol.endsWith(':') ? t.protocol.slice(0, -1) : t.protocol));
    }
    let it = tB('$ZodURL', (t, r) => {
        (n0.init(t, r),
          (t._zod.check = (n) => {
            try {
              let i = n.value.trim(),
                a = n9(i, r);
              if (1 === a)
                return void n.issues.push({
                  code: 'invalid_format',
                  format: 'url',
                  note: 'Invalid URL format',
                  input: n.value,
                  inst: t,
                  continue: !r.abort,
                });
              if (2 === a)
                return void n.issues.push({
                  code: 'invalid_format',
                  format: 'url',
                  input: n.value,
                  inst: t,
                  continue: !r.abort,
                });
              if (!0 === a) {
                n.value = n5(i);
                return;
              }
              (r.hostname &&
                !n8(a, r.hostname) &&
                n.issues.push({
                  code: 'invalid_format',
                  format: 'url',
                  note: 'Invalid hostname',
                  pattern: r.hostname.source,
                  input: n.value,
                  inst: t,
                  continue: !r.abort,
                }),
                r.protocol &&
                  !ie(a, r.protocol) &&
                  n.issues.push({
                    code: 'invalid_format',
                    format: 'url',
                    note: 'Invalid protocol',
                    pattern: r.protocol.source,
                    input: n.value,
                    inst: t,
                    continue: !r.abort,
                  }),
                (n.value = r.normalize ? a.href : n5(i)));
              return;
            } catch (i) {
              n.issues.push({
                code: 'invalid_format',
                format: 'url',
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
            }
          }));
      }),
      ir = tB('$ZodEmoji', (t, r) => {
        (r.pattern ?? (r.pattern = rM()), n0.init(t, r));
      }),
      ii = tB('$ZodNanoID', (t, r) => {
        if (void 0 !== r.length && (!Number.isInteger(r.length) || r.length < 1))
          throw Error(`Invalid nanoid length: ${r.length}`);
        (r.pattern ?? (r.pattern = void 0 === r.length ? rA : rD(r.length)), n0.init(t, r));
      }),
      ia = tB('$ZodCUID', (t, r) => {
        (r.pattern ?? (r.pattern = rS), n0.init(t, r));
      }),
      io = tB('$ZodCUID2', (t, r) => {
        (r.pattern ?? (r.pattern = rO), n0.init(t, r));
      }),
      is = tB('$ZodULID', (t, r) => {
        (r.pattern ?? (r.pattern = rN), n0.init(t, r));
      }),
      iu = tB('$ZodXID', (t, r) => {
        (r.pattern ?? (r.pattern = rE), n0.init(t, r));
      }),
      il = tB('$ZodKSUID', (t, r) => {
        (r.pattern ?? (r.pattern = rP), n0.init(t, r));
      }),
      id = tB('$ZodISODateTime', (t, r) => {
        (r.pattern ?? (r.pattern = r3(r)), n0.init(t, r));
      }),
      ic = tB('$ZodISODate', (t, r) => {
        (r.pattern ?? (r.pattern = r6), n0.init(t, r));
      }),
      im = tB('$ZodISOTime', (t, r) => {
        (r.pattern ?? (r.pattern = r9(r)), n0.init(t, r));
      }),
      ip = tB('$ZodISODuration', (t, r) => {
        (r.pattern ?? (r.pattern = rz), n0.init(t, r));
      }),
      iv = tB('$ZodIPv4', (t, r) => {
        (r.pattern ?? (r.pattern = rV), n0.init(t, r));
      }),
      ig = /^[0-9a-fA-F:.]+$/;
    function ih(t) {
      return !!ig.test(t) && n2(`http://[${t}]`);
    }
    let i$ = tB('$ZodIPv6', (t, r) => {
        (r.pattern ?? (r.pattern = rB),
          n0.init(t, r),
          (t._zod.check = (n) => {
            ih(n.value) ||
              n.issues.push({
                code: 'invalid_format',
                format: 'ipv6',
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      iy = tB('$ZodMAC', (t, r) => {
        (r.pattern ?? (r.pattern = rJ(r.delimiter)), n0.init(t, r));
      }),
      i_ = tB('$ZodCIDRv4', (t, r) => {
        (r.pattern ?? (r.pattern = rF), n0.init(t, r));
      });
    function ib(t) {
      let r = t.split('/');
      if (2 !== r.length) return !1;
      let [n, i] = r;
      if (!i) return !1;
      let a = Number(i);
      return `${a}` === i && !(a < 0) && !(a > 128) && ih(n);
    }
    let ix = tB('$ZodCIDRv6', (t, r) => {
      (r.pattern ?? (r.pattern = rG),
        n0.init(t, r),
        (t._zod.check = (n) => {
          ib(n.value) ||
            n.issues.push({
              code: 'invalid_format',
              format: 'cidrv6',
              input: n.value,
              inst: t,
              continue: !r.abort,
            });
        }));
    });
    function iw(t) {
      if ('' === t) return !0;
      if (/\s/.test(t) || t.length % 4 != 0) return !1;
      try {
        return (atob(t), !0);
      } catch {
        return !1;
      }
    }
    let iI = /^[0-9a-zA-Z+/]*={0,2}$/,
      ik = tB('$ZodBase64', (t, r) => {
        (r.pattern ?? (r.pattern = iI),
          n0.init(t, r),
          (t._zod.check = (n) => {
            iw(n.value) ||
              n.issues.push({
                code: 'invalid_format',
                format: 'base64',
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      iS = /^[A-Za-z0-9_-]*$/;
    function iO(t) {
      if (!iS.test(t)) return !1;
      let r = t.replace(/[-_]/g, (t) => ('-' === t ? '+' : '/'));
      return iw(r.padEnd(4 * Math.ceil(r.length / 4), '='));
    }
    let iN = tB('$ZodBase64URL', (t, r) => {
        (r.pattern ?? (r.pattern = iS),
          n0.init(t, r),
          (t._zod.check = (n) => {
            iO(n.value) ||
              n.issues.push({
                code: 'invalid_format',
                format: 'base64url',
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      iE = tB('$ZodE164', (t, r) => {
        (r.pattern ?? (r.pattern = rY), n0.init(t, r));
      }),
      iP = /[- ]/g;
    function iA(t) {
      return (
        !!rQ.test(t) &&
        (function (t) {
          let r = t.length,
            n = 1,
            i = 0;
          for (; r;) {
            let a = t.charCodeAt(--r) - 48;
            ((n ^= 1), (i += n ? [0, 2, 4, 6, 8, 1, 3, 5, 7, 9][a] : a));
          }
          return i % 10 == 0;
        })(t.replace(iP, ''))
      );
    }
    let iD = tB('$ZodCreditCard', (t, r) => {
      (r.pattern ?? (r.pattern = rQ),
        n0.init(t, r),
        (t._zod.check = (n) => {
          iA(n.value) ||
            n.issues.push({
              code: 'invalid_format',
              format: 'credit_card',
              input: n.value,
              inst: t,
              continue: !r.abort,
            });
        }));
    });
    function iz(t) {
      return (
        !!r4.test(t) &&
        (function (t) {
          let r = 0,
            n = t.length;
          for (let i = 4; i < n; i++) {
            let n = t.charCodeAt(i);
            r = (n >= 65 ? 100 * r + (n - 55) : 10 * r + (n - 48)) % 97;
          }
          for (let n = 0; n < 4; n++) {
            let i = t.charCodeAt(n);
            r = (i >= 65 ? 100 * r + (i - 55) : 10 * r + (i - 48)) % 97;
          }
          return 1 === r;
        })(t)
      );
    }
    let iU = tB('$ZodIBAN', (t, r) => {
      (r.pattern ?? (r.pattern = r4),
        n0.init(t, r),
        (t._zod.check = (n) => {
          iz(n.value) ||
            n.issues.push({
              code: 'invalid_format',
              format: 'iban',
              input: n.value,
              inst: t,
              continue: !r.abort,
            });
        }));
    });
    function iT(t, r = null) {
      try {
        let n = t.split('.');
        if (3 !== n.length) return !1;
        let [i] = n;
        if (!i) return !1;
        let a = JSON.parse(atob(i));
        if (('typ' in a && a?.typ !== 'JWT') || !a.alg || (r && (!('alg' in a) || a.alg !== r))) return !1;
        return !0;
      } catch {
        return !1;
      }
    }
    let ij = tB('$ZodJWT', (t, r) => {
        (n0.init(t, r),
          (t._zod.check = (n) => {
            iT(n.value, r.alg) ||
              n.issues.push({
                code: 'invalid_format',
                format: 'jwt',
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      iR = tB('$ZodCustomStringFormat', (t, r) => {
        (n0.init(t, r),
          (t._zod.check = (n) => {
            r.fn(n.value) ||
              n.issues.push({
                code: 'invalid_format',
                format: r.format,
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      iC = tB('$ZodNumber', (t, r) => {
        (nq.init(t, r),
          (t._zod.pattern = nt),
          (t._zod.parse = (n, i) => {
            if (r.coerce)
              try {
                n.value = Number(n.value);
              } catch (t) {}
            let a = n.value;
            if ('number' == typeof a && !Number.isNaN(a) && Number.isFinite(a)) return n;
            let o =
              'number' == typeof a
                ? Number.isNaN(a)
                  ? 'NaN'
                  : Number.isFinite(a)
                    ? void 0
                    : String(a)
                : void 0;
            return (
              n.issues.push({
                expected: 'number',
                code: 'invalid_type',
                input: a,
                inst: t,
                ...(o ? { received: o } : {}),
              }),
              n
            );
          }));
      }),
      iZ = tB('$ZodNumberFormat', (t, r) => {
        (nO.init(t, r), iC.init(t, r));
      }),
      iL = tB('$ZodBoolean', (t, r) => {
        (nq.init(t, r),
          (t._zod.pattern = nr),
          (t._zod.parse = (n, i) => {
            if (r.coerce)
              try {
                n.value = !!n.value;
              } catch (t) {}
            let a = n.value;
            return (
              'boolean' == typeof a ||
                n.issues.push({ expected: 'boolean', code: 'invalid_type', input: a, inst: t }),
              n
            );
          }));
      }),
      iM = tB('$ZodBigInt', (t, r) => {
        (nq.init(t, r),
          (t._zod.pattern = r8),
          (t._zod.parse = (n, i) => {
            if (r.coerce)
              try {
                n.value = BigInt(n.value);
              } catch (t) {}
            return (
              'bigint' == typeof n.value ||
                n.issues.push({ expected: 'bigint', code: 'invalid_type', input: n.value, inst: t }),
              n
            );
          }));
      }),
      iV = tB('$ZodBigIntFormat', (t, r) => {
        (nN.init(t, r), iM.init(t, r));
      }),
      iB = tB('$ZodSymbol', (t, r) => {
        (nq.init(t, r),
          (t._zod.parse = (r, n) => {
            let i = r.value;
            return (
              'symbol' == typeof i ||
                r.issues.push({ expected: 'symbol', code: 'invalid_type', input: i, inst: t }),
              r
            );
          }));
      }),
      iJ = tB('$ZodUndefined', (t, r) => {
        (nq.init(t, r),
          (t._zod.pattern = ni),
          (t._zod.values = new Set([void 0])),
          (t._zod.parse = (r, n) => {
            let i = r.value;
            return (
              void 0 === i ||
                r.issues.push({ expected: 'undefined', code: 'invalid_type', input: i, inst: t }),
              r
            );
          }));
      }),
      iF = tB('$ZodNull', (t, r) => {
        (nq.init(t, r),
          (t._zod.pattern = nn),
          (t._zod.values = new Set([null])),
          (t._zod.parse = (r, n) => {
            let i = r.value;
            return (
              null === i || r.issues.push({ expected: 'null', code: 'invalid_type', input: i, inst: t }),
              r
            );
          }));
      }),
      iG = tB('$ZodAny', (t, r) => {
        (nq.init(t, r), (t._zod.parse = (t) => t));
      }),
      iW = tB('$ZodUnknown', (t, r) => {
        (nq.init(t, r), (t._zod.parse = (t) => t));
      }),
      iK = tB('$ZodNever', (t, r) => {
        (nq.init(t, r),
          (t._zod.parse = (r, n) => (
            r.issues.push({ expected: 'never', code: 'invalid_type', input: r.value, inst: t }),
            r
          )));
      }),
      iq = tB('$ZodVoid', (t, r) => {
        (nq.init(t, r),
          (t._zod.parse = (r, n) => {
            let i = r.value;
            return (
              void 0 === i || r.issues.push({ expected: 'void', code: 'invalid_type', input: i, inst: t }),
              r
            );
          }));
      }),
      iH = tB('$ZodDate', (t, r) => {
        (nq.init(t, r),
          (t._zod.parse = (n, i) => {
            if (r.coerce)
              try {
                n.value = new Date(n.value);
              } catch (t) {}
            let a = n.value,
              o = a instanceof Date;
            return (
              (o && !Number.isNaN(a.getTime())) ||
                n.issues.push({
                  expected: 'date',
                  code: 'invalid_type',
                  input: a,
                  ...(o ? { received: 'Invalid Date' } : {}),
                  inst: t,
                }),
              n
            );
          }));
      });
    function iX(t, r, n) {
      (t.issues.length && r.issues.push(...tf(n, t.issues)), (r.value[n] = t.value));
    }
    let iY = tB('$ZodArray', (t, r) => {
      nq.init(t, r);
      let n = tW.memoizer;
      (n?.attach(t),
        (t._zod.parse = (i, a) => {
          let o = i.value;
          if (!Array.isArray(o))
            return (i.issues.push({ expected: 'array', code: 'invalid_type', input: o, inst: t }), i);
          i.value = n ? n.alloc(t, i, Array(o.length), a) : Array(o.length);
          let s = [],
            u = a?.abortEarly;
          for (let t = 0; t < o.length; t++) {
            let n = o[t],
              l = r.element._zod.run({ value: n, issues: [] }, a);
            if (l instanceof Promise) s.push(l.then((r) => iX(r, i, t)));
            else if ((iX(l, i, t), u && 0 !== l.issues.length && td(l))) break;
          }
          return s.length ? Promise.all(s).then(() => i) : i;
        }));
    });
    function iQ(t, r, n, i, a, o) {
      let s = n in i,
        u = 'optional' === o;
      if (s || !u || 'optional' !== a) {
        if (t.issues.length) {
          if (void 0 !== a && u && !s) return;
          r.issues.push(...tf(n, t.issues));
        }
        if (!s && void 0 === a) {
          t.issues.length ||
            r.issues.push({ code: 'invalid_type', expected: 'nonoptional', input: void 0, path: [n] });
          return;
        }
        void 0 === t.value
          ? (s || ('defaulted' === a && !u)) && (r.value[n] = void 0)
          : (r.value[n] = t.value);
      }
    }
    let i0 = [];
    function i4(t) {
      let r = Object.keys(t.shape),
        n = Object.getOwnPropertySymbols(t.shape),
        i = n.length ? n : i0,
        a = i.length ? [...r, ...i] : r;
      for (let r of a)
        if (!t.shape?.[r]?._zod?.traits?.has('$ZodType'))
          throw Error(`Invalid element at key "${String(r)}": expected a Zod schema`);
      let o = e5(t.shape);
      return {
        ...t,
        allKeys: a,
        symbolKeys: i,
        keySet: new Set(r),
        numKeys: r.length,
        optionalKeys: new Set(o),
      };
    }
    function i1(t, r, n, i, a, o, s) {
      let u = [],
        l = a.keySet,
        d = a.catchall._zod,
        c = d.def.type,
        f = d.optin,
        m = d.optout,
        p = 0;
      for (let a in r) {
        if (s && n.issues.length !== p) {
          if (td(n, p)) break;
          p = n.issues.length;
        }
        if (l.has(a)) continue;
        if ('__proto__' === a) {
          'never' === c && u.push(a);
          continue;
        }
        if ('never' === c) {
          u.push(a);
          continue;
        }
        let o = d.run({ value: r[a], issues: [] }, i);
        o instanceof Promise ? t.push(o.then((t) => iQ(t, n, a, r, f, m))) : iQ(o, n, a, r, f, m);
      }
      return (u.length &&
        n.issues.push({ code: 'unrecognized_keys', keys: u, input: r, inst: o, continue: !0 }),
      t.length)
        ? Promise.all(t).then(() => n)
        : n;
    }
    let i6 = tB('$ZodObject', (t, r) => {
        let n;
        nq.init(t, r);
        let i = Object.getOwnPropertyDescriptor(r, 'shape'),
          a = i?.get ? i.get.raw : (r.shape ?? {});
        if (a) {
          let t = () => {
            let n = { ...a };
            return (Object.defineProperty(r, 'shape', { value: n }), (t.raw = n), n);
          };
          ((t.raw = a), Object.defineProperty(r, 'shape', { get: t }));
        }
        let o = eN(() => i4(r));
        tj(t, 'propValues', (t) => {
          let r = t.def.shape,
            n = {};
          for (let t in r) {
            let i = r[t]._zod;
            if (i.values) {
              for (let r of (Object.prototype.hasOwnProperty.call(n, t) || eT(n, t, new Set()), i.values))
                n[t].add(r);
              void 0 !== i.optin && n[t].add(void 0);
            }
          }
          return n;
        });
        let s = r.catchall,
          u = tW.memoizer;
        (u?.attach(t),
          (t._zod.parse = (r, i) => {
            n ?? (n = o.value);
            let a = r.value;
            if (!eq(a))
              return (r.issues.push({ expected: 'object', code: 'invalid_type', input: a, inst: t }), r);
            r.value = u ? u.alloc(t, r, {}, i) : {};
            let l = [],
              d = n.shape,
              c = i?.abortEarly,
              f = r.issues.length;
            for (let t of n.allKeys) {
              if (c && r.issues.length !== f) {
                if (td(r, f)) break;
                f = r.issues.length;
              }
              if ('__proto__' === t) continue;
              let n = d[t],
                o = n._zod.optin,
                s = n._zod.optout,
                u = n._zod.run({ value: a[t], issues: [] }, i);
              u instanceof Promise ? l.push(u.then((n) => iQ(n, r, t, a, o, s))) : iQ(u, r, t, a, o, s);
            }
            return s ? i1(l, a, r, i, o.value, t, !0 === c) : l.length ? Promise.all(l).then(() => r) : r;
          }));
      }),
      i2 = tB('$ZodObjectJIT', (t, r) => {
        let n, i;
        i6.init(t, r);
        let a = t._zod.parse,
          o = eN(() => i4(r)),
          s = tW.memoizer,
          u = !tW.jitless,
          l = u && eH.value,
          d = r.catchall;
        t._zod.parse = (c, f) => {
          i ?? (i = o.value);
          let m = c.value;
          return eq(m)
            ? u && l && f?.async === !1 && !0 !== f.jitless
              ? (n ||
                  (n = ((r) => {
                    let n = o.value,
                      i = n.symbolKeys,
                      a = new nW(['payload', 'ctx'], { shape: r, inst: t, memo: s, syms: i }),
                      u = (t) => `shape[${t}]._zod.run({ value: input[${t}], issues: [] }, ctx)`,
                      l = (t, r) => `
          let ${t}_ab = false;
          for (let i = 0; i < ${t}.issues.length; i++) {
            const iss = ${t}.issues[i];
            iss.path = iss.path ? [${r}, ...iss.path] : [${r}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${t}_ab = true;
          }
          if (${t}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
                    a.write('const input = payload.value;');
                    let d = Object.create(null),
                      c = 0;
                    for (let t of n.allKeys) d[t] = `key_${c++}`;
                    for (let t of (a.write(
                      s ? 'const newResult = memo.alloc(inst, payload, {}, ctx);' : 'const newResult = {};',
                    ),
                    n.allKeys)) {
                      if ('__proto__' === t) continue;
                      let n = d[t],
                        o = 'symbol' == typeof t ? `syms[${i.indexOf(t)}]` : eG(t),
                        s = `${o} in input`,
                        c = r[t],
                        f = c?._zod?.optin,
                        m = void 0 !== f,
                        p = c?._zod?.optout === 'optional';
                      if ((a.write(`const ${n} = ${u(o)};`), m && p)) {
                        let t =
                          'optional' === f ? `${n}_present` : `${n}.value !== undefined || ${n}_present`;
                        a.write(`
        const ${n}_present = ${s};
        if (!${n}.issues.length || ${n}_present) {
          if (${n}.issues.length) {${l(n, o)}
          }

          if (${t}) {
            newResult[${o}] = ${n}.value;
          }
        }

      `);
                      } else
                        m
                          ? (a.write(`
        if (${n}.issues.length) {${l(n, o)}
        }
      `),
                            'defaulted' === f
                              ? a.write(`newResult[${o}] = ${n}.value;`)
                              : a.write(`
        if (${n}.value !== undefined || ${s}) {
          newResult[${o}] = ${n}.value;
        }
      `))
                          : a.write(`
        const ${n}_present = ${s};
        if (${n}.issues.length) {${l(n, o)}
        }
        if (!${n}_present && !${n}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${o}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${n}_present) {
          newResult[${o}] = ${n}.value;
        }

      `);
                    }
                    return (a.write('payload.value = newResult;'), a.write('return payload;'), a.compile());
                  })(r.shape)),
                (c = n(c, f)),
                d)
                ? i1([], m, c, f, i, t, f?.abortEarly === !0)
                : c
              : a(c, f)
            : (c.issues.push({ expected: 'object', code: 'invalid_type', input: m, inst: t }), c);
        };
      });
    function i9(t, r, n, i) {
      for (let n of t) if (0 === n.issues.length) return ((r.value = n.value), r);
      let a = t.filter((t) => !td(t));
      return 1 === a.length
        ? ((r.value = a[0].value), a[0])
        : (r.issues.push({
            code: 'invalid_union',
            input: r.value,
            inst: n,
            errors: t.map((t) => t.issues.map((t) => tv(t, i, tK()))),
          }),
          r);
    }
    let i3 = tB('$ZodUnion', (t, r) => {
      (nq.init(t, r),
        tj(t, 'optin', (t) =>
          t.def.options.some((t) => 'defaulted' === t._zod.optin)
            ? 'defaulted'
            : t.def.options.some((t) => void 0 !== t._zod.optin)
              ? 'optional'
              : void 0,
        ),
        tj(t, 'optout', (t) =>
          t.def.options.some((t) => 'optional' === t._zod.optout) ? 'optional' : void 0,
        ),
        tj(t, 'values', (t) => {
          if (t.def.options.every((t) => t._zod.values))
            return new Set(t.def.options.flatMap((t) => Array.from(t._zod.values)));
        }),
        tj(t, 'pattern', (t) => {
          if (t.def.options.every((t) => t._zod.pattern)) {
            let r = t.def.options.map((t) => t._zod.pattern);
            return RegExp(`^(${r.map((t) => eP(t.source)).join('|')})$`);
          }
        }));
      let n = 1 === r.options.length ? r.options[0]._zod.run : null;
      t._zod.parse = (i, a) => {
        if (n) return n(i, a);
        let o = !1,
          s = [];
        for (let t of r.options) {
          let r = t._zod.run({ value: i.value, issues: [] }, a);
          if (r instanceof Promise) (s.push(r), (o = !0));
          else {
            if (0 === r.issues.length) return r;
            s.push(r);
          }
        }
        return o ? Promise.all(s).then((r) => i9(r, i, t, a)) : i9(s, i, t, a);
      };
    });
    function i7(t, r, n, i) {
      let a = [];
      for (let r = 0; r < t.length; r++) 0 === t[r].issues.length && a.push(r);
      return (
        1 === a.length
          ? (r.value = t[a[0]].value)
          : 0 === a.length
            ? r.issues.push({
                code: 'invalid_union',
                input: r.value,
                inst: n,
                errors: t.map((t) => t.issues.map((t) => tv(t, i, tK()))),
              })
            : r.issues.push({
                code: 'invalid_union',
                input: r.value,
                inst: n,
                errors: [],
                inclusive: !1,
                matches: a,
              }),
        r
      );
    }
    let i5 = tB('$ZodXor', (t, r) => {
      (i3.init(t, r), (r.inclusive = !1));
      let n = 1 === r.options.length ? r.options[0]._zod.run : null;
      t._zod.parse = (i, a) => {
        if (n) return n(i, a);
        let o = !1,
          s = [];
        for (let t of r.options) {
          let r = t._zod.run({ value: i.value, issues: [] }, a);
          r instanceof Promise ? (s.push(r), (o = !0)) : s.push(r);
        }
        return o ? Promise.all(s).then((r) => i7(r, i, t, a)) : i7(s, i, t, a);
      };
    });
    function i8(t, r) {
      let n = t._zod,
        i = n.bag.optionsMap;
      i || ((i = ae(n.def)), (n.bag.optionsMap = i));
      let a = i.get(r);
      if (null === a) throw Error(`Ambiguous discriminator value "${String(r)}"`);
      return a;
    }
    function ae(t) {
      let r = new Map();
      for (let n of t.options) {
        let i = n._zod.propValues?.[t.discriminator];
        if (!i || 0 === i.size)
          throw Error(`Invalid discriminated union option at index "${t.options.indexOf(n)}"`);
        for (let t of i)
          if (r.has(t)) {
            if (void 0 !== t) throw Error(`Duplicate discriminator value "${String(t)}"`);
            r.set(t, null);
          } else r.set(t, n);
      }
      return r;
    }
    let at = tB('$ZodDiscriminatedUnion', (t, r) => {
        ((r.inclusive = !1), i3.init(t, r));
        let n = t._zod.parse;
        (tj(t, 'propValues', (t) => {
          let r = {},
            n = 0;
          for (let i of t.def.options) {
            let a = i._zod.propValues;
            if (!a || 0 === Object.keys(a).length)
              throw Error(`Invalid discriminated union option at index "${t.def.options.indexOf(i)}"`);
            for (let [i, o] of (a[t.def.discriminator]?.has(void 0) && n++, Object.entries(a)))
              for (let t of (Object.prototype.hasOwnProperty.call(r, i) || eT(r, i, new Set()), o))
                r[i].add(t);
          }
          return (!t.def.unionFallback && n > 1 && r[t.def.discriminator]?.delete(void 0), r);
        }),
          r.options.forEach((t, n) => {
            let i = ej(t._zod.def);
            if (i && !Object.prototype.hasOwnProperty.call(i, r.discriminator))
              throw Error(`Invalid discriminated union option at index "${n}"`);
          }));
        let i = eN(() => ae(r));
        t._zod.parse = (a, o) => {
          let s = a.value;
          if (!eq(s))
            return (a.issues.push({ code: 'invalid_type', expected: 'object', input: s, inst: t }), a);
          let u = s?.[r.discriminator],
            l = i.value.get(u);
          return l && (void 0 !== u || 'backward' !== o.direction)
            ? l._zod.run(a, o)
            : r.unionFallback || 'backward' === o.direction
              ? n(a, o)
              : (a.issues.push({
                  code: 'invalid_union',
                  errors: [],
                  note: 'No matching discriminator',
                  discriminator: r.discriminator,
                  options: Array.from(i.value.keys()).filter((t) => null !== i.value.get(t)),
                  input: s,
                  path: [r.discriminator],
                  inst: t,
                }),
                a);
        };
      }),
      ar = tB('$ZodIntersection', (t, r) => {
        (nq.init(t, r),
          (t._zod.parse = (t, n) => {
            let i = t.value,
              a = r.left._zod.run({ value: i, issues: [] }, n),
              o = r.right._zod.run({ value: i, issues: [] }, n);
            return a instanceof Promise || o instanceof Promise
              ? Promise.all([a, o]).then(([r, n]) => ai(t, r, n))
              : ai(t, a, o);
          }));
      });
    function an(t, r) {
      if (t === r || (t instanceof Date && r instanceof Date && +t == +r)) return { valid: !0, data: t };
      if (eX(t) && eX(r)) {
        let n = Object.keys(r),
          i = Object.keys(t).filter((t) => -1 !== n.indexOf(t)),
          a = { ...t, ...r };
        for (let n of (Object.prototype.hasOwnProperty.call(a, '__proto__') && delete a.__proto__, i)) {
          if ('__proto__' === n) continue;
          let i = an(t[n], r[n]);
          if (!i.valid) return { valid: !1, mergeErrorPath: [n, ...i.mergeErrorPath] };
          a[n] = i.data;
        }
        return { valid: !0, data: a };
      }
      if (Array.isArray(t) && Array.isArray(r)) {
        if (t.length !== r.length) return { valid: !1, mergeErrorPath: [] };
        let n = [];
        for (let i = 0; i < t.length; i++) {
          let a = an(t[i], r[i]);
          if (!a.valid) return { valid: !1, mergeErrorPath: [i, ...a.mergeErrorPath] };
          n.push(a.data);
        }
        return { valid: !0, data: n };
      }
      return { valid: !1, mergeErrorPath: [] };
    }
    function ai(t, r, n) {
      let i,
        a = new Map(),
        o = new Map(),
        s = (t, r) => {
          let n;
          if ('unrecognized_keys' !== t.code || t.path?.length)
            if ('invalid_key' !== t.code || 'record' !== t.origin || t.path?.length !== 1) return !1;
            else {
              let r = String(t.path[0]);
              (o.has(r) || o.set(r, t), (n = [r]));
            }
          else (i ?? (i = t), (n = t.keys));
          for (let t of n) (a.has(t) || a.set(t, {}), (a.get(t)[r] = !0));
          return !0;
        };
      for (let n of r.issues) s(n, 'l') || t.issues.push(n);
      for (let r of n.issues) s(r, 'r') || t.issues.push(r);
      let u = [...a].filter(([, t]) => t.l && t.r).map(([t]) => t);
      if (u.length) {
        let r = i ? u.filter((t) => i.keys.includes(t)) : [];
        for (let n of (r.length && t.issues.push({ ...i, keys: r }), u))
          !r.includes(n) && o.has(n) && t.issues.push(o.get(n));
      }
      let l = an(r.value, n.value);
      if (!l.valid) {
        if (td(t)) return t;
        throw Error(`Unmergable intersection. Error path: ${JSON.stringify(l.mergeErrorPath)}`);
      }
      return ((t.value = l.data), t);
    }
    let aa = tB('$ZodTuple', (t, r) => {
      nq.init(t, r);
      let n = r.items,
        i = tW.memoizer;
      (i?.attach(t),
        (t._zod.parse = (a, o) => {
          let s = a.value;
          if (!Array.isArray(s))
            return (a.issues.push({ input: s, inst: t, expected: 'tuple', code: 'invalid_type' }), a);
          a.value = i ? i.alloc(t, a, [], o) : [];
          let u = [],
            l = ao(n, 'optin'),
            d = ao(n, 'optout');
          if (!r.rest) {
            if (s.length < l)
              return (
                a.issues.push({
                  code: 'too_small',
                  minimum: l,
                  inclusive: !0,
                  input: s,
                  inst: t,
                  origin: 'array',
                }),
                a
              );
            s.length > n.length &&
              a.issues.push({
                code: 'too_big',
                maximum: n.length,
                inclusive: !0,
                input: s,
                inst: t,
                origin: 'array',
              });
          }
          let c = Array(n.length),
            f = r.rest ? o?.abortEarly : void 0,
            m = !1;
          for (let t = 0; t < n.length; t++) {
            let r = n[t]._zod.run({ value: s[t], issues: [] }, o);
            r instanceof Promise
              ? u.push(
                  r.then((r) => {
                    c[t] = r;
                  }),
                )
              : ((c[t] = r), f && !m && r.issues.length && (m = td(r)));
          }
          if (r.rest && !m) {
            let t = n.length - 1,
              i = s.slice(n.length),
              l = a.issues.length;
            for (let n of i) {
              if (f && a.issues.length !== l) {
                if (td(a, l)) break;
                l = a.issues.length;
              }
              t++;
              let i = r.rest._zod.run({ value: n, issues: [] }, o);
              i instanceof Promise ? u.push(i.then((r) => as(r, a, t))) : as(i, a, t);
            }
          }
          return u.length ? Promise.all(u).then(() => au(c, a, n, s, d)) : au(c, a, n, s, d);
        }));
    });
    function ao(t, r) {
      for (let n = t.length - 1; n >= 0; n--)
        if (!('optin' === r ? void 0 !== t[n]._zod.optin : 'optional' === t[n]._zod.optout)) return n + 1;
      return 0;
    }
    function as(t, r, n) {
      (t.issues.length && r.issues.push(...tf(n, t.issues)), (r.value[n] = t.value));
    }
    function au(t, r, n, i, a) {
      for (let o = 0; o < n.length; o++) {
        let s = t[o],
          u = o < i.length;
        if (!u && o >= a && 'optional' === n[o]._zod.optin) {
          r.value.length = o;
          break;
        }
        if (s.issues.length) {
          if (!u && o >= a) {
            r.value.length = o;
            break;
          }
          r.issues.push(...tf(o, s.issues));
        }
        r.value[o] = s.value;
      }
      for (let t = r.value.length - 1; t >= i.length; t--)
        if ('optional' === n[t]._zod.optout && void 0 === r.value[t]) r.value.length = t;
        else break;
      return r;
    }
    let al = tB('$ZodRecord', (t, r) => {
        nq.init(t, r);
        let n = tW.memoizer;
        (n?.attach(t),
          (t._zod.parse = (i, a) => {
            let o = i.value;
            if (!eX(o))
              return (i.issues.push({ expected: 'record', code: 'invalid_type', input: o, inst: t }), i);
            let s = [],
              u = r.keyType._zod.values;
            if (u && !r.partial) {
              let l;
              i.value = n ? n.alloc(t, i, {}, a) : {};
              let d = new Set();
              for (let n of u)
                if ('string' == typeof n || 'number' == typeof n || 'symbol' == typeof n) {
                  if ((d.add('number' == typeof n ? n.toString() : n), '__proto__' === n)) continue;
                  let u = r.keyType._zod.run({ value: n, issues: [] }, a);
                  if (u instanceof Promise)
                    throw Error('Async schemas not supported in object keys currently');
                  if (u.issues.length) {
                    i.issues.push({
                      code: 'invalid_key',
                      origin: 'record',
                      issues: u.issues.map((t) => tv(t, a, tK())),
                      input: n,
                      path: [n],
                      inst: t,
                    });
                    continue;
                  }
                  let l = u.value;
                  if ('__proto__' === l) continue;
                  let c = r.valueType._zod.run({ value: o[n], issues: [] }, a);
                  c instanceof Promise
                    ? s.push(
                        c.then((t) => {
                          (t.issues.length && i.issues.push(...tf(n, t.issues)), (i.value[l] = t.value));
                        }),
                      )
                    : (c.issues.length && i.issues.push(...tf(n, c.issues)), (i.value[l] = c.value));
                }
              for (let t in o)
                if (!d.has(t))
                  if ('loose' === r.mode) {
                    if ('__proto__' === t) continue;
                    i.value[t] = o[t];
                  } else (l = l ?? []).push(t);
              l &&
                l.length > 0 &&
                i.issues.push({ code: 'unrecognized_keys', input: o, inst: t, keys: l, continue: !0 });
            } else {
              let l;
              for (let d of ((i.value = n ? n.alloc(t, i, {}, a) : {}), Reflect.ownKeys(o))) {
                if ('__proto__' === d || !Object.prototype.propertyIsEnumerable.call(o, d)) continue;
                let n = r.keyType._zod.run({ value: d, issues: [] }, a);
                if (n instanceof Promise) throw Error('Async schemas not supported in object keys currently');
                if ('string' == typeof d && nt.test(d) && n.issues.length) {
                  let t = r.keyType._zod.run({ value: Number(d), issues: [] }, a);
                  if (t instanceof Promise)
                    throw Error('Async schemas not supported in object keys currently');
                  0 === t.issues.length && (n = t);
                }
                if (n.issues.length) {
                  'loose' === r.mode
                    ? (i.value[d] = o[d])
                    : u
                      ? (l = l ?? []).push(d)
                      : i.issues.push({
                          code: 'invalid_key',
                          origin: 'record',
                          issues: n.issues.map((t) => tv(t, a, tK())),
                          input: d,
                          path: [d],
                          inst: t,
                        });
                  continue;
                }
                let c = n.value;
                if ('__proto__' === c) continue;
                let f = r.valueType._zod.run({ value: o[d], issues: [] }, a);
                f instanceof Promise
                  ? s.push(
                      f.then((t) => {
                        (t.issues.length && i.issues.push(...tf(d, t.issues)), (i.value[c] = t.value));
                      }),
                    )
                  : (f.issues.length && i.issues.push(...tf(d, f.issues)), (i.value[c] = f.value));
              }
              l &&
                l.length > 0 &&
                i.issues.push({ code: 'unrecognized_keys', input: o, inst: t, keys: l, continue: !0 });
            }
            return s.length ? Promise.all(s).then(() => i) : i;
          }));
      }),
      ad = tB('$ZodMap', (t, r) => {
        nq.init(t, r);
        let n = tW.memoizer;
        (n?.attach(t),
          (t._zod.parse = (i, a) => {
            let o = i.value;
            if (!(o instanceof Map))
              return (i.issues.push({ expected: 'map', code: 'invalid_type', input: o, inst: t }), i);
            let s = [];
            i.value = n ? n.alloc(t, i, new Map(), a) : new Map();
            let u = a?.abortEarly,
              l = i.issues.length;
            for (let [n, d] of o) {
              if (u && i.issues.length !== l) {
                if (td(i, l)) break;
                l = i.issues.length;
              }
              let c = r.keyType._zod.run({ value: n, issues: [] }, a),
                f = r.valueType._zod.run({ value: d, issues: [] }, a);
              c instanceof Promise || f instanceof Promise
                ? s.push(
                    Promise.all([c, f]).then(([r, s]) => {
                      ac(r, s, i, n, o, t, a);
                    }),
                  )
                : ac(c, f, i, n, o, t, a);
            }
            return s.length ? Promise.all(s).then(() => i) : i;
          }));
      });
    function ac(t, r, n, i, a, o, s) {
      (t.issues.length &&
        (e4.has(typeof i)
          ? n.issues.push(...tf(i, t.issues))
          : n.issues.push({
              code: 'invalid_key',
              origin: 'map',
              input: a,
              inst: o,
              issues: t.issues.map((t) => tv(t, s, tK())),
            })),
        r.issues.length &&
          (e4.has(typeof i)
            ? n.issues.push(...tf(i, r.issues))
            : n.issues.push({
                origin: 'map',
                code: 'invalid_element',
                input: a,
                inst: o,
                key: i,
                issues: r.issues.map((t) => tv(t, s, tK())),
              })),
        n.value.set(t.value, r.value));
    }
    let af = tB('$ZodSet', (t, r) => {
      nq.init(t, r);
      let n = tW.memoizer;
      (n?.attach(t),
        (t._zod.parse = (i, a) => {
          let o = i.value;
          if (!(o instanceof Set))
            return (i.issues.push({ input: o, inst: t, expected: 'set', code: 'invalid_type' }), i);
          let s = [];
          i.value = n ? n.alloc(t, i, new Set(), a) : new Set();
          let u = a?.abortEarly,
            l = i.issues.length;
          for (let t of o) {
            if (u && i.issues.length !== l) {
              if (td(i, l)) break;
              l = i.issues.length;
            }
            let n = r.valueType._zod.run({ value: t, issues: [] }, a);
            n instanceof Promise ? s.push(n.then((t) => am(t, i))) : am(n, i);
          }
          return s.length ? Promise.all(s).then(() => i) : i;
        }));
    });
    function am(t, r) {
      (t.issues.length && r.issues.push(...t.issues), r.value.add(t.value));
    }
    let ap = tB('$ZodEnum', (t, r) => {
        nq.init(t, r);
        let n = eI(r.entries),
          i = new Set(n);
        ((t._zod.values = i),
          tj(t, 'pattern', (t) => {
            let r = eI(t.def.entries).filter((t) => e4.has(typeof t));
            return new RegExp(r.length ? `^(${r.map((t) => e6(t.toString())).join('|')})$` : '^[^\\s\\S]$');
          }),
          (t._zod.parse = (r, a) => {
            let o = r.value;
            return (i.has(o) || r.issues.push({ code: 'invalid_value', values: n, input: o, inst: t }), r);
          }));
      }),
      av = tB('$ZodLiteral', (t, r) => {
        nq.init(t, r);
        let n = new Set(r.values);
        ((t._zod.values = n),
          tj(t, 'pattern', (t) => {
            let r = t.def.values;
            return new RegExp(
              r.length
                ? `^(${r.map((t) => ('string' == typeof t ? e6(t) : t ? e6(t.toString()) : String(t))).join('|')})$`
                : '^[^\\s\\S]$',
            );
          }),
          (t._zod.parse = (i, a) => {
            let o = i.value;
            return (
              n.has(o) || i.issues.push({ code: 'invalid_value', values: r.values, input: o, inst: t }),
              i
            );
          }));
      }),
      ag = tB('$ZodFile', (t, r) => {
        (nq.init(t, r),
          (t._zod.parse = (r, n) => {
            let i = r.value;
            return (
              i instanceof File ||
                r.issues.push({ expected: 'file', code: 'invalid_type', input: i, inst: t }),
              r
            );
          }));
      }),
      ah = tB('$ZodTransform', (t, r) => {
        (nq.init(t, r),
          (t._zod.optin = 'optional'),
          tW.memoizer?.guard(t),
          (t._zod.parse = (n, i) => {
            if ('backward' === i.direction) throw new tG(t.constructor.name);
            let a = r.transform(n.value, n);
            if (i.async)
              return (a instanceof Promise ? a : Promise.resolve(a)).then((t) => ((n.value = t), n));
            if (a instanceof Promise) throw new tF();
            return ((n.value = a), n);
          }));
      });
    function a$(t, r) {
      return ((t.value = r.issues.length ? void 0 : r.value), t);
    }
    let ay = tB('$ZodOptional', (t, r) => {
        (nq.init(t, r),
          tj(t, 'optin', (t) => ('defaulted' === t.def.innerType._zod.optin ? 'defaulted' : 'optional')),
          (t._zod.optout = 'optional'),
          tj(t, 'values', (t) => {
            let r = t.def.innerType._zod.values;
            return r ? new Set([...r, void 0]) : void 0;
          }),
          tj(t, 'pattern', (t) => {
            let r = t.def.innerType._zod.pattern;
            return r ? RegExp(`^(${eP(r.source)})?$`) : void 0;
          }),
          (t._zod.parse = (t, n) => {
            if (void 0 === t.value) {
              if ('defaulted' !== r.innerType._zod.optin) return t;
              let i = r.innerType._zod.run({ value: t.value, issues: [] }, n);
              return i instanceof Promise ? i.then((r) => a$(t, r)) : a$(t, i);
            }
            return r.innerType._zod.run(t, n);
          }));
      }),
      a_ = tB('$ZodExactOptional', (t, r) => {
        (ay.init(t, r),
          tj(t, 'values', (t) => t.def.innerType._zod.values),
          tj(t, 'pattern', (t) => t.def.innerType._zod.pattern),
          (t._zod.parse = (t, n) => r.innerType._zod.run(t, n)));
      }),
      ab = tB('$ZodNullable', (t, r) => {
        (nq.init(t, r),
          tj(t, 'optin', (t) => t.def.innerType._zod.optin),
          tj(t, 'optout', (t) => t.def.innerType._zod.optout),
          tj(t, 'pattern', (t) => {
            let r = t.def.innerType._zod.pattern;
            return r ? RegExp(`^(${eP(r.source)}|null)$`) : void 0;
          }),
          tj(t, 'values', (t) =>
            t.def.innerType._zod.values ? new Set([...t.def.innerType._zod.values, null]) : void 0,
          ),
          (t._zod.parse = (t, n) => (null === t.value ? t : r.innerType._zod.run(t, n))));
      }),
      ax = tB('$ZodDefault', (t, r) => {
        (nq.init(t, r),
          (t._zod.optin = 'defaulted'),
          tj(t, 'values', (t) => t.def.innerType._zod.values),
          (t._zod.parse = (t, n) => {
            if ('backward' === n.direction) return r.innerType._zod.run(t, n);
            if (void 0 === t.value) return ((t.value = r.defaultValue), t);
            let i = r.innerType._zod.run(t, n);
            return i instanceof Promise ? i.then((t) => aw(t, r)) : aw(i, r);
          }));
      });
    function aw(t, r) {
      return (void 0 === t.value && (t.value = r.defaultValue), t);
    }
    let aI = tB('$ZodPrefault', (t, r) => {
        (nq.init(t, r),
          (t._zod.optin = 'defaulted'),
          tj(t, 'values', (t) => t.def.innerType._zod.values),
          (t._zod.parse = (t, n) => (
            'backward' === n.direction || (void 0 === t.value && (t.value = r.defaultValue)),
            r.innerType._zod.run(t, n)
          )));
      }),
      ak = tB('$ZodNonOptional', (t, r) => {
        (nq.init(t, r),
          tj(t, 'values', (t) => {
            let r = t.def.innerType._zod.values;
            return r ? new Set([...r].filter((t) => void 0 !== t)) : void 0;
          }),
          (t._zod.parse = (n, i) => {
            let a = r.innerType._zod.run(n, i);
            return a instanceof Promise ? a.then((r) => aS(r, t)) : aS(a, t);
          }));
      });
    function aS(t, r) {
      return (
        t.issues.length ||
          void 0 !== t.value ||
          t.issues.push({ code: 'invalid_type', expected: 'nonoptional', input: t.value, inst: r }),
        t
      );
    }
    let aO = tB('$ZodSuccess', (t, r) => {
      (nq.init(t, r),
        (t._zod.parse = (t, n) => {
          if ('backward' === n.direction) throw new tG('ZodSuccess');
          let i = r.innerType._zod.run(t, n);
          return i instanceof Promise
            ? i.then((r) => ((t.value = 0 === r.issues.length), t))
            : ((t.value = 0 === i.issues.length), t);
        }));
    });
    function aN(t, r, n, i) {
      return (
        r.issues.length
          ? (t.value = n.catchValue({
              ...r,
              value: t.value,
              error: { issues: r.issues.map((t) => tv(t, i, tK())) },
              input: t.value,
            }))
          : ((t.value = r.value), r.memo && (t.memo = !0)),
        t
      );
    }
    let aE = tB('$ZodCatch', (t, r) => {
        (nq.init(t, r),
          tj(t, 'optin', (t) => ('defaulted' === t.def.innerType._zod.optin ? 'defaulted' : 'optional')),
          tj(t, 'optout', (t) => t.def.innerType._zod.optout),
          tj(t, 'values', (t) => t.def.innerType._zod.values),
          (t._zod.parse = (t, n) => {
            if ('backward' === n.direction) return r.innerType._zod.run(t, n);
            let i = r.innerType._zod.run({ value: t.value, issues: [] }, n);
            return i instanceof Promise ? i.then((i) => aN(t, i, r, n)) : aN(t, i, r, n);
          }));
      }),
      aP = tB('$ZodNaN', (t, r) => {
        (nq.init(t, r),
          (t._zod.parse = (r, n) => (
            ('number' == typeof r.value && Number.isNaN(r.value)) ||
              r.issues.push({ input: r.value, inst: t, expected: 'nan', code: 'invalid_type' }),
            r
          )));
      }),
      aA = tB('$ZodPipe', (t, r) => {
        (nq.init(t, r),
          tj(t, 'values', (t) => t.def.in._zod.values),
          tj(t, 'optin', (t) => t.def.in._zod.optin),
          tj(t, 'optout', (t) => t.def.out._zod.optout),
          tj(t, 'propValues', (t) => t.def.in._zod.propValues),
          (t._zod.parse = (t, n) => {
            if ('backward' === n.direction) {
              let i = r.out._zod.run(t, n);
              return i instanceof Promise ? i.then((t) => aD(t, r.in, n)) : aD(i, r.in, n);
            }
            let i = r.in._zod.run(t, n);
            return i instanceof Promise ? i.then((t) => aD(t, r.out, n)) : aD(i, r.out, n);
          }));
      });
    function aD(t, r, n) {
      return t.issues.some((t) => 'unrecognized_keys' !== t.code)
        ? ((t.aborted = !0), t)
        : r._zod.run({ value: t.value, issues: t.issues }, n);
    }
    let az = tB('$ZodCodec', (t, r) => {
      (nq.init(t, r),
        tj(t, 'values', (t) => t.def.in._zod.values),
        tj(t, 'optin', (t) => t.def.in._zod.optin),
        tj(t, 'optout', (t) => t.def.out._zod.optout),
        tj(t, 'propValues', (t) => t.def.in._zod.propValues),
        (t._zod.parse = (t, n) => {
          if ('forward' === (n.direction || 'forward')) {
            let i = r.in._zod.run(t, n);
            return i instanceof Promise ? i.then((t) => aU(t, r, n)) : aU(i, r, n);
          }
          {
            let i = r.out._zod.run(t, n);
            return i instanceof Promise ? i.then((t) => aU(t, r, n)) : aU(i, r, n);
          }
        }));
    });
    function aU(t, r, n) {
      if (t.issues.length) return ((t.aborted = !0), t);
      if ('forward' === (n.direction || 'forward')) {
        let i = r.transform(t.value, t);
        return i instanceof Promise ? i.then((i) => aT(t, i, r.out, n)) : aT(t, i, r.out, n);
      }
      {
        let i = r.reverseTransform(t.value, t);
        return i instanceof Promise ? i.then((i) => aT(t, i, r.in, n)) : aT(t, i, r.in, n);
      }
    }
    function aT(t, r, n, i) {
      return t.issues.length ? ((t.aborted = !0), t) : n._zod.run({ value: r, issues: t.issues }, i);
    }
    let aj = tB('$ZodPreprocess', (t, r) => {
        aA.init(t, r);
      }),
      aR = tB('$ZodReadonly', (t, r) => {
        (nq.init(t, r),
          tj(t, 'propValues', (t) => t.def.innerType._zod.propValues),
          tj(t, 'values', (t) => t.def.innerType._zod.values),
          tj(t, 'optin', (t) => t.def.innerType?._zod?.optin),
          tj(t, 'optout', (t) => t.def.innerType?._zod?.optout),
          (t._zod.parse = (t, n) => {
            if ('backward' === n.direction) return r.innerType._zod.run(t, n);
            let i = r.innerType._zod.run(t, n);
            return i instanceof Promise ? i.then(aC) : aC(i);
          }));
      });
    function aC(t) {
      return (t.memo || (t.value = Object.freeze(t.value)), t);
    }
    let aZ = tB('$ZodTemplateLiteral', (t, r) => {
        nq.init(t, r);
        let n = [];
        for (let t of r.parts)
          if ('object' == typeof t && null !== t) {
            let r = (function t(r) {
              let n = r._zod.def,
                i = r._zod.pattern?.source,
                a = n.innerType ?? r._zod.innerType;
              if (a) {
                let r = a._zod.pattern?.source,
                  n = t(a);
                return i && r && n && n !== r ? i.replace(eP(r), () => eP(n)) : i;
              }
              if (n.options) {
                let r = n.options.map(t);
                if (r.every(Boolean)) return `^(${r.map((t) => eP(t)).join('|')})$`;
              }
              return (function (t) {
                let r,
                  n,
                  i = t._zod.def,
                  a = i.pattern,
                  o = !!i.format?.includes('int');
                for (let t of i.checks ?? []) {
                  let i = t._zod.def;
                  (i.pattern && (a = i.pattern), o || (o = !!i.format?.includes('int')));
                  let s = i.minimum ?? i.length,
                    u = i.maximum ?? i.length;
                  (void 0 !== s && (void 0 === r || s > r) && (r = s),
                    void 0 !== u && (void 0 === n || u < n) && (n = u));
                }
                if (a) return a.source;
                if (void 0 !== r && void 0 !== n && r > n) return '(?!)';
                if (void 0 !== r || void 0 !== n) return r5({ minimum: r, maximum: n }).source;
                let s = t._zod.pattern;
                return (o && s === nt ? ne : s)?.source;
              })(r);
            })(t);
            if (!r)
              throw Error(`Invalid template literal part, no pattern found: ${[...t._zod.traits].shift()}`);
            n.push(eP(r));
          } else if (null === t || e1.has(typeof t)) n.push(e6(`${t}`));
          else throw Error(`Invalid template literal part: ${t}`);
        ((t._zod.pattern = RegExp(`^${n.join('')}$`)),
          (t._zod.parse = (n, i) => (
            'string' != typeof n.value
              ? n.issues.push({ input: n.value, inst: t, expected: 'string', code: 'invalid_type' })
              : ((t._zod.pattern.lastIndex = 0),
                t._zod.pattern.test(n.value) ||
                  n.issues.push({
                    input: n.value,
                    inst: t,
                    code: 'invalid_format',
                    format: r.format ?? 'template_literal',
                    pattern: t._zod.pattern.source,
                  })),
            n
          )));
      }),
      aL = tB(
        '$ZodFunction',
        (t, r) => (
          nq.init(t, r),
          Object.defineProperty(t, '_def', { value: r }),
          (t._zod.def = r),
          (t.implement = (r) => {
            if ('function' != typeof r) throw Error('implement() must be called with a function');
            return Object.defineProperty(
              function (...n) {
                let i = Reflect.apply(r, this, t._def.input ? t5(t._def.input, n) : n);
                return t._def.output ? t5(t._def.output, i) : i;
              },
              '_zod',
              { value: t._zod, enumerable: !1 },
            );
          }),
          (t.implementAsync = (r) => {
            if ('function' != typeof r) throw Error('implementAsync() must be called with a function');
            return Object.defineProperty(
              async function (...n) {
                let i = t._def.input ? await re(t._def.input, n) : n,
                  a = await Reflect.apply(r, this, i);
                return t._def.output ? await re(t._def.output, a) : a;
              },
              '_zod',
              { value: t._zod, enumerable: !1 },
            );
          }),
          (t._zod.parse = (r, n) => (
            'function' != typeof r.value
              ? r.issues.push({ code: 'invalid_type', expected: 'function', input: r.value, inst: t })
              : t._def.output && 'promise' === t._def.output._zod.def.type
                ? (r.value = t.implementAsync(r.value))
                : (r.value = t.implement(r.value)),
            r
          )),
          (t.input = (...r) => {
            let n = t.constructor;
            return new n(
              Array.isArray(r[0])
                ? {
                    type: 'function',
                    input: new aa({ type: 'tuple', items: r[0], rest: r[1] }),
                    output: t._def.output,
                  }
                : { type: 'function', input: r[0], output: t._def.output },
            );
          }),
          (t.output = (r) => new t.constructor({ type: 'function', input: t._def.input, output: r })),
          t
        ),
      ),
      aM = tB('$ZodPromise', (t, r) => {
        (nq.init(t, r),
          (t._zod.parse = (t, n) =>
            Promise.resolve(t.value).then((t) => r.innerType._zod.run({ value: t, issues: [] }, n))));
      }),
      aV = tB('$ZodLazy', (t, r) => {
        (nq.init(t, r),
          ez(t._zod, 'innerType', () => (r._cachedInner || (r._cachedInner = r.getter()), r._cachedInner)),
          tj(t, 'pattern', (t) => t.innerType?._zod?.pattern),
          tj(t, 'propValues', (t) => t.innerType?._zod?.propValues),
          tj(t, 'optin', (t) => t.innerType?._zod?.optin ?? void 0),
          tj(t, 'optout', (t) => t.innerType?._zod?.optout ?? void 0),
          (t._zod.parse = (r, n) => t._zod.innerType._zod.run(r, n)));
      }),
      aB = tB('$ZodCustom', (t, r) => {
        (n_.init(t, r),
          nq.init(t, r),
          (t._zod.parse = (t, r) => t),
          (t._zod.check = (n) => {
            let i = n.value,
              a = r.fn(i);
            if (a instanceof Promise) return a.then((r) => aJ(r, n, i, t));
            aJ(a, n, i, t);
          }));
      });
    function aJ(t, r, n, i) {
      if (!t) {
        let t = {
          code: 'custom',
          input: n,
          inst: i,
          path: [...(i._zod.def.path ?? [])],
          continue: !i._zod.def.abort,
        };
        (i._zod.def.params && (t.params = i._zod.def.params), r.issues.push(tb(t)));
      }
    }
    (t.s(
      [
        '$ZodAny',
        0,
        iG,
        '$ZodArray',
        0,
        iY,
        '$ZodBase64',
        0,
        ik,
        '$ZodBase64URL',
        0,
        iN,
        '$ZodBigInt',
        0,
        iM,
        '$ZodBigIntFormat',
        0,
        iV,
        '$ZodBoolean',
        0,
        iL,
        '$ZodCIDRv4',
        0,
        i_,
        '$ZodCIDRv6',
        0,
        ix,
        '$ZodCUID',
        0,
        ia,
        '$ZodCUID2',
        0,
        io,
        '$ZodCatch',
        0,
        aE,
        '$ZodCodec',
        0,
        az,
        '$ZodCreditCard',
        0,
        iD,
        '$ZodCustom',
        0,
        aB,
        '$ZodCustomStringFormat',
        0,
        iR,
        '$ZodDate',
        0,
        iH,
        '$ZodDefault',
        0,
        ax,
        '$ZodDiscriminatedUnion',
        0,
        at,
        '$ZodE164',
        0,
        iE,
        '$ZodEmail',
        0,
        n6,
        '$ZodEmoji',
        0,
        ir,
        '$ZodEnum',
        0,
        ap,
        '$ZodExactOptional',
        0,
        a_,
        '$ZodFile',
        0,
        ag,
        '$ZodFunction',
        0,
        aL,
        '$ZodGUID',
        0,
        n4,
        '$ZodIBAN',
        0,
        iU,
        '$ZodIPv4',
        0,
        iv,
        '$ZodIPv6',
        0,
        i$,
        '$ZodISODate',
        0,
        ic,
        '$ZodISODateTime',
        0,
        id,
        '$ZodISODuration',
        0,
        ip,
        '$ZodISOTime',
        0,
        im,
        '$ZodIntersection',
        0,
        ar,
        '$ZodJWT',
        0,
        ij,
        '$ZodKSUID',
        0,
        il,
        '$ZodLazy',
        0,
        aV,
        '$ZodLiteral',
        0,
        av,
        '$ZodMAC',
        0,
        iy,
        '$ZodMap',
        0,
        ad,
        '$ZodNaN',
        0,
        aP,
        '$ZodNanoID',
        0,
        ii,
        '$ZodNever',
        0,
        iK,
        '$ZodNonOptional',
        0,
        ak,
        '$ZodNull',
        0,
        iF,
        '$ZodNullable',
        0,
        ab,
        '$ZodNumber',
        0,
        iC,
        '$ZodNumberFormat',
        0,
        iZ,
        '$ZodObject',
        0,
        i6,
        '$ZodObjectJIT',
        0,
        i2,
        '$ZodOptional',
        0,
        ay,
        '$ZodPipe',
        0,
        aA,
        '$ZodPrefault',
        0,
        aI,
        '$ZodPreprocess',
        0,
        aj,
        '$ZodPromise',
        0,
        aM,
        '$ZodReadonly',
        0,
        aR,
        '$ZodRecord',
        0,
        al,
        '$ZodSet',
        0,
        af,
        '$ZodString',
        0,
        nQ,
        '$ZodStringFormat',
        0,
        n0,
        '$ZodSuccess',
        0,
        aO,
        '$ZodSymbol',
        0,
        iB,
        '$ZodTemplateLiteral',
        0,
        aZ,
        '$ZodTransform',
        0,
        ah,
        '$ZodTuple',
        0,
        aa,
        '$ZodType',
        0,
        nq,
        '$ZodULID',
        0,
        is,
        '$ZodURL',
        0,
        it,
        '$ZodUUID',
        0,
        n1,
        '$ZodUndefined',
        0,
        iJ,
        '$ZodUnion',
        0,
        i3,
        '$ZodUnknown',
        0,
        iW,
        '$ZodVoid',
        0,
        iq,
        '$ZodXID',
        0,
        iu,
        '$ZodXor',
        0,
        i5,
        'URL_BAD_FORMAT',
        0,
        1,
        'URL_UNPARSEABLE',
        0,
        2,
        'base64Charset',
        0,
        iI,
        'base64urlCharset',
        0,
        iS,
        'canParseURL',
        0,
        n2,
        'getDiscriminatedOption',
        0,
        i8,
        'isValidBase64',
        0,
        iw,
        'isValidBase64URL',
        0,
        iO,
        'isValidCIDRv6',
        0,
        ib,
        'isValidCreditCard',
        0,
        iA,
        'isValidIBAN',
        0,
        iz,
        'isValidIPv6',
        0,
        ih,
        'isValidJWT',
        0,
        iT,
        'mergeValues',
        0,
        an,
        'parseURLObject',
        0,
        n3,
        'standardProps',
        0,
        nY,
        'stripTabAndNewline',
        0,
        n5,
        'urlHostnameOk',
        0,
        n8,
        'urlProtocolOk',
        0,
        ie,
        'validateURL',
        0,
        n9,
      ],
      22480,
    ),
      t.i(22480),
      t.s(
        [
          '$ZodAny',
          0,
          iG,
          '$ZodArray',
          0,
          iY,
          '$ZodBase64',
          0,
          ik,
          '$ZodBase64URL',
          0,
          iN,
          '$ZodBigInt',
          0,
          iM,
          '$ZodBigIntFormat',
          0,
          iV,
          '$ZodBoolean',
          0,
          iL,
          '$ZodCIDRv4',
          0,
          i_,
          '$ZodCIDRv6',
          0,
          ix,
          '$ZodCUID',
          0,
          ia,
          '$ZodCUID2',
          0,
          io,
          '$ZodCatch',
          0,
          aE,
          '$ZodCodec',
          0,
          az,
          '$ZodCreditCard',
          0,
          iD,
          '$ZodCustom',
          0,
          aB,
          '$ZodCustomStringFormat',
          0,
          iR,
          '$ZodDate',
          0,
          iH,
          '$ZodDefault',
          0,
          ax,
          '$ZodDiscriminatedUnion',
          0,
          at,
          '$ZodE164',
          0,
          iE,
          '$ZodEmail',
          0,
          n6,
          '$ZodEmoji',
          0,
          ir,
          '$ZodEnum',
          0,
          ap,
          '$ZodExactOptional',
          0,
          a_,
          '$ZodFile',
          0,
          ag,
          '$ZodFunction',
          0,
          aL,
          '$ZodGUID',
          0,
          n4,
          '$ZodIBAN',
          0,
          iU,
          '$ZodIPv4',
          0,
          iv,
          '$ZodIPv6',
          0,
          i$,
          '$ZodISODate',
          0,
          ic,
          '$ZodISODateTime',
          0,
          id,
          '$ZodISODuration',
          0,
          ip,
          '$ZodISOTime',
          0,
          im,
          '$ZodIntersection',
          0,
          ar,
          '$ZodJWT',
          0,
          ij,
          '$ZodKSUID',
          0,
          il,
          '$ZodLazy',
          0,
          aV,
          '$ZodLiteral',
          0,
          av,
          '$ZodMAC',
          0,
          iy,
          '$ZodMap',
          0,
          ad,
          '$ZodNaN',
          0,
          aP,
          '$ZodNanoID',
          0,
          ii,
          '$ZodNever',
          0,
          iK,
          '$ZodNonOptional',
          0,
          ak,
          '$ZodNull',
          0,
          iF,
          '$ZodNullable',
          0,
          ab,
          '$ZodNumber',
          0,
          iC,
          '$ZodNumberFormat',
          0,
          iZ,
          '$ZodObject',
          0,
          i6,
          '$ZodObjectJIT',
          0,
          i2,
          '$ZodOptional',
          0,
          ay,
          '$ZodPipe',
          0,
          aA,
          '$ZodPrefault',
          0,
          aI,
          '$ZodPreprocess',
          0,
          aj,
          '$ZodPromise',
          0,
          aM,
          '$ZodReadonly',
          0,
          aR,
          '$ZodRecord',
          0,
          al,
          '$ZodSet',
          0,
          af,
          '$ZodString',
          0,
          nQ,
          '$ZodStringFormat',
          0,
          n0,
          '$ZodSuccess',
          0,
          aO,
          '$ZodSymbol',
          0,
          iB,
          '$ZodTemplateLiteral',
          0,
          aZ,
          '$ZodTransform',
          0,
          ah,
          '$ZodTuple',
          0,
          aa,
          '$ZodType',
          0,
          nq,
          '$ZodULID',
          0,
          is,
          '$ZodURL',
          0,
          it,
          '$ZodUUID',
          0,
          n1,
          '$ZodUndefined',
          0,
          iJ,
          '$ZodUnion',
          0,
          i3,
          '$ZodUnknown',
          0,
          iW,
          '$ZodVoid',
          0,
          iq,
          '$ZodXID',
          0,
          iu,
          '$ZodXor',
          0,
          i5,
          'URL_BAD_FORMAT',
          0,
          1,
          'URL_UNPARSEABLE',
          0,
          2,
          'base64Charset',
          0,
          iI,
          'base64urlCharset',
          0,
          iS,
          'canParseURL',
          0,
          n2,
          'clone',
          0,
          e2,
          'getDiscriminatedOption',
          0,
          i8,
          'isValidBase64',
          0,
          iw,
          'isValidBase64URL',
          0,
          iO,
          'isValidCIDRv6',
          0,
          ib,
          'isValidCreditCard',
          0,
          iA,
          'isValidIBAN',
          0,
          iz,
          'isValidIPv6',
          0,
          ih,
          'isValidJWT',
          0,
          iT,
          'mergeValues',
          0,
          an,
          'parseURLObject',
          0,
          n3,
          'standardProps',
          0,
          nY,
          'stripTabAndNewline',
          0,
          n5,
          'urlHostnameOk',
          0,
          n8,
          'urlProtocolOk',
          0,
          ie,
          'validateURL',
          0,
          n9,
        ],
        20345,
      ),
      t.i(20345));
    class aF extends Error {
      constructor() {
        (super('Cannot parse a reference cycle that closes through a transform'),
          (this.name = 'ZodCyclicError'));
      }
    }
    let aG = '~memo',
      aW = [];
    function aK(t) {
      return null !== t && 'object' == typeof t;
    }
    function aq(t) {
      return t.map((t) => (t.path ? { ...t, path: t.path.slice() } : { ...t }));
    }
    let aH = new WeakMap();
    function aX(t, r, n) {
      var i, a;
      let o = aH.get(t);
      if (void 0 !== o) return 2 * !!o;
      if (r.has(t)) return 2;
      r.add(t);
      let s = 0,
        u = (t) => {
          if (2 !== s && t?._zod) {
            let i = aX(t, r, n);
            i > s && (s = i);
          }
        },
        l = (t) => {
          t > s && (s = t);
        },
        d = t._zod.def;
      switch (d.type) {
        case 'object': {
          let t = ej(d);
          (l(
            t
              ? ((t, i) => {
                  let a = 0;
                  for (let o of Reflect.ownKeys(t)) {
                    let s = Object.getOwnPropertyDescriptor(t, o);
                    if (i && !s.enumerable) continue;
                    let u = s.get ? 1 : s.value?._zod ? aX(s.value, r, n) : 0;
                    u > a && (a = u);
                  }
                  return a;
                })(t, !0)
              : 1,
          ),
            u(d.catchall));
          break;
        }
        case 'array':
          u(d.element);
          break;
        case 'tuple':
          for (let t of d.items) u(t);
          u(d.rest);
          break;
        case 'record':
        case 'map':
          (u(d.keyType), u(d.valueType));
          break;
        case 'set':
          u(d.valueType);
          break;
        case 'union':
          for (let t of d.options) u(t);
          break;
        case 'intersection':
          (u(d.left), u(d.right));
          break;
        case 'optional':
        case 'nullable':
        case 'default':
        case 'prefault':
        case 'catch':
        case 'readonly':
        case 'nonoptional':
        case 'promise':
        case 'success':
          u(d.innerType);
          break;
        case 'pipe':
          (u(d.in), u(d.out));
          break;
        case 'function':
          (u(d.input), u(d.output));
          break;
        case 'lazy': {
          let i = d._cachedInner ?? (n ? t._zod.innerType : void 0);
          l(i ? aX(i, r, !1) : 1);
          break;
        }
        case 'template_literal':
        case 'string':
        case 'number':
        case 'int':
        case 'boolean':
        case 'bigint':
        case 'symbol':
        case 'undefined':
        case 'null':
        case 'void':
        case 'never':
        case 'any':
        case 'unknown':
        case 'date':
        case 'nan':
        case 'enum':
        case 'literal':
        case 'file':
        case 'transform':
        case 'custom':
          break;
        default:
          for (let t in d) {
            let r = Object.getOwnPropertyDescriptor(d, t);
            if (!r || r.get) continue;
            let n = r.value;
            if (n && 'object' == typeof n) {
              if (n._zod) u(n);
              else if (Array.isArray(n)) for (let t of n) u(t);
            }
          }
      }
      return (r.delete(t), (i = t), 1 !== (a = s) && aH.set(i, 2 === a), a);
    }
    function aY(t) {
      return 0 !== aX(t, new Set(), !0);
    }
    let aQ = [],
      a0 = {
        alloc(t, r, n) {
          let i = a;
          if (!i) return n;
          a = void 0;
          let o = { value: n, issues: null };
          return (i.set(r.value, o), aQ.push(o), n);
        },
        guard(t) {
          var r;
          ((r = t._zod).deferred ?? (r.deferred = []),
            t._zod.deferred.push(() => {
              let r = t._zod.parse,
                n = (t, n) => {
                  if ('backward' !== n.direction && a1(n, t.value)) throw new aF();
                  return r(t, n);
                };
              ((t._zod.parse = n), t._zod.run === r && (t._zod.run = n));
            }));
        },
        attach(t) {
          var r;
          let n,
            i,
            o,
            s = !1;
          ((r = t._zod).deferred ?? (r.deferred = []),
            t._zod.deferred.push(() => {
              let r = t._zod.parse,
                u = (l, d) => {
                  let c;
                  if (void 0 === n) {
                    let i = aX(t, new Set(), !1);
                    if (0 === i) return ((t._zod.parse = r), t._zod.run === u && (t._zod.run = r), r(l, d));
                    2 === i || s ? (n = !0) : (s = !0);
                  }
                  let f = l.value;
                  if (!aK(f)) return r(l, d);
                  let m = d[aG];
                  if ((m || ((m = { buckets: new WeakMap(), backEdges: void 0 }), (d[aG] = m)), i === d))
                    c = o;
                  else {
                    var p;
                    let r;
                    ((r = (p = m).buckets.get(t)) || ((r = new WeakMap()), p.buckets.set(t, r)),
                      (c = r),
                      (i = d),
                      (o = c));
                  }
                  let v = c.get(f);
                  if (v)
                    return (
                      (l.value = v.value),
                      v.issues
                        ? v.issues.length && l.issues.push(...aq(v.issues))
                        : ((l.memo = !0),
                          m.backEdges ?? (m.backEdges = new WeakSet()),
                          m.backEdges.add(v.value)),
                      l
                    );
                  a = c;
                  let g = aQ.length,
                    h = r(l, d);
                  a = void 0;
                  let $ = aQ.length > g ? aQ.pop() : void 0;
                  return h instanceof Promise
                    ? h.then((t) => ($ && ($.issues = t.issues.length ? aq(t.issues) : aW), t))
                    : ($ && ($.issues = h.issues.length ? aq(h.issues) : aW), h);
                };
              ((t._zod.parse = u), t._zod.run === r && (t._zod.run = u));
            }));
        },
      };
    function a4() {
      return a0;
    }
    function a1(t, r) {
      let n = t[aG]?.backEdges;
      return void 0 !== n && aK(r) && n.has(r);
    }
    (t.s(
      ['$ZodCyclicError', 0, aF, 'isBackEdge', 0, a1, 'isRecursiveSchema', 0, aY, 'memoizer', 0, a4],
      99187,
    ),
      t.i(99187),
      t.i(57785),
      t.i(53062));
    var a6 = t.i(85914),
      a2 = t.i(84078);
    function a9(t, r, n, i) {
      let a = Math.abs(t),
        o = a % 10,
        s = a % 100;
      return s >= 11 && s <= 19 ? i : 1 === o ? r : o >= 2 && o <= 4 ? n : i;
    }
    function a3() {
      return {
        localeError: (() => {
          let t = {
              string: { unit: 'characters', verb: 'to have' },
              file: { unit: 'bytes', verb: 'to have' },
              array: { unit: 'items', verb: 'to have' },
              set: { unit: 'items', verb: 'to have' },
              map: { unit: 'entries', verb: 'to have' },
            },
            r = {
              regex: 'input',
              email: 'email address',
              url: 'URL',
              emoji: 'emoji',
              uuid: 'UUID',
              uuidv4: 'UUIDv4',
              uuidv6: 'UUIDv6',
              nanoid: 'nanoid',
              guid: 'GUID',
              cuid: 'cuid',
              cuid2: 'cuid2',
              ulid: 'ULID',
              xid: 'XID',
              ksuid: 'KSUID',
              datetime: 'ISO datetime',
              date: 'ISO date',
              time: 'ISO time',
              duration: 'ISO duration',
              ipv4: 'IPv4 address',
              ipv6: 'IPv6 address',
              mac: 'MAC address',
              cidrv4: 'IPv4 range',
              cidrv6: 'IPv6 range',
              base64: 'base64-encoded string',
              base64url: 'base64url-encoded string',
              json_string: 'JSON string',
              e164: 'E.164 number',
              currency_code: 'currency code',
              credit_card: 'credit card number',
              iban: 'IBAN',
              jwt: 'JWT',
              template_literal: 'input',
            },
            n = { nan: 'NaN' };
          function i(t, r) {
            return 'number' !== t || 'number' != typeof r || Number.isFinite(r) ? (n[t] ?? t) : String(r);
          }
          return (n) => {
            switch (n.code) {
              case 'invalid_type': {
                let t = i(n.expected),
                  r = i(t_(n.input), n.input);
                return `Invalid input: expected ${t}, received ${r}`;
              }
              case 'invalid_value':
                if (1 === n.values.length) return `Invalid input: expected ${e7(n.values[0])}`;
                return `Invalid option: expected one of ${ek(n.values, '|')}`;
              case 'too_big': {
                let r = n.exact ? 'exactly ' : n.inclusive ? '<=' : '<',
                  i = t[n.origin] ?? null;
                if (i)
                  return `Too big: expected ${n.origin ?? 'value'} to have ${r}${n.maximum.toString()} ${i.unit ?? 'elements'}`;
                return `Too big: expected ${n.origin ?? 'value'} to be ${r}${n.maximum.toString()}`;
              }
              case 'too_small': {
                let r = n.exact ? 'exactly ' : n.inclusive ? '>=' : '>',
                  i = t[n.origin] ?? null;
                if (i) return `Too small: expected ${n.origin} to have ${r}${n.minimum.toString()} ${i.unit}`;
                return `Too small: expected ${n.origin} to be ${r}${n.minimum.toString()}`;
              }
              case 'invalid_format':
                if ('starts_with' === n.format) return `Invalid string: must start with "${n.prefix}"`;
                if ('ends_with' === n.format) return `Invalid string: must end with "${n.suffix}"`;
                if ('includes' === n.format) return `Invalid string: must include "${n.includes}"`;
                if ('regex' === n.format) return `Invalid string: must match pattern ${n.pattern}`;
                return `Invalid ${r[n.format] ?? n.format}`;
              case 'not_multiple_of':
                return `Invalid number: must be a multiple of ${n.divisor}`;
              case 'unrecognized_keys':
                return `Unrecognized key${n.keys.length > 1 ? 's' : ''}: ${ek(n.keys, ', ')}`;
              case 'invalid_key':
                return `Invalid key in ${n.origin}`;
              case 'invalid_union':
                if (n.options && Array.isArray(n.options) && n.options.length > 0) {
                  let t = n.options.map((t) => `'${t}'`).join(' | ');
                  return `Invalid discriminator value. Expected ${t}`;
                }
                if (!1 === n.inclusive) return 'Invalid input: more than one option matched';
                return 'Invalid input';
              case 'invalid_element':
                return `Invalid value in ${n.origin}`;
              default:
                return 'Invalid input';
            }
          };
        })(),
      };
    }
    function a7(t, r, n) {
      return 1 === Math.abs(t) ? r : n;
    }
    function a5(t) {
      if (!t) return '';
      let r = t[t.length - 1];
      return t + (['ա', 'ե', 'ը', 'ի', 'ո', 'ու', 'օ'].includes(r) ? 'ն' : 'ը');
    }
    function a8() {
      let t, r, n;
      return {
        localeError:
          ((t = {
            string: { unit: 'តួអក្សរ', verb: 'គួរមាន' },
            file: { unit: 'បៃ', verb: 'គួរមាន' },
            array: { unit: 'ធាតុ', verb: 'គួរមាន' },
            set: { unit: 'ធាតុ', verb: 'គួរមាន' },
            map: { unit: 'ធាតុ', verb: 'គួរមាន' },
          }),
          (r = {
            regex: 'ទិន្នន័យបញ្ចូល',
            email: 'អាសយដ្ឋានអ៊ីមែល',
            url: 'URL',
            emoji: 'សញ្ញាអារម្មណ៍',
            uuid: 'UUID',
            uuidv4: 'UUIDv4',
            uuidv6: 'UUIDv6',
            nanoid: 'nanoid',
            guid: 'GUID',
            cuid: 'cuid',
            cuid2: 'cuid2',
            ulid: 'ULID',
            xid: 'XID',
            ksuid: 'KSUID',
            datetime: 'កាលបរិច្ឆេទ និងម៉ោង ISO',
            date: 'កាលបរិច្ឆេទ ISO',
            time: 'ម៉ោង ISO',
            duration: 'រយៈពេល ISO',
            ipv4: 'អាសយដ្ឋាន IPv4',
            ipv6: 'អាសយដ្ឋាន IPv6',
            mac: 'អាសយដ្ឋាន MAC',
            cidrv4: 'ដែនអាសយដ្ឋាន IPv4',
            cidrv6: 'ដែនអាសយដ្ឋាន IPv6',
            base64: 'ខ្សែអក្សរអ៊ិកូដ base64',
            base64url: 'ខ្សែអក្សរអ៊ិកូដ base64url',
            json_string: 'ខ្សែអក្សរ JSON',
            e164: 'លេខ E.164',
            credit_card: 'លេខប័ណ្ណឥណទាន',
            currency_code: 'កូដរូបិយប័ណ្ណ',
            iban: 'IBAN',
            jwt: 'JWT',
            template_literal: 'ទិន្នន័យបញ្ចូល',
          }),
          (n = { nan: 'NaN', number: 'លេខ', array: 'អារេ (Array)', null: 'គ្មានតម្លៃ (null)' }),
          (i) => {
            switch (i.code) {
              case 'invalid_type': {
                let t = n[i.expected] ?? i.expected,
                  r = t_(i.input),
                  a = n[r] ?? r;
                if (/^[A-Z]/.test(i.expected))
                  return `ទិន្នន័យបញ្ចូលមិនត្រឹមត្រូវ៖ ត្រូវការ instanceof ${i.expected} ប៉ុន្តែទទួលបាន ${a}`;
                return `ទិន្នន័យបញ្ចូលមិនត្រឹមត្រូវ៖ ត្រូវការ ${t} ប៉ុន្តែទទួលបាន ${a}`;
              }
              case 'invalid_value':
                if (1 === i.values.length) return `ទិន្នន័យបញ្ចូលមិនត្រឹមត្រូវ៖ ត្រូវការ ${e7(i.values[0])}`;
                return `ជម្រើសមិនត្រឹមត្រូវ៖ ត្រូវជាមួយក្នុងចំណោម ${ek(i.values, '|')}`;
              case 'too_big': {
                let r = i.inclusive ? '<=' : '<',
                  n = t[i.origin] ?? null;
                if (n)
                  return `ធំពេក៖ ត្រូវការ ${i.origin ?? 'តម្លៃ'} ${r} ${i.maximum.toString()} ${n.unit ?? 'ធាតុ'}`;
                return `ធំពេក៖ ត្រូវការ ${i.origin ?? 'តម្លៃ'} ${r} ${i.maximum.toString()}`;
              }
              case 'too_small': {
                let r = i.inclusive ? '>=' : '>',
                  n = t[i.origin] ?? null;
                if (n) return `តូចពេក៖ ត្រូវការ ${i.origin} ${r} ${i.minimum.toString()} ${n.unit}`;
                return `តូចពេក៖ ត្រូវការ ${i.origin} ${r} ${i.minimum.toString()}`;
              }
              case 'invalid_format':
                if ('starts_with' === i.format)
                  return `ខ្សែអក្សរមិនត្រឹមត្រូវ៖ ត្រូវចាប់ផ្តើមដោយ "${i.prefix}"`;
                if ('ends_with' === i.format) return `ខ្សែអក្សរមិនត្រឹមត្រូវ៖ ត្រូវបញ្ចប់ដោយ "${i.suffix}"`;
                if ('includes' === i.format) return `ខ្សែអក្សរមិនត្រឹមត្រូវ៖ ត្រូវមាន "${i.includes}"`;
                if ('regex' === i.format)
                  return `ខ្សែអក្សរមិនត្រឹមត្រូវ៖ ត្រូវតែផ្គូផ្គងនឹងទម្រង់ដែលបានកំណត់ ${i.pattern}`;
                return `មិនត្រឹមត្រូវ៖ ${r[i.format] ?? i.format}`;
              case 'not_multiple_of':
                return `លេខមិនត្រឹមត្រូវ៖ ត្រូវតែជាពហុគុណនៃ ${i.divisor}`;
              case 'unrecognized_keys':
                return `រកឃើញសោមិនស្គាល់៖ ${ek(i.keys, ', ')}`;
              case 'invalid_key':
                return `សោមិនត្រឹមត្រូវនៅក្នុង ${i.origin}`;
              case 'invalid_union':
              default:
                return 'ទិន្នន័យមិនត្រឹមត្រូវ';
              case 'invalid_element':
                return `ទិន្នន័យមិនត្រឹមត្រូវនៅក្នុង ${i.origin}`;
            }
          }),
      };
    }
    (t.s([], 43810), t.i(43810));
    let oe = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    function ot(t) {
      let r = Math.abs(t),
        n = r % 10,
        i = r % 100;
      return (i >= 11 && i <= 19) || 0 === n ? 'many' : 1 === n ? 'one' : 'few';
    }
    function or(t, r, n, i) {
      let a = Math.abs(t),
        o = a % 10,
        s = a % 100;
      return s >= 11 && s <= 19 ? i : 1 === o ? r : o >= 2 && o <= 4 ? n : i;
    }
    function on() {
      let t, r, n;
      return {
        localeError:
          ((t = {
            string: { unit: 'символів', verb: 'матиме' },
            file: { unit: 'байтів', verb: 'матиме' },
            array: { unit: 'елементів', verb: 'матиме' },
            set: { unit: 'елементів', verb: 'матиме' },
            map: { unit: 'елементів', verb: 'матиме' },
          }),
          (r = {
            regex: 'вхідні дані',
            email: 'адреса електронної пошти',
            url: 'URL',
            emoji: 'емодзі',
            uuid: 'UUID',
            uuidv4: 'UUIDv4',
            uuidv6: 'UUIDv6',
            nanoid: 'nanoid',
            guid: 'GUID',
            cuid: 'cuid',
            cuid2: 'cuid2',
            ulid: 'ULID',
            xid: 'XID',
            ksuid: 'KSUID',
            datetime: 'дата та час ISO',
            date: 'дата ISO',
            time: 'час ISO',
            duration: 'тривалість ISO',
            ipv4: 'адреса IPv4',
            ipv6: 'адреса IPv6',
            mac: 'адреса MAC',
            cidrv4: 'діапазон IPv4',
            cidrv6: 'діапазон IPv6',
            base64: 'рядок у кодуванні base64',
            base64url: 'рядок у кодуванні base64url',
            json_string: 'рядок JSON',
            e164: 'номер E.164',
            credit_card: 'номер кредитної картки',
            currency_code: 'код валюти',
            iban: 'IBAN',
            jwt: 'JWT',
            template_literal: 'вхідні дані',
          }),
          (n = { nan: 'NaN', number: 'число', array: 'масив' }),
          (i) => {
            switch (i.code) {
              case 'invalid_type': {
                let t = n[i.expected] ?? i.expected,
                  r = t_(i.input),
                  a = n[r] ?? r;
                if (/^[A-Z]/.test(i.expected))
                  return `Неправильні вхідні дані: очікується instanceof ${i.expected}, отримано ${a}`;
                return `Неправильні вхідні дані: очікується ${t}, отримано ${a}`;
              }
              case 'invalid_value':
                if (1 === i.values.length) return `Неправильні вхідні дані: очікується ${e7(i.values[0])}`;
                return `Неправильна опція: очікується одне з ${ek(i.values, '|')}`;
              case 'too_big': {
                let r = i.inclusive ? '<=' : '<',
                  n = t[i.origin] ?? null;
                if (n)
                  return `Занадто велике: очікується, що ${i.origin ?? 'значення'} ${n.verb} ${r}${i.maximum.toString()} ${n.unit ?? 'елементів'}`;
                return `Занадто велике: очікується, що ${i.origin ?? 'значення'} буде ${r}${i.maximum.toString()}`;
              }
              case 'too_small': {
                let r = i.inclusive ? '>=' : '>',
                  n = t[i.origin] ?? null;
                if (n)
                  return `Занадто мале: очікується, що ${i.origin} ${n.verb} ${r}${i.minimum.toString()} ${n.unit}`;
                return `Занадто мале: очікується, що ${i.origin} буде ${r}${i.minimum.toString()}`;
              }
              case 'invalid_format':
                if ('starts_with' === i.format)
                  return `Неправильний рядок: повинен починатися з "${i.prefix}"`;
                if ('ends_with' === i.format)
                  return `Неправильний рядок: повинен закінчуватися на "${i.suffix}"`;
                if ('includes' === i.format) return `Неправильний рядок: повинен містити "${i.includes}"`;
                if ('regex' === i.format)
                  return `Неправильний рядок: повинен відповідати шаблону ${i.pattern}`;
                return `Неправильний ${r[i.format] ?? i.format}`;
              case 'not_multiple_of':
                return `Неправильне число: повинно бути кратним ${i.divisor}`;
              case 'unrecognized_keys':
                return `Нерозпізнаний ключ${i.keys.length > 1 ? 'і' : ''}: ${ek(i.keys, ', ')}`;
              case 'invalid_key':
                return `Неправильний ключ у ${i.origin}`;
              case 'invalid_union':
              default:
                return 'Неправильні вхідні дані';
              case 'invalid_element':
                return `Неправильне значення у ${i.origin}`;
            }
          }),
      };
    }
    t.s(
      [
        'ar',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'حرف', verb: 'أن يحوي' },
                file: { unit: 'بايت', verb: 'أن يحوي' },
                array: { unit: 'عنصر', verb: 'أن يحوي' },
                set: { unit: 'عنصر', verb: 'أن يحوي' },
                map: { unit: 'عنصر', verb: 'أن يحوي' },
              }),
              (r = {
                regex: 'مدخل',
                email: 'بريد إلكتروني',
                url: 'رابط',
                emoji: 'إيموجي',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'تاريخ ووقت بمعيار ISO',
                date: 'تاريخ بمعيار ISO',
                time: 'وقت بمعيار ISO',
                duration: 'مدة بمعيار ISO',
                ipv4: 'عنوان IPv4',
                ipv6: 'عنوان IPv6',
                mac: 'عنوان MAC',
                cidrv4: 'مدى عناوين بصيغة IPv4',
                cidrv6: 'مدى عناوين بصيغة IPv6',
                base64: 'نَص بترميز base64-encoded',
                base64url: 'نَص بترميز base64url-encoded',
                json_string: 'نَص على هيئة JSON',
                e164: 'رقم هاتف بمعيار E.164',
                credit_card: 'رقم بطاقة الائتمان',
                currency_code: 'رمز العملة',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'مدخل',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `مدخلات غير مقبولة: يفترض إدخال instanceof ${i.expected}، ولكن تم إدخال ${a}`;
                    return `مدخلات غير مقبولة: يفترض إدخال ${t}، ولكن تم إدخال ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `مدخلات غير مقبولة: يفترض إدخال ${e7(i.values[0])}`;
                    return `اختيار غير مقبول: يتوقع انتقاء أحد هذه الخيارات: ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return ` أكبر من اللازم: يفترض أن تكون ${i.origin ?? 'القيمة'} ${r} ${i.maximum.toString()} ${n.unit ?? 'عنصر'}`;
                    return `أكبر من اللازم: يفترض أن تكون ${i.origin ?? 'القيمة'} ${r} ${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `أصغر من اللازم: يفترض لـ ${i.origin} أن يكون ${r} ${i.minimum.toString()} ${n.unit}`;
                    return `أصغر من اللازم: يفترض لـ ${i.origin} أن يكون ${r} ${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `نَص غير مقبول: يجب أن يبدأ بـ "${i.prefix}"`;
                    if ('ends_with' === i.format) return `نَص غير مقبول: يجب أن ينتهي بـ "${i.suffix}"`;
                    if ('includes' === i.format) return `نَص غير مقبول: يجب أن يتضمَّن "${i.includes}"`;
                    if ('regex' === i.format) return `نَص غير مقبول: يجب أن يطابق النمط ${i.pattern}`;
                    return `${r[i.format] ?? i.format} غير مقبول`;
                  case 'not_multiple_of':
                    return `رقم غير مقبول: يجب أن يكون من مضاعفات ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `معرف${i.keys.length > 1 ? 'ات' : ''} غريب${i.keys.length > 1 ? 'ة' : ''}: ${ek(i.keys, '، ')}`;
                  case 'invalid_key':
                    return `معرف غير مقبول في ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'مدخل غير مقبول';
                  case 'invalid_element':
                    return `مدخل غير مقبول في ${i.origin}`;
                }
              }),
          };
        },
        'az',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'simvol', verb: 'olmalıdır' },
                file: { unit: 'bayt', verb: 'olmalıdır' },
                array: { unit: 'element', verb: 'olmalıdır' },
                set: { unit: 'element', verb: 'olmalıdır' },
                map: { unit: 'element', verb: 'olmalıdır' },
              }),
              (r = {
                regex: 'input',
                email: 'email address',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO datetime',
                date: 'ISO date',
                time: 'ISO time',
                duration: 'ISO duration',
                ipv4: 'IPv4 address',
                ipv6: 'IPv6 address',
                mac: 'MAC address',
                cidrv4: 'IPv4 range',
                cidrv6: 'IPv6 range',
                base64: 'base64-encoded string',
                base64url: 'base64url-encoded string',
                json_string: 'JSON string',
                e164: 'E.164 number',
                credit_card: 'kredit kartı nömrəsi',
                currency_code: 'valyuta kodu',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'input',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Yanlış dəyər: g\xf6zlənilən instanceof ${i.expected}, daxil olan ${a}`;
                    return `Yanlış dəyər: g\xf6zlənilən ${t}, daxil olan ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Yanlış dəyər: g\xf6zlənilən ${e7(i.values[0])}`;
                    return `Yanlış se\xe7im: aşağıdakılardan biri olmalıdır: ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `\xc7ox b\xf6y\xfck: g\xf6zlənilən ${i.origin ?? 'dəyər'} ${r}${i.maximum.toString()} ${n.unit ?? 'element'}`;
                    return `\xc7ox b\xf6y\xfck: g\xf6zlənilən ${i.origin ?? 'dəyər'} ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `\xc7ox ki\xe7ik: g\xf6zlənilən ${i.origin} ${r}${i.minimum.toString()} ${n.unit}`;
                    return `\xc7ox ki\xe7ik: g\xf6zlənilən ${i.origin} ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `Yanlış mətn: "${i.prefix}" ilə başlamalıdır`;
                    if ('ends_with' === i.format) return `Yanlış mətn: "${i.suffix}" ilə bitməlidir`;
                    if ('includes' === i.format) return `Yanlış mətn: "${i.includes}" daxil olmalıdır`;
                    if ('regex' === i.format) return `Yanlış mətn: ${i.pattern} şablonuna uyğun olmalıdır`;
                    return `Yanlış ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Yanlış ədəd: ${i.divisor} ilə b\xf6l\xfcnə bilən olmalıdır`;
                  case 'unrecognized_keys':
                    return `Tanınmayan a\xe7ar${i.keys.length > 1 ? 'lar' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `${i.origin} daxilində yanlış a\xe7ar`;
                  case 'invalid_union':
                  default:
                    return 'Yanlış dəyər';
                  case 'invalid_element':
                    return `${i.origin} daxilində yanlış dəyər`;
                }
              }),
          };
        },
        'be',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: { one: 'сімвал', few: 'сімвалы', many: 'сімвалаў' }, verb: 'мець' },
                array: { unit: { one: 'элемент', few: 'элементы', many: 'элементаў' }, verb: 'мець' },
                set: { unit: { one: 'элемент', few: 'элементы', many: 'элементаў' }, verb: 'мець' },
                map: { unit: { one: 'элемент', few: 'элементы', many: 'элементаў' }, verb: 'мець' },
                file: { unit: { one: 'байт', few: 'байты', many: 'байтаў' }, verb: 'мець' },
              }),
              (r = {
                regex: 'увод',
                email: 'email адрас',
                url: 'URL',
                emoji: 'эмодзі',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO дата і час',
                date: 'ISO дата',
                time: 'ISO час',
                duration: 'ISO працягласць',
                ipv4: 'IPv4 адрас',
                ipv6: 'IPv6 адрас',
                mac: 'MAC адрас',
                cidrv4: 'IPv4 дыяпазон',
                cidrv6: 'IPv6 дыяпазон',
                base64: 'радок у фармаце base64',
                base64url: 'радок у фармаце base64url',
                json_string: 'JSON радок',
                e164: 'нумар E.164',
                credit_card: 'нумар крэдытнай карты',
                currency_code: 'код валюты',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'увод',
              }),
              (n = { nan: 'NaN', number: 'лік', array: 'масіў' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Няправільны ўвод: чакаўся instanceof ${i.expected}, атрымана ${a}`;
                    return `Няправільны ўвод: чакаўся ${t}, атрымана ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Няправільны ўвод: чакалася ${e7(i.values[0])}`;
                    return `Няправільны варыянт: чакаўся адзін з ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = a9(Number(i.maximum), n.unit.one, n.unit.few, n.unit.many);
                      return `Занадта вялікі: чакалася, што ${i.origin ?? 'значэнне'} павінна ${n.verb} ${r}${i.maximum.toString()} ${t}`;
                    }
                    return `Занадта вялікі: чакалася, што ${i.origin ?? 'значэнне'} павінна быць ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = a9(Number(i.minimum), n.unit.one, n.unit.few, n.unit.many);
                      return `Занадта малы: чакалася, што ${i.origin} павінна ${n.verb} ${r}${i.minimum.toString()} ${t}`;
                    }
                    return `Занадта малы: чакалася, што ${i.origin} павінна быць ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Няправільны радок: павінен пачынацца з "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Няправільны радок: павінен заканчвацца на "${i.suffix}"`;
                    if ('includes' === i.format) return `Няправільны радок: павінен змяшчаць "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Няправільны радок: павінен адпавядаць шаблону ${i.pattern}`;
                    return `Няправільны ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Няправільны лік: павінен быць кратным ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Нераспазнаны ${i.keys.length > 1 ? 'ключы' : 'ключ'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Няправільны ключ у ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Няправільны ўвод';
                  case 'invalid_element':
                    return `Няправільнае значэнне ў ${i.origin}`;
                }
              }),
          };
        },
        'bg',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'символа', verb: 'да съдържа' },
                file: { unit: 'байта', verb: 'да съдържа' },
                array: { unit: 'елемента', verb: 'да съдържа' },
                set: { unit: 'елемента', verb: 'да съдържа' },
                map: { unit: 'елемента', verb: 'да съдържа' },
              }),
              (r = {
                regex: 'вход',
                email: 'имейл адрес',
                url: 'URL',
                emoji: 'емоджи',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO време',
                date: 'ISO дата',
                time: 'ISO време',
                duration: 'ISO продължителност',
                ipv4: 'IPv4 адрес',
                ipv6: 'IPv6 адрес',
                mac: 'MAC адрес',
                cidrv4: 'IPv4 диапазон',
                cidrv6: 'IPv6 диапазон',
                base64: 'base64-кодиран низ',
                base64url: 'base64url-кодиран низ',
                json_string: 'JSON низ',
                e164: 'E.164 номер',
                credit_card: 'номер на кредитна карта',
                currency_code: 'код на валута',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'вход',
              }),
              (n = { nan: 'NaN', number: 'число', array: 'масив' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Невалиден вход: очакван instanceof ${i.expected}, получен ${a}`;
                    return `Невалиден вход: очакван ${t}, получен ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Невалиден вход: очакван ${e7(i.values[0])}`;
                    return `Невалидна опция: очаквано едно от ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Твърде голямо: очаква се ${i.origin ?? 'стойност'} да съдържа ${r}${i.maximum.toString()} ${n.unit ?? 'елемента'}`;
                    return `Твърде голямо: очаква се ${i.origin ?? 'стойност'} да бъде ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Твърде малко: очаква се ${i.origin} да съдържа ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Твърде малко: очаква се ${i.origin} да бъде ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format': {
                    if ('starts_with' === i.format) return `Невалиден низ: трябва да започва с "${i.prefix}"`;
                    if ('ends_with' === i.format) return `Невалиден низ: трябва да завършва с "${i.suffix}"`;
                    if ('includes' === i.format) return `Невалиден низ: трябва да включва "${i.includes}"`;
                    if ('regex' === i.format) return `Невалиден низ: трябва да съвпада с ${i.pattern}`;
                    let t = 'Невалиден';
                    return (
                      'emoji' === i.format && (t = 'Невалидно'),
                      'datetime' === i.format && (t = 'Невалидно'),
                      'date' === i.format && (t = 'Невалидна'),
                      'time' === i.format && (t = 'Невалидно'),
                      'duration' === i.format && (t = 'Невалидна'),
                      `${t} ${r[i.format] ?? i.format}`
                    );
                  }
                  case 'not_multiple_of':
                    return `Невалидно число: трябва да бъде кратно на ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Неразпознат${i.keys.length > 1 ? 'и' : ''} ключ${i.keys.length > 1 ? 'ове' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Невалиден ключ в ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Невалиден вход';
                  case 'invalid_element':
                    return `Невалидна стойност в ${i.origin}`;
                }
              }),
          };
        },
        'bn',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'অক্ষর', verb: 'থাকতে হবে' },
                file: { unit: 'বাইট', verb: 'থাকতে হবে' },
                array: { unit: 'আইটেম', verb: 'থাকতে হবে' },
                set: { unit: 'আইটেম', verb: 'থাকতে হবে' },
                map: { unit: 'এন্ট্রি', verb: 'থাকতে হবে' },
              }),
              (r = {
                regex: 'ইনপুট',
                email: 'ইমেইল ঠিকানা',
                url: 'URL',
                emoji: 'ইমোজি',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO তারিখ ও সময়',
                date: 'ISO তারিখ',
                time: 'ISO সময়',
                duration: 'ISO সময়কাল',
                ipv4: 'IPv4 ঠিকানা',
                ipv6: 'IPv6 ঠিকানা',
                mac: 'MAC ঠিকানা',
                cidrv4: 'IPv4 রেঞ্জ',
                cidrv6: 'IPv6 রেঞ্জ',
                base64: 'base64-এনকোডেড স্ট্রিং',
                base64url: 'base64url-এনকোডেড স্ট্রিং',
                json_string: 'JSON স্ট্রিং',
                e164: 'E.164 নম্বর',
                credit_card: 'ক্রেডিট কার্ড নম্বর',
                currency_code: 'মুদ্রা কোড',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'ইনপুট',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    return `অবৈধ ইনপুট: প্রত্যাশিত ${t}, প্রাপ্ত ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `অবৈধ ইনপুট: প্রত্যাশিত ${e7(i.values[0])}`;
                    return `অবৈধ অপশন: ${ek(i.values, ' | ')} এর মধ্যে একটি প্রত্যাশিত`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `অনেক বড়: ${i.origin ?? 'মান'} ${r}${i.maximum.toString()} ${n.unit ?? 'এলিমেন্ট'} হতে হবে`;
                    return `অনেক বড়: ${i.origin ?? 'মান'} ${r}${i.maximum.toString()} হতে হবে`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) return `অনেক ছোট: ${i.origin} ${r}${i.minimum.toString()} ${n.unit} হতে হবে`;
                    return `অনেক ছোট: ${i.origin} ${r}${i.minimum.toString()} হতে হবে`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `অবৈধ স্ট্রিং: "${i.prefix}" দিয়ে শুরু হতে হবে`;
                    if ('ends_with' === i.format) return `অবৈধ স্ট্রিং: "${i.suffix}" দিয়ে শেষ হতে হবে`;
                    if ('includes' === i.format) return `অবৈধ স্ট্রিং: "${i.includes}" অন্তর্ভুক্ত থাকতে হবে`;
                    if ('regex' === i.format) return `অবৈধ স্ট্রিং: ${i.pattern} প্যাটার্ন মিলতে হবে`;
                    return `অবৈধ ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `অবৈধ নম্বর: ${i.divisor} এর গুণিতক হতে হবে`;
                  case 'unrecognized_keys':
                    return `অচেনা কী${i.keys.length > 1 ? 'গুলো' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `${i.origin} এ অবৈধ কী`;
                  case 'invalid_union':
                    if (i.options && Array.isArray(i.options) && i.options.length > 0) {
                      let t = i.options.map((t) => `'${t}'`).join(' | ');
                      return `অবৈধ ডিসক্রিমিনেটর মান। প্রত্যাশিত ${t}`;
                    }
                    return 'অবৈধ ইনপুট';
                  case 'invalid_element':
                    return `${i.origin} এ অবৈধ মান`;
                  default:
                    return 'অবৈধ ইনপুট';
                }
              }),
          };
        },
        'ca',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'caràcters', verb: 'contenir' },
                file: { unit: 'bytes', verb: 'contenir' },
                array: { unit: 'elements', verb: 'contenir' },
                set: { unit: 'elements', verb: 'contenir' },
                map: { unit: 'elements', verb: 'contenir' },
              }),
              (r = {
                regex: 'entrada',
                email: 'adreça electrònica',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'data i hora ISO',
                date: 'data ISO',
                time: 'hora ISO',
                duration: 'durada ISO',
                ipv4: 'adreça IPv4',
                ipv6: 'adreça IPv6',
                mac: 'adreça MAC',
                cidrv4: 'rang IPv4',
                cidrv6: 'rang IPv6',
                base64: 'cadena codificada en base64',
                base64url: 'cadena codificada en base64url',
                json_string: 'cadena JSON',
                e164: 'número E.164',
                credit_card: 'número de targeta de crèdit',
                currency_code: 'codi de moneda',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'entrada',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Tipus inv\xe0lid: s'esperava instanceof ${i.expected}, s'ha rebut ${a}`;
                    return `Tipus inv\xe0lid: s'esperava ${t}, s'ha rebut ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Valor inv\xe0lid: s'esperava ${e7(i.values[0])}`;
                    return `Opci\xf3 inv\xe0lida: s'esperava una de ${ek(i.values, ' o ')}`;
                  case 'too_big': {
                    let r = i.inclusive ? 'com a màxim' : 'menys de',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Massa gran: s'esperava que ${i.origin ?? 'el valor'} contingu\xe9s ${r} ${i.maximum.toString()} ${n.unit ?? 'elements'}`;
                    return `Massa gran: s'esperava que ${i.origin ?? 'el valor'} fos ${r} ${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? 'com a mínim' : 'més de',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Massa petit: s'esperava que ${i.origin} contingu\xe9s ${r} ${i.minimum.toString()} ${n.unit}`;
                    return `Massa petit: s'esperava que ${i.origin} fos ${r} ${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Format inv\xe0lid: ha de comen\xe7ar amb "${i.prefix}"`;
                    if ('ends_with' === i.format) return `Format inv\xe0lid: ha d'acabar amb "${i.suffix}"`;
                    if ('includes' === i.format) return `Format inv\xe0lid: ha d'incloure "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Format inv\xe0lid: ha de coincidir amb el patr\xf3 ${i.pattern}`;
                    return `Format inv\xe0lid per a ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `N\xfamero inv\xe0lid: ha de ser m\xfaltiple de ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Clau${i.keys.length > 1 ? 's' : ''} no reconeguda${i.keys.length > 1 ? 's' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Clau inv\xe0lida a ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Entrada invàlida';
                  case 'invalid_element':
                    return `Element inv\xe0lid a ${i.origin}`;
                }
              }),
          };
        },
        'ckb',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'پیت', verb: 'بێت' },
                file: { unit: 'بایت', verb: 'بێت' },
                array: { unit: 'دانە', verb: 'بێت' },
                set: { unit: 'دانە', verb: 'بێت' },
                map: { unit: 'دانە', verb: 'بێت' },
              }),
              (r = {
                regex: 'regex',
                email: 'ئیمەیڵ',
                url: 'بەستەر (URL)',
                emoji: 'ئیمۆجی',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ڕێکەوت و کات',
                date: 'ڕێکەوت',
                time: 'کات',
                duration: 'ماوە',
                ipv4: 'ناونیشانی IPv4',
                ipv6: 'ناونیشانی IPv6',
                mac: 'ناونیشانی MAC',
                cidrv4: 'مەودای IPv4',
                cidrv6: 'مەودای IPv6',
                base64: 'دەقی base64',
                base64url: 'دەقی base64url',
                json_string: 'دەقی JSON',
                e164: 'ژمارەی E.164',
                credit_card: 'ژمارەی کارتی کرێدیت',
                currency_code: 'کۆدی دراو',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'تێکردە',
              }),
              (n = {
                nan: 'NaN',
                string: 'نووسین',
                number: 'ژمارە',
                boolean: 'boolean',
                array: 'array',
                object: 'object',
                date: 'ڕێکەوت',
                integer: 'ژمارە',
                float: 'ژمارە',
                null: 'null',
                undefined: 'undefined',
                function: 'function',
                symbol: 'symbol',
                unknown: 'unknown',
                promise: 'promise',
                void: 'void',
                never: 'never',
                map: 'map',
                set: 'set',
              }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r,
                      o = ['ا', 'و', 'ۆ', 'وو', 'ە', 'ی', 'ێ'].some((t) => a.endsWith(t)) ? 'یە' : 'ە',
                      s = /^[a-zA-Z]+$/.test(a);
                    if ('null' === r || 'undefined' === r) return 'داواکراوە';
                    return `چاوەڕوانکراوە ${t} بێت، بەڵام ${a}${s ? '' : o}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `بەهاکە نادرووستە: چاوەڕوانکراوە ${e7(i.values[0])} بێت`;
                    return `هەڵبژاردەی نادروست: چاوەڕوانکراوە یەکێک بێت لە ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = t[i.origin] ?? null;
                    if (r) return `پێویستە بە لایەنی زۆرەوە ${i.maximum.toString()} ${r.unit} ${r.verb}`;
                    return `پێویستە بە لایەنی زۆرەوە ${i.maximum.toString()} بێت`;
                  }
                  case 'too_small': {
                    let r = t[i.origin] ?? null;
                    if (r) return `پێویستە بە لایەنی کەمەوە ${i.minimum.toString()} ${r.unit} ${r.verb}`;
                    return `پێویستە بە لایەنی کەمەوە ${i.minimum.toString()} بێت`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `دەقی نادروست: پێویستە دەستپێبکات بە "${i.prefix}"`;
                    if ('ends_with' === i.format) return `دەقی نادروست: پێویستە کۆتاییبێت بە "${i.suffix}"`;
                    if ('includes' === i.format) return `دەقی نادروست: پێویستە "${i.includes}" لەخۆبگرێت`;
                    if ('regex' === i.format)
                      return `دەقی نادروست: پێویستە لەگەڵ پاتێرنی ${i.pattern} بگونجێت`;
                    return `بەهای ${r[i.format] ?? i.format} نادروستە`;
                  case 'not_multiple_of':
                    return `ژمارەی نادروست: دەبێت چەند هێندە بێت بۆ ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `کلیلی نەناسراو: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `کلیلی نادروست لە ${i.origin}`;
                  case 'invalid_union':
                    if (i.options && Array.isArray(i.options) && i.options.length > 0) {
                      let t = i.options.map((t) => `'${t}'`).join(' | ');
                      return `بەهای نەناسراو هەیە. بەهای چاوەڕوانکراو: ${t}`;
                    }
                    return 'یەکگرتنی نادروست';
                  case 'invalid_element':
                    return `${i.origin} بەهاکە نادروستە`;
                  default:
                    return 'تێکردەی نادروست';
                }
              }),
          };
        },
        'cs',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'znaků', verb: 'mít' },
                file: { unit: 'bajtů', verb: 'mít' },
                array: { unit: 'prvků', verb: 'mít' },
                set: { unit: 'prvků', verb: 'mít' },
                map: { unit: 'prvků', verb: 'mít' },
              }),
              (r = {
                regex: 'regulární výraz',
                email: 'e-mailová adresa',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'datum a čas ve formátu ISO',
                date: 'datum ve formátu ISO',
                time: 'čas ve formátu ISO',
                duration: 'doba trvání ISO',
                ipv4: 'IPv4 adresa',
                ipv6: 'IPv6 adresa',
                mac: 'MAC adresa',
                cidrv4: 'rozsah IPv4',
                cidrv6: 'rozsah IPv6',
                base64: 'řetězec zakódovaný ve formátu base64',
                base64url: 'řetězec zakódovaný ve formátu base64url',
                json_string: 'řetězec ve formátu JSON',
                e164: 'číslo E.164',
                credit_card: 'číslo kreditní karty',
                currency_code: 'kód měny',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'vstup',
              }),
              (n = { nan: 'NaN', number: 'číslo', string: 'řetězec', function: 'funkce', array: 'pole' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Neplatn\xfd vstup: oček\xe1v\xe1no instanceof ${i.expected}, obdrženo ${a}`;
                    return `Neplatn\xfd vstup: oček\xe1v\xe1no ${t}, obdrženo ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Neplatn\xfd vstup: oček\xe1v\xe1no ${e7(i.values[0])}`;
                    return `Neplatn\xe1 možnost: oček\xe1v\xe1na jedna z hodnot ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Hodnota je př\xedliš velk\xe1: ${i.origin ?? 'hodnota'} mus\xed m\xedt ${r}${i.maximum.toString()} ${n.unit ?? 'prvků'}`;
                    return `Hodnota je př\xedliš velk\xe1: ${i.origin ?? 'hodnota'} mus\xed b\xfdt ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Hodnota je př\xedliš mal\xe1: ${i.origin ?? 'hodnota'} mus\xed m\xedt ${r}${i.minimum.toString()} ${n.unit ?? 'prvků'}`;
                    return `Hodnota je př\xedliš mal\xe1: ${i.origin ?? 'hodnota'} mus\xed b\xfdt ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Neplatn\xfd řetězec: mus\xed zač\xednat na "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Neplatn\xfd řetězec: mus\xed končit na "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `Neplatn\xfd řetězec: mus\xed obsahovat "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Neplatn\xfd řetězec: mus\xed odpov\xeddat vzoru ${i.pattern}`;
                    return `Neplatn\xfd form\xe1t ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Neplatn\xe9 č\xedslo: mus\xed b\xfdt n\xe1sobkem ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Nezn\xe1m\xe9 kl\xedče: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Neplatn\xfd kl\xedč v ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Neplatný vstup';
                  case 'invalid_element':
                    return `Neplatn\xe1 hodnota v ${i.origin}`;
                }
              }),
          };
        },
        'da',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'tegn', verb: 'havde' },
                file: { unit: 'bytes', verb: 'havde' },
                array: { unit: 'elementer', verb: 'indeholdt' },
                set: { unit: 'elementer', verb: 'indeholdt' },
                map: { unit: 'elementer', verb: 'indeholdt' },
              }),
              (r = {
                regex: 'input',
                email: 'e-mailadresse',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO dato- og klokkeslæt',
                date: 'ISO-dato',
                time: 'ISO-klokkeslæt',
                duration: 'ISO-varighed',
                ipv4: 'IPv4-adresse',
                ipv6: 'IPv6-adresse',
                mac: 'MAC-adresse',
                cidrv4: 'IPv4-spektrum',
                cidrv6: 'IPv6-spektrum',
                base64: 'base64-kodet streng',
                base64url: 'base64url-kodet streng',
                json_string: 'JSON-streng',
                e164: 'E.164-nummer',
                credit_card: 'kreditkortnummer',
                currency_code: 'valutakode',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'input',
              }),
              (n = {
                nan: 'NaN',
                string: 'streng',
                number: 'tal',
                boolean: 'boolean',
                array: 'liste',
                object: 'objekt',
                set: 'sæt',
                file: 'fil',
              }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ugyldigt input: forventede instanceof ${i.expected}, fik ${a}`;
                    return `Ugyldigt input: forventede ${t}, fik ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ugyldig v\xe6rdi: forventede ${e7(i.values[0])}`;
                    return `Ugyldigt valg: forventede en af f\xf8lgende ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      a = t[i.origin] ?? null,
                      o = n[i.origin] ?? i.origin;
                    if (a)
                      return `For stor: forventede ${o ?? 'value'} ${a.verb} ${r} ${i.maximum.toString()} ${a.unit ?? 'elementer'}`;
                    return `For stor: forventede ${o ?? 'value'} havde ${r} ${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      a = t[i.origin] ?? null,
                      o = n[i.origin] ?? i.origin;
                    if (a)
                      return `For lille: forventede ${o} ${a.verb} ${r} ${i.minimum.toString()} ${a.unit}`;
                    return `For lille: forventede ${o} havde ${r} ${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `Ugyldig streng: skal starte med "${i.prefix}"`;
                    if ('ends_with' === i.format) return `Ugyldig streng: skal ende med "${i.suffix}"`;
                    if ('includes' === i.format) return `Ugyldig streng: skal indeholde "${i.includes}"`;
                    if ('regex' === i.format) return `Ugyldig streng: skal matche m\xf8nsteret ${i.pattern}`;
                    return `Ugyldig ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Ugyldigt tal: skal v\xe6re deleligt med ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `${i.keys.length > 1 ? 'Ukendte nøgler' : 'Ukendt nøgle'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ugyldig n\xf8gle i ${i.origin}`;
                  case 'invalid_union':
                    return 'Ugyldigt input: matcher ingen af de tilladte typer';
                  case 'invalid_element':
                    return `Ugyldig v\xe6rdi i ${i.origin}`;
                  default:
                    return 'Ugyldigt input';
                }
              }),
          };
        },
        'de',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'Zeichen', verb: 'zu haben' },
                file: { unit: 'Bytes', verb: 'zu haben' },
                array: { unit: 'Elemente', verb: 'zu haben' },
                set: { unit: 'Elemente', verb: 'zu haben' },
                map: { unit: 'Elemente', verb: 'zu haben' },
              }),
              (r = {
                regex: 'Eingabe',
                email: 'E-Mail-Adresse',
                url: 'URL',
                emoji: 'Emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO-Datum und -Uhrzeit',
                date: 'ISO-Datum',
                time: 'ISO-Uhrzeit',
                duration: 'ISO-Dauer',
                ipv4: 'IPv4-Adresse',
                ipv6: 'IPv6-Adresse',
                mac: 'MAC-Adresse',
                cidrv4: 'IPv4-Bereich',
                cidrv6: 'IPv6-Bereich',
                base64: 'Base64-codierter String',
                base64url: 'Base64-URL-codierter String',
                json_string: 'JSON-String',
                e164: 'E.164-Nummer',
                credit_card: 'Kreditkartennummer',
                currency_code: 'Währungscode',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'Eingabe',
              }),
              (n = { nan: 'NaN', number: 'Zahl', array: 'Array' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ung\xfcltige Eingabe: erwartet instanceof ${i.expected}, erhalten ${a}`;
                    return `Ung\xfcltige Eingabe: erwartet ${t}, erhalten ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ung\xfcltige Eingabe: erwartet ${e7(i.values[0])}`;
                    return `Ung\xfcltige Option: erwartet eine von ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Zu gro\xdf: erwartet, dass ${i.origin ?? 'Wert'} ${r}${i.maximum.toString()} ${n.unit ?? 'Elemente'} hat`;
                    return `Zu gro\xdf: erwartet, dass ${i.origin ?? 'Wert'} ${r}${i.maximum.toString()} ist`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Zu klein: erwartet, dass ${i.origin} ${r}${i.minimum.toString()} ${n.unit} hat`;
                    return `Zu klein: erwartet, dass ${i.origin} ${r}${i.minimum.toString()} ist`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Ung\xfcltiger String: muss mit "${i.prefix}" beginnen`;
                    if ('ends_with' === i.format) return `Ung\xfcltiger String: muss mit "${i.suffix}" enden`;
                    if ('includes' === i.format)
                      return `Ung\xfcltiger String: muss "${i.includes}" enthalten`;
                    if ('regex' === i.format)
                      return `Ung\xfcltiger String: muss dem Muster ${i.pattern} entsprechen`;
                    return `Ung\xfcltig: ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Ung\xfcltige Zahl: muss ein Vielfaches von ${i.divisor} sein`;
                  case 'unrecognized_keys':
                    return `${i.keys.length > 1 ? 'Unbekannte Schlüssel' : 'Unbekannter Schlüssel'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ung\xfcltiger Schl\xfcssel in ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Ungültige Eingabe';
                  case 'invalid_element':
                    return `Ung\xfcltiger Wert in ${i.origin}`;
                }
              }),
          };
        },
        'el',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'χαρακτήρες', verb: 'να έχει' },
                file: { unit: 'bytes', verb: 'να έχει' },
                array: { unit: 'στοιχεία', verb: 'να έχει' },
                set: { unit: 'στοιχεία', verb: 'να έχει' },
                map: { unit: 'καταχωρήσεις', verb: 'να έχει' },
              }),
              (r = {
                regex: 'είσοδος',
                email: 'διεύθυνση email',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO ημερομηνία και ώρα',
                date: 'ISO ημερομηνία',
                time: 'ISO ώρα',
                duration: 'ISO διάρκεια',
                ipv4: 'διεύθυνση IPv4',
                ipv6: 'διεύθυνση IPv6',
                mac: 'διεύθυνση MAC',
                cidrv4: 'εύρος IPv4',
                cidrv6: 'εύρος IPv6',
                base64: 'συμβολοσειρά κωδικοποιημένη σε base64',
                base64url: 'συμβολοσειρά κωδικοποιημένη σε base64url',
                json_string: 'συμβολοσειρά JSON',
                e164: 'αριθμός E.164',
                credit_card: 'αριθμός πιστωτικής κάρτας',
                currency_code: 'κωδικός νομίσματος',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'είσοδος',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if ('string' == typeof i.expected && /^[A-Z]/.test(i.expected))
                      return `Μη έγκυρη είσοδος: αναμενόταν instanceof ${i.expected}, λήφθηκε ${a}`;
                    return `Μη έγκυρη είσοδος: αναμενόταν ${t}, λήφθηκε ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Μη έγκυρη είσοδος: αναμενόταν ${e7(i.values[0])}`;
                    return `Μη έγκυρη επιλογή: αναμενόταν ένα από ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Πολύ μεγάλο: αναμενόταν ${i.origin ?? 'τιμή'} να έχει ${r}${i.maximum.toString()} ${n.unit ?? 'στοιχεία'}`;
                    return `Πολύ μεγάλο: αναμενόταν ${i.origin ?? 'τιμή'} να είναι ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Πολύ μικρό: αναμενόταν ${i.origin} να έχει ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Πολύ μικρό: αναμενόταν ${i.origin} να είναι ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Μη έγκυρη συμβολοσειρά: πρέπει να ξεκινά με "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Μη έγκυρη συμβολοσειρά: πρέπει να τελειώνει με "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `Μη έγκυρη συμβολοσειρά: πρέπει να περιέχει "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Μη έγκυρη συμβολοσειρά: πρέπει να ταιριάζει με το μοτίβο ${i.pattern}`;
                    return `Μη έγκυρο: ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Μη έγκυρος αριθμός: πρέπει να είναι πολλαπλάσιο του ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Άγνωστ${i.keys.length > 1 ? 'α' : 'ο'} κλειδ${i.keys.length > 1 ? 'ιά' : 'ί'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Μη έγκυρο κλειδί στο ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Μη έγκυρη είσοδος';
                  case 'invalid_element':
                    return `Μη έγκυρη τιμή στο ${i.origin}`;
                }
              }),
          };
        },
        'en',
        0,
        a3,
        'eo',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'karaktrojn', verb: 'havi' },
                file: { unit: 'bajtojn', verb: 'havi' },
                array: { unit: 'elementojn', verb: 'havi' },
                set: { unit: 'elementojn', verb: 'havi' },
                map: { unit: 'elementojn', verb: 'havi' },
              }),
              (r = {
                regex: 'enigo',
                email: 'retadreso',
                url: 'URL',
                emoji: 'emoĝio',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO-datotempo',
                date: 'ISO-dato',
                time: 'ISO-tempo',
                duration: 'ISO-daŭro',
                ipv4: 'IPv4-adreso',
                ipv6: 'IPv6-adreso',
                mac: 'MAC-adreso',
                cidrv4: 'IPv4-rango',
                cidrv6: 'IPv6-rango',
                base64: '64-ume kodita karaktraro',
                base64url: 'URL-64-ume kodita karaktraro',
                json_string: 'JSON-karaktraro',
                e164: 'E.164-nombro',
                credit_card: 'kreditkarta numero',
                currency_code: 'valuta kodo',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'enigo',
              }),
              (n = { nan: 'NaN', number: 'nombro', array: 'tabelo', null: 'senvalora' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Nevalida enigo: atendiĝis instanceof ${i.expected}, riceviĝis ${a}`;
                    return `Nevalida enigo: atendiĝis ${t}, riceviĝis ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Nevalida enigo: atendiĝis ${e7(i.values[0])}`;
                    return `Nevalida opcio: atendiĝis unu el ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Tro granda: atendiĝis ke ${i.origin ?? 'valoro'} havu ${r}${i.maximum.toString()} ${n.unit ?? 'elementojn'}`;
                    return `Tro granda: atendiĝis ke ${i.origin ?? 'valoro'} havu ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Tro malgranda: atendiĝis ke ${i.origin} havu ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Tro malgranda: atendiĝis ke ${i.origin} estu ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Nevalida karaktraro: devas komenciĝi per "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Nevalida karaktraro: devas finiĝi per "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `Nevalida karaktraro: devas inkluzivi "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Nevalida karaktraro: devas kongrui kun la modelo ${i.pattern}`;
                    return `Nevalida ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Nevalida nombro: devas esti oblo de ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Nekonata${i.keys.length > 1 ? 'j' : ''} ŝlosilo${i.keys.length > 1 ? 'j' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Nevalida ŝlosilo en ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Nevalida enigo';
                  case 'invalid_element':
                    return `Nevalida valoro en ${i.origin}`;
                }
              }),
          };
        },
        'es',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'caracteres', verb: 'tener' },
                file: { unit: 'bytes', verb: 'tener' },
                array: { unit: 'elementos', verb: 'tener' },
                set: { unit: 'elementos', verb: 'tener' },
              }),
              (r = {
                regex: 'entrada',
                email: 'dirección de correo electrónico',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'fecha y hora ISO',
                date: 'fecha ISO',
                time: 'hora ISO',
                duration: 'duración ISO',
                ipv4: 'dirección IPv4',
                ipv6: 'dirección IPv6',
                mac: 'dirección MAC',
                cidrv4: 'rango IPv4',
                cidrv6: 'rango IPv6',
                base64: 'cadena codificada en base64',
                base64url: 'URL codificada en base64',
                json_string: 'cadena JSON',
                e164: 'número E.164',
                credit_card: 'número de tarjeta de crédito',
                currency_code: 'código de moneda',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'entrada',
              }),
              (n = {
                nan: 'NaN',
                string: 'texto',
                number: 'número',
                boolean: 'booleano',
                array: 'arreglo',
                object: 'objeto',
                set: 'conjunto',
                file: 'archivo',
                date: 'fecha',
                bigint: 'número grande',
                symbol: 'símbolo',
                undefined: 'indefinido',
                null: 'nulo',
                function: 'función',
                map: 'mapa',
                record: 'registro',
                tuple: 'tupla',
                enum: 'enumeración',
                union: 'unión',
                literal: 'literal',
                promise: 'promesa',
                void: 'vacío',
                never: 'nunca',
                unknown: 'desconocido',
                any: 'cualquiera',
              }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Entrada inv\xe1lida: se esperaba instanceof ${i.expected}, recibido ${a}`;
                    return `Entrada inv\xe1lida: se esperaba ${t}, recibido ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Entrada inv\xe1lida: se esperaba ${e7(i.values[0])}`;
                    return `Opci\xf3n inv\xe1lida: se esperaba una de ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      a = t[i.origin] ?? null,
                      o = n[i.origin] ?? i.origin;
                    if (a)
                      return `Demasiado grande: se esperaba que ${o ?? 'valor'} tuviera ${r}${i.maximum.toString()} ${a.unit ?? 'elementos'}`;
                    return `Demasiado grande: se esperaba que ${o ?? 'valor'} fuera ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      a = t[i.origin] ?? null,
                      o = n[i.origin] ?? i.origin;
                    if (a)
                      return `Demasiado peque\xf1o: se esperaba que ${o} tuviera ${r}${i.minimum.toString()} ${a.unit}`;
                    return `Demasiado peque\xf1o: se esperaba que ${o} fuera ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Cadena inv\xe1lida: debe comenzar con "${i.prefix}"`;
                    if ('ends_with' === i.format) return `Cadena inv\xe1lida: debe terminar en "${i.suffix}"`;
                    if ('includes' === i.format) return `Cadena inv\xe1lida: debe incluir "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Cadena inv\xe1lida: debe coincidir con el patr\xf3n ${i.pattern}`;
                    return `Inv\xe1lido ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `N\xfamero inv\xe1lido: debe ser m\xfaltiplo de ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Llave${i.keys.length > 1 ? 's' : ''} desconocida${i.keys.length > 1 ? 's' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Llave inv\xe1lida en ${n[i.origin] ?? i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Entrada inválida';
                  case 'invalid_element':
                    return `Valor inv\xe1lido en ${n[i.origin] ?? i.origin}`;
                }
              }),
          };
        },
        'fa',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'کاراکتر', verb: 'داشته باشد' },
                file: { unit: 'بایت', verb: 'داشته باشد' },
                array: { unit: 'آیتم', verb: 'داشته باشد' },
                set: { unit: 'آیتم', verb: 'داشته باشد' },
                map: { unit: 'آیتم', verb: 'داشته باشد' },
              }),
              (r = {
                regex: 'ورودی',
                email: 'آدرس ایمیل',
                url: 'URL',
                emoji: 'ایموجی',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'تاریخ و زمان ایزو',
                date: 'تاریخ ایزو',
                time: 'زمان ایزو',
                duration: 'مدت زمان ایزو',
                ipv4: 'IPv4 آدرس',
                ipv6: 'IPv6 آدرس',
                mac: 'MAC آدرس',
                cidrv4: 'IPv4 دامنه',
                cidrv6: 'IPv6 دامنه',
                base64: 'base64-encoded رشته',
                base64url: 'base64url-encoded رشته',
                json_string: 'JSON رشته',
                e164: 'E.164 عدد',
                credit_card: 'شماره کارت اعتباری',
                currency_code: 'کد ارز',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'ورودی',
              }),
              (n = { nan: 'NaN', number: 'عدد', array: 'آرایه' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `ورودی نامعتبر: می‌بایست instanceof ${i.expected} می‌بود، ${a} دریافت شد`;
                    return `ورودی نامعتبر: می‌بایست ${t} می‌بود، ${a} دریافت شد`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `ورودی نامعتبر: می‌بایست ${e7(i.values[0])} می‌بود`;
                    return `گزینه نامعتبر: می‌بایست یکی از ${ek(i.values, '|')} می‌بود`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `خیلی بزرگ: ${i.origin ?? 'مقدار'} باید ${r}${i.maximum.toString()} ${n.unit ?? 'عنصر'} باشد`;
                    return `خیلی بزرگ: ${i.origin ?? 'مقدار'} باید ${r}${i.maximum.toString()} باشد`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) return `خیلی کوچک: ${i.origin} باید ${r}${i.minimum.toString()} ${n.unit} باشد`;
                    return `خیلی کوچک: ${i.origin} باید ${r}${i.minimum.toString()} باشد`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `رشته نامعتبر: باید با "${i.prefix}" شروع شود`;
                    if ('ends_with' === i.format) return `رشته نامعتبر: باید با "${i.suffix}" تمام شود`;
                    if ('includes' === i.format) return `رشته نامعتبر: باید شامل "${i.includes}" باشد`;
                    if ('regex' === i.format)
                      return `رشته نامعتبر: باید با الگوی ${i.pattern} مطابقت داشته باشد`;
                    return `${r[i.format] ?? i.format} نامعتبر`;
                  case 'not_multiple_of':
                    return `عدد نامعتبر: باید مضرب ${i.divisor} باشد`;
                  case 'unrecognized_keys':
                    return `کلید${i.keys.length > 1 ? 'های' : ''} ناشناس: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `کلید ناشناس در ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'ورودی نامعتبر';
                  case 'invalid_element':
                    return `مقدار نامعتبر در ${i.origin}`;
                }
              }),
          };
        },
        'fi',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'merkkiä', subject: 'merkkijonon' },
                file: { unit: 'tavua', subject: 'tiedoston' },
                array: { unit: 'alkiota', subject: 'listan' },
                set: { unit: 'alkiota', subject: 'joukon' },
                map: { unit: 'alkiota', subject: 'kuvauksen' },
                number: { unit: '', subject: 'luvun' },
                bigint: { unit: '', subject: 'suuren kokonaisluvun' },
                int: { unit: '', subject: 'kokonaisluvun' },
                date: { unit: '', subject: 'päivämäärän' },
              }),
              (r = {
                regex: 'säännöllinen lauseke',
                email: 'sähköpostiosoite',
                url: 'URL-osoite',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO-aikaleima',
                date: 'ISO-päivämäärä',
                time: 'ISO-aika',
                duration: 'ISO-kesto',
                ipv4: 'IPv4-osoite',
                ipv6: 'IPv6-osoite',
                mac: 'MAC-osoite',
                cidrv4: 'IPv4-alue',
                cidrv6: 'IPv6-alue',
                base64: 'base64-koodattu merkkijono',
                base64url: 'base64url-koodattu merkkijono',
                json_string: 'JSON-merkkijono',
                e164: 'E.164-luku',
                credit_card: 'luottokortin numero',
                currency_code: 'valuuttakoodi',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'templaattimerkkijono',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Virheellinen tyyppi: odotettiin instanceof ${i.expected}, oli ${a}`;
                    return `Virheellinen tyyppi: odotettiin ${t}, oli ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `Virheellinen sy\xf6te: t\xe4ytyy olla ${e7(i.values[0])}`;
                    return `Virheellinen valinta: t\xe4ytyy olla yksi seuraavista: ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Liian suuri: ${n.subject} t\xe4ytyy olla ${r}${i.maximum.toString()} ${n.unit}`.trim();
                    return `Liian suuri: arvon t\xe4ytyy olla ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Liian pieni: ${n.subject} t\xe4ytyy olla ${r}${i.minimum.toString()} ${n.unit}`.trim();
                    return `Liian pieni: arvon t\xe4ytyy olla ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Virheellinen sy\xf6te: t\xe4ytyy alkaa "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Virheellinen sy\xf6te: t\xe4ytyy loppua "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `Virheellinen sy\xf6te: t\xe4ytyy sis\xe4lt\xe4\xe4 "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Virheellinen sy\xf6te: t\xe4ytyy vastata s\xe4\xe4nn\xf6llist\xe4 lauseketta ${i.pattern}`;
                    return `Virheellinen ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Virheellinen luku: t\xe4ytyy olla luvun ${i.divisor} monikerta`;
                  case 'unrecognized_keys':
                    return `${i.keys.length > 1 ? 'Tuntemattomat avaimet' : 'Tuntematon avain'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return 'Virheellinen avain tietueessa';
                  case 'invalid_union':
                    return 'Virheellinen unioni';
                  case 'invalid_element':
                    return 'Virheellinen arvo joukossa';
                  default:
                    return 'Virheellinen syöte';
                }
              }),
          };
        },
        'fr',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'caractères', verb: 'avoir' },
                file: { unit: 'octets', verb: 'avoir' },
                array: { unit: 'éléments', verb: 'avoir' },
                set: { unit: 'éléments', verb: 'avoir' },
              }),
              (r = {
                regex: 'expression régulière',
                email: 'adresse e-mail',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'date et heure ISO',
                date: 'date ISO',
                time: 'heure ISO',
                duration: 'durée ISO',
                ipv4: 'adresse IPv4',
                ipv6: 'adresse IPv6',
                mac: 'adresse MAC',
                cidrv4: 'plage IPv4',
                cidrv6: 'plage IPv6',
                base64: 'chaîne de caractères encodée en base64',
                base64url: 'chaîne de caractères encodée en base64url',
                json_string: 'chaîne de caractères JSON',
                e164: 'numéro au format E.164',
                credit_card: 'numéro de carte de crédit',
                currency_code: 'code de devise',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'entrée',
              }),
              (n = {
                string: 'chaîne de caractères',
                number: 'nombre',
                int: 'entier',
                boolean: 'booléen',
                bigint: 'grand entier',
                symbol: 'symbole',
                undefined: 'indéfini',
                null: 'null',
                never: 'jamais',
                void: 'vide',
                date: 'date',
                array: 'tableau',
                object: 'objet',
                tuple: 'tuple',
                record: 'record',
                map: 'map',
                set: 'ensemble',
                file: 'fichier',
                nonoptional: 'non optionnel',
                nan: 'NaN',
                function: 'fonction',
              }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Entr\xe9e invalide : instance de ${i.expected} attendu, ${a} re\xe7u`;
                    return `Entr\xe9e invalide : ${t} attendu, ${a} re\xe7u`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Entr\xe9e invalide : ${e7(i.values[0])} attendu`;
                    return `Option invalide : une valeur parmi ${ek(i.values, '|')} attendue`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      a = t[i.origin] ?? null;
                    if (a)
                      return `Trop grand : ${n[i.origin] ?? 'valeur'} doit ${a.verb} ${r}${i.maximum.toString()} ${a.unit ?? 'élément(s)'}`;
                    return `Trop grand : ${n[i.origin] ?? 'valeur'} doit \xeatre ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      a = t[i.origin] ?? null;
                    if (a)
                      return `Trop petit : ${n[i.origin] ?? 'valeur'} doit ${a.verb} ${r}${i.minimum.toString()} ${a.unit}`;
                    return `Trop petit : ${n[i.origin] ?? 'valeur'} doit \xeatre ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Cha\xeene de caract\xe8res invalide : doit commencer par "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Cha\xeene de caract\xe8res invalide : doit se terminer par "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `Cha\xeene de caract\xe8res invalide : doit inclure "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Cha\xeene de caract\xe8res invalide : doit correspondre au motif ${i.pattern}`;
                    return `${r[i.format] ?? i.format} invalide`;
                  case 'not_multiple_of':
                    return `Nombre invalide : doit \xeatre un multiple de ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Cl\xe9${i.keys.length > 1 ? 's' : ''} non reconnue${i.keys.length > 1 ? 's' : ''} : ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Cl\xe9 invalide dans ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Entrée invalide';
                  case 'invalid_element':
                    return `Valeur invalide dans ${i.origin}`;
                }
              }),
          };
        },
        'frCA',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'caractères', verb: 'avoir' },
                file: { unit: 'octets', verb: 'avoir' },
                array: { unit: 'éléments', verb: 'avoir' },
                set: { unit: 'éléments', verb: 'avoir' },
                map: { unit: 'éléments', verb: 'avoir' },
              }),
              (r = {
                regex: 'entrée',
                email: 'adresse courriel',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'date-heure ISO',
                date: 'date ISO',
                time: 'heure ISO',
                duration: 'durée ISO',
                ipv4: 'adresse IPv4',
                ipv6: 'adresse IPv6',
                mac: 'adresse MAC',
                cidrv4: 'plage IPv4',
                cidrv6: 'plage IPv6',
                base64: 'chaîne encodée en base64',
                base64url: 'chaîne encodée en base64url',
                json_string: 'chaîne JSON',
                e164: 'numéro E.164',
                credit_card: 'numéro de carte de crédit',
                currency_code: 'code de devise',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'entrée',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Entr\xe9e invalide : attendu instanceof ${i.expected}, re\xe7u ${a}`;
                    return `Entr\xe9e invalide : attendu ${t}, re\xe7u ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Entr\xe9e invalide : attendu ${e7(i.values[0])}`;
                    return `Option invalide : attendu l'une des valeurs suivantes ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '≤' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Trop grand : attendu que ${i.origin ?? 'la valeur'} ait ${r}${i.maximum.toString()} ${n.unit}`;
                    return `Trop grand : attendu que ${i.origin ?? 'la valeur'} soit ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '≥' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Trop petit : attendu que ${i.origin} ait ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Trop petit : attendu que ${i.origin} soit ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Cha\xeene invalide : doit commencer par "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Cha\xeene invalide : doit se terminer par "${i.suffix}"`;
                    if ('includes' === i.format) return `Cha\xeene invalide : doit inclure "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Cha\xeene invalide : doit correspondre au motif ${i.pattern}`;
                    return `${r[i.format] ?? i.format} invalide`;
                  case 'not_multiple_of':
                    return `Nombre invalide : doit \xeatre un multiple de ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Cl\xe9${i.keys.length > 1 ? 's' : ''} non reconnue${i.keys.length > 1 ? 's' : ''} : ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Cl\xe9 invalide dans ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Entrée invalide';
                  case 'invalid_element':
                    return `Valeur invalide dans ${i.origin}`;
                }
              }),
          };
        },
        'gu',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'અક્ષર', verb: 'હોવા જોઈએ' },
                file: { unit: 'બાયટ', verb: 'હોવા જોઈએ' },
                array: { unit: 'આઇટમ', verb: 'હોવા જોઈએ' },
                set: { unit: 'આઇટમ', verb: 'હોવા જોઈએ' },
                map: { unit: 'એન્ટ્રી', verb: 'હોવા જોઈએ' },
              }),
              (r = {
                regex: 'ઇનપુટ',
                email: 'ઈમેઇલ એડ્રેસ',
                url: 'URL',
                emoji: 'ઇમોજી',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO તારીખ અને સમય',
                date: 'ISO તારીખ',
                time: 'ISO સમય',
                duration: 'ISO અવધિ',
                ipv4: 'IPv4 એડ્રેસ',
                ipv6: 'IPv6 એડ્રેસ',
                mac: 'MAC એડ્રેસ',
                cidrv4: 'IPv4 શ્રેણી',
                cidrv6: 'IPv6 શ્રેણી',
                base64: 'base64-એન્કોડેડ સ્ટ્રિંગ',
                base64url: 'base64url-એન્કોડેડ સ્ટ્રિંગ',
                json_string: 'JSON સ્ટ્રિંગ',
                e164: 'E.164 નંબર',
                credit_card: 'ક્રેડિટ કાર્ડ નંબર',
                currency_code: 'ચલણ કોડ',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'ઇનપુટ',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    return `અમાન્ય ઇનપુટ: અપેક્ષિત ${t}, પ્રાપ્ત ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `અમાન્ય ઇનપુટ: અપેક્ષિત ${e7(i.values[0])}`;
                    return `અમાન્ય વિકલ્પ: ${ek(i.values, ' | ')} માધ્યમથી એક અપેક્ષિત`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `ખૂબ મોટું: ${i.origin ?? 'મૂલ્ય'} ${r}${i.maximum.toString()} ${n.unit ?? 'એલિમેન્ટ'} હોવા જોઈએ`;
                    return `ખૂબ મોટું: ${i.origin ?? 'મૂલ્ય'} ${r}${i.maximum.toString()} હોવું જોઈએ`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) return `ખૂબ નાનું: ${i.origin} ${r}${i.minimum.toString()} ${n.unit} હોવા જોઈએ`;
                    return `ખૂબ નાનું: ${i.origin} ${r}${i.minimum.toString()} હોવું જોઈએ`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `અમાન્ય સ્ટ્રિંગ: "${i.prefix}" થી શરૂ થવું જોઈએ`;
                    if ('ends_with' === i.format) return `અમાન્ય સ્ટ્રિંગ: "${i.suffix}" પર સમાપ્ત થવું જોઈએ`;
                    if ('includes' === i.format) return `અમાન્ય સ્ટ્રિંગ: "${i.includes}" શામેલ હોવું જોઈએ`;
                    if ('regex' === i.format)
                      return `અમાન્ય સ્ટ્રિંગ: પેટર્ન ${i.pattern} સાથે મેળ ખાવું જોઈએ`;
                    return `અમાન્ય ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `અમાન્ય નંબર: ${i.divisor} નો ગુણાંક હોવો જોઈએ`;
                  case 'unrecognized_keys':
                    return `ઓળખી શકાતા નહીં તે કી${i.keys.length > 1 ? 'ઓ' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `${i.origin} માં અમાન્ય કી`;
                  case 'invalid_union':
                    if (i.options && Array.isArray(i.options) && i.options.length > 0) {
                      let t = i.options.map((t) => `'${t}'`).join(' | ');
                      return `અમાન્ય ડિસ્ક્રિમિનેટર મૂલ્ય. અપેક્ષિત ${t}`;
                    }
                    return 'અમાન્ય ઇનપુટ';
                  case 'invalid_element':
                    return `${i.origin} માં અમાન્ય મૂલ્ય`;
                  default:
                    return 'અમાન્ય ઇનપુટ';
                }
              }),
          };
        },
        'he',
        0,
        function () {
          let t, r, n, i, a, o, s, u, l;
          return {
            localeError:
              ((t = {
                string: { label: 'מחרוזת', gender: 'f' },
                number: { label: 'מספר', gender: 'm' },
                boolean: { label: 'ערך בוליאני', gender: 'm' },
                bigint: { label: 'BigInt', gender: 'm' },
                date: { label: 'תאריך', gender: 'm' },
                array: { label: 'מערך', gender: 'm' },
                object: { label: 'אובייקט', gender: 'm' },
                null: { label: 'ערך ריק (null)', gender: 'm' },
                undefined: { label: 'ערך לא מוגדר (undefined)', gender: 'm' },
                symbol: { label: 'סימבול (Symbol)', gender: 'm' },
                function: { label: 'פונקציה', gender: 'f' },
                map: { label: 'מפה (Map)', gender: 'f' },
                set: { label: 'קבוצה (Set)', gender: 'f' },
                file: { label: 'קובץ', gender: 'm' },
                promise: { label: 'Promise', gender: 'm' },
                NaN: { label: 'NaN', gender: 'm' },
                unknown: { label: 'ערך לא ידוע', gender: 'm' },
                value: { label: 'ערך', gender: 'm' },
              }),
              (r = {
                string: { unit: 'תווים', shortLabel: 'קצר', longLabel: 'ארוך' },
                file: { unit: 'בייטים', shortLabel: 'קטן', longLabel: 'גדול' },
                array: { unit: 'פריטים', shortLabel: 'קטן', longLabel: 'גדול' },
                set: { unit: 'פריטים', shortLabel: 'קטן', longLabel: 'גדול' },
                number: { unit: '', shortLabel: 'קטן', longLabel: 'גדול' },
              }),
              (n = (r) => (r ? t[r] : void 0)),
              (i = (r) => {
                let i = n(r);
                return i ? i.label : (r ?? t.unknown.label);
              }),
              (a = (t) => `ה${i(t)}`),
              (o = (t) => {
                let r = n(t);
                return 'f' === (r?.gender ?? 'm') ? 'צריכה להיות' : 'צריך להיות';
              }),
              (s = (t) => (t ? (r[t] ?? null) : null)),
              (u = {
                regex: { label: 'קלט', gender: 'm' },
                email: { label: 'כתובת אימייל', gender: 'f' },
                url: { label: 'כתובת רשת', gender: 'f' },
                emoji: { label: "אימוג'י", gender: 'm' },
                uuid: { label: 'UUID', gender: 'm' },
                uuidv4: { label: 'UUIDv4', gender: 'm' },
                uuidv6: { label: 'UUIDv6', gender: 'm' },
                nanoid: { label: 'nanoid', gender: 'm' },
                guid: { label: 'GUID', gender: 'm' },
                cuid: { label: 'cuid', gender: 'm' },
                cuid2: { label: 'cuid2', gender: 'm' },
                ulid: { label: 'ULID', gender: 'm' },
                xid: { label: 'XID', gender: 'm' },
                ksuid: { label: 'KSUID', gender: 'm' },
                datetime: { label: 'תאריך וזמן ISO', gender: 'm' },
                date: { label: 'תאריך ISO', gender: 'm' },
                time: { label: 'זמן ISO', gender: 'm' },
                duration: { label: 'משך זמן ISO', gender: 'm' },
                ipv4: { label: 'כתובת IPv4', gender: 'f' },
                ipv6: { label: 'כתובת IPv6', gender: 'f' },
                mac: { label: 'כתובת MAC', gender: 'f' },
                cidrv4: { label: 'טווח IPv4', gender: 'm' },
                cidrv6: { label: 'טווח IPv6', gender: 'm' },
                base64: { label: 'מחרוזת בבסיס 64', gender: 'f' },
                base64url: { label: 'מחרוזת בבסיס 64 לכתובות רשת', gender: 'f' },
                json_string: { label: 'מחרוזת JSON', gender: 'f' },
                e164: { label: 'מספר E.164', gender: 'm' },
                credit_card: { label: 'מספר כרטיס אשראי', gender: 'm' },
                currency_code: { label: 'קוד מטבע', gender: 'm' },
                iban: { label: 'IBAN', gender: 'm' },
                jwt: { label: 'JWT', gender: 'm' },
                template_literal: { label: 'קלט', gender: 'm' },
                ends_with: { label: 'קלט', gender: 'm' },
                includes: { label: 'קלט', gender: 'm' },
                lowercase: { label: 'קלט', gender: 'm' },
                starts_with: { label: 'קלט', gender: 'm' },
                uppercase: { label: 'קלט', gender: 'm' },
              }),
              (l = { nan: 'NaN' }),
              (r) => {
                switch (r.code) {
                  case 'invalid_type': {
                    let n = r.expected,
                      a = l[n ?? ''] ?? i(n),
                      o = t_(r.input),
                      s = l[o] ?? t[o]?.label ?? o;
                    if (/^[A-Z]/.test(r.expected))
                      return `קלט לא תקין: צריך להיות instanceof ${r.expected}, התקבל ${s}`;
                    return `קלט לא תקין: צריך להיות ${a}, התקבל ${s}`;
                  }
                  case 'invalid_value': {
                    if (1 === r.values.length) return `ערך לא תקין: הערך חייב להיות ${e7(r.values[0])}`;
                    let t = r.values.map((t) => e7(t));
                    if (2 === r.values.length) return `ערך לא תקין: האפשרויות המתאימות הן ${t[0]} או ${t[1]}`;
                    let n = t[t.length - 1],
                      i = t.slice(0, -1).join(', ');
                    return `ערך לא תקין: האפשרויות המתאימות הן ${i} או ${n}`;
                  }
                  case 'too_big': {
                    let t = s(r.origin),
                      n = a(r.origin ?? 'value');
                    if ('string' === r.origin)
                      return `${t?.longLabel ?? 'ארוך'} מדי: ${n} צריכה להכיל ${r.maximum.toString()} ${t?.unit ?? ''} ${r.inclusive ? 'או פחות' : 'לכל היותר'}`.trim();
                    if ('number' === r.origin) {
                      let t = r.inclusive ? `קטן או שווה ל-${r.maximum}` : `קטן מ-${r.maximum}`;
                      return `גדול מדי: ${n} צריך להיות ${t}`;
                    }
                    if ('array' === r.origin || 'set' === r.origin) {
                      let i = 'set' === r.origin ? 'צריכה' : 'צריך',
                        a = r.inclusive
                          ? `${r.maximum} ${t?.unit ?? ''} או פחות`
                          : `פחות מ-${r.maximum} ${t?.unit ?? ''}`;
                      return `גדול מדי: ${n} ${i} להכיל ${a}`.trim();
                    }
                    let i = r.inclusive ? '<=' : '<',
                      u = o(r.origin ?? 'value');
                    if (t?.unit) return `${t.longLabel} מדי: ${n} ${u} ${i}${r.maximum.toString()} ${t.unit}`;
                    return `${t?.longLabel ?? 'גדול'} מדי: ${n} ${u} ${i}${r.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let t = s(r.origin),
                      n = a(r.origin ?? 'value');
                    if ('string' === r.origin)
                      return `${t?.shortLabel ?? 'קצר'} מדי: ${n} צריכה להכיל ${r.minimum.toString()} ${t?.unit ?? ''} ${r.inclusive ? 'או יותר' : 'לפחות'}`.trim();
                    if ('number' === r.origin) {
                      let t = r.inclusive ? `גדול או שווה ל-${r.minimum}` : `גדול מ-${r.minimum}`;
                      return `קטן מדי: ${n} צריך להיות ${t}`;
                    }
                    if ('array' === r.origin || 'set' === r.origin) {
                      let i = 'set' === r.origin ? 'צריכה' : 'צריך';
                      if (1 === r.minimum && r.inclusive) {
                        let t = (r.origin, 'לפחות פריט אחד');
                        return `קטן מדי: ${n} ${i} להכיל ${t}`;
                      }
                      let a = r.inclusive
                        ? `${r.minimum} ${t?.unit ?? ''} או יותר`
                        : `יותר מ-${r.minimum} ${t?.unit ?? ''}`;
                      return `קטן מדי: ${n} ${i} להכיל ${a}`.trim();
                    }
                    let i = r.inclusive ? '>=' : '>',
                      u = o(r.origin ?? 'value');
                    if (t?.unit)
                      return `${t.shortLabel} מדי: ${n} ${u} ${i}${r.minimum.toString()} ${t.unit}`;
                    return `${t?.shortLabel ?? 'קטן'} מדי: ${n} ${u} ${i}${r.minimum.toString()}`;
                  }
                  case 'invalid_format': {
                    if ('starts_with' === r.format) return `המחרוזת חייבת להתחיל ב "${r.prefix}"`;
                    if ('ends_with' === r.format) return `המחרוזת חייבת להסתיים ב "${r.suffix}"`;
                    if ('includes' === r.format) return `המחרוזת חייבת לכלול "${r.includes}"`;
                    if ('regex' === r.format) return `המחרוזת חייבת להתאים לתבנית ${r.pattern}`;
                    let t = u[r.format],
                      n = t?.label ?? r.format,
                      i = t?.gender ?? 'm';
                    return `${n} לא ${'f' === i ? 'תקינה' : 'תקין'}`;
                  }
                  case 'not_multiple_of':
                    return `מספר לא תקין: חייב להיות מכפלה של ${r.divisor}`;
                  case 'unrecognized_keys':
                    return `מפתח${r.keys.length > 1 ? 'ות' : ''} לא מזוה${r.keys.length > 1 ? 'ים' : 'ה'}: ${ek(r.keys, ', ')}`;
                  case 'invalid_key':
                    return 'שדה לא תקין באובייקט';
                  case 'invalid_union':
                  default:
                    return 'קלט לא תקין';
                  case 'invalid_element': {
                    let t = a(r.origin ?? 'array');
                    return `ערך לא תקין ב${t}`;
                  }
                }
              }),
          };
        },
        'hi',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'अक्षर', verb: 'रखने के लिए' },
                file: { unit: 'बाइट्स', verb: 'रखने के लिए' },
                array: { unit: 'तत्व', verb: 'रखने के लिए' },
                set: { unit: 'तत्व', verb: 'रखने के लिए' },
                map: { unit: 'प्रविष्टियाँ', verb: 'रखने के लिए' },
              }),
              (r = {
                regex: 'इनपुट',
                email: 'ईमेल पता',
                url: 'URL',
                emoji: 'इमोजी',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO तिथि और समय',
                date: 'ISO तिथि',
                time: 'ISO समय',
                duration: 'ISO अवधि',
                ipv4: 'IPv4 पता',
                ipv6: 'IPv6 पता',
                mac: 'MAC पता',
                cidrv4: 'IPv4 श्रेणी',
                cidrv6: 'IPv6 श्रेणी',
                base64: 'Base64-एन्कोडेड स्ट्रिंग',
                base64url: 'Base64URL-एन्कोडेड स्ट्रिंग',
                json_string: 'JSON स्ट्रिंग',
                e164: 'E.164 संख्या',
                credit_card: 'क्रेडिट कार्ड संख्या',
                currency_code: 'मुद्रा कोड',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'इनपुट',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    return `अमान्य इनपुट: अपेक्षित ${t}, प्राप्त ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `अमान्य इनपुट: अपेक्षित ${e7(i.values[0])}`;
                    return `अमान्य विकल्प: अपेक्षित मानों में से एक ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `बहुत बड़ा: अपेक्षित था कि ${i.origin ?? 'मान'} में ${r}${i.maximum} ${n.unit} हों`;
                    return `बहुत बड़ा: अपेक्षित था कि ${i.origin ?? 'मान'} ${r}${i.maximum} हो`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) return `बहुत छोटा: अपेक्षित था कि ${i.origin} में ${r}${i.minimum} ${n.unit} हों`;
                    return `बहुत छोटा: अपेक्षित था कि ${i.origin} ${r}${i.minimum} हो`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `अमान्य स्ट्रिंग: "${i.prefix}" से शुरू होना चाहिए`;
                    if ('ends_with' === i.format)
                      return `अमान्य स्ट्रिंग: "${i.suffix}" पर समाप्त होना चाहिए`;
                    if ('includes' === i.format)
                      return `अमान्य स्ट्रिंग: इसमें "${i.includes}" शामिल होना चाहिए`;
                    if ('regex' === i.format) return `अमान्य स्ट्रिंग: पैटर्न ${i.pattern} से मेल खाना चाहिए`;
                    return `अमान्य ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `अमान्य संख्या: यह ${i.divisor} का गुणज होना चाहिए`;
                  case 'unrecognized_keys':
                    return `अपरिचित कुंजी${i.keys.length > 1 ? 'याँ' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `अमान्य कुंजी: ${i.origin} में`;
                  case 'invalid_union':
                    if (i.options && Array.isArray(i.options) && i.options.length > 0) {
                      let t = i.options.map((t) => `'${t}'`).join(' | ');
                      return `अमान्य डिस्क्रिमिनेटर मान: अपेक्षित ${t}`;
                    }
                    return 'अमान्य इनपुट';
                  case 'invalid_element':
                    return `अमान्य मान: ${i.origin} में`;
                  default:
                    return 'अमान्य इनपुट';
                }
              }),
          };
        },
        'hr',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'znakova', verb: 'imati' },
                file: { unit: 'bajtova', verb: 'imati' },
                array: { unit: 'stavki', verb: 'imati' },
                set: { unit: 'stavki', verb: 'imati' },
              }),
              (r = {
                regex: 'unos',
                email: 'email adresa',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO datum i vrijeme',
                date: 'ISO datum',
                time: 'ISO vrijeme',
                duration: 'ISO trajanje',
                ipv4: 'IPv4 adresa',
                ipv6: 'IPv6 adresa',
                mac: 'MAC adresa',
                cidrv4: 'IPv4 raspon',
                cidrv6: 'IPv6 raspon',
                base64: 'base64 kodirani tekst',
                base64url: 'base64url kodirani tekst',
                json_string: 'JSON tekst',
                e164: 'E.164 broj',
                credit_card: 'broj kreditne kartice',
                currency_code: 'kod valute',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'unos',
              }),
              (n = {
                nan: 'NaN',
                string: 'tekst',
                number: 'broj',
                boolean: 'boolean',
                array: 'niz',
                object: 'objekt',
                set: 'skup',
                file: 'datoteka',
                date: 'datum',
                bigint: 'bigint',
                symbol: 'simbol',
                undefined: 'undefined',
                null: 'null',
                function: 'funkcija',
                map: 'mapa',
              }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Neispravan unos: očekuje se instanceof ${i.expected}, a primljeno je ${a}`;
                    return `Neispravan unos: očekuje se ${t}, a primljeno je ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Neispravna vrijednost: očekivano ${e7(i.values[0])}`;
                    return `Neispravna opcija: očekivano jedno od ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      a = t[i.origin] ?? null,
                      o = n[i.origin] ?? i.origin;
                    if (a)
                      return `Preveliko: očekivano da ${o ?? 'vrijednost'} ima ${r}${i.maximum.toString()} ${a.unit ?? 'elemenata'}`;
                    return `Preveliko: očekivano da ${o ?? 'vrijednost'} bude ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      a = t[i.origin] ?? null,
                      o = n[i.origin] ?? i.origin;
                    if (a) return `Premalo: očekivano da ${o} ima ${r}${i.minimum.toString()} ${a.unit}`;
                    return `Premalo: očekivano da ${o} bude ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Neispravan tekst: mora započinjati s "${i.prefix}"`;
                    if ('ends_with' === i.format) return `Neispravan tekst: mora završavati s "${i.suffix}"`;
                    if ('includes' === i.format) return `Neispravan tekst: mora sadržavati "${i.includes}"`;
                    if ('regex' === i.format) return `Neispravan tekst: mora odgovarati uzorku ${i.pattern}`;
                    return `Neispravna ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Neispravan broj: mora biti višekratnik od ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Neprepoznat${i.keys.length > 1 ? 'i ključevi' : ' ključ'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Neispravan ključ u ${n[i.origin] ?? i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Neispravan unos';
                  case 'invalid_element':
                    return `Neispravna vrijednost u ${n[i.origin] ?? i.origin}`;
                }
              }),
          };
        },
        'hu',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'karakter', verb: 'legyen' },
                file: { unit: 'byte', verb: 'legyen' },
                array: { unit: 'elem', verb: 'legyen' },
                set: { unit: 'elem', verb: 'legyen' },
                map: { unit: 'elem', verb: 'legyen' },
              }),
              (r = {
                regex: 'bemenet',
                email: 'email cím',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO időbélyeg',
                date: 'ISO dátum',
                time: 'ISO idő',
                duration: 'ISO időintervallum',
                ipv4: 'IPv4 cím',
                ipv6: 'IPv6 cím',
                mac: 'MAC cím',
                cidrv4: 'IPv4 tartomány',
                cidrv6: 'IPv6 tartomány',
                base64: 'base64-kódolt string',
                base64url: 'base64url-kódolt string',
                json_string: 'JSON string',
                e164: 'E.164 szám',
                credit_card: 'hitelkártyaszám',
                currency_code: 'pénznemkód',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'bemenet',
              }),
              (n = { nan: 'NaN', number: 'szám', array: 'tömb' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `\xc9rv\xe9nytelen bemenet: a v\xe1rt \xe9rt\xe9k instanceof ${i.expected}, a kapott \xe9rt\xe9k ${a}`;
                    return `\xc9rv\xe9nytelen bemenet: a v\xe1rt \xe9rt\xe9k ${t}, a kapott \xe9rt\xe9k ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `\xc9rv\xe9nytelen bemenet: a v\xe1rt \xe9rt\xe9k ${e7(i.values[0])}`;
                    return `\xc9rv\xe9nytelen opci\xf3: valamelyik \xe9rt\xe9k v\xe1rt ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `T\xfal nagy: ${i.origin ?? 'érték'} m\xe9rete t\xfal nagy ${r}${i.maximum.toString()} ${n.unit ?? 'elem'}`;
                    return `T\xfal nagy: a bemeneti \xe9rt\xe9k ${i.origin ?? 'érték'} t\xfal nagy: ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `T\xfal kicsi: a bemeneti \xe9rt\xe9k ${i.origin} m\xe9rete t\xfal kicsi ${r}${i.minimum.toString()} ${n.unit}`;
                    return `T\xfal kicsi: a bemeneti \xe9rt\xe9k ${i.origin} t\xfal kicsi ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `\xc9rv\xe9nytelen string: "${i.prefix}" \xe9rt\xe9kkel kell kezdődnie`;
                    if ('ends_with' === i.format)
                      return `\xc9rv\xe9nytelen string: "${i.suffix}" \xe9rt\xe9kkel kell v\xe9gződnie`;
                    if ('includes' === i.format)
                      return `\xc9rv\xe9nytelen string: "${i.includes}" \xe9rt\xe9ket kell tartalmaznia`;
                    if ('regex' === i.format)
                      return `\xc9rv\xe9nytelen string: ${i.pattern} mint\xe1nak kell megfelelnie`;
                    return `\xc9rv\xe9nytelen ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `\xc9rv\xe9nytelen sz\xe1m: ${i.divisor} t\xf6bbsz\xf6r\xf6s\xe9nek kell lennie`;
                  case 'unrecognized_keys':
                    return `Ismeretlen kulcs${i.keys.length > 1 ? 's' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `\xc9rv\xe9nytelen kulcs ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Érvénytelen bemenet';
                  case 'invalid_element':
                    return `\xc9rv\xe9nytelen \xe9rt\xe9k: ${i.origin}`;
                }
              }),
          };
        },
        'hy',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: { one: 'նշան', many: 'նշաններ' }, verb: 'ունենալ' },
                file: { unit: { one: 'բայթ', many: 'բայթեր' }, verb: 'ունենալ' },
                array: { unit: { one: 'տարր', many: 'տարրեր' }, verb: 'ունենալ' },
                set: { unit: { one: 'տարր', many: 'տարրեր' }, verb: 'ունենալ' },
                map: { unit: { one: 'տարր', many: 'տարրեր' }, verb: 'ունենալ' },
              }),
              (r = {
                regex: 'մուտք',
                email: 'էլ. հասցե',
                url: 'URL',
                emoji: 'էմոջի',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO ամսաթիվ և ժամ',
                date: 'ISO ամսաթիվ',
                time: 'ISO ժամ',
                duration: 'ISO տևողություն',
                ipv4: 'IPv4 հասցե',
                ipv6: 'IPv6 հասցե',
                mac: 'MAC հասցե',
                cidrv4: 'IPv4 միջակայք',
                cidrv6: 'IPv6 միջակայք',
                base64: 'base64 ձևաչափով տող',
                base64url: 'base64url ձևաչափով տող',
                json_string: 'JSON տող',
                e164: 'E.164 համար',
                credit_card: 'կրեդիտ քարտի համար',
                currency_code: 'արժույթի կոդ',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'մուտք',
              }),
              (n = { nan: 'NaN', number: 'թիվ', array: 'զանգված' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Սխալ մուտքագրում․ սպասվում էր instanceof ${i.expected}, ստացվել է ${a}`;
                    return `Սխալ մուտքագրում․ սպասվում էր ${t}, ստացվել է ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Սխալ մուտքագրում․ սպասվում էր ${e7(i.values[1])}`;
                    return `Սխալ տարբերակ․ սպասվում էր հետևյալներից մեկը՝ ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = a7(Number(i.maximum), n.unit.one, n.unit.many);
                      return `Չափազանց մեծ արժեք․ սպասվում է, որ ${a5(i.origin ?? 'արժեք')} կունենա ${r}${i.maximum.toString()} ${t}`;
                    }
                    return `Չափազանց մեծ արժեք․ սպասվում է, որ ${a5(i.origin ?? 'արժեք')} լինի ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = a7(Number(i.minimum), n.unit.one, n.unit.many);
                      return `Չափազանց փոքր արժեք․ սպասվում է, որ ${a5(i.origin)} կունենա ${r}${i.minimum.toString()} ${t}`;
                    }
                    return `Չափազանց փոքր արժեք․ սպասվում է, որ ${a5(i.origin)} լինի ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `Սխալ տող․ պետք է սկսվի "${i.prefix}"-ով`;
                    if ('ends_with' === i.format) return `Սխալ տող․ պետք է ավարտվի "${i.suffix}"-ով`;
                    if ('includes' === i.format) return `Սխալ տող․ պետք է պարունակի "${i.includes}"`;
                    if ('regex' === i.format) return `Սխալ տող․ պետք է համապատասխանի ${i.pattern} ձևաչափին`;
                    return `Սխալ ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Սխալ թիվ․ պետք է բազմապատիկ լինի ${i.divisor}-ի`;
                  case 'unrecognized_keys':
                    return `Չճանաչված բանալի${i.keys.length > 1 ? 'ներ' : ''}. ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Սխալ բանալի ${a5(i.origin)}-ում`;
                  case 'invalid_union':
                  default:
                    return 'Սխալ մուտքագրում';
                  case 'invalid_element':
                    return `Սխալ արժեք ${a5(i.origin)}-ում`;
                }
              }),
          };
        },
        'id',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'karakter', verb: 'memiliki' },
                file: { unit: 'byte', verb: 'memiliki' },
                array: { unit: 'item', verb: 'memiliki' },
                set: { unit: 'item', verb: 'memiliki' },
                map: { unit: 'item', verb: 'memiliki' },
              }),
              (r = {
                regex: 'input',
                email: 'alamat email',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'tanggal dan waktu format ISO',
                date: 'tanggal format ISO',
                time: 'jam format ISO',
                duration: 'durasi format ISO',
                ipv4: 'alamat IPv4',
                ipv6: 'alamat IPv6',
                mac: 'alamat MAC',
                cidrv4: 'rentang alamat IPv4',
                cidrv6: 'rentang alamat IPv6',
                base64: 'string dengan enkode base64',
                base64url: 'string dengan enkode base64url',
                json_string: 'string JSON',
                e164: 'angka E.164',
                credit_card: 'nomor kartu kredit',
                currency_code: 'kode mata uang',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'input',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Input tidak valid: diharapkan instanceof ${i.expected}, diterima ${a}`;
                    return `Input tidak valid: diharapkan ${t}, diterima ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Input tidak valid: diharapkan ${e7(i.values[0])}`;
                    return `Pilihan tidak valid: diharapkan salah satu dari ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Terlalu besar: diharapkan ${i.origin ?? 'value'} memiliki ${r}${i.maximum.toString()} ${n.unit ?? 'elemen'}`;
                    return `Terlalu besar: diharapkan ${i.origin ?? 'value'} menjadi ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Terlalu kecil: diharapkan ${i.origin} memiliki ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Terlalu kecil: diharapkan ${i.origin} menjadi ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `String tidak valid: harus dimulai dengan "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `String tidak valid: harus berakhir dengan "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `String tidak valid: harus menyertakan "${i.includes}"`;
                    if ('regex' === i.format) return `String tidak valid: harus sesuai pola ${i.pattern}`;
                    return `${r[i.format] ?? i.format} tidak valid`;
                  case 'not_multiple_of':
                    return `Angka tidak valid: harus kelipatan dari ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Kunci tidak dikenali ${i.keys.length > 1 ? 's' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Kunci tidak valid di ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Input tidak valid';
                  case 'invalid_element':
                    return `Nilai tidak valid di ${i.origin}`;
                }
              }),
          };
        },
        'is',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'stafi', verb: 'að hafa' },
                file: { unit: 'bæti', verb: 'að hafa' },
                array: { unit: 'hluti', verb: 'að hafa' },
                set: { unit: 'hluti', verb: 'að hafa' },
                map: { unit: 'hluti', verb: 'að hafa' },
              }),
              (r = {
                regex: 'gildi',
                email: 'netfang',
                url: 'vefslóð',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO dagsetning og tími',
                date: 'ISO dagsetning',
                time: 'ISO tími',
                duration: 'ISO tímalengd',
                ipv4: 'IPv4 address',
                ipv6: 'IPv6 address',
                mac: 'MAC address',
                cidrv4: 'IPv4 range',
                cidrv6: 'IPv6 range',
                base64: 'base64-encoded strengur',
                base64url: 'base64url-encoded strengur',
                json_string: 'JSON strengur',
                e164: 'E.164 tölugildi',
                credit_card: 'kreditkortanúmer',
                currency_code: 'gjaldmiðilskóði',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'gildi',
              }),
              (n = { nan: 'NaN', number: 'númer', array: 'fylki' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Rangt gildi: \xde\xfa sl\xf3st inn ${a} \xfear sem \xe1 a\xf0 vera instanceof ${i.expected}`;
                    return `Rangt gildi: \xde\xfa sl\xf3st inn ${a} \xfear sem \xe1 a\xf0 vera ${t}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Rangt gildi: gert r\xe1\xf0 fyrir ${e7(i.values[0])}`;
                    return `\xd3gilt val: m\xe1 vera eitt af eftirfarandi ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Of st\xf3rt: gert er r\xe1\xf0 fyrir a\xf0 ${i.origin ?? 'gildi'} hafi ${r}${i.maximum.toString()} ${n.unit ?? 'hluti'}`;
                    return `Of st\xf3rt: gert er r\xe1\xf0 fyrir a\xf0 ${i.origin ?? 'gildi'} s\xe9 ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Of l\xedti\xf0: gert er r\xe1\xf0 fyrir a\xf0 ${i.origin} hafi ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Of l\xedti\xf0: gert er r\xe1\xf0 fyrir a\xf0 ${i.origin} s\xe9 ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `\xd3gildur strengur: ver\xf0ur a\xf0 byrja \xe1 "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `\xd3gildur strengur: ver\xf0ur a\xf0 enda \xe1 "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `\xd3gildur strengur: ver\xf0ur a\xf0 innihalda "${i.includes}"`;
                    if ('regex' === i.format)
                      return `\xd3gildur strengur: ver\xf0ur a\xf0 fylgja mynstri ${i.pattern}`;
                    return `Rangt ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `R\xf6ng tala: ver\xf0ur a\xf0 vera margfeldi af ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `\xd3\xfeekkt ${i.keys.length > 1 ? 'ir lyklar' : 'ur lykill'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Rangur lykill \xed ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Rangt gildi';
                  case 'invalid_element':
                    return `Rangt gildi \xed ${i.origin}`;
                }
              }),
          };
        },
        'it',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'caratteri', verb: 'avere' },
                file: { unit: 'byte', verb: 'avere' },
                array: { unit: 'elementi', verb: 'avere' },
                set: { unit: 'elementi', verb: 'avere' },
                map: { unit: 'elementi', verb: 'avere' },
              }),
              (r = {
                regex: 'input',
                email: 'indirizzo email',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'data e ora ISO',
                date: 'data ISO',
                time: 'ora ISO',
                duration: 'durata ISO',
                ipv4: 'indirizzo IPv4',
                ipv6: 'indirizzo IPv6',
                mac: 'indirizzo MAC',
                cidrv4: 'intervallo IPv4',
                cidrv6: 'intervallo IPv6',
                base64: 'stringa codificata in base64',
                base64url: 'URL codificata in base64',
                json_string: 'stringa JSON',
                e164: 'numero E.164',
                credit_card: 'numero di carta di credito',
                currency_code: 'codice valuta',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'input',
              }),
              (n = { nan: 'NaN', number: 'numero', array: 'vettore' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Input non valido: atteso instanceof ${i.expected}, ricevuto ${a}`;
                    return `Input non valido: atteso ${t}, ricevuto ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Input non valido: atteso ${e7(i.values[0])}`;
                    return `Opzione non valida: atteso uno tra ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Troppo grande: ${i.origin ?? 'valore'} deve avere ${r}${i.maximum.toString()} ${n.unit ?? 'elementi'}`;
                    return `Troppo grande: ${i.origin ?? 'valore'} deve essere ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Troppo piccolo: ${i.origin} deve avere ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Troppo piccolo: ${i.origin} deve essere ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Stringa non valida: deve iniziare con "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Stringa non valida: deve terminare con "${i.suffix}"`;
                    if ('includes' === i.format) return `Stringa non valida: deve includere "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Stringa non valida: deve corrispondere al pattern ${i.pattern}`;
                    return `Input non valido: ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Numero non valido: deve essere un multiplo di ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Chiav${i.keys.length > 1 ? 'i' : 'e'} non riconosciut${i.keys.length > 1 ? 'e' : 'a'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Chiave non valida in ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Input non valido';
                  case 'invalid_element':
                    return `Valore non valido in ${i.origin}`;
                }
              }),
          };
        },
        'ja',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: '文字', verb: 'である' },
                file: { unit: 'バイト', verb: 'である' },
                array: { unit: '要素', verb: 'である' },
                set: { unit: '要素', verb: 'である' },
                map: { unit: '要素', verb: 'である' },
              }),
              (r = {
                regex: '入力値',
                email: 'メールアドレス',
                url: 'URL',
                emoji: '絵文字',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO日時',
                date: 'ISO日付',
                time: 'ISO時刻',
                duration: 'ISO期間',
                ipv4: 'IPv4アドレス',
                ipv6: 'IPv6アドレス',
                mac: 'MACアドレス',
                cidrv4: 'IPv4範囲',
                cidrv6: 'IPv6範囲',
                base64: 'base64エンコード文字列',
                base64url: 'base64urlエンコード文字列',
                json_string: 'JSON文字列',
                e164: 'E.164番号',
                credit_card: 'クレジットカード番号',
                currency_code: '通貨コード',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: '入力値',
              }),
              (n = { nan: 'NaN', number: '数値', array: '配列' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `無効な入力: instanceof ${i.expected}が期待されましたが、${a}が入力されました`;
                    return `無効な入力: ${t}が期待されましたが、${a}が入力されました`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `無効な入力: ${e7(i.values[0])}が期待されました`;
                    return `無効な選択: ${ek(i.values, '、')}のいずれかである必要があります`;
                  case 'too_big': {
                    let r = i.inclusive ? '以下である' : 'より小さい',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `大きすぎる値: ${i.origin ?? '値'}は${i.maximum.toString()}${n.unit ?? '要素'}${r}必要があります`;
                    return `大きすぎる値: ${i.origin ?? '値'}は${i.maximum.toString()}${r}必要があります`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '以上である' : 'より大きい',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `小さすぎる値: ${i.origin}は${i.minimum.toString()}${n.unit}${r}必要があります`;
                    return `小さすぎる値: ${i.origin}は${i.minimum.toString()}${r}必要があります`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `無効な文字列: "${i.prefix}"で始まる必要があります`;
                    if ('ends_with' === i.format) return `無効な文字列: "${i.suffix}"で終わる必要があります`;
                    if ('includes' === i.format) return `無効な文字列: "${i.includes}"を含む必要があります`;
                    if ('regex' === i.format)
                      return `無効な文字列: パターン${i.pattern}に一致する必要があります`;
                    return `無効な${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `無効な数値: ${i.divisor}の倍数である必要があります`;
                  case 'unrecognized_keys':
                    return `認識されていないキー${i.keys.length > 1 ? '群' : ''}: ${ek(i.keys, '、')}`;
                  case 'invalid_key':
                    return `${i.origin}内の無効なキー`;
                  case 'invalid_union':
                  default:
                    return '無効な入力';
                  case 'invalid_element':
                    return `${i.origin}内の無効な値`;
                }
              }),
          };
        },
        'ka',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'სიმბოლო', verb: 'უნდა შეიცავდეს' },
                file: { unit: 'ბაიტი', verb: 'უნდა შეიცავდეს' },
                array: { unit: 'ელემენტი', verb: 'უნდა შეიცავდეს' },
                set: { unit: 'ელემენტი', verb: 'უნდა შეიცავდეს' },
                map: { unit: 'ელემენტი', verb: 'უნდა შეიცავდეს' },
              }),
              (r = {
                regex: 'შეყვანა',
                email: 'ელ-ფოსტის მისამართი',
                url: 'URL',
                emoji: 'ემოჯი',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'თარიღი-დრო',
                date: 'თარიღი',
                time: 'დრო',
                duration: 'ხანგრძლივობა',
                ipv4: 'IPv4 მისამართი',
                ipv6: 'IPv6 მისამართი',
                mac: 'MAC მისამართი',
                cidrv4: 'IPv4 დიაპაზონი',
                cidrv6: 'IPv6 დიაპაზონი',
                base64: 'base64-კოდირებული ველი',
                base64url: 'base64url-კოდირებული ველი',
                json_string: 'JSON ველი',
                e164: 'E.164 ნომერი',
                credit_card: 'საკრედიტო ბარათის ნომერი',
                currency_code: 'ვალუტის კოდი',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'შეყვანა',
              }),
              (n = {
                nan: 'NaN',
                number: 'რიცხვი',
                string: 'ველი',
                boolean: 'ბულეანი',
                function: 'ფუნქცია',
                array: 'მასივი',
              }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `არასწორი შეყვანა: მოსალოდნელი instanceof ${i.expected}, მიღებული ${a}`;
                    return `არასწორი შეყვანა: მოსალოდნელი ${t}, მიღებული ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `არასწორი შეყვანა: მოსალოდნელი ${e7(i.values[0])}`;
                    return `არასწორი ვარიანტი: მოსალოდნელია ერთ-ერთი ${ek(i.values, '|')}-დან`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `ზედმეტად დიდი: მოსალოდნელი ${i.origin ?? 'მნიშვნელობა'} ${n.verb} ${r}${i.maximum.toString()} ${n.unit}`;
                    return `ზედმეტად დიდი: მოსალოდნელი ${i.origin ?? 'მნიშვნელობა'} იყოს ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `ზედმეტად პატარა: მოსალოდნელი ${i.origin} ${n.verb} ${r}${i.minimum.toString()} ${n.unit}`;
                    return `ზედმეტად პატარა: მოსალოდნელი ${i.origin} იყოს ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `არასწორი ველი: უნდა იწყებოდეს "${i.prefix}"-ით`;
                    if ('ends_with' === i.format) return `არასწორი ველი: უნდა მთავრდებოდეს "${i.suffix}"-ით`;
                    if ('includes' === i.format) return `არასწორი ველი: უნდა შეიცავდეს "${i.includes}"-ს`;
                    if ('regex' === i.format)
                      return `არასწორი ველი: უნდა შეესაბამებოდეს შაბლონს ${i.pattern}`;
                    return `არასწორი ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `არასწორი რიცხვი: უნდა იყოს ${i.divisor}-ის ჯერადი`;
                  case 'unrecognized_keys':
                    return `უცნობი გასაღებ${i.keys.length > 1 ? 'ები' : 'ი'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `არასწორი გასაღები ${i.origin}-ში`;
                  case 'invalid_union':
                  default:
                    return 'არასწორი შეყვანა';
                  case 'invalid_element':
                    return `არასწორი მნიშვნელობა ${i.origin}-ში`;
                }
              }),
          };
        },
        'kh',
        0,
        function () {
          return a8();
        },
        'km',
        0,
        a8,
        'kn',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'ಅಕ್ಷರಗಳು', verb: 'ಹೊಂದಲು' },
                file: { unit: 'ಬೈಟ್‌ಗಳು', verb: 'ಹೊಂದಲು' },
                array: { unit: 'ವಸ್ತುಗಳು', verb: 'ಹೊಂದಲು' },
                set: { unit: 'ವಸ್ತುಗಳು', verb: 'ಹೊಂದಲು' },
                map: { unit: 'entries', verb: 'ಹೊಂದಲು' },
              }),
              (r = {
                regex: 'ಇನ್ಪುಟ್',
                email: 'email ವಿಳಾಸ',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO ದಿನಾಂಕದ ಸಮಯ',
                date: 'ISO ದಿನಾಂಕ',
                time: 'ISO ಸಮಯ',
                duration: 'ISO ಅವಧಿ',
                ipv4: 'IPv4 ವಿಳಾಸ',
                ipv6: 'IPv6 ವಿಳಾಸ',
                mac: 'MAC ವಿಳಾಸ',
                cidrv4: 'IPv4 ವ್ಯಾಪ್ತಿಯ',
                cidrv6: 'IPv6 ವ್ಯಾಪ್ತಿಯ',
                base64: 'base64-encodedಸ್ಟ್ರಿಂಗ್',
                base64url: 'base64url-encodedಸ್ಟ್ರಿಂಗ್',
                json_string: 'JSONಸ್ಟ್ರಿಂಗ್',
                e164: 'E.164 ಸಂಖ್ಯೆ',
                credit_card: 'ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ಸಂಖ್ಯೆ',
                currency_code: 'ಕರೆನ್ಸಿ ಕೋಡ್',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'ಇನ್ಪುಟ್',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    return `ಅಮಾನ್ಯ ಇನ್‌ಪುಟ್: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${t}, ಸ್ವೀಕರಿಸಿದನು ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `ಅಮಾನ್ಯ ಇನ್‌ಪುಟ್: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${e7(i.values[0])}`;
                    return `ಅಮಾನ್ಯ ಆಯ್ಕೆ: ಇವುಗಳಲ್ಲಿ ಒಂದನ್ನು ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `ತುಂಬಾ ದೊಡ್ಡದು: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${i.origin ?? 'value'} ಹೊಂದಲು ${r}${i.maximum.toString()} ${n.unit ?? 'ಅಂಶಗಳು'}`;
                    return `ತುಂಬಾ ದೊಡ್ಡದು: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${i.origin ?? 'value'} ಎಂದು ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `ತುಂಬಾ ಚಿಕ್ಕದು: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${i.origin} ಹೊಂದಲು ${r}${i.minimum.toString()} ${n.unit}`;
                    return `ತುಂಬಾ ಚಿಕ್ಕದು: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${i.origin} ಎಂದು ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `ಅಮಾನ್ಯವಾದ ಸ್ಟ್ರಿಂಗ್: ಇದರೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಬೇಕು "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `ಅಮಾನ್ಯವಾದ ಸ್ಟ್ರಿಂಗ್: ಇದರೊಂದಿಗೆ ಕೊನೆಗೊಳ್ಳಬೇಕು "${i.suffix}"`;
                    if ('includes' === i.format) return `ಅಮಾನ್ಯ ಸ್ಟ್ರಿಂಗ್: ಒಳಗೊಂಡಿರಬೇಕು "${i.includes}"`;
                    if ('regex' === i.format)
                      return `ಅಮಾನ್ಯವಾದ ಸ್ಟ್ರಿಂಗ್: ಮಾದರಿಗೆ ಹೊಂದಿಕೆಯಾಗಬೇಕು ${i.pattern}`;
                    return `ಅಮಾನ್ಯ ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `ಅಮಾನ್ಯ ಸಂಖ್ಯೆ: ಬಹುಸಂಖ್ಯೆಯಾಗಿರಬೇಕು ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `ಗುರುತಿಸಲಾಗದ ಕೀ ${i.keys.length > 1 ? 's' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `ಅಮಾನ್ಯವಾದ ಕೀ ಇನ್ ${i.origin}`;
                  case 'invalid_union':
                    if (i.options && Array.isArray(i.options) && i.options.length > 0) {
                      let t = i.options.map((t) => `'${t}'`).join(' | ');
                      return `ಅಮಾನ್ಯ ತಾರತಮ್ಯ ಮೌಲ್ಯ. ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${t}`;
                    }
                    return 'ಅಮಾನ್ಯ ಇನ್‌ಪುಟ್';
                  case 'invalid_element':
                    return `ರಲ್ಲಿ ಅಮಾನ್ಯ ಮೌಲ್ಯ ${i.origin}`;
                  default:
                    return 'ಅಮಾನ್ಯ ಇನ್‌ಪುಟ್';
                }
              }),
          };
        },
        'ko',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: '문자', verb: 'to have' },
                file: { unit: '바이트', verb: 'to have' },
                array: { unit: '개', verb: 'to have' },
                set: { unit: '개', verb: 'to have' },
                map: { unit: '개', verb: 'to have' },
              }),
              (r = {
                regex: '입력',
                email: '이메일 주소',
                url: 'URL',
                emoji: '이모지',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO 날짜시간',
                date: 'ISO 날짜',
                time: 'ISO 시간',
                duration: 'ISO 기간',
                ipv4: 'IPv4 주소',
                ipv6: 'IPv6 주소',
                mac: 'MAC 주소',
                cidrv4: 'IPv4 범위',
                cidrv6: 'IPv6 범위',
                base64: 'base64 인코딩 문자열',
                base64url: 'base64url 인코딩 문자열',
                json_string: 'JSON 문자열',
                e164: 'E.164 번호',
                credit_card: '신용카드 번호',
                currency_code: '통화 코드',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: '입력',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `잘못된 입력: 예상 타입은 instanceof ${i.expected}, 받은 타입은 ${a}입니다`;
                    return `잘못된 입력: 예상 타입은 ${t}, 받은 타입은 ${a}입니다`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `잘못된 입력: 값은 ${e7(i.values[0])} 이어야 합니다`;
                    return `잘못된 옵션: ${ek(i.values, '또는 ')} 중 하나여야 합니다`;
                  case 'too_big': {
                    let r = i.inclusive ? '이하' : '미만',
                      n = '미만' === r ? '이어야 합니다' : '여야 합니다',
                      a = t[i.origin] ?? null,
                      o = a?.unit ?? '요소';
                    if (a) return `${i.origin ?? '값'}이 너무 큽니다: ${i.maximum.toString()}${o} ${r}${n}`;
                    return `${i.origin ?? '값'}이 너무 큽니다: ${i.maximum.toString()} ${r}${n}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '이상' : '초과',
                      n = '이상' === r ? '이어야 합니다' : '여야 합니다',
                      a = t[i.origin] ?? null,
                      o = a?.unit ?? '요소';
                    if (a) return `${i.origin ?? '값'}이 너무 작습니다: ${i.minimum.toString()}${o} ${r}${n}`;
                    return `${i.origin ?? '값'}이 너무 작습니다: ${i.minimum.toString()} ${r}${n}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `잘못된 문자열: "${i.prefix}"(으)로 시작해야 합니다`;
                    if ('ends_with' === i.format) return `잘못된 문자열: "${i.suffix}"(으)로 끝나야 합니다`;
                    if ('includes' === i.format)
                      return `잘못된 문자열: "${i.includes}"을(를) 포함해야 합니다`;
                    if ('regex' === i.format)
                      return `잘못된 문자열: 정규식 ${i.pattern} 패턴과 일치해야 합니다`;
                    return `잘못된 ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `잘못된 숫자: ${i.divisor}의 배수여야 합니다`;
                  case 'unrecognized_keys':
                    return `인식할 수 없는 키: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `잘못된 키: ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return '잘못된 입력';
                  case 'invalid_element':
                    return `잘못된 값: ${i.origin}`;
                }
              }),
          };
        },
        'lt',
        0,
        function () {
          return {
            localeError: (() => {
              let t = {
                string: {
                  unit: { one: 'simbolis', few: 'simboliai', many: 'simbolių' },
                  verb: {
                    smaller: {
                      inclusive: 'turi būti ne ilgesnė kaip',
                      notInclusive: 'turi būti trumpesnė kaip',
                    },
                    bigger: {
                      inclusive: 'turi būti ne trumpesnė kaip',
                      notInclusive: 'turi būti ilgesnė kaip',
                    },
                  },
                },
                file: {
                  unit: { one: 'baitas', few: 'baitai', many: 'baitų' },
                  verb: {
                    smaller: {
                      inclusive: 'turi būti ne didesnis kaip',
                      notInclusive: 'turi būti mažesnis kaip',
                    },
                    bigger: {
                      inclusive: 'turi būti ne mažesnis kaip',
                      notInclusive: 'turi būti didesnis kaip',
                    },
                  },
                },
                array: {
                  unit: { one: 'elementą', few: 'elementus', many: 'elementų' },
                  verb: {
                    smaller: {
                      inclusive: 'turi turėti ne daugiau kaip',
                      notInclusive: 'turi turėti mažiau kaip',
                    },
                    bigger: {
                      inclusive: 'turi turėti ne mažiau kaip',
                      notInclusive: 'turi turėti daugiau kaip',
                    },
                  },
                },
                set: {
                  unit: { one: 'elementą', few: 'elementus', many: 'elementų' },
                  verb: {
                    smaller: {
                      inclusive: 'turi turėti ne daugiau kaip',
                      notInclusive: 'turi turėti mažiau kaip',
                    },
                    bigger: {
                      inclusive: 'turi turėti ne mažiau kaip',
                      notInclusive: 'turi turėti daugiau kaip',
                    },
                  },
                },
              };
              function r(r, n, i, a) {
                let o = t[r] ?? null;
                return null === o
                  ? o
                  : { unit: o.unit[n], verb: o.verb[a][i ? 'inclusive' : 'notInclusive'] };
              }
              let n = {
                  regex: 'įvestis',
                  email: 'el. pašto adresas',
                  url: 'URL',
                  emoji: 'jaustukas',
                  uuid: 'UUID',
                  uuidv4: 'UUIDv4',
                  uuidv6: 'UUIDv6',
                  nanoid: 'nanoid',
                  guid: 'GUID',
                  cuid: 'cuid',
                  cuid2: 'cuid2',
                  ulid: 'ULID',
                  xid: 'XID',
                  ksuid: 'KSUID',
                  datetime: 'ISO data ir laikas',
                  date: 'ISO data',
                  time: 'ISO laikas',
                  duration: 'ISO trukmė',
                  ipv4: 'IPv4 adresas',
                  ipv6: 'IPv6 adresas',
                  mac: 'MAC adresas',
                  cidrv4: 'IPv4 tinklo prefiksas (CIDR)',
                  cidrv6: 'IPv6 tinklo prefiksas (CIDR)',
                  base64: 'base64 užkoduota eilutė',
                  base64url: 'base64url užkoduota eilutė',
                  json_string: 'JSON eilutė',
                  e164: 'E.164 numeris',
                  credit_card: 'kredito kortelės numeris',
                  currency_code: 'valiutos kodas',
                  iban: 'IBAN',
                  jwt: 'JWT',
                  template_literal: 'įvestis',
                },
                i = {
                  nan: 'NaN',
                  number: 'skaičius',
                  bigint: 'sveikasis skaičius',
                  string: 'eilutė',
                  boolean: 'loginė reikšmė',
                  undefined: 'neapibrėžta reikšmė',
                  function: 'funkcija',
                  symbol: 'simbolis',
                  array: 'masyvas',
                  object: 'objektas',
                  null: 'nulinė reikšmė',
                };
              return (t) => {
                switch (t.code) {
                  case 'invalid_type': {
                    let r = i[t.expected] ?? t.expected,
                      n = t_(t.input),
                      a = i[n] ?? n;
                    if (/^[A-Z]/.test(t.expected))
                      return `Gautas tipas ${a}, o tikėtasi - instanceof ${t.expected}`;
                    return `Gautas tipas ${a}, o tikėtasi - ${r}`;
                  }
                  case 'invalid_value':
                    if (1 === t.values.length) return `Privalo būti ${e7(t.values[0])}`;
                    return `Privalo būti vienas iš ${ek(t.values, '|')} pasirinkimų`;
                  case 'too_big': {
                    let n = i[t.origin] ?? t.origin,
                      a = r(t.origin, ot(Number(t.maximum)), t.inclusive ?? !1, 'smaller');
                    if (a?.verb)
                      return `${oe(n ?? t.origin ?? 'reikšmė')} ${a.verb} ${t.maximum.toString()} ${a.unit ?? 'elementų'}`;
                    let o = t.inclusive ? 'ne didesnis kaip' : 'mažesnis kaip';
                    return `${oe(n ?? t.origin ?? 'reikšmė')} turi būti ${o} ${t.maximum.toString()} ${a?.unit}`;
                  }
                  case 'too_small': {
                    let n = i[t.origin] ?? t.origin,
                      a = r(t.origin, ot(Number(t.minimum)), t.inclusive ?? !1, 'bigger');
                    if (a?.verb)
                      return `${oe(n ?? t.origin ?? 'reikšmė')} ${a.verb} ${t.minimum.toString()} ${a.unit ?? 'elementų'}`;
                    let o = t.inclusive ? 'ne mažesnis kaip' : 'didesnis kaip';
                    return `${oe(n ?? t.origin ?? 'reikšmė')} turi būti ${o} ${t.minimum.toString()} ${a?.unit}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === t.format) return `Eilutė privalo prasidėti "${t.prefix}"`;
                    if ('ends_with' === t.format) return `Eilutė privalo pasibaigti "${t.suffix}"`;
                    if ('includes' === t.format) return `Eilutė privalo įtraukti "${t.includes}"`;
                    if ('regex' === t.format) return `Eilutė privalo atitikti ${t.pattern}`;
                    return `Neteisingas ${n[t.format] ?? t.format}`;
                  case 'not_multiple_of':
                    return `Skaičius privalo būti ${t.divisor} kartotinis.`;
                  case 'unrecognized_keys':
                    return `Neatpažint${t.keys.length > 1 ? 'i' : 'as'} rakt${t.keys.length > 1 ? 'ai' : 'as'}: ${ek(t.keys, ', ')}`;
                  case 'invalid_key':
                    return 'Rastas klaidingas raktas';
                  case 'invalid_union':
                  default:
                    return 'Klaidinga įvestis';
                  case 'invalid_element': {
                    let r = i[t.origin] ?? t.origin;
                    return `${oe(r ?? t.origin ?? 'reikšmė')} turi klaidingą įvestį`;
                  }
                }
              };
            })(),
          };
        },
        'mk',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'знаци', verb: 'да имаат' },
                file: { unit: 'бајти', verb: 'да имаат' },
                array: { unit: 'ставки', verb: 'да имаат' },
                set: { unit: 'ставки', verb: 'да имаат' },
                map: { unit: 'ставки', verb: 'да имаат' },
              }),
              (r = {
                regex: 'внес',
                email: 'адреса на е-пошта',
                url: 'URL',
                emoji: 'емоџи',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO датум и време',
                date: 'ISO датум',
                time: 'ISO време',
                duration: 'ISO времетраење',
                ipv4: 'IPv4 адреса',
                ipv6: 'IPv6 адреса',
                mac: 'MAC адреса',
                cidrv4: 'IPv4 опсег',
                cidrv6: 'IPv6 опсег',
                base64: 'base64-енкодирана низа',
                base64url: 'base64url-енкодирана низа',
                json_string: 'JSON низа',
                e164: 'E.164 број',
                credit_card: 'број на кредитна картичка',
                currency_code: 'код на валута',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'внес',
              }),
              (n = { nan: 'NaN', number: 'број', array: 'низа' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Грешен внес: се очекува instanceof ${i.expected}, примено ${a}`;
                    return `Грешен внес: се очекува ${t}, примено ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Invalid input: expected ${e7(i.values[0])}`;
                    return `Грешана опција: се очекува една ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Премногу голем: се очекува ${i.origin ?? 'вредноста'} да има ${r}${i.maximum.toString()} ${n.unit ?? 'елементи'}`;
                    return `Премногу голем: се очекува ${i.origin ?? 'вредноста'} да биде ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Премногу мал: се очекува ${i.origin} да има ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Премногу мал: се очекува ${i.origin} да биде ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Неважечка низа: мора да започнува со "${i.prefix}"`;
                    if ('ends_with' === i.format) return `Неважечка низа: мора да завршува со "${i.suffix}"`;
                    if ('includes' === i.format) return `Неважечка низа: мора да вклучува "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Неважечка низа: мора да одгоара на патернот ${i.pattern}`;
                    return `Invalid ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Грешен број: мора да биде делив со ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `${i.keys.length > 1 ? 'Непрепознаени клучеви' : 'Непрепознаен клуч'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Грешен клуч во ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Грешен внес';
                  case 'invalid_element':
                    return `Грешна вредност во ${i.origin}`;
                }
              }),
          };
        },
        'ms',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'aksara', verb: 'mempunyai' },
                file: { unit: 'bait', verb: 'mempunyai' },
                array: { unit: 'elemen', verb: 'mempunyai' },
                set: { unit: 'elemen', verb: 'mempunyai' },
                map: { unit: 'elemen', verb: 'mempunyai' },
              }),
              (r = {
                regex: 'input',
                email: 'alamat e-mel',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'tarikh masa ISO',
                date: 'tarikh ISO',
                time: 'masa ISO',
                duration: 'tempoh ISO',
                ipv4: 'alamat IPv4',
                ipv6: 'alamat IPv6',
                mac: 'alamat MAC',
                cidrv4: 'julat IPv4',
                cidrv6: 'julat IPv6',
                base64: 'string dikodkan base64',
                base64url: 'string dikodkan base64url',
                json_string: 'string JSON',
                e164: 'nombor E.164',
                credit_card: 'nombor kad kredit',
                currency_code: 'kod mata wang',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'input',
              }),
              (n = { nan: 'NaN', number: 'nombor' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Input tidak sah: dijangka instanceof ${i.expected}, diterima ${a}`;
                    return `Input tidak sah: dijangka ${t}, diterima ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Input tidak sah: dijangka ${e7(i.values[0])}`;
                    return `Pilihan tidak sah: dijangka salah satu daripada ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Terlalu besar: dijangka ${i.origin ?? 'nilai'} ${n.verb} ${r}${i.maximum.toString()} ${n.unit ?? 'elemen'}`;
                    return `Terlalu besar: dijangka ${i.origin ?? 'nilai'} adalah ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Terlalu kecil: dijangka ${i.origin} ${n.verb} ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Terlalu kecil: dijangka ${i.origin} adalah ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `String tidak sah: mesti bermula dengan "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `String tidak sah: mesti berakhir dengan "${i.suffix}"`;
                    if ('includes' === i.format) return `String tidak sah: mesti mengandungi "${i.includes}"`;
                    if ('regex' === i.format)
                      return `String tidak sah: mesti sepadan dengan corak ${i.pattern}`;
                    return `${r[i.format] ?? i.format} tidak sah`;
                  case 'not_multiple_of':
                    return `Nombor tidak sah: perlu gandaan ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Kunci tidak dikenali: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Kunci tidak sah dalam ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Input tidak sah';
                  case 'invalid_element':
                    return `Nilai tidak sah dalam ${i.origin}`;
                }
              }),
          };
        },
        'ne',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'अक्षर', verb: 'हुनुपर्छ' },
                file: { unit: 'बाइट', verb: 'हुनुपर्छ' },
                array: { unit: 'तत्व', verb: 'हुनुपर्छ' },
                set: { unit: 'तत्व', verb: 'हुनुपर्छ' },
                map: { unit: 'प्रविष्टि', verb: 'हुनुपर्छ' },
              }),
              (r = {
                regex: 'इनपुट',
                email: 'इमेल ठेगाना',
                url: 'URL',
                emoji: 'इमोजी',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO मिति र समय',
                date: 'ISO मिति',
                time: 'ISO समय',
                duration: 'ISO अवधि',
                ipv4: 'IPv4 ठेगाना',
                ipv6: 'IPv6 ठेगाना',
                mac: 'MAC ठेगाना',
                cidrv4: 'IPv4 दायरा',
                cidrv6: 'IPv6 दायरा',
                base64: 'base64-इन्कोड गरिएको स्ट्रिङ',
                base64url: 'base64url-इन्कोड गरिएको स्ट्रिङ',
                json_string: 'JSON स्ट्रिङ',
                e164: 'E.164 नम्बर',
                credit_card: 'क्रेडिट कार्ड नम्बर',
                currency_code: 'मुद्रा कोड',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'इनपुट',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    return `अमान्य इनपुट: अपेक्षित ${t}, प्राप्त ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `अमान्य इनपुट: अपेक्षित ${e7(i.values[0])}`;
                    return `अमान्य विकल्प: अपेक्षित मानहरू मध्ये एक ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `धेरै ठूलो: ${i.origin ?? 'मान'} मा ${r}${i.maximum.toString()} ${n.unit} ${n.verb}`;
                    return `धेरै ठूलो: ${i.origin ?? 'मान'} ${r}${i.maximum.toString()} हुनुपर्छ`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) return `धेरै सानो: ${i.origin} मा ${r}${i.minimum.toString()} ${n.unit} ${n.verb}`;
                    return `धेरै सानो: ${i.origin} ${r}${i.minimum.toString()} हुनुपर्छ`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `अमान्य स्ट्रिङ: "${i.prefix}" बाट सुरु हुनुपर्छ`;
                    if ('ends_with' === i.format) return `अमान्य स्ट्रिङ: "${i.suffix}" मा समाप्त हुनुपर्छ`;
                    if ('includes' === i.format) return `अमान्य स्ट्रिङ: "${i.includes}" समावेश हुनुपर्छ`;
                    if ('regex' === i.format) return `अमान्य स्ट्रिङ: ढाँचा ${i.pattern} सँग मेल खानुपर्छ`;
                    return `अमान्य ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `अमान्य संख्या: ${i.divisor} को गुणज हुनुपर्छ`;
                  case 'unrecognized_keys':
                    return `अपरिचित कुञ्जी${i.keys.length > 1 ? 'हरू' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `अमान्य कुञ्जी: ${i.origin} मा`;
                  case 'invalid_union':
                    if (i.options && Array.isArray(i.options) && i.options.length > 0) {
                      let t = i.options.map((t) => `'${t}'`).join(' | ');
                      return `अमान्य डिस्क्रिमिनेटर मान: अपेक्षित ${t}`;
                    }
                    return 'अमान्य इनपुट';
                  case 'invalid_element':
                    return `अमान्य मान: ${i.origin} मा`;
                  default:
                    return 'अमान्य इनपुट';
                }
              }),
          };
        },
        'nl',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'tekens', verb: 'heeft' },
                file: { unit: 'bytes', verb: 'heeft' },
                array: { unit: 'elementen', verb: 'heeft' },
                set: { unit: 'elementen', verb: 'heeft' },
                map: { unit: 'elementen', verb: 'heeft' },
              }),
              (r = {
                regex: 'invoer',
                email: 'emailadres',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO datum en tijd',
                date: 'ISO datum',
                time: 'ISO tijd',
                duration: 'ISO duur',
                ipv4: 'IPv4-adres',
                ipv6: 'IPv6-adres',
                mac: 'MAC-adres',
                cidrv4: 'IPv4-bereik',
                cidrv6: 'IPv6-bereik',
                base64: 'base64-gecodeerde tekst',
                base64url: 'base64 URL-gecodeerde tekst',
                json_string: 'JSON string',
                e164: 'E.164-nummer',
                credit_card: 'creditcardnummer',
                currency_code: 'valutacode',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'invoer',
              }),
              (n = { nan: 'NaN', number: 'getal' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ongeldige invoer: verwacht instanceof ${i.expected}, ontving ${a}`;
                    return `Ongeldige invoer: verwacht ${t}, ontving ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ongeldige invoer: verwacht ${e7(i.values[0])}`;
                    return `Ongeldige optie: verwacht \xe9\xe9n van ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null,
                      a = 'date' === i.origin ? 'laat' : 'string' === i.origin ? 'lang' : 'groot';
                    if (n)
                      return `Te ${a}: verwacht dat ${i.origin ?? 'waarde'} ${r}${i.maximum.toString()} ${n.unit ?? 'elementen'} ${n.verb}`;
                    return `Te ${a}: verwacht dat ${i.origin ?? 'waarde'} ${r}${i.maximum.toString()} is`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null,
                      a = 'date' === i.origin ? 'vroeg' : 'string' === i.origin ? 'kort' : 'klein';
                    if (n)
                      return `Te ${a}: verwacht dat ${i.origin} ${r}${i.minimum.toString()} ${n.unit} ${n.verb}`;
                    return `Te ${a}: verwacht dat ${i.origin} ${r}${i.minimum.toString()} is`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `Ongeldige tekst: moet met "${i.prefix}" beginnen`;
                    if ('ends_with' === i.format) return `Ongeldige tekst: moet op "${i.suffix}" eindigen`;
                    if ('includes' === i.format) return `Ongeldige tekst: moet "${i.includes}" bevatten`;
                    if ('regex' === i.format)
                      return `Ongeldige tekst: moet overeenkomen met patroon ${i.pattern}`;
                    return `Ongeldig: ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Ongeldig getal: moet een veelvoud van ${i.divisor} zijn`;
                  case 'unrecognized_keys':
                    return `Onbekende key${i.keys.length > 1 ? 's' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ongeldige key in ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Ongeldige invoer';
                  case 'invalid_element':
                    return `Ongeldige waarde in ${i.origin}`;
                }
              }),
          };
        },
        'nn',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'teikn', verb: 'å ha' },
                file: { unit: 'bytes', verb: 'å ha' },
                array: { unit: 'element', verb: 'å innehalde' },
                set: { unit: 'element', verb: 'å innehalde' },
                map: { unit: 'element', verb: 'å innehalde' },
              }),
              (r = {
                regex: 'input',
                email: 'e-postadresse',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO dato- og klokkeslett',
                date: 'ISO-dato',
                time: 'ISO-klokkeslett',
                duration: 'ISO-varigheit',
                ipv4: 'IPv4-adresse',
                ipv6: 'IPv6-adresse',
                mac: 'MAC-adresse',
                cidrv4: 'IPv4-spekter',
                cidrv6: 'IPv6-spekter',
                base64: 'base64-enkoda streng',
                base64url: 'base64url-enkoda streng',
                json_string: 'JSON-streng',
                e164: 'E.164-nummer',
                credit_card: 'kredittkortnummer',
                currency_code: 'valutakode',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'input',
              }),
              (n = { nan: 'NaN', number: 'tal', array: 'liste' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ugyldig input: forventa instanceof ${i.expected}, fekk ${a}`;
                    return `Ugyldig input: forventa ${t}, fekk ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ugyldig verdi: forventa ${e7(i.values[0])}`;
                    return `Ugyldig val: forventa eitt av ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `For stor(t): forventa ${i.origin ?? 'value'} til \xe5 ha ${r}${i.maximum.toString()} ${n.unit ?? 'element'}`;
                    return `For stor(t): forventa ${i.origin ?? 'value'} til \xe5 ha ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `For lite(n): forventa ${i.origin} til \xe5 ha ${r}${i.minimum.toString()} ${n.unit}`;
                    return `For lite(n): forventa ${i.origin} til \xe5 ha ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `Ugyldig streng: m\xe5 starte med "${i.prefix}"`;
                    if ('ends_with' === i.format) return `Ugyldig streng: m\xe5 slutte med "${i.suffix}"`;
                    if ('includes' === i.format) return `Ugyldig streng: m\xe5 innehalde "${i.includes}"`;
                    if ('regex' === i.format) return `Ugyldig streng: m\xe5 matche m\xf8nsteret ${i.pattern}`;
                    return `Ugyldig ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Ugyldig tal: m\xe5 vere eit multiplum av ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `${i.keys.length > 1 ? 'Ukjende nøklar' : 'Ukjend nøkkel'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ugyldig n\xf8kkel i ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Ugyldig input';
                  case 'invalid_element':
                    return `Ugyldig verdi i ${i.origin}`;
                }
              }),
          };
        },
        'no',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'tegn', verb: 'å ha' },
                file: { unit: 'bytes', verb: 'å ha' },
                array: { unit: 'elementer', verb: 'å inneholde' },
                set: { unit: 'elementer', verb: 'å inneholde' },
                map: { unit: 'elementer', verb: 'å inneholde' },
              }),
              (r = {
                regex: 'input',
                email: 'e-postadresse',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO dato- og klokkeslett',
                date: 'ISO-dato',
                time: 'ISO-klokkeslett',
                duration: 'ISO-varighet',
                ipv4: 'IPv4-adresse',
                ipv6: 'IPv6-adresse',
                mac: 'MAC-adresse',
                cidrv4: 'IPv4-spekter',
                cidrv6: 'IPv6-spekter',
                base64: 'base64-enkodet streng',
                base64url: 'base64url-enkodet streng',
                json_string: 'JSON-streng',
                e164: 'E.164-nummer',
                credit_card: 'kredittkortnummer',
                currency_code: 'valutakode',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'input',
              }),
              (n = { nan: 'NaN', number: 'tall', array: 'liste' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ugyldig input: forventet instanceof ${i.expected}, fikk ${a}`;
                    return `Ugyldig input: forventet ${t}, fikk ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ugyldig verdi: forventet ${e7(i.values[0])}`;
                    return `Ugyldig valg: forventet en av ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `For stor(t): forventet ${i.origin ?? 'value'} til \xe5 ha ${r}${i.maximum.toString()} ${n.unit ?? 'elementer'}`;
                    return `For stor(t): forventet ${i.origin ?? 'value'} til \xe5 ha ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `For lite(n): forventet ${i.origin} til \xe5 ha ${r}${i.minimum.toString()} ${n.unit}`;
                    return `For lite(n): forventet ${i.origin} til \xe5 ha ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `Ugyldig streng: m\xe5 starte med "${i.prefix}"`;
                    if ('ends_with' === i.format) return `Ugyldig streng: m\xe5 ende med "${i.suffix}"`;
                    if ('includes' === i.format) return `Ugyldig streng: m\xe5 inneholde "${i.includes}"`;
                    if ('regex' === i.format) return `Ugyldig streng: m\xe5 matche m\xf8nsteret ${i.pattern}`;
                    return `Ugyldig ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Ugyldig tall: m\xe5 v\xe6re et multiplum av ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `${i.keys.length > 1 ? 'Ukjente nøkler' : 'Ukjent nøkkel'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ugyldig n\xf8kkel i ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Ugyldig input';
                  case 'invalid_element':
                    return `Ugyldig verdi i ${i.origin}`;
                }
              }),
          };
        },
        'ota',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'harf', verb: 'olmalıdır' },
                file: { unit: 'bayt', verb: 'olmalıdır' },
                array: { unit: 'unsur', verb: 'olmalıdır' },
                set: { unit: 'unsur', verb: 'olmalıdır' },
                map: { unit: 'unsur', verb: 'olmalıdır' },
              }),
              (r = {
                regex: 'giren',
                email: 'epostagâh',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO hengâmı',
                date: 'ISO tarihi',
                time: 'ISO zamanı',
                duration: 'ISO müddeti',
                ipv4: 'IPv4 nişânı',
                ipv6: 'IPv6 nişânı',
                mac: 'MAC nişânı',
                cidrv4: 'IPv4 menzili',
                cidrv6: 'IPv6 menzili',
                base64: 'base64-şifreli metin',
                base64url: 'base64url-şifreli metin',
                json_string: 'JSON metin',
                e164: 'E.164 sayısı',
                credit_card: "i'tibâr kartı numarası",
                currency_code: 'para birimi kodu',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'giren',
              }),
              (n = { nan: 'NaN', number: 'numara', array: 'saf', null: 'gayb' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `F\xe2sit giren: umulan instanceof ${i.expected}, alınan ${a}`;
                    return `F\xe2sit giren: umulan ${t}, alınan ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `F\xe2sit giren: umulan ${e7(i.values[0])}`;
                    return `F\xe2sit tercih: m\xfbteberler ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Fazla b\xfcy\xfck: ${i.origin ?? 'value'}, ${r}${i.maximum.toString()} ${n.unit ?? 'elements'} sahip olmalıydı.`;
                    return `Fazla b\xfcy\xfck: ${i.origin ?? 'value'}, ${r}${i.maximum.toString()} olmalıydı.`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Fazla k\xfc\xe7\xfck: ${i.origin}, ${r}${i.minimum.toString()} ${n.unit} sahip olmalıydı.`;
                    return `Fazla k\xfc\xe7\xfck: ${i.origin}, ${r}${i.minimum.toString()} olmalıydı.`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `F\xe2sit metin: "${i.prefix}" ile başlamalı.`;
                    if ('ends_with' === i.format) return `F\xe2sit metin: "${i.suffix}" ile bitmeli.`;
                    if ('includes' === i.format) return `F\xe2sit metin: "${i.includes}" ihtiv\xe2 etmeli.`;
                    if ('regex' === i.format) return `F\xe2sit metin: ${i.pattern} nakşına uymalı.`;
                    return `F\xe2sit ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `F\xe2sit sayı: ${i.divisor} katı olmalıydı.`;
                  case 'unrecognized_keys':
                    return `Tanınmayan anahtar ${i.keys.length > 1 ? 's' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `${i.origin} i\xe7in tanınmayan anahtar var.`;
                  case 'invalid_union':
                    return 'Giren tanınamadı.';
                  case 'invalid_element':
                    return `${i.origin} i\xe7in tanınmayan kıymet var.`;
                  default:
                    return 'Kıymet tanınamadı.';
                }
              }),
          };
        },
        'pl',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'znaków', verb: 'mieć' },
                file: { unit: 'bajtów', verb: 'mieć' },
                array: { unit: 'elementów', verb: 'mieć' },
                set: { unit: 'elementów', verb: 'mieć' },
                map: { unit: 'elementów', verb: 'mieć' },
              }),
              (r = {
                regex: 'wyrażenie',
                email: 'adres email',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'data i godzina w formacie ISO',
                date: 'data w formacie ISO',
                time: 'godzina w formacie ISO',
                duration: 'czas trwania ISO',
                ipv4: 'adres IPv4',
                ipv6: 'adres IPv6',
                mac: 'adres MAC',
                cidrv4: 'zakres IPv4',
                cidrv6: 'zakres IPv6',
                base64: 'ciąg znaków zakodowany w formacie base64',
                base64url: 'ciąg znaków zakodowany w formacie base64url',
                json_string: 'ciąg znaków w formacie JSON',
                e164: 'liczba E.164',
                credit_card: 'numer karty kredytowej',
                currency_code: 'kod waluty',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'wejście',
              }),
              (n = { nan: 'NaN', number: 'liczba', array: 'tablica' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Nieprawidłowe dane wejściowe: oczekiwano instanceof ${i.expected}, otrzymano ${a}`;
                    return `Nieprawidłowe dane wejściowe: oczekiwano ${t}, otrzymano ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `Nieprawidłowe dane wejściowe: oczekiwano ${e7(i.values[0])}`;
                    return `Nieprawidłowa opcja: oczekiwano jednej z wartości ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Za duża wartość: oczekiwano, że ${i.origin ?? 'wartość'} będzie mieć ${r}${i.maximum.toString()} ${n.unit ?? 'elementów'}`;
                    return `Zbyt duż(y/a/e): oczekiwano, że ${i.origin ?? 'wartość'} będzie wynosić ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Za mała wartość: oczekiwano, że ${i.origin ?? 'wartość'} będzie mieć ${r}${i.minimum.toString()} ${n.unit ?? 'elementów'}`;
                    return `Zbyt mał(y/a/e): oczekiwano, że ${i.origin ?? 'wartość'} będzie wynosić ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Nieprawidłowy ciąg znak\xf3w: musi zaczynać się od "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Nieprawidłowy ciąg znak\xf3w: musi kończyć się na "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `Nieprawidłowy ciąg znak\xf3w: musi zawierać "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Nieprawidłowy ciąg znak\xf3w: musi odpowiadać wzorcowi ${i.pattern}`;
                    return `Nieprawidłow(y/a/e) ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Nieprawidłowa liczba: musi być wielokrotnością ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Nierozpoznane klucze${i.keys.length > 1 ? 's' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Nieprawidłowy klucz w ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Nieprawidłowe dane wejściowe';
                  case 'invalid_element':
                    return `Nieprawidłowa wartość w ${i.origin}`;
                }
              }),
          };
        },
        'ps',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'توکي', verb: 'ولري' },
                file: { unit: 'بایټس', verb: 'ولري' },
                array: { unit: 'توکي', verb: 'ولري' },
                set: { unit: 'توکي', verb: 'ولري' },
                map: { unit: 'توکي', verb: 'ولري' },
              }),
              (r = {
                regex: 'ورودي',
                email: 'بریښنالیک',
                url: 'یو آر ال',
                emoji: 'ایموجي',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'نیټه او وخت',
                date: 'نېټه',
                time: 'وخت',
                duration: 'موده',
                ipv4: 'د IPv4 پته',
                ipv6: 'د IPv6 پته',
                mac: 'د MAC پته',
                cidrv4: 'د IPv4 ساحه',
                cidrv6: 'د IPv6 ساحه',
                base64: 'base64-encoded متن',
                base64url: 'base64url-encoded متن',
                json_string: 'JSON متن',
                e164: 'د E.164 شمېره',
                credit_card: 'د کریډیټ کارت شمیره',
                currency_code: 'د اسعارو کوډ',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'ورودي',
              }),
              (n = { nan: 'NaN', number: 'عدد', array: 'ارې' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `ناسم ورودي: باید instanceof ${i.expected} وای, مګر ${a} ترلاسه شو`;
                    return `ناسم ورودي: باید ${t} وای, مګر ${a} ترلاسه شو`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `ناسم ورودي: باید ${e7(i.values[0])} وای`;
                    return `ناسم انتخاب: باید یو له ${ek(i.values, '|')} څخه وای`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `ډیر لوی: ${i.origin ?? 'ارزښت'} باید ${r}${i.maximum.toString()} ${n.unit ?? 'عنصرونه'} ولري`;
                    return `ډیر لوی: ${i.origin ?? 'ارزښت'} باید ${r}${i.maximum.toString()} وي`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) return `ډیر کوچنی: ${i.origin} باید ${r}${i.minimum.toString()} ${n.unit} ولري`;
                    return `ډیر کوچنی: ${i.origin} باید ${r}${i.minimum.toString()} وي`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `ناسم متن: باید د "${i.prefix}" سره پیل شي`;
                    if ('ends_with' === i.format) return `ناسم متن: باید د "${i.suffix}" سره پای ته ورسيږي`;
                    if ('includes' === i.format) return `ناسم متن: باید "${i.includes}" ولري`;
                    if ('regex' === i.format) return `ناسم متن: باید د ${i.pattern} سره مطابقت ولري`;
                    return `${r[i.format] ?? i.format} ناسم دی`;
                  case 'not_multiple_of':
                    return `ناسم عدد: باید د ${i.divisor} مضرب وي`;
                  case 'unrecognized_keys':
                    return `ناسم ${i.keys.length > 1 ? 'کلیډونه' : 'کلیډ'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `ناسم کلیډ په ${i.origin} کې`;
                  case 'invalid_union':
                  default:
                    return 'ناسمه ورودي';
                  case 'invalid_element':
                    return `ناسم عنصر په ${i.origin} کې`;
                }
              }),
          };
        },
        'pt',
        0,
        function () {
          return {
            localeError: (() => {
              let t = {
                  string: { unit: 'caracteres' },
                  file: { unit: 'bytes' },
                  array: { unit: 'elementos' },
                  set: { unit: 'elementos' },
                  map: { unit: 'entradas' },
                },
                r = {
                  regex: 'a entrada',
                  email: 'o endereço de e-mail',
                  url: 'o URL',
                  emoji: 'o emoji',
                  uuid: 'o UUID',
                  uuidv4: 'o UUIDv4',
                  uuidv6: 'o UUIDv6',
                  nanoid: 'o nanoid',
                  guid: 'o GUID',
                  cuid: 'o cuid',
                  cuid2: 'o cuid2',
                  ulid: 'o ULID',
                  xid: 'o XID',
                  ksuid: 'o KSUID',
                  datetime: 'a data e hora ISO',
                  date: 'a data ISO',
                  time: 'a hora ISO',
                  duration: 'a duração ISO',
                  ipv4: 'o endereço IPv4',
                  ipv6: 'o endereço IPv6',
                  mac: 'o endereço MAC',
                  cidrv4: 'o intervalo de endereços IPv4',
                  cidrv6: 'o intervalo de endereços IPv6',
                  base64: 'o texto codificado em base64',
                  base64url: 'o texto codificado em base64url',
                  json_string: 'o texto JSON',
                  e164: 'o número E.164',
                  credit_card: 'o número de cartão de crédito',
                  currency_code: 'o código de moeda',
                  iban: 'o IBAN',
                  jwt: 'o JWT',
                  template_literal: 'a entrada',
                },
                n = { definite: 'o', indefinite: 'um' },
                i = { definite: 'a', indefinite: 'uma' },
                a = {
                  string: { name: 'texto', articles: n },
                  number: { name: 'número', articles: n },
                  int: { name: 'número inteiro', articles: n },
                  boolean: { name: 'valor booleano', articles: n },
                  bigint: { name: 'número bigint', articles: n },
                  symbol: { name: 'símbolo', articles: n },
                  undefined: { name: 'valor "undefined"', articles: n },
                  null: { name: 'valor "nulo"', articles: n },
                  never: { name: 'valor "never"', articles: n },
                  void: { name: 'valor "void"', articles: n },
                  date: { name: 'data', articles: i },
                  array: { name: 'vetor', articles: n },
                  object: { name: 'objeto', articles: n },
                  tuple: { name: 'tuplo', articles: n },
                  record: { name: 'registo', articles: n },
                  map: { name: 'mapa', articles: n },
                  set: { name: 'conjunto', articles: n },
                  file: { name: 'ficheiro', articles: n },
                  nonoptional: { name: 'valor não opcional', articles: n },
                  nan: { name: 'valor "NaN"', articles: n },
                  function: { name: 'função', articles: i },
                };
              function o(t, r) {
                let i = a[t] ?? { name: `valor "${t}"`, articles: n };
                return `${i.articles[r]} ${i.name}`;
              }
              return (n) => {
                switch (n.code) {
                  case 'invalid_type': {
                    let t = o(n.expected, 'indefinite'),
                      r = o(t_(n.input), 'indefinite');
                    return `Entrada inv\xe1lida: esperava ${t}, recebeu ${r}`;
                  }
                  case 'invalid_value':
                    if (1 === n.values.length) return `Entrada inv\xe1lida: esperava ${e7(n.values[0])}`;
                    return `Op\xe7\xe3o inv\xe1lida: esperava uma das seguintes op\xe7\xf5es: ${ek(n.values, '|')}`;
                  case 'too_big': {
                    let r = n.inclusive ? '<=' : '<',
                      i = t[n.origin] ?? null;
                    if (i)
                      return `Demasiado grande: esperava que ${o(n.origin, 'definite')} tivesse ${r} ${n.maximum.toString()} ${i.unit ?? 'elementos'}`;
                    return `Demasiado grande: esperava que ${o(n.origin, 'definite')} fosse ${r} ${n.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = n.inclusive ? '>=' : '>',
                      i = t[n.origin] ?? null;
                    if (i)
                      return `Demasiado pequeno: esperava que ${o(n.origin, 'definite')} tivesse ${r} ${n.minimum.toString()} ${i.unit ?? 'elementos'}`;
                    return `Demasiado pequeno: esperava que ${o(n.origin, 'definite')} fosse ${r} ${n.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === n.format)
                      return `Texto inv\xe1lido: deve come\xe7ar por "${n.prefix}"`;
                    if ('ends_with' === n.format) return `Texto inv\xe1lido: deve terminar em "${n.suffix}"`;
                    if ('includes' === n.format) return `Texto inv\xe1lido: deve incluir "${n.includes}"`;
                    if ('regex' === n.format)
                      return `Texto inv\xe1lido: deve corresponder ao padr\xe3o ${n.pattern}`;
                    return `Formato d${r[n.format] ?? n.format} inv\xe1lido`;
                  case 'not_multiple_of':
                    return `N\xfamero inv\xe1lido: deve ser m\xfaltiplo de ${n.divisor}`;
                  case 'unrecognized_keys': {
                    let t = n.keys.length > 1 ? 's' : '';
                    return `Chave${t} inv\xe1lida${t}: ${ek(n.keys, ', ')}`;
                  }
                  case 'invalid_key':
                  case 'invalid_element':
                    return `Entrada inv\xe1lida n${o(n.origin, 'definite')}`;
                  case 'invalid_union':
                    if (n.options && Array.isArray(n.options) && n.options.length > 0) {
                      let t = n.options.map((t) => `'${t}'`).join(' | ');
                      return `Valor de discrimina\xe7\xe3o inv\xe1lido. Esperava ${t}`;
                    }
                    return 'Entrada inválida';
                  default:
                    return 'Entrada inválida';
                }
              };
            })(),
          };
        },
        'ptBR',
        0,
        function () {
          return {
            localeError: (() => {
              let t = {
                  string: { unit: 'caracteres' },
                  file: { unit: 'bytes' },
                  array: { unit: 'elementos' },
                  set: { unit: 'elementos' },
                  map: { unit: 'entradas' },
                },
                r = {
                  regex: 'a entrada',
                  email: 'o endereço de e-mail',
                  url: 'o URL',
                  emoji: 'o emoji',
                  uuid: 'o UUID',
                  uuidv4: 'o UUIDv4',
                  uuidv6: 'o UUIDv6',
                  nanoid: 'o nanoid',
                  guid: 'o GUID',
                  cuid: 'o cuid',
                  cuid2: 'o cuid2',
                  ulid: 'o ULID',
                  xid: 'o XID',
                  ksuid: 'o KSUID',
                  datetime: 'a data e hora ISO',
                  date: 'a data ISO',
                  time: 'a hora ISO',
                  duration: 'a duração ISO',
                  ipv4: 'o endereço IPv4',
                  ipv6: 'o endereço IPv6',
                  mac: 'o endereço MAC',
                  cidrv4: 'a faixa de endereços IPv4',
                  cidrv6: 'a faixa de endereços IPv6',
                  base64: 'o texto codificado em base64',
                  base64url: 'o texto codificado em base64url',
                  json_string: 'o texto JSON',
                  e164: 'o número E.164',
                  credit_card: 'o número de cartão de crédito',
                  currency_code: 'o código de moeda',
                  iban: 'o IBAN',
                  jwt: 'o JWT',
                  template_literal: 'a entrada',
                },
                n = { definite: 'o', indefinite: 'um' },
                i = { definite: 'a', indefinite: 'uma' },
                a = {
                  string: { name: 'texto', articles: n },
                  number: { name: 'número', articles: n },
                  int: { name: 'número inteiro', articles: n },
                  boolean: { name: 'valor booleano', articles: n },
                  bigint: { name: 'número bigint', articles: n },
                  symbol: { name: 'símbolo', articles: n },
                  undefined: { name: 'valor "undefined"', articles: n },
                  null: { name: 'valor "nulo"', articles: n },
                  never: { name: 'valor "never"', articles: n },
                  void: { name: 'valor "void"', articles: n },
                  date: { name: 'data', articles: i },
                  array: { name: 'vetor', articles: n },
                  object: { name: 'objeto', articles: n },
                  tuple: { name: 'tupla', articles: i },
                  record: { name: 'registro', articles: n },
                  map: { name: 'mapa', articles: n },
                  set: { name: 'conjunto', articles: n },
                  file: { name: 'arquivo', articles: n },
                  nonoptional: { name: 'valor não opcional', articles: n },
                  nan: { name: 'valor "NaN"', articles: n },
                  function: { name: 'função', articles: i },
                };
              function o(t, r) {
                let i = a[t] ?? { name: `valor "${t}"`, articles: n };
                return `${i.articles[r]} ${i.name}`;
              }
              return (n) => {
                switch (n.code) {
                  case 'invalid_type': {
                    let t = o(n.expected, 'indefinite'),
                      r = o(t_(n.input), 'indefinite');
                    return `Entrada inv\xe1lida: esperava ${t}, recebeu ${r}`;
                  }
                  case 'invalid_value':
                    if (1 === n.values.length) return `Entrada inv\xe1lida: esperava ${e7(n.values[0])}`;
                    return `Op\xe7\xe3o inv\xe1lida: esperava uma das seguintes op\xe7\xf5es: ${ek(n.values, '|')}`;
                  case 'too_big': {
                    let r = n.inclusive ? '<=' : '<',
                      i = t[n.origin] ?? null;
                    if (i)
                      return `Grande demais: esperava que ${o(n.origin, 'definite')} tivesse ${r} ${n.maximum.toString()} ${i.unit ?? 'elementos'}`;
                    return `Grande demais: esperava que ${o(n.origin, 'definite')} fosse ${r} ${n.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = n.inclusive ? '>=' : '>',
                      i = t[n.origin] ?? null;
                    if (i)
                      return `Pequeno demais: esperava que ${o(n.origin, 'definite')} tivesse ${r} ${n.minimum.toString()} ${i.unit ?? 'elementos'}`;
                    return `Pequeno demais: esperava que ${o(n.origin, 'definite')} fosse ${r} ${n.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === n.format)
                      return `Texto inv\xe1lido: deve come\xe7ar com "${n.prefix}"`;
                    if ('ends_with' === n.format) return `Texto inv\xe1lido: deve terminar com "${n.suffix}"`;
                    if ('includes' === n.format) return `Texto inv\xe1lido: deve incluir "${n.includes}"`;
                    if ('regex' === n.format)
                      return `Texto inv\xe1lido: deve corresponder ao padr\xe3o ${n.pattern}`;
                    return `Formato d${r[n.format] ?? n.format} inv\xe1lido`;
                  case 'not_multiple_of':
                    return `N\xfamero inv\xe1lido: deve ser m\xfaltiplo de ${n.divisor}`;
                  case 'unrecognized_keys': {
                    let t = n.keys.length > 1 ? 's' : '';
                    return `Chave${t} inv\xe1lida${t}: ${ek(n.keys, ', ')}`;
                  }
                  case 'invalid_key':
                  case 'invalid_element':
                    return `Entrada inv\xe1lida n${o(n.origin, 'definite')}`;
                  case 'invalid_union':
                    if (n.options && Array.isArray(n.options) && n.options.length > 0) {
                      let t = n.options.map((t) => `'${t}'`).join(' | ');
                      return `Valor de discrimina\xe7\xe3o inv\xe1lido. Esperava ${t}`;
                    }
                    return 'Entrada inválida';
                  default:
                    return 'Entrada inválida';
                }
              };
            })(),
          };
        },
        'ro',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'caractere', verb: 'să aibă' },
                file: { unit: 'octeți', verb: 'să aibă' },
                array: { unit: 'elemente', verb: 'să aibă' },
                set: { unit: 'elemente', verb: 'să aibă' },
                map: { unit: 'intrări', verb: 'să aibă' },
              }),
              (r = {
                regex: 'intrare',
                email: 'adresă de email',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'dată și oră ISO',
                date: 'dată ISO',
                time: 'oră ISO',
                duration: 'durată ISO',
                ipv4: 'adresă IPv4',
                ipv6: 'adresă IPv6',
                mac: 'adresă MAC',
                cidrv4: 'interval IPv4',
                cidrv6: 'interval IPv6',
                base64: 'șir codat base64',
                base64url: 'șir codat base64url',
                json_string: 'șir JSON',
                e164: 'număr E.164',
                credit_card: 'număr de card de credit',
                currency_code: 'cod valutar',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'intrare',
              }),
              (n = {
                nan: 'NaN',
                string: 'șir',
                number: 'număr',
                boolean: 'boolean',
                function: 'funcție',
                array: 'matrice',
                object: 'obiect',
                undefined: 'nedefinit',
                symbol: 'simbol',
                bigint: 'număr mare',
                void: 'void',
                never: 'never',
                map: 'hartă',
                set: 'set',
              }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    return `Intrare invalidă: așteptat ${t}, primit ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Intrare invalidă: așteptat ${e7(i.values[0])}`;
                    return `Opțiune invalidă: așteptat una dintre ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Prea mare: așteptat ca ${i.origin ?? 'valoarea'} ${n.verb} ${r}${i.maximum.toString()} ${n.unit ?? 'elemente'}`;
                    return `Prea mare: așteptat ca ${i.origin ?? 'valoarea'} să fie ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Prea mic: așteptat ca ${i.origin} ${n.verb} ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Prea mic: așteptat ca ${i.origin} să fie ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Șir invalid: trebuie să \xeenceapă cu "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Șir invalid: trebuie să se termine cu "${i.suffix}"`;
                    if ('includes' === i.format) return `Șir invalid: trebuie să includă "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Șir invalid: trebuie să se potrivească cu modelul ${i.pattern}`;
                    return `Format invalid: ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Număr invalid: trebuie să fie multiplu de ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Chei nerecunoscute: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Cheie invalidă \xeen ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Intrare invalidă';
                  case 'invalid_element':
                    return `Valoare invalidă \xeen ${i.origin}`;
                }
              }),
          };
        },
        'ru',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: { one: 'символ', few: 'символа', many: 'символов' }, verb: 'иметь' },
                file: { unit: { one: 'байт', few: 'байта', many: 'байт' }, verb: 'иметь' },
                array: { unit: { one: 'элемент', few: 'элемента', many: 'элементов' }, verb: 'иметь' },
                set: { unit: { one: 'элемент', few: 'элемента', many: 'элементов' }, verb: 'иметь' },
                map: { unit: { one: 'элемент', few: 'элемента', many: 'элементов' }, verb: 'иметь' },
              }),
              (r = {
                regex: 'ввод',
                email: 'email адрес',
                url: 'URL',
                emoji: 'эмодзи',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO дата и время',
                date: 'ISO дата',
                time: 'ISO время',
                duration: 'ISO длительность',
                ipv4: 'IPv4 адрес',
                ipv6: 'IPv6 адрес',
                mac: 'MAC адрес',
                cidrv4: 'IPv4 диапазон',
                cidrv6: 'IPv6 диапазон',
                base64: 'строка в формате base64',
                base64url: 'строка в формате base64url',
                json_string: 'JSON строка',
                e164: 'номер E.164',
                credit_card: 'номер кредитной карты',
                currency_code: 'код валюты',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'ввод',
              }),
              (n = { nan: 'NaN', number: 'число', array: 'массив' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Неверный ввод: ожидалось instanceof ${i.expected}, получено ${a}`;
                    return `Неверный ввод: ожидалось ${t}, получено ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Неверный ввод: ожидалось ${e7(i.values[0])}`;
                    return `Неверный вариант: ожидалось одно из ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = or(Number(i.maximum), n.unit.one, n.unit.few, n.unit.many);
                      return `Слишком большое значение: ожидалось, что ${i.origin ?? 'значение'} будет иметь ${r}${i.maximum.toString()} ${t}`;
                    }
                    return `Слишком большое значение: ожидалось, что ${i.origin ?? 'значение'} будет ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = or(Number(i.minimum), n.unit.one, n.unit.few, n.unit.many);
                      return `Слишком маленькое значение: ожидалось, что ${i.origin} будет иметь ${r}${i.minimum.toString()} ${t}`;
                    }
                    return `Слишком маленькое значение: ожидалось, что ${i.origin} будет ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Неверная строка: должна начинаться с "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Неверная строка: должна заканчиваться на "${i.suffix}"`;
                    if ('includes' === i.format) return `Неверная строка: должна содержать "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Неверная строка: должна соответствовать шаблону ${i.pattern}`;
                    return `Неверный ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Неверное число: должно быть кратным ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Нераспознанн${i.keys.length > 1 ? 'ые' : 'ый'} ключ${i.keys.length > 1 ? 'и' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Неверный ключ в ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Неверные входные данные';
                  case 'invalid_element':
                    return `Неверное значение в ${i.origin}`;
                }
              }),
          };
        },
        'sk',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'znakov', verb: 'mať' },
                file: { unit: 'bajtov', verb: 'mať' },
                array: { unit: 'prvkov', verb: 'mať' },
                set: { unit: 'prvkov', verb: 'mať' },
                map: { unit: 'položiek', verb: 'mať' },
              }),
              (r = {
                regex: 'regulárny výraz',
                email: 'e-mailová adresa',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'dátum a čas vo formáte ISO',
                date: 'dátum vo formáte ISO',
                time: 'čas vo formáte ISO',
                duration: 'doba trvania ISO',
                ipv4: 'IPv4 adresa',
                ipv6: 'IPv6 adresa',
                mac: 'MAC adresa',
                cidrv4: 'rozsah IPv4',
                cidrv6: 'rozsah IPv6',
                base64: 'reťazec zakódovaný vo formáte base64',
                base64url: 'reťazec zakódovaný vo formáte base64url',
                json_string: 'reťazec vo formáte JSON',
                e164: 'číslo E.164',
                credit_card: 'číslo kreditnej karty',
                currency_code: 'kód meny',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'vstup',
              }),
              (n = { nan: 'NaN', number: 'číslo', string: 'reťazec', function: 'funkcia', array: 'pole' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Neplatn\xfd vstup: očak\xe1van\xe9 instanceof ${i.expected}, obdržan\xe9 ${a}`;
                    return `Neplatn\xfd vstup: očak\xe1van\xe9 ${t}, obdržan\xe9 ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Neplatn\xfd vstup: očak\xe1van\xe9 ${e7(i.values[0])}`;
                    return `Neplatn\xfd vstup: očak\xe1van\xe1 jedna z hodn\xf4t ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Hodnota je pr\xedliš veľk\xe1: ${i.origin ?? 'hodnota'} mus\xed mať ${r}${i.maximum.toString()} ${n.unit ?? 'prvkov'}`;
                    return `Hodnota je pr\xedliš veľk\xe1: ${i.origin ?? 'hodnota'} mus\xed byť ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Hodnota je pr\xedliš mal\xe1: ${i.origin ?? 'hodnota'} mus\xed mať ${r}${i.minimum.toString()} ${n.unit ?? 'prvkov'}`;
                    return `Hodnota je pr\xedliš mal\xe1: ${i.origin ?? 'hodnota'} mus\xed byť ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Neplatn\xfd reťazec: mus\xed zač\xednať na "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Neplatn\xfd reťazec: mus\xed končiť na "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `Neplatn\xfd reťazec: mus\xed obsahovať "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Neplatn\xfd reťazec: mus\xed zodpovedať vzoru ${i.pattern}`;
                    return `Neplatn\xfd form\xe1t ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Neplatn\xe9 č\xedslo: mus\xed byť n\xe1sobkom ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Nezn\xe1me kl\xfače: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Neplatn\xfd kl\xfač v ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Neplatný vstup';
                  case 'invalid_element':
                    return `Neplatn\xe1 hodnota v ${i.origin}`;
                }
              }),
          };
        },
        'sl',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'znakov', verb: 'imeti' },
                file: { unit: 'bajtov', verb: 'imeti' },
                array: { unit: 'elementov', verb: 'imeti' },
                set: { unit: 'elementov', verb: 'imeti' },
                map: { unit: 'elementov', verb: 'imeti' },
              }),
              (r = {
                regex: 'vnos',
                email: 'e-poštni naslov',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO datum in čas',
                date: 'ISO datum',
                time: 'ISO čas',
                duration: 'ISO trajanje',
                ipv4: 'IPv4 naslov',
                ipv6: 'IPv6 naslov',
                mac: 'MAC naslov',
                cidrv4: 'obseg IPv4',
                cidrv6: 'obseg IPv6',
                base64: 'base64 kodiran niz',
                base64url: 'base64url kodiran niz',
                json_string: 'JSON niz',
                e164: 'E.164 številka',
                credit_card: 'številka kreditne kartice',
                currency_code: 'koda valute',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'vnos',
              }),
              (n = { nan: 'NaN', number: 'število', array: 'tabela' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Neveljaven vnos: pričakovano instanceof ${i.expected}, prejeto ${a}`;
                    return `Neveljaven vnos: pričakovano ${t}, prejeto ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Neveljaven vnos: pričakovano ${e7(i.values[0])}`;
                    return `Neveljavna možnost: pričakovano eno izmed ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Preveliko: pričakovano, da bo ${i.origin ?? 'vrednost'} imelo ${r}${i.maximum.toString()} ${n.unit ?? 'elementov'}`;
                    return `Preveliko: pričakovano, da bo ${i.origin ?? 'vrednost'} ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Premajhno: pričakovano, da bo ${i.origin} imelo ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Premajhno: pričakovano, da bo ${i.origin} ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `Neveljaven niz: mora se začeti z "${i.prefix}"`;
                    if ('ends_with' === i.format) return `Neveljaven niz: mora se končati z "${i.suffix}"`;
                    if ('includes' === i.format) return `Neveljaven niz: mora vsebovati "${i.includes}"`;
                    if ('regex' === i.format) return `Neveljaven niz: mora ustrezati vzorcu ${i.pattern}`;
                    return `Neveljaven ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Neveljavno število: mora biti večkratnik ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Neprepoznan${i.keys.length > 1 ? 'i ključi' : ' ključ'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Neveljaven ključ v ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Neveljaven vnos';
                  case 'invalid_element':
                    return `Neveljavna vrednost v ${i.origin}`;
                }
              }),
          };
        },
        'sv',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'tecken', verb: 'att ha' },
                file: { unit: 'bytes', verb: 'att ha' },
                array: { unit: 'objekt', verb: 'att innehålla' },
                set: { unit: 'objekt', verb: 'att innehålla' },
                map: { unit: 'objekt', verb: 'att innehålla' },
              }),
              (r = {
                regex: 'reguljärt uttryck',
                email: 'e-postadress',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO-datum och tid',
                date: 'ISO-datum',
                time: 'ISO-tid',
                duration: 'ISO-varaktighet',
                ipv4: 'IPv4-adress',
                ipv6: 'IPv6-adress',
                mac: 'MAC-adress',
                cidrv4: 'IPv4-spektrum',
                cidrv6: 'IPv6-spektrum',
                base64: 'base64-kodad sträng',
                base64url: 'base64url-kodad sträng',
                json_string: 'JSON-sträng',
                e164: 'E.164-nummer',
                credit_card: 'kreditkortsnummer',
                currency_code: 'valutakod',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'mall-literal',
              }),
              (n = { nan: 'NaN', number: 'antal', array: 'lista' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ogiltig inmatning: f\xf6rv\xe4ntat instanceof ${i.expected}, fick ${a}`;
                    return `Ogiltig inmatning: f\xf6rv\xe4ntat ${t}, fick ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ogiltig inmatning: f\xf6rv\xe4ntat ${e7(i.values[0])}`;
                    return `Ogiltigt val: f\xf6rv\xe4ntade en av ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `F\xf6r stor(t): f\xf6rv\xe4ntade ${i.origin ?? 'värdet'} att ha ${r}${i.maximum.toString()} ${n.unit ?? 'element'}`;
                    return `F\xf6r stor(t): f\xf6rv\xe4ntat ${i.origin ?? 'värdet'} att ha ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `F\xf6r lite(t): f\xf6rv\xe4ntade ${i.origin ?? 'värdet'} att ha ${r}${i.minimum.toString()} ${n.unit}`;
                    return `F\xf6r lite(t): f\xf6rv\xe4ntade ${i.origin ?? 'värdet'} att ha ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Ogiltig str\xe4ng: m\xe5ste b\xf6rja med "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Ogiltig str\xe4ng: m\xe5ste sluta med "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `Ogiltig str\xe4ng: m\xe5ste inneh\xe5lla "${i.includes}"`;
                    if ('regex' === i.format)
                      return `Ogiltig str\xe4ng: m\xe5ste matcha m\xf6nstret "${i.pattern}"`;
                    return `Ogiltig(t) ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Ogiltigt tal: m\xe5ste vara en multipel av ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `${i.keys.length > 1 ? 'Okända nycklar' : 'Okänd nyckel'}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ogiltig nyckel i ${i.origin ?? 'värdet'}`;
                  case 'invalid_union':
                  default:
                    return 'Ogiltig input';
                  case 'invalid_element':
                    return `Ogiltigt v\xe4rde i ${i.origin ?? 'värdet'}`;
                }
              }),
          };
        },
        'ta',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'எழுத்துக்கள்', verb: 'கொண்டிருக்க வேண்டும்' },
                file: { unit: 'பைட்டுகள்', verb: 'கொண்டிருக்க வேண்டும்' },
                array: { unit: 'உறுப்புகள்', verb: 'கொண்டிருக்க வேண்டும்' },
                set: { unit: 'உறுப்புகள்', verb: 'கொண்டிருக்க வேண்டும்' },
                map: { unit: 'உறுப்புகள்', verb: 'கொண்டிருக்க வேண்டும்' },
              }),
              (r = {
                regex: 'உள்ளீடு',
                email: 'மின்னஞ்சல் முகவரி',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO தேதி நேரம்',
                date: 'ISO தேதி',
                time: 'ISO நேரம்',
                duration: 'ISO கால அளவு',
                ipv4: 'IPv4 முகவரி',
                ipv6: 'IPv6 முகவரி',
                mac: 'MAC முகவரி',
                cidrv4: 'IPv4 வரம்பு',
                cidrv6: 'IPv6 வரம்பு',
                base64: 'base64-encoded சரம்',
                base64url: 'base64url-encoded சரம்',
                json_string: 'JSON சரம்',
                e164: 'E.164 எண்',
                credit_card: 'கடன் அட்டை எண்',
                currency_code: 'நாணயக் குறியீடு',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'input',
              }),
              (n = { nan: 'NaN', number: 'எண்', array: 'அணி', null: 'வெறுமை' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `தவறான உள்ளீடு: எதிர்பார்க்கப்பட்டது instanceof ${i.expected}, பெறப்பட்டது ${a}`;
                    return `தவறான உள்ளீடு: எதிர்பார்க்கப்பட்டது ${t}, பெறப்பட்டது ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `தவறான உள்ளீடு: எதிர்பார்க்கப்பட்டது ${e7(i.values[0])}`;
                    return `தவறான விருப்பம்: எதிர்பார்க்கப்பட்டது ${ek(i.values, '|')} இல் ஒன்று`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `மிக பெரியது: எதிர்பார்க்கப்பட்டது ${i.origin ?? 'மதிப்பு'} ${r}${i.maximum.toString()} ${n.unit ?? 'உறுப்புகள்'} ஆக இருக்க வேண்டும்`;
                    return `மிக பெரியது: எதிர்பார்க்கப்பட்டது ${i.origin ?? 'மதிப்பு'} ${r}${i.maximum.toString()} ஆக இருக்க வேண்டும்`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `மிகச் சிறியது: எதிர்பார்க்கப்பட்டது ${i.origin} ${r}${i.minimum.toString()} ${n.unit} ஆக இருக்க வேண்டும்`;
                    return `மிகச் சிறியது: எதிர்பார்க்கப்பட்டது ${i.origin} ${r}${i.minimum.toString()} ஆக இருக்க வேண்டும்`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `தவறான சரம்: "${i.prefix}" இல் தொடங்க வேண்டும்`;
                    if ('ends_with' === i.format) return `தவறான சரம்: "${i.suffix}" இல் முடிவடைய வேண்டும்`;
                    if ('includes' === i.format) return `தவறான சரம்: "${i.includes}" ஐ உள்ளடக்க வேண்டும்`;
                    if ('regex' === i.format)
                      return `தவறான சரம்: ${i.pattern} முறைபாட்டுடன் பொருந்த வேண்டும்`;
                    return `தவறான ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `தவறான எண்: ${i.divisor} இன் பலமாக இருக்க வேண்டும்`;
                  case 'unrecognized_keys':
                    return `அடையாளம் தெரியாத விசை${i.keys.length > 1 ? 'கள்' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `${i.origin} இல் தவறான விசை`;
                  case 'invalid_union':
                  default:
                    return 'தவறான உள்ளீடு';
                  case 'invalid_element':
                    return `${i.origin} இல் தவறான மதிப்பு`;
                }
              }),
          };
        },
        'tg',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'аломат', verb: 'дошта бошад' },
                file: { unit: 'байт', verb: 'дошта бошад' },
                array: { unit: 'унсур', verb: 'дошта бошад' },
                set: { unit: 'унсур', verb: 'дошта бошад' },
                map: { unit: 'сабт', verb: 'дошта бошад' },
              }),
              (r = {
                regex: 'вуруд',
                email: 'суроғаи email',
                url: 'URL',
                emoji: 'эмоҷи',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'санаву вақти ISO',
                date: 'санаи ISO',
                time: 'вақти ISO',
                duration: 'давомнокии ISO',
                ipv4: 'суроғаи IPv4',
                ipv6: 'суроғаи IPv6',
                mac: 'суроғаи MAC',
                cidrv4: 'маҳдудаи IPv4',
                cidrv6: 'маҳдудаи IPv6',
                base64: 'сатри дар формати base64',
                base64url: 'сатри дар формати base64url',
                json_string: 'сатри JSON',
                e164: 'рақами E.164',
                credit_card: 'рақами корти кредитӣ',
                currency_code: 'рамзи асъор',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'вуруд',
              }),
              (n = {
                nan: 'NaN',
                number: 'рақам',
                string: 'сатр',
                array: 'массив',
                object: 'объект',
                date: 'сана',
              }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    return `Вуруди нодуруст: ${t} интизор мерафт, ${a} гирифта шуд`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Вуруди нодуруст: ${e7(i.values[0])} интизор мерафт`;
                    return `Интихоби нодуруст: яке аз ${ek(i.values, '|')} интизор мерафт`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Хеле калон: ${i.origin ?? 'қимат'} бояд ${r}${i.maximum.toString()} ${n.unit} ${n.verb}`;
                    return `Хеле калон: ${i.origin ?? 'қимат'} бояд ${r}${i.maximum.toString()} бошад`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Хеле хурд: ${i.origin} бояд ${r}${i.minimum.toString()} ${n.unit} ${n.verb}`;
                    return `Хеле хурд: ${i.origin} бояд ${r}${i.minimum.toString()} бошад`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `Сатри нодуруст: бояд бо "${i.prefix}" оғоз шавад`;
                    if ('ends_with' === i.format) return `Сатри нодуруст: бояд бо "${i.suffix}" анҷом ёбад`;
                    if ('includes' === i.format)
                      return `Сатри нодуруст: бояд "${i.includes}"-ро дар бар гирад`;
                    if ('regex' === i.format)
                      return `Сатри нодуруст: бояд ба намунаи ${i.pattern} мувофиқат кунад`;
                    return `${r[i.format] ?? i.format}-и нодуруст`;
                  case 'not_multiple_of':
                    return `Рақами нодуруст: бояд ба ${i.divisor} бе бақия тақсим шавад`;
                  case 'unrecognized_keys':
                    return `Калид${i.keys.length > 1 ? 'ҳои' : 'и'} номаълум: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Калиди нодуруст дар ${i.origin}`;
                  case 'invalid_union':
                    if (i.options && Array.isArray(i.options) && i.options.length > 0) {
                      let t = i.options.map((t) => `'${t}'`).join(' | ');
                      return `Қимати нодурусти дискриминатор: ${t} интизор мерафт`;
                    }
                    return 'Вуруди нодуруст';
                  case 'invalid_element':
                    return `Қимати нодуруст дар ${i.origin}`;
                  default:
                    return 'Вуруди нодуруст';
                }
              }),
          };
        },
        'th',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'ตัวอักษร', verb: 'ควรมี' },
                file: { unit: 'ไบต์', verb: 'ควรมี' },
                array: { unit: 'รายการ', verb: 'ควรมี' },
                set: { unit: 'รายการ', verb: 'ควรมี' },
                map: { unit: 'รายการ', verb: 'ควรมี' },
              }),
              (r = {
                regex: 'ข้อมูลที่ป้อน',
                email: 'ที่อยู่อีเมล',
                url: 'URL',
                emoji: 'อิโมจิ',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'วันที่เวลาแบบ ISO',
                date: 'วันที่แบบ ISO',
                time: 'เวลาแบบ ISO',
                duration: 'ช่วงเวลาแบบ ISO',
                ipv4: 'ที่อยู่ IPv4',
                ipv6: 'ที่อยู่ IPv6',
                mac: 'ที่อยู่ MAC',
                cidrv4: 'ช่วง IP แบบ IPv4',
                cidrv6: 'ช่วง IP แบบ IPv6',
                base64: 'ข้อความแบบ Base64',
                base64url: 'ข้อความแบบ Base64 สำหรับ URL',
                json_string: 'ข้อความแบบ JSON',
                e164: 'เบอร์โทรศัพท์ระหว่างประเทศ (E.164)',
                credit_card: 'หมายเลขบัตรเครดิต',
                currency_code: 'รหัสสกุลเงิน',
                iban: 'IBAN',
                jwt: 'โทเคน JWT',
                template_literal: 'ข้อมูลที่ป้อน',
              }),
              (n = { nan: 'NaN', number: 'ตัวเลข', array: 'อาร์เรย์ (Array)', null: 'ไม่มีค่า (null)' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `ประเภทข้อมูลไม่ถูกต้อง: ควรเป็น instanceof ${i.expected} แต่ได้รับ ${a}`;
                    return `ประเภทข้อมูลไม่ถูกต้อง: ควรเป็น ${t} แต่ได้รับ ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `ค่าไม่ถูกต้อง: ควรเป็น ${e7(i.values[0])}`;
                    return `ตัวเลือกไม่ถูกต้อง: ควรเป็นหนึ่งใน ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? 'ไม่เกิน' : 'น้อยกว่า',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `เกินกำหนด: ${i.origin ?? 'ค่า'} ควรมี${r} ${i.maximum.toString()} ${n.unit ?? 'รายการ'}`;
                    return `เกินกำหนด: ${i.origin ?? 'ค่า'} ควรมี${r} ${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? 'อย่างน้อย' : 'มากกว่า',
                      n = t[i.origin] ?? null;
                    if (n) return `น้อยกว่ากำหนด: ${i.origin} ควรมี${r} ${i.minimum.toString()} ${n.unit}`;
                    return `น้อยกว่ากำหนด: ${i.origin} ควรมี${r} ${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `รูปแบบไม่ถูกต้อง: ข้อความต้องขึ้นต้นด้วย "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `รูปแบบไม่ถูกต้อง: ข้อความต้องลงท้ายด้วย "${i.suffix}"`;
                    if ('includes' === i.format)
                      return `รูปแบบไม่ถูกต้อง: ข้อความต้องมี "${i.includes}" อยู่ในข้อความ`;
                    if ('regex' === i.format)
                      return `รูปแบบไม่ถูกต้อง: ต้องตรงกับรูปแบบที่กำหนด ${i.pattern}`;
                    return `รูปแบบไม่ถูกต้อง: ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `ตัวเลขไม่ถูกต้อง: ต้องเป็นจำนวนที่หารด้วย ${i.divisor} ได้ลงตัว`;
                  case 'unrecognized_keys':
                    return `พบคีย์ที่ไม่รู้จัก: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `คีย์ไม่ถูกต้องใน ${i.origin}`;
                  case 'invalid_union':
                    return 'ข้อมูลไม่ถูกต้อง: ไม่ตรงกับรูปแบบยูเนียนที่กำหนดไว้';
                  case 'invalid_element':
                    return `ข้อมูลไม่ถูกต้องใน ${i.origin}`;
                  default:
                    return 'ข้อมูลไม่ถูกต้อง';
                }
              }),
          };
        },
        'tk',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'simwol', verb: 'bolmaly' },
                file: { unit: 'baýt', verb: 'bolmaly' },
                array: { unit: 'elementler', verb: 'bolmaly' },
                set: { unit: 'elementler', verb: 'bolmaly' },
                map: { unit: 'elementler', verb: 'bolmaly' },
              }),
              (r = {
                regex: 'giriş',
                email: 'e-poçta salgysy',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO sene we wagt',
                date: 'ISO sene',
                time: 'ISO wagt',
                duration: 'ISO wagt aralygy',
                ipv4: 'IPv4 salgysy',
                ipv6: 'IPv6 salgysy',
                mac: 'MAC salgysy',
                cidrv4: 'IPv4 aralygy',
                cidrv6: 'IPv6 aralygy',
                base64: 'base64 bilen şifrlenen setir',
                base64url: 'base64url bilen şifrlenen setir',
                json_string: 'JSON setiri',
                e164: 'E.164 nomeri',
                credit_card: 'kredit kartynyň nomeri',
                currency_code: 'walýuta kody',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'şablon',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    return `N\xe4dogry baha: garaşylan ${t} \xfderine ${a} alyndy`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `N\xe4dogry baha: ${e7(i.values[0])} bolmaly`;
                    return `N\xe4dogry sa\xfdlaw: aşakdakylardan biri bolmaly: ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Has uly: garaşyl\xfdan ${i.origin ?? 'baha'} ${r} ${i.maximum.toString()} ${n.unit ?? 'element'}`;
                    return `Has uly: garaşyl\xfdan ${i.origin ?? 'baha'} ${r} ${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Has ki\xe7i: garaşyl\xfdan ${i.origin} ${r} ${i.minimum.toString()} ${n.unit}`;
                    return `Has ki\xe7i: garaşyl\xfdan ${i.origin} ${r} ${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `N\xe4dogry setir: "${i.prefix}" bilen başlamaly`;
                    if ('ends_with' === i.format) return `N\xe4dogry setir: "${i.suffix}" bilen gutarmaly`;
                    if ('includes' === i.format) return `N\xe4dogry setir: "${i.includes}" saklamaly`;
                    if ('regex' === i.format) return `N\xe4dogry setir: ${i.pattern} nusga la\xfdyk bolmaly`;
                    return `N\xe4dogry ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `N\xe4dogry san: ${i.divisor} bilen galyndysyz b\xf6l\xfcnmeli`;
                  case 'unrecognized_keys':
                    return `Tanalma\xfdan a\xe7ar${i.keys.length > 1 ? 'lar' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `${i.origin} i\xe7inde n\xe4dogry a\xe7ar`;
                  case 'invalid_union':
                  default:
                    return 'Nädogry baha';
                  case 'invalid_element':
                    return `${i.origin} i\xe7inde n\xe4dogry baha`;
                }
              }),
          };
        },
        'tr',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'karakter', verb: 'olmalı' },
                file: { unit: 'bayt', verb: 'olmalı' },
                array: { unit: 'öğe', verb: 'olmalı' },
                set: { unit: 'öğe', verb: 'olmalı' },
                map: { unit: 'öğe', verb: 'olmalı' },
              }),
              (r = {
                regex: 'girdi',
                email: 'e-posta adresi',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO tarih ve saat',
                date: 'ISO tarih',
                time: 'ISO saat',
                duration: 'ISO süre',
                ipv4: 'IPv4 adresi',
                ipv6: 'IPv6 adresi',
                mac: 'MAC adresi',
                cidrv4: 'IPv4 aralığı',
                cidrv6: 'IPv6 aralığı',
                base64: 'base64 ile şifrelenmiş metin',
                base64url: 'base64url ile şifrelenmiş metin',
                json_string: 'JSON dizesi',
                e164: 'E.164 sayısı',
                credit_card: 'kredi kartı numarası',
                currency_code: 'para birimi kodu',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'Şablon dizesi',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ge\xe7ersiz değer: beklenen instanceof ${i.expected}, alınan ${a}`;
                    return `Ge\xe7ersiz değer: beklenen ${t}, alınan ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ge\xe7ersiz değer: beklenen ${e7(i.values[0])}`;
                    return `Ge\xe7ersiz se\xe7enek: aşağıdakilerden biri olmalı: ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `\xc7ok b\xfcy\xfck: beklenen ${i.origin ?? 'değer'} ${r}${i.maximum.toString()} ${n.unit ?? 'öğe'}`;
                    return `\xc7ok b\xfcy\xfck: beklenen ${i.origin ?? 'değer'} ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `\xc7ok k\xfc\xe7\xfck: beklenen ${i.origin} ${r}${i.minimum.toString()} ${n.unit}`;
                    return `\xc7ok k\xfc\xe7\xfck: beklenen ${i.origin} ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `Ge\xe7ersiz metin: "${i.prefix}" ile başlamalı`;
                    if ('ends_with' === i.format) return `Ge\xe7ersiz metin: "${i.suffix}" ile bitmeli`;
                    if ('includes' === i.format) return `Ge\xe7ersiz metin: "${i.includes}" i\xe7ermeli`;
                    if ('regex' === i.format) return `Ge\xe7ersiz metin: ${i.pattern} desenine uymalı`;
                    return `Ge\xe7ersiz ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Ge\xe7ersiz sayı: ${i.divisor} ile tam b\xf6l\xfcnebilmeli`;
                  case 'unrecognized_keys':
                    return `Tanınmayan anahtar${i.keys.length > 1 ? 'lar' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `${i.origin} i\xe7inde ge\xe7ersiz anahtar`;
                  case 'invalid_union':
                  default:
                    return 'Geçersiz değer';
                  case 'invalid_element':
                    return `${i.origin} i\xe7inde ge\xe7ersiz değer`;
                }
              }),
          };
        },
        'ua',
        0,
        function () {
          return on();
        },
        'uk',
        0,
        on,
        'ur',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'حروف', verb: 'ہونا' },
                file: { unit: 'بائٹس', verb: 'ہونا' },
                array: { unit: 'آئٹمز', verb: 'ہونا' },
                set: { unit: 'آئٹمز', verb: 'ہونا' },
                map: { unit: 'آئٹمز', verb: 'ہونا' },
              }),
              (r = {
                regex: 'ان پٹ',
                email: 'ای میل ایڈریس',
                url: 'یو آر ایل',
                emoji: 'ایموجی',
                uuid: 'یو یو آئی ڈی',
                uuidv4: 'یو یو آئی ڈی وی 4',
                uuidv6: 'یو یو آئی ڈی وی 6',
                nanoid: 'نینو آئی ڈی',
                guid: 'جی یو آئی ڈی',
                cuid: 'سی یو آئی ڈی',
                cuid2: 'سی یو آئی ڈی 2',
                ulid: 'یو ایل آئی ڈی',
                xid: 'ایکس آئی ڈی',
                ksuid: 'کے ایس یو آئی ڈی',
                datetime: 'آئی ایس او ڈیٹ ٹائم',
                date: 'آئی ایس او تاریخ',
                time: 'آئی ایس او وقت',
                duration: 'آئی ایس او مدت',
                ipv4: 'آئی پی وی 4 ایڈریس',
                ipv6: 'آئی پی وی 6 ایڈریس',
                mac: 'ایم اے سی ایڈریس',
                cidrv4: 'آئی پی وی 4 رینج',
                cidrv6: 'آئی پی وی 6 رینج',
                base64: 'بیس 64 ان کوڈڈ سٹرنگ',
                base64url: 'بیس 64 یو آر ایل ان کوڈڈ سٹرنگ',
                json_string: 'جے ایس او این سٹرنگ',
                e164: 'ای 164 نمبر',
                credit_card: 'کریڈٹ کارڈ نمبر',
                currency_code: 'کرنسی کوڈ',
                iban: 'IBAN',
                jwt: 'جے ڈبلیو ٹی',
                template_literal: 'ان پٹ',
              }),
              (n = { nan: 'NaN', number: 'نمبر', array: 'آرے', null: 'نل' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `غلط ان پٹ: instanceof ${i.expected} متوقع تھا، ${a} موصول ہوا`;
                    return `غلط ان پٹ: ${t} متوقع تھا، ${a} موصول ہوا`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `غلط ان پٹ: ${e7(i.values[0])} متوقع تھا`;
                    return `غلط آپشن: ${ek(i.values, '|')} میں سے ایک متوقع تھا`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `بہت بڑا: ${i.origin ?? 'ویلیو'} کے ${r}${i.maximum.toString()} ${n.unit ?? 'عناصر'} ہونے متوقع تھے`;
                    return `بہت بڑا: ${i.origin ?? 'ویلیو'} کا ${r}${i.maximum.toString()} ہونا متوقع تھا`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `بہت چھوٹا: ${i.origin} کے ${r}${i.minimum.toString()} ${n.unit} ہونے متوقع تھے`;
                    return `بہت چھوٹا: ${i.origin} کا ${r}${i.minimum.toString()} ہونا متوقع تھا`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `غلط سٹرنگ: "${i.prefix}" سے شروع ہونا چاہیے`;
                    if ('ends_with' === i.format) return `غلط سٹرنگ: "${i.suffix}" پر ختم ہونا چاہیے`;
                    if ('includes' === i.format) return `غلط سٹرنگ: "${i.includes}" شامل ہونا چاہیے`;
                    if ('regex' === i.format) return `غلط سٹرنگ: پیٹرن ${i.pattern} سے میچ ہونا چاہیے`;
                    return `غلط ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `غلط نمبر: ${i.divisor} کا مضاعف ہونا چاہیے`;
                  case 'unrecognized_keys':
                    return `غیر تسلیم شدہ کی${i.keys.length > 1 ? 'ز' : ''}: ${ek(i.keys, '، ')}`;
                  case 'invalid_key':
                    return `${i.origin} میں غلط کی`;
                  case 'invalid_union':
                  default:
                    return 'غلط ان پٹ';
                  case 'invalid_element':
                    return `${i.origin} میں غلط ویلیو`;
                }
              }),
          };
        },
        'uz',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'belgi', verb: 'bo‘lishi kerak' },
                file: { unit: 'bayt', verb: 'bo‘lishi kerak' },
                array: { unit: 'element', verb: 'bo‘lishi kerak' },
                set: { unit: 'element', verb: 'bo‘lishi kerak' },
                map: { unit: 'yozuv', verb: 'bo‘lishi kerak' },
              }),
              (r = {
                regex: 'kirish',
                email: 'elektron pochta manzili',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO sana va vaqti',
                date: 'ISO sana',
                time: 'ISO vaqt',
                duration: 'ISO davomiylik',
                ipv4: 'IPv4 manzil',
                ipv6: 'IPv6 manzil',
                mac: 'MAC manzil',
                cidrv4: 'IPv4 diapazon',
                cidrv6: 'IPv6 diapazon',
                base64: 'base64 kodlangan satr',
                base64url: 'base64url kodlangan satr',
                json_string: 'JSON satr',
                e164: 'E.164 raqam',
                credit_card: 'kredit karta raqami',
                currency_code: 'valyuta kodi',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'kirish',
              }),
              (n = { nan: 'NaN', number: 'raqam', array: 'massiv' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Noto‘g‘ri kirish: kutilgan instanceof ${i.expected}, qabul qilingan ${a}`;
                    return `Noto‘g‘ri kirish: kutilgan ${t}, qabul qilingan ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Noto‘g‘ri kirish: kutilgan ${e7(i.values[0])}`;
                    return `Noto‘g‘ri variant: quyidagilardan biri kutilgan ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Juda katta: kutilgan ${i.origin ?? 'qiymat'} ${r}${i.maximum.toString()} ${n.unit} ${n.verb}`;
                    return `Juda katta: kutilgan ${i.origin ?? 'qiymat'} ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Juda kichik: kutilgan ${i.origin} ${r}${i.minimum.toString()} ${n.unit} ${n.verb}`;
                    return `Juda kichik: kutilgan ${i.origin} ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Noto‘g‘ri satr: "${i.prefix}" bilan boshlanishi kerak`;
                    if ('ends_with' === i.format) return `Noto‘g‘ri satr: "${i.suffix}" bilan tugashi kerak`;
                    if ('includes' === i.format)
                      return `Noto‘g‘ri satr: "${i.includes}" ni o‘z ichiga olishi kerak`;
                    if ('regex' === i.format)
                      return `Noto‘g‘ri satr: ${i.pattern} shabloniga mos kelishi kerak`;
                    return `Noto‘g‘ri ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Noto‘g‘ri raqam: ${i.divisor} ning karralisi bo‘lishi kerak`;
                  case 'unrecognized_keys':
                    return `Noma’lum kalit${i.keys.length > 1 ? 'lar' : ''}: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `${i.origin} dagi kalit noto‘g‘ri`;
                  case 'invalid_union':
                  default:
                    return 'Noto‘g‘ri kirish';
                  case 'invalid_element':
                    return `${i.origin} da noto‘g‘ri qiymat`;
                }
              }),
          };
        },
        'vi',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'ký tự', verb: 'có' },
                file: { unit: 'byte', verb: 'có' },
                array: { unit: 'phần tử', verb: 'có' },
                set: { unit: 'phần tử', verb: 'có' },
                map: { unit: 'phần tử', verb: 'có' },
              }),
              (r = {
                regex: 'đầu vào',
                email: 'địa chỉ email',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ngày giờ ISO',
                date: 'ngày ISO',
                time: 'giờ ISO',
                duration: 'khoảng thời gian ISO',
                ipv4: 'địa chỉ IPv4',
                ipv6: 'địa chỉ IPv6',
                mac: 'địa chỉ MAC',
                cidrv4: 'dải IPv4',
                cidrv6: 'dải IPv6',
                base64: 'chuỗi mã hóa base64',
                base64url: 'chuỗi mã hóa base64url',
                json_string: 'chuỗi JSON',
                e164: 'số E.164',
                credit_card: 'số thẻ tín dụng',
                currency_code: 'mã tiền tệ',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'đầu vào',
              }),
              (n = { nan: 'NaN', number: 'số', array: 'mảng' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Đầu v\xe0o kh\xf4ng hợp lệ: mong đợi instanceof ${i.expected}, nhận được ${a}`;
                    return `Đầu v\xe0o kh\xf4ng hợp lệ: mong đợi ${t}, nhận được ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `Đầu v\xe0o kh\xf4ng hợp lệ: mong đợi ${e7(i.values[0])}`;
                    return `T\xf9y chọn kh\xf4ng hợp lệ: mong đợi một trong c\xe1c gi\xe1 trị ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Qu\xe1 lớn: mong đợi ${i.origin ?? 'giá trị'} ${n.verb} ${r}${i.maximum.toString()} ${n.unit ?? 'phần tử'}`;
                    return `Qu\xe1 lớn: mong đợi ${i.origin ?? 'giá trị'} ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `Qu\xe1 nhỏ: mong đợi ${i.origin} ${n.verb} ${r}${i.minimum.toString()} ${n.unit}`;
                    return `Qu\xe1 nhỏ: mong đợi ${i.origin} ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format)
                      return `Chuỗi kh\xf4ng hợp lệ: phải bắt đầu bằng "${i.prefix}"`;
                    if ('ends_with' === i.format)
                      return `Chuỗi kh\xf4ng hợp lệ: phải kết th\xfac bằng "${i.suffix}"`;
                    if ('includes' === i.format) return `Chuỗi kh\xf4ng hợp lệ: phải bao gồm "${i.includes}"`;
                    if ('regex' === i.format) return `Chuỗi kh\xf4ng hợp lệ: phải khớp với mẫu ${i.pattern}`;
                    return `${r[i.format] ?? i.format} kh\xf4ng hợp lệ`;
                  case 'not_multiple_of':
                    return `Số kh\xf4ng hợp lệ: phải l\xe0 bội số của ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Kh\xf3a kh\xf4ng được nhận dạng: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Kh\xf3a kh\xf4ng hợp lệ trong ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Đầu vào không hợp lệ';
                  case 'invalid_element':
                    return `Gi\xe1 trị kh\xf4ng hợp lệ trong ${i.origin}`;
                }
              }),
          };
        },
        'yo',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: 'àmi', verb: 'ní' },
                file: { unit: 'bytes', verb: 'ní' },
                array: { unit: 'nkan', verb: 'ní' },
                set: { unit: 'nkan', verb: 'ní' },
                map: { unit: 'nkan', verb: 'ní' },
              }),
              (r = {
                regex: 'ẹ̀rọ ìbáwọlé',
                email: 'àdírẹ́sì ìmẹ́lì',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'àkókò ISO',
                date: 'ọjọ́ ISO',
                time: 'àkókò ISO',
                duration: 'àkókò tó pé ISO',
                ipv4: 'àdírẹ́sì IPv4',
                ipv6: 'àdírẹ́sì IPv6',
                mac: 'àdírẹ́sì MAC',
                cidrv4: 'àgbègbè IPv4',
                cidrv6: 'àgbègbè IPv6',
                base64: 'ọ̀rọ̀ tí a kọ́ ní base64',
                base64url: 'ọ̀rọ̀ base64url',
                json_string: 'ọ̀rọ̀ JSON',
                e164: 'nọ́mbà E.164',
                credit_card: 'nọmba kaadi gbese',
                currency_code: 'koodu owó',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: 'ẹ̀rọ ìbáwọlé',
              }),
              (n = { nan: 'NaN', number: 'nọ́mbà', array: 'akopọ' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `\xccb\xe1wọl\xe9 aṣ\xecṣe: a n\xed l\xe1ti fi instanceof ${i.expected}, \xe0mọ̀ a r\xed ${a}`;
                    return `\xccb\xe1wọl\xe9 aṣ\xecṣe: a n\xed l\xe1ti fi ${t}, \xe0mọ̀ a r\xed ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `\xccb\xe1wọl\xe9 aṣ\xecṣe: a n\xed l\xe1ti fi ${e7(i.values[0])}`;
                    return `\xc0ṣ\xe0y\xe0n aṣ\xecṣe: yan ọ̀kan l\xe1ra ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `T\xf3 pọ̀ j\xf9: a n\xed l\xe1ti jẹ́ p\xe9 ${i.origin ?? 'iye'} ${n.verb} ${r}${i.maximum} ${n.unit}`;
                    return `T\xf3 pọ̀ j\xf9: a n\xed l\xe1ti jẹ́ ${r}${i.maximum}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `K\xe9r\xe9 ju: a n\xed l\xe1ti jẹ́ p\xe9 ${i.origin} ${n.verb} ${r}${i.minimum} ${n.unit}`;
                    return `K\xe9r\xe9 ju: a n\xed l\xe1ti jẹ́ ${r}${i.minimum}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `Ọ̀rọ̀ aṣ\xecṣe: gbọ́dọ̀ bẹ̀rẹ̀ pẹ̀l\xfa "${i.prefix}"`;
                    if ('ends_with' === i.format) return `Ọ̀rọ̀ aṣ\xecṣe: gbọ́dọ̀ par\xed pẹ̀l\xfa "${i.suffix}"`;
                    if ('includes' === i.format) return `Ọ̀rọ̀ aṣ\xecṣe: gbọ́dọ̀ n\xed "${i.includes}"`;
                    if ('regex' === i.format) return `Ọ̀rọ̀ aṣ\xecṣe: gbọ́dọ̀ b\xe1 \xe0pẹẹrẹ mu ${i.pattern}`;
                    return `Aṣ\xecṣe: ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `Nọ́mb\xe0 aṣ\xecṣe: gbọ́dọ̀ jẹ́ \xe8y\xe0 p\xedp\xedn ti ${i.divisor}`;
                  case 'unrecognized_keys':
                    return `Bọt\xecn\xec \xe0\xecmọ̀: ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Bọt\xecn\xec aṣ\xecṣe n\xedn\xfa ${i.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Ìbáwọlé aṣìṣe';
                  case 'invalid_element':
                    return `Iye aṣ\xecṣe n\xedn\xfa ${i.origin}`;
                }
              }),
          };
        },
        'zhCN',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: '字符', verb: '包含' },
                file: { unit: '字节', verb: '包含' },
                array: { unit: '项', verb: '包含' },
                set: { unit: '项', verb: '包含' },
                map: { unit: '项', verb: '包含' },
              }),
              (r = {
                regex: '输入',
                email: '电子邮件',
                url: 'URL',
                emoji: '表情符号',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO日期时间',
                date: 'ISO日期',
                time: 'ISO时间',
                duration: 'ISO时长',
                ipv4: 'IPv4地址',
                ipv6: 'IPv6地址',
                mac: 'MAC地址',
                cidrv4: 'IPv4网段',
                cidrv6: 'IPv6网段',
                base64: 'base64编码字符串',
                base64url: 'base64url编码字符串',
                json_string: 'JSON字符串',
                e164: 'E.164号码',
                credit_card: '信用卡号',
                currency_code: '货币代码',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: '输入',
              }),
              (n = { nan: 'NaN', number: '数字', array: '数组', null: '空值(null)' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `无效输入：期望 instanceof ${i.expected}，实际接收 ${a}`;
                    return `无效输入：期望 ${t}，实际接收 ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `无效输入：期望 ${e7(i.values[0])}`;
                    return `无效选项：期望以下之一 ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `数值过大：期望 ${i.origin ?? '值'} ${r}${i.maximum.toString()} ${n.unit ?? '个元素'}`;
                    return `数值过大：期望 ${i.origin ?? '值'} ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) return `数值过小：期望 ${i.origin} ${r}${i.minimum.toString()} ${n.unit}`;
                    return `数值过小：期望 ${i.origin} ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `无效字符串：必须以 "${i.prefix}" 开头`;
                    if ('ends_with' === i.format) return `无效字符串：必须以 "${i.suffix}" 结尾`;
                    if ('includes' === i.format) return `无效字符串：必须包含 "${i.includes}"`;
                    if ('regex' === i.format) return `无效字符串：必须满足正则表达式 ${i.pattern}`;
                    return `无效${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `无效数字：必须是 ${i.divisor} 的倍数`;
                  case 'unrecognized_keys':
                    return `出现未知的键(key): ${ek(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `${i.origin} 中的键(key)无效`;
                  case 'invalid_union':
                  default:
                    return '无效输入';
                  case 'invalid_element':
                    return `${i.origin} 中包含无效值(value)`;
                }
              }),
          };
        },
        'zhTW',
        0,
        function () {
          let t, r, n;
          return {
            localeError:
              ((t = {
                string: { unit: '字元', verb: '擁有' },
                file: { unit: '位元組', verb: '擁有' },
                array: { unit: '項目', verb: '擁有' },
                set: { unit: '項目', verb: '擁有' },
                map: { unit: '項目', verb: '擁有' },
              }),
              (r = {
                regex: '輸入',
                email: '郵件地址',
                url: 'URL',
                emoji: 'emoji',
                uuid: 'UUID',
                uuidv4: 'UUIDv4',
                uuidv6: 'UUIDv6',
                nanoid: 'nanoid',
                guid: 'GUID',
                cuid: 'cuid',
                cuid2: 'cuid2',
                ulid: 'ULID',
                xid: 'XID',
                ksuid: 'KSUID',
                datetime: 'ISO 日期時間',
                date: 'ISO 日期',
                time: 'ISO 時間',
                duration: 'ISO 期間',
                ipv4: 'IPv4 位址',
                ipv6: 'IPv6 位址',
                mac: 'MAC 位址',
                cidrv4: 'IPv4 範圍',
                cidrv6: 'IPv6 範圍',
                base64: 'base64 編碼字串',
                base64url: 'base64url 編碼字串',
                json_string: 'JSON 字串',
                e164: 'E.164 數值',
                credit_card: '信用卡號',
                currency_code: '貨幣代碼',
                iban: 'IBAN',
                jwt: 'JWT',
                template_literal: '輸入',
              }),
              (n = { nan: 'NaN' }),
              (i) => {
                switch (i.code) {
                  case 'invalid_type': {
                    let t = n[i.expected] ?? i.expected,
                      r = t_(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `無效的輸入值：預期為 instanceof ${i.expected}，但收到 ${a}`;
                    return `無效的輸入值：預期為 ${t}，但收到 ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `無效的輸入值：預期為 ${e7(i.values[0])}`;
                    return `無效的選項：預期為以下其中之一 ${ek(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n)
                      return `數值過大：預期 ${i.origin ?? '值'} 應為 ${r}${i.maximum.toString()} ${n.unit ?? '個元素'}`;
                    return `數值過大：預期 ${i.origin ?? '值'} 應為 ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) return `數值過小：預期 ${i.origin} 應為 ${r}${i.minimum.toString()} ${n.unit}`;
                    return `數值過小：預期 ${i.origin} 應為 ${r}${i.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === i.format) return `無效的字串：必須以 "${i.prefix}" 開頭`;
                    if ('ends_with' === i.format) return `無效的字串：必須以 "${i.suffix}" 結尾`;
                    if ('includes' === i.format) return `無效的字串：必須包含 "${i.includes}"`;
                    if ('regex' === i.format) return `無效的字串：必須符合格式 ${i.pattern}`;
                    return `無效的 ${r[i.format] ?? i.format}`;
                  case 'not_multiple_of':
                    return `無效的數字：必須為 ${i.divisor} 的倍數`;
                  case 'unrecognized_keys':
                    return `無法識別的鍵值${i.keys.length > 1 ? '們' : ''}：${ek(i.keys, '、')}`;
                  case 'invalid_key':
                    return `${i.origin} 中有無效的鍵值`;
                  case 'invalid_union':
                  default:
                    return '無效的輸入值';
                  case 'invalid_element':
                    return `${i.origin} 中有無效的值`;
                }
              }),
          };
        },
      ],
      70405,
    );
    var oi = t.i(70405);
    let oa = Symbol('ZodOutput'),
      oo = Symbol('ZodInput');
    class os {
      constructor() {
        ((this._map = new WeakMap()), (this._idmap = new Map()));
      }
      add(t, ...r) {
        let n = r[0];
        return (
          this._map.set(t, n),
          n && 'object' == typeof n && 'id' in n && this._idmap.set(n.id, t),
          this
        );
      }
      clear() {
        return ((this._map = new WeakMap()), (this._idmap = new Map()), this);
      }
      remove(t) {
        let r = this._map.get(t);
        return (
          r && 'object' == typeof r && 'id' in r && this._idmap.delete(r.id),
          this._map.delete(t),
          this
        );
      }
      get(t) {
        let r = t._zod.parent;
        if (r) {
          let n = { ...(this.get(r) ?? {}) };
          delete n.id;
          let i = { ...n, ...this._map.get(t) };
          return Object.keys(i).length ? i : void 0;
        }
        return this._map.get(t);
      }
      has(t) {
        return this._map.has(t);
      }
    }
    function ou() {
      return new os();
    }
    (s = globalThis).__zod_globalRegistry ?? (s.__zod_globalRegistry = ou());
    let ol = globalThis.__zod_globalRegistry;
    (t.s(
      ['$ZodRegistry', 0, os, '$input', 0, oo, '$output', 0, oa, 'globalRegistry', 0, ol, 'registry', 0, ou],
      10363,
    ),
      t.i(10363),
      t.i(63827));
    let od = Symbol.for('zod.compile.invalid'),
      oc = Symbol.for('zod.compile.fallback');
    class of extends Error {
      constructor(t = 'z.compile does not support async refinements, transforms, or checks') {
        (super(t), (this.name = 'ZodCompileAsyncError'));
      }
    }
    class om extends Error {
      constructor(t, r = !0) {
        (super(`z.compile does not support ${t}; this schema must use the runtime parser`),
          (this.name = 'ZodCompileUnsupportedError'),
          (this.islandable = r));
      }
    }
    function op(t, r) {
      try {
        let r = og(t),
          n = ov(t, r);
        return (
          (n._zod.bag.validator = (function (t, r) {
            try {
              return og(t, { assertOnly: !0 });
            } catch {
              return r;
            }
          })(t, r)),
          n
        );
      } catch (n) {
        if (r?.strict) throw n;
        return t;
      }
    }
    function ov(t, r) {
      if (aY(t)) throw new om('a schema whose subtree contains a reference cycle');
      let n = e2(t),
        i = t._zod.run,
        a = i.__originalRun ?? i,
        o = (t, n) => {
          if (n?.async || n?.direction === 'backward' || n?.skipChecks || n?.[oc] || (n && a1(n, t.value)))
            return a(t, n);
          let i = r(t.value);
          return i !== od ? ((t.value = i), t) : (n && (n[oc] = !0), a(t, n));
        };
      return (
        (o.__originalRun = a),
        (n._zod.bag.fallbackRun = a),
        (n._zod.bag.validator = r),
        (n._zod.run = o),
        i.__originalRun ||
          (function (t, r, n) {
            if ('function' == typeof r.safeParse) {
              let i = r.safeParse;
              t.safeParse = (t, r) => {
                let a = n(t);
                return a !== od ? { success: !0, data: a } : i(t, r);
              };
            }
            if ('function' == typeof r.parse) {
              let i = r.parse;
              t.parse = (t, r) => {
                let a = n(t);
                return a !== od ? a : i(t, r);
              };
            }
          })(n, t, r),
        n
      );
    }
    function og(t, r) {
      let n,
        i = !0;
      try {
        i = aY(t);
      } catch {}
      if (i) throw new om('a schema whose subtree contains a reference cycle');
      let a = { constants: new Map(), constantCounter: 0, varCounter: 0, definite: !0 },
        o = new nW(['input']),
        s = oA(o, a, t, 'input', !r?.assertOnly);
      o.write(null === s ? 'return true;' : `return ${s};`);
      let u = ['INVALID', ...a.constants.keys()],
        l = [od, ...a.constants.values()],
        d = o.content.join('\n'),
        c = r?.debug
          ? u.length > 0
            ? `// Constants: ${u.join(', ')}
${d}`
            : d
          : '',
        f = Function,
        m = `return (input) => {
${d}
}`;
      try {
        n = new f(...u, m)(...l);
      } catch (t) {
        throw new om(`this schema (generated code failed to evaluate: ${t.message})`);
      }
      return (r?.debug && (n.code = c), (n.definite = a.definite), n);
    }
    function oh(t, r) {
      for (let [n, i] of t.constants) if (i === r) return n;
      let n = `c${t.constantCounter++}`;
      return (t.constants.set(n, r), n);
    }
    function o$(t, r) {
      return ((t.definite = !1), oh(t, r));
    }
    function oy(t) {
      return `v${t.varCounter++}`;
    }
    function o_(t, r) {
      let n = t._zod.run({ value: r, issues: [] }, {});
      return n && 'function' == typeof n.then ? od : 0 === n.issues.length ? n.value : od;
    }
    function ob(t, r, n, i, a = !0) {
      let o = t.content.length,
        s = r.constants.size,
        u = r.constantCounter,
        l = r.varCounter;
      try {
        return oA(t, r, n, i, a);
      } catch (g) {
        var d, c, f, m;
        let a, p, v;
        if (!(g instanceof om) || !g.islandable) throw g;
        if (((t.content.length = o), r.constants.size > s))
          for (let t of Array.from(r.constants.keys()).slice(s)) r.constants.delete(t);
        return (
          (r.constantCounter = u),
          (r.varCounter = l),
          (d = t),
          (c = r),
          (f = n),
          (m = i),
          (c.definite = !1),
          (a = oh(c, f)),
          (p = oh(c, o_)),
          (v = oy(c)),
          d.write(`const ${v} = ${p}(${a}, ${m});`),
          d.write(`if (${v} === INVALID) return INVALID;`),
          v
        );
      }
    }
    let ox = new Set(['max_size', 'min_size', 'size_equals', 'max_length', 'min_length', 'length_equals']);
    function ow(t, r, n, i) {
      let a = oh(r, t$),
        o = oy(r);
      return (t.write(`const ${o} = typeof ${n} === "string" && ${i} ? ${a}(${n}) : ${n}.length;`), o);
    }
    function oI(t, r) {
      if ('number' != typeof t || !Number.isFinite(t)) throw new om(`${r} bound of type ${typeof t}`);
      return `${t}`;
    }
    function ok(t, r) {
      if ('bigint' == typeof r) return `${r}n`;
      if ('number' == typeof r) {
        if (Number.isNaN(r)) throw new om('comparison check with NaN bound');
        return `${r}`;
      }
      if (r instanceof Date) {
        if (Number.isNaN(r.getTime())) throw new om('comparison check with Invalid Date bound');
        return oh(t, r);
      }
      throw new om(`comparison check bound of type ${typeof r}`);
    }
    function oS(t, r, n) {
      let i = r.format;
      switch (i) {
        case 'safeint':
          t.write(`if (!Number.isSafeInteger(${n})) return INVALID;`);
          break;
        case 'int32':
          t.write(`if (!Number.isInteger(${n}) || ${n} < -2147483648 || ${n} > 2147483647) return INVALID;`);
          break;
        case 'uint32':
          t.write(`if (!Number.isInteger(${n}) || ${n} < 0 || ${n} > 4294967295) return INVALID;`);
          break;
        case 'float32':
          t.write(
            `if (!Number.isFinite(${n}) || ${n} < -3.4028234663852886e38 || ${n} > 3.4028234663852886e38) return INVALID;`,
          );
          break;
        case 'float64':
          t.write(`if (!Number.isFinite(${n})) return INVALID;`);
          break;
        default:
          throw new om(`number format ${i}`);
      }
    }
    function oO() {
      throw new tF();
    }
    function oN(t) {
      this.issues.push(t);
    }
    let oE = new Set([
      'cidrv4',
      'cuid',
      'cuid2',
      'date',
      'datetime',
      'duration',
      'e164',
      'email',
      'emoji',
      'ends_with',
      'guid',
      'includes',
      'ipv4',
      'ksuid',
      'lowercase',
      'mac',
      'nanoid',
      'regex',
      'starts_with',
      'time',
      'ulid',
      'uppercase',
      'uuid',
      'xid',
    ]);
    function oP(t, r, n, i, a = !0) {
      let o = n.format;
      if ('base64' === o) {
        let n = oh(r, iw);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('base64url' === o) {
        let n = oh(r, iO);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('jwt' === o) {
        let a = oh(r, iT),
          o = oh(r, n.alg ?? null);
        return (t.write(`if (!${a}(${i}, ${o})) return INVALID;`), i);
      }
      if ('ipv6' === o) {
        let n = oh(r, ih);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('cidrv6' === o) {
        let n = oh(r, ib);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('credit_card' === o) {
        let n = oh(r, iA);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('iban' === o) {
        let n = oh(r, iz);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('url' === o || 'httpurl' === o || n.normalize || void 0 !== n.hostname || void 0 !== n.protocol) {
        let o = oh(r, n9),
          s = oh(r, n),
          u = oy(r),
          l = oy(r);
        if (
          (t.write(`const ${u} = ${i}.trim();`),
          t.write(`const ${l} = ${o}(${u}, ${s});`),
          t.write(`if (typeof ${l} === "number") return INVALID;`),
          void 0 !== n.hostname)
        ) {
          let n = oh(r, n8);
          t.write(`if (!${n}(${l}, ${s}.hostname)) return INVALID;`);
        }
        if (void 0 !== n.protocol) {
          let n = oh(r, ie);
          t.write(`if (!${n}(${l}, ${s}.protocol)) return INVALID;`);
        }
        if (!a) return null;
        let d = oy(r),
          c = n.normalize ? `${l}.href` : `${oh(r, n5)}(${u})`;
        return (t.write(`const ${d} = ${c};`), d);
      }
      let s = n.fn;
      if (s) {
        if (oR(s)) throw new om(`async string format ${o}`);
        let n = oh(r, s);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if (oE.has(o) && n.pattern) {
        let a = oh(r, n.pattern);
        return (t.write(`${a}.lastIndex = 0;`), t.write(`if (!${a}.test(${i})) return INVALID;`), i);
      }
      let u = n.format;
      switch (u) {
        case 'regex':
          throw new om('regex format without a pattern');
        case 'lowercase':
          t.write(`if (${i} !== ${i}.toLowerCase()) return INVALID;`);
          break;
        case 'uppercase':
          t.write(`if (${i} !== ${i}.toUpperCase()) return INVALID;`);
          break;
        case 'includes':
          t.write(`if (!${i}.includes(${eG(n.includes)})) return INVALID;`);
          break;
        case 'starts_with': {
          let r = n.prefix;
          t.write(`if (${i}.slice(0, ${r.length}) !== ${eG(r)}) return INVALID;`);
          break;
        }
        case 'ends_with': {
          let r = n.suffix;
          t.write(`if (${i}.slice(-${r.length}) !== ${eG(r)}) return INVALID;`);
          break;
        }
        default:
          throw new om(`string format ${u}`);
      }
      return i;
    }
    function oA(t, r, n, i, a = !0) {
      var o,
        s,
        u,
        l,
        d,
        c,
        f,
        m,
        p,
        v,
        g,
        h,
        $,
        y,
        _,
        b,
        x,
        w,
        I,
        k,
        S,
        O,
        N,
        E,
        P,
        A,
        D,
        z,
        U,
        T,
        j,
        R,
        C,
        Z,
        L,
        M,
        V,
        B,
        J;
      let F,
        G = n._zod.def,
        W = G.type;
      if (G.coerce) throw new om(`coercion (z.coerce.${W}())`);
      let K = a || !!G.checks?.length;
      switch (W) {
        case 'string':
          F = (function (t, r, n, i, a = !0) {
            t.write(`if (typeof ${i} !== "string") return INVALID;`);
            let o = n._zod.def;
            return void 0 === o.format ? i : oP(t, r, o, i, a);
          })(t, r, n, i, K);
          break;
        case 'number':
          let q;
          ((o = t),
            (s = n),
            (u = i),
            o.write(`if (typeof ${u} !== "number" || !Number.isFinite(${u})) return INVALID;`),
            'number_format' === (q = s._zod.def).check && q.format && oS(o, { format: q.format }, u),
            (F = u));
          break;
        case 'boolean':
          ((l = t), (d = i), l.write(`if (typeof ${d} !== "boolean") return INVALID;`), (F = d));
          break;
        case 'bigint':
          F = (function (t, r, n) {
            t.write(`if (typeof ${n} !== "bigint") return INVALID;`);
            let i = r._zod.def;
            if (i.format)
              switch (i.format) {
                case 'int64':
                  t.write(`if (${n} < -9223372036854775808n || ${n} > 9223372036854775807n) return INVALID;`);
                  break;
                case 'uint64':
                  t.write(`if (${n} < 0n || ${n} > 18446744073709551615n) return INVALID;`);
              }
            return n;
          })(t, n, i);
          break;
        case 'symbol':
          ((c = t), (f = i), c.write(`if (typeof ${f} !== "symbol") return INVALID;`), (F = f));
          break;
        case 'undefined':
          ((m = t), (p = i), m.write(`if (${p} !== undefined) return INVALID;`), (F = p));
          break;
        case 'null':
          ((v = t), (g = i), v.write(`if (${g} !== null) return INVALID;`), (F = g));
          break;
        case 'any':
        case 'unknown':
          F = i;
          break;
        case 'never':
          (t.write('return INVALID;'), (F = i));
          break;
        case 'void':
          ((h = t), ($ = i), h.write(`if (${$} !== undefined) return INVALID;`), (F = $));
          break;
        case 'nan':
          ((y = t),
            (_ = i),
            y.write(`if (typeof ${_} !== "number" || !Number.isNaN(${_})) return INVALID;`),
            (F = _));
          break;
        case 'date':
          ((b = t),
            (x = i),
            b.write(`if (!(${x} instanceof Date) || Number.isNaN(${x}.getTime())) return INVALID;`),
            (F = x));
          break;
        case 'object':
          F = (function (t, r, n, i, a = !0) {
            let o = n._zod.def;
            t.write(`if (typeof ${i} !== "object" || ${i} === null || Array.isArray(${i})) return INVALID;`);
            let s = o.shape,
              u = Object.keys(s),
              l = Object.getOwnPropertySymbols(s),
              d = l.length ? [...u, ...l] : u,
              c = (t) => ('symbol' == typeof t ? oh(r, t) : eG(t));
            if (u.includes('__proto__')) throw new om('object shape key "__proto__"');
            let f = new Map();
            for (let n of d) {
              let o = s[n],
                u = c(n),
                l = oy(r);
              if ((t.write(`const ${l} = ${i}[${u}];`), void 0 !== o._zod.optin)) {
                let a = oy(r);
                (t.write(`let ${a} = (() => {`),
                  t.indented((t) => {
                    let n = ob(t, r, o, l);
                    t.write(`return ${n};`);
                  }),
                  t.write('})();'),
                  'optional' === o._zod.optout
                    ? (t.write(`if (${a} === INVALID) {`),
                      t.indented((t) => {
                        (t.write(`if (${u} in ${i}) return INVALID;`), t.write(`${a} = undefined;`));
                      }),
                      t.write('}'))
                    : t.write(`if (${a} === INVALID) return INVALID;`),
                  f.set(n, a));
              } else {
                var m;
                void 0 === (m = o)._zod.optin &&
                  (function t(r) {
                    if (r._zod.def.coerce) return !0;
                    let n = r._zod.def;
                    switch (n.type) {
                      case 'any':
                      case 'unknown':
                      case 'undefined':
                      case 'void':
                      case 'default':
                      case 'prefault':
                      case 'transform':
                      case 'custom':
                      case 'lazy':
                      case 'catch':
                      default:
                        return !0;
                      case 'string':
                      case 'number':
                      case 'boolean':
                      case 'bigint':
                      case 'symbol':
                      case 'null':
                      case 'never':
                      case 'nan':
                      case 'date':
                      case 'object':
                      case 'array':
                      case 'tuple':
                      case 'record':
                      case 'map':
                      case 'set':
                      case 'file':
                      case 'template_literal':
                        return !1;
                      case 'nonoptional':
                        return !!n.innerType && t(n.innerType);
                      case 'literal':
                        return !!n.values?.includes(void 0);
                      case 'enum':
                        return !!r._zod.values?.has(void 0);
                      case 'optional':
                      case 'nullable':
                      case 'readonly':
                      case 'success':
                        return !n.innerType || t(n.innerType);
                      case 'union':
                        return !n.options || n.options.some(t);
                      case 'intersection':
                        if (!n.left || !n.right) return !0;
                        return t(n.left) && t(n.right);
                      case 'pipe':
                        return !n.in || t(n.in);
                    }
                  })(m) &&
                  t.write(`if (!(${u} in ${i})) return INVALID;`);
                let s = ob(t, r, o, l, a);
                null !== s && f.set(n, s);
              }
            }
            let p = o.catchall,
              v = 'none';
            if (p) {
              let r = p._zod.def.type;
              if ('never' === r) {
                let r = u.map((t) => `k !== ${eG(t)}`).join(' && ') || 'true';
                (t.write(`for (const k in ${i}) {`),
                  t.indented((t) => {
                    t.write(`if (${r}) return INVALID;`);
                  }),
                  t.write('}'));
              } else
                v = ('unknown' !== r && 'any' !== r) || p._zod.def.checks?.length ? 'schema' : 'passthrough';
            }
            let g = oy(r),
              h = d.some((t) => oz(s[t]) || oD(s[t]));
            if (!a) {
              if ('schema' === v) {
                let n = u.length > 0 ? oh(r, new Set(u)) : null;
                (t.write(`for (const k in ${i}) {`),
                  t.indented((t) => {
                    (t.write('if (k === "__proto__") continue;'), n && t.write(`if (${n}.has(k)) continue;`));
                    let a = oy(r);
                    (t.write(`const ${a} = ${i}[k];`), ob(t, r, p, a, !1));
                  }),
                  t.write('}'));
              }
              return null;
            }
            if (h)
              for (let r of (t.write(`const ${g} = {};`), d)) {
                let n = c(r),
                  a = f.get(r);
                oD(s[r])
                  ? t.write(`if (${n} in ${i}) ${g}[${n}] = ${a};`)
                  : oz(s[r])
                    ? t.write(`if (${a} !== undefined || ${n} in ${i}) ${g}[${n}] = ${a};`)
                    : t.write(`${g}[${n}] = ${a};`);
              }
            else {
              let r = d.map((t) => `${'symbol' == typeof t ? `[${c(t)}]` : eG(t)}: ${f.get(t)}`).join(', ');
              t.write(`const ${g} = { ${r} };`);
            }
            if ('none' !== v) {
              let n = u.length > 0 ? oh(r, new Set(u)) : null;
              (t.write(`for (const k in ${i}) {`),
                t.indented((t) => {
                  if (
                    (t.write('if (k === "__proto__") continue;'),
                    n && t.write(`if (${n}.has(k)) continue;`),
                    'passthrough' === v)
                  )
                    t.write(`${g}[k] = ${i}[k];`);
                  else {
                    let n = oy(r);
                    t.write(`const ${n} = ${i}[k];`);
                    let a = ob(t, r, p, n);
                    t.write(`${g}[k] = ${a};`);
                  }
                }),
                t.write('}'));
            }
            return g;
          })(t, r, n, i, K);
          break;
        case 'optional':
          F = (function (t, r, n, i, a = !0) {
            var o;
            let s = n._zod.def;
            if (((o = n), o._zod.traits?.has('$ZodExactOptional') === !0)) return oA(t, r, s.innerType, i, a);
            if ('defaulted' === s.innerType._zod.optin) {
              let n = oy(r),
                a = oy(r);
              return (
                t.write(`let ${n};`),
                t.write(`if (${i} === undefined) {`),
                t.indented((t) => {
                  (t.write(`const ${a} = (() => {`),
                    t.indented((t) => {
                      let n = oA(t, r, s.innerType, i);
                      t.write(`return ${n};`);
                    }),
                    t.write('})();'),
                    t.write(`if (${a} !== INVALID) ${n} = ${a};`));
                }),
                t.write('} else {'),
                t.indented((t) => {
                  let a = oA(t, r, s.innerType, i);
                  t.write(`${n} = ${a};`);
                }),
                t.write('}'),
                n
              );
            }
            let u = a ? oy(r) : null;
            return (
              u && t.write(`let ${u};`),
              t.write(`if (${i} !== undefined) {`),
              t.indented((t) => {
                let n = oA(t, r, s.innerType, i, a);
                u && null !== n && t.write(`${u} = ${n};`);
              }),
              t.write('}'),
              u
            );
          })(t, r, n, i, K);
          break;
        case 'nullable':
          F = (function (t, r, n, i, a = !0) {
            let o = n._zod.def,
              s = a ? oy(r) : null;
            return (
              s && t.write(`let ${s} = null;`),
              t.write(`if (${i} !== null) {`),
              t.indented((t) => {
                let n = oA(t, r, o.innerType, i, a);
                s && null !== n && t.write(`${s} = ${n};`);
              }),
              t.write('}'),
              s
            );
          })(t, r, n, i, K);
          break;
        case 'array':
          F = (function (t, r, n, i, a = !0) {
            let o = n._zod.def;
            t.write(`if (!Array.isArray(${i})) return INVALID;`);
            let s = a ? oy(r) : null,
              u = oy(r),
              l = oy(r);
            return (
              s && t.write(`const ${s} = new Array(${i}.length);`),
              t.write(`for (let ${u} = 0; ${u} < ${i}.length; ${u}++) {`),
              t.indented((t) => {
                t.write(`const ${l} = ${i}[${u}];`);
                let n = ob(t, r, o.element, l, a);
                s && null !== n && t.write(`${s}[${u}] = ${n};`);
              }),
              t.write('}'),
              s
            );
          })(t, r, n, i, K);
          break;
        case 'literal':
          F = (function (t, r, n, i) {
            let a = n._zod.def.values;
            if (1 !== a.length) {
              let n = oh(r, new Set(a));
              return (t.write(`if (!${n}.has(${i})) return INVALID;`), i);
            }
            let o = a[0];
            if ('number' == typeof o && Number.isNaN(o)) {
              let n = oh(r, new Set(a));
              return (t.write(`if (!${n}.has(${i})) return INVALID;`), i);
            }
            if ('string' == typeof o) t.write(`if (${i} !== ${eG(o)}) return INVALID;`);
            else if ('number' == typeof o || 'boolean' == typeof o)
              t.write(`if (${i} !== ${o}) return INVALID;`);
            else if (null === o) t.write(`if (${i} !== null) return INVALID;`);
            else if (void 0 === o) t.write(`if (${i} !== undefined) return INVALID;`);
            else if ('bigint' == typeof o) t.write(`if (${i} !== ${o}n) return INVALID;`);
            else throw new om(`literal type ${typeof o}`);
            return i;
          })(t, r, n, i);
          break;
        case 'enum':
          F = (function (t, r, n, i) {
            let a = n._zod.values;
            if (!a) throw new om('enum schema without enumerated values');
            let o = oh(r, a);
            return (t.write(`if (!${o}.has(${i})) return INVALID;`), i);
          })(t, r, n, i);
          break;
        case 'readonly': {
          let a = oU(t, r, n, i),
            o = oy(r);
          (t.write(`const ${o} = Object.freeze(${a});`), (F = o));
          break;
        }
        case 'success':
          (oU(t, r, n, i), (F = 'true'));
          break;
        case 'default':
        case 'prefault':
          F = (function (t, r, n, i) {
            let a = n._zod.def,
              o = Object.getOwnPropertyDescriptor(n._zod.def, 'defaultValue')
                ? () => n._zod.def.defaultValue
                : void 0;
            if ('prefault' === n._zod.def.type) {
              if (!o) return oA(t, r, a.innerType, i);
              let n = oh(r, o),
                s = oy(r);
              return (
                t.write(`let ${s} = ${i};`),
                t.write(`if (${i} === undefined) ${s} = ${n}();`),
                oA(t, r, a.innerType, s)
              );
            }
            let s = oy(r);
            if (o) {
              let n = oh(r, o),
                u = oh(r, eY);
              (t.write(`let ${s};`),
                t.write(`if (${i} === undefined) {`),
                t.indented((t) => {
                  t.write(`${s} = ${u}(${n}());`);
                }),
                t.write('} else {'),
                t.indented((t) => {
                  let o = oA(t, r, a.innerType, i);
                  t.write(`${s} = ${o} === undefined ? ${u}(${n}()) : ${o};`);
                }),
                t.write('}'));
            } else
              (t.write(`let ${s};`),
                t.write(`if (${i} !== undefined) {`),
                t.indented((t) => {
                  let n = oA(t, r, a.innerType, i);
                  t.write(`${s} = ${n};`);
                }),
                t.write('}'));
            return s;
          })(t, r, n, i);
          break;
        case 'nonoptional':
          let H, X;
          ((w = t),
            (I = r),
            (k = n),
            (S = i),
            (H = oA(w, I, k._zod.def.innerType, S)),
            (X = oy(I)),
            w.write(`const ${X} = ${H};`),
            w.write(`if (${X} === undefined) return INVALID;`),
            (F = X));
          break;
        case 'tuple':
          F = (function (t, r, n, i) {
            let a = n._zod.def,
              o = a.items,
              s = a.rest;
            t.write(`if (!Array.isArray(${i})) return INVALID;`);
            let u = oT(o, 'optin'),
              l = oT(o, 'optout');
            s
              ? t.write(`if (${i}.length < ${u}) return INVALID;`)
              : t.write(`if (${i}.length < ${u} || ${i}.length > ${o.length}) return INVALID;`);
            let d = oy(r);
            t.write(`const ${d} = [];`);
            for (let n = 0; n < o.length; n++) {
              let a = o[n];
              if (n >= l)
                (t.write(`if (${d}.length === ${n}) {`),
                  t.indented((t) => {
                    (t.write(`if (${n} < ${i}.length) {`),
                      t.indented((t) => {
                        let o = oy(r);
                        t.write(`const ${o} = ${i}[${n}];`);
                        let s = ob(t, r, a, o);
                        t.write(`${d}[${n}] = ${s};`);
                      }),
                      t.write('} else {'),
                      t.indented((t) => {
                        if (oD(a)) return void t.write(`${d}.length = ${n};`);
                        let i = oy(r),
                          o = oy(r);
                        (t.write(`const ${i} = undefined;`),
                          t.write(`const ${o} = (() => {`),
                          t.indented((t) => {
                            let n = ob(t, r, a, i);
                            t.write(`return ${n};`);
                          }),
                          t.write('})();'),
                          t.write(`if (${o} === INVALID || ${o} === undefined) ${d}.length = ${n};`),
                          t.write(`else ${d}[${n}] = ${o};`));
                      }),
                      t.write('}'));
                  }),
                  t.write('}'));
              else {
                let o = oy(r);
                t.write(`const ${o} = ${i}[${n}];`);
                let s = ob(t, r, a, o);
                t.write(`${d}[${n}] = ${s};`);
              }
            }
            if (s) {
              let n = oy(r),
                a = oy(r);
              (t.write(`for (let ${n} = ${o.length}; ${n} < ${i}.length; ${n}++) {`),
                t.indented((t) => {
                  t.write(`const ${a} = ${i}[${n}];`);
                  let o = ob(t, r, s, a);
                  t.write(`${d}[${n}] = ${o};`);
                }),
                t.write('}'));
            }
            return d;
          })(t, r, n, i);
          break;
        case 'union':
          F = (function (t, r, n, i) {
            let a = n._zod.def,
              o = a.options;
            if (a.discriminator)
              return (function (t, r, n, i) {
                if (n.unionFallback) throw new om('discriminated union with unionFallback');
                if (0 === n.options.length) return (t.write('return INVALID;'), i);
                let a = oy(r),
                  o = oy(r);
                (t.write(`const ${a} = ${i}?.[${eG(n.discriminator)}];`), t.write(`let ${o};`));
                let s = !0,
                  u = new Set();
                for (let l of n.options) {
                  let d = l._zod.propValues?.[n.discriminator];
                  if (!d || 0 === d.size)
                    throw new om('discriminated union option without static discriminator values');
                  for (let t of d) {
                    if (u.has(t)) throw new om(`duplicate discriminator value ${String(t)}`);
                    u.add(t);
                  }
                  let c = Array.from(d, (t) =>
                      (function (t, r, n) {
                        if ('string' == typeof n) return `${r} === ${eG(n)}`;
                        if ('number' == typeof n)
                          return Number.isNaN(n) ? `Number.isNaN(${r})` : `${r} === ${n}`;
                        if ('boolean' == typeof n) return `${r} === ${n}`;
                        if (null === n) return `${r} === null`;
                        if (void 0 === n) return `${r} === undefined`;
                        if ('bigint' == typeof n) return `${r} === ${n}n`;
                        if ('symbol' == typeof n) {
                          let i = oh(t, n);
                          return `${r} === ${i}`;
                        }
                        throw new om(`literal discriminator value ${String(n)}`);
                      })(r, a, t),
                    ),
                    f = s ? 'if' : 'else if';
                  (t.write(`${f} (${c.join(' || ')}) {`),
                    t.indented((t) => {
                      let n = oA(t, r, l, i);
                      t.write(`${o} = ${n};`);
                    }),
                    t.write('}'),
                    (s = !1));
                }
                return (t.write('else { return INVALID; }'), o);
              })(t, r, a, i);
            if (!1 === a.inclusive) throw new om('exclusive unions (z.xor)');
            if (0 === o.length) return (t.write('return INVALID;'), i);
            if (1 === o.length) return oA(t, r, o[0], i);
            if (o.every((t) => 'literal' === t._zod.def.type && !t._zod.def.checks?.length)) {
              let n = oh(r, new Set(o.flatMap((t) => t._zod.def.values)));
              return (t.write(`if (!${n}.has(${i})) return INVALID;`), i);
            }
            let s = oy(r);
            t.write(`let ${s};`);
            for (let n = 0; n < o.length; n++) {
              let a = o[n];
              (0 === n ? t.write(`${s} = (() => {`) : t.write(`if (${s} === INVALID) ${s} = (() => {`),
                t.indented((t) => {
                  let n = oA(t, r, a, i);
                  t.write(`return ${n};`);
                }),
                t.write('})();'));
            }
            return (t.write(`if (${s} === INVALID) return INVALID;`), s);
          })(t, r, n, i);
          break;
        case 'intersection':
          let Y, Q, ee, et, er;
          ((O = t),
            (N = r),
            (E = n),
            (P = i),
            (Y = E._zod.def),
            (N.definite = !1),
            (Q = ob(O, N, Y.left, P)),
            (ee = ob(O, N, Y.right, P)),
            (et = oh(N, an)),
            (er = oy(N)),
            O.write(`const ${er} = ${et}(${Q}, ${ee});`),
            O.write(`if (!${er}.valid) return INVALID;`),
            (F = `${er}.data`));
          break;
        case 'record':
          F = (function (t, r, n, i) {
            let a = n._zod.def,
              o = oh(r, eX);
            t.write(`if (!${o}(${i})) return INVALID;`);
            let s = oy(r),
              u = oy(r),
              l = oy(r);
            t.write(`const ${s} = {};`);
            let d = a.partial ? void 0 : a.keyType._zod.values;
            if (d) {
              let n = [];
              for (let o of d) {
                var c, f;
                if ('string' != typeof o && 'number' != typeof o && 'symbol' != typeof o)
                  throw new om(`record key value ${String(o)}`);
                let u = 'number' == typeof o ? o.toString() : o;
                if ('__proto__' === u) throw new om('record key "__proto__"');
                n.push(u);
                let l = oh(r, o),
                  d = oA(t, r, a.keyType, l),
                  m = oy(r);
                t.write(`const ${m} = ${i}[${((c = r), 'string' == typeof (f = u) ? eG(f) : oh(c, f))}];`);
                let p = ob(t, r, a.valueType, m);
                t.write(`${s}[${d}] = ${p};`);
              }
              let o = oh(r, new Set(n));
              return (
                t.write(`for (const ${u} in ${i}) {`),
                t.indented((t) => {
                  (t.write(`if (${o}.has(${u})) continue;`),
                    'loose' === a.mode
                      ? t.write(`if (${u} !== "__proto__") ${s}[${u}] = ${i}[${u}];`)
                      : t.write('return INVALID;'));
                }),
                t.write('}'),
                s
              );
            }
            let m = a.keyType._zod.def;
            if (!('string' === m.type && void 0 === m.format && !m.coerce && (m.checks?.length ?? 0) === 0)) {
              let n = 'loose' === a.mode,
                o = og(a.keyType);
              !1 === o.definite && (r.definite = !1);
              let l = oh(r, o),
                d = oh(r, nt),
                c = oy(r);
              return (
                oj(t, r, i, u, (t) => {
                  (t.write(`let ${c} = ${l}(${u});`),
                    t.write(
                      `if (${c} === INVALID && typeof ${u} === "string" && ${d}.test(${u})) ${c} = ${l}(Number(${u}));`,
                    ),
                    n
                      ? t.write(`if (${c} === INVALID) { ${s}[${u}] = ${i}[${u}]; continue; }`)
                      : t.write(`if (${c} === INVALID) return INVALID;`),
                    t.write(`if (${c} === "__proto__") continue;`));
                  let o = oy(r);
                  t.write(`const ${o} = ${i}[${u}];`);
                  let f = ob(t, r, a.valueType, o);
                  t.write(`${s}[${c}] = ${f};`);
                }),
                s
              );
            }
            return (
              oj(
                t,
                r,
                i,
                u,
                (t) => {
                  t.write(`const ${l} = ${i}[${u}];`);
                  let n = ob(t, r, a.valueType, l);
                  t.write(`${s}[${u}] = ${n};`);
                },
                'return INVALID;',
              ),
              s
            );
          })(t, r, n, i);
          break;
        case 'map':
          let en, ei, ea, eo;
          ((A = t),
            (D = r),
            (z = n),
            (U = i),
            (en = z._zod.def),
            A.write(`if (!(${U} instanceof Map)) return INVALID;`),
            (ei = oy(D)),
            (ea = oy(D)),
            (eo = oy(D)),
            A.write(`const ${ei} = new Map();`),
            A.write(`for (const [${ea}, ${eo}] of ${U}) {`),
            A.indented((t) => {
              let r = oA(t, D, en.keyType, ea),
                n = oA(t, D, en.valueType, eo);
              t.write(`${ei}.set(${r}, ${n});`);
            }),
            A.write('}'),
            (F = ei));
          break;
        case 'set':
          let es, eu, el;
          ((T = t),
            (j = r),
            (R = n),
            (C = i),
            (es = R._zod.def),
            T.write(`if (!(${C} instanceof Set)) return INVALID;`),
            (eu = oy(j)),
            (el = oy(j)),
            T.write(`const ${eu} = new Set();`),
            T.write(`for (const ${el} of ${C}) {`),
            T.indented((t) => {
              let r = oA(t, j, es.valueType, el);
              t.write(`${eu}.add(${r});`);
            }),
            T.write('}'),
            (F = eu));
          break;
        case 'file':
          ((Z = t), (L = i), Z.write(`if (!(${L} instanceof File)) return INVALID;`), (F = L));
          break;
        case 'template_literal':
          F = (function (t, r, n, i) {
            t.write(`if (typeof ${i} !== "string") return INVALID;`);
            let a = n._zod.pattern;
            if (a) {
              let n = oh(r, a);
              (t.write(`${n}.lastIndex = 0;`), t.write(`if (!${n}.test(${i})) return INVALID;`));
            }
            return i;
          })(t, r, n, i);
          break;
        case 'lazy':
          let ed, ec, ef;
          ((M = t),
            (V = r),
            (B = n),
            (J = i),
            (ed = o$(V, B._zod.def.getter)),
            (ec = oh(V, { parser: null })),
            M.write(`if (!${ec}.parser) {`),
            M.indented((t) => {
              (t.write(`const inner = ${ed}();`),
                t.write(`${ec}.parser = function(input) {`),
                t.indented((t) => {
                  (t.write('const result = inner._zod.run({ value: input, issues: [] }, {});'),
                    t.write('return result.issues.length === 0 ? result.value : INVALID;'));
                }),
                t.write('};'));
            }),
            M.write('}'),
            (ef = oy(V)),
            M.write(`const ${ef} = ${ec}.parser(${J});`),
            M.write(`if (${ef} === INVALID) return INVALID;`),
            (F = ef));
          break;
        case 'pipe':
          F = (function (t, r, n, i) {
            let a = n._zod.def,
              o = oA(t, r, a.in, i);
            if (!a.transform) return oA(t, r, a.out, o);
            {
              if (oR(a.transform)) throw new of('z.compile: async transforms in pipes are not supported');
              let n = a.transform,
                i = o$(r, (t) => {
                  let r = { value: t, issues: [], addIssue: oN },
                    i = n(t, r);
                  return i instanceof Promise ? od : 0 === r.issues.length ? i : od;
                }),
                s = oy(r);
              return (
                t.write(`const ${s} = ${i}(${o});`),
                t.write(`if (${s} === INVALID) return INVALID;`),
                oA(t, r, a.out, s)
              );
            }
          })(t, r, n, i);
          break;
        case 'custom':
          F = (function (t, r, n, i) {
            let a = n._zod.def;
            if (a.fn) {
              if (oR(a.fn)) throw new of('z.compile: async custom predicates are not supported');
              let n = o$(r, a.fn),
                o = oh(r, oO),
                s = oy(r);
              (t.write(`const ${s} = ${n}(${i});`),
                t.write(`if (${s} instanceof Promise) ${o}();`),
                t.write(`if (!${s}) return INVALID;`));
            } else throw new om('custom schema without a predicate function');
            return i;
          })(t, r, n, i);
          break;
        case 'transform':
          F = (function (t, r, n, i) {
            let a = n._zod.def;
            if (a.transform) {
              if (oR(a.transform)) throw new of('z.compile: async transforms are not supported');
              let n = a.transform,
                o = o$(r, (t) => {
                  let r = { value: t, issues: [], addIssue: oN },
                    i = n(t, r);
                  return i instanceof Promise ? od : 0 === r.issues.length ? i : od;
                }),
                s = oy(r);
              return (
                t.write(`const ${s} = ${o}(${i});`),
                t.write(`if (${s} === INVALID) return INVALID;`),
                s
              );
            }
            return i;
          })(t, r, n, i);
          break;
        case 'catch':
          F = (function (t, r, n, i) {
            let a = n._zod.def;
            if (!a.catchValue[tC])
              throw new om('catch with a callback (only a constant catch value compiles)', !1);
            let o = oy(r);
            (t.write(`let ${o} = (() => {`),
              t.indented((t) => {
                let n = ob(t, r, a.innerType, i);
                t.write(`return ${n};`);
              }),
              t.write('})();'));
            let s = oh(r, a.innerType),
              u = o$(r, a.catchValue),
              l = oh(r, oC);
            return (
              t.write(`if (${o} === INVALID) {`),
              t.indented((t) => {
                (t.write(`${o} = ${l}(${s}, ${u}, ${i});`), t.write(`if (${o} === INVALID) return INVALID;`));
              }),
              t.write('}'),
              o
            );
          })(t, r, n, i);
          break;
        default:
          throw new om(`schema type ${W}`);
      }
      return null === F
        ? null
        : (function (t, r, n, i) {
            let a = n._zod.def.checks;
            if (!a || 0 === a.length) return i;
            let o = i;
            for (let n of a) {
              let i = n._zod.def;
              if (i.when && !ox.has(i.check)) throw new om('check with a custom "when" condition');
              switch (i.check) {
                case 'greater_than':
                  !(function (t, r, n, i) {
                    let a = n.inclusive ? '<' : '<=';
                    t.write(`if (${i} ${a} ${ok(r, n.value)}) return INVALID;`);
                  })(t, r, i, o);
                  break;
                case 'less_than':
                  !(function (t, r, n, i) {
                    let a = n.inclusive ? '>' : '>=';
                    t.write(`if (${i} ${a} ${ok(r, n.value)}) return INVALID;`);
                  })(t, r, i, o);
                  break;
                case 'multiple_of':
                  !(function (t, r, n, i) {
                    if ('bigint' == typeof n.value) {
                      if (n.value === BigInt(0)) throw new om('multiple_of check with a zero divisor');
                      t.write(`if (${i} % ${n.value}n !== 0n) return INVALID;`);
                    } else {
                      let a = oh(r, eA);
                      t.write(`if (${a}(${i}, ${oI(n.value, 'multiple_of')}) !== 0) return INVALID;`);
                    }
                  })(t, r, i, o);
                  break;
                case 'number_format':
                  oS(t, i, o);
                  break;
                case 'min_length': {
                  let n = oI(i.minimum, 'min_length'),
                    a = ow(t, r, o, `${o}.length >= ${n} && ${o}.length < ${2 * i.minimum}`);
                  t.write(`if (${a} < ${n}) return INVALID;`);
                  break;
                }
                case 'max_length': {
                  let n = oI(i.maximum, 'max_length'),
                    a = ow(t, r, o, `${o}.length > ${n}`);
                  t.write(`if (${a} > ${n}) return INVALID;`);
                  break;
                }
                case 'length_equals': {
                  let n = oI(i.length, 'length_equals'),
                    a = ow(t, r, o, `${o}.length >= ${n} && ${o}.length <= ${2 * i.length}`);
                  t.write(`if (${a} !== ${n}) return INVALID;`);
                  break;
                }
                case 'min_size':
                  t.write(`if (${o}.size < ${oI(i.minimum, 'min_size')}) return INVALID;`);
                  break;
                case 'max_size':
                  t.write(`if (${o}.size > ${oI(i.maximum, 'max_size')}) return INVALID;`);
                  break;
                case 'size_equals':
                  t.write(`if (${o}.size !== ${oI(i.size, 'size_equals')}) return INVALID;`);
                  break;
                case 'string_format':
                  o = oP(t, r, i, o);
                  break;
                case 'custom':
                  o = (function (t, r, n, i) {
                    let a = n._zod.def;
                    if (a.fn) {
                      if (oR(a.fn)) throw new of('z.compile: async .refine() predicates are not supported');
                      let n = o$(r, a.fn),
                        o = oh(r, oO),
                        s = oy(r);
                      return (
                        t.write(`const ${s} = ${n}(${i});`),
                        t.write(`if (${s} instanceof Promise) ${o}();`),
                        t.write(`if (!${s}) return INVALID;`),
                        i
                      );
                    }
                    if (n._zod.check) {
                      if (oR(n._zod.check))
                        throw new of('z.compile: async .superRefine() / check functions are not supported');
                      let a = n._zod.check,
                        o = o$(r, (t) => {
                          let r = { value: t, issues: [], addIssue: oN };
                          return (a(r) instanceof Promise && oO(), 0 === r.issues.length ? r.value : od);
                        }),
                        s = oy(r);
                      return (
                        t.write(`const ${s} = ${o}(${i});`),
                        t.write(`if (${s} === INVALID) return INVALID;`),
                        s
                      );
                    }
                    throw new om('custom check without a predicate or check function');
                  })(t, r, n, o);
                  break;
                case 'bigint_format':
                  !(function (t, r, n) {
                    let i = r.format;
                    if (i)
                      switch (i) {
                        case 'int64':
                          t.write(
                            `if (${n} < -9223372036854775808n || ${n} > 9223372036854775807n) return INVALID;`,
                          );
                          break;
                        case 'uint64':
                          t.write(`if (${n} < 0n || ${n} > 18446744073709551615n) return INVALID;`);
                          break;
                        default:
                          throw new om(`bigint format ${i}`);
                      }
                  })(t, i, o);
                  break;
                case 'mime_type':
                  !(function (t, r, n, i) {
                    let a = n.mime;
                    if (a && a.length > 0) {
                      let n = oh(r, new Set(a));
                      t.write(`if (!${n}.has(${i}.type)) return INVALID;`);
                    }
                  })(t, r, i, o);
                  break;
                case 'property':
                  !(function (t, r, n, i) {
                    let a = `${i}[${JSON.stringify(n.property)}]`;
                    oA(t, r, n.schema, a);
                  })(t, r, i, o);
                  break;
                case 'properties':
                  !(function (t, r, n, i) {
                    if (n.when) throw new om('check with a custom "when" condition');
                    t.write(`if (${i} == null) return INVALID;`);
                    let a = n.shape;
                    for (let n of Reflect.ownKeys(a)) {
                      let o = 'symbol' == typeof n ? oh(r, n) : eG(n),
                        s = oy(r);
                      (t.write(`const ${s} = ${i}[${o}];`), ob(t, r, a[n], s, !1));
                    }
                  })(t, r, i, o);
                  break;
                case 'overwrite': {
                  let i = oy(r);
                  ((function (t, r, n, i, a) {
                    let o = n._zod.def.tx;
                    if (!o) throw new om('overwrite check without a transform function');
                    if (oR(o)) throw new of('z.compile: async overwrite transforms are not supported');
                    let s = oh(r, o);
                    t.write(`const ${a} = ${s}(${i});`);
                  })(t, r, n, o, i),
                    (o = i));
                  break;
                }
                default:
                  throw new om(`check type ${i.check}`);
              }
            }
            return o;
          })(t, r, n, F);
    }
    function oD(t) {
      return 'optional' === t._zod.optin && 'optional' === t._zod.optout;
    }
    function oz(t) {
      return (
        ('defaulted' !== t._zod.optin || 'optional' === t._zod.optout) &&
        (function t(r) {
          let n = r._zod.def;
          switch (n.type) {
            case 'string':
            case 'number':
            case 'boolean':
            case 'bigint':
            case 'symbol':
            case 'null':
            case 'nan':
            case 'date':
            case 'object':
            case 'array':
            case 'tuple':
            case 'record':
            case 'map':
            case 'set':
            case 'file':
            case 'template_literal':
            case 'never':
            case 'success':
              return !1;
            case 'literal':
              return !!n.values?.includes(void 0);
            case 'enum':
              return !!r._zod.values?.has(void 0);
            case 'optional':
            default:
              return !0;
            case 'nullable':
            case 'readonly':
            case 'nonoptional':
              return !n.innerType || t(n.innerType);
            case 'union':
              return !n.options || n.options.some(t);
            case 'intersection':
              return !n.left || !n.right || t(n.left) || t(n.right);
            case 'pipe':
              return !n.out || t(n.out);
          }
        })(t)
      );
    }
    function oU(t, r, n, i) {
      return oA(t, r, n._zod.def.innerType, i);
    }
    function oT(t, r) {
      for (let n = t.length - 1; n >= 0; n--)
        if (!('optin' === r ? void 0 !== t[n]._zod.optin : 'optional' === t[n]._zod.optout)) return n + 1;
      return 0;
    }
    function oj(t, r, n, i, a, o) {
      let s = oh(r, Object.prototype.propertyIsEnumerable),
        u = oy(r),
        l = oy(r),
        d = oy(r);
      (t.write(`const ${u} = Object.getOwnPropertySymbols(${n});`),
        t.write(`const ${l} = Object.getOwnPropertyNames(${n});`),
        t.write(`for (let ${d} = 0; ${d} < ${l}.length; ${d}++) {`),
        t.indented((t) => {
          (t.write(`const ${i} = ${l}[${d}];`),
            t.write(`if (${i} === "__proto__" || !${s}.call(${n}, ${i})) continue;`),
            a(t));
        }),
        t.write('}'),
        t.write(`for (let ${d} = 0; ${d} < ${u}.length; ${d}++) {`),
        t.indented((t) => {
          (t.write(`const ${i} = ${u}[${d}];`),
            t.write(`if (!${s}.call(${n}, ${i})) continue;`),
            o ? t.write(o) : a(t));
        }),
        t.write('}'));
    }
    function oR(t) {
      return (
        'function' == typeof t &&
        ('AsyncFunction' === t.constructor.name || 'AsyncFunction' === t[Symbol.toStringTag])
      );
    }
    function oC(t, r, n) {
      let i = t._zod.run({ value: n, issues: [] }, {});
      return i && 'function' == typeof i.then ? od : 0 === i.issues.length ? i.value : r();
    }
    function oZ(t) {
      return (t.checks && (t.checks = [...t.checks]), t);
    }
    function oL(t, r) {
      return new t(oZ({ type: 'string', ...e9(r) }));
    }
    function oM(t, r) {
      return new t(oZ({ type: 'string', coerce: !0, ...e9(r) }));
    }
    function oV(t, r) {
      return new t({ type: 'string', format: 'email', check: 'string_format', abort: !1, ...e9(r) });
    }
    function oB(t, r) {
      return new t({ type: 'string', format: 'guid', check: 'string_format', abort: !1, ...e9(r) });
    }
    function oJ(t, r) {
      return new t({ type: 'string', format: 'uuid', check: 'string_format', abort: !1, ...e9(r) });
    }
    function oF(t, r) {
      return new t({
        type: 'string',
        format: 'uuid',
        check: 'string_format',
        abort: !1,
        version: 'v4',
        ...e9(r),
      });
    }
    function oG(t, r) {
      return new t({
        type: 'string',
        format: 'uuid',
        check: 'string_format',
        abort: !1,
        version: 'v6',
        ...e9(r),
      });
    }
    function oW(t, r) {
      return new t({
        type: 'string',
        format: 'uuid',
        check: 'string_format',
        abort: !1,
        version: 'v7',
        ...e9(r),
      });
    }
    function oK(t, r) {
      return new t({ type: 'string', format: 'url', check: 'string_format', abort: !1, ...e9(r) });
    }
    function oq(t, r) {
      return new t({ type: 'string', format: 'emoji', check: 'string_format', abort: !1, ...e9(r) });
    }
    function oH(t, r) {
      return new t({ type: 'string', format: 'nanoid', check: 'string_format', abort: !1, ...e9(r) });
    }
    function oX(t, r) {
      return new t({ type: 'string', format: 'cuid', check: 'string_format', abort: !1, ...e9(r) });
    }
    function oY(t, r) {
      return new t({ type: 'string', format: 'cuid2', check: 'string_format', abort: !1, ...e9(r) });
    }
    function oQ(t, r) {
      return new t({ type: 'string', format: 'ulid', check: 'string_format', abort: !1, ...e9(r) });
    }
    function o0(t, r) {
      return new t({ type: 'string', format: 'xid', check: 'string_format', abort: !1, ...e9(r) });
    }
    function o4(t, r) {
      return new t({ type: 'string', format: 'ksuid', check: 'string_format', abort: !1, ...e9(r) });
    }
    function o1(t, r) {
      return new t({ type: 'string', format: 'ipv4', check: 'string_format', abort: !1, ...e9(r) });
    }
    function o6(t, r) {
      return new t({ type: 'string', format: 'ipv6', check: 'string_format', abort: !1, ...e9(r) });
    }
    function o2(t, r) {
      return new t({ type: 'string', format: 'mac', check: 'string_format', abort: !1, ...e9(r) });
    }
    function o9(t, r) {
      return new t({ type: 'string', format: 'cidrv4', check: 'string_format', abort: !1, ...e9(r) });
    }
    function o3(t, r) {
      return new t({ type: 'string', format: 'cidrv6', check: 'string_format', abort: !1, ...e9(r) });
    }
    function o7(t, r) {
      return new t({ type: 'string', format: 'base64', check: 'string_format', abort: !1, ...e9(r) });
    }
    function o5(t, r) {
      return new t({ type: 'string', format: 'base64url', check: 'string_format', abort: !1, ...e9(r) });
    }
    function o8(t, r) {
      return new t({ type: 'string', format: 'e164', check: 'string_format', abort: !1, ...e9(r) });
    }
    function se(t, r) {
      return new t({ type: 'string', format: 'credit_card', check: 'string_format', abort: !1, ...e9(r) });
    }
    function st(t, r) {
      return new t({ type: 'string', format: 'iban', check: 'string_format', abort: !1, ...e9(r) });
    }
    function sr(t, r) {
      return new t({ type: 'string', format: 'jwt', check: 'string_format', abort: !1, ...e9(r) });
    }
    (t.s(
      [
        'INVALID',
        0,
        od,
        'ZodCompileAsyncError',
        0,
        of,
        'ZodCompileUnsupportedError',
        0,
        om,
        'compile',
        0,
        op,
        'compileFn',
        0,
        og,
        'withParser',
        0,
        ov,
      ],
      62792,
    ),
      t.i(62792));
    let sn = { Any: null, Minute: -1, Second: 0, Millisecond: 3, Microsecond: 6 };
    function si(t, r) {
      return new t({
        type: 'string',
        format: 'datetime',
        check: 'string_format',
        offset: !1,
        local: !1,
        precision: null,
        ...e9(r),
      });
    }
    function sa(t, r) {
      return new t({ type: 'string', format: 'date', check: 'string_format', ...e9(r) });
    }
    function so(t, r) {
      return new t({ type: 'string', format: 'time', check: 'string_format', precision: null, ...e9(r) });
    }
    function ss(t, r) {
      return new t({ type: 'string', format: 'duration', check: 'string_format', ...e9(r) });
    }
    function su(t, r) {
      return new t(oZ({ type: 'number', checks: [], ...e9(r) }));
    }
    function sl(t, r) {
      return new t(oZ({ type: 'number', coerce: !0, checks: [], ...e9(r) }));
    }
    function sd(t, r) {
      return new t({ type: 'number', check: 'number_format', abort: !1, format: 'safeint', ...e9(r) });
    }
    function sc(t, r) {
      return new t({ type: 'number', check: 'number_format', abort: !1, format: 'float32', ...e9(r) });
    }
    function sf(t, r) {
      return new t({ type: 'number', check: 'number_format', abort: !1, format: 'float64', ...e9(r) });
    }
    function sm(t, r) {
      return new t({ type: 'number', check: 'number_format', abort: !1, format: 'int32', ...e9(r) });
    }
    function sp(t, r) {
      return new t({ type: 'number', check: 'number_format', abort: !1, format: 'uint32', ...e9(r) });
    }
    function sv(t, r) {
      return new t({ type: 'boolean', ...e9(r) });
    }
    function sg(t, r) {
      return new t({ type: 'boolean', coerce: !0, ...e9(r) });
    }
    function sh(t, r) {
      return new t({ type: 'bigint', ...e9(r) });
    }
    function s$(t, r) {
      return new t({ type: 'bigint', coerce: !0, ...e9(r) });
    }
    function sy(t, r) {
      return new t({ type: 'bigint', check: 'bigint_format', abort: !1, format: 'int64', ...e9(r) });
    }
    function s_(t, r) {
      return new t({ type: 'bigint', check: 'bigint_format', abort: !1, format: 'uint64', ...e9(r) });
    }
    function sb(t, r) {
      return new t({ type: 'symbol', ...e9(r) });
    }
    function sx(t, r) {
      return new t({ type: 'undefined', ...e9(r) });
    }
    function sw(t, r) {
      return new t({ type: 'null', ...e9(r) });
    }
    function sI(t) {
      return new t({ type: 'any' });
    }
    function sk(t) {
      return new t({ type: 'unknown' });
    }
    function sS(t, r) {
      return new t({ type: 'never', ...e9(r) });
    }
    function sO(t, r) {
      return new t({ type: 'void', ...e9(r) });
    }
    function sN(t, r) {
      return new t({ type: 'date', ...e9(r) });
    }
    function sE(t, r) {
      return new t({ type: 'date', coerce: !0, ...e9(r) });
    }
    function sP(t, r) {
      return new t({ type: 'nan', ...e9(r) });
    }
    function sA(t, r) {
      return new nI({ check: 'less_than', ...e9(r), value: t, inclusive: !1 });
    }
    function sD(t, r) {
      return new nI({ check: 'less_than', ...e9(r), value: t, inclusive: !0 });
    }
    function sz(t, r) {
      return new nk({ check: 'greater_than', ...e9(r), value: t, inclusive: !1 });
    }
    function sU(t, r) {
      return new nk({ check: 'greater_than', ...e9(r), value: t, inclusive: !0 });
    }
    function sT(t) {
      return sz(0, t);
    }
    function sj(t) {
      return sA(0, t);
    }
    function sR(t) {
      return sD(0, t);
    }
    function sC(t) {
      return sU(0, t);
    }
    function sZ(t, r) {
      return new nS({ check: 'multiple_of', ...e9(r), value: t });
    }
    function sL(t, r) {
      return new nE({ check: 'max_size', ...e9(r), maximum: t });
    }
    function sM(t, r) {
      return new nP({ check: 'min_size', ...e9(r), minimum: t });
    }
    function sV(t, r) {
      return new nA({ check: 'size_equals', ...e9(r), size: t });
    }
    function sB(t, r) {
      return new nD({ check: 'max_length', ...e9(r), maximum: t });
    }
    function sJ(t, r) {
      return new nz({ check: 'min_length', ...e9(r), minimum: t });
    }
    function sF(t, r) {
      return new nU({ check: 'length_equals', ...e9(r), length: t });
    }
    function sG(t, r) {
      return new nj({ check: 'string_format', format: 'regex', ...e9(r), pattern: t });
    }
    function sW(t) {
      return new nR({ check: 'string_format', format: 'lowercase', ...e9(t) });
    }
    function sK(t) {
      return new nC({ check: 'string_format', format: 'uppercase', ...e9(t) });
    }
    function sq(t, r) {
      return new nZ({ check: 'string_format', format: 'includes', ...e9(r), includes: t });
    }
    function sH(t, r) {
      return new nL({ check: 'string_format', format: 'starts_with', ...e9(r), prefix: t });
    }
    function sX(t, r) {
      return new nM({ check: 'string_format', format: 'ends_with', ...e9(r), suffix: t });
    }
    function sY(t, r, n) {
      return new nB({ check: 'property', property: t, schema: r, ...e9(n) });
    }
    function sQ(t, r) {
      return new nJ({ check: 'properties', shape: t, ...e9(r) });
    }
    function s0(t, r) {
      return new nF({ check: 'mime_type', mime: t, ...e9(r) });
    }
    function s4(t) {
      return new nG({ check: 'overwrite', tx: t });
    }
    function s1(t) {
      return s4((r) => r.normalize(t));
    }
    function s6() {
      return s4((t) => t.trim());
    }
    function s2() {
      return s4((t) => t.toLowerCase());
    }
    function s9() {
      return s4((t) => t.toUpperCase());
    }
    function s3() {
      return s4((t) => eW(t));
    }
    function s7(t, r, n) {
      return new t({ type: 'array', element: r, ...e9(n) });
    }
    function s5(t, r, n) {
      return new t({ type: 'union', options: r, ...e9(n) });
    }
    function s8(t, r, n) {
      return new t({ type: 'union', options: r, inclusive: !1, ...e9(n) });
    }
    function ue(t, r, n, i) {
      return new t({ type: 'union', options: n, discriminator: r, ...e9(i) });
    }
    function ut(t, r, n) {
      return new t({ type: 'intersection', left: r, right: n });
    }
    function ur(t, r, n, i) {
      let a = n instanceof nq,
        o = a ? i : n;
      return new t({ type: 'tuple', items: r, rest: a ? n : null, ...e9(o) });
    }
    function un(t, r, n, i) {
      return new t({ type: 'record', keyType: r, valueType: n, ...e9(i) });
    }
    function ui(t, r, n, i) {
      return new t({ type: 'map', keyType: r, valueType: n, ...e9(i) });
    }
    function ua(t, r, n) {
      return new t({ type: 'set', valueType: r, ...e9(n) });
    }
    function uo(t, r, n) {
      return new t({
        type: 'enum',
        entries: Array.isArray(r) ? Object.fromEntries(r.map((t) => [t, t])) : r,
        ...e9(n),
      });
    }
    function us(t, r, n) {
      return new t({ type: 'enum', entries: r, ...e9(n) });
    }
    function uu(t, r, n) {
      return new t({ type: 'literal', values: Array.isArray(r) ? r : [r], ...e9(n) });
    }
    function ul(t, r) {
      return new t({ type: 'file', ...e9(r) });
    }
    function ud(t, r) {
      return new t({ type: 'transform', transform: r });
    }
    function uc(t, r) {
      return new t({ type: 'optional', innerType: r });
    }
    function uf(t, r) {
      return new t({ type: 'nullable', innerType: r });
    }
    function um(t, r, n) {
      return new t({
        type: 'default',
        innerType: r,
        get defaultValue() {
          return 'function' == typeof n ? n() : eY(n);
        },
      });
    }
    function up(t, r, n) {
      return new t({ type: 'nonoptional', innerType: r, ...e9(n) });
    }
    function uv(t, r) {
      return new t({ type: 'success', innerType: r });
    }
    function ug(t, r, n) {
      return new t({ type: 'catch', innerType: r, catchValue: 'function' == typeof n ? n : tZ(n) });
    }
    function uh(t, r, n) {
      return new t({ type: 'pipe', in: r, out: n });
    }
    function u$(t, r) {
      return new t({ type: 'readonly', innerType: r });
    }
    function uy(t, r, n) {
      return new t({ type: 'template_literal', parts: r, ...e9(n) });
    }
    function u_(t, r) {
      return new t({ type: 'lazy', getter: r });
    }
    function ub(t, r) {
      return new t({ type: 'promise', innerType: r });
    }
    function ux(t, r, n) {
      let i = e9(n);
      return (i.abort ?? (i.abort = !0), new t({ type: 'custom', check: 'custom', fn: r, ...i }));
    }
    function uw(t, r, n) {
      return new t({ type: 'custom', check: 'custom', fn: r, ...e9(n) });
    }
    function uI(t, r) {
      let n = uk(
        (r) => (
          (r.addIssue = (t) => {
            'string' == typeof t
              ? r.issues.push(tb(t, r.value, n._zod.def))
              : (t.fatal && (t.continue = !1),
                t.code ?? (t.code = 'custom'),
                'input' in t || (t.input = r.value),
                t.inst ?? (t.inst = n),
                t.continue ?? (t.continue = !n._zod.def.abort),
                r.issues.push(tb(t)));
          }),
          t(r.value, r)
        ),
        r,
      );
      return n;
    }
    function uk(t, r) {
      let n = new n_({ check: 'custom', ...e9(r) });
      return ((n._zod.check = t), n);
    }
    function uS(t) {
      let r = new n_({ check: 'describe' });
      return (
        (r._zod.onattach = [
          (r) => {
            let n = ol.get(r) ?? {};
            ol.add(r, { ...n, description: t });
          },
        ]),
        (r._zod.check = () => {}),
        r
      );
    }
    function uO(t) {
      let r = new n_({ check: 'meta' });
      return (
        (r._zod.onattach = [
          (r) => {
            let n = ol.get(r) ?? {};
            ol.add(r, { ...n, ...t });
          },
        ]),
        (r._zod.check = () => {}),
        r
      );
    }
    function uN(t, r) {
      let n = e9(r),
        i = n.truthy ?? ['true', '1', 'yes', 'on', 'y', 'enabled'],
        a = n.falsy ?? ['false', '0', 'no', 'off', 'n', 'disabled'];
      'sensitive' !== n.case &&
        ((i = i.map((t) => ('string' == typeof t ? t.toLowerCase() : t))),
        (a = a.map((t) => ('string' == typeof t ? t.toLowerCase() : t))));
      let o = new Set(i),
        s = new Set(a),
        u = t.Codec ?? az,
        l = t.Boolean ?? iL,
        d = new u({
          type: 'pipe',
          in: new (t.String ?? nQ)({ type: 'string', error: n.error }),
          out: new l({ type: 'boolean', error: n.error }),
          transform: (t, r) => {
            let i = t;
            return (
              'sensitive' !== n.case && (i = i.toLowerCase()),
              !!o.has(i) ||
                (!s.has(i) &&
                  (r.issues.push({
                    code: 'invalid_value',
                    expected: 'stringbool',
                    values: [...o, ...s],
                    input: r.value,
                    inst: d,
                    continue: !1,
                  }),
                  {}))
            );
          },
          reverseTransform: (t, r) => (!0 === t ? i[0] || 'true' : a[0] || 'false'),
          error: n.error,
        });
      return (
        (d._zod.bag.truthy = i),
        (d._zod.bag.falsy = a),
        (d._zod.bag.case = n.case ?? 'insensitive'),
        d
      );
    }
    function uE(t, r, n, i = {}) {
      let a = {
        check: 'string_format',
        type: 'string',
        format: r,
        fn: 'function' == typeof n ? n : (t) => n.test(t),
        ...e9(i),
      };
      return (n instanceof RegExp && (a.pattern = n), new t(a));
    }
    function uP(t, ...r) {
      for (let n of r)
        for (let r of Reflect.ownKeys(n)) Object.prototype.propertyIsEnumerable.call(n, r) && eT(t, r, n[r]);
      return t;
    }
    function uA(t) {
      let r = t?.target ?? 'draft-2020-12';
      return (
        'draft-4' === r && (r = 'draft-04'),
        'draft-7' === r && (r = 'draft-07'),
        {
          processors: t.processors ?? {},
          metadataRegistry: t?.metadata ?? ol,
          target: r,
          unrepresentable: t?.unrepresentable ?? 'throw',
          override: t?.override ?? (() => {}),
          io: t?.io ?? 'output',
          counter: 0,
          seen: new Map(),
          sharedDefsExtractedFor: void 0,
          sharedEmitDoneFor: void 0,
          cycles: t?.cycles ?? 'ref',
          reused: t?.reused ?? 'inline',
          intersections: [],
          deferred: [],
          external: t?.external ?? void 0,
        }
      );
    }
    function uD(t, r, n, i, a) {
      let o =
        'function' == typeof r.unrepresentable
          ? r.unrepresentable({ zodSchema: t, path: i.path, message: a })
          : r.unrepresentable;
      if ('any' === o) return !1;
      if (void 0 === o || 'throw' === o) throw Error(a);
      return (Object.assign(n, o), !0);
    }
    function uz(t, r, n = { path: [], schemaPath: [] }) {
      var i;
      let a = t._zod.def,
        o = r.seen.get(t);
      if (o) return (o.count++, n.schemaPath.includes(t) && (o.cycle = n.path), o.schema);
      let s = { schema: {}, count: 1, cycle: void 0, path: n.path };
      (r.seen.set(t, s), (r.sharedDefsExtractedFor = void 0), (r.sharedEmitDoneFor = void 0));
      let u = t._zod.toJSONSchema?.();
      if (u) s.schema = u;
      else {
        let i = { ...n, schemaPath: [...n.schemaPath, t], path: n.path };
        if (t._zod.processJSONSchema) t._zod.processJSONSchema(r, s.schema, i);
        else {
          let n = s.schema,
            o = r.processors[a.type];
          if (!o) throw Error(`[toJSONSchema]: Non-representable type encountered: ${a.type}`);
          o(t, r, n, i);
        }
        let o = t._zod.parent;
        o && (s.ref || (s.ref = o), uz(o, r, i), (r.seen.get(o).isParent = !0));
      }
      let l = r.metadataRegistry.get(t);
      return (
        l && uP(s.schema, l),
        'input' === r.io &&
          (function t(r, n) {
            let i = n ?? { seen: new Set() };
            if (i.seen.has(r)) return !1;
            i.seen.add(r);
            let a = r._zod.def;
            if ('transform' === a.type) return !0;
            if ('array' === a.type) return t(a.element, i);
            if ('set' === a.type) return t(a.valueType, i);
            if ('lazy' === a.type) return t(a.getter(), i);
            if (
              'promise' === a.type ||
              'optional' === a.type ||
              'nonoptional' === a.type ||
              'nullable' === a.type ||
              'readonly' === a.type ||
              'default' === a.type ||
              'prefault' === a.type ||
              'catch' === a.type
            )
              return t(a.innerType, i);
            if ('intersection' === a.type) return t(a.left, i) || t(a.right, i);
            if ('record' === a.type || 'map' === a.type) return t(a.keyType, i) || t(a.valueType, i);
            if ('pipe' === a.type) return !!r._zod.traits.has('$ZodCodec') || t(a.in, i) || t(a.out, i);
            if ('object' === a.type) {
              for (let r in a.shape) if (t(a.shape[r], i)) return !0;
              return !1;
            }
            if ('union' === a.type) {
              for (let r of a.options) if (t(r, i)) return !0;
              return !1;
            }
            if ('tuple' === a.type) {
              for (let r of a.items) if (t(r, i)) return !0;
              if (a.rest && t(a.rest, i)) return !0;
            }
            return !1;
          })(t) &&
          (delete s.schema.examples, delete s.schema.default),
        'input' === r.io &&
          '_prefault' in s.schema &&
          ((i = s.schema).default ?? (i.default = s.schema._prefault)),
        delete s.schema._prefault,
        r.seen.get(t).schema
      );
    }
    function uU(t) {
      return t.replace(/~/g, '~0').replace(/\//g, '~1');
    }
    function uT(t, r) {
      let n = t.seen.get(r);
      if (!n) throw Error('Unprocessed schema. This is a bug in Zod.');
      if (t.external && t.sharedDefsExtractedFor === t.external) return;
      let i = new Map();
      for (let r of t.seen.entries()) {
        let n = t.metadataRegistry.get(r[0])?.id;
        if (n) {
          let t = i.get(n);
          if (t && t !== r[0])
            throw Error(
              `Duplicate schema id "${n}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`,
            );
          i.set(n, r[0]);
        }
      }
      let a = (r) => {
        if (r[1].schema.$ref) return;
        let i = r[1],
          { ref: a, defId: o } = ((r) => {
            let i = 'draft-2020-12' === t.target ? '$defs' : 'definitions';
            if (t.external) {
              let n = t.external.registry.get(r[0])?.id,
                a = t.external.uri ?? ((t) => t);
              if (n) return { ref: a(n) };
              let o = r[1].defId ?? r[1].schema.id ?? `schema${t.counter++}`;
              return ((r[1].defId = o), { defId: o, ref: `${a('__shared')}#/${i}/${uU(o)}` });
            }
            let a = `#/${i}/`;
            if (r[1] === n && !r[1].schema.id) return { ref: '#' };
            let o = r[1].schema.id ?? `__schema${t.counter++}`;
            return { defId: o, ref: a + uU(o) };
          })(r);
        ((i.def = { ...i.schema }), o && (i.defId = o));
        let s = i.schema;
        for (let t in s) delete s[t];
        s.$ref = a;
      };
      if ('throw' === t.cycles)
        for (let r of t.seen.entries()) {
          let t = r[1];
          if (t.cycle)
            throw Error(`Cycle detected: #/${t.cycle?.join('/')}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
        }
      for (let n of t.seen.entries()) {
        let i = n[1];
        if (r === n[0]) {
          a(n);
          continue;
        }
        if (t.external) {
          let i = t.external.registry.get(n[0])?.id;
          if (r !== n[0] && i) {
            a(n);
            continue;
          }
        }
        if (t.metadataRegistry.get(n[0])?.id || i.cycle) {
          a(n);
          continue;
        }
        i.count > 1 && 'ref' === t.reused && a(n);
      }
      t.external && (t.sharedDefsExtractedFor = t.external);
    }
    (t.s(
      [
        'TimePrecision',
        0,
        sn,
        '_any',
        0,
        sI,
        '_array',
        0,
        s7,
        '_base64',
        0,
        o7,
        '_base64url',
        0,
        o5,
        '_bigint',
        0,
        sh,
        '_boolean',
        0,
        sv,
        '_catch',
        0,
        ug,
        '_check',
        0,
        uk,
        '_cidrv4',
        0,
        o9,
        '_cidrv6',
        0,
        o3,
        '_coercedBigint',
        0,
        s$,
        '_coercedBoolean',
        0,
        sg,
        '_coercedDate',
        0,
        sE,
        '_coercedNumber',
        0,
        sl,
        '_coercedString',
        0,
        oM,
        '_creditCard',
        0,
        se,
        '_cuid',
        0,
        oX,
        '_cuid2',
        0,
        oY,
        '_custom',
        0,
        ux,
        '_date',
        0,
        sN,
        '_default',
        0,
        um,
        '_discriminatedUnion',
        0,
        ue,
        '_e164',
        0,
        o8,
        '_email',
        0,
        oV,
        '_emoji',
        0,
        oq,
        '_endsWith',
        0,
        sX,
        '_enum',
        0,
        uo,
        '_file',
        0,
        ul,
        '_float32',
        0,
        sc,
        '_float64',
        0,
        sf,
        '_gt',
        0,
        sz,
        '_gte',
        0,
        sU,
        '_guid',
        0,
        oB,
        '_iban',
        0,
        st,
        '_includes',
        0,
        sq,
        '_int',
        0,
        sd,
        '_int32',
        0,
        sm,
        '_int64',
        0,
        sy,
        '_intersection',
        0,
        ut,
        '_ipv4',
        0,
        o1,
        '_ipv6',
        0,
        o6,
        '_isoDate',
        0,
        sa,
        '_isoDateTime',
        0,
        si,
        '_isoDuration',
        0,
        ss,
        '_isoTime',
        0,
        so,
        '_jwt',
        0,
        sr,
        '_ksuid',
        0,
        o4,
        '_lazy',
        0,
        u_,
        '_length',
        0,
        sF,
        '_literal',
        0,
        uu,
        '_lowercase',
        0,
        sW,
        '_lt',
        0,
        sA,
        '_lte',
        0,
        sD,
        '_mac',
        0,
        o2,
        '_map',
        0,
        ui,
        '_max',
        0,
        sD,
        '_maxLength',
        0,
        sB,
        '_maxSize',
        0,
        sL,
        '_mime',
        0,
        s0,
        '_min',
        0,
        sU,
        '_minLength',
        0,
        sJ,
        '_minSize',
        0,
        sM,
        '_multipleOf',
        0,
        sZ,
        '_nan',
        0,
        sP,
        '_nanoid',
        0,
        oH,
        '_nativeEnum',
        0,
        us,
        '_negative',
        0,
        sj,
        '_never',
        0,
        sS,
        '_nonnegative',
        0,
        sC,
        '_nonoptional',
        0,
        up,
        '_nonpositive',
        0,
        sR,
        '_normalize',
        0,
        s1,
        '_null',
        0,
        sw,
        '_nullable',
        0,
        uf,
        '_number',
        0,
        su,
        '_optional',
        0,
        uc,
        '_overwrite',
        0,
        s4,
        '_pipe',
        0,
        uh,
        '_positive',
        0,
        sT,
        '_promise',
        0,
        ub,
        '_properties',
        0,
        sQ,
        '_property',
        0,
        sY,
        '_readonly',
        0,
        u$,
        '_record',
        0,
        un,
        '_refine',
        0,
        uw,
        '_regex',
        0,
        sG,
        '_set',
        0,
        ua,
        '_size',
        0,
        sV,
        '_slugify',
        0,
        s3,
        '_startsWith',
        0,
        sH,
        '_string',
        0,
        oL,
        '_stringFormat',
        0,
        uE,
        '_stringbool',
        0,
        uN,
        '_success',
        0,
        uv,
        '_superRefine',
        0,
        uI,
        '_symbol',
        0,
        sb,
        '_templateLiteral',
        0,
        uy,
        '_toLowerCase',
        0,
        s2,
        '_toUpperCase',
        0,
        s9,
        '_transform',
        0,
        ud,
        '_trim',
        0,
        s6,
        '_tuple',
        0,
        ur,
        '_uint32',
        0,
        sp,
        '_uint64',
        0,
        s_,
        '_ulid',
        0,
        oQ,
        '_undefined',
        0,
        sx,
        '_union',
        0,
        s5,
        '_unknown',
        0,
        sk,
        '_uppercase',
        0,
        sK,
        '_url',
        0,
        oK,
        '_uuid',
        0,
        oJ,
        '_uuidv4',
        0,
        oF,
        '_uuidv6',
        0,
        oG,
        '_uuidv7',
        0,
        oW,
        '_void',
        0,
        sO,
        '_xid',
        0,
        o0,
        '_xor',
        0,
        s8,
        'describe',
        0,
        uS,
        'meta',
        0,
        uO,
      ],
      71780,
    ),
      t.i(71780));
    let uj = new Set(['type', 'properties', 'required', 'additionalProperties']),
      uR = ['oneOf', 'anyOf'];
    function uC(t) {
      let r = t.additionalProperties;
      return void 0 === r || !1 === r || 'object' != typeof r || null === r
        ? null
        : Object.keys(r).length
          ? r
          : null;
    }
    function uZ(t) {
      let r = [];
      for (let n of t) {
        if ('object' != typeof n || 'object' !== n.type) return null;
        for (let t in n) if (!uj.has(t)) return null;
        r.push(n);
      }
      let n = {},
        i = new Set();
      for (let t of r) {
        for (let i in t.properties) {
          if (Object.prototype.hasOwnProperty.call(n, i)) continue;
          let t = [];
          for (let n of r) {
            let r = n.properties?.[i] ?? uC(n);
            null != r && (t.some((t) => JSON.stringify(t) === JSON.stringify(r)) || t.push(r));
          }
          eT(n, i, 1 === t.length ? t[0] : (uZ(t) ?? { allOf: t }));
        }
        for (let r of t.required ?? []) i.add(r);
      }
      let a = { type: 'object', properties: n };
      if ((i.size && (a.required = [...i]), r.every((t) => !1 === t.additionalProperties)))
        a.additionalProperties = !1;
      else {
        let t = [];
        for (let n of r) {
          let r = uC(n);
          r && !t.some((t) => JSON.stringify(t) === JSON.stringify(r)) && t.push(r);
        }
        1 === t.length
          ? (a.additionalProperties = t[0])
          : t.length > 1 && (a.additionalProperties = { allOf: t });
      }
      return a;
    }
    function uL(t, r) {
      let n = t.seen.get(r);
      if (!n) throw Error('Unprocessed schema. This is a bug in Zod.');
      let i = (r) => {
        let n = t.seen.get(r);
        if (null === n.ref) return;
        let a = n.def ?? n.schema,
          o = { ...a },
          s = n.ref;
        if (((n.ref = null), s)) {
          i(s);
          let n = t.seen.get(s),
            u = n.schema;
          if (
            (u.$ref && ('draft-07' === t.target || 'draft-04' === t.target || 'openapi-3.0' === t.target)
              ? ((a.allOf = a.allOf ?? []), a.allOf.push(u))
              : uP(a, u),
            uP(a, o),
            r._zod.parent === s)
          )
            for (let t in a) '$ref' !== t && 'allOf' !== t && (t in o || delete a[t]);
          if (u.$ref && n.def)
            for (let t in a)
              '$ref' !== t &&
                'allOf' !== t &&
                t in n.def &&
                JSON.stringify(a[t]) === JSON.stringify(n.def[t]) &&
                delete a[t];
        }
        let u = r._zod.parent;
        if (u && u !== s) {
          i(u);
          let r = t.seen.get(u);
          if (r?.schema.$ref && ((a.$ref = r.schema.$ref), r.def))
            for (let t in a)
              '$ref' !== t &&
                'allOf' !== t &&
                t in r.def &&
                JSON.stringify(a[t]) === JSON.stringify(r.def[t]) &&
                delete a[t];
        }
        t.override({ zodSchema: r, jsonSchema: a, path: n.path ?? [] });
      };
      if (!t.external || t.sharedEmitDoneFor !== t.external) {
        for (let r of [...t.seen.entries()].reverse()) i(r[0]);
        if ('openapi-3.0' !== t.target)
          for (let r of t.seen.entries())
            !(function t(r) {
              let n = r.anyOf;
              if (!Array.isArray(n) || 0 === n.length || void 0 !== r.type) return;
              let i = [];
              for (let r of n) {
                if (!r || 'object' != typeof r) return;
                t(r);
                let n = Object.keys(r);
                if (1 !== n.length || 'type' !== n[0]) return;
                let a = r.type;
                for (let t of Array.isArray(a) ? a : [a]) {
                  if ('string' != typeof t) return;
                  i.includes(t) || i.push(t);
                }
              }
              (delete r.anyOf, (r.type = 1 === i.length ? i[0] : i));
            })(r[1].def ?? r[1].schema);
        for (let r of t.deferred) r();
        if (t.intersections.length) {
          let r = new Map();
          for (let n of t.seen.values())
            for (let t of [n.schema, n.def]) {
              let n = t?.allOf;
              if (!Array.isArray(n)) continue;
              let i = r.get(n);
              i ? i.push(t) : r.set(n, [t]);
            }
          for (let n of t.intersections)
            for (let t of r.get(n) ?? [])
              !(function (t) {
                let r = t.allOf;
                if (!Array.isArray(r) || r.length < 2) return;
                for (let r of uj) if (r in t) return;
                let n = r.filter((t) => uR.some((r) => Array.isArray(t[r]))),
                  i = null;
                if (n.length) {
                  let t = n[0],
                    a = uR.find((r) => Array.isArray(t[r]));
                  if (1 !== Object.keys(t).length) return;
                  let o = r.filter((r) => r !== t),
                    s = t[a].map((t) => uZ([...o, t]));
                  if (s.some((t) => !t)) return;
                  i = { [a]: s };
                } else i = uZ(r);
                i && (delete t.allOf, uP(t, i));
              })(t);
        }
      }
      let a = {};
      if (
        ('draft-2020-12' === t.target
          ? (a.$schema = 'https://json-schema.org/draft/2020-12/schema')
          : 'draft-07' === t.target
            ? (a.$schema = 'http://json-schema.org/draft-07/schema#')
            : 'draft-04' === t.target
              ? (a.$schema = 'http://json-schema.org/draft-04/schema#')
              : t.target,
        t.external?.uri)
      ) {
        let n = t.external.registry.get(r)?.id;
        if (!n) throw Error('Schema is missing an `id` property');
        a.$id = t.external.uri(n);
      }
      uP(a, n.defId ? n.schema : (n.def ?? n.schema));
      let o = t.metadataRegistry.get(r)?.id;
      void 0 !== o && a.id === o && delete a.id;
      let s = t.external?.defs ?? {};
      if (!t.external || t.sharedEmitDoneFor !== t.external)
        for (let r of t.seen.entries()) {
          let t = r[1];
          t.def && t.defId && (t.def.id === t.defId && delete t.def.id, eT(s, t.defId, t.def));
        }
      (t.external && (t.sharedEmitDoneFor = t.external),
        t.external ||
          (Object.keys(s).length > 0 &&
            ('draft-2020-12' === t.target ? (a.$defs = s) : (a.definitions = s))));
      try {
        let n = JSON.parse(JSON.stringify(a));
        return (
          Object.defineProperty(n, '~standard', {
            value: {
              ...r['~standard'],
              jsonSchema: { input: uV(r, 'input', t.processors), output: uV(r, 'output', t.processors) },
            },
            enumerable: !1,
            writable: !1,
          }),
          n
        );
      } catch (t) {
        throw Error('Error converting schema to JSON.');
      }
    }
    let uM =
        (t, r = {}) =>
        (n) => {
          let i = uA({ ...n, processors: r });
          return (uz(t, i), uT(i, t), uL(i, t));
        },
      uV =
        (t, r, n = {}) =>
        (i) => {
          let { libraryOptions: a, target: o } = i ?? {},
            s = uA({ ...(a ?? {}), target: o, io: r, processors: n });
          return (uz(t, s), uT(s, t), uL(s, t));
        };
    (t.s(
      [
        'createStandardJSONSchemaMethod',
        0,
        uV,
        'createToJSONSchemaMethod',
        0,
        uM,
        'extractDefs',
        0,
        uT,
        'finalize',
        0,
        uL,
        'handleUnrepresentable',
        0,
        uD,
        'initializeContext',
        0,
        uA,
        'process',
        0,
        uz,
        'processSchema',
        0,
        uz,
      ],
      55312,
    ),
      t.i(55312));
    let uB = (t, r, n) => {
        (void 0 === t[r] || n > t[r]) && (t[r] = n);
      },
      uJ = (t, r, n) => {
        (void 0 === t[r] || n < t[r]) && (t[r] = n);
      },
      uF = (t, r) => {
        (uB(t, 'minimum', r), uJ(t, 'maximum', r));
      },
      uG = (t, r) => {
        (t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(r) || t.multipleOf.push(r));
      },
      uW = (t, r) => {
        (t.patterns ?? (t.patterns = new Set()), t.patterns.add(r));
      },
      uK = (t, r) => {
        t.mime = t.mime ? t.mime.filter((t) => r.includes(t)) : [...r];
      },
      uq = (t, r) => {
        ((t.format = r), r.includes('int') && (t.isInt = !0));
      },
      uH = (t, r) => uB(t, 'minimum', r.minimum),
      uX = (t, r) => uJ(t, 'maximum', r.maximum),
      uY = (t) => (r, n) => {
        uq(r, n.format);
        let [i, a] = t[n.format];
        (uB(r, 'minimum', i), uJ(r, 'maximum', a));
      },
      uQ = {
        greater_than: (t, r) => uB(t, r.inclusive ? 'minimum' : 'exclusiveMinimum', r.value),
        less_than: (t, r) => uJ(t, r.inclusive ? 'maximum' : 'exclusiveMaximum', r.value),
        multiple_of: (t, r) => uG(t, r.value),
        number_format: uY(e8),
        bigint_format: uY(te),
        min_length: uH,
        max_length: uX,
        length_equals: (t, r) => uF(t, r.length),
        min_size: uH,
        max_size: uX,
        size_equals: (t, r) => uF(t, r.size),
        string_format: (t, r) => {
          (uq(t, r.format),
            r.pattern && uW(t, r.pattern),
            ('base64' === r.format || 'base64url' === r.format) && (t.contentEncoding = r.format),
            (r.local || -1 === r.precision) && (t.laxFormat = !0));
        },
        mime_type: (t, r) => uK(t, r.mime),
      };
    function u0(t) {
      let r = {},
        n = t._zod.def;
      for (let i of t._zod.traits.has('$ZodCheck') ? [t, ...(n.checks ?? [])] : (n.checks ?? []))
        uQ[i._zod.def.check]?.(r, i._zod.def);
      let i = t._zod.bag;
      for (let t of (void 0 !== i.minimum && uB(r, 'minimum', i.minimum),
      void 0 !== i.exclusiveMinimum && uB(r, 'exclusiveMinimum', i.exclusiveMinimum),
      void 0 !== i.maximum && uJ(r, 'maximum', i.maximum),
      void 0 !== i.exclusiveMaximum && uJ(r, 'exclusiveMaximum', i.exclusiveMaximum),
      void 0 !== i.multipleOf && uG(r, i.multipleOf),
      void 0 !== i.format && (r.format ?? (r.format = i.format), i.format.includes('int') && (r.isInt = !0)),
      i.mime && uK(r, i.mime),
      i.patterns ?? []))
        uW(r, t);
      return r;
    }
    let u4 = { guid: 'uuid', url: 'uri', datetime: 'date-time', json_string: 'json-string', regex: '' },
      u1 = new Map([
        [iI, rW],
        [iS, rK],
      ]),
      u6 = (t) => u1.get(t) ?? t,
      u2 = (t, r, n, i) => {
        n.type = 'string';
        let { minimum: a, maximum: o, format: s, patterns: u, contentEncoding: l, laxFormat: d } = u0(t);
        if (
          ('number' == typeof a && (n.minLength = a),
          'number' == typeof o && (n.maxLength = o),
          s &&
            ((n.format = u4[s] ?? s),
            '' === n.format && delete n.format,
            ('time' === s || d) && delete n.format),
          l && (n.contentEncoding = l),
          u && u.size > 0)
        ) {
          let t = [...u].map(u6);
          1 === t.length
            ? (n.pattern = t[0].source)
            : t.length > 1 &&
              (n.allOf = [
                ...t.map((t) => ({
                  ...('draft-07' === r.target || 'draft-04' === r.target || 'openapi-3.0' === r.target
                    ? { type: 'string' }
                    : {}),
                  pattern: t.source,
                })),
              ]);
        }
      },
      u9 = (t, r, n, i) => {
        let {
          minimum: a,
          maximum: o,
          multipleOf: s,
          exclusiveMaximum: u,
          exclusiveMinimum: l,
          isInt: d,
        } = u0(t);
        n.type = d ? 'integer' : 'number';
        let c = 'number' == typeof l && l >= (a ?? -1 / 0),
          f = 'number' == typeof u && u <= (o ?? 1 / 0),
          m = 'draft-04' === r.target || 'openapi-3.0' === r.target;
        if (
          (c
            ? m
              ? ((n.minimum = l), (n.exclusiveMinimum = !0))
              : (n.exclusiveMinimum = l)
            : 'number' == typeof a && (n.minimum = a),
          f
            ? m
              ? ((n.maximum = u), (n.exclusiveMaximum = !0))
              : (n.exclusiveMaximum = u)
            : 'number' == typeof o && (n.maximum = o),
          s)
        ) {
          let a = new Set();
          for (let o of s)
            Number.isFinite(o) && 0 !== o
              ? a.add(Math.abs(o))
              : uD(t, r, n, i, `A multipleOf divisor of ${o} cannot be represented in JSON Schema`);
          let [o, ...u] = a;
          (void 0 !== o && (n.multipleOf = o),
            u.length && (n.allOf = [...(n.allOf ?? []), ...u.map((t) => ({ multipleOf: t }))]));
        }
      },
      u3 = (t, r, n, i) => {
        n.type = 'boolean';
      },
      u7 = (t, r, n, i) => {
        uD(t, r, n, i, 'BigInt cannot be represented in JSON Schema');
      },
      u5 = (t, r, n, i) => {
        uD(t, r, n, i, 'Symbols cannot be represented in JSON Schema');
      },
      u8 = (t, r, n, i) => {
        'openapi-3.0' === r.target
          ? ((n.type = 'string'), (n.nullable = !0), (n.enum = [null]))
          : (n.type = 'null');
      },
      le = (t, r, n, i) => {
        uD(t, r, n, i, 'Undefined cannot be represented in JSON Schema');
      },
      lt = (t, r, n, i) => {
        uD(t, r, n, i, 'Void cannot be represented in JSON Schema');
      },
      lr = (t, r, n, i) => {
        n.not = {};
      },
      ln = (t, r, n, i) => {},
      li = (t, r, n, i) => {},
      la = (t, r, n, i) => {
        uD(t, r, n, i, 'Date cannot be represented in JSON Schema');
      },
      lo = (t, r, n, i) => {
        let a = eI(t._zod.def.entries);
        if (0 === a.length) {
          n.not = {};
          return;
        }
        (a.every((t) => 'number' == typeof t) && (n.type = 'number'),
          a.every((t) => 'string' == typeof t) && (n.type = 'string'),
          (n.enum = a));
      },
      ls = (t, r, n, i) => {
        let a = t._zod.def;
        if (0 === a.values.length) {
          n.not = {};
          return;
        }
        let o = [];
        for (let s of a.values)
          if (void 0 === s) {
            if (uD(t, r, n, i, 'Literal `undefined` cannot be represented in JSON Schema')) return;
          } else if ('bigint' == typeof s) {
            if (uD(t, r, n, i, 'BigInt literals cannot be represented in JSON Schema')) return;
            o.push(Number(s));
          } else o.push(s);
        if (0 === o.length);
        else if (1 === o.length) {
          let t = o[0];
          ((n.type = null === t ? 'null' : typeof t),
            'draft-04' === r.target || 'openapi-3.0' === r.target ? (n.enum = [t]) : (n.const = t));
        } else
          (o.every((t) => 'number' == typeof t) && (n.type = 'number'),
            o.every((t) => 'string' == typeof t) && (n.type = 'string'),
            o.every((t) => 'boolean' == typeof t) && (n.type = 'boolean'),
            o.every((t) => null === t) && (n.type = 'null'),
            (n.enum = o));
      },
      lu = (t, r, n, i) => {
        uD(t, r, n, i, 'NaN cannot be represented in JSON Schema');
      },
      ll = (t, r, n, i) => {
        let a = t._zod.pattern;
        if (!a) throw Error('Pattern not found in template literal');
        ((n.type = 'string'), (n.pattern = a.source));
      },
      ld = (t, r, n, i) => {
        ((n.type = 'string'), (n.format = 'binary'), (n.contentEncoding = 'binary'));
        let { minimum: a, maximum: o, mime: s } = u0(t);
        (void 0 !== a && (n.minLength = a),
          void 0 !== o && (n.maxLength = o),
          s &&
            (0 === s.length
              ? (n.not = {})
              : 1 === s.length
                ? (n.contentMediaType = s[0])
                : (n.anyOf = s.map((t) => ({ contentMediaType: t })))));
      },
      lc = (t, r, n, i) => {
        n.type = 'boolean';
      },
      lf = (t, r, n, i) => {
        uD(t, r, n, i, 'Custom types cannot be represented in JSON Schema');
      },
      lm = (t, r, n, i) => {
        uD(t, r, n, i, 'Function types cannot be represented in JSON Schema');
      },
      lp = (t, r, n, i) => {
        uD(t, r, n, i, 'Transforms cannot be represented in JSON Schema');
      },
      lv = (t, r, n, i) => {
        uD(t, r, n, i, 'Map cannot be represented in JSON Schema');
      },
      lg = (t, r, n, i) => {
        uD(t, r, n, i, 'Set cannot be represented in JSON Schema');
      },
      lh = (t, r, n, i) => {
        let a = t._zod.def,
          { minimum: o, maximum: s } = u0(t);
        ('number' == typeof o && (n.minItems = o),
          'number' == typeof s && (n.maxItems = s),
          (n.type = 'array'),
          (n.items = uz(a.element, r, { ...i, path: [...i.path, 'items'] })));
      };
    function l$(t) {
      let r = t._zod.def;
      return 'pipe' === r.type && r.in._zod.traits.has('$ZodTransform')
        ? l$(r.out)
        : 'catch' === r.type
          ? l$(r.innerType)
          : t._zod.optin;
    }
    let ly = (t, r, n, i) => {
        let a = t._zod.def,
          o = a.shape;
        if (
          Object.getOwnPropertySymbols(o).length &&
          uD(t, r, n, i, 'Symbol keys cannot be represented in JSON Schema')
        )
          return;
        for (let t in ((n.type = 'object'), (n.properties = {}), o))
          eT(n.properties, t, uz(o[t], r, { ...i, path: [...i.path, 'properties', t] }));
        let s = [];
        for (let t of Object.keys(o)) {
          let n = a.shape[t];
          ('input' === r.io ? void 0 === l$(n) : void 0 === n._zod.optout) && s.push(t);
        }
        (s.length > 0 && (n.required = s),
          a.catchall?._zod.def.type === 'never'
            ? (n.additionalProperties = !1)
            : a.catchall
              ? a.catchall &&
                (n.additionalProperties = uz(a.catchall, r, {
                  ...i,
                  path: [...i.path, 'additionalProperties'],
                }))
              : 'output' === r.io && (n.additionalProperties = !1));
      },
      l_ = (t, r, n, i) => {
        let a = t._zod.def,
          o = !1 === a.inclusive,
          s = a.options.map((t, n) => uz(t, r, { ...i, path: [...i.path, o ? 'oneOf' : 'anyOf', n] }));
        o ? (n.oneOf = s) : (n.anyOf = s);
      },
      lb = (t, r, n, i) => {
        let a = t._zod.def,
          o = uz(a.left, r, { ...i, path: [...i.path, 'allOf', 0] }),
          s = uz(a.right, r, { ...i, path: [...i.path, 'allOf', 1] }),
          u = (t) => 'allOf' in t && 1 === Object.keys(t).length,
          l = [...(u(o) ? o.allOf : [o]), ...(u(s) ? s.allOf : [s])];
        ((n.allOf = l), r.intersections.push(l));
      },
      lx = (t, r, n, i) => {
        let a = t._zod.def;
        n.type = 'array';
        let o = 'draft-2020-12' === r.target ? 'prefixItems' : 'items',
          s = 'draft-2020-12' === r.target || 'openapi-3.0' === r.target ? 'items' : 'additionalItems',
          u = a.items.map((t, n) => uz(t, r, { ...i, path: [...i.path, o, n] })),
          l = a.rest
            ? uz(a.rest, r, {
                ...i,
                path: [...i.path, s, ...('openapi-3.0' === r.target ? [a.items.length] : [])],
              })
            : null,
          d = a.items.length;
        for (; d > 0;) {
          let t = a.items[d - 1];
          if (!('input' === r.io ? void 0 !== l$(t) : 'optional' === t._zod.optout)) break;
          d--;
        }
        let c = a.items.length,
          f = !a.rest;
        ('draft-2020-12' === r.target
          ? ((n.prefixItems = u), f ? (n.items = !1) : l && (n.items = l))
          : 'openapi-3.0' === r.target
            ? ((n.items = { anyOf: u }), l && n.items.anyOf.push(l))
            : ((n.items = u), f ? (n.additionalItems = !1) : l && (n.additionalItems = l)),
          d > 0 && (n.minItems = d),
          f && (n.maxItems = c));
        let { minimum: m, maximum: p } = u0(t);
        ('number' == typeof m && (n.minItems = m), 'number' == typeof p && (n.maxItems = p));
      },
      lw = new WeakMap(),
      lI = (t, r, n, i) => {
        let a = t._zod.def;
        n.type = 'object';
        let o = a.keyType,
          s = u0(o).patterns;
        if ('loose' === a.mode && s && s.size > 0) {
          let t = uz(a.valueType, r, { ...i, path: [...i.path, 'patternProperties', '*'] });
          for (let r of ((n.patternProperties = {}), s)) eT(n.patternProperties, u6(r).source, t);
        } else {
          if ('draft-07' === r.target || 'draft-2020-12' === r.target) {
            n.propertyNames = uz(a.keyType, r, { ...i, path: [...i.path, 'propertyNames'] });
            let o = lw.get(r);
            (o ||
              ((o = []),
              lw.set(r, o),
              r.deferred.push(() =>
                (function (t) {
                  let r = new Map();
                  for (let n of t.seen.values()) n.def && !r.has(n.schema) && r.set(n.schema, n);
                  let n = new Map();
                  for (let i of lw.get(t) ?? []) {
                    let a = t.seen.get(i),
                      o = (a?.def ?? a?.schema)?.propertyNames;
                    if (!o || !0 === o || n.has(o)) continue;
                    let s = (function t(r, n, i) {
                      if (n.$ref) {
                        if (i.has(n)) return n;
                        i.add(n);
                        let a = r.get(n)?.def;
                        if (!a) return n;
                        let o = t(r, a, i);
                        return o === a ? n : o;
                      }
                      for (let a of ['anyOf', 'oneOf']) {
                        let o = n[a];
                        if (!Array.isArray(o)) continue;
                        let s = o.map((n) => t(r, n, i));
                        s.some((t, r) => t !== o[r]) && (n = { ...n, [a]: s });
                      }
                      let a = Array.isArray(n.type) ? n.type : [n.type],
                        o = !a.includes('string') && a.some((t) => 'number' === t || 'integer' === t),
                        s = n.enum ?? (void 0 !== n.const ? [n.const] : void 0);
                      if (!o && !s?.some((t) => 'number' == typeof t)) return n;
                      let {
                        minimum: u,
                        maximum: l,
                        exclusiveMinimum: d,
                        exclusiveMaximum: c,
                        multipleOf: f,
                        format: m,
                        id: p,
                        ...v
                      } = n;
                      return (
                        v.enum
                          ? (v.enum = v.enum.map((t) => ('number' == typeof t ? String(t) : t)))
                          : 'number' == typeof v.const && (v.const = String(v.const)),
                        o &&
                          ((v.type = 'string'), s || (v.pattern = (a.includes('number') ? nt : ne).source)),
                        v
                      );
                    })(r, o, new Set());
                    s !== o && n.set(o, s);
                  }
                  if (n.size)
                    for (let r of t.seen.values())
                      for (let t of [r.schema, r.def]) {
                        let r = t && n.get(t.propertyNames);
                        r && (t.propertyNames = r);
                      }
                })(r),
              )),
              o.push(t));
          }
          n.additionalProperties = uz(a.valueType, r, { ...i, path: [...i.path, 'additionalProperties'] });
        }
        let u = o._zod.values,
          l = 'input' === r.io && void 0 !== l$(a.valueType);
        if (u && !a.partial && !l) {
          let t = [...u].filter((t) => 'string' == typeof t || 'number' == typeof t);
          t.length > 0 && (n.required = t.map(String));
        }
      },
      lk = (t, r, n, i) => {
        let a = t._zod.def,
          o = uz(a.innerType, r, i),
          s = r.seen.get(t);
        'openapi-3.0' === r.target
          ? ((s.ref = a.innerType), (n.nullable = !0))
          : (n.anyOf = [o, { type: 'null' }]);
      },
      lS = (t, r, n, i) => {
        let a = t._zod.def;
        (uz(a.innerType, r, i), (r.seen.get(t).ref = a.innerType));
      },
      lO = Symbol();
    function lN(t, r, n, i, a) {
      let o = !1,
        s = JSON.stringify(t, (t, r) => ('bigint' != typeof r ? r : ((o = !0), null)));
      return o ? (uD(r, n, i, a, 'BigInt defaults cannot be represented in JSON Schema'), lO) : JSON.parse(s);
    }
    let lE = (t, r, n, i) => {
        let a = t._zod.def;
        (uz(a.innerType, r, i), (r.seen.get(t).ref = a.innerType));
        let o = lN(a.defaultValue, t, r, n, i);
        o !== lO && (n.default = o);
      },
      lP = (t, r, n, i) => {
        let a = t._zod.def;
        if ((uz(a.innerType, r, i), (r.seen.get(t).ref = a.innerType), 'input' !== r.io)) return;
        let o = lN(a.defaultValue, t, r, n, i);
        o !== lO && (n._prefault = o);
      },
      lA = (t, r, n, i) => {
        let a,
          o = t._zod.def;
        (uz(o.innerType, r, i), (r.seen.get(t).ref = o.innerType));
        try {
          a = o.catchValue(void 0);
        } catch {
          uD(t, r, n, i, 'Dynamic catch values are not supported in JSON Schema');
          return;
        }
        n.default = a;
      },
      lD = (t, r, n, i) => {
        let a = t._zod.def,
          o = a.in._zod.traits.has('$ZodTransform'),
          s = 'input' === r.io ? (o ? a.out : a.in) : a.out;
        (uz(s, r, i), (r.seen.get(t).ref = s));
      },
      lz = (t, r, n, i) => {
        let a = t._zod.def;
        (uz(a.innerType, r, i), (r.seen.get(t).ref = a.innerType), (n.readOnly = !0));
      },
      lU = (t, r, n, i) => {
        let a = t._zod.def;
        (uz(a.innerType, r, i), (r.seen.get(t).ref = a.innerType));
      },
      lT = (t, r, n, i) => {
        let a = t._zod.def;
        (uz(a.innerType, r, i), (r.seen.get(t).ref = a.innerType));
      },
      lj = (t, r, n, i) => {
        let a = t._zod.innerType;
        (uz(a, r, i), (r.seen.get(t).ref = a));
      },
      lR = {
        string: u2,
        number: u9,
        boolean: u3,
        bigint: u7,
        symbol: u5,
        null: u8,
        undefined: le,
        void: lt,
        never: lr,
        any: ln,
        unknown: li,
        date: la,
        enum: lo,
        literal: ls,
        nan: lu,
        template_literal: ll,
        file: ld,
        success: lc,
        custom: lf,
        function: lm,
        transform: lp,
        map: lv,
        set: lg,
        array: lh,
        object: ly,
        union: l_,
        intersection: lb,
        tuple: lx,
        record: lI,
        nullable: lk,
        nonoptional: lS,
        default: lE,
        prefault: lP,
        catch: lA,
        pipe: lD,
        readonly: lz,
        promise: lU,
        optional: lT,
        lazy: lj,
      };
    function lC(t, r) {
      if ('_idmap' in t) {
        let n = uA({ ...r, processors: lR }),
          i = {};
        for (let r of t._idmap.entries()) {
          let [t, i] = r;
          uz(i, n);
        }
        let a = {};
        for (let o of ((n.external = { registry: t, uri: r?.uri, defs: i }), t._idmap.entries())) {
          let [t, r] = o;
          (uT(n, r), eT(a, t, uL(n, r)));
        }
        return (
          Object.keys(i).length > 0 &&
            (a.__shared = { ['draft-2020-12' === n.target ? '$defs' : 'definitions']: i }),
          { schemas: a }
        );
      }
      let n = uA({ ...r, processors: lR });
      return (uz(t, n), uT(n, t), uL(n, t));
    }
    t.s([], 11461);
    var lZ = t.i(11461);
    t.s(
      [
        '$ZodAny',
        0,
        iG,
        '$ZodArray',
        0,
        iY,
        '$ZodAsyncError',
        0,
        tF,
        '$ZodBase64',
        0,
        ik,
        '$ZodBase64URL',
        0,
        iN,
        '$ZodBigInt',
        0,
        iM,
        '$ZodBigIntFormat',
        0,
        iV,
        '$ZodBoolean',
        0,
        iL,
        '$ZodCIDRv4',
        0,
        i_,
        '$ZodCIDRv6',
        0,
        ix,
        '$ZodCUID',
        0,
        ia,
        '$ZodCUID2',
        0,
        io,
        '$ZodCatch',
        0,
        aE,
        '$ZodCheck',
        0,
        n_,
        '$ZodCheckBigIntFormat',
        0,
        nN,
        '$ZodCheckEndsWith',
        0,
        nM,
        '$ZodCheckGreaterThan',
        0,
        nk,
        '$ZodCheckIncludes',
        0,
        nZ,
        '$ZodCheckLengthEquals',
        0,
        nU,
        '$ZodCheckLessThan',
        0,
        nI,
        '$ZodCheckLowerCase',
        0,
        nR,
        '$ZodCheckMaxLength',
        0,
        nD,
        '$ZodCheckMaxSize',
        0,
        nE,
        '$ZodCheckMimeType',
        0,
        nF,
        '$ZodCheckMinLength',
        0,
        nz,
        '$ZodCheckMinSize',
        0,
        nP,
        '$ZodCheckMultipleOf',
        0,
        nS,
        '$ZodCheckNumberFormat',
        0,
        nO,
        '$ZodCheckOverwrite',
        0,
        nG,
        '$ZodCheckProperties',
        0,
        nJ,
        '$ZodCheckProperty',
        0,
        nB,
        '$ZodCheckRegex',
        0,
        nj,
        '$ZodCheckSizeEquals',
        0,
        nA,
        '$ZodCheckStartsWith',
        0,
        nL,
        '$ZodCheckStringFormat',
        0,
        nT,
        '$ZodCheckUpperCase',
        0,
        nC,
        '$ZodCodec',
        0,
        az,
        '$ZodCreditCard',
        0,
        iD,
        '$ZodCustom',
        0,
        aB,
        '$ZodCustomStringFormat',
        0,
        iR,
        '$ZodCyclicError',
        0,
        aF,
        '$ZodDate',
        0,
        iH,
        '$ZodDefault',
        0,
        ax,
        '$ZodDiscriminatedUnion',
        0,
        at,
        '$ZodE164',
        0,
        iE,
        '$ZodEmail',
        0,
        n6,
        '$ZodEmoji',
        0,
        ir,
        '$ZodEncodeError',
        0,
        tG,
        '$ZodEnum',
        0,
        ap,
        '$ZodError',
        0,
        tQ,
        '$ZodExactOptional',
        0,
        a_,
        '$ZodFile',
        0,
        ag,
        '$ZodFunction',
        0,
        aL,
        '$ZodGUID',
        0,
        n4,
        '$ZodIBAN',
        0,
        iU,
        '$ZodIPv4',
        0,
        iv,
        '$ZodIPv6',
        0,
        i$,
        '$ZodISODate',
        0,
        ic,
        '$ZodISODateTime',
        0,
        id,
        '$ZodISODuration',
        0,
        ip,
        '$ZodISOTime',
        0,
        im,
        '$ZodIntersection',
        0,
        ar,
        '$ZodJWT',
        0,
        ij,
        '$ZodKSUID',
        0,
        il,
        '$ZodLazy',
        0,
        aV,
        '$ZodLiteral',
        0,
        av,
        '$ZodMAC',
        0,
        iy,
        '$ZodMap',
        0,
        ad,
        '$ZodNaN',
        0,
        aP,
        '$ZodNanoID',
        0,
        ii,
        '$ZodNever',
        0,
        iK,
        '$ZodNonOptional',
        0,
        ak,
        '$ZodNull',
        0,
        iF,
        '$ZodNullable',
        0,
        ab,
        '$ZodNumber',
        0,
        iC,
        '$ZodNumberFormat',
        0,
        iZ,
        '$ZodObject',
        0,
        i6,
        '$ZodObjectJIT',
        0,
        i2,
        '$ZodOptional',
        0,
        ay,
        '$ZodPipe',
        0,
        aA,
        '$ZodPrefault',
        0,
        aI,
        '$ZodPreprocess',
        0,
        aj,
        '$ZodPromise',
        0,
        aM,
        '$ZodReadonly',
        0,
        aR,
        '$ZodRealError',
        0,
        t0,
        '$ZodRecord',
        0,
        al,
        '$ZodRegistry',
        0,
        os,
        '$ZodSet',
        0,
        af,
        '$ZodString',
        0,
        nQ,
        '$ZodStringFormat',
        0,
        n0,
        '$ZodSuccess',
        0,
        aO,
        '$ZodSymbol',
        0,
        iB,
        '$ZodTemplateLiteral',
        0,
        aZ,
        '$ZodTransform',
        0,
        ah,
        '$ZodTuple',
        0,
        aa,
        '$ZodType',
        0,
        nq,
        '$ZodULID',
        0,
        is,
        '$ZodURL',
        0,
        it,
        '$ZodUUID',
        0,
        n1,
        '$ZodUndefined',
        0,
        iJ,
        '$ZodUnion',
        0,
        i3,
        '$ZodUnknown',
        0,
        iW,
        '$ZodVoid',
        0,
        iq,
        '$ZodXID',
        0,
        iu,
        '$ZodXor',
        0,
        i5,
        '$brand',
        0,
        tJ,
        '$constructor',
        0,
        tB,
        '$input',
        0,
        oo,
        '$output',
        0,
        oa,
        'Doc',
        0,
        nW,
        'INVALID',
        0,
        od,
        'JSONSchema',
        0,
        lZ,
        'JSONSchemaGenerator',
        0,
        class {
          get metadataRegistry() {
            return this.ctx.metadataRegistry;
          }
          get target() {
            return this.ctx.target;
          }
          get unrepresentable() {
            return this.ctx.unrepresentable;
          }
          get override() {
            return this.ctx.override;
          }
          get io() {
            return this.ctx.io;
          }
          get counter() {
            return this.ctx.counter;
          }
          set counter(t) {
            this.ctx.counter = t;
          }
          get seen() {
            return this.ctx.seen;
          }
          constructor(t) {
            let r = t?.target ?? 'draft-2020-12';
            ('draft-4' === r && (r = 'draft-04'),
              'draft-7' === r && (r = 'draft-07'),
              (this.ctx = uA({
                processors: lR,
                target: r,
                ...(t?.metadata && { metadata: t.metadata }),
                ...(t?.unrepresentable && { unrepresentable: t.unrepresentable }),
                ...(t?.override && { override: t.override }),
                ...(t?.io && { io: t.io }),
              })));
          }
          process(t, r = { path: [], schemaPath: [] }) {
            return uz(t, this.ctx, r);
          }
          emit(t, r) {
            (r &&
              (r.cycles && (this.ctx.cycles = r.cycles),
              r.reused && (this.ctx.reused = r.reused),
              r.external && (this.ctx.external = r.external)),
              (this.ctx.sharedDefsExtractedFor = void 0),
              (this.ctx.sharedEmitDoneFor = void 0),
              uT(this.ctx, t));
            let { '~standard': n, ...i } = uL(this.ctx, t);
            return i;
          }
        },
        'NEVER',
        0,
        tL,
        'TimePrecision',
        0,
        sn,
        'URL_BAD_FORMAT',
        0,
        1,
        'URL_UNPARSEABLE',
        0,
        2,
        'ZodCompileAsyncError',
        0,
        of,
        'ZodCompileUnsupportedError',
        0,
        om,
        '_any',
        0,
        sI,
        '_array',
        0,
        s7,
        '_base64',
        0,
        o7,
        '_base64url',
        0,
        o5,
        '_bigint',
        0,
        sh,
        '_boolean',
        0,
        sv,
        '_catch',
        0,
        ug,
        '_check',
        0,
        uk,
        '_cidrv4',
        0,
        o9,
        '_cidrv6',
        0,
        o3,
        '_coercedBigint',
        0,
        s$,
        '_coercedBoolean',
        0,
        sg,
        '_coercedDate',
        0,
        sE,
        '_coercedNumber',
        0,
        sl,
        '_coercedString',
        0,
        oM,
        '_creditCard',
        0,
        se,
        '_cuid',
        0,
        oX,
        '_cuid2',
        0,
        oY,
        '_custom',
        0,
        ux,
        '_date',
        0,
        sN,
        '_decode',
        0,
        rf,
        '_decodeAsync',
        0,
        rg,
        '_default',
        0,
        um,
        '_discriminatedUnion',
        0,
        ue,
        '_e164',
        0,
        o8,
        '_email',
        0,
        oV,
        '_emoji',
        0,
        oq,
        '_encode',
        0,
        rd,
        '_encodeAsync',
        0,
        rp,
        '_endsWith',
        0,
        sX,
        '_enum',
        0,
        uo,
        '_file',
        0,
        ul,
        '_float32',
        0,
        sc,
        '_float64',
        0,
        sf,
        '_gt',
        0,
        sz,
        '_gte',
        0,
        sU,
        '_guid',
        0,
        oB,
        '_iban',
        0,
        st,
        '_includes',
        0,
        sq,
        '_int',
        0,
        sd,
        '_int32',
        0,
        sm,
        '_int64',
        0,
        sy,
        '_intersection',
        0,
        ut,
        '_ipv4',
        0,
        o1,
        '_ipv6',
        0,
        o6,
        '_isoDate',
        0,
        sa,
        '_isoDateTime',
        0,
        si,
        '_isoDuration',
        0,
        ss,
        '_isoTime',
        0,
        so,
        '_jwt',
        0,
        sr,
        '_ksuid',
        0,
        o4,
        '_lazy',
        0,
        u_,
        '_length',
        0,
        sF,
        '_literal',
        0,
        uu,
        '_lowercase',
        0,
        sW,
        '_lt',
        0,
        sA,
        '_lte',
        0,
        sD,
        '_mac',
        0,
        o2,
        '_map',
        0,
        ui,
        '_max',
        0,
        sD,
        '_maxLength',
        0,
        sB,
        '_maxSize',
        0,
        sL,
        '_mime',
        0,
        s0,
        '_min',
        0,
        sU,
        '_minLength',
        0,
        sJ,
        '_minSize',
        0,
        sM,
        '_multipleOf',
        0,
        sZ,
        '_nan',
        0,
        sP,
        '_nanoid',
        0,
        oH,
        '_nativeEnum',
        0,
        us,
        '_negative',
        0,
        sj,
        '_never',
        0,
        sS,
        '_nonnegative',
        0,
        sC,
        '_nonoptional',
        0,
        up,
        '_nonpositive',
        0,
        sR,
        '_normalize',
        0,
        s1,
        '_null',
        0,
        sw,
        '_nullable',
        0,
        uf,
        '_number',
        0,
        su,
        '_optional',
        0,
        uc,
        '_overwrite',
        0,
        s4,
        '_parse',
        0,
        t7,
        '_parseAsync',
        0,
        t8,
        '_pipe',
        0,
        uh,
        '_positive',
        0,
        sT,
        '_promise',
        0,
        ub,
        '_properties',
        0,
        sQ,
        '_property',
        0,
        sY,
        '_readonly',
        0,
        u$,
        '_record',
        0,
        un,
        '_refine',
        0,
        uw,
        '_regex',
        0,
        sG,
        '_safeDecode',
        0,
        r_,
        '_safeDecodeAsync',
        0,
        rI,
        '_safeEncode',
        0,
        r$,
        '_safeEncodeAsync',
        0,
        rx,
        '_safeParse',
        0,
        rt,
        '_safeParseAsync',
        0,
        ri,
        '_set',
        0,
        ua,
        '_size',
        0,
        sV,
        '_slugify',
        0,
        s3,
        '_startsWith',
        0,
        sH,
        '_string',
        0,
        oL,
        '_stringFormat',
        0,
        uE,
        '_stringbool',
        0,
        uN,
        '_success',
        0,
        uv,
        '_superRefine',
        0,
        uI,
        '_symbol',
        0,
        sb,
        '_templateLiteral',
        0,
        uy,
        '_toLowerCase',
        0,
        s2,
        '_toUpperCase',
        0,
        s9,
        '_transform',
        0,
        ud,
        '_trim',
        0,
        s6,
        '_tuple',
        0,
        ur,
        '_uint32',
        0,
        sp,
        '_uint64',
        0,
        s_,
        '_ulid',
        0,
        oQ,
        '_undefined',
        0,
        sx,
        '_union',
        0,
        s5,
        '_unknown',
        0,
        sk,
        '_uppercase',
        0,
        sK,
        '_url',
        0,
        oK,
        '_uuid',
        0,
        oJ,
        '_uuidv4',
        0,
        oF,
        '_uuidv6',
        0,
        oG,
        '_uuidv7',
        0,
        oW,
        '_void',
        0,
        sO,
        '_xid',
        0,
        o0,
        '_xor',
        0,
        s8,
        'base64Charset',
        0,
        iI,
        'base64urlCharset',
        0,
        iS,
        'canParseURL',
        0,
        n2,
        'clone',
        0,
        e2,
        'compile',
        0,
        op,
        'compileFn',
        0,
        og,
        'config',
        0,
        tK,
        'createStandardJSONSchemaMethod',
        0,
        uV,
        'createToJSONSchemaMethod',
        0,
        uM,
        'decode',
        0,
        rm,
        'decodeAsync',
        0,
        rh,
        'describe',
        0,
        uS,
        'encode',
        0,
        rc,
        'encodeAsync',
        0,
        rv,
        'extractDefs',
        0,
        uT,
        'finalize',
        0,
        uL,
        'flattenError',
        0,
        t4,
        'formatError',
        0,
        t1,
        'getDiscriminatedOption',
        0,
        i8,
        'globalConfig',
        0,
        tW,
        'globalRegistry',
        0,
        ol,
        'handleUnrepresentable',
        0,
        uD,
        'initializeContext',
        0,
        uA,
        'isBackEdge',
        0,
        a1,
        'isRecursiveSchema',
        0,
        aY,
        'isValidBase64',
        0,
        iw,
        'isValidBase64URL',
        0,
        iO,
        'isValidCIDRv6',
        0,
        ib,
        'isValidCreditCard',
        0,
        iA,
        'isValidIBAN',
        0,
        iz,
        'isValidIPv6',
        0,
        ih,
        'isValidJWT',
        0,
        iT,
        'locales',
        0,
        oi,
        'memoizer',
        0,
        a4,
        'mergeValues',
        0,
        an,
        'meta',
        0,
        uO,
        'parse',
        0,
        t5,
        'parseAsync',
        0,
        re,
        'parseURLObject',
        0,
        n3,
        'prettifyError',
        0,
        t9,
        'process',
        0,
        uz,
        'processSchema',
        0,
        uz,
        'regexes',
        0,
        a2,
        'registry',
        0,
        ou,
        'safeDecode',
        0,
        rb,
        'safeDecodeAsync',
        0,
        rk,
        'safeEncode',
        0,
        ry,
        'safeEncodeAsync',
        0,
        rw,
        'safeParse',
        0,
        rr,
        'safeParseAsync',
        0,
        ra,
        'standardProps',
        0,
        nY,
        'stripTabAndNewline',
        0,
        n5,
        'toDotPath',
        0,
        t2,
        'toJSONSchema',
        0,
        lC,
        'toZod',
        0,
        e_,
        'treeifyError',
        0,
        t6,
        'urlHostnameOk',
        0,
        n8,
        'urlProtocolOk',
        0,
        ie,
        'util',
        0,
        a6,
        'validate',
        0,
        ru,
        'validateAsync',
        0,
        rl,
        'validateURL',
        0,
        n9,
        'version',
        0,
        nK,
        'withParser',
        0,
        ov,
      ],
      20929,
    );
    var lL = t.i(20929),
      lM = a2,
      lV = a6;
    let lB = new WeakSet([Object.prototype, Error.prototype]);
    function lJ(t, r, n) {
      Object.defineProperty(t, r, {
        configurable: !0,
        enumerable: !1,
        get() {
          let t = n(this);
          return (Object.defineProperty(this, r, { value: t, configurable: !0, writable: !0 }), t);
        },
        set(t) {
          Object.defineProperty(this, r, { value: t, configurable: !0, writable: !0 });
        },
      });
    }
    let lF = (t, r) => {
        (tQ.init(t, r), (t.name = 'ZodError'));
        let n = Object.getPrototypeOf(t);
        lB.has(n) ||
          (lB.add(n),
          lJ(n, 'format', (t) => (r) => t1(t, r)),
          lJ(n, 'flatten', (t) => (r) => t4(t, r)),
          lJ(n, 'addIssue', (t) => (r) => {
            (t.issues.push(r), (t.message = JSON.stringify(t.issues, eS, 2)));
          }),
          lJ(n, 'addIssues', (t) => (r) => {
            (t.issues.push(...r), (t.message = JSON.stringify(t.issues, eS, 2)));
          }),
          Object.defineProperty(n, 'isEmpty', {
            configurable: !0,
            enumerable: !1,
            get() {
              return 0 === this.issues.length;
            },
          }));
      },
      lG = tB('ZodError', lF),
      lW = tB('ZodError', lF, void 0, { Parent: Error });
    t.s(['ZodError', 0, lG, 'ZodRealError', 0, lW], 61259);
    let lK = t7(lW),
      lq = t8(lW),
      lH = rt(lW),
      lX = ri(lW),
      lY = rd(lW),
      lQ = rf(lW),
      l0 = rp(lW),
      l4 = rg(lW),
      l1 = r$(lW),
      l6 = r_(lW),
      l2 = rx(lW),
      l9 = rI(lW);
    function l3() {
      tW.memoizer || tK({ memoizer: a4() });
    }
    t.s(
      [
        'decode',
        0,
        lQ,
        'decodeAsync',
        0,
        l4,
        'encode',
        0,
        lY,
        'encodeAsync',
        0,
        l0,
        'parse',
        0,
        lK,
        'parseAsync',
        0,
        lq,
        'safeDecode',
        0,
        l6,
        'safeDecodeAsync',
        0,
        l9,
        'safeEncode',
        0,
        l1,
        'safeEncodeAsync',
        0,
        l2,
        'safeParse',
        0,
        lH,
        'safeParseAsync',
        0,
        lX,
      ],
      45447,
    );
    let l7 = tB(
        'ZodType',
        (t, r) => (tW.localeError || tK(a3()), nq.init(t, r), (t.def = r), (t.type = r.type), t),
        {
          check(...t) {
            let r = this.def;
            return this.clone(
              lV.mergeDefs(r, {
                checks: [
                  ...(r.checks ?? []),
                  ...t.map((t) =>
                    'function' == typeof t
                      ? { _zod: { check: t, def: { check: 'custom' }, onattach: [] } }
                      : t,
                  ),
                ],
              }),
              { parent: !0 },
            );
          },
          with(...t) {
            return this.check(...t);
          },
          clone(t, r) {
            return e2(this, t, r);
          },
          brand() {
            return this;
          },
          register(t, r) {
            return (t.add(this, r), this);
          },
          refine(t, r) {
            return this.check(fj(t, r));
          },
          superRefine(t, r) {
            return this.check(fR(t, r));
          },
          overwrite(t) {
            return this.check(s4(t));
          },
          optional() {
            return c8(this);
          },
          exactOptional() {
            return ft(this);
          },
          nullable() {
            return fn(this);
          },
          nullish() {
            return c8(fn(this));
          },
          nonoptional(t) {
            return fd(this, t);
          },
          array() {
            return cE(this);
          },
          or(t) {
            return cj([this, t]);
          },
          and(t) {
            return cV(this, t);
          },
          transform(t) {
            return f$(this, c7(t));
          },
          default(t) {
            return fo(this, t);
          },
          prefault(t) {
            return fu(this, t);
          },
          catch(t) {
            return fp(this, t);
          },
          pipe(t) {
            return f$(this, t);
          },
          readonly() {
            return fI(this);
          },
          describe(t) {
            let r = this.clone();
            return (ol.add(r, { description: t }), r);
          },
          meta(...t) {
            if (0 === t.length) return ol.get(this);
            let r = this.clone();
            return (ol.add(r, t[0]), r);
          },
          isOptional() {
            return this.safeParse(void 0).success;
          },
          isNullable() {
            return this.safeParse(null).success;
          },
          apply(t, ...r) {
            return 0 === r.length ? t(this) : t(this, ...r);
          },
          get '~standard'() {
            return lV.hide(this, '~standard', {
              ...nY(this),
              jsonSchema: { input: uV(this, 'input'), output: uV(this, 'output') },
            });
          },
          set '~standard'(value) {
            lV.own(this, '~standard', value);
          },
          parse: function t(r, n) {
            return lK(this, r, n, { callee: t });
          },
          parseAsync: async function t(r, n) {
            return await lq(this, r, n, { callee: t });
          },
          safeParse(t, r) {
            return lH(this, t, r);
          },
          async safeParseAsync(t, r) {
            return lX(this, t, r);
          },
          get spa() {
            return this?.safeParseAsync;
          },
          set spa(value) {
            lV.own(this, 'spa', value);
          },
          validate(t, r) {
            return ru(this, t, r);
          },
          validateAsync(t, r) {
            return rl(this, t, r);
          },
          encode: function t(r, n) {
            return lY(this, r, n, { callee: t });
          },
          decode: function t(r, n) {
            return lQ(this, r, n, { callee: t });
          },
          encodeAsync: async function t(r, n) {
            return await l0(this, r, n, { callee: t });
          },
          decodeAsync: async function t(r, n) {
            return await l4(this, r, n, { callee: t });
          },
          safeEncode(t, r) {
            return l1(this, t, r);
          },
          safeDecode(t, r) {
            return l6(this, t, r);
          },
          async safeEncodeAsync(t, r) {
            return l2(this, t, r);
          },
          async safeDecodeAsync(t, r) {
            return l9(this, t, r);
          },
          toJSONSchema(t) {
            return uM(this, {})(t);
          },
          get description() {
            return ol.get(this)?.description;
          },
          get _def() {
            return this._zod.def;
          },
        },
      ),
      l5 = tB(
        '_ZodString',
        (t, r) => {
          (nQ.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => u2(t, r, n, i)));
        },
        lV.derived(
          {
            format: (t) => u0(t).format ?? null,
            minLength: (t) => u0(t).minimum ?? null,
            maxLength: (t) => u0(t).maximum ?? null,
          },
          {
            regex(...t) {
              return this.check(sG(...t));
            },
            includes(...t) {
              return this.check(sq(...t));
            },
            startsWith(...t) {
              return this.check(sH(...t));
            },
            endsWith(...t) {
              return this.check(sX(...t));
            },
            min(...t) {
              return this.check(sJ(...t));
            },
            max(...t) {
              return this.check(sB(...t));
            },
            length(...t) {
              return this.check(sF(...t));
            },
            nonempty(...t) {
              return this.check(sJ(1, ...t));
            },
            lowercase(t) {
              return this.check(sW(t));
            },
            uppercase(t) {
              return this.check(sK(t));
            },
            trim() {
              return this.check(s6());
            },
            normalize(...t) {
              return this.check(s1(...t));
            },
            toLowerCase() {
              return this.check(s2());
            },
            toUpperCase() {
              return this.check(s9());
            },
            slugify() {
              return this.check(s3());
            },
          },
        ),
      ),
      l8 = tB(
        'ZodString',
        (t, r) => {
          (nQ.init(t, r), l5.init(t, r));
        },
        {
          email(t) {
            return this.check(oV(ds, t));
          },
          url(t) {
            return this.check(oK(dg, t));
          },
          jwt(t) {
            return this.check(sr(dQ, t));
          },
          emoji(t) {
            return this.check(oq(dy, t));
          },
          guid(t) {
            return this.check(oB(dl, t));
          },
          uuid(t) {
            return this.check(oJ(dc, t));
          },
          uuidv4(t) {
            return this.check(oF(dc, t));
          },
          uuidv6(t) {
            return this.check(oG(dc, t));
          },
          uuidv7(t) {
            return this.check(oW(dc, t));
          },
          nanoid(t) {
            return this.check(oH(db, t));
          },
          cuid(t) {
            return this.check(oX(dw, t));
          },
          cuid2(t) {
            return this.check(oY(dk, t));
          },
          ulid(t) {
            return this.check(oQ(dO, t));
          },
          base64(t) {
            return this.check(o7(dB, t));
          },
          base64url(t) {
            return this.check(o5(dF, t));
          },
          xid(t) {
            return this.check(o0(dE, t));
          },
          ksuid(t) {
            return this.check(o4(dA, t));
          },
          ipv4(t) {
            return this.check(o1(dz, t));
          },
          ipv6(t) {
            return this.check(o6(dR, t));
          },
          cidrv4(t) {
            return this.check(o9(dZ, t));
          },
          cidrv6(t) {
            return this.check(o3(dM, t));
          },
          e164(t) {
            return this.check(o8(dW, t));
          },
          datetime(t) {
            return this.check(si(dr, t));
          },
          date(t) {
            return this.check(sa(dn, t));
          },
          time(t) {
            return this.check(so(di, t));
          },
          duration(t) {
            return this.check(ss(da, t));
          },
        },
      );
    function de(t) {
      return oL(l8, t);
    }
    let dt = tB('ZodStringFormat', (t, r) => {
        (n0.init(t, r), l5.init(t, r));
      }),
      dr = tB('ZodISODateTime', (t, r) => {
        (id.init(t, r), dt.init(t, r));
      }),
      dn = tB('ZodISODate', (t, r) => {
        (ic.init(t, r), dt.init(t, r));
      }),
      di = tB('ZodISOTime', (t, r) => {
        (im.init(t, r), dt.init(t, r));
      }),
      da = tB('ZodISODuration', (t, r) => {
        (ip.init(t, r), dt.init(t, r));
      }),
      ds = tB('ZodEmail', (t, r) => {
        (n6.init(t, r), dt.init(t, r));
      });
    function du(t) {
      return oV(ds, t);
    }
    let dl = tB('ZodGUID', (t, r) => {
      (n4.init(t, r), dt.init(t, r));
    });
    function dd(t) {
      return oB(dl, t);
    }
    let dc = tB('ZodUUID', (t, r) => {
      (n1.init(t, r), dt.init(t, r));
    });
    function df(t) {
      return oJ(dc, t);
    }
    function dm(t) {
      return oF(dc, t);
    }
    function dp(t) {
      return oG(dc, t);
    }
    function dv(t) {
      return oW(dc, t);
    }
    let dg = tB('ZodURL', (t, r) => {
      (it.init(t, r), dt.init(t, r));
    });
    function dh(t) {
      return oK(dg, t);
    }
    function d$(t) {
      return oK(dg, { protocol: rX, hostname: rH, ...lV.normalizeParams(t) });
    }
    let dy = tB('ZodEmoji', (t, r) => {
      (ir.init(t, r), dt.init(t, r));
    });
    function d_(t) {
      return oq(dy, t);
    }
    let db = tB('ZodNanoID', (t, r) => {
      (ii.init(t, r), dt.init(t, r));
    });
    function dx(t) {
      return oH(db, t);
    }
    let dw = tB('ZodCUID', (t, r) => {
      (ia.init(t, r), dt.init(t, r));
    });
    function dI(t) {
      return oX(dw, t);
    }
    let dk = tB('ZodCUID2', (t, r) => {
      (io.init(t, r), dt.init(t, r));
    });
    function dS(t) {
      return oY(dk, t);
    }
    let dO = tB('ZodULID', (t, r) => {
      (is.init(t, r), dt.init(t, r));
    });
    function dN(t) {
      return oQ(dO, t);
    }
    let dE = tB('ZodXID', (t, r) => {
      (iu.init(t, r), dt.init(t, r));
    });
    function dP(t) {
      return o0(dE, t);
    }
    let dA = tB('ZodKSUID', (t, r) => {
      (il.init(t, r), dt.init(t, r));
    });
    function dD(t) {
      return o4(dA, t);
    }
    let dz = tB('ZodIPv4', (t, r) => {
      (iv.init(t, r), dt.init(t, r));
    });
    function dU(t) {
      return o1(dz, t);
    }
    let dT = tB('ZodMAC', (t, r) => {
      (iy.init(t, r), dt.init(t, r));
    });
    function dj(t) {
      return o2(dT, t);
    }
    let dR = tB('ZodIPv6', (t, r) => {
      (i$.init(t, r), dt.init(t, r));
    });
    function dC(t) {
      return o6(dR, t);
    }
    let dZ = tB('ZodCIDRv4', (t, r) => {
      (i_.init(t, r), dt.init(t, r));
    });
    function dL(t) {
      return o9(dZ, t);
    }
    let dM = tB('ZodCIDRv6', (t, r) => {
      (ix.init(t, r), dt.init(t, r));
    });
    function dV(t) {
      return o3(dM, t);
    }
    let dB = tB('ZodBase64', (t, r) => {
      (ik.init(t, r), dt.init(t, r));
    });
    function dJ(t) {
      return o7(dB, t);
    }
    let dF = tB('ZodBase64URL', (t, r) => {
      (iN.init(t, r), dt.init(t, r));
    });
    function dG(t) {
      return o5(dF, t);
    }
    let dW = tB('ZodE164', (t, r) => {
      (iE.init(t, r), dt.init(t, r));
    });
    function dK(t) {
      return o8(dW, t);
    }
    let dq = tB('ZodCreditCard', (t, r) => {
      (iD.init(t, r), dt.init(t, r));
    });
    function dH(t) {
      return se(dq, t);
    }
    let dX = tB('ZodIBAN', (t, r) => {
      (iU.init(t, r), dt.init(t, r));
    });
    function dY(t) {
      return st(dX, t);
    }
    let dQ = tB('ZodJWT', (t, r) => {
      (ij.init(t, r), dt.init(t, r));
    });
    function d0(t) {
      return sr(dQ, t);
    }
    let d4 = tB('ZodCustomStringFormat', (t, r) => {
      (iR.init(t, r), dt.init(t, r));
    });
    function d1(t, r, n = {}) {
      return uE(d4, t, r, n);
    }
    function d6(t) {
      return uE(d4, 'hostname', rq, t);
    }
    function d2(t) {
      return uE(d4, 'hex', ns, t);
    }
    function d9(t) {
      return uE(d4, 'currency_code', r0, t);
    }
    function d3(t, r) {
      let n = r?.enc ?? 'hex',
        i = `${t}_${n}`,
        a = lM[i];
      if (!a) throw Error(`Unrecognized hash format: ${i}`);
      return uE(d4, i, a, r);
    }
    let d7 = tB(
      'ZodNumber',
      (t, r) => {
        (iC.init(t, r),
          l7.init(t, r),
          (t._zod.processJSONSchema = (r, n, i) => u9(t, r, n, i)),
          (t.isFinite = !0));
      },
      lV.derived(
        {
          minValue: (t) => {
            let { minimum: r, exclusiveMinimum: n } = u0(t);
            return Math.max(r ?? -1 / 0, n ?? -1 / 0);
          },
          maxValue: (t) => {
            let { maximum: r, exclusiveMaximum: n } = u0(t);
            return Math.min(r ?? 1 / 0, n ?? 1 / 0);
          },
          isInt: (t) => {
            let { isInt: r, multipleOf: n } = u0(t);
            return !!r || !!n?.some(Number.isSafeInteger);
          },
          format: (t) => u0(t).format ?? null,
        },
        {
          gt(t, r) {
            return this.check(sz(t, r));
          },
          gte(t, r) {
            return this.check(sU(t, r));
          },
          min(t, r) {
            return this.check(sU(t, r));
          },
          lt(t, r) {
            return this.check(sA(t, r));
          },
          lte(t, r) {
            return this.check(sD(t, r));
          },
          max(t, r) {
            return this.check(sD(t, r));
          },
          int(t) {
            return this.check(ce(t));
          },
          safe(t) {
            return this.check(ce(t));
          },
          positive(t) {
            return this.check(sz(0, t));
          },
          nonnegative(t) {
            return this.check(sU(0, t));
          },
          negative(t) {
            return this.check(sA(0, t));
          },
          nonpositive(t) {
            return this.check(sD(0, t));
          },
          multipleOf(t, r) {
            return this.check(sZ(t, r));
          },
          step(t, r) {
            return this.check(sZ(t, r));
          },
          finite() {
            return this;
          },
        },
      ),
    );
    function d5(t) {
      return su(d7, t);
    }
    let d8 = tB('ZodNumberFormat', (t, r) => {
      (iZ.init(t, r), d7.init(t, r));
    });
    function ce(t) {
      return sd(d8, t);
    }
    function ct(t) {
      return sc(d8, t);
    }
    function cr(t) {
      return sf(d8, t);
    }
    function cn(t) {
      return sm(d8, t);
    }
    function ci(t) {
      return sp(d8, t);
    }
    let ca = tB('ZodBoolean', (t, r) => {
      (iL.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => u3(t, r, n, i)));
    });
    function co(t) {
      return sv(ca, t);
    }
    let cs = tB(
      'ZodBigInt',
      (t, r) => {
        (iM.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => u7(t, r, n, i)));
      },
      lV.derived(
        {
          minValue: (t) => u0(t).minimum ?? null,
          maxValue: (t) => u0(t).maximum ?? null,
          format: (t) => u0(t).format ?? null,
        },
        {
          gte(t, r) {
            return this.check(sU(t, r));
          },
          min(t, r) {
            return this.check(sU(t, r));
          },
          gt(t, r) {
            return this.check(sz(t, r));
          },
          lt(t, r) {
            return this.check(sA(t, r));
          },
          lte(t, r) {
            return this.check(sD(t, r));
          },
          max(t, r) {
            return this.check(sD(t, r));
          },
          positive(t) {
            return this.check(sz(BigInt(0), t));
          },
          negative(t) {
            return this.check(sA(BigInt(0), t));
          },
          nonpositive(t) {
            return this.check(sD(BigInt(0), t));
          },
          nonnegative(t) {
            return this.check(sU(BigInt(0), t));
          },
          multipleOf(t, r) {
            return this.check(sZ(t, r));
          },
        },
      ),
    );
    function cu(t) {
      return sh(cs, t);
    }
    let cl = tB('ZodBigIntFormat', (t, r) => {
      (iV.init(t, r), cs.init(t, r));
    });
    function cd(t) {
      return sy(cl, t);
    }
    function cc(t) {
      return s_(cl, t);
    }
    let cf = tB('ZodSymbol', (t, r) => {
      (iB.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => u5(t, r, n, i)));
    });
    function cm(t) {
      return sb(cf, t);
    }
    let cp = tB('ZodUndefined', (t, r) => {
      (iJ.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => le(t, r, n, i)));
    });
    function cv(t) {
      return sx(cp, t);
    }
    let cg = tB('ZodNull', (t, r) => {
      (iF.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => u8(t, r, n, i)));
    });
    function ch(t) {
      return sw(cg, t);
    }
    let c$ = tB('ZodAny', (t, r) => {
      (iG.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => ln(t, r, n, i)));
    });
    function cy() {
      return sI(c$);
    }
    let c_ = tB('ZodUnknown', (t, r) => {
      (iW.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => li(t, r, n, i)));
    });
    function cb() {
      return sk(c_);
    }
    let cx = tB('ZodNever', (t, r) => {
      (iK.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lr(t, r, n, i)));
    });
    function cw(t) {
      return sS(cx, t);
    }
    let cI = tB('ZodVoid', (t, r) => {
      (iq.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lt(t, r, n, i)));
    });
    function ck(t) {
      return sO(cI, t);
    }
    let cS = tB(
      'ZodDate',
      (t, r) => {
        (iH.init(t, r),
          l7.init(t, r),
          (t._zod.processJSONSchema = (r, n, i) => la(t, r, n, i)),
          (t.min = (r, n) => t.check(sU(r, n))),
          (t.max = (r, n) => t.check(sD(r, n))));
      },
      lV.derived(
        {
          minDate: (t) => {
            let { minimum: r } = u0(t);
            return r ? new Date(r) : null;
          },
          maxDate: (t) => {
            let { maximum: r } = u0(t);
            return r ? new Date(r) : null;
          },
        },
        {},
      ),
    );
    function cO(t) {
      return sN(cS, t);
    }
    let cN = tB(
      'ZodArray',
      (t, r) => {
        (l3(),
          iY.init(t, r),
          l7.init(t, r),
          (t._zod.processJSONSchema = (r, n, i) => lh(t, r, n, i)),
          (t.element = r.element));
      },
      {
        min(t, r) {
          return this.check(sJ(t, r));
        },
        nonempty(t) {
          return this.check(sJ(1, t));
        },
        max(t, r) {
          return this.check(sB(t, r));
        },
        length(t, r) {
          return this.check(sF(t, r));
        },
        unwrap() {
          return this.element;
        },
      },
    );
    function cE(t, r) {
      return s7(cN, t, r);
    }
    function cP(t) {
      return c0(Object.keys(t._zod.def.shape));
    }
    let cA = tB(
      'ZodObject',
      (t, r) => {
        (l3(),
          i2.init(t, r),
          l7.init(t, r),
          (t._zod.processJSONSchema = (r, n, i) => ly(t, r, n, i)),
          lV.installLazyProp(t, 'shape', (t) => t._zod.def.shape, !1));
      },
      {
        keyof() {
          return c0(Object.keys(this._zod.def.shape));
        },
        catchall(t) {
          return this.clone(lV.mergeDefs(this._zod.def, { catchall: t }));
        },
        passthrough() {
          return this.clone(lV.mergeDefs(this._zod.def, { catchall: cb() }));
        },
        loose() {
          return this.clone(lV.mergeDefs(this._zod.def, { catchall: cb() }));
        },
        strict() {
          return this.clone(lV.mergeDefs(this._zod.def, { catchall: cw() }));
        },
        strip() {
          return this.clone(lV.mergeDefs(this._zod.def, { catchall: void 0 }));
        },
        extend(t) {
          return lV.extend(this, t);
        },
        safeExtend(t) {
          return lV.safeExtend(this, t);
        },
        merge(t) {
          return lV.merge(this, t);
        },
        pick(t) {
          return lV.pick(this, t);
        },
        omit(t) {
          return lV.omit(this, t);
        },
        partial(...t) {
          return lV.partial(c5, this, t[0]);
        },
        exactPartial(...t) {
          return lV.partial(fe, this, t[0], 'exactPartial');
        },
        required(...t) {
          return lV.required(fl, this, t[0]);
        },
      },
    );
    function cD(t, r) {
      return new cA({ type: 'object', shape: t ?? {}, ...lV.normalizeParams(r) });
    }
    function cz(t, r) {
      return new cA({ type: 'object', shape: t, catchall: cw(), ...lV.normalizeParams(r) });
    }
    function cU(t, r) {
      return new cA({ type: 'object', shape: t, catchall: cb(), ...lV.normalizeParams(r) });
    }
    let cT = tB('ZodUnion', (t, r) => {
      (i3.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => l_(t, r, n, i)),
        (t.options = r.options));
    });
    function cj(t, r) {
      return new cT({ type: 'union', options: t, ...lV.normalizeParams(r) });
    }
    let cR = tB('ZodXor', (t, r) => {
      (cT.init(t, r),
        i5.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => l_(t, r, n, i)),
        (t.options = r.options));
    });
    function cC(t, r) {
      return new cR({ type: 'union', options: t, inclusive: !1, ...lV.normalizeParams(r) });
    }
    let cZ = tB('ZodDiscriminatedUnion', (t, r) => {
      (cT.init(t, r), at.init(t, r));
    });
    function cL(t, r, n) {
      return new cZ({ type: 'union', options: r, discriminator: t, ...lV.normalizeParams(n) });
    }
    let cM = tB('ZodIntersection', (t, r) => {
      (ar.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lb(t, r, n, i)));
    });
    function cV(t, r) {
      return new cM({ type: 'intersection', left: t, right: r });
    }
    let cB = tB(
      'ZodTuple',
      (t, r) => {
        (l3(), aa.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lx(t, r, n, i)));
      },
      {
        rest(t) {
          return this.clone({ ...this._zod.def, rest: t });
        },
        partial() {
          let t = this._zod.def;
          if (t.checks?.length)
            throw Error('.partial() cannot be used on tuple schemas containing refinements');
          return this.clone({ ...t, items: t.items.map((t) => new c5({ type: 'optional', innerType: t })) });
        },
      },
    );
    function cJ(t, r, n) {
      let i = r instanceof nq,
        a = i ? n : r;
      return new cB({ type: 'tuple', items: t, rest: i ? r : null, ...lV.normalizeParams(a) });
    }
    let cF = tB('ZodRecord', (t, r) => {
      (l3(),
        al.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lI(t, r, n, i)),
        (t.keyType = r.keyType),
        (t.valueType = r.valueType));
    });
    function cG(t, r, n) {
      return new cF(
        r && r._zod
          ? { type: 'record', keyType: t, valueType: r, ...lV.normalizeParams(n) }
          : { type: 'record', keyType: de(), valueType: t, ...lV.normalizeParams(r) },
      );
    }
    function cW(t, r, n) {
      return new cF({ type: 'record', keyType: t, valueType: r, ...lV.normalizeParams(n), partial: !0 });
    }
    function cK(t, r, n) {
      return new cF({ type: 'record', keyType: t, valueType: r, mode: 'loose', ...lV.normalizeParams(n) });
    }
    let cq = tB('ZodMap', (t, r) => {
      (l3(),
        ad.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lv(t, r, n, i)),
        (t.keyType = r.keyType),
        (t.valueType = r.valueType),
        (t.min = (...r) => t.check(sM(...r))),
        (t.nonempty = (r) => t.check(sM(1, r))),
        (t.max = (...r) => t.check(sL(...r))),
        (t.size = (...r) => t.check(sV(...r))));
    });
    function cH(t, r, n) {
      return new cq({ type: 'map', keyType: t, valueType: r, ...lV.normalizeParams(n) });
    }
    let cX = tB('ZodSet', (t, r) => {
      (l3(),
        af.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lg(t, r, n, i)),
        (t.min = (...r) => t.check(sM(...r))),
        (t.nonempty = (r) => t.check(sM(1, r))),
        (t.max = (...r) => t.check(sL(...r))),
        (t.size = (...r) => t.check(sV(...r))));
    });
    function cY(t, r) {
      return new cX({ type: 'set', valueType: t, ...lV.normalizeParams(r) });
    }
    let cQ = tB('ZodEnum', (t, r) => {
      (ap.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lo(t, r, n, i)),
        (t.enum = r.entries),
        (t.options = [...t._zod.values]));
      let n = new Set(Object.keys(r.entries));
      ((t.extract = (t, i) => {
        let a = {};
        for (let i of t)
          if (n.has(i)) a[i] = r.entries[i];
          else throw Error(`Key ${i} not found in enum`);
        return new cQ({ ...r, checks: [], ...lV.normalizeParams(i), entries: a });
      }),
        (t.exclude = (t, i) => {
          let a = { ...r.entries };
          for (let r of t)
            if (n.has(r)) delete a[r];
            else throw Error(`Key ${r} not found in enum`);
          return new cQ({ ...r, checks: [], ...lV.normalizeParams(i), entries: a });
        }));
    });
    function c0(t, r) {
      return new cQ({
        type: 'enum',
        entries: Array.isArray(t) ? Object.fromEntries(t.map((t) => [t, t])) : t,
        ...lV.normalizeParams(r),
      });
    }
    function c4(t, r) {
      return new cQ({ type: 'enum', entries: t, ...lV.normalizeParams(r) });
    }
    let c1 = tB('ZodLiteral', (t, r) => {
      (av.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => ls(t, r, n, i)),
        (t.values = new Set(r.values)),
        Object.defineProperty(t, 'value', {
          get() {
            if (r.values.length > 1)
              throw Error('This schema contains multiple valid literal values. Use `.values` instead.');
            return r.values[0];
          },
        }));
    });
    function c6(t, r) {
      return new c1({ type: 'literal', values: Array.isArray(t) ? t : [t], ...lV.normalizeParams(r) });
    }
    let c2 = tB('ZodFile', (t, r) => {
      (ag.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => ld(t, r, n, i)),
        (t.min = (r, n) => t.check(sM(r, n))),
        (t.max = (r, n) => t.check(sL(r, n))),
        (t.mime = (r, n) => t.check(s0(Array.isArray(r) ? r : [r], n))));
    });
    function c9(t) {
      return ul(c2, t);
    }
    let c3 = tB('ZodTransform', (t, r) => {
      (l3(),
        ah.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lp(t, r, n, i)),
        (t._zod.parse = (n, i) => {
          if ('backward' === i.direction) throw new tG(t.constructor.name);
          n.addIssue = (i) => {
            'string' == typeof i
              ? n.issues.push(lV.issue(i, n.value, r))
              : (i.fatal && (i.continue = !1),
                i.code ?? (i.code = 'custom'),
                'input' in i || (i.input = n.value),
                i.inst ?? (i.inst = t),
                n.issues.push(lV.issue(i)));
          };
          let a = r.transform(n.value, n);
          return a instanceof Promise ? a.then((t) => ((n.value = t), n)) : ((n.value = a), n);
        }));
    });
    function c7(t) {
      return new c3({ type: 'transform', transform: t });
    }
    let c5 = tB('ZodOptional', (t, r) => {
      (ay.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lT(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function c8(t) {
      return new c5({ type: 'optional', innerType: t });
    }
    let fe = tB('ZodExactOptional', (t, r) => {
      (a_.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lT(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function ft(t) {
      return new fe({ type: 'optional', innerType: t });
    }
    let fr = tB('ZodNullable', (t, r) => {
      (ab.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lk(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function fn(t) {
      return new fr({ type: 'nullable', innerType: t });
    }
    function fi(t) {
      return c8(fn(t));
    }
    let fa = tB('ZodDefault', (t, r) => {
      (ax.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lE(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType),
        (t.removeDefault = t.unwrap));
    });
    function fo(t, r) {
      return new fa({
        type: 'default',
        innerType: t,
        get defaultValue() {
          return 'function' == typeof r ? r() : lV.shallowClone(r);
        },
      });
    }
    let fs = tB('ZodPrefault', (t, r) => {
      (aI.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lP(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function fu(t, r) {
      return new fs({
        type: 'prefault',
        innerType: t,
        get defaultValue() {
          return 'function' == typeof r ? r() : lV.shallowClone(r);
        },
      });
    }
    let fl = tB('ZodNonOptional', (t, r) => {
      (ak.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lS(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function fd(t, r) {
      return new fl({ type: 'nonoptional', innerType: t, ...lV.normalizeParams(r) });
    }
    let fc = tB('ZodSuccess', (t, r) => {
      (aO.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lc(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function ff(t) {
      return new fc({ type: 'success', innerType: t });
    }
    let fm = tB('ZodCatch', (t, r) => {
      (aE.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lA(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType),
        (t.removeCatch = t.unwrap));
    });
    function fp(t, r) {
      return new fm({
        type: 'catch',
        innerType: t,
        catchValue: 'function' == typeof r ? r : lV.constantCatch(r),
      });
    }
    let fv = tB('ZodNaN', (t, r) => {
      (aP.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lu(t, r, n, i)));
    });
    function fg(t) {
      return sP(fv, t);
    }
    let fh = tB('ZodPipe', (t, r) => {
      (aA.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lD(t, r, n, i)),
        (t.in = r.in),
        (t.out = r.out));
    });
    function f$(t, r) {
      return new fh({ type: 'pipe', in: t, out: r });
    }
    let fy = tB('ZodCodec', (t, r) => {
      (fh.init(t, r), az.init(t, r));
    });
    function f_(t, r, n) {
      return new fy({ type: 'pipe', in: t, out: r, transform: n.decode, reverseTransform: n.encode });
    }
    function fb(t) {
      let r = t._zod.def;
      return new fy({
        type: 'pipe',
        in: r.out,
        out: r.in,
        transform: r.reverseTransform,
        reverseTransform: r.transform,
      });
    }
    let fx = tB('ZodPreprocess', (t, r) => {
        (fh.init(t, r), aj.init(t, r));
      }),
      fw = tB('ZodReadonly', (t, r) => {
        (aR.init(t, r),
          l7.init(t, r),
          (t._zod.processJSONSchema = (r, n, i) => lz(t, r, n, i)),
          (t.unwrap = () => t._zod.def.innerType));
      });
    function fI(t) {
      return new fw({ type: 'readonly', innerType: t });
    }
    let fk = tB('ZodTemplateLiteral', (t, r) => {
      (aZ.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => ll(t, r, n, i)));
    });
    function fS(t, r) {
      return new fk({ type: 'template_literal', parts: t, ...lV.normalizeParams(r) });
    }
    let fO = tB('ZodLazy', (t, r) => {
      (aV.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lj(t, r, n, i)),
        (t.unwrap = () => t._zod.def.getter()));
    });
    function fN(t) {
      return new fO({ type: 'lazy', getter: t });
    }
    let fE = tB('ZodPromise', (t, r) => {
      (aM.init(t, r),
        l7.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lU(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function fP(t) {
      return new fE({ type: 'promise', innerType: t });
    }
    let fA = tB('ZodFunction', (t, r) => {
      (aL.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lm(t, r, n, i)));
    });
    function fD(t) {
      return new fA({
        type: 'function',
        input: Array.isArray(t?.input) ? cJ(t?.input) : (t?.input ?? cE(cb())),
        output: t?.output ?? cb(),
      });
    }
    let fz = tB('ZodCustom', (t, r) => {
      (aB.init(t, r), l7.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lf(t, r, n, i)));
    });
    function fU(t) {
      let r = new n_({ check: 'custom' });
      return ((r._zod.check = t), r);
    }
    function fT(t, r) {
      return ux(fz, t ?? (() => !0), r);
    }
    function fj(t, r = {}) {
      return uw(fz, t, r);
    }
    function fR(t, r) {
      return uI(t, r);
    }
    let fC = tB(
      'ZodInstanceOf',
      (t, r) => {
        fz.init(t, r);
      },
      {
        properties(t, r) {
          return this.check(sQ(t, r));
        },
      },
    );
    function fZ(t, r = {}) {
      let n = new fC({
        type: 'custom',
        check: 'custom',
        fn: (r) => r instanceof t,
        abort: !0,
        ...lV.normalizeParams(r),
      });
      return (
        (n._zod.bag.Class = t),
        (n._zod.check = (r) => {
          r.value instanceof t ||
            r.issues.push({
              code: 'invalid_type',
              expected: t.name,
              input: r.value,
              inst: n,
              path: [...(n._zod.def.path ?? [])],
            });
        }),
        n
      );
    }
    let fL = (...t) => uN({ Codec: fy, Boolean: ca, String: l8 }, ...t);
    function fM(t) {
      let r = fN(() => cj([de(t), d5(), co(), ch(), cE(r), cG(de(), r)]));
      return r;
    }
    function fV(t, r) {
      return new fx({ type: 'pipe', in: c7(t), out: r });
    }
    t.s(
      [
        'ZodAny',
        0,
        c$,
        'ZodArray',
        0,
        cN,
        'ZodBase64',
        0,
        dB,
        'ZodBase64URL',
        0,
        dF,
        'ZodBigInt',
        0,
        cs,
        'ZodBigIntFormat',
        0,
        cl,
        'ZodBoolean',
        0,
        ca,
        'ZodCIDRv4',
        0,
        dZ,
        'ZodCIDRv6',
        0,
        dM,
        'ZodCUID',
        0,
        dw,
        'ZodCUID2',
        0,
        dk,
        'ZodCatch',
        0,
        fm,
        'ZodCodec',
        0,
        fy,
        'ZodCreditCard',
        0,
        dq,
        'ZodCustom',
        0,
        fz,
        'ZodCustomStringFormat',
        0,
        d4,
        'ZodDate',
        0,
        cS,
        'ZodDefault',
        0,
        fa,
        'ZodDiscriminatedUnion',
        0,
        cZ,
        'ZodE164',
        0,
        dW,
        'ZodEmail',
        0,
        ds,
        'ZodEmoji',
        0,
        dy,
        'ZodEnum',
        0,
        cQ,
        'ZodExactOptional',
        0,
        fe,
        'ZodFile',
        0,
        c2,
        'ZodFunction',
        0,
        fA,
        'ZodGUID',
        0,
        dl,
        'ZodIBAN',
        0,
        dX,
        'ZodIPv4',
        0,
        dz,
        'ZodIPv6',
        0,
        dR,
        'ZodISODate',
        0,
        dn,
        'ZodISODateTime',
        0,
        dr,
        'ZodISODuration',
        0,
        da,
        'ZodISOTime',
        0,
        di,
        'ZodInstanceOf',
        0,
        fC,
        'ZodIntersection',
        0,
        cM,
        'ZodJWT',
        0,
        dQ,
        'ZodKSUID',
        0,
        dA,
        'ZodLazy',
        0,
        fO,
        'ZodLiteral',
        0,
        c1,
        'ZodMAC',
        0,
        dT,
        'ZodMap',
        0,
        cq,
        'ZodNaN',
        0,
        fv,
        'ZodNanoID',
        0,
        db,
        'ZodNever',
        0,
        cx,
        'ZodNonOptional',
        0,
        fl,
        'ZodNull',
        0,
        cg,
        'ZodNullable',
        0,
        fr,
        'ZodNumber',
        0,
        d7,
        'ZodNumberFormat',
        0,
        d8,
        'ZodObject',
        0,
        cA,
        'ZodOptional',
        0,
        c5,
        'ZodPipe',
        0,
        fh,
        'ZodPrefault',
        0,
        fs,
        'ZodPreprocess',
        0,
        fx,
        'ZodPromise',
        0,
        fE,
        'ZodReadonly',
        0,
        fw,
        'ZodRecord',
        0,
        cF,
        'ZodSet',
        0,
        cX,
        'ZodString',
        0,
        l8,
        'ZodStringFormat',
        0,
        dt,
        'ZodSuccess',
        0,
        fc,
        'ZodSymbol',
        0,
        cf,
        'ZodTemplateLiteral',
        0,
        fk,
        'ZodTransform',
        0,
        c3,
        'ZodTuple',
        0,
        cB,
        'ZodType',
        0,
        l7,
        'ZodULID',
        0,
        dO,
        'ZodURL',
        0,
        dg,
        'ZodUUID',
        0,
        dc,
        'ZodUndefined',
        0,
        cp,
        'ZodUnion',
        0,
        cT,
        'ZodUnknown',
        0,
        c_,
        'ZodVoid',
        0,
        cI,
        'ZodXID',
        0,
        dE,
        'ZodXor',
        0,
        cR,
        '_ZodString',
        0,
        l5,
        '_default',
        0,
        fo,
        '_function',
        0,
        fD,
        'any',
        0,
        cy,
        'array',
        0,
        cE,
        'base64',
        0,
        dJ,
        'base64url',
        0,
        dG,
        'bigint',
        0,
        cu,
        'boolean',
        0,
        co,
        'catch',
        0,
        fp,
        'check',
        0,
        fU,
        'cidrv4',
        0,
        dL,
        'cidrv6',
        0,
        dV,
        'codec',
        0,
        f_,
        'creditCard',
        0,
        dH,
        'cuid',
        0,
        dI,
        'cuid2',
        0,
        dS,
        'currencyCode',
        0,
        d9,
        'custom',
        0,
        fT,
        'date',
        0,
        cO,
        'describe',
        0,
        uS,
        'discriminatedUnion',
        0,
        cL,
        'e164',
        0,
        dK,
        'email',
        0,
        du,
        'emoji',
        0,
        d_,
        'enum',
        0,
        c0,
        'exactOptional',
        0,
        ft,
        'file',
        0,
        c9,
        'float32',
        0,
        ct,
        'float64',
        0,
        cr,
        'function',
        0,
        fD,
        'guid',
        0,
        dd,
        'hash',
        0,
        d3,
        'hex',
        0,
        d2,
        'hostname',
        0,
        d6,
        'httpUrl',
        0,
        d$,
        'iban',
        0,
        dY,
        'instanceof',
        0,
        fZ,
        'int',
        0,
        ce,
        'int32',
        0,
        cn,
        'int64',
        0,
        cd,
        'intersection',
        0,
        cV,
        'invertCodec',
        0,
        fb,
        'ipv4',
        0,
        dU,
        'ipv6',
        0,
        dC,
        'json',
        0,
        fM,
        'jwt',
        0,
        d0,
        'keyof',
        0,
        cP,
        'ksuid',
        0,
        dD,
        'lazy',
        0,
        fN,
        'literal',
        0,
        c6,
        'looseObject',
        0,
        cU,
        'looseRecord',
        0,
        cK,
        'mac',
        0,
        dj,
        'map',
        0,
        cH,
        'meta',
        0,
        uO,
        'nan',
        0,
        fg,
        'nanoid',
        0,
        dx,
        'nativeEnum',
        0,
        c4,
        'never',
        0,
        cw,
        'nonoptional',
        0,
        fd,
        'null',
        0,
        ch,
        'nullable',
        0,
        fn,
        'nullish',
        0,
        fi,
        'number',
        0,
        d5,
        'object',
        0,
        cD,
        'optional',
        0,
        c8,
        'partialRecord',
        0,
        cW,
        'pipe',
        0,
        f$,
        'prefault',
        0,
        fu,
        'preprocess',
        0,
        fV,
        'promise',
        0,
        fP,
        'readonly',
        0,
        fI,
        'record',
        0,
        cG,
        'refine',
        0,
        fj,
        'set',
        0,
        cY,
        'strictObject',
        0,
        cz,
        'string',
        0,
        de,
        'stringFormat',
        0,
        d1,
        'stringbool',
        0,
        fL,
        'success',
        0,
        ff,
        'superRefine',
        0,
        fR,
        'symbol',
        0,
        cm,
        'templateLiteral',
        0,
        fS,
        'transform',
        0,
        c7,
        'tuple',
        0,
        cJ,
        'uint32',
        0,
        ci,
        'uint64',
        0,
        cc,
        'ulid',
        0,
        dN,
        'undefined',
        0,
        cv,
        'union',
        0,
        cj,
        'unknown',
        0,
        cb,
        'url',
        0,
        dh,
        'uuid',
        0,
        df,
        'uuidv4',
        0,
        dm,
        'uuidv6',
        0,
        dp,
        'uuidv7',
        0,
        dv,
        'void',
        0,
        ck,
        'xid',
        0,
        dP,
        'xor',
        0,
        cC,
      ],
      58292,
    );
    var fB = t.i(58292);
    (t.s([], 16123),
      t.i(16123),
      t.s(
        [
          'endsWith',
          0,
          sX,
          'gt',
          0,
          sz,
          'gte',
          0,
          sU,
          'includes',
          0,
          sq,
          'length',
          0,
          sF,
          'lowercase',
          0,
          sW,
          'lt',
          0,
          sA,
          'lte',
          0,
          sD,
          'maxLength',
          0,
          sB,
          'maxSize',
          0,
          sL,
          'mime',
          0,
          s0,
          'minLength',
          0,
          sJ,
          'minSize',
          0,
          sM,
          'multipleOf',
          0,
          sZ,
          'negative',
          0,
          sj,
          'nonnegative',
          0,
          sC,
          'nonpositive',
          0,
          sR,
          'normalize',
          0,
          s1,
          'overwrite',
          0,
          s4,
          'positive',
          0,
          sT,
          'properties',
          0,
          sQ,
          'property',
          0,
          sY,
          'regex',
          0,
          sG,
          'size',
          0,
          sV,
          'slugify',
          0,
          s3,
          'startsWith',
          0,
          sH,
          'toLowerCase',
          0,
          s2,
          'toUpperCase',
          0,
          s9,
          'trim',
          0,
          s6,
          'uppercase',
          0,
          sK,
        ],
        15768,
      ));
    var fJ = t.i(15768);
    (t.i(61259),
      t.i(45447),
      t.s(
        [
          'decode',
          0,
          lQ,
          'decodeAsync',
          0,
          l4,
          'encode',
          0,
          lY,
          'encodeAsync',
          0,
          l0,
          'parse',
          0,
          lK,
          'parseAsync',
          0,
          lq,
          'safeDecode',
          0,
          l6,
          'safeDecodeAsync',
          0,
          l9,
          'safeEncode',
          0,
          l1,
          'safeEncodeAsync',
          0,
          l2,
          'safeParse',
          0,
          lH,
          'safeParseAsync',
          0,
          lX,
          'validate',
          0,
          ru,
          'validateAsync',
          0,
          rl,
        ],
        69230,
      ),
      t.i(69230));
    let fF = {
      invalid_type: 'invalid_type',
      too_big: 'too_big',
      too_small: 'too_small',
      invalid_format: 'invalid_format',
      not_multiple_of: 'not_multiple_of',
      unrecognized_keys: 'unrecognized_keys',
      invalid_union: 'invalid_union',
      invalid_key: 'invalid_key',
      invalid_element: 'invalid_element',
      invalid_value: 'invalid_value',
      custom: 'custom',
    };
    function fG(t) {
      tK({ customError: t });
    }
    function fW() {
      return tK().customError;
    }
    (u || (u = {}),
      t.s(
        ['ZodFirstPartyTypeKind', 0, u, 'ZodIssueCode', 0, fF, 'getErrorMap', 0, fW, 'setErrorMap', 0, fG],
        51779,
      ),
      t.i(51779),
      t.s(
        [
          '$brand',
          0,
          tJ,
          'ZodFirstPartyTypeKind',
          0,
          u,
          'ZodIssueCode',
          0,
          fF,
          'config',
          0,
          tK,
          'getErrorMap',
          0,
          fW,
          'setErrorMap',
          0,
          fG,
        ],
        77244,
      ),
      t.i(77244));
    var lM = a2,
      lV = a6;
    function fK(t) {
      return si(dr, t);
    }
    function fq(t) {
      return sa(dn, t);
    }
    function fH(t) {
      return so(di, t);
    }
    function fX(t) {
      return ss(da, t);
    }
    (t.s(['date', 0, fq, 'datetime', 0, fK, 'duration', 0, fX, 'time', 0, fH], 76053),
      t.i(76053),
      t.s(
        [
          'ZodISODate',
          0,
          dn,
          'ZodISODateTime',
          0,
          dr,
          'ZodISODuration',
          0,
          da,
          'ZodISOTime',
          0,
          di,
          'date',
          0,
          fq,
          'datetime',
          0,
          fK,
          'duration',
          0,
          fX,
          'time',
          0,
          fH,
        ],
        37031,
      ));
    var fY = t.i(37031);
    let fQ = { ...fB, ...fJ, iso: fY },
      f0 = new Set([
        '$schema',
        '$ref',
        '$defs',
        'definitions',
        '$id',
        'id',
        '$comment',
        '$anchor',
        '$vocabulary',
        '$dynamicRef',
        '$dynamicAnchor',
        'type',
        'enum',
        'const',
        'anyOf',
        'oneOf',
        'allOf',
        'not',
        'properties',
        'required',
        'additionalProperties',
        'patternProperties',
        'propertyNames',
        'minProperties',
        'maxProperties',
        'items',
        'prefixItems',
        'additionalItems',
        'minItems',
        'maxItems',
        'uniqueItems',
        'contains',
        'minContains',
        'maxContains',
        'minLength',
        'maxLength',
        'pattern',
        'format',
        'minimum',
        'maximum',
        'exclusiveMinimum',
        'exclusiveMaximum',
        'multipleOf',
        'description',
        'default',
        'contentEncoding',
        'contentMediaType',
        'contentSchema',
        'unevaluatedItems',
        'unevaluatedProperties',
        'if',
        'then',
        'else',
        'dependentSchemas',
        'dependentRequired',
        'nullable',
        'readOnly',
      ]);
    function f4(t, r) {
      return t.map((t, n) => (n < r ? t : t.optional()));
    }
    let f1 = new Set([
        'items',
        'prefixItems',
        'additionalItems',
        'additionalProperties',
        'contains',
        'propertyNames',
        'not',
        'if',
        'then',
        'else',
        'allOf',
        'anyOf',
        'oneOf',
        'unevaluatedItems',
        'unevaluatedProperties',
        'contentSchema',
      ]),
      f6 = new Set([
        'properties',
        'patternProperties',
        'dependentSchemas',
        'dependencies',
        '$defs',
        'definitions',
      ]);
    function f2(t) {
      return (
        'object' == typeof t &&
        null !== t &&
        (Array.isArray(t)
          ? t.some(f2)
          : 'string' == typeof t.$ref ||
            Object.entries(t).some(([t, r]) =>
              f1.has(t)
                ? f2(r)
                : !!f6.has(t) && 'object' == typeof r && null !== r && Object.values(r).some(f2),
            ))
      );
    }
    function f9(t) {
      return 1 === t ? 'element' : 'elements';
    }
    function f3(t, r) {
      if (!1 !== t) return void 0 === t || !0 === t ? fQ.any() : f5(t, r);
    }
    let f7 = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
    function f5(t, r) {
      if ('boolean' == typeof t) return t ? fQ.any() : fQ.never();
      let n = (function t(r, n) {
          var i, a, o, s;
          let u;
          if (void 0 !== r.not) {
            if ('object' == typeof r.not && 0 === Object.keys(r.not).length) return fQ.never();
            throw Error('not is not supported in Zod (except { not: {} } for never)');
          }
          if (void 0 !== r.unevaluatedItems) throw Error('unevaluatedItems is not supported');
          if (void 0 !== r.unevaluatedProperties) throw Error('unevaluatedProperties is not supported');
          if (void 0 !== r.if || void 0 !== r.then || void 0 !== r.else)
            throw Error('Conditional schemas (if/then/else) are not supported');
          if (void 0 !== r.dependentSchemas || void 0 !== r.dependentRequired)
            throw Error('dependentSchemas and dependentRequired are not supported');
          if (r.$ref) {
            let t = r.$ref;
            if (n.refs.has(t)) return n.refs.get(t);
            if (n.processing.has(t))
              return fQ.lazy(() => {
                if (!n.refs.has(t)) throw Error(`Circular reference not resolved: ${t}`);
                return n.refs.get(t);
              });
            n.processing.add(t);
            let i = f5(
              (function (t, r) {
                if (!t.startsWith('#'))
                  throw Error('External $ref is not supported, only local refs (#/...) are allowed');
                let n = t.slice(1).split('/').filter(Boolean);
                if (0 === n.length) return r.rootSchema;
                let i = 'draft-2020-12' === r.version ? '$defs' : 'definitions';
                if (n[0] === i) {
                  let i = void 0 === n[1] ? void 0 : n[1].replace(/~1/g, '/').replace(/~0/g, '~');
                  if (!i || !r.defs[i]) throw Error(`Reference not found: ${t}`);
                  return r.defs[i];
                }
                throw Error(`Reference not found: ${t}`);
              })(t, n),
              n,
            );
            return (n.refs.set(t, i), n.processing.delete(t), i);
          }
          if (void 0 !== r.enum) {
            let t = r.enum;
            if ('openapi-3.0' === n.version && !0 === r.nullable && 1 === t.length && null === t[0])
              return fQ.null();
            if (0 === t.length) return fQ.never();
            if (1 === t.length) return fQ.literal(t[0]);
            if (t.every((t) => 'string' == typeof t)) return fQ.enum(t);
            let i = t.map((t) => fQ.literal(t));
            return i.length < 2 ? i[0] : fQ.union([i[0], i[1], ...i.slice(2)]);
          }
          if (void 0 !== r.const) return fQ.literal(r.const);
          let l = r.type;
          if (Array.isArray(l)) {
            let i = l.map((i) => t({ ...r, type: i }, n));
            return 0 === i.length ? fQ.never() : 1 === i.length ? i[0] : fQ.union(i);
          }
          if (!l) return fQ.any();
          switch (l) {
            case 'string': {
              let t = fQ.string();
              if (r.format) {
                let n = r.format;
                'email' === n
                  ? (t = t.check(fQ.email()))
                  : 'uri' === n || 'uri-reference' === n
                    ? (t = t.check(fQ.url()))
                    : 'uuid' === n || 'guid' === n
                      ? (t = t.check(fQ.uuid()))
                      : 'date-time' === n
                        ? (t = t.check(fQ.iso.datetime({ offset: !0 })))
                        : 'date' === n
                          ? (t = t.check(fQ.iso.date()))
                          : 'time' === n
                            ? (t = t.check(fQ.regex(f7)))
                            : 'duration' === n
                              ? (t = t.check(fQ.iso.duration()))
                              : 'hostname' === n
                                ? (t = t.check(fQ.hostname()))
                                : 'ipv4' === n
                                  ? (t = t.check(fQ.ipv4()))
                                  : 'ipv6' === n
                                    ? (t = t.check(fQ.ipv6()))
                                    : 'mac' === n
                                      ? (t = t.check(fQ.mac()))
                                      : 'cidr' === n
                                        ? (t = t.check(fQ.cidrv4()))
                                        : 'cidr-v6' === n
                                          ? (t = t.check(fQ.cidrv6()))
                                          : 'base64' === n
                                            ? (t = t.check(fQ.base64()))
                                            : 'base64url' === n
                                              ? (t = t.check(fQ.base64url()))
                                              : 'e164' === n
                                                ? (t = t.check(fQ.e164()))
                                                : 'credit_card' === n
                                                  ? (t = t.check(fQ.creditCard()))
                                                  : 'iban' === n
                                                    ? (t = t.check(fQ.iban()))
                                                    : 'jwt' === n
                                                      ? (t = t.check(fQ.jwt()))
                                                      : 'emoji' === n
                                                        ? (t = t.check(fQ.emoji()))
                                                        : 'nanoid' === n
                                                          ? (t = t.check(fQ.nanoid()))
                                                          : 'cuid' === n
                                                            ? (t = t.check(fQ.cuid()))
                                                            : 'cuid2' === n
                                                              ? (t = t.check(fQ.cuid2()))
                                                              : 'ulid' === n
                                                                ? (t = t.check(fQ.ulid()))
                                                                : 'xid' === n
                                                                  ? (t = t.check(fQ.xid()))
                                                                  : 'ksuid' === n &&
                                                                    (t = t.check(fQ.ksuid()));
              }
              ('number' == typeof r.minLength && (t = t.min(r.minLength)),
                'number' == typeof r.maxLength && (t = t.max(r.maxLength)),
                r.pattern && (t = t.regex(new RegExp(r.pattern))),
                (u = t));
              break;
            }
            case 'number':
            case 'integer': {
              let t = 'integer' === l ? fQ.number().int() : fQ.number();
              ('number' == typeof r.minimum && !0 !== r.exclusiveMinimum && (t = t.min(r.minimum)),
                'number' == typeof r.maximum && !0 !== r.exclusiveMaximum && (t = t.max(r.maximum)),
                'number' == typeof r.exclusiveMinimum
                  ? (t = t.gt(r.exclusiveMinimum))
                  : !0 === r.exclusiveMinimum && 'number' == typeof r.minimum && (t = t.gt(r.minimum)),
                'number' == typeof r.exclusiveMaximum
                  ? (t = t.lt(r.exclusiveMaximum))
                  : !0 === r.exclusiveMaximum && 'number' == typeof r.maximum && (t = t.lt(r.maximum)),
                'number' == typeof r.multipleOf && (t = t.multipleOf(r.multipleOf)),
                (u = t));
              break;
            }
            case 'boolean':
              u = fQ.boolean();
              break;
            case 'null':
              u = fQ.null();
              break;
            case 'object': {
              let t = {},
                o = r.properties || {},
                s = new Set(r.required || []),
                l = 'object' == typeof r.additionalProperties ? f5(r.additionalProperties, n) : void 0;
              for (let [r, i] of Object.entries(o)) {
                let a = f5(i, n);
                eT(t, r, s.has(r) ? a : a.optional());
              }
              if (r.patternProperties) {
                let i = r.patternProperties,
                  a = Object.keys(i),
                  o = [];
                for (let t of a) {
                  let r = f5(i[t], n),
                    a = fQ.string().regex(new RegExp(t));
                  o.push(fQ.looseRecord(a, r));
                }
                let s = [];
                if (
                  (Object.keys(t).length > 0 && s.push(fQ.object(t).passthrough()),
                  s.push(...o),
                  0 === s.length)
                )
                  u = fQ.object({}).passthrough();
                else if (1 === s.length) u = s[0];
                else {
                  let t = fQ.intersection(s[0], s[1]);
                  for (let r = 2; r < s.length; r++) t = fQ.intersection(t, s[r]);
                  u = t;
                }
                if (!1 === r.additionalProperties) {
                  let r = Object.keys(t),
                    n = a.map((t) => new RegExp(t)),
                    i = u;
                  u = u.check((t) => {
                    if (!eX(t.value)) return;
                    let a = [];
                    for (let i of Object.keys(t.value))
                      !r.includes(i) && (n.some((t) => t.test(i)) || a.push(i));
                    a.length &&
                      t.issues.push({ code: 'unrecognized_keys', keys: a, input: t.value, inst: i });
                  });
                }
              } else {
                let n = fQ.object(t);
                u = !1 === r.additionalProperties ? n.strict() : l ? n.catchall(l) : n.passthrough();
              }
              let d = void 0 !== r.propertyNames && !0 !== r.propertyNames,
                c = 'number' == typeof r.minProperties ? r.minProperties : void 0,
                f = 'number' == typeof r.maxProperties ? r.maxProperties : void 0;
              if (d || void 0 !== c || void 0 !== f) {
                let t;
                (d &&
                  (t = f5(
                    'object' == typeof r.propertyNames && void 0 === r.propertyNames.type
                      ? { type: 'string', ...r.propertyNames }
                      : r.propertyNames,
                    n,
                  )),
                  (i = u),
                  (a = { keySchema: t, minProperties: c, maxProperties: f }),
                  (u = fQ
                    .transform((t) => t)
                    .check((t) => {
                      let r = t.value;
                      if ('object' != typeof r || null === r || Array.isArray(r)) return;
                      let n = Object.getOwnPropertyNames(r);
                      if (
                        (void 0 !== a.minProperties &&
                          n.length < a.minProperties &&
                          t.issues.push({
                            origin: 'object',
                            code: 'too_small',
                            minimum: a.minProperties,
                            inclusive: !0,
                            message: `Too small: expected object to have >=${a.minProperties} properties`,
                            input: r,
                            inst: i,
                            continue: !0,
                          }),
                        void 0 !== a.maxProperties &&
                          n.length > a.maxProperties &&
                          t.issues.push({
                            origin: 'object',
                            code: 'too_big',
                            maximum: a.maxProperties,
                            inclusive: !0,
                            message: `Too big: expected object to have <=${a.maxProperties} properties`,
                            input: r,
                            inst: i,
                            continue: !0,
                          }),
                        a.keySchema)
                      )
                        for (let r of n) {
                          let n = a.keySchema.safeParse(r);
                          n.success ||
                            t.issues.push({
                              code: 'invalid_key',
                              origin: 'record',
                              issues: n.error.issues,
                              input: r,
                              path: [r],
                              continue: !0,
                            });
                        }
                    })
                    .pipe(i)));
              }
              break;
            }
            case 'array': {
              let t = r.prefixItems,
                i = r.items;
              if (t && Array.isArray(t)) {
                let a = 'number' == typeof r.minItems ? r.minItems : 0,
                  o = f4(
                    t.map((t) => f5(t, n)),
                    a,
                  ),
                  s = Array.isArray(i) ? void 0 : f3(i, n),
                  l = fQ.tuple(o);
                ((u = s ? l.rest(s) : l),
                  'number' == typeof r.minItems && (u = u.check(fQ.minLength(r.minItems))),
                  'number' == typeof r.maxItems && (u = u.check(fQ.maxLength(r.maxItems))));
              } else if (Array.isArray(i)) {
                let t = 'number' == typeof r.minItems ? r.minItems : 0,
                  a = f4(
                    i.map((t) => f5(t, n)),
                    t,
                  ),
                  o = f3(r.additionalItems, n),
                  s = fQ.tuple(a);
                ((u = o ? s.rest(o) : s),
                  'number' == typeof r.minItems && (u = u.check(fQ.minLength(r.minItems))),
                  'number' == typeof r.maxItems && (u = u.check(fQ.maxLength(r.maxItems))));
              } else if (void 0 !== i) {
                let t = f5(i, n),
                  a = fQ.array(t);
                ('number' == typeof r.minItems && (a = a.min(r.minItems)),
                  'number' == typeof r.maxItems && (a = a.max(r.maxItems)),
                  (u = a));
              } else u = fQ.array(fQ.any());
              (!0 === r.uniqueItems || void 0 !== r.contains) &&
                ((o = u),
                (s = {
                  uniqueItems: !0 === r.uniqueItems,
                  containsSchema: void 0 !== r.contains ? f5(r.contains, n) : void 0,
                  minContains: 'number' == typeof r.minContains ? r.minContains : void 0,
                  maxContains: 'number' == typeof r.maxContains ? r.maxContains : void 0,
                }),
                (u = fQ
                  .transform((t) => t)
                  .check((t) => {
                    let r = t.value;
                    if (Array.isArray(r)) {
                      if (!0 === s.uniqueItems) {
                        let n = new Map();
                        for (let i = 0; i < r.length; i++) {
                          let a = (function t(r, n) {
                            if (null === r) return 'z';
                            let i = typeof r;
                            if ('object' !== i) {
                              if ('number' === i && Number.isNaN(r)) return null;
                              let t = String(r);
                              return `${i[0]}${t.length}:${t}`;
                            }
                            if (n.has(r)) return null;
                            n.add(r);
                            try {
                              if (Array.isArray(r)) {
                                let i = [];
                                for (let a of r) {
                                  let r = t(a, n);
                                  if (null === r) return null;
                                  i.push(r);
                                }
                                return `a${i.length}:[${i.join(',')}]`;
                              }
                              let i = Object.keys(r).sort(),
                                a = [];
                              for (let o of i) {
                                let i = t(r[o], n);
                                if (null === i) return null;
                                a.push(`${o.length}:${o}=${i}`);
                              }
                              return `o${a.length}:{${a.join(',')}}`;
                            } finally {
                              n.delete(r);
                            }
                          })(r[i], new Set());
                          if (null === a) continue;
                          let o = n.get(a);
                          if (void 0 === o) {
                            n.set(a, i);
                            continue;
                          }
                          t.issues.push({
                            code: 'custom',
                            message: `Array items must be unique: element at index ${i} duplicates the one at index ${o}`,
                            input: r,
                            path: [i],
                            continue: !0,
                          });
                        }
                      }
                      if (s.containsSchema) {
                        let n = s.minContains ?? 1,
                          i = void 0 !== s.maxContains ? s.maxContains + 1 : 1 / 0,
                          a = 0;
                        for (let t of r) if (s.containsSchema.safeParse(t).success && ++a >= i) break;
                        (a < n &&
                          t.issues.push({
                            code: 'custom',
                            message: `Array must contain at least ${n} matching ${f9(n)}; found ${a}`,
                            input: r,
                            continue: !0,
                          }),
                          void 0 !== s.maxContains &&
                            a > s.maxContains &&
                            t.issues.push({
                              code: 'custom',
                              message: `Array must contain at most ${s.maxContains} matching ${f9(s.maxContains)}`,
                              input: r,
                              continue: !0,
                            }));
                      }
                    }
                  })
                  .pipe(o)));
              break;
            }
            default:
              throw Error(`Unsupported type: ${l}`);
          }
          return u;
        })(t, r),
        i = t.type || void 0 !== t.enum || void 0 !== t.const;
      if (t.anyOf && Array.isArray(t.anyOf)) {
        let a = t.anyOf.map((t) => f5(t, r)),
          o = fQ.union(a);
        n = i ? fQ.intersection(n, o) : o;
      }
      if (t.oneOf && Array.isArray(t.oneOf)) {
        let a = t.oneOf.map((t) => f5(t, r)),
          o = fQ.xor(a);
        n = i ? fQ.intersection(n, o) : o;
      }
      if (t.allOf && Array.isArray(t.allOf))
        if (0 === t.allOf.length) n = i ? n : fQ.any();
        else {
          let a = i ? n : f5(t.allOf[0], r),
            o = +!i;
          for (let n = o; n < t.allOf.length; n++) a = fQ.intersection(a, f5(t.allOf[n], r));
          n = a;
        }
      (!0 === t.nullable && 'openapi-3.0' === r.version && (n = fQ.nullable(n)),
        !0 === t.readOnly && (n = fQ.readonly(n)),
        void 0 !== t.default && (n = n.default(t.default)));
      let a = {};
      for (let r of ['$id', 'id', '$comment', '$anchor', '$vocabulary', '$dynamicRef', '$dynamicAnchor'])
        r in t && (a[r] = t[r]);
      for (let r of ['contentEncoding', 'contentMediaType', 'contentSchema']) r in t && (a[r] = t[r]);
      if ('object' === t.type && void 0 === t.$ref)
        for (let r of (void 0 === t.propertyNames ||
          f2(t.propertyNames) ||
          (a.propertyNames = t.propertyNames),
        ['minProperties', 'maxProperties']))
          void 0 !== t[r] && (a[r] = t[r]);
      if ('array' === t.type && void 0 === t.$ref)
        for (let r of (void 0 === t.contains || f2(t.contains) || (a.contains = t.contains),
        ['uniqueItems', 'minContains', 'maxContains']))
          void 0 !== t[r] && (a[r] = t[r]);
      for (let r of Object.keys(t)) f0.has(r) || eT(a, r, t[r]);
      return (
        Object.keys(a).length > 0 && r.registry.add(n, a),
        t.description && (n = n.describe(t.description)),
        n
      );
    }
    let f8 = Symbol('z.visit/resolving');
    function me(t, r) {
      let n =
          'function' == typeof r
            ? r
            : (t, n) => {
                let i = r[t._zod.def.type];
                return i ? i(t, n) : t;
              },
        i = new Map();
      return (function t(r) {
        let a = i.get(r);
        if (a === f8) return new aV({ type: 'lazy', getter: () => i.get(r) });
        if (void 0 !== a) return a;
        i.set(r, f8);
        let o = (function (r) {
            let n = r._zod.def;
            switch (n.type) {
              case 'object': {
                let i = n.shape,
                  a = Object.keys(i),
                  o = !1,
                  s = {};
                for (let r of a) {
                  let n = t(i[r]);
                  (n !== i[r] && (o = !0), (s[r] = n));
                }
                let u = n.catchall;
                return (
                  n.catchall && (u = t(n.catchall)) !== n.catchall && (o = !0),
                  o ? e2(r, { ...n, shape: s, catchall: u }) : r
                );
              }
              case 'array': {
                let i = t(n.element);
                return i === n.element ? r : e2(r, { ...n, element: i });
              }
              case 'tuple': {
                let i = n.items,
                  a = !1,
                  o = [];
                for (let r of i) {
                  let n = t(r);
                  (n !== r && (a = !0), o.push(n));
                }
                let s = n.rest;
                return (
                  n.rest && (s = t(n.rest)) !== n.rest && (a = !0),
                  a ? e2(r, { ...n, items: o, rest: s }) : r
                );
              }
              case 'record':
              case 'map': {
                let i = t(n.keyType),
                  a = t(n.valueType);
                return i === n.keyType && a === n.valueType ? r : e2(r, { ...n, keyType: i, valueType: a });
              }
              case 'set': {
                let i = t(n.valueType);
                return i === n.valueType ? r : e2(r, { ...n, valueType: i });
              }
              case 'union': {
                let i = n.options,
                  a = !1,
                  o = [];
                for (let r of i) {
                  let n = t(r);
                  (n !== r && (a = !0), o.push(n));
                }
                return a ? e2(r, { ...n, options: o }) : r;
              }
              case 'intersection': {
                let i = t(n.left),
                  a = t(n.right);
                return i === n.left && a === n.right ? r : e2(r, { ...n, left: i, right: a });
              }
              case 'optional':
              case 'nullable':
              case 'default':
              case 'prefault':
              case 'catch':
              case 'readonly':
              case 'nonoptional':
              case 'promise':
              case 'success': {
                let i = t(n.innerType);
                return i === n.innerType ? r : e2(r, { ...n, innerType: i });
              }
              case 'pipe': {
                let i = t(n.in),
                  a = t(n.out);
                return i === n.in && a === n.out ? r : e2(r, { ...n, in: i, out: a });
              }
              case 'function': {
                let i = t(n.input),
                  a = t(n.output);
                return i === n.input && a === n.output ? r : e2(r, { ...n, input: i, output: a });
              }
              case 'lazy': {
                let i = n.getter,
                  { _cachedInner: a, ...o } = n;
                return e2(r, { ...o, getter: () => t(i()) });
              }
              default:
                return r;
            }
          })(r),
          s = n(o, o !== r);
        return (i.set(r, s), s);
      })(t);
    }
    function mt(t) {
      return (function (t, r) {
        if (!r?.length) return t;
        let n = t._zod.def;
        return e2(t, eM(n, { checks: [...(n.checks ?? []), ...r] }), { parent: !0 });
      })(t.out, t.checks);
    }
    t.s(
      [
        'bigint',
        0,
        function (t) {
          return s$(cs, t);
        },
        'boolean',
        0,
        function (t) {
          return sg(ca, t);
        },
        'date',
        0,
        function (t) {
          return sE(cS, t);
        },
        'number',
        0,
        function (t) {
          return sl(d7, t);
        },
        'string',
        0,
        function (t) {
          return oM(l8, t);
        },
      ],
      36837,
    );
    var mr = t.i(36837);
    t.s(
      [
        '$brand',
        0,
        tJ,
        '$input',
        0,
        oo,
        '$output',
        0,
        oa,
        'INVALID',
        0,
        od,
        'NEVER',
        0,
        tL,
        'TimePrecision',
        0,
        sn,
        'ZodAny',
        0,
        c$,
        'ZodArray',
        0,
        cN,
        'ZodBase64',
        0,
        dB,
        'ZodBase64URL',
        0,
        dF,
        'ZodBigInt',
        0,
        cs,
        'ZodBigIntFormat',
        0,
        cl,
        'ZodBoolean',
        0,
        ca,
        'ZodCIDRv4',
        0,
        dZ,
        'ZodCIDRv6',
        0,
        dM,
        'ZodCUID',
        0,
        dw,
        'ZodCUID2',
        0,
        dk,
        'ZodCatch',
        0,
        fm,
        'ZodCodec',
        0,
        fy,
        'ZodCompileAsyncError',
        0,
        of,
        'ZodCompileUnsupportedError',
        0,
        om,
        'ZodCreditCard',
        0,
        dq,
        'ZodCustom',
        0,
        fz,
        'ZodCustomStringFormat',
        0,
        d4,
        'ZodDate',
        0,
        cS,
        'ZodDefault',
        0,
        fa,
        'ZodDiscriminatedUnion',
        0,
        cZ,
        'ZodE164',
        0,
        dW,
        'ZodEmail',
        0,
        ds,
        'ZodEmoji',
        0,
        dy,
        'ZodEnum',
        0,
        cQ,
        'ZodError',
        0,
        lG,
        'ZodExactOptional',
        0,
        fe,
        'ZodFile',
        0,
        c2,
        'ZodFirstPartyTypeKind',
        0,
        u,
        'ZodFunction',
        0,
        fA,
        'ZodGUID',
        0,
        dl,
        'ZodIBAN',
        0,
        dX,
        'ZodIPv4',
        0,
        dz,
        'ZodIPv6',
        0,
        dR,
        'ZodISODate',
        0,
        dn,
        'ZodISODateTime',
        0,
        dr,
        'ZodISODuration',
        0,
        da,
        'ZodISOTime',
        0,
        di,
        'ZodInstanceOf',
        0,
        fC,
        'ZodIntersection',
        0,
        cM,
        'ZodIssueCode',
        0,
        fF,
        'ZodJWT',
        0,
        dQ,
        'ZodKSUID',
        0,
        dA,
        'ZodLazy',
        0,
        fO,
        'ZodLiteral',
        0,
        c1,
        'ZodMAC',
        0,
        dT,
        'ZodMap',
        0,
        cq,
        'ZodNaN',
        0,
        fv,
        'ZodNanoID',
        0,
        db,
        'ZodNever',
        0,
        cx,
        'ZodNonOptional',
        0,
        fl,
        'ZodNull',
        0,
        cg,
        'ZodNullable',
        0,
        fr,
        'ZodNumber',
        0,
        d7,
        'ZodNumberFormat',
        0,
        d8,
        'ZodObject',
        0,
        cA,
        'ZodOptional',
        0,
        c5,
        'ZodPipe',
        0,
        fh,
        'ZodPrefault',
        0,
        fs,
        'ZodPreprocess',
        0,
        fx,
        'ZodPromise',
        0,
        fE,
        'ZodReadonly',
        0,
        fw,
        'ZodRealError',
        0,
        lW,
        'ZodRecord',
        0,
        cF,
        'ZodSet',
        0,
        cX,
        'ZodString',
        0,
        l8,
        'ZodStringFormat',
        0,
        dt,
        'ZodSuccess',
        0,
        fc,
        'ZodSymbol',
        0,
        cf,
        'ZodTemplateLiteral',
        0,
        fk,
        'ZodTransform',
        0,
        c3,
        'ZodTuple',
        0,
        cB,
        'ZodType',
        0,
        l7,
        'ZodULID',
        0,
        dO,
        'ZodURL',
        0,
        dg,
        'ZodUUID',
        0,
        dc,
        'ZodUndefined',
        0,
        cp,
        'ZodUnion',
        0,
        cT,
        'ZodUnknown',
        0,
        c_,
        'ZodVoid',
        0,
        cI,
        'ZodXID',
        0,
        dE,
        'ZodXor',
        0,
        cR,
        '_ZodString',
        0,
        l5,
        '_default',
        0,
        fo,
        '_function',
        0,
        fD,
        'any',
        0,
        cy,
        'array',
        0,
        cE,
        'base64',
        0,
        dJ,
        'base64url',
        0,
        dG,
        'bigint',
        0,
        cu,
        'boolean',
        0,
        co,
        'catch',
        0,
        fp,
        'check',
        0,
        fU,
        'cidrv4',
        0,
        dL,
        'cidrv6',
        0,
        dV,
        'clone',
        0,
        e2,
        'codec',
        0,
        f_,
        'coerce',
        0,
        mr,
        'compile',
        0,
        op,
        'config',
        0,
        tK,
        'core',
        0,
        lL,
        'creditCard',
        0,
        dH,
        'cuid',
        0,
        dI,
        'cuid2',
        0,
        dS,
        'currencyCode',
        0,
        d9,
        'custom',
        0,
        fT,
        'date',
        0,
        cO,
        'decode',
        0,
        lQ,
        'decodeAsync',
        0,
        l4,
        'deepPartial',
        0,
        function (t) {
          return me(t, {
            object: (t) => t.partial(),
            union: (t) => {
              let r = t._zod.def;
              return void 0 === r.discriminator ? t : cj(r.options);
            },
          });
        },
        'describe',
        0,
        uS,
        'discriminatedUnion',
        0,
        cL,
        'e164',
        0,
        dK,
        'email',
        0,
        du,
        'emoji',
        0,
        d_,
        'encode',
        0,
        lY,
        'encodeAsync',
        0,
        l0,
        'endsWith',
        0,
        sX,
        'enum',
        0,
        c0,
        'exactOptional',
        0,
        ft,
        'file',
        0,
        c9,
        'flattenError',
        0,
        t4,
        'float32',
        0,
        ct,
        'float64',
        0,
        cr,
        'formatError',
        0,
        t1,
        'fromJSONSchema',
        0,
        function (t, r) {
          var n, i;
          let a, o;
          if ('boolean' == typeof t) return t ? fQ.any() : fQ.never();
          try {
            a = JSON.parse(JSON.stringify(t));
          } catch {
            throw Error(
              'fromJSONSchema input is not valid JSON (possibly cyclic); use $defs/$ref for recursive schemas',
            );
          }
          let s = {
            version:
              ((n = a),
              (i = r?.defaultTarget),
              'https://json-schema.org/draft/2020-12/schema' === (o = n.$schema)
                ? 'draft-2020-12'
                : 'http://json-schema.org/draft-07/schema#' === o
                  ? 'draft-7'
                  : 'http://json-schema.org/draft-04/schema#' === o
                    ? 'draft-4'
                    : (i ?? 'draft-2020-12')),
            defs: a.$defs || a.definitions || {},
            refs: new Map(),
            processing: new Set(),
            rootSchema: a,
            registry: r?.registry ?? ol,
          };
          return f5(a, s);
        },
        'function',
        0,
        fD,
        'getDiscriminatedOption',
        0,
        i8,
        'getErrorMap',
        0,
        fW,
        'globalRegistry',
        0,
        ol,
        'gt',
        0,
        sz,
        'gte',
        0,
        sU,
        'guid',
        0,
        dd,
        'hash',
        0,
        d3,
        'hex',
        0,
        d2,
        'hostname',
        0,
        d6,
        'httpUrl',
        0,
        d$,
        'iban',
        0,
        dY,
        'includes',
        0,
        sq,
        'input',
        0,
        function (t) {
          return me(t, {
            pipe: (t) => {
              var r;
              return (r = t._zod.def).in._zod.traits.has('$ZodTransform') ? mt(r) : r.in;
            },
            default: (t, r) => (r ? c8(t._zod.def.innerType) : t),
            catch: (t, r) => (r ? t._zod.def.innerType : t),
          });
        },
        'instanceof',
        0,
        fZ,
        'int',
        0,
        ce,
        'int32',
        0,
        cn,
        'int64',
        0,
        cd,
        'intersection',
        0,
        cV,
        'invertCodec',
        0,
        fb,
        'ipv4',
        0,
        dU,
        'ipv6',
        0,
        dC,
        'iso',
        0,
        fY,
        'json',
        0,
        fM,
        'jwt',
        0,
        d0,
        'keyof',
        0,
        cP,
        'ksuid',
        0,
        dD,
        'lazy',
        0,
        fN,
        'length',
        0,
        sF,
        'literal',
        0,
        c6,
        'locales',
        0,
        oi,
        'looseObject',
        0,
        cU,
        'looseRecord',
        0,
        cK,
        'lowercase',
        0,
        sW,
        'lt',
        0,
        sA,
        'lte',
        0,
        sD,
        'mac',
        0,
        dj,
        'map',
        0,
        cH,
        'maxLength',
        0,
        sB,
        'maxSize',
        0,
        sL,
        'memoizer',
        0,
        a4,
        'meta',
        0,
        uO,
        'mime',
        0,
        s0,
        'minLength',
        0,
        sJ,
        'minSize',
        0,
        sM,
        'multipleOf',
        0,
        sZ,
        'nan',
        0,
        fg,
        'nanoid',
        0,
        dx,
        'nativeEnum',
        0,
        c4,
        'negative',
        0,
        sj,
        'never',
        0,
        cw,
        'nonnegative',
        0,
        sC,
        'nonoptional',
        0,
        fd,
        'nonpositive',
        0,
        sR,
        'normalize',
        0,
        s1,
        'null',
        0,
        ch,
        'nullable',
        0,
        fn,
        'nullish',
        0,
        fi,
        'number',
        0,
        d5,
        'object',
        0,
        cD,
        'optional',
        0,
        c8,
        'output',
        0,
        function (t) {
          return me(t, { pipe: (t) => mt(t._zod.def), prefault: (t, r) => (r ? t._zod.def.innerType : t) });
        },
        'overwrite',
        0,
        s4,
        'parse',
        0,
        lK,
        'parseAsync',
        0,
        lq,
        'partialRecord',
        0,
        cW,
        'pipe',
        0,
        f$,
        'positive',
        0,
        sT,
        'prefault',
        0,
        fu,
        'preprocess',
        0,
        fV,
        'prettifyError',
        0,
        t9,
        'promise',
        0,
        fP,
        'properties',
        0,
        sQ,
        'property',
        0,
        sY,
        'readonly',
        0,
        fI,
        'record',
        0,
        cG,
        'refine',
        0,
        fj,
        'regex',
        0,
        sG,
        'regexes',
        () => lM,
        'registry',
        0,
        ou,
        'safeDecode',
        0,
        l6,
        'safeDecodeAsync',
        0,
        l9,
        'safeEncode',
        0,
        l1,
        'safeEncodeAsync',
        0,
        l2,
        'safeParse',
        0,
        lH,
        'safeParseAsync',
        0,
        lX,
        'set',
        0,
        cY,
        'setErrorMap',
        0,
        fG,
        'size',
        0,
        sV,
        'slugify',
        0,
        s3,
        'startsWith',
        0,
        sH,
        'strictObject',
        0,
        cz,
        'string',
        0,
        de,
        'stringFormat',
        0,
        d1,
        'stringbool',
        0,
        fL,
        'success',
        0,
        ff,
        'superRefine',
        0,
        fR,
        'symbol',
        0,
        cm,
        'templateLiteral',
        0,
        fS,
        'toJSONSchema',
        0,
        lC,
        'toLowerCase',
        0,
        s2,
        'toUpperCase',
        0,
        s9,
        'toZod',
        0,
        e_,
        'transform',
        0,
        c7,
        'treeifyError',
        0,
        t6,
        'trim',
        0,
        s6,
        'tuple',
        0,
        cJ,
        'uint32',
        0,
        ci,
        'uint64',
        0,
        cc,
        'ulid',
        0,
        dN,
        'undefined',
        0,
        cv,
        'union',
        0,
        cj,
        'unknown',
        0,
        cb,
        'uppercase',
        0,
        sK,
        'url',
        0,
        dh,
        'util',
        () => lV,
        'uuid',
        0,
        df,
        'uuidv4',
        0,
        dm,
        'uuidv6',
        0,
        dp,
        'uuidv7',
        0,
        dv,
        'validate',
        0,
        ru,
        'validateAsync',
        0,
        rl,
        'void',
        0,
        ck,
        'withParser',
        0,
        ov,
        'xid',
        0,
        dP,
        'xor',
        0,
        cC,
      ],
      18768,
    );
    var mn = t.i(18768),
      mn = mn;
    let mi = mn.object({
        issuer: mn.url(),
        authorization_endpoint: mn.url(),
        token_endpoint: mn.url(),
        jwks_uri: mn.url(),
        end_session_endpoint: mn.url().optional(),
      }),
      ma = mn.object({
        access_token: mn.string().min(1),
        token_type: mn.string(),
        expires_in: mn.number().int().positive(),
        refresh_token: mn.string().min(1).optional(),
        id_token: mn.string().min(1).optional(),
        scope: mn.string().optional(),
      });
    class mo extends Error {
      code;
      constructor(t, r) {
        (super(r), (this.code = t), (this.name = 'OidcError'));
      }
    }
    class ms {
      issuer;
      clientId;
      fetchImpl;
      keySet;
      metadata = null;
      keys = null;
      constructor(t, r, n = (t, r) => fetch(t, r), i) {
        ((this.issuer = t), (this.clientId = r), (this.fetchImpl = n), (this.keySet = i));
      }
      discover() {
        return (
          (this.metadata ??= (async () => {
            let t = await this.fetchImpl(
              `${this.issuer.replace(/\/+$/, '')}/.well-known/openid-configuration`,
            );
            if (!t.ok) throw new mo('discovery_failed', `Discovery answered HTTP ${t.status}`);
            let r = mi.parse(await t.json());
            if (r.issuer !== this.issuer)
              throw new mo('issuer_mismatch', 'Discovery issuer differs from configuration');
            return r;
          })().catch((t) => {
            throw ((this.metadata = null), t);
          })),
          this.metadata
        );
      }
      async authorizationUrl(t) {
        let r = new URL((await this.discover()).authorization_endpoint);
        for (let n of ((r.search = new URLSearchParams({
          client_id: this.clientId,
          redirect_uri: t.redirectUri,
          response_type: 'code',
          scope: t.scope ?? 'openid email profile offline_access mail account',
          code_challenge: t.challenge,
          code_challenge_method: 'S256',
          state: t.state,
          nonce: t.nonce,
        }).toString()),
        t.resources))
          r.searchParams.append('resource', n);
        return r.toString();
      }
      async token(t) {
        let r = await this.discover(),
          n = await this.fetchImpl(r.token_endpoint, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ ...t, client_id: this.clientId }).toString(),
          }),
          i = await n.json().catch(() => ({}));
        if (!n.ok)
          throw new mo(
            'string' == typeof i.error ? i.error : 'token_error',
            `Token endpoint answered HTTP ${n.status}`,
          );
        return ma.parse(i);
      }
      exchangeCode(t, r, n, i) {
        return this.token({
          grant_type: 'authorization_code',
          code: t,
          code_verifier: r,
          redirect_uri: n,
          resource: i,
        });
      }
      refresh(t, r) {
        return this.token({ grant_type: 'refresh_token', refresh_token: t, resource: r });
      }
      async verifyIdToken(t, r) {
        let i = await this.discover();
        this.keys ??= (
          this.keySet ??
          ((t) =>
            (function (t) {
              if (!(t instanceof URL)) throw TypeError('url must be an instance of URL');
              let r = new URL(t.href).href,
                i = void 0 ?? {},
                a = i.timeoutDuration;
              if ('number' == typeof a && (!Number.isInteger(a) || a < 0))
                throw TypeError('"timeoutDuration" option must be a non-negative integer');
              let o = 'number' == typeof a ? a : 5e3,
                s = ei(i.cooldownDuration, 3e4, 'cooldownDuration'),
                u = ei(i.cacheMaxAge, 6e5, 'cacheMaxAge'),
                l = new Headers(i.headers);
              (n && !l.has('User-Agent') && l.set('User-Agent', n),
                l.has('accept') || l.set('accept', 'application/json, application/jwk-set+json'));
              let d = i[ee],
                c = i[er],
                f,
                m,
                p = 0,
                v = 0,
                g;
              if (c && 'object' == typeof c) {
                let { uat: t, jwks: r } = c;
                en(t, u) && z(r) && ((f = t), (g = Q(r)));
              }
              let h = async () => {
                if (
                  (m &&
                    ('u' > typeof WebSocketPair ||
                      ('u' > typeof navigator && 'Cloudflare-Workers' === navigator.userAgent) ||
                      ('u' > typeof EdgeRuntime && 'vercel' === EdgeRuntime)) &&
                    (m = void 0),
                  !m)
                ) {
                  let t = ++p,
                    n = (m = et(r, l, AbortSignal.timeout(o), d)
                      .then((r) => {
                        let n = Q(r);
                        if (t <= v) return;
                        g = n;
                        let i = Date.now();
                        (c && ((c.uat = i), (c.jwks = r)), (f = i), (v = t));
                      })
                      .finally(() => {
                        m === n && (m = void 0);
                      }));
                }
                await m;
              };
              return Object.defineProperties(
                async (t, r) => {
                  (g && en(f, u)) || (await h());
                  try {
                    return await g(t, r);
                  } catch (n) {
                    if (n instanceof x && !en(f, s)) return (await h(), g(t, r));
                    throw n;
                  }
                },
                {
                  coolingDown: { get: () => en(f, s), enumerable: !0 },
                  fresh: { get: () => en(f, u), enumerable: !0 },
                  reload: { value: h, enumerable: !0 },
                  reloading: { get: () => !!m, enumerable: !0 },
                  jwks: { value: () => g?.jwks(), enumerable: !0 },
                },
              );
            })(new URL(t)))
        )(i.jwks_uri);
        let { payload: a } = await eh(t, this.keys, {
          issuer: i.issuer,
          audience: this.clientId,
          algorithms: ['ES256'],
        }).catch(() => {
          throw new mo('invalid_id_token', 'ID token verification failed');
        });
        if (a.nonce !== r) throw new mo('invalid_id_token', 'ID token nonce mismatch');
        return {
          sub: String(a.sub),
          email: 'string' == typeof a.email ? a.email : '',
          name: 'string' == typeof a.name ? a.name : '',
        };
      }
      async logoutUrl(t, r) {
        let n = await this.discover();
        if (!n.end_session_endpoint) return null;
        let i = new URL(n.end_session_endpoint);
        return (
          (i.search = new URLSearchParams({
            id_token_hint: t,
            post_logout_redirect_uri: r,
            client_id: this.clientId,
          }).toString()),
          i.toString()
        );
      }
    }
    class mu extends Error {
      constructor() {
        (super('The sign-in session has expired'), (this.name = 'SessionExpiredError'));
      }
    }
    class ml {
      kv;
      key;
      ttlSeconds;
      now;
      refreshing = new Map();
      constructor(t, r, n, i = () => Date.now()) {
        ((this.kv = t), (this.key = r), (this.ttlSeconds = n), (this.now = i));
      }
      get ttl() {
        return this.ttlSeconds;
      }
      async create(t) {
        let r = f();
        return (await this.save(r, t), r);
      }
      async save(t, r) {
        let n = m(t);
        await this.kv.set(n, d(this.key, JSON.stringify(r), n), 'EX', this.ttlSeconds);
      }
      async get(t) {
        if (!t) return null;
        let r = m(t),
          n = await this.kv.get(r);
        if (!n) return null;
        try {
          return JSON.parse(c(this.key, n, r));
        } catch {
          return (await this.kv.del(r), null);
        }
      }
      async destroy(t) {
        await this.kv.del(m(t));
      }
      static accessFrom(t, r) {
        return { token: t.access_token, expiresAt: r + 1e3 * t.expires_in };
      }
      async accessToken(t, r, n) {
        let i = await this.get(t);
        if (!i) throw new mu();
        let a = i.access[r];
        if (a && this.fresh(a)) return a.token;
        let o = (this.refreshing.get(t) ?? Promise.resolve())
            .catch(() => void 0)
            .then(async () => {
              let i = await this.get(t);
              if (!i) throw new mu();
              let a = i.access[r];
              return a && this.fresh(a) ? a : this.refresh(t, i, r, n);
            }),
          s = o.then(
            () => void 0,
            () => void 0,
          );
        return (
          this.refreshing.set(t, s),
          s.then(() => {
            this.refreshing.get(t) === s && this.refreshing.delete(t);
          }),
          (await o).token
        );
      }
      fresh(t) {
        return t.expiresAt - 3e4 > this.now();
      }
      async refresh(t, r, n, i) {
        let a;
        if (!r.refreshToken) throw (await this.destroy(t), new mu());
        try {
          a = await i.refresh(r.refreshToken, n);
        } catch {
          throw (await this.destroy(t), new mu());
        }
        let o = ml.accessFrom(a, this.now());
        return (
          await this.save(t, {
            ...r,
            refreshToken: a.refresh_token ?? r.refreshToken,
            access: { ...r.access, [n]: o },
          }),
          o
        );
      }
    }
    let md = '__Host-nm_session',
      mc = '__Host-nm_login';
    function mf(t) {
      return `${t.name}=${t.value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${t.maxAgeSeconds}`;
    }
    function mm(t, r) {
      for (let n of (t ?? '').split(';')) {
        let [t, ...i] = n.trim().split('=');
        if (t === r) return i.join('=');
      }
    }
    function mp(t) {
      return `${t.replace(/\/+$/, '')}/auth/callback`;
    }
    async function mv(t, r) {
      let n,
        { verifier: i, challenge: a } = {
          verifier: (n = f(32)),
          challenge: (0, l.createHash)('sha256').update(n).digest('base64url'),
        },
        o = {
          state: f(16),
          nonce: f(16),
          verifier: i,
          returnTo: r && /^\/(?![/\\])/.test(r) ? r : '/',
          createdAt: (t.now ?? Date.now)(),
        };
      return {
        location: await t.oidc.authorizationUrl({
          redirectUri: mp(t.publicUrl),
          challenge: a,
          state: o.state,
          nonce: o.nonce,
          resources: t.resources,
          ...(t.scope ? { scope: t.scope } : {}),
        }),
        cookie: { name: mc, value: d(t.key, JSON.stringify(o), mc), maxAgeSeconds: 600 },
      };
    }
    async function mg(t, r, n) {
      let i,
        a = (t.now ?? Date.now)(),
        o = r.searchParams.get('error');
      if (o) throw new mo(o, 'The identity provider refused the sign-in');
      if (!n) throw new mo('login_expired', 'The sign-in request expired');
      try {
        i = JSON.parse(c(t.key, n, mc));
      } catch {
        throw new mo('login_expired', 'The sign-in request expired');
      }
      if (a - i.createdAt > 6e5) throw new mo('login_expired', 'The sign-in request expired');
      if (r.searchParams.get('state') !== i.state)
        throw new mo('state_mismatch', 'The sign-in response does not match');
      let s = r.searchParams.get('code');
      if (!s) throw new mo('missing_code', 'The sign-in response has no code');
      let u = await t.oidc.exchangeCode(s, i.verifier, mp(t.publicUrl), t.resources[0]);
      if (!u.id_token) throw new mo('invalid_id_token', 'The sign-in response has no ID token');
      let l = await t.oidc.verifyIdToken(u.id_token, i.nonce);
      return {
        sessionId: await t.sessions.create({
          subject: l.sub,
          email: l.email,
          name: l.name,
          idToken: u.id_token,
          refreshToken: u.refresh_token ?? null,
          access: { [t.resources[0]]: ml.accessFrom(u, a) },
          createdAt: a,
        }),
        returnTo: i.returnTo,
      };
    }
    async function mh(t, r) {
      let n = `${t.publicUrl.replace(/\/+$/, '')}/`;
      if (!r) return n;
      let i = await t.sessions.get(r);
      return (await t.sessions.destroy(r), i) ? ((await t.oidc.logoutUrl(i.idToken, n)) ?? n) : n;
    }
    function m$(t, r) {
      return (
        'GET' !== t.method &&
        'HEAD' !== t.method &&
        ('nexus' !== t.headers.get('x-requested-with') || t.headers.get('origin') !== r)
      );
    }
    function my(t, r = []) {
      let n = new Headers({ location: t, 'cache-control': 'no-store' });
      for (let t of r) n.append('set-cookie', t);
      return new Response(null, { status: 302, headers: n });
    }
    let m_ = (t) => mf({ name: t, value: '', maxAgeSeconds: 0 });
    var mn = mn;
    class mb extends Error {
      status;
      code;
      details;
      constructor(t, r, n, i = {}) {
        (super(n), (this.status = t), (this.code = r), (this.details = i), (this.name = 'CenterError'));
      }
    }
    async function mx(t, r) {
      if (!r) throw new mb(401, 'sign-in-required', 'Sign-in required');
      try {
        return await t.sessions.accessToken(r, 'urn:nexus:control-plane', t.oidc);
      } catch (t) {
        if (t instanceof mu) throw new mb(401, 'sign-in-required', 'Sign-in required');
        throw t;
      }
    }
    let mw = new Set(['type', 'title', 'detail', 'status', 'instance']);
    async function mI(t, r, n, i = {}) {
      let a = await t.fetch(r, {
        ...i,
        headers: { authorization: `Bearer ${n}`, 'content-type': 'application/json' },
      });
      if (204 === a.status) return;
      let o = await a.json().catch(() => ({}));
      if (!a.ok) {
        let { type: t, title: r, detail: n } = o,
          i = Object.fromEntries(Object.entries(o).filter(([t]) => !mw.has(t))),
          s = 'string' == typeof t ? t.slice(t.lastIndexOf('/') + 1) : 'error';
        throw new mb(a.status, s, 'string' == typeof n ? n : 'string' == typeof r ? r : 'Request failed', i);
      }
      return o;
    }
    async function mk(t, r) {
      let n = await mx(t, r);
      return mI(t, `${t.controlPlaneUrl.replace(/\/+$/, '')}/v1/me/mailboxes`, n);
    }
    async function mS(t, r, n, i) {
      let a = await mx(t, r),
        o = new URLSearchParams({ localPart: n, domain: i });
      return mI(
        t,
        `${t.controlPlaneUrl.replace(/\/+$/, '')}/v1/me/mailboxes/availability?${o.toString()}`,
        a,
      );
    }
    async function mO(t, r, n, i) {
      let a = await mx(t, r);
      return mI(
        t,
        `${t.controlPlaneUrl.replace(/\/+$/, '')}/v1/me/mailboxes/${encodeURIComponent(n)}/aliases`,
        a,
        { method: 'PUT', body: JSON.stringify({ aliases: i }) },
      );
    }
    async function mN(t, r, n) {
      let i = await t.sessions.get(r);
      if (!i) throw new mb(401, 'sign-in-required', 'Sign-in required');
      let a = await mx(t, r),
        o = await mI(t, `${t.controlPlaneUrl.replace(/\/+$/, '')}/v1/me/mailboxes`, a),
        s = await mI(t, `${t.controlPlaneUrl.replace(/\/+$/, '')}/v1/me/mailboxes`, a, {
          method: 'POST',
          body: JSON.stringify(n),
        });
      return (
        0 === o.length &&
          (await mI(
            t,
            `${t.accountsUrl.replace(/\/+$/, '')}/v1/admin/users/${encodeURIComponent(i.subject)}/mail-address`,
            await t.serviceToken(),
            { method: 'PUT', body: JSON.stringify({ address: s.address }) },
          )),
        s
      );
    }
    let mE = { name: 'create:ip', points: 10, windowSeconds: 86400 },
      mP = { name: 'create:session', points: 3, windowSeconds: 86400 };
    async function mA(t, r, n) {
      let i = `nexus-account-center:limit:${r.name}:${n}`,
        a = await t.incr(i);
      return (1 === a && (await t.expire(i, r.windowSeconds)), a <= r.points);
    }
    var mD = t.i(41612),
      mn = mn;
    let mz = mn.object({
        PUBLIC_URL: mn.url(),
        ACCOUNTS_ISSUER: mn.url(),
        OIDC_CLIENT_ID: mn.string().min(1).default('nexus-account-center'),
        SERVICE_CLIENT_ID: mn.string().min(1).default('nexus-account-center-service'),
        SERVICE_CLIENT_SECRET: mn.string().min(32),
        ACCOUNTS_URL: mn.url(),
        CONTROL_PLANE_URL: mn.url(),
        WEBMAIL_URL: mn.url(),
        MAIL_DOMAINS: mn
          .string()
          .min(3)
          .transform((t) =>
            t
              .split(',')
              .map((t) => t.trim().toLowerCase())
              .filter(Boolean),
          ),
        VALKEY_URL: mn.url(),
        SESSION_KEY: mn
          .string()
          .refine((t) => 32 === Buffer.from(t, 'base64').length, 'must be 32 bytes, base64 encoded'),
        SESSION_TTL_DAYS: mn.coerce.number().int().min(1).max(90).default(14),
      }),
      mU = null,
      mT = ['urn:nexus:control-plane', 'urn:nexus:accounts'],
      mj = null;
    function mR() {
      var t;
      let r, n;
      if (mj) return mj;
      let i = (function (t = process.env) {
          return (mU ??= mz.parse(t));
        })(),
        a = Buffer.from(i.SESSION_KEY, 'base64'),
        o = new mD.Redis(i.VALKEY_URL, { maxRetriesPerRequest: 3 }),
        s = new ml(o, a, 86400 * i.SESSION_TTL_DAYS),
        u = new ms(i.ACCOUNTS_ISSUER, i.OIDC_CLIENT_ID);
      return (mj = {
        auth: {
          oidc: u,
          sessions: s,
          key: a,
          publicUrl: i.PUBLIC_URL,
          resources: mT,
          scope: 'openid email profile offline_access mailboxes account',
        },
        mailboxes: {
          sessions: s,
          oidc: u,
          controlPlaneUrl: i.CONTROL_PLANE_URL,
          accountsUrl: i.ACCOUNTS_URL,
          fetch: globalThis.fetch,
          serviceToken:
            ((t = {
              issuer: i.ACCOUNTS_ISSUER,
              clientId: i.SERVICE_CLIENT_ID,
              clientSecret: i.SERVICE_CLIENT_SECRET,
            }),
            (r = null),
            (n = t.now ?? Date.now),
            async () => {
              if (r && r.expiresAt - 3e4 > n()) return r.token;
              let i = Buffer.from(
                  `${encodeURIComponent(t.clientId)}:${encodeURIComponent(t.clientSecret)}`,
                ).toString('base64'),
                a = await (t.fetch ?? fetch)(`${t.issuer.replace(/\/+$/, '')}/token`, {
                  method: 'POST',
                  headers: {
                    authorization: `Basic ${i}`,
                    'content-type': 'application/x-www-form-urlencoded',
                  },
                  body: new URLSearchParams({
                    grant_type: 'client_credentials',
                    scope: 'accounts:admin',
                    resource: 'urn:nexus:accounts',
                  }).toString(),
                });
              if (!a.ok) throw Error(`service token refused: HTTP ${a.status}`);
              let o = await a.json();
              if ('string' != typeof o.access_token)
                throw Error('service token response has no access token');
              let s = 'number' == typeof o.expires_in ? o.expires_in : 300;
              return (r = { token: o.access_token, expiresAt: n() + 1e3 * s }).token;
            }),
        },
        publicOrigin: new URL(i.PUBLIC_URL).origin,
        webmailUrl: i.WEBMAIL_URL,
        domains: i.MAIL_DOMAINS,
        counters: o,
      });
    }
    let mC = {
        async login(t) {
          let r = await mv(mR().auth, new URL(t.url).searchParams.get('returnTo'));
          return my(r.location, [mf(r.cookie)]);
        },
        async callback(t) {
          let { auth: r } = mR(),
            n = r.publicUrl.replace(/\/+$/, '');
          try {
            let { sessionId: i, returnTo: a } = await mg(r, new URL(t.url), mm(t.headers.get('cookie'), mc));
            return my(`${n}${a}`, [mf({ name: md, value: i, maxAgeSeconds: r.sessions.ttl }), m_(mc)]);
          } catch (t) {
            if (!(t instanceof mo)) throw t;
            return my(`${n}/signed-out?reason=${encodeURIComponent(t.code)}`, [m_(mc)]);
          }
        },
        async signOut(t) {
          let { auth: r, publicOrigin: n } = mR();
          if (m$(t, n)) return new Response(null, { status: 403 });
          let i = await mh(r, mm(t.headers.get('cookie'), md));
          return Response.json(
            { location: i },
            { headers: { 'set-cookie': m_(md), 'cache-control': 'no-store' } },
          );
        },
        async me(t) {
          let r = await mR().auth.sessions.get(mm(t.headers.get('cookie'), md));
          return r
            ? Response.json(
                { signedIn: !0, subject: r.subject, email: r.email, name: r.name },
                { headers: { 'cache-control': 'no-store' } },
              )
            : Response.json({ signedIn: !1 }, { status: 401, headers: { 'cache-control': 'no-store' } });
        },
      },
      mZ = mC.login,
      mL = mC.callback,
      mM = mC.signOut,
      mV = mC.me,
      mB = mn.object({
        localPart: mn.string().trim().min(1).max(64),
        domain: mn.string().trim().min(3).max(253),
        displayName: mn.string().trim().min(1).max(200).optional(),
      });
    function mJ(t, r, n, i = {}) {
      return Response.json(
        { type: `https://docs.danaco-nexus.pl/problems/${r}`, title: n, status: t, ...i },
        { status: t, headers: { 'content-type': 'application/problem+json', 'cache-control': 'no-store' } },
      );
    }
    async function mF(t) {
      try {
        return Response.json(await t(), { headers: { 'cache-control': 'no-store' } });
      } catch (t) {
        if (t instanceof mb) return mJ(t.status, t.code, t.message, t.details);
        throw t;
      }
    }
    let mG = (t) => mm(t.headers.get('cookie'), md),
      mW = mn.object({ aliases: mn.array(mn.string().trim().min(1).max(320)).max(50) });
    async function mK(t, r) {
      let { mailboxes: n, publicOrigin: i } = mR();
      if (m$(t, i)) return mJ(403, 'cross-site', 'Cross-site request refused');
      let a = mW.safeParse(await t.json().catch(() => null));
      return a.success
        ? mF(() => mO(n, mG(t), r, a.data.aliases))
        : mJ(400, 'invalid-request', 'Enter the aliases');
    }
    async function mq(t) {
      let r,
        { mailboxes: n, publicOrigin: i, counters: a } = mR();
      if (m$(t, i)) return mJ(403, 'cross-site', 'Cross-site request refused');
      let o = mB.safeParse(await t.json().catch(() => null));
      if (!o.success) return mJ(400, 'invalid-request', 'Enter a name and a domain');
      let s = ((r = t.headers.get('x-forwarded-for')), r?.split(',').pop()?.trim() || 'unknown'),
        u = mG(t) ?? 'anonymous';
      return (await mA(a, mE, s)) && (await mA(a, mP, u))
        ? mF(() => mN(n, mG(t), o.data))
        : mJ(429, 'rate-limited', 'Too many new mailboxes. Try again tomorrow.');
    }
    t.s(
      [
        'aliases',
        0,
        mK,
        'availability',
        0,
        function (t) {
          let r = new URL(t.url).searchParams;
          return mF(() => mS(mR().mailboxes, mG(t), r.get('localPart') ?? '', r.get('domain') ?? ''));
        },
        'callback',
        0,
        mL,
        'create',
        0,
        mq,
        'login',
        0,
        mZ,
        'mailboxes',
        0,
        function (t) {
          let { mailboxes: r, domains: n, webmailUrl: i } = mR();
          return mF(async () => ({ mailboxes: await mk(r, mG(t)), domains: n, webmailUrl: i }));
        },
        'me',
        0,
        mV,
        'signOut',
        0,
        mM,
      ],
      79399,
    );
  },
  50096,
  (t, r, n) => {
    'use strict';
    var i = Object.defineProperty,
      a = Object.getOwnPropertyDescriptor,
      o = Object.getOwnPropertyNames,
      s = Object.prototype.hasOwnProperty,
      u = {},
      l = {
        RequestCookies: () => g,
        ResponseCookies: () => h,
        parseCookie: () => f,
        parseSetCookie: () => m,
        stringifyCookie: () => c,
      };
    for (var d in l) i(u, d, { get: l[d], enumerable: !0 });
    function c(t) {
      var r;
      let n = [
          'path' in t && t.path && `Path=${t.path}`,
          'expires' in t &&
            (t.expires || 0 === t.expires) &&
            `Expires=${('number' == typeof t.expires ? new Date(t.expires) : t.expires).toUTCString()}`,
          'maxAge' in t && 'number' == typeof t.maxAge && `Max-Age=${t.maxAge}`,
          'domain' in t && t.domain && `Domain=${t.domain}`,
          'secure' in t && t.secure && 'Secure',
          'httpOnly' in t && t.httpOnly && 'HttpOnly',
          'sameSite' in t && t.sameSite && `SameSite=${t.sameSite}`,
          'partitioned' in t && t.partitioned && 'Partitioned',
          'priority' in t && t.priority && `Priority=${t.priority}`,
        ].filter(Boolean),
        i = `${t.name}=${encodeURIComponent(null != (r = t.value) ? r : '')}`;
      return 0 === n.length ? i : `${i}; ${n.join('; ')}`;
    }
    function f(t) {
      let r = new Map();
      for (let n of t.split(/; */)) {
        if (!n) continue;
        let t = n.indexOf('=');
        if (-1 === t) {
          r.set(n, 'true');
          continue;
        }
        let [i, a] = [n.slice(0, t), n.slice(t + 1)];
        try {
          r.set(i, decodeURIComponent(null != a ? a : 'true'));
        } catch {}
      }
      return r;
    }
    function m(t) {
      if (!t) return;
      let [[r, n], ...i] = f(t),
        {
          domain: a,
          expires: o,
          httponly: s,
          maxage: u,
          path: l,
          samesite: d,
          secure: c,
          partitioned: m,
          priority: g,
        } = Object.fromEntries(i.map(([t, r]) => [t.toLowerCase().replace(/-/g, ''), r]));
      {
        var h,
          $,
          y = {
            name: r,
            value: decodeURIComponent(n),
            domain: a,
            ...(o && { expires: new Date(o) }),
            ...(s && { httpOnly: !0 }),
            ...('string' == typeof u && { maxAge: Number(u) }),
            path: l,
            ...(d && { sameSite: p.includes((h = (h = d).toLowerCase())) ? h : void 0 }),
            ...(c && { secure: !0 }),
            ...(g && { priority: v.includes(($ = ($ = g).toLowerCase())) ? $ : void 0 }),
            ...(m && { partitioned: !0 }),
          };
        let t = {};
        for (let r in y) y[r] && (t[r] = y[r]);
        return t;
      }
    }
    r.exports = ((t, r, n) => {
      if ((r && 'object' == typeof r) || 'function' == typeof r)
        for (let u of o(r))
          s.call(t, u) ||
            void 0 === u ||
            i(t, u, { get: () => r[u], enumerable: !(n = a(r, u)) || n.enumerable });
      return t;
    })(i({}, '__esModule', { value: !0 }), u);
    var p = ['strict', 'lax', 'none'],
      v = ['low', 'medium', 'high'],
      g = class {
        constructor(t) {
          ((this._parsed = new Map()), (this._headers = t));
          const r = t.get('cookie');
          if (r) for (const [t, n] of f(r)) this._parsed.set(t, { name: t, value: n });
        }
        [Symbol.iterator]() {
          return this._parsed[Symbol.iterator]();
        }
        get size() {
          return this._parsed.size;
        }
        get(...t) {
          let r = 'string' == typeof t[0] ? t[0] : t[0].name;
          return this._parsed.get(r);
        }
        getAll(...t) {
          var r;
          let n = Array.from(this._parsed);
          if (!t.length) return n.map(([t, r]) => r);
          let i = 'string' == typeof t[0] ? t[0] : null == (r = t[0]) ? void 0 : r.name;
          return n.filter(([t]) => t === i).map(([t, r]) => r);
        }
        has(t) {
          return this._parsed.has(t);
        }
        set(...t) {
          let [r, n] = 1 === t.length ? [t[0].name, t[0].value] : t,
            i = this._parsed;
          return (
            i.set(r, { name: r, value: n }),
            this._headers.set(
              'cookie',
              Array.from(i)
                .map(([t, r]) => c(r))
                .join('; '),
            ),
            this
          );
        }
        delete(t) {
          let r = this._parsed,
            n = Array.isArray(t) ? t.map((t) => r.delete(t)) : r.delete(t);
          return (
            this._headers.set(
              'cookie',
              Array.from(r)
                .map(([t, r]) => c(r))
                .join('; '),
            ),
            n
          );
        }
        clear() {
          return (this.delete(Array.from(this._parsed.keys())), this);
        }
        [Symbol.for('edge-runtime.inspect.custom')]() {
          return `RequestCookies ${JSON.stringify(Object.fromEntries(this._parsed))}`;
        }
        toString() {
          return [...this._parsed.values()].map((t) => `${t.name}=${encodeURIComponent(t.value)}`).join('; ');
        }
      },
      h = class {
        constructor(t) {
          var r, n, i;
          ((this._parsed = new Map()), (this._headers = t));
          const a =
            null !=
            (i = null != (n = null == (r = t.getSetCookie) ? void 0 : r.call(t)) ? n : t.get('set-cookie'))
              ? i
              : [];
          for (const t of Array.isArray(a)
            ? a
            : (function (t) {
                if (!t) return [];
                var r,
                  n,
                  i,
                  a,
                  o,
                  s = [],
                  u = 0;
                function l() {
                  for (; u < t.length && /\s/.test(t.charAt(u));) u += 1;
                  return u < t.length;
                }
                for (; u < t.length;) {
                  for (r = u, o = !1; l();)
                    if (',' === (n = t.charAt(u))) {
                      for (
                        i = u, u += 1, l(), a = u;
                        u < t.length && '=' !== (n = t.charAt(u)) && ';' !== n && ',' !== n;
                      )
                        u += 1;
                      u < t.length && '=' === t.charAt(u)
                        ? ((o = !0), (u = a), s.push(t.substring(r, i)), (r = u))
                        : (u = i + 1);
                    } else u += 1;
                  (!o || u >= t.length) && s.push(t.substring(r, t.length));
                }
                return s;
              })(a)) {
            const r = m(t);
            r && this._parsed.set(r.name, r);
          }
        }
        get(...t) {
          let r = 'string' == typeof t[0] ? t[0] : t[0].name;
          return this._parsed.get(r);
        }
        getAll(...t) {
          var r;
          let n = Array.from(this._parsed.values());
          if (!t.length) return n;
          let i = 'string' == typeof t[0] ? t[0] : null == (r = t[0]) ? void 0 : r.name;
          return n.filter((t) => t.name === i);
        }
        has(t) {
          return this._parsed.has(t);
        }
        set(...t) {
          let [r, n, i] = 1 === t.length ? [t[0].name, t[0].value, t[0]] : t,
            a = this._parsed;
          return (
            a.set(
              r,
              (function (t = { name: '', value: '' }) {
                return (
                  'number' == typeof t.expires && (t.expires = new Date(t.expires)),
                  t.maxAge && (t.expires = new Date(Date.now() + 1e3 * t.maxAge)),
                  (null === t.path || void 0 === t.path) && (t.path = '/'),
                  t
                );
              })({ name: r, value: n, ...i }),
            ),
            (function (t, r) {
              for (let [, n] of (r.delete('set-cookie'), t)) {
                let t = c(n);
                r.append('set-cookie', t);
              }
            })(a, this._headers),
            this
          );
        }
        delete(...t) {
          let [r, n] = 'string' == typeof t[0] ? [t[0]] : [t[0].name, t[0]];
          return this.set({ ...n, name: r, value: '', expires: new Date(0) });
        }
        [Symbol.for('edge-runtime.inspect.custom')]() {
          return `ResponseCookies ${JSON.stringify(Object.fromEntries(this._parsed))}`;
        }
        toString() {
          return [...this._parsed.values()].map(c).join('; ');
        }
      };
  },
  67175,
  (t, r, n) => {
    (() => {
      'use strict';
      let n, i, a, o, s;
      var u,
        l,
        d,
        c,
        f,
        m,
        p,
        v,
        g,
        h,
        $,
        y,
        _,
        b,
        x,
        w,
        I = {
          912: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.ContextAPI = void 0));
            let i = n(108),
              a = n(221),
              o = n(44),
              s = 'context',
              u = new i.NoopContextManager();
            r.ContextAPI = class t {
              static getInstance() {
                return (this._instance || (this._instance = new t()), this._instance);
              }
              setGlobalContextManager(t) {
                return (0, a.registerGlobal)(s, t, o.DiagAPI.instance());
              }
              active() {
                return this._getContextManager().active();
              }
              with(t, r, n, ...i) {
                return this._getContextManager().with(t, r, n, ...i);
              }
              bind(t, r) {
                return this._getContextManager().bind(t, r);
              }
              _getContextManager() {
                return (0, a.getGlobal)(s) || u;
              }
              disable() {
                (this._getContextManager().disable(), (0, a.unregisterGlobal)(s, o.DiagAPI.instance()));
              }
            };
          },
          44: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.DiagAPI = void 0));
            let i = n(757),
              a = n(412),
              o = n(711),
              s = n(221);
            r.DiagAPI = class t {
              constructor() {
                function t(t) {
                  return function (...r) {
                    let n = (0, s.getGlobal)('diag');
                    if (n) return n[t](...r);
                  };
                }
                const r = this;
                ((r.setLogger = (t, n = { logLevel: o.DiagLogLevel.INFO }) => {
                  var i, u, l;
                  if (t === r) {
                    let t = Error(
                      'Cannot use diag as the logger for itself. Please use a DiagLogger implementation like ConsoleDiagLogger or a custom implementation',
                    );
                    return (r.error(null != (i = t.stack) ? i : t.message), !1);
                  }
                  'number' == typeof n && (n = { logLevel: n });
                  let d = (0, s.getGlobal)('diag'),
                    c = (0, a.createLogLevelDiagLogger)(
                      null != (u = n.logLevel) ? u : o.DiagLogLevel.INFO,
                      t,
                    );
                  if (d && !n.suppressOverrideMessage) {
                    let t = null != (l = Error().stack) ? l : '<failed to generate stacktrace>';
                    (d.warn(`Current logger will be overwritten from ${t}`),
                      c.warn(`Current logger will overwrite one already registered from ${t}`));
                  }
                  return (0, s.registerGlobal)('diag', c, r, !0);
                }),
                  (r.disable = () => {
                    (0, s.unregisterGlobal)('diag', r);
                  }),
                  (r.createComponentLogger = (t) => new i.DiagComponentLogger(t)),
                  (r.verbose = t('verbose')),
                  (r.debug = t('debug')),
                  (r.info = t('info')),
                  (r.warn = t('warn')),
                  (r.error = t('error')));
              }
              static instance() {
                return (this._instance || (this._instance = new t()), this._instance);
              }
            };
          },
          262: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.MetricsAPI = void 0));
            let i = n(586),
              a = n(221),
              o = n(44),
              s = 'metrics';
            r.MetricsAPI = class t {
              static getInstance() {
                return (this._instance || (this._instance = new t()), this._instance);
              }
              setGlobalMeterProvider(t) {
                return (0, a.registerGlobal)(s, t, o.DiagAPI.instance());
              }
              getMeterProvider() {
                return (0, a.getGlobal)(s) || i.NOOP_METER_PROVIDER;
              }
              getMeter(t, r, n) {
                return this.getMeterProvider().getMeter(t, r, n);
              }
              disable() {
                (0, a.unregisterGlobal)(s, o.DiagAPI.instance());
              }
            };
          },
          25: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.PropagationAPI = void 0));
            let i = n(221),
              a = n(19),
              o = n(92),
              s = n(398),
              u = n(504),
              l = n(44),
              d = 'propagation',
              c = new a.NoopTextMapPropagator();
            r.PropagationAPI = class t {
              constructor() {
                ((this.createBaggage = u.createBaggage),
                  (this.getBaggage = s.getBaggage),
                  (this.getActiveBaggage = s.getActiveBaggage),
                  (this.setBaggage = s.setBaggage),
                  (this.deleteBaggage = s.deleteBaggage));
              }
              static getInstance() {
                return (this._instance || (this._instance = new t()), this._instance);
              }
              setGlobalPropagator(t) {
                return (0, i.registerGlobal)(d, t, l.DiagAPI.instance());
              }
              inject(t, r, n = o.defaultTextMapSetter) {
                return this._getGlobalPropagator().inject(t, r, n);
              }
              extract(t, r, n = o.defaultTextMapGetter) {
                return this._getGlobalPropagator().extract(t, r, n);
              }
              fields() {
                return this._getGlobalPropagator().fields();
              }
              disable() {
                (0, i.unregisterGlobal)(d, l.DiagAPI.instance());
              }
              _getGlobalPropagator() {
                return (0, i.getGlobal)(d) || c;
              }
            };
          },
          397: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.TraceAPI = void 0));
            let i = n(221),
              a = n(498),
              o = n(477),
              s = n(793),
              u = n(44),
              l = 'trace';
            r.TraceAPI = class t {
              constructor() {
                ((this._proxyTracerProvider = new a.ProxyTracerProvider()),
                  (this.wrapSpanContext = o.wrapSpanContext),
                  (this.isSpanContextValid = o.isSpanContextValid),
                  (this.deleteSpan = s.deleteSpan),
                  (this.getSpan = s.getSpan),
                  (this.getActiveSpan = s.getActiveSpan),
                  (this.getSpanContext = s.getSpanContext),
                  (this.setSpan = s.setSpan),
                  (this.setSpanContext = s.setSpanContext));
              }
              static getInstance() {
                return (this._instance || (this._instance = new t()), this._instance);
              }
              setGlobalTracerProvider(t) {
                let r = (0, i.registerGlobal)(l, this._proxyTracerProvider, u.DiagAPI.instance());
                return (r && this._proxyTracerProvider.setDelegate(t), r);
              }
              getTracerProvider() {
                return (0, i.getGlobal)(l) || this._proxyTracerProvider;
              }
              getTracer(t, r) {
                return this.getTracerProvider().getTracer(t, r);
              }
              disable() {
                ((0, i.unregisterGlobal)(l, u.DiagAPI.instance()),
                  (this._proxyTracerProvider = new a.ProxyTracerProvider()));
              }
            };
          },
          398: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.deleteBaggage = r.setBaggage = r.getActiveBaggage = r.getBaggage = void 0));
            let i = n(912),
              a = (0, n(23).createContextKey)('OpenTelemetry Baggage Key');
            function o(t) {
              return t.getValue(a) || void 0;
            }
            ((r.getBaggage = o),
              (r.getActiveBaggage = function () {
                return o(i.ContextAPI.getInstance().active());
              }),
              (r.setBaggage = function (t, r) {
                return t.setValue(a, r);
              }),
              (r.deleteBaggage = function (t) {
                return t.deleteValue(a);
              }));
          },
          152: (t, r) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.BaggageImpl = void 0),
              (r.BaggageImpl = class t {
                constructor(t) {
                  this._entries = t ? new Map(t) : new Map();
                }
                getEntry(t) {
                  let r = this._entries.get(t);
                  if (r) return Object.assign({}, r);
                }
                getAllEntries() {
                  return Array.from(this._entries.entries()).map(([t, r]) => [t, r]);
                }
                setEntry(r, n) {
                  let i = new t(this._entries);
                  return (i._entries.set(r, n), i);
                }
                removeEntry(r) {
                  let n = new t(this._entries);
                  return (n._entries.delete(r), n);
                }
                removeEntries(...r) {
                  let n = new t(this._entries);
                  for (let t of r) n._entries.delete(t);
                  return n;
                }
                clear() {
                  return new t();
                }
              }));
          },
          647: (t, r) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.baggageEntryMetadataSymbol = void 0),
              (r.baggageEntryMetadataSymbol = Symbol('BaggageEntryMetadata')));
          },
          504: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.baggageEntryMetadataFromString = r.createBaggage = void 0));
            let i = n(44),
              a = n(152),
              o = n(647),
              s = i.DiagAPI.instance();
            ((r.createBaggage = function (t = {}) {
              return new a.BaggageImpl(new Map(Object.entries(t)));
            }),
              (r.baggageEntryMetadataFromString = function (t) {
                return (
                  'string' != typeof t &&
                    (s.error(`Cannot create baggage metadata from unknown type: ${typeof t}`), (t = '')),
                  { __TYPE__: o.baggageEntryMetadataSymbol, toString: () => t }
                );
              }));
          },
          778: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.context = void 0),
              (r.context = n(912).ContextAPI.getInstance()));
          },
          108: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.NoopContextManager = void 0));
            let i = n(23);
            r.NoopContextManager = class {
              active() {
                return i.ROOT_CONTEXT;
              }
              with(t, r, n, ...i) {
                return r.call(n, ...i);
              }
              bind(t, r) {
                return r;
              }
              enable() {
                return this;
              }
              disable() {
                return this;
              }
            };
          },
          23: (t, r) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.ROOT_CONTEXT = r.createContextKey = void 0),
              (r.createContextKey = function (t) {
                return Symbol.for(t);
              }),
              (r.ROOT_CONTEXT = new (class t {
                constructor(r) {
                  const n = this;
                  ((n._currentContext = r ? new Map(r) : new Map()),
                    (n.getValue = (t) => n._currentContext.get(t)),
                    (n.setValue = (r, i) => {
                      let a = new t(n._currentContext);
                      return (a._currentContext.set(r, i), a);
                    }),
                    (n.deleteValue = (r) => {
                      let i = new t(n._currentContext);
                      return (i._currentContext.delete(r), i);
                    }));
                }
              })()));
          },
          304: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.diag = void 0),
              (r.diag = n(44).DiagAPI.instance()));
          },
          757: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.DiagComponentLogger = void 0));
            let i = n(221);
            function a(t, r, n) {
              let a = (0, i.getGlobal)('diag');
              if (a) return (n.unshift(r), a[t](...n));
            }
            r.DiagComponentLogger = class {
              constructor(t) {
                this._namespace = t.namespace || 'DiagComponentLogger';
              }
              debug(...t) {
                return a('debug', this._namespace, t);
              }
              error(...t) {
                return a('error', this._namespace, t);
              }
              info(...t) {
                return a('info', this._namespace, t);
              }
              warn(...t) {
                return a('warn', this._namespace, t);
              }
              verbose(...t) {
                return a('verbose', this._namespace, t);
              }
            };
          },
          83: (t, r) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.DiagConsoleLogger = void 0));
            let n = [
              { n: 'error', c: 'error' },
              { n: 'warn', c: 'warn' },
              { n: 'info', c: 'info' },
              { n: 'debug', c: 'debug' },
              { n: 'verbose', c: 'trace' },
            ];
            r.DiagConsoleLogger = class {
              constructor() {
                for (let t = 0; t < n.length; t++)
                  this[n[t].n] = (function (t) {
                    return function (...r) {
                      if (console) {
                        let n = console[t];
                        if (('function' != typeof n && (n = console.log), 'function' == typeof n))
                          return n.apply(console, r);
                      }
                    };
                  })(n[t].c);
              }
            };
          },
          412: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.createLogLevelDiagLogger = void 0));
            let i = n(711);
            r.createLogLevelDiagLogger = function (t, r) {
              function n(n, i) {
                let a = r[n];
                return 'function' == typeof a && t >= i ? a.bind(r) : function () {};
              }
              return (
                t < i.DiagLogLevel.NONE
                  ? (t = i.DiagLogLevel.NONE)
                  : t > i.DiagLogLevel.ALL && (t = i.DiagLogLevel.ALL),
                (r = r || {}),
                {
                  error: n('error', i.DiagLogLevel.ERROR),
                  warn: n('warn', i.DiagLogLevel.WARN),
                  info: n('info', i.DiagLogLevel.INFO),
                  debug: n('debug', i.DiagLogLevel.DEBUG),
                  verbose: n('verbose', i.DiagLogLevel.VERBOSE),
                }
              );
            };
          },
          711: (t, r) => {
            var n;
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.DiagLogLevel = void 0),
              ((n = r.DiagLogLevel || (r.DiagLogLevel = {}))[(n.NONE = 0)] = 'NONE'),
              (n[(n.ERROR = 30)] = 'ERROR'),
              (n[(n.WARN = 50)] = 'WARN'),
              (n[(n.INFO = 60)] = 'INFO'),
              (n[(n.DEBUG = 70)] = 'DEBUG'),
              (n[(n.VERBOSE = 80)] = 'VERBOSE'),
              (n[(n.ALL = 9999)] = 'ALL'));
          },
          221: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.unregisterGlobal = r.getGlobal = r.registerGlobal = void 0));
            let i = n(678),
              a = n(652),
              o = n(662),
              s = a.VERSION.split('.')[0],
              u = Symbol.for(`opentelemetry.js.api.${s}`),
              l = i._globalThis;
            ((r.registerGlobal = function (t, r, n, i = !1) {
              var o;
              let s = (l[u] = null != (o = l[u]) ? o : { version: a.VERSION });
              if (!i && s[t]) {
                let r = Error(`@opentelemetry/api: Attempted duplicate registration of API: ${t}`);
                return (n.error(r.stack || r.message), !1);
              }
              if (s.version !== a.VERSION) {
                let r = Error(
                  `@opentelemetry/api: Registration of version v${s.version} for ${t} does not match previously registered API v${a.VERSION}`,
                );
                return (n.error(r.stack || r.message), !1);
              }
              return (
                (s[t] = r),
                n.debug(`@opentelemetry/api: Registered a global for ${t} v${a.VERSION}.`),
                !0
              );
            }),
              (r.getGlobal = function (t) {
                var r, n;
                let i = null == (r = l[u]) ? void 0 : r.version;
                if (i && (0, o.isCompatible)(i)) return null == (n = l[u]) ? void 0 : n[t];
              }),
              (r.unregisterGlobal = function (t, r) {
                r.debug(`@opentelemetry/api: Unregistering a global for ${t} v${a.VERSION}.`);
                let n = l[u];
                n && delete n[t];
              }));
          },
          662: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.isCompatible = r._makeCompatibilityCheck = void 0));
            let i = n(652),
              a = /^(\d+)\.(\d+)\.(\d+)(-(.+))?$/;
            function o(t) {
              let r = new Set([t]),
                n = new Set(),
                i = t.match(a);
              if (!i) return () => !1;
              let o = { major: +i[1], minor: +i[2], patch: +i[3], prerelease: i[4] };
              if (null != o.prerelease)
                return function (r) {
                  return r === t;
                };
              function s(t) {
                return (n.add(t), !1);
              }
              return function (t) {
                if (r.has(t)) return !0;
                if (n.has(t)) return !1;
                let i = t.match(a);
                if (!i) return s(t);
                let u = { major: +i[1], minor: +i[2], patch: +i[3], prerelease: i[4] };
                if (null != u.prerelease || o.major !== u.major) return s(t);
                if (0 === o.major) return o.minor === u.minor && o.patch <= u.patch ? (r.add(t), !0) : s(t);
                return o.minor <= u.minor ? (r.add(t), !0) : s(t);
              };
            }
            ((r._makeCompatibilityCheck = o), (r.isCompatible = o(i.VERSION)));
          },
          120: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.metrics = void 0),
              (r.metrics = n(262).MetricsAPI.getInstance()));
          },
          532: (t, r) => {
            var n;
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.ValueType = void 0),
              ((n = r.ValueType || (r.ValueType = {}))[(n.INT = 0)] = 'INT'),
              (n[(n.DOUBLE = 1)] = 'DOUBLE'));
          },
          440: (t, r) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.createNoopMeter =
                r.NOOP_OBSERVABLE_UP_DOWN_COUNTER_METRIC =
                r.NOOP_OBSERVABLE_GAUGE_METRIC =
                r.NOOP_OBSERVABLE_COUNTER_METRIC =
                r.NOOP_UP_DOWN_COUNTER_METRIC =
                r.NOOP_HISTOGRAM_METRIC =
                r.NOOP_COUNTER_METRIC =
                r.NOOP_METER =
                r.NoopObservableUpDownCounterMetric =
                r.NoopObservableGaugeMetric =
                r.NoopObservableCounterMetric =
                r.NoopObservableMetric =
                r.NoopHistogramMetric =
                r.NoopUpDownCounterMetric =
                r.NoopCounterMetric =
                r.NoopMetric =
                r.NoopMeter =
                  void 0));
            class n {
              createHistogram(t, n) {
                return r.NOOP_HISTOGRAM_METRIC;
              }
              createCounter(t, n) {
                return r.NOOP_COUNTER_METRIC;
              }
              createUpDownCounter(t, n) {
                return r.NOOP_UP_DOWN_COUNTER_METRIC;
              }
              createObservableGauge(t, n) {
                return r.NOOP_OBSERVABLE_GAUGE_METRIC;
              }
              createObservableCounter(t, n) {
                return r.NOOP_OBSERVABLE_COUNTER_METRIC;
              }
              createObservableUpDownCounter(t, n) {
                return r.NOOP_OBSERVABLE_UP_DOWN_COUNTER_METRIC;
              }
              addBatchObservableCallback(t, r) {}
              removeBatchObservableCallback(t) {}
            }
            r.NoopMeter = n;
            class i {}
            r.NoopMetric = i;
            class a extends i {
              add(t, r) {}
            }
            r.NoopCounterMetric = a;
            class o extends i {
              add(t, r) {}
            }
            r.NoopUpDownCounterMetric = o;
            class s extends i {
              record(t, r) {}
            }
            r.NoopHistogramMetric = s;
            class u {
              addCallback(t) {}
              removeCallback(t) {}
            }
            r.NoopObservableMetric = u;
            class l extends u {}
            r.NoopObservableCounterMetric = l;
            class d extends u {}
            r.NoopObservableGaugeMetric = d;
            class c extends u {}
            ((r.NoopObservableUpDownCounterMetric = c),
              (r.NOOP_METER = new n()),
              (r.NOOP_COUNTER_METRIC = new a()),
              (r.NOOP_HISTOGRAM_METRIC = new s()),
              (r.NOOP_UP_DOWN_COUNTER_METRIC = new o()),
              (r.NOOP_OBSERVABLE_COUNTER_METRIC = new l()),
              (r.NOOP_OBSERVABLE_GAUGE_METRIC = new d()),
              (r.NOOP_OBSERVABLE_UP_DOWN_COUNTER_METRIC = new c()),
              (r.createNoopMeter = function () {
                return r.NOOP_METER;
              }));
          },
          586: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.NOOP_METER_PROVIDER = r.NoopMeterProvider = void 0));
            let i = n(440);
            class a {
              getMeter(t, r, n) {
                return i.NOOP_METER;
              }
            }
            ((r.NoopMeterProvider = a), (r.NOOP_METER_PROVIDER = new a()));
          },
          678: function (t, r, n) {
            var i =
                (this && this.__createBinding) ||
                (Object.create
                  ? function (t, r, n, i) {
                      (void 0 === i && (i = n),
                        Object.defineProperty(t, i, {
                          enumerable: !0,
                          get: function () {
                            return r[n];
                          },
                        }));
                    }
                  : function (t, r, n, i) {
                      (void 0 === i && (i = n), (t[i] = r[n]));
                    }),
              a =
                (this && this.__exportStar) ||
                function (t, r) {
                  for (var n in t)
                    'default' === n || Object.prototype.hasOwnProperty.call(r, n) || i(r, t, n);
                };
            (Object.defineProperty(r, '__esModule', { value: !0 }), a(n(59), r));
          },
          460: (r, n) => {
            (Object.defineProperty(n, '__esModule', { value: !0 }),
              (n._globalThis = void 0),
              (n._globalThis = 'object' == typeof globalThis ? globalThis : t.g));
          },
          59: function (t, r, n) {
            var i =
                (this && this.__createBinding) ||
                (Object.create
                  ? function (t, r, n, i) {
                      (void 0 === i && (i = n),
                        Object.defineProperty(t, i, {
                          enumerable: !0,
                          get: function () {
                            return r[n];
                          },
                        }));
                    }
                  : function (t, r, n, i) {
                      (void 0 === i && (i = n), (t[i] = r[n]));
                    }),
              a =
                (this && this.__exportStar) ||
                function (t, r) {
                  for (var n in t)
                    'default' === n || Object.prototype.hasOwnProperty.call(r, n) || i(r, t, n);
                };
            (Object.defineProperty(r, '__esModule', { value: !0 }), a(n(460), r));
          },
          27: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.propagation = void 0),
              (r.propagation = n(25).PropagationAPI.getInstance()));
          },
          19: (t, r) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.NoopTextMapPropagator = void 0),
              (r.NoopTextMapPropagator = class {
                inject(t, r) {}
                extract(t, r) {
                  return t;
                }
                fields() {
                  return [];
                }
              }));
          },
          92: (t, r) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.defaultTextMapSetter = r.defaultTextMapGetter = void 0),
              (r.defaultTextMapGetter = {
                get(t, r) {
                  if (null != t) return t[r];
                },
                keys: (t) => (null == t ? [] : Object.keys(t)),
              }),
              (r.defaultTextMapSetter = {
                set(t, r, n) {
                  null != t && (t[r] = n);
                },
              }));
          },
          816: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.trace = void 0),
              (r.trace = n(397).TraceAPI.getInstance()));
          },
          374: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.NonRecordingSpan = void 0));
            let i = n(546);
            r.NonRecordingSpan = class {
              constructor(t = i.INVALID_SPAN_CONTEXT) {
                this._spanContext = t;
              }
              spanContext() {
                return this._spanContext;
              }
              setAttribute(t, r) {
                return this;
              }
              setAttributes(t) {
                return this;
              }
              addEvent(t, r) {
                return this;
              }
              setStatus(t) {
                return this;
              }
              updateName(t) {
                return this;
              }
              end(t) {}
              isRecording() {
                return !1;
              }
              recordException(t, r) {}
            };
          },
          637: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.NoopTracer = void 0));
            let i = n(912),
              a = n(793),
              o = n(374),
              s = n(477),
              u = i.ContextAPI.getInstance();
            r.NoopTracer = class {
              startSpan(t, r, n = u.active()) {
                var i;
                if (null == r ? void 0 : r.root) return new o.NonRecordingSpan();
                let l = n && (0, a.getSpanContext)(n);
                return 'object' == typeof (i = l) &&
                  'string' == typeof i.spanId &&
                  'string' == typeof i.traceId &&
                  'number' == typeof i.traceFlags &&
                  (0, s.isSpanContextValid)(l)
                  ? new o.NonRecordingSpan(l)
                  : new o.NonRecordingSpan();
              }
              startActiveSpan(t, r, n, i) {
                let o, s, l;
                if (arguments.length < 2) return;
                2 == arguments.length
                  ? (l = r)
                  : 3 == arguments.length
                    ? ((o = r), (l = n))
                    : ((o = r), (s = n), (l = i));
                let d = null != s ? s : u.active(),
                  c = this.startSpan(t, o, d),
                  f = (0, a.setSpan)(d, c);
                return u.with(f, l, void 0, c);
              }
            };
          },
          76: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.NoopTracerProvider = void 0));
            let i = n(637);
            r.NoopTracerProvider = class {
              getTracer(t, r, n) {
                return new i.NoopTracer();
              }
            };
          },
          779: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.ProxyTracer = void 0));
            let i = new (n(637).NoopTracer)();
            r.ProxyTracer = class {
              constructor(t, r, n, i) {
                ((this._provider = t), (this.name = r), (this.version = n), (this.options = i));
              }
              startSpan(t, r, n) {
                return this._getTracer().startSpan(t, r, n);
              }
              startActiveSpan(t, r, n, i) {
                let a = this._getTracer();
                return Reflect.apply(a.startActiveSpan, a, arguments);
              }
              _getTracer() {
                if (this._delegate) return this._delegate;
                let t = this._provider.getDelegateTracer(this.name, this.version, this.options);
                return t ? ((this._delegate = t), this._delegate) : i;
              }
            };
          },
          498: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.ProxyTracerProvider = void 0));
            let i = n(779),
              a = new (n(76).NoopTracerProvider)();
            r.ProxyTracerProvider = class {
              getTracer(t, r, n) {
                var a;
                return null != (a = this.getDelegateTracer(t, r, n)) ? a : new i.ProxyTracer(this, t, r, n);
              }
              getDelegate() {
                var t;
                return null != (t = this._delegate) ? t : a;
              }
              setDelegate(t) {
                this._delegate = t;
              }
              getDelegateTracer(t, r, n) {
                var i;
                return null == (i = this._delegate) ? void 0 : i.getTracer(t, r, n);
              }
            };
          },
          312: (t, r) => {
            var n;
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.SamplingDecision = void 0),
              ((n = r.SamplingDecision || (r.SamplingDecision = {}))[(n.NOT_RECORD = 0)] = 'NOT_RECORD'),
              (n[(n.RECORD = 1)] = 'RECORD'),
              (n[(n.RECORD_AND_SAMPLED = 2)] = 'RECORD_AND_SAMPLED'));
          },
          793: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.getSpanContext =
                r.setSpanContext =
                r.deleteSpan =
                r.setSpan =
                r.getActiveSpan =
                r.getSpan =
                  void 0));
            let i = n(23),
              a = n(374),
              o = n(912),
              s = (0, i.createContextKey)('OpenTelemetry Context Key SPAN');
            function u(t) {
              return t.getValue(s) || void 0;
            }
            function l(t, r) {
              return t.setValue(s, r);
            }
            ((r.getSpan = u),
              (r.getActiveSpan = function () {
                return u(o.ContextAPI.getInstance().active());
              }),
              (r.setSpan = l),
              (r.deleteSpan = function (t) {
                return t.deleteValue(s);
              }),
              (r.setSpanContext = function (t, r) {
                return l(t, new a.NonRecordingSpan(r));
              }),
              (r.getSpanContext = function (t) {
                var r;
                return null == (r = u(t)) ? void 0 : r.spanContext();
              }));
          },
          285: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.TraceStateImpl = void 0));
            let i = n(240);
            r.TraceStateImpl = class t {
              constructor(t) {
                ((this._internalState = new Map()), t && this._parse(t));
              }
              set(t, r) {
                let n = this._clone();
                return (n._internalState.has(t) && n._internalState.delete(t), n._internalState.set(t, r), n);
              }
              unset(t) {
                let r = this._clone();
                return (r._internalState.delete(t), r);
              }
              get(t) {
                return this._internalState.get(t);
              }
              serialize() {
                return this._keys()
                  .reduce((t, r) => (t.push(r + '=' + this.get(r)), t), [])
                  .join(',');
              }
              _parse(t) {
                !(t.length > 512) &&
                  ((this._internalState = t
                    .split(',')
                    .reverse()
                    .reduce((t, r) => {
                      let n = r.trim(),
                        a = n.indexOf('=');
                      if (-1 !== a) {
                        let o = n.slice(0, a),
                          s = n.slice(a + 1, r.length);
                        (0, i.validateKey)(o) && (0, i.validateValue)(s) && t.set(o, s);
                      }
                      return t;
                    }, new Map())),
                  this._internalState.size > 32 &&
                    (this._internalState = new Map(
                      Array.from(this._internalState.entries()).reverse().slice(0, 32),
                    )));
              }
              _keys() {
                return Array.from(this._internalState.keys()).reverse();
              }
              _clone() {
                let r = new t();
                return ((r._internalState = new Map(this._internalState)), r);
              }
            };
          },
          240: (t, r) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.validateValue = r.validateKey = void 0));
            let n = '[_0-9a-z-*/]',
              i = `[a-z]${n}{0,255}`,
              a = `[a-z0-9]${n}{0,240}@[a-z]${n}{0,13}`,
              o = RegExp(`^(?:${i}|${a})$`),
              s = /^[ -~]{0,255}[!-~]$/,
              u = /,|=/;
            ((r.validateKey = function (t) {
              return o.test(t);
            }),
              (r.validateValue = function (t) {
                return s.test(t) && !u.test(t);
              }));
          },
          87: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }), (r.createTraceState = void 0));
            let i = n(285);
            r.createTraceState = function (t) {
              return new i.TraceStateImpl(t);
            };
          },
          546: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.INVALID_SPAN_CONTEXT = r.INVALID_TRACEID = r.INVALID_SPANID = void 0));
            let i = n(731);
            ((r.INVALID_SPANID = '0000000000000000'),
              (r.INVALID_TRACEID = '00000000000000000000000000000000'),
              (r.INVALID_SPAN_CONTEXT = {
                traceId: r.INVALID_TRACEID,
                spanId: r.INVALID_SPANID,
                traceFlags: i.TraceFlags.NONE,
              }));
          },
          613: (t, r) => {
            var n;
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.SpanKind = void 0),
              ((n = r.SpanKind || (r.SpanKind = {}))[(n.INTERNAL = 0)] = 'INTERNAL'),
              (n[(n.SERVER = 1)] = 'SERVER'),
              (n[(n.CLIENT = 2)] = 'CLIENT'),
              (n[(n.PRODUCER = 3)] = 'PRODUCER'),
              (n[(n.CONSUMER = 4)] = 'CONSUMER'));
          },
          477: (t, r, n) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.wrapSpanContext = r.isSpanContextValid = r.isValidSpanId = r.isValidTraceId = void 0));
            let i = n(546),
              a = n(374),
              o = /^([0-9a-f]{32})$/i,
              s = /^[0-9a-f]{16}$/i;
            function u(t) {
              return o.test(t) && t !== i.INVALID_TRACEID;
            }
            function l(t) {
              return s.test(t) && t !== i.INVALID_SPANID;
            }
            ((r.isValidTraceId = u),
              (r.isValidSpanId = l),
              (r.isSpanContextValid = function (t) {
                return u(t.traceId) && l(t.spanId);
              }),
              (r.wrapSpanContext = function (t) {
                return new a.NonRecordingSpan(t);
              }));
          },
          854: (t, r) => {
            var n;
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.SpanStatusCode = void 0),
              ((n = r.SpanStatusCode || (r.SpanStatusCode = {}))[(n.UNSET = 0)] = 'UNSET'),
              (n[(n.OK = 1)] = 'OK'),
              (n[(n.ERROR = 2)] = 'ERROR'));
          },
          731: (t, r) => {
            var n;
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.TraceFlags = void 0),
              ((n = r.TraceFlags || (r.TraceFlags = {}))[(n.NONE = 0)] = 'NONE'),
              (n[(n.SAMPLED = 1)] = 'SAMPLED'));
          },
          652: (t, r) => {
            (Object.defineProperty(r, '__esModule', { value: !0 }),
              (r.VERSION = void 0),
              (r.VERSION = '1.6.0'));
          },
        },
        k = {};
      function S(t) {
        var r = k[t];
        if (void 0 !== r) return r.exports;
        var n = (k[t] = { exports: {} }),
          i = !0;
        try {
          (I[t].call(n.exports, n, n.exports, S), (i = !1));
        } finally {
          i && delete k[t];
        }
        return n.exports;
      }
      S.ab =
        '/ROOT/node_modules/.pnpm/next@16.3.7_@playwright+test@1.63.0_@types+node@24.19.0_react-dom@19.3.0_react@19.3.0__react@19.3.0/node_modules/next/dist/compiled/@opentelemetry/api/';
      var O = {};
      (Object.defineProperty(O, '__esModule', { value: !0 }),
        (O.trace =
          O.propagation =
          O.metrics =
          O.diag =
          O.context =
          O.INVALID_SPAN_CONTEXT =
          O.INVALID_TRACEID =
          O.INVALID_SPANID =
          O.isValidSpanId =
          O.isValidTraceId =
          O.isSpanContextValid =
          O.createTraceState =
          O.TraceFlags =
          O.SpanStatusCode =
          O.SpanKind =
          O.SamplingDecision =
          O.ProxyTracerProvider =
          O.ProxyTracer =
          O.defaultTextMapSetter =
          O.defaultTextMapGetter =
          O.ValueType =
          O.createNoopMeter =
          O.DiagLogLevel =
          O.DiagConsoleLogger =
          O.ROOT_CONTEXT =
          O.createContextKey =
          O.baggageEntryMetadataFromString =
            void 0),
        (u = S(504)),
        Object.defineProperty(O, 'baggageEntryMetadataFromString', {
          enumerable: !0,
          get: function () {
            return u.baggageEntryMetadataFromString;
          },
        }),
        (l = S(23)),
        Object.defineProperty(O, 'createContextKey', {
          enumerable: !0,
          get: function () {
            return l.createContextKey;
          },
        }),
        Object.defineProperty(O, 'ROOT_CONTEXT', {
          enumerable: !0,
          get: function () {
            return l.ROOT_CONTEXT;
          },
        }),
        (d = S(83)),
        Object.defineProperty(O, 'DiagConsoleLogger', {
          enumerable: !0,
          get: function () {
            return d.DiagConsoleLogger;
          },
        }),
        (c = S(711)),
        Object.defineProperty(O, 'DiagLogLevel', {
          enumerable: !0,
          get: function () {
            return c.DiagLogLevel;
          },
        }),
        (f = S(440)),
        Object.defineProperty(O, 'createNoopMeter', {
          enumerable: !0,
          get: function () {
            return f.createNoopMeter;
          },
        }),
        (m = S(532)),
        Object.defineProperty(O, 'ValueType', {
          enumerable: !0,
          get: function () {
            return m.ValueType;
          },
        }),
        (p = S(92)),
        Object.defineProperty(O, 'defaultTextMapGetter', {
          enumerable: !0,
          get: function () {
            return p.defaultTextMapGetter;
          },
        }),
        Object.defineProperty(O, 'defaultTextMapSetter', {
          enumerable: !0,
          get: function () {
            return p.defaultTextMapSetter;
          },
        }),
        (v = S(779)),
        Object.defineProperty(O, 'ProxyTracer', {
          enumerable: !0,
          get: function () {
            return v.ProxyTracer;
          },
        }),
        (g = S(498)),
        Object.defineProperty(O, 'ProxyTracerProvider', {
          enumerable: !0,
          get: function () {
            return g.ProxyTracerProvider;
          },
        }),
        (h = S(312)),
        Object.defineProperty(O, 'SamplingDecision', {
          enumerable: !0,
          get: function () {
            return h.SamplingDecision;
          },
        }),
        ($ = S(613)),
        Object.defineProperty(O, 'SpanKind', {
          enumerable: !0,
          get: function () {
            return $.SpanKind;
          },
        }),
        (y = S(854)),
        Object.defineProperty(O, 'SpanStatusCode', {
          enumerable: !0,
          get: function () {
            return y.SpanStatusCode;
          },
        }),
        (_ = S(731)),
        Object.defineProperty(O, 'TraceFlags', {
          enumerable: !0,
          get: function () {
            return _.TraceFlags;
          },
        }),
        (b = S(87)),
        Object.defineProperty(O, 'createTraceState', {
          enumerable: !0,
          get: function () {
            return b.createTraceState;
          },
        }),
        (x = S(477)),
        Object.defineProperty(O, 'isSpanContextValid', {
          enumerable: !0,
          get: function () {
            return x.isSpanContextValid;
          },
        }),
        Object.defineProperty(O, 'isValidTraceId', {
          enumerable: !0,
          get: function () {
            return x.isValidTraceId;
          },
        }),
        Object.defineProperty(O, 'isValidSpanId', {
          enumerable: !0,
          get: function () {
            return x.isValidSpanId;
          },
        }),
        (w = S(546)),
        Object.defineProperty(O, 'INVALID_SPANID', {
          enumerable: !0,
          get: function () {
            return w.INVALID_SPANID;
          },
        }),
        Object.defineProperty(O, 'INVALID_TRACEID', {
          enumerable: !0,
          get: function () {
            return w.INVALID_TRACEID;
          },
        }),
        Object.defineProperty(O, 'INVALID_SPAN_CONTEXT', {
          enumerable: !0,
          get: function () {
            return w.INVALID_SPAN_CONTEXT;
          },
        }),
        (n = S(778)),
        Object.defineProperty(O, 'context', {
          enumerable: !0,
          get: function () {
            return n.context;
          },
        }),
        (i = S(304)),
        Object.defineProperty(O, 'diag', {
          enumerable: !0,
          get: function () {
            return i.diag;
          },
        }),
        (a = S(120)),
        Object.defineProperty(O, 'metrics', {
          enumerable: !0,
          get: function () {
            return a.metrics;
          },
        }),
        (o = S(27)),
        Object.defineProperty(O, 'propagation', {
          enumerable: !0,
          get: function () {
            return o.propagation;
          },
        }),
        (s = S(816)),
        Object.defineProperty(O, 'trace', {
          enumerable: !0,
          get: function () {
            return s.trace;
          },
        }),
        (O.default = {
          context: n.context,
          diag: i.diag,
          metrics: a.metrics,
          propagation: o.propagation,
          trace: s.trace,
        }),
        (r.exports = O));
    })();
  },
  83862,
  (t, r, n) => {
    (() => {
      'use strict';
      'u' > typeof __nccwpck_require__ &&
        (__nccwpck_require__.ab =
          '/ROOT/node_modules/.pnpm/next@16.3.7_@playwright+test@1.63.0_@types+node@24.19.0_react-dom@19.3.0_react@19.3.0__react@19.3.0/node_modules/next/dist/compiled/cookie/');
      var t,
        n,
        i,
        a,
        o = {};
      ((o.parse = function (r, n) {
        if ('string' != typeof r) throw TypeError('argument str must be a string');
        for (var a = {}, o = r.split(i), s = (n || {}).decode || t, u = 0; u < o.length; u++) {
          var l = o[u],
            d = l.indexOf('=');
          if (!(d < 0)) {
            var c = l.substr(0, d).trim(),
              f = l.substr(++d, l.length).trim();
            ('"' == f[0] && (f = f.slice(1, -1)),
              void 0 == a[c] &&
                (a[c] = (function (t, r) {
                  try {
                    return r(t);
                  } catch (r) {
                    return t;
                  }
                })(f, s)));
          }
        }
        return a;
      }),
        (o.serialize = function (t, r, i) {
          var o = i || {},
            s = o.encode || n;
          if ('function' != typeof s) throw TypeError('option encode is invalid');
          if (!a.test(t)) throw TypeError('argument name is invalid');
          var u = s(r);
          if (u && !a.test(u)) throw TypeError('argument val is invalid');
          var l = t + '=' + u;
          if (null != o.maxAge) {
            var d = o.maxAge - 0;
            if (isNaN(d) || !isFinite(d)) throw TypeError('option maxAge is invalid');
            l += '; Max-Age=' + Math.floor(d);
          }
          if (o.domain) {
            if (!a.test(o.domain)) throw TypeError('option domain is invalid');
            l += '; Domain=' + o.domain;
          }
          if (o.path) {
            if (!a.test(o.path)) throw TypeError('option path is invalid');
            l += '; Path=' + o.path;
          }
          if (o.expires) {
            if ('function' != typeof o.expires.toUTCString) throw TypeError('option expires is invalid');
            l += '; Expires=' + o.expires.toUTCString();
          }
          if ((o.httpOnly && (l += '; HttpOnly'), o.secure && (l += '; Secure'), o.sameSite))
            switch ('string' == typeof o.sameSite ? o.sameSite.toLowerCase() : o.sameSite) {
              case !0:
              case 'strict':
                l += '; SameSite=Strict';
                break;
              case 'lax':
                l += '; SameSite=Lax';
                break;
              case 'none':
                l += '; SameSite=None';
                break;
              default:
                throw TypeError('option sameSite is invalid');
            }
          return l;
        }),
        (t = decodeURIComponent),
        (n = encodeURIComponent),
        (i = /; */),
        (a = /^[\u0009\u0020-\u007e\u0080-\u00ff]+$/),
        (r.exports = o));
    })();
  },
  8692,
  83342,
  65215,
  60808,
  88126,
  77481,
  6230,
  22263,
  91854,
  58213,
  53482,
  80692,
  37519,
  67944,
  61091,
  5311,
  (t) => {
    'use strict';
    let r, n, i;
    var a,
      o,
      s,
      u,
      l,
      d,
      c,
      f,
      m,
      p,
      v,
      g,
      h,
      $,
      y,
      _,
      b,
      x,
      w,
      I,
      k =
        (((x = {}).PAGES = 'PAGES'),
        (x.PAGES_API = 'PAGES_API'),
        (x.APP_PAGE = 'APP_PAGE'),
        (x.APP_ROUTE = 'APP_ROUTE'),
        (x.IMAGE = 'IMAGE'),
        x);
    t.s(['RouteKind', 0, k], 8692);
    var S =
        (((a = S || {}).handleRequest = 'BaseServer.handleRequest'),
        (a.run = 'BaseServer.run'),
        (a.pipe = 'BaseServer.pipe'),
        (a.getStaticHTML = 'BaseServer.getStaticHTML'),
        (a.render = 'BaseServer.render'),
        (a.renderToResponseWithComponents = 'BaseServer.renderToResponseWithComponents'),
        (a.renderToResponse = 'BaseServer.renderToResponse'),
        (a.renderToHTML = 'BaseServer.renderToHTML'),
        (a.renderError = 'BaseServer.renderError'),
        (a.renderErrorToResponse = 'BaseServer.renderErrorToResponse'),
        (a.renderErrorToHTML = 'BaseServer.renderErrorToHTML'),
        (a.render404 = 'BaseServer.render404'),
        a),
      O =
        (((o = O || {}).loadDefaultErrorComponents = 'LoadComponents.loadDefaultErrorComponents'),
        (o.loadComponents = 'LoadComponents.loadComponents'),
        o),
      N =
        (((s = N || {}).getRequestHandler = 'NextServer.getRequestHandler'),
        (s.getRequestHandlerWithMetadata = 'NextServer.getRequestHandlerWithMetadata'),
        (s.getServer = 'NextServer.getServer'),
        (s.getServerRequestHandler = 'NextServer.getServerRequestHandler'),
        (s.createServer = 'createServer.createServer'),
        s),
      E =
        (((u = E || {}).compression = 'NextNodeServer.compression'),
        (u.getBuildId = 'NextNodeServer.getBuildId'),
        (u.createComponentTree = 'NextNodeServer.createComponentTree'),
        (u.clientComponentLoading = 'NextNodeServer.clientComponentLoading'),
        (u.getLayoutOrPageModule = 'NextNodeServer.getLayoutOrPageModule'),
        (u.generateStaticRoutes = 'NextNodeServer.generateStaticRoutes'),
        (u.generateFsStaticRoutes = 'NextNodeServer.generateFsStaticRoutes'),
        (u.generatePublicRoutes = 'NextNodeServer.generatePublicRoutes'),
        (u.generateImageRoutes = 'NextNodeServer.generateImageRoutes.route'),
        (u.sendRenderResult = 'NextNodeServer.sendRenderResult'),
        (u.proxyRequest = 'NextNodeServer.proxyRequest'),
        (u.runApi = 'NextNodeServer.runApi'),
        (u.render = 'NextNodeServer.render'),
        (u.renderHTML = 'NextNodeServer.renderHTML'),
        (u.imageOptimizer = 'NextNodeServer.imageOptimizer'),
        (u.getPagePath = 'NextNodeServer.getPagePath'),
        (u.getRoutesManifest = 'NextNodeServer.getRoutesManifest'),
        (u.findPageComponents = 'NextNodeServer.findPageComponents'),
        (u.getFontManifest = 'NextNodeServer.getFontManifest'),
        (u.getServerComponentManifest = 'NextNodeServer.getServerComponentManifest'),
        (u.getRequestHandler = 'NextNodeServer.getRequestHandler'),
        (u.renderToHTML = 'NextNodeServer.renderToHTML'),
        (u.renderError = 'NextNodeServer.renderError'),
        (u.renderErrorToHTML = 'NextNodeServer.renderErrorToHTML'),
        (u.render404 = 'NextNodeServer.render404'),
        (u.startResponse = 'NextNodeServer.startResponse'),
        (u.route = 'route'),
        (u.onProxyReq = 'onProxyReq'),
        (u.apiResolver = 'apiResolver'),
        (u.internalFetch = 'internalFetch'),
        u),
      P = (((l = P || {}).startServer = 'startServer.startServer'), l),
      A =
        (((d = A || {}).getServerSideProps = 'Render.getServerSideProps'),
        (d.getStaticProps = 'Render.getStaticProps'),
        (d.renderToString = 'Render.renderToString'),
        (d.renderDocument = 'Render.renderDocument'),
        (d.createBodyResult = 'Render.createBodyResult'),
        d),
      D =
        (((c = D || {}).renderToString = 'AppRender.renderToString'),
        (c.renderToReadableStream = 'AppRender.renderToReadableStream'),
        (c.getBodyResult = 'AppRender.getBodyResult'),
        (c.fetch = 'AppRender.fetch'),
        (c.waitShellReady = 'AppRender.waitShellReady'),
        (c.renderToNodeFizzStream = 'AppRender.renderToNodeFizzStream'),
        (c.instantInsights = 'AppRender.instantInsights'),
        (c.instantInsightsPrepareValidation = 'AppRender.instantInsights.prepareValidation'),
        (c.instantInsightsRunValidation = 'AppRender.instantInsights.runValidation'),
        c),
      z = (((f = z || {}).executeRoute = 'Router.executeRoute'), f),
      U = (((m = U || {}).runHandler = 'Node.runHandler'), m),
      T = (((p = T || {}).runHandler = 'AppRouteRouteHandlers.runHandler'), p),
      j =
        (((v = j || {}).generateMetadata = 'ResolveMetadata.generateMetadata'),
        (v.generateViewport = 'ResolveMetadata.generateViewport'),
        v),
      R = (((g = R || {}).execute = 'Middleware.execute'), g);
    let C = new Set([
        'Middleware.execute',
        'BaseServer.handleRequest',
        'Render.getServerSideProps',
        'Render.getStaticProps',
        'AppRender.fetch',
        'AppRender.getBodyResult',
        'Render.renderDocument',
        'Node.runHandler',
        'AppRouteRouteHandlers.runHandler',
        'ResolveMetadata.generateMetadata',
        'ResolveMetadata.generateViewport',
        'NextNodeServer.createComponentTree',
        'NextNodeServer.findPageComponents',
        'NextNodeServer.getLayoutOrPageModule',
        'NextNodeServer.startResponse',
        'NextNodeServer.clientComponentLoading',
      ]),
      Z = new Set([
        'NextNodeServer.findPageComponents',
        'NextNodeServer.createComponentTree',
        'NextNodeServer.clientComponentLoading',
      ]);
    (t.s(
      [
        'AppRenderSpan',
        0,
        D,
        'BaseServerSpan',
        0,
        S,
        'LogSpanAllowList',
        0,
        Z,
        'NextNodeServerSpan',
        0,
        E,
        'NextVanillaSpanAllowlist',
        0,
        C,
      ],
      83342,
    ),
      Symbol.for('@next/request-insights-store'));
    Object.defineProperty(
      Error('Invariant: AsyncLocalStorage accessed in runtime where it is not available'),
      '__NEXT_ERROR_CODE',
      { value: 'E504', enumerable: !1, configurable: !0 },
    );
    Symbol.for('@next/request-insights-identity-storage');
    let L = process.env.NEXT_OTEL_PERFORMANCE_PREFIX;
    function M() {}
    Symbol.for('@next/local-span-recorder');
    try {
      r = t.r(70406);
    } catch (n) {
      r = t.r(67175);
    }
    let { context: V, propagation: B, trace: J, SpanStatusCode: F, SpanKind: G, ROOT_CONTEXT: W } = r;
    class K extends Error {
      constructor(t, r) {
        (super(), (this.bubble = t), (this.result = r));
      }
    }
    let q = (t, r) => {
        ('object' == typeof r && null !== r && r instanceof K && r.bubble
          ? t.setAttribute('next.bubble', !0)
          : (r && (t.recordException(r), t.setAttribute('error.type', r.name)),
            t.setStatus({ code: F.ERROR, message: null == r ? void 0 : r.message })),
          t.end());
      },
      H = new Map(),
      X = r.createContextKey('next.rootSpanId'),
      Y = 0,
      Q = {
        set(t, r, n) {
          t.push({ key: r, value: n });
        },
      },
      ee =
        ((i = new (class t {
          getTracerInstance() {
            return J.getTracer('next.js', '0.0.1');
          }
          isOpenTelemetryEnabled() {
            var t, r;
            let n = J.getSpan(V.active());
            if (null == n ? void 0 : n.isRecording()) return !0;
            let i = J.getTracerProvider();
            return (
              !('getDelegate' in i) ||
              (null == i.getDelegate || null == (r = i.getDelegate.call(i)) || null == (t = r.constructor)
                ? void 0
                : t.name) !== 'NoopTracerProvider'
            );
          }
          getContext() {
            return V;
          }
          getTracePropagationData() {
            let t = V.active(),
              r = [];
            return (B.inject(t, r, Q), r);
          }
          getActiveScopeSpan() {
            let t = M(),
              r = null == t ? void 0 : t.getActiveLocalSpan();
            return r && (null == t ? void 0 : t.isOpenTelemetryIsolatedSpan(r)) ? r : J.getSpan(V.active());
          }
          runWithDetachedContext(t) {
            return L || this.isOpenTelemetryEnabled() ? V.with(W, t) : t();
          }
          withPropagatedContext(t, r, n, i = !1) {
            let a = V.active();
            if (!L && !this.isOpenTelemetryEnabled() && !J.getSpanContext(a)) return r();
            if (i) {
              let i = B.extract(W, t, n);
              if (J.getSpanContext(i)) return V.with(i, r);
              let o = B.extract(a, t, n);
              return V.with(o, r);
            }
            if (J.getSpanContext(a)) return r();
            let o = B.extract(a, t, n);
            return V.with(o, r);
          }
          trace(...t) {
            let [r, n, i] = t,
              a = !!L || this.isOpenTelemetryEnabled(),
              o = M(),
              s = (null == o ? void 0 : o.isLocalSpanRecordingEnabled()) ?? !1;
            if (!a && !s) return 'function' == typeof n ? n() : i();
            let { fn: u, options: l } =
                'function' == typeof n ? { fn: n, options: {} } : { fn: i, options: { ...n } },
              d = l.spanName ?? r,
              c = l.parentSpan ?? this.getActiveScopeSpan(),
              f = c && (null == o ? void 0 : o.isOpenTelemetryIsolatedSpan(c)) ? c : void 0,
              m = !f && (C.has(r) || '1' === process.env.NEXT_OTEL_VERBOSE);
            if (!(m || (null == o ? void 0 : o.isRequestInsightsEnabled())) || l.hideSpan) return u();
            let p = f ? V.active() : this.getSpanContext(c);
            p || (p = (null == V ? void 0 : V.active()) ?? W);
            let v = p.getValue(X),
              g = 'number' != typeof v || !H.has(v),
              h = Y++;
            return (
              (l.attributes = {
                'next.span_category': 'nextjs',
                'next.span_name': d,
                'next.span_type': r,
                ...l.attributes,
              }),
              V.with(p.setValue(X, h), () =>
                this.runWithActiveSpan(d, l, p, a && m, s, f, (t) => {
                  let n;
                  L &&
                    r &&
                    Z.has(r) &&
                    (n =
                      'performance' in globalThis && 'measure' in performance
                        ? globalThis.performance.now()
                        : void 0);
                  let i = !1,
                    a = () => {
                      !i &&
                        ((i = !0),
                        H.delete(h),
                        n &&
                          performance.measure(
                            `${L}:next-${(r.split('.').pop() || '').replace(/[A-Z]/g, (t) => '-' + t.toLowerCase())}`,
                            { start: n, end: performance.now() },
                          ));
                    };
                  if ((g && H.set(h, new Map(Object.entries(l.attributes ?? {}))), u.length > 1))
                    try {
                      return u(t, (r) => {
                        r ? q(t, r) : t.end();
                      });
                    } catch (r) {
                      throw (q(t, r), r);
                    } finally {
                      a();
                    }
                  try {
                    let r = u(t);
                    if (null !== r && 'object' == typeof r && 'then' in r && 'function' == typeof r.then)
                      return r
                        .then((r) => (t.end(), r))
                        .catch((r) => {
                          throw (q(t, r), r);
                        })
                        .finally(a);
                    return (t.end(), a(), r);
                  } catch (r) {
                    throw (q(t, r), a(), r);
                  }
                }),
              )
            );
          }
          runWithActiveSpan(t, r, n, i, a, o, s) {
            if (i)
              return this.getTracerInstance().startActiveSpan(t, r, (i) =>
                s(a ? this.createLocalRecordingSpan(t, r, n, i, o) : i),
              );
            let u = this.createLocalRecordingSpan(t, r, n, void 0, o),
              l = M();
            return l.withLocalSpan(u, () =>
              l.isOpenTelemetryIsolatedSpan(u) ? s(u) : V.with(J.setSpan(V.active(), u), s, void 0, u),
            );
          }
          createLocalRecordingSpan(t, r, n, i, a) {
            let o = (null == a ? void 0 : a.spanContext()) ?? J.getSpanContext(n),
              s = null == i ? void 0 : i.spanContext();
            return M().createLocalSpan({
              name: t,
              attributes: r.attributes,
              links: r.links,
              startTime: r.startTime,
              delegateSpan: i,
              traceId: (null == s ? void 0 : s.traceId) ?? (null == o ? void 0 : o.traceId),
              spanId: null == s ? void 0 : s.spanId,
              parentSpanId: null == o ? void 0 : o.spanId,
              isolateOpenTelemetry: void 0 !== a,
            });
          }
          wrap(...t) {
            let r = this,
              [n, i, a] = 3 === t.length ? t : [t[0], {}, t[1]];
            return C.has(n) || '1' === process.env.NEXT_OTEL_VERBOSE
              ? function () {
                  let t = i;
                  'function' == typeof t && 'function' == typeof a && (t = t.apply(this, arguments));
                  let o = arguments.length - 1,
                    s = arguments[o];
                  if ('function' != typeof s) return r.trace(n, t, () => a.apply(this, arguments));
                  {
                    let i = r.getContext().bind(V.active(), s);
                    return r.trace(
                      n,
                      t,
                      (t, r) => (
                        (arguments[o] = function (t) {
                          return (null == r || r(t), i.apply(this, arguments));
                        }),
                        a.apply(this, arguments)
                      ),
                    );
                  }
                }
              : a;
          }
          startSpan(...t) {
            let [r, n] = t,
              i = n
                ? { ...n, attributes: { 'next.span_category': 'nextjs', ...n.attributes } }
                : { attributes: { 'next.span_category': 'nextjs' } },
              a = M(),
              o = i.parentSpan ?? this.getActiveScopeSpan(),
              s = o && (null == a ? void 0 : a.isOpenTelemetryIsolatedSpan(o)) ? o : void 0,
              u = (s ? void 0 : this.getSpanContext(o)) ?? V.active();
            if (!(null == a ? void 0 : a.isLocalSpanRecordingEnabled()))
              return this.getTracerInstance().startSpan(r, i, u);
            let l =
              !s && this.isOpenTelemetryEnabled() ? this.getTracerInstance().startSpan(r, i, u) : void 0;
            return this.createLocalRecordingSpan(r, i, u, l, s);
          }
          getSpanContext(t) {
            return t ? J.setSpan(V.active(), t) : void 0;
          }
          getRootSpanAttributes() {
            let t = V.active().getValue(X);
            return H.get(t);
          }
          setRootSpanAttribute(t, r) {
            let n = V.active().getValue(X),
              i = H.get(n);
            i && !i.has(t) && i.set(t, r);
          }
          withSpan(t, r) {
            let n = M();
            return (null == n ? void 0 : n.isLocalRecordingSpan(t))
              ? n.withLocalSpan(t, () =>
                  n.isOpenTelemetryIsolatedSpan(t) ? r() : V.with(J.setSpan(V.active(), t), r),
                )
              : V.with(J.setSpan(V.active(), t), r);
          }
        })()),
        () => i);
    t.s(['SpanKind', 0, G, 'SpanStatusCode', 0, F, 'getTracer', 0, ee], 65215);
    let et = {
      shared: 'shared',
      reactServerComponents: 'rsc',
      serverSideRendering: 'ssr',
      actionBrowser: 'action-browser',
      apiNode: 'api-node',
      apiEdge: 'api-edge',
      middleware: 'middleware',
      instrument: 'instrument',
      edgeAsset: 'edge-asset',
      appPagesBrowser: 'app-pages-browser',
      pagesDirBrowser: 'pages-dir-browser',
      pagesDirEdge: 'pages-dir-edge',
      pagesDirNode: 'pages-dir-node',
    };
    (et.reactServerComponents,
      et.actionBrowser,
      et.reactServerComponents,
      et.actionBrowser,
      et.instrument,
      et.middleware,
      et.apiNode,
      et.apiEdge,
      et.serverSideRendering,
      et.appPagesBrowser,
      et.reactServerComponents,
      et.actionBrowser,
      et.serverSideRendering,
      et.appPagesBrowser,
      et.shared,
      et.instrument,
      et.middleware,
      et.reactServerComponents,
      et.serverSideRendering,
      et.appPagesBrowser,
      et.actionBrowser,
      t.s(
        [
          'CACHE_ONE_YEAR_SECONDS',
          0,
          31536e3,
          'HTML_CONTENT_TYPE_HEADER',
          0,
          'text/html; charset=utf-8',
          'INFINITE_CACHE',
          0,
          0xfffffffe,
          'NEXT_CACHE_TAGS_HEADER',
          0,
          'x-next-cache-tags',
          'NEXT_CACHE_TAG_MAX_ITEMS',
          0,
          128,
          'NEXT_CACHE_TAG_MAX_LENGTH',
          0,
          256,
        ],
        60808,
      ));
    var er = t.i(89216);
    class en extends Error {
      constructor(t) {
        (super(`Dynamic server usage: ${t}`), (this.description = t), (this.digest = 'DYNAMIC_SERVER_USAGE'));
      }
    }
    class ei extends Error {
      constructor(...t) {
        (super(...t), (this.code = 'NEXT_STATIC_GEN_BAILOUT'));
      }
    }
    var ea = t.i(32319),
      eo = t.i(56704);
    class es extends Error {
      constructor(t, r) {
        (super(`Invariant: ${t.endsWith('.') ? t : t + '.'} This is a bug in Next.js.`, r),
          Object.defineProperty(this, '__NEXT_ERROR_CODE', {
            value: 'E1179',
            enumerable: !1,
            configurable: !0,
          }),
          (this.name = 'InvariantError'));
      }
    }
    var eu =
      (((h = {})[(h.Before = 1)] = 'Before'),
      (h[(h.ShellStatic = 11)] = 'ShellStatic'),
      (h[(h.Static = 13)] = 'Static'),
      (h[(h.ShellRuntime = 21)] = 'ShellRuntime'),
      (h[(h.Runtime = 23)] = 'Runtime'),
      (h[(h.Dynamic = 30)] = 'Dynamic'),
      (h[(h.Abandoned = 40)] = 'Abandoned'),
      h);
    t.i(59043);
    class el extends Error {
      constructor(t, r) {
        (super(
          `During prerendering, ${r} rejects when the prerender is complete. Typically these errors are handled by React but if you move ${r} to a different context by using \`setTimeout\`, \`after\`, or similar functions you may observe this error and you should handle it in that context. This occurred at route "${t}".`,
        ),
          (this.route = t),
          (this.expression = r),
          (this.digest = 'HANGING_PROMISE_REJECTION'));
      }
    }
    let ed = new WeakMap();
    function ec(t, r, n) {
      var i = t,
        a = new el(r, n);
      if (i.aborted) return Promise.reject(a);
      {
        let t = new Promise((t, r) => {
          let n = r.bind(null, a),
            o = ed.get(i);
          if (o) o.push(n);
          else {
            let t = [n];
            (ed.set(i, t),
              i.addEventListener(
                'abort',
                () => {
                  for (let r = 0; r < t.length; r++) t[r]();
                },
                { once: !0 },
              ));
          }
        });
        return (t.catch(ef), t);
      }
    }
    function ef() {}
    (eu.ShellRuntime, eu.Static, eu.Runtime);
    let em = 'function' == typeof er.default.unstable_postpone;
    function ep(t, r, n) {
      if (r)
        switch (r.type) {
          case 'cache':
          case 'unstable-cache':
          case 'private-cache':
            return;
        }
      if (!t.forceDynamic && !t.forceStatic) {
        if (t.dynamicShouldError)
          throw Object.defineProperty(
            new ei(
              `Route ${t.route} with \`dynamic = "error"\` couldn't be rendered statically because it used \`${n}\`. See more info here: https://nextjs.org/docs/app/building-your-application/rendering/static-and-dynamic#dynamic-rendering`,
            ),
            '__NEXT_ERROR_CODE',
            { value: 'E553', enumerable: !1, configurable: !0 },
          );
        if (r)
          switch (r.type) {
            case 'prerender-ppr':
              var i, a, o;
              return (
                (i = t.route),
                (a = n),
                (o = r.dynamicTracking),
                void ((function () {
                  if (!em)
                    throw Object.defineProperty(
                      Error(
                        'Invariant: React.unstable_postpone is not defined. This suggests the wrong version of React was loaded. This is a bug in Next.js',
                      ),
                      '__NEXT_ERROR_CODE',
                      { value: 'E224', enumerable: !1, configurable: !0 },
                    );
                })(),
                o &&
                  o.dynamicAccesses.push({
                    stack: o.isDebugDynamicAccesses ? Error().stack : void 0,
                    expression: a,
                  }),
                er.default.unstable_postpone(ev(i, a)))
              );
            case 'prerender-legacy':
              r.revalidate = 0;
              let s = Object.defineProperty(
                new en(
                  `Route ${t.route} couldn't be rendered statically because it used ${n}. See more info here: https://nextjs.org/docs/messages/dynamic-server-error`,
                ),
                '__NEXT_ERROR_CODE',
                { value: 'E550', enumerable: !1, configurable: !0 },
              );
              throw ((t.dynamicUsageDescription = n), (t.dynamicUsageStack = s.stack), s);
          }
      }
    }
    function ev(t, r) {
      return `Route ${t} needs to bail out of prerendering at this point because it used ${r}. React throws this special object to indicate where. It should not be caught by your own try/catch. Learn more: https://nextjs.org/docs/messages/ppr-caught-error`;
    }
    if (
      !1 ===
      (($ = ev('%%%', '^^^')).includes('needs to bail out of prerendering at this point because it used') &&
        $.includes('Learn more: https://nextjs.org/docs/messages/ppr-caught-error'))
    )
      throw Object.defineProperty(
        Error('Invariant: isDynamicPostpone misidentified a postpone reason. This is a bug in Next.js'),
        '__NEXT_ERROR_CODE',
        { value: 'E296', enumerable: !1, configurable: !0 },
      );
    (RegExp(
      '\\n\\s+at Suspense \\(<anonymous>\\)(?:(?!\\n\\s+at (?:body|div|main|section|article|aside|header|footer|nav|form|p|span|h1|h2|h3|h4|h5|h6) \\(<anonymous>\\))[\\s\\S])*?\\n\\s+at __next_root_layout_boundary__ \\([^\\n]*\\)',
    ),
      RegExp('\\n\\s+at __next_metadata_boundary__[\\n\\s]'),
      RegExp('\\n\\s+at __next_viewport_boundary__[\\n\\s]'),
      RegExp('\\n\\s+at __next_outlet_boundary__[\\n\\s]'),
      RegExp('\\n\\s+at __next_instant_validation_boundary__[\\n\\s]'),
      RegExp('\\n\\s+at __next_instant_slot_(\\d+)__[\\n\\s]'));
    let eg = () => {};
    function eh(t) {
      if (!t.body) return [t, t];
      let [r, i] = t.body.tee(),
        a = new Response(r, { status: t.status, statusText: t.statusText, headers: t.headers });
      Object.defineProperty(a, 'url', { value: t.url, configurable: !0, enumerable: !0, writable: !1 });
      let o = new Response(i, { status: t.status, statusText: t.statusText, headers: t.headers });
      return (
        Object.defineProperty(o, 'url', { value: t.url, configurable: !0, enumerable: !0, writable: !1 }),
        n && (a.body && n.register(a, new WeakRef(a.body)), o.body && n.register(o, new WeakRef(o.body))),
        [a, o]
      );
    }
    globalThis.FinalizationRegistry &&
      (n = new FinalizationRegistry((t) => {
        let r = t.deref();
        r && !r.locked && r.cancel('Response object has been garbage collected').then(eg);
      }));
    let e$ = new Set(['traceparent', 'tracestate']);
    class ey {
      constructor() {
        let t, r;
        ((this.promise = new Promise((n, i) => {
          ((t = n), (r = i));
        })),
          (this.resolve = t),
          (this.reject = r));
      }
    }
    class e_ {
      constructor(t, r, n) {
        ((this.prev = null), (this.next = null), (this.key = t), (this.data = r), (this.size = n));
      }
    }
    class eb {
      constructor() {
        ((this.prev = null), (this.next = null));
      }
    }
    class ex {
      constructor(t, r, n) {
        ((this.cache = new Map()),
          (this.totalSize = 0),
          (this.maxSize = t),
          (this.calculateSize = r),
          (this.onEvict = n),
          (this.head = new eb()),
          (this.tail = new eb()),
          (this.head.next = this.tail),
          (this.tail.prev = this.head));
      }
      addToHead(t) {
        ((t.prev = this.head), (t.next = this.head.next), (this.head.next.prev = t), (this.head.next = t));
      }
      removeNode(t) {
        ((t.prev.next = t.next), (t.next.prev = t.prev));
      }
      moveToHead(t) {
        (this.removeNode(t), this.addToHead(t));
      }
      removeTail() {
        let t = this.tail.prev;
        return (this.removeNode(t), t);
      }
      set(t, r) {
        let n = (null == this.calculateSize ? void 0 : this.calculateSize.call(this, r, t)) ?? 1;
        if (n <= 0)
          throw Object.defineProperty(
            Error(
              `LRUCache: calculateSize returned ${n}, but size must be > 0. Items with size 0 would never be evicted, causing unbounded cache growth.`,
            ),
            '__NEXT_ERROR_CODE',
            { value: 'E1045', enumerable: !1, configurable: !0 },
          );
        if (n > this.maxSize) return (console.warn('Single item size exceeds maxSize'), !1);
        let i = this.cache.get(t);
        if (i)
          ((i.data = r), (this.totalSize = this.totalSize - i.size + n), (i.size = n), this.moveToHead(i));
        else {
          let i = new e_(t, r, n);
          (this.cache.set(t, i), this.addToHead(i), (this.totalSize += n));
        }
        for (; this.totalSize > this.maxSize && this.cache.size > 0;) {
          let t = this.removeTail();
          (this.cache.delete(t.key),
            (this.totalSize -= t.size),
            null == this.onEvict || this.onEvict.call(this, t.key, t.data));
        }
        return !0;
      }
      has(t) {
        return this.cache.has(t);
      }
      get(t) {
        let r = this.cache.get(t);
        if (r) return (this.moveToHead(r), r.data);
      }
      *[Symbol.iterator]() {
        let t = this.head.next;
        for (; t && t !== this.tail;) {
          let r = t;
          (yield [r.key, r.data], (t = t.next));
        }
      }
      remove(t) {
        let r = this.cache.get(t);
        r && (this.removeNode(r), this.cache.delete(t), (this.totalSize -= r.size));
      }
      get size() {
        return this.cache.size;
      }
      get currentSize() {
        return this.totalSize;
      }
    }
    let { env: ew, stdout: eI } = (null == (w = globalThis) ? void 0 : w.process) ?? {},
      ek =
        ew &&
        !ew.NO_COLOR &&
        (ew.FORCE_COLOR || ((null == eI ? void 0 : eI.isTTY) && !ew.CI && 'dumb' !== ew.TERM)),
      eS = (t, r, n, i) => {
        let a = t.substring(0, i) + n,
          o = t.substring(i + r.length),
          s = o.indexOf(r);
        return ~s ? a + eS(o, r, n, s) : a + o;
      },
      eO = (t, r, n = t) =>
        ek
          ? (i) => {
              let a = '' + i,
                o = a.indexOf(r, t.length);
              return ~o ? t + eS(a, r, n, o) + r : t + a + r;
            }
          : String,
      eN = eO('\x1b[1m', '\x1b[22m', '\x1b[22m\x1b[1m');
    (eO('\x1b[2m', '\x1b[22m', '\x1b[22m\x1b[2m'),
      eO('\x1b[3m', '\x1b[23m'),
      eO('\x1b[4m', '\x1b[24m'),
      eO('\x1b[7m', '\x1b[27m'),
      eO('\x1b[8m', '\x1b[28m'),
      eO('\x1b[9m', '\x1b[29m'),
      eO('\x1b[30m', '\x1b[39m'));
    let eE = eO('\x1b[31m', '\x1b[39m'),
      eP = eO('\x1b[32m', '\x1b[39m'),
      eA = eO('\x1b[33m', '\x1b[39m');
    eO('\x1b[34m', '\x1b[39m');
    let eD = eO('\x1b[35m', '\x1b[39m');
    (eO('\x1b[38;2;173;127;168m', '\x1b[39m'), eO('\x1b[36m', '\x1b[39m'));
    let ez = eO('\x1b[37m', '\x1b[39m');
    (eO('\x1b[90m', '\x1b[39m'),
      eO('\x1b[40m', '\x1b[49m'),
      eO('\x1b[41m', '\x1b[49m'),
      eO('\x1b[42m', '\x1b[49m'),
      eO('\x1b[43m', '\x1b[49m'),
      eO('\x1b[44m', '\x1b[49m'),
      eO('\x1b[45m', '\x1b[49m'),
      eO('\x1b[46m', '\x1b[49m'),
      eO('\x1b[47m', '\x1b[49m'),
      ez(eN('○')),
      eE(eN('⨯')),
      eA(eN('⚠')),
      ez(eN(' ')),
      eP(eN('✓')),
      eD(eN('»')),
      new ex(1e4, (t) => t.length),
      new ex(1e4, (t) => t.length));
    var eU =
        (((y = {}).APP_PAGE = 'APP_PAGE'),
        (y.APP_ROUTE = 'APP_ROUTE'),
        (y.PAGES = 'PAGES'),
        (y.FETCH = 'FETCH'),
        (y.REDIRECT = 'REDIRECT'),
        (y.IMAGE = 'IMAGE'),
        y),
      eT =
        (((_ = {}).APP_PAGE = 'APP_PAGE'),
        (_.APP_ROUTE = 'APP_ROUTE'),
        (_.PAGES = 'PAGES'),
        (_.FETCH = 'FETCH'),
        (_.IMAGE = 'IMAGE'),
        _);
    function ej() {}
    (t.s(['CachedRouteKind', 0, eU, 'IncrementalCacheKind', 0, eT], 88126), new TextEncoder());
    let eR = new TextEncoder();
    function eC(t) {
      return new ReadableStream({
        start(r) {
          (r.enqueue(eR.encode(t)), r.close());
        },
      });
    }
    function eZ(t) {
      return new ReadableStream({
        start(r) {
          (r.enqueue(t), r.close());
        },
      });
    }
    async function eL(t, r) {
      let n = new TextDecoder('utf-8', { fatal: !0 }),
        i = '';
      for await (let a of t) {
        if (null == r ? void 0 : r.aborted) return i;
        i += n.decode(a, { stream: !0 });
      }
      return i + n.decode();
    }
    let eM = Symbol.for('NextInternalRequestMeta');
    function eV(t, r) {
      let n = t[eM] || {};
      return 'string' == typeof r ? n[r] : n;
    }
    function eB(t, r) {
      return ((t[eM] = r), r);
    }
    function eJ(t) {
      let r = new Headers();
      for (let [n, i] of Object.entries(t))
        for (let t of Array.isArray(i) ? i : [i])
          void 0 !== t && ('number' == typeof t && (t = t.toString()), r.append(n, t));
      return r;
    }
    function eF(t) {
      var r,
        n,
        i,
        a,
        o,
        s = [],
        u = 0;
      function l() {
        for (; u < t.length && /\s/.test(t.charAt(u));) u += 1;
        return u < t.length;
      }
      for (; u < t.length;) {
        for (r = u, o = !1; l();)
          if (',' === (n = t.charAt(u))) {
            for (
              i = u, u += 1, l(), a = u;
              u < t.length && '=' !== (n = t.charAt(u)) && ';' !== n && ',' !== n;
            )
              u += 1;
            u < t.length && '=' === t.charAt(u)
              ? ((o = !0), (u = a), s.push(t.substring(r, i)), (r = u))
              : (u = i + 1);
          } else u += 1;
        (!o || u >= t.length) && s.push(t.substring(r, t.length));
      }
      return s;
    }
    function eG(t) {
      let r = {},
        n = [];
      if (t)
        for (let [i, a] of t.entries())
          'set-cookie' === i.toLowerCase()
            ? (n.push(...eF(a)), (r[i] = 1 === n.length ? n[0] : n))
            : (r[i] = a);
      return r;
    }
    function eW(t) {
      try {
        return String(new URL(String(t)));
      } catch (r) {
        throw Object.defineProperty(
          Error(
            `URL is malformed "${String(t)}". Please use only absolute URLs - https://nextjs.org/docs/messages/middleware-relative-urls`,
            { cause: r },
          ),
          '__NEXT_ERROR_CODE',
          { value: 'E61', enumerable: !1, configurable: !0 },
        );
      }
    }
    function eK(t) {
      return 47 === t.charCodeAt(t.length - 1) && t.length > 1 ? t.slice(0, -1) : t;
    }
    function eq(t) {
      let r = t.indexOf('#'),
        n = t.indexOf('?'),
        i = n > -1 && (r < 0 || n < r);
      return i || r > -1
        ? {
            pathname: t.substring(0, i ? n : r),
            query: i ? t.substring(n, r > -1 ? r : void 0) : '',
            hash: r > -1 ? t.slice(r) : '',
          }
        : { pathname: t, query: '', hash: '' };
    }
    function eH(t, r) {
      if (!t.startsWith('/') || !r) return t;
      let { pathname: n, query: i, hash: a } = eq(t);
      return `${r}${n}${i}${a}`;
    }
    function eX(t, r) {
      if (!t.startsWith('/') || !r) return t;
      let { pathname: n, query: i, hash: a } = eq(t);
      return `${n}${r}${i}${a}`;
    }
    function eY(t, r) {
      if ('string' != typeof t) return !1;
      let { pathname: n } = eq(t);
      return n === r || n.startsWith(r + '/');
    }
    (t.s(
      [
        'NEXT_REQUEST_META',
        0,
        eM,
        'addRequestMeta',
        0,
        function (t, r, n) {
          let i = eV(t);
          return ((i[r] = n), eB(t, i));
        },
        'getRequestMeta',
        0,
        eV,
        'setRequestMeta',
        0,
        eB,
      ],
      77481,
    ),
      t.s(
        [
          'fromNodeOutgoingHttpHeaders',
          0,
          eJ,
          'splitCookiesString',
          0,
          eF,
          'toNodeOutgoingHttpHeaders',
          0,
          eG,
          'validateURL',
          0,
          eW,
        ],
        6230,
      ));
    let eQ = new WeakMap();
    function e0(t, r) {
      let n;
      if (!r) return { pathname: t };
      let i = eQ.get(r);
      i || ((i = r.map((t) => t.toLowerCase())), eQ.set(r, i));
      let a = t.split('/', 2);
      if (!a[1]) return { pathname: t };
      let o = a[1].toLowerCase(),
        s = i.indexOf(o);
      return s < 0
        ? { pathname: t }
        : ((n = r[s]), { pathname: (t = t.slice(n.length + 1) || '/'), detectedLocale: n });
    }
    let e4 = /^(?:127(?:\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)){3}|\[::1\]|localhost)$/;
    function e1(t, r) {
      let n = new URL(String(t), r && String(r));
      return (e4.test(n.hostname) && (n.hostname = 'localhost'), n);
    }
    let e6 = Symbol('NextURLInternal');
    class e2 {
      constructor(t, r, n) {
        let i, a;
        (('object' == typeof r && 'pathname' in r) || 'string' == typeof r
          ? ((i = r), (a = n || {}))
          : (a = n || r || {}),
          (this[e6] = { url: e1(t, i ?? a.base), options: a, basePath: '' }),
          this.analyze());
      }
      analyze() {
        var t, r, n, i, a;
        let o = (function (t, r) {
            let { basePath: n, i18n: i, trailingSlash: a } = r.nextConfig ?? {},
              o = { pathname: t, trailingSlash: '/' !== t ? t.endsWith('/') : a };
            n &&
              eY(o.pathname, n) &&
              ((o.pathname = (function (t, r) {
                if (!eY(t, r)) return t;
                let n = t.slice(r.length);
                return n.startsWith('/') ? n : `/${n}`;
              })(o.pathname, n)),
              (o.basePath = n));
            let s = o.pathname;
            if (o.pathname.startsWith('/_next/data/') && o.pathname.endsWith('.json')) {
              let t = o.pathname
                .replace(/^\/_next\/data\//, '')
                .replace(/\.json$/, '')
                .split('/');
              ((o.buildId = t[0]),
                (s = 'index' !== t[1] ? `/${t.slice(1).join('/')}` : '/'),
                !0 === r.parseData && (o.pathname = s));
            }
            if (i) {
              let t = r.i18nProvider ? r.i18nProvider.analyze(o.pathname) : e0(o.pathname, i.locales);
              ((o.locale = t.detectedLocale),
                (o.pathname = t.pathname ?? o.pathname),
                !t.detectedLocale &&
                  o.buildId &&
                  (t = r.i18nProvider ? r.i18nProvider.analyze(s) : e0(s, i.locales)).detectedLocale &&
                  (o.locale = t.detectedLocale));
            }
            return o;
          })(this[e6].url.pathname, {
            nextConfig: this[e6].options.nextConfig,
            parseData: !0,
            i18nProvider: this[e6].options.i18nProvider,
          }),
          s = (function (t, r) {
            let n;
            if (r?.host && !Array.isArray(r.host)) n = r.host.toString().split(':', 1)[0];
            else {
              if (!t.hostname) return;
              n = t.hostname;
            }
            return n.toLowerCase();
          })(this[e6].url, this[e6].options.headers);
        this[e6].domainLocale = this[e6].options.i18nProvider
          ? this[e6].options.i18nProvider.detectDomainLocale(s)
          : (function (t, r, n) {
              if (t) {
                for (let i of (n && (n = n.toLowerCase()), t))
                  if (
                    r === i.domain?.split(':', 1)[0].toLowerCase() ||
                    n === i.defaultLocale.toLowerCase() ||
                    i.locales?.some((t) => t.toLowerCase() === n)
                  )
                    return i;
              }
            })(null == (r = this[e6].options.nextConfig) || null == (t = r.i18n) ? void 0 : t.domains, s);
        let u =
          (null == (n = this[e6].domainLocale) ? void 0 : n.defaultLocale) ||
          (null == (a = this[e6].options.nextConfig) || null == (i = a.i18n) ? void 0 : i.defaultLocale);
        ((this[e6].url.pathname = o.pathname),
          (this[e6].defaultLocale = u),
          (this[e6].basePath = o.basePath ?? ''),
          (this[e6].buildId = o.buildId),
          (this[e6].locale = o.locale ?? u),
          (this[e6].trailingSlash = o.trailingSlash));
      }
      formatPathname() {
        var t;
        let r;
        return (
          (r = (function (t, r, n, i) {
            if (!r || r === n) return t;
            let a = t.toLowerCase();
            return !i && (eY(a, '/api') || eY(a, `/${r.toLowerCase()}`)) ? t : eH(t, `/${r}`);
          })(
            (t = {
              basePath: this[e6].basePath,
              buildId: this[e6].buildId,
              defaultLocale: this[e6].options.forceLocale ? void 0 : this[e6].defaultLocale,
              locale: this[e6].locale,
              pathname: this[e6].url.pathname,
              trailingSlash: this[e6].trailingSlash,
            }).pathname,
            t.locale,
            t.buildId ? void 0 : t.defaultLocale,
            t.ignorePrefix,
          )),
          (t.buildId || !t.trailingSlash) && (r = eK(r)),
          t.buildId &&
            (r = eX(eH(r, `/_next/data/${t.buildId}`), '/' === t.pathname ? 'index.json' : '.json')),
          (r = eH(r, t.basePath)),
          !t.buildId && t.trailingSlash ? (r.endsWith('/') ? r : eX(r, '/')) : eK(r)
        );
      }
      formatSearch() {
        return this[e6].url.search;
      }
      get buildId() {
        return this[e6].buildId;
      }
      set buildId(t) {
        this[e6].buildId = t;
      }
      get locale() {
        return this[e6].locale ?? '';
      }
      set locale(t) {
        var r, n;
        if (
          !this[e6].locale ||
          !(null == (n = this[e6].options.nextConfig) || null == (r = n.i18n)
            ? void 0
            : r.locales.includes(t))
        )
          throw Object.defineProperty(
            TypeError(`The NextURL configuration includes no locale "${t}"`),
            '__NEXT_ERROR_CODE',
            { value: 'E597', enumerable: !1, configurable: !0 },
          );
        this[e6].locale = t;
      }
      get defaultLocale() {
        return this[e6].defaultLocale;
      }
      get domainLocale() {
        return this[e6].domainLocale;
      }
      get searchParams() {
        return this[e6].url.searchParams;
      }
      get host() {
        return this[e6].url.host;
      }
      set host(t) {
        this[e6].url.host = t;
      }
      get hostname() {
        return this[e6].url.hostname;
      }
      set hostname(t) {
        this[e6].url.hostname = t;
      }
      get port() {
        return this[e6].url.port;
      }
      set port(t) {
        this[e6].url.port = t;
      }
      get protocol() {
        return this[e6].url.protocol;
      }
      set protocol(t) {
        this[e6].url.protocol = t;
      }
      get href() {
        let t = this.formatPathname(),
          r = this.formatSearch();
        return `${this.protocol}//${this.host}${t}${r}${this.hash}`;
      }
      set href(t) {
        ((this[e6].url = e1(t)), this.analyze());
      }
      get origin() {
        return this[e6].url.origin;
      }
      get pathname() {
        return this[e6].url.pathname;
      }
      set pathname(t) {
        this[e6].url.pathname = t;
      }
      get hash() {
        return this[e6].url.hash;
      }
      set hash(t) {
        this[e6].url.hash = t;
      }
      get search() {
        return this[e6].url.search;
      }
      set search(t) {
        this[e6].url.search = t;
      }
      get password() {
        return this[e6].url.password;
      }
      set password(t) {
        this[e6].url.password = t;
      }
      get username() {
        return this[e6].url.username;
      }
      set username(t) {
        this[e6].url.username = t;
      }
      get basePath() {
        return this[e6].basePath;
      }
      set basePath(t) {
        this[e6].basePath = t.startsWith('/') ? t : `/${t}`;
      }
      toString() {
        return this.href;
      }
      toJSON() {
        return this.href;
      }
      [Symbol.for('edge-runtime.inspect.custom')]() {
        return {
          href: this.href,
          origin: this.origin,
          protocol: this.protocol,
          username: this.username,
          password: this.password,
          host: this.host,
          hostname: this.hostname,
          port: this.port,
          pathname: this.pathname,
          search: this.search,
          searchParams: this.searchParams,
          hash: this.hash,
        };
      }
      clone() {
        return new e2(String(this), this[e6].options);
      }
    }
    class e9 extends Error {
      constructor() {
        (super(
          'The request.page has been deprecated in favour of `URLPattern`.\n  Read more: https://nextjs.org/docs/messages/middleware-request-page\n  ',
        ),
          Object.defineProperty(this, '__NEXT_ERROR_CODE', {
            value: 'E1178',
            enumerable: !1,
            configurable: !0,
          }));
      }
    }
    class e3 extends Error {
      constructor() {
        (super(
          'The request.ua has been removed in favour of `userAgent` function.\n  Read more: https://nextjs.org/docs/messages/middleware-parse-user-agent\n  ',
        ),
          Object.defineProperty(this, '__NEXT_ERROR_CODE', {
            value: 'E1172',
            enumerable: !1,
            configurable: !0,
          }));
      }
    }
    var e7 = t.i(50096);
    let e5 = Symbol('internal request');
    class e8 extends Request {
      constructor(t, r = {}) {
        const n = 'string' != typeof t && 'url' in t ? t.url : String(t);
        (eW(n),
          r.body && 'half' !== r.duplex && (r.duplex = 'half'),
          t instanceof Request ? super(t, r) : super(n, r));
        const i = new e2(n, { headers: eG(this.headers), nextConfig: r.nextConfig });
        this[e5] = { cookies: new e7.RequestCookies(this.headers), nextUrl: i, url: i.toString() };
      }
      [Symbol.for('edge-runtime.inspect.custom')]() {
        return {
          cookies: this.cookies,
          nextUrl: this.nextUrl,
          url: this.url,
          bodyUsed: this.bodyUsed,
          cache: this.cache,
          credentials: this.credentials,
          destination: this.destination,
          headers: Object.fromEntries(this.headers),
          integrity: this.integrity,
          keepalive: this.keepalive,
          method: this.method,
          mode: this.mode,
          redirect: this.redirect,
          referrer: this.referrer,
          referrerPolicy: this.referrerPolicy,
          signal: this.signal,
        };
      }
      get cookies() {
        return this[e5].cookies;
      }
      get nextUrl() {
        return this[e5].nextUrl;
      }
      get page() {
        throw new e9();
      }
      get ua() {
        throw new e3();
      }
      get url() {
        return this[e5].url;
      }
    }
    let te = 'ResponseAborted';
    class tt extends Error {
      constructor(...t) {
        (super(...t), (this.name = te));
      }
    }
    function tr(t) {
      let r = new AbortController();
      return (
        t.once('close', () => {
          t.writableFinished || r.abort(new tt());
        }),
        r
      );
    }
    class tn {
      static fromBaseNextRequest(t, r) {
        return tn.fromNodeNextRequest(t, r);
      }
      static fromNodeNextRequest(t, r) {
        let n,
          i = null;
        if (('GET' !== t.method && 'HEAD' !== t.method && t.body && (i = t.body), t.url.startsWith('http')))
          n = new URL(t.url);
        else {
          let r = eV(t, 'initURL');
          n = r && r.startsWith('http') ? new URL(t.url, r) : new URL(t.url, 'http://n');
        }
        return new e8(n, {
          method: t.method,
          headers: eJ(t.headers),
          duplex: 'half',
          signal: r,
          ...(r.aborted ? {} : { body: i }),
        });
      }
      static fromWebNextRequest(t) {
        let r = null;
        return (
          'GET' !== t.method && 'HEAD' !== t.method && (r = t.body),
          new e8(t.url, {
            method: t.method,
            headers: eJ(t.headers),
            duplex: 'half',
            signal: t.request.signal,
            ...(t.request.signal.aborted ? {} : { body: r }),
          })
        );
      }
    }
    t.s(
      [
        'NextRequestAdapter',
        0,
        tn,
        'ResponseAbortedName',
        0,
        te,
        'createAbortController',
        0,
        tr,
        'signalFromNodeResponse',
        0,
        function (t) {
          let { errored: r, destroyed: n } = t;
          if (r || n) return AbortSignal.abort(r ?? new tt());
          let { signal: i } = tr(t);
          return i;
        },
      ],
      22263,
    );
    let ti = 0,
      ta = 0,
      to = 0;
    function ts(t = {}) {
      let r =
        0 === ti
          ? void 0
          : { clientComponentLoadStart: ti, clientComponentLoadTimes: ta, clientComponentLoadCount: to };
      return (t.reset && ((ti = 0), (ta = 0), (to = 0)), r);
    }
    function tu(t) {
      return (null == t ? void 0 : t.name) === 'AbortError' || (null == t ? void 0 : t.name) === te;
    }
    let tl = 'performance' in globalThis && process.env.NEXT_OTEL_PERFORMANCE_PREFIX;
    async function td(t, r, n) {
      try {
        let { errored: i, destroyed: a } = r;
        if (i || a) return;
        let o = tr(r),
          s = (function (t, r) {
            let n = !1,
              i = new ey();
            function a() {
              i.resolve();
            }
            (t.on('drain', a),
              t.once('close', () => {
                (t.off('drain', a), i.resolve());
              }));
            let o = new ey();
            return (
              t.once('finish', () => {
                o.resolve();
              }),
              new WritableStream({
                write: async (r) => {
                  if (!n) {
                    if (((n = !0), tl)) {
                      let t = ts();
                      t &&
                        performance.measure(
                          `${process.env.NEXT_OTEL_PERFORMANCE_PREFIX}:next-client-component-loading`,
                          {
                            start: t.clientComponentLoadStart,
                            end: t.clientComponentLoadStart + t.clientComponentLoadTimes,
                          },
                        );
                    }
                    (t.flushHeaders(),
                      ee().trace(E.startResponse, { spanName: 'start response' }, () => void 0));
                  }
                  try {
                    let n = t.write(r);
                    ('flush' in t && 'function' == typeof t.flush && t.flush(),
                      n || (await i.promise, (i = new ey())));
                  } catch (r) {
                    throw (
                      t.end(),
                      Object.defineProperty(
                        Error('failed to write chunk to response', { cause: r }),
                        '__NEXT_ERROR_CODE',
                        { value: 'E321', enumerable: !1, configurable: !0 },
                      )
                    );
                  }
                },
                abort: (r) => {
                  t.writableFinished || t.destroy(r);
                },
                close: async () => {
                  if ((r && (await r), !t.writableFinished)) return (t.end(), o.promise);
                },
              })
            );
          })(r, n);
        await t.pipeTo(s, { signal: o.signal });
      } catch (t) {
        if (tu(t)) return;
        throw Object.defineProperty(Error('failed to pipe response', { cause: t }), '__NEXT_ERROR_CODE', {
          value: 'E180',
          enumerable: !1,
          configurable: !0,
        });
      }
    }
    async function tc(t, r, n) {
      try {
        let { errored: i, destroyed: a } = r;
        if (i || a) return;
        let o = !1,
          s = new ey();
        (r.once('close', () => {
          (t.destroy(), s.resolve());
        }),
          t.on('data', (n) => {
            if (!o) {
              if (((o = !0), 'performance' in globalThis && process.env.NEXT_OTEL_PERFORMANCE_PREFIX)) {
                let t = ts();
                t &&
                  performance.measure(
                    `${process.env.NEXT_OTEL_PERFORMANCE_PREFIX}:next-client-component-loading`,
                    {
                      start: t.clientComponentLoadStart,
                      end: t.clientComponentLoadStart + t.clientComponentLoadTimes,
                    },
                  );
              }
              (r.flushHeaders(), ee().trace(E.startResponse, { spanName: 'start response' }, () => void 0));
            }
            let i = r.write(n);
            ('flush' in r && 'function' == typeof r.flush && r.flush(),
              i ||
                (t.pause(),
                r.once('drain', () => {
                  t.resume();
                })));
          }),
          t.on('end', async () => {
            (n && (await n), r.writableFinished || r.end(), s.resolve());
          }),
          t.on('error', (t) => {
            (tu(t) || r.destroy(t), s.resolve());
          }),
          await s.promise);
      } catch (t) {
        if (tu(t)) return;
        throw Object.defineProperty(Error('failed to pipe response', { cause: t }), '__NEXT_ERROR_CODE', {
          value: 'E180',
          enumerable: !1,
          configurable: !0,
        });
      }
    }
    function tf(t) {
      return (
        null !== t &&
        'object' == typeof t &&
        'function' == typeof t.pipe &&
        'function' == typeof t.on &&
        !(t instanceof ReadableStream)
      );
    }
    class tm {
      static #e = (this.EMPTY = new tm(null, { metadata: {}, contentType: null }));
      static fromStatic(t, r) {
        return new tm(t, { metadata: {}, contentType: r });
      }
      constructor(t, { contentType: r, waitUntil: n, metadata: i }) {
        ((this.response = t), (this.contentType = r), (this.metadata = i), (this.waitUntil = n));
      }
      assignMetadata(t) {
        Object.assign(this.metadata, t);
      }
      get isNull() {
        return null === this.response;
      }
      get isDynamic() {
        return 'string' != typeof this.response;
      }
      toUnchunkedString(t = !1) {
        if (null === this.response) return '';
        if ('string' != typeof this.response) {
          if (!t)
            throw Object.defineProperty(
              new es('dynamic responses cannot be unchunked. This is a bug in Next.js'),
              '__NEXT_ERROR_CODE',
              { value: 'E732', enumerable: !1, configurable: !0 },
            );
          return eL(this.readable);
        }
        return this.response;
      }
      get readable() {
        return null === this.response
          ? new ReadableStream({
              start(t) {
                t.close();
              },
            })
          : 'string' == typeof this.response
            ? eC(this.response)
            : Buffer.isBuffer(this.response)
              ? eZ(this.response)
              : Array.isArray(this.response)
                ? (function (...t) {
                    if (0 === t.length)
                      return new ReadableStream({
                        start(t) {
                          t.close();
                        },
                      });
                    if (1 === t.length) return t[0];
                    let { readable: r, writable: n } = new TransformStream(),
                      i = t[0].pipeTo(n, { preventClose: !0 }),
                      a = 1;
                    for (; a < t.length - 1; a++) {
                      let r = t[a];
                      i = i.then(() => r.pipeTo(n, { preventClose: !0 }));
                    }
                    let o = t[a];
                    return ((i = i.then(() => o.pipeTo(n))).catch(ej), r);
                  })(...this.response)
                : tf(this.response)
                  ? t.r(81111).Readable.toWeb(this.response)
                  : this.response;
      }
      coerce() {
        return null === this.response
          ? []
          : 'string' == typeof this.response
            ? [eC(this.response)]
            : Array.isArray(this.response)
              ? this.response
              : Buffer.isBuffer(this.response)
                ? [eZ(this.response)]
                : tf(this.response)
                  ? [t.r(81111).Readable.toWeb(this.response)]
                  : [this.response];
      }
      pipeThrough(t) {
        this.response = this.readable.pipeThrough(t);
      }
      unshift(t) {
        ((this.response = this.coerce()), this.response.unshift(t));
      }
      push(t) {
        ((this.response = this.coerce()), this.response.push(t));
      }
      async pipeTo(t) {
        try {
          (await this.readable.pipeTo(t, { preventClose: !0 }),
            this.waitUntil && (await this.waitUntil),
            await t.close());
        } catch (r) {
          if (tu(r)) return void (await t.abort(r));
          throw r;
        }
      }
      async pipeToNodeResponse(t) {
        null !== this.response &&
        'string' != typeof this.response &&
        !Buffer.isBuffer(this.response) &&
        !Array.isArray(this.response) &&
        tf(this.response)
          ? await tc(this.response, t, this.waitUntil)
          : await td(this.readable, t, this.waitUntil);
      }
    }
    function tp(t, r) {
      if (!t) return r;
      let n = parseInt(t, 10);
      return Number.isFinite(n) && n > 0 ? n : r;
    }
    (tp(process.env.NEXT_PRIVATE_RESPONSE_CACHE_TTL, 1e4),
      tp(process.env.NEXT_PRIVATE_RESPONSE_CACHE_MAX_SIZE, 150),
      t.s([], 91854));
    let tv = /[^\t\x20-\x7e]/,
      tg = /[^\t\x20-\x7e]+/g,
      th = Symbol.for('next-patch');
    function t$(t, r, n) {
      let i = { ...n, end: performance.timeOrigin + performance.now(), idx: t.nextFetchId || 0 };
      (null == r ||
        r.setAttributes({
          'http.status_code': i.status,
          'next.fetch.idx': i.idx,
          'next.fetch.cache_status': i.cacheStatus,
          'next.fetch.cache_reason': i.cacheReason,
        }),
        t.shouldTrackFetchMetrics && ((t.fetchMetrics ??= []), t.fetchMetrics.push(i)));
    }
    async function ty(t, r, n, i, a, o) {
      let s = await t.arrayBuffer(),
        u = {
          headers: Object.fromEntries(t.headers.entries()),
          body: Buffer.from(s).toString('base64'),
          status: t.status,
          url: t.url,
        };
      return (
        n && (await i.set(r, { kind: eU.FETCH, data: u, revalidate: a }, n)),
        await o(),
        new Response(s, { headers: t.headers, status: t.status, statusText: t.statusText })
      );
    }
    async function t_(t, r, n, i, a, o, s, u, l, d) {
      let [c, f] = eh(r),
        m = c
          .arrayBuffer()
          .then(async (t) => {
            let r = Buffer.from(t),
              u = {
                headers: Object.fromEntries(c.headers.entries()),
                body: r.toString('base64'),
                status: c.status,
                url: c.url,
              };
            (null == o || o.set(n, u), i && (await a.set(n, { kind: eU.FETCH, data: u, revalidate: s }, i)));
          })
          .catch((t) => {
            (null == d ? void 0 : d.aborted) || console.warn('Failed to set fetch cache', u, t);
          })
          .finally(l),
        p = `cache-set-${n}`,
        v = (t.pendingRevalidates ??= {}),
        g = Promise.resolve();
      return (
        p in v && (g = v[p]),
        (v[p] = g
          .then(() => m)
          .finally(() => {
            (null == v ? void 0 : v[p]) && delete v[p];
          })),
        f
      );
    }
    let tb = null;
    function tx(t) {
      var r;
      return (r = t
        .split('/')
        .reduce(
          (t, r, n, i) =>
            r
              ? ('(' === r[0] && r.endsWith(')')) ||
                '@' === r[0] ||
                (('page' === r || 'route' === r) && n === i.length - 1)
                ? t
                : `${t}/${r}`
              : t,
          '',
        )).startsWith('/')
        ? r
        : `/${r}`;
    }
    (t.s(
      [
        'patchFetch',
        0,
        function (t) {
          var r;
          let n;
          if (!0 === globalThis[th]) return;
          let i =
            ((r = globalThis.fetch),
            (n = er.cache((t) => [])),
            function (t, i) {
              let a, o;
              if (i && i.signal) return r(t, i);
              if ('string' != typeof t || i) {
                let n,
                  s = 'string' == typeof t || t instanceof URL ? new Request(t, i) : t;
                if (('GET' !== s.method && 'HEAD' !== s.method) || s.keepalive) return r(t, i);
                ((n = Array.from(s.headers.entries()).filter(([t]) => !e$.has(t.toLowerCase()))),
                  (o = JSON.stringify([
                    s.method,
                    n,
                    s.mode,
                    s.redirect,
                    s.credentials,
                    s.referrer,
                    s.referrerPolicy,
                    s.integrity,
                  ])),
                  (a = s.url));
              } else ((o = '["GET",[],null,"follow",null,null,null,null]'), (a = t));
              let s = n(a);
              for (let t = 0, r = s.length; t < r; t += 1) {
                let [r, n] = s[t];
                if (r === o)
                  return n.then(() => {
                    let r = s[t][2];
                    if (!r)
                      throw Object.defineProperty(new es('No cached response'), '__NEXT_ERROR_CODE', {
                        value: 'E579',
                        enumerable: !1,
                        configurable: !0,
                      });
                    let [n, i] = eh(r);
                    return ((s[t][2] = i), n);
                  });
              }
              let u = r(t, i),
                l = [o, u, null];
              return (
                s.push(l),
                u.then((t) => {
                  let [r, n] = eh(t);
                  return ((l[2] = n), r);
                })
              );
            });
          globalThis.fetch = (function (t, { workAsyncStorage: r, workUnitAsyncStorage: n }) {
            let i = async function (i, a) {
              var o, s;
              let u;
              try {
                (((u = new URL(i instanceof Request ? i.url : i)).username = ''), (u.password = ''));
              } catch {
                u = void 0;
              }
              let l = (null == u ? void 0 : u.href) ?? '',
                d = (null == a || null == (o = a.method) ? void 0 : o.toUpperCase()) || 'GET',
                c = (null == a || null == (s = a.next) ? void 0 : s.internal) === !0,
                f = '1' === process.env.NEXT_OTEL_FETCH_DISABLED,
                m = c ? void 0 : performance.timeOrigin + performance.now(),
                p = r.getStore(),
                v = n.getStore(),
                g = v ? (0, ea.getCacheSignal)(v) : null;
              g && g.beginRead();
              let h = ee().trace(
                c ? E.internalFetch : D.fetch,
                {
                  hideSpan: f,
                  kind: G.CLIENT,
                  spanName: ['fetch', d, l].filter(Boolean).join(' '),
                  attributes: {
                    'http.url': l,
                    'http.method': d,
                    'net.peer.name': null == u ? void 0 : u.hostname,
                    'net.peer.port': (null == u ? void 0 : u.port) || void 0,
                  },
                },
                async (r) => {
                  var n;
                  let o, s, u, d, f, h;
                  if (c || !p || p.isDraftMode) return t(i, a);
                  let $ = i && 'object' == typeof i && 'string' == typeof i.method;
                  if ($ && a) {
                    let { next: t, ...r } = a;
                    ((i = new Request(i, r)), (a = t ? { next: t } : void 0));
                  }
                  let y = (t) => (null == a ? void 0 : a[t]) || ($ ? i[t] : null),
                    _ = (t) => {
                      var r, n, o;
                      return void 0 !== (null == a || null == (r = a.next) ? void 0 : r[t])
                        ? null == a || null == (n = a.next)
                          ? void 0
                          : n[t]
                        : $
                          ? null == (o = i.next)
                            ? void 0
                            : o[t]
                          : void 0;
                    },
                    b = _('revalidate'),
                    x = b,
                    w = (function (t, r) {
                      let n = [],
                        i = [];
                      for (let a = 0; a < t.length; a++) {
                        let o = t[a];
                        if ('string' != typeof o)
                          i.push({ tag: o, reason: 'invalid type, must be a string' });
                        else if (o.length > 256) i.push({ tag: o, reason: 'exceeded max length of 256' });
                        else n.push(tv.test(o) ? o.replace(tg, (t) => encodeURIComponent(t)) : o);
                        if (n.length > 128) {
                          console.warn(
                            `Warning: exceeded max tag count for ${r}, dropped tags:`,
                            t.slice(a).join(', '),
                          );
                          break;
                        }
                      }
                      if (i.length > 0)
                        for (let { tag: t, reason: n } of (console.warn(
                          `Warning: invalid tags passed to ${r}: `,
                        ),
                        i))
                          console.log(`tag: "${t}" ${n}`);
                      return n;
                    })(_('tags') || [], `fetch ${i.toString()}`);
                  if (v)
                    switch (v.type) {
                      case 'prerender':
                      case 'prerender-runtime':
                      case 'prerender-client':
                      case 'validation-client':
                      case 'prerender-ppr':
                      case 'prerender-legacy':
                      case 'cache':
                      case 'private-cache':
                        o = v;
                    }
                  if (o && Array.isArray(w)) {
                    let t = o.tags ?? (o.tags = []);
                    for (let r of w) t.includes(r) || t.push(r);
                  }
                  let I = null == v ? void 0 : v.implicitTags,
                    k = p.fetchCache;
                  v && 'unstable-cache' === v.type && (k = 'force-no-store');
                  let S = !!p.isUnstableNoStore,
                    O = y('cache'),
                    N = '';
                  'string' == typeof O &&
                    void 0 !== x &&
                    (('force-cache' === O && 0 === x) || ('no-store' === O && (x > 0 || !1 === x))) &&
                    ((s = `Specified "cache: ${O}" and "revalidate: ${x}", only one should be specified.`),
                    (O = void 0),
                    (x = void 0));
                  let E =
                      'no-cache' === O || 'no-store' === O || 'force-no-store' === k || 'only-no-store' === k,
                    P = !k && !O && !x && p.forceDynamic;
                  ('force-cache' === O && void 0 === x ? (x = !1) : (E || P) && (x = 0),
                    ('no-cache' === O || 'no-store' === O) && (N = `cache: ${O}`),
                    (h = (function (t, r) {
                      try {
                        let n;
                        if (!1 === t || t === 1 / 0) n = 0xfffffffe;
                        else if ('number' == typeof t && !isNaN(t) && t > -1) n = t;
                        else if (void 0 !== t)
                          throw Object.defineProperty(
                            Error(
                              `Invalid revalidate value "${t}" on "${r}", must be a non-negative number or false`,
                            ),
                            '__NEXT_ERROR_CODE',
                            { value: 'E179', enumerable: !1, configurable: !0 },
                          );
                        return n;
                      } catch (t) {
                        if (t instanceof Error && t.message.includes('Invalid revalidate')) throw t;
                        return;
                      }
                    })(x, p.route)));
                  let A = y('headers'),
                    D = 'function' == typeof (null == A ? void 0 : A.get) ? A : new Headers(A || {}),
                    z = D.get('authorization') || D.get('cookie'),
                    U = !['get', 'head'].includes(
                      (null == (n = y('method')) ? void 0 : n.toLowerCase()) || 'get',
                    ),
                    T = void 0 == k && (void 0 == O || 'default' === O) && void 0 == x,
                    j = !!((z || U) && (null == o ? void 0 : o.revalidate) === 0),
                    R = !1;
                  if ((!j && T && (p.isBuildTimePrerendering ? (R = !0) : (j = !0)), T && void 0 !== v))
                    switch (v.type) {
                      case 'prerender':
                      case 'prerender-runtime':
                      case 'prerender-client':
                        return (g && (g.endRead(), (g = null)), ec(v.renderSignal, p.route, 'fetch()'));
                    }
                  switch (k) {
                    case 'force-no-store':
                      N = 'fetchCache = force-no-store';
                      break;
                    case 'only-no-store':
                      if ('force-cache' === O || (void 0 !== h && h > 0))
                        throw Object.defineProperty(
                          Error(
                            `cache: 'force-cache' used on fetch for ${l} with 'export const fetchCache = 'only-no-store'`,
                          ),
                          '__NEXT_ERROR_CODE',
                          { value: 'E448', enumerable: !1, configurable: !0 },
                        );
                      N = 'fetchCache = only-no-store';
                      break;
                    case 'only-cache':
                      if ('no-store' === O)
                        throw Object.defineProperty(
                          Error(
                            `cache: 'no-store' used on fetch for ${l} with 'export const fetchCache = 'only-cache'`,
                          ),
                          '__NEXT_ERROR_CODE',
                          { value: 'E521', enumerable: !1, configurable: !0 },
                        );
                      break;
                    case 'force-cache':
                      (void 0 === x || 0 === x) && ((N = 'fetchCache = force-cache'), (h = 0xfffffffe));
                  }
                  if (
                    (void 0 === h
                      ? 'default-cache' !== k || S
                        ? 'default-no-store' === k
                          ? ((h = 0), (N = 'fetchCache = default-no-store'))
                          : S
                            ? ((h = 0), (N = 'noStore call'))
                            : j
                              ? ((h = 0), (N = 'auto no cache'))
                              : ((N = 'auto cache'), (h = o ? o.revalidate : 0xfffffffe))
                        : ((h = 0xfffffffe), (N = 'fetchCache = default-cache'))
                      : N || (N = `revalidate: ${h}`),
                    !(p.forceStatic && 0 === h) && !j && o && h < o.revalidate)
                  ) {
                    if (0 === h) {
                      if (v)
                        switch (v.type) {
                          case 'prerender':
                          case 'prerender-client':
                          case 'prerender-runtime':
                          case 'validation-client':
                            return (g && (g.endRead(), (g = null)), ec(v.renderSignal, p.route, 'fetch()'));
                        }
                      ep(p, v, `revalidate: 0 fetch ${i} ${p.route}`);
                    }
                    o && b === h && (o.revalidate = h);
                  }
                  let C = 'number' == typeof h && h > 0,
                    { incrementalCache: Z } = p,
                    L = !1;
                  if (v)
                    switch (v.type) {
                      case 'request':
                      case 'cache':
                      case 'private-cache':
                        ((L = v.isHmrRefresh ?? !1), (d = v.serverComponentsHmrCache));
                    }
                  if (Z && (C || d))
                    try {
                      u = await Z.generateCacheKey(l, $ ? i : a);
                    } catch (t) {
                      console.error('Failed to generate cache key for', i, t);
                    }
                  let M = p.nextFetchId ?? 1;
                  p.nextFetchId = M + 1;
                  let V = () => {},
                    B = async (n, o) => {
                      let c = [
                        'cache',
                        'credentials',
                        'headers',
                        'integrity',
                        'keepalive',
                        'method',
                        'mode',
                        'redirect',
                        'referrer',
                        'referrerPolicy',
                        'window',
                        'duplex',
                        ...(n ? [] : ['signal']),
                      ];
                      if ($) {
                        let t = i,
                          r = { body: t._ogBody || t.body };
                        for (let n of c) r[n] = t[n];
                        i = new Request(t.url, r);
                      } else if (a) {
                        let { _ogBody: t, body: r, signal: i, ...o } = a;
                        a = { ...o, body: t || r, signal: n ? void 0 : i };
                      }
                      let f = {
                        ...a,
                        next: { ...(null == a ? void 0 : a.next), fetchType: 'origin', fetchIdx: M },
                      };
                      return t(i, f)
                        .then(async (t) => {
                          if (
                            (!n &&
                              m &&
                              t$(p, r, {
                                start: m,
                                url: l,
                                cacheReason: o || N,
                                cacheStatus: 0 === h || o ? 'skip' : 'miss',
                                cacheWarning: s,
                                status: t.status,
                                method: f.method || 'GET',
                              }),
                            200 === t.status && Z && u && (C || d))
                          ) {
                            let r = h >= 0xfffffffe ? 31536e3 : h,
                              n = C
                                ? {
                                    fetchCache: !0,
                                    fetchUrl: l,
                                    fetchIdx: M,
                                    tags: w,
                                    isImplicitBuildTimeCache: R,
                                  }
                                : void 0;
                            switch (null == v ? void 0 : v.type) {
                              case 'prerender':
                              case 'prerender-client':
                              case 'validation-client':
                              case 'prerender-runtime':
                                return ty(t, u, n, Z, r, V);
                              case 'request':
                              case 'prerender-ppr':
                              case 'prerender-legacy':
                              case 'cache':
                              case 'private-cache':
                              case 'unstable-cache':
                              case 'generate-static-params':
                              case void 0:
                                return t_(p, t, u, n, Z, d, r, i, V, y('signal'));
                            }
                          }
                          return (await V(), t);
                        })
                        .catch((t) => {
                          throw (V(), t);
                        });
                    },
                    J = !1,
                    F = !1;
                  if (u && Z) {
                    let t;
                    if ((L && d && ((t = d.get(u)), (F = !0)), C && !t)) {
                      V = await Z.lock(u);
                      let r = p.isOnDemandRevalidate
                        ? null
                        : await Z.get(u, {
                            kind: eT.FETCH,
                            revalidate: h,
                            fetchUrl: l,
                            fetchIdx: M,
                            tags: w,
                            softTags: null == I ? void 0 : I.tags,
                          });
                      if (T && v)
                        switch (v.type) {
                          case 'prerender':
                          case 'prerender-client':
                          case 'validation-client':
                          case 'prerender-runtime':
                            await (tb ||
                              (tb = new Promise((t) => {
                                setTimeout(() => {
                                  ((tb = null), t());
                                }, 0);
                              })),
                            tb);
                        }
                      if (
                        (r ? await V() : (f = 'cache-control: no-cache (hard refresh)'),
                        (null == r ? void 0 : r.value) && r.value.kind === eU.FETCH)
                      )
                        if (p.isStaticGeneration && r.isStale) J = !0;
                        else {
                          if (r.isStale && ((p.pendingRevalidates ??= {}), !p.pendingRevalidates[u])) {
                            let t = B(!0)
                              .then(async (t) => ({
                                body: await t.arrayBuffer(),
                                headers: t.headers,
                                status: t.status,
                                statusText: t.statusText,
                              }))
                              .finally(() => {
                                ((p.pendingRevalidates ??= {}), delete p.pendingRevalidates[u || '']);
                              });
                            (t.catch(console.error), (p.pendingRevalidates[u] = t));
                          }
                          t = r.value.data;
                        }
                    }
                    if (t) {
                      m &&
                        t$(p, r, {
                          start: m,
                          url: l,
                          cacheReason: N,
                          cacheStatus: F ? 'hmr' : 'hit',
                          cacheWarning: s,
                          status: t.status || 200,
                          method: (null == a ? void 0 : a.method) || 'GET',
                        });
                      let n = new Response(Buffer.from(t.body, 'base64'), {
                        headers: t.headers,
                        status: t.status,
                      });
                      return (Object.defineProperty(n, 'url', { value: t.url }), n);
                    }
                  }
                  if (p.isStaticGeneration && a && 'object' == typeof a) {
                    let { cache: t } = a;
                    if ('no-store' === t) {
                      if (v)
                        switch (v.type) {
                          case 'prerender':
                          case 'prerender-client':
                          case 'prerender-runtime':
                          case 'validation-client':
                            return (g && (g.endRead(), (g = null)), ec(v.renderSignal, p.route, 'fetch()'));
                        }
                      ep(p, v, `no-store fetch ${i} ${p.route}`);
                    }
                    let r = 'next' in a,
                      { next: n = {} } = a;
                    if ('number' == typeof n.revalidate && o && n.revalidate < o.revalidate) {
                      if (0 === n.revalidate) {
                        if (v)
                          switch (v.type) {
                            case 'prerender':
                            case 'prerender-client':
                            case 'prerender-runtime':
                            case 'validation-client':
                              return ec(v.renderSignal, p.route, 'fetch()');
                          }
                        ep(p, v, `revalidate: 0 fetch ${i} ${p.route}`);
                      }
                      (p.forceStatic && 0 === n.revalidate) || (o.revalidate = n.revalidate);
                    }
                    r && delete a.next;
                  }
                  if (!u || !J) return B(!1, f);
                  {
                    let t = u;
                    p.pendingRevalidates ??= {};
                    let r = p.pendingRevalidates[t];
                    if (r) {
                      let t = await r;
                      return new Response(t.body, {
                        headers: t.headers,
                        status: t.status,
                        statusText: t.statusText,
                      });
                    }
                    let n = B(!0, f).then(eh);
                    return (
                      (r = n
                        .then(async (t) => {
                          let r = t[0];
                          return {
                            body: await r.arrayBuffer(),
                            headers: r.headers,
                            status: r.status,
                            statusText: r.statusText,
                          };
                        })
                        .finally(() => {
                          var r;
                          (null == (r = p.pendingRevalidates) ? void 0 : r[t]) &&
                            delete p.pendingRevalidates[t];
                        })).catch(() => {}),
                      (p.pendingRevalidates[t] = r),
                      n.then((t) => t[1])
                    );
                  }
                },
              );
              if (g)
                try {
                  return await h;
                } finally {
                  g && g.endRead();
                }
              return h;
            };
            return (
              (i.__nextPatched = !0),
              (i.__nextGetStaticStore = () => r),
              (i._nextOriginalFetch = t),
              (globalThis[th] = !0),
              Object.defineProperty(i, 'name', { value: 'fetch', writable: !1 }),
              i
            );
          })(i, t);
        },
      ],
      58213,
    ),
      t.s(['normalizeAppPath', 0, tx], 53482));
    let tw = new Set([
      'hasOwnProperty',
      'isPrototypeOf',
      'propertyIsEnumerable',
      'toString',
      'valueOf',
      'toLocaleString',
      'then',
      'catch',
      'finally',
      'status',
      'displayName',
      '_debugInfo',
      'toJSON',
      '$$typeof',
      '__esModule',
      '@@iterator',
    ]);
    function tI(t) {
      return Object.defineProperty(
        Error(`Failed to find Server Action${t ? ` "${t}"` : ''}. This request might be from an older or newer deployment.
Read more: https://nextjs.org/docs/messages/failed-to-find-server-action`),
        '__NEXT_ERROR_CODE',
        { value: 'E974', enumerable: !1, configurable: !0 },
      );
    }
    let tk = Symbol.for('next.server.manifests'),
      tS = globalThis;
    (t.s(
      [
        'setManifestsSingleton',
        0,
        function ({ page: t, clientReferenceManifest: r, serverActionsManifest: n }) {
          let i = tS[tk],
            a = tx(t),
            o = {
              encryptionKey: n.encryptionKey,
              node: Object.assign(Object.create(null), n.node),
              edge: Object.assign(Object.create(null), n.edge),
            };
          if (i)
            (i.clientReferenceManifestsPerRoute.set(a, { page: t, clientReferenceManifest: r }),
              (i.serverActionsManifest = o));
          else {
            let n,
              i = new Map([[a, { page: t, clientReferenceManifest: r }]]),
              s =
                ((n = new Map()),
                new Proxy(
                  {},
                  {
                    get(t, r) {
                      let a = eo.workAsyncStorage.getStore();
                      switch (r) {
                        case 'moduleLoading':
                        case 'entryCSSFiles':
                        case 'entryJSFiles': {
                          if (!a)
                            throw Object.defineProperty(
                              new es(`Cannot access "${r}" without a work store.`),
                              '__NEXT_ERROR_CODE',
                              { value: 'E952', enumerable: !1, configurable: !0 },
                            );
                          let t = i.get(a.route);
                          if (!t)
                            throw Object.defineProperty(
                              new es(`The client reference manifest for route "${a.route}" does not exist.`),
                              '__NEXT_ERROR_CODE',
                              { value: 'E951', enumerable: !1, configurable: !0 },
                            );
                          return t.clientReferenceManifest[r];
                        }
                        case 'clientModules':
                        case 'rscModuleMapping':
                        case 'edgeRscModuleMapping':
                        case 'ssrModuleMapping':
                        case 'edgeSSRModuleMapping': {
                          let t = n.get(r);
                          !t &&
                            ((t = new Proxy(
                              {},
                              {
                                get(t, n) {
                                  let a = eo.workAsyncStorage.getStore();
                                  if (a) {
                                    var o;
                                    let t = null == (o = i.get(a.route)) ? void 0 : o.clientReferenceManifest;
                                    if (null == t ? void 0 : t[r][n]) return t[r][n];
                                  } else
                                    for (let { clientReferenceManifest: t } of i.values()) {
                                      let i = t[r][n];
                                      if (void 0 !== i) return i;
                                    }
                                },
                              },
                            )),
                            n.set(r, t));
                          return t;
                        }
                        default:
                          throw Object.defineProperty(
                            new es(
                              `This is a proxied client reference manifest. The property "${String(r)}" is not handled.`,
                            ),
                            '__NEXT_ERROR_CODE',
                            { value: 'E953', enumerable: !1, configurable: !0 },
                          );
                      }
                    },
                  },
                ));
            tS[tk] = {
              clientReferenceManifestsPerRoute: i,
              proxiedClientReferenceManifest: s,
              serverActionsManifest: o,
              serverModuleMap: new Proxy(Object.create(null), {
                get: (t, r, n) => {
                  var i, a, o;
                  let s;
                  if ('string' != typeof r || tw.has(r)) return Reflect.get(t, r, n);
                  if (42 !== r.length) {
                    let t;
                    throw (
                      (t = JSON.stringify(r.length > 100 ? r.slice(0, 90) + '…' : r)),
                      Object.defineProperty(
                        Error(`The Server Reference ID did not match the expected format. Received ${t}.
Read more: https://nextjs.org/docs/messages/failed-to-find-server-action`),
                        '__NEXT_ERROR_CODE',
                        { value: 'E1442', enumerable: !1, configurable: !0 },
                      )
                    );
                  }
                  let u =
                    null ==
                      (a = (function () {
                        let t = tS[tk];
                        if (!t)
                          throw Object.defineProperty(
                            new es('The manifests singleton was not initialized.'),
                            '__NEXT_ERROR_CODE',
                            { value: 'E950', enumerable: !1, configurable: !0 },
                          );
                        return t;
                      })().serverActionsManifest.node) || null == (i = a[r])
                      ? void 0
                      : i.workers;
                  if (!u) throw tI(r);
                  let l = eo.workAsyncStorage.getStore();
                  if (!(s = l ? u[eY((o = l.page), 'app') ? o : 'app' + o] : Object.values(u).at(0)))
                    throw tI(r);
                  let { moduleId: d, async: c } = s;
                  return { id: d, name: r, chunks: [], async: c };
                },
              }),
            };
          }
        },
      ],
      80692,
    ),
      Symbol('__next_preview_data'));
    let tO = Symbol('__prerender_bypass');
    var tN =
      (((b = {})[(b.SeeOther = 303)] = 'SeeOther'),
      (b[(b.TemporaryRedirect = 307)] = 'TemporaryRedirect'),
      (b[(b.PermanentRedirect = 308)] = 'PermanentRedirect'),
      b);
    class tE {
      constructor(t, r, n) {
        ((this.method = t), (this.url = r), (this.body = n));
      }
      get cookies() {
        var r;
        return this._cookies
          ? this._cookies
          : (this._cookies = ((r = this.headers),
            function () {
              let { cookie: n } = r;
              if (!n) return {};
              let { parse: i } = t.r(83862);
              return i(Array.isArray(n) ? n.join('; ') : n);
            })());
      }
    }
    class tP {
      constructor(t) {
        this.destination = t;
      }
      redirect(t, r) {
        return (
          this.setHeader('Location', t),
          (this.statusCode = r),
          r === tN.PermanentRedirect && this.setHeader('Refresh', `0;url=${t}`),
          this
        );
      }
    }
    class tA extends tE {
      static #e = (I = eM);
      constructor(t) {
        var r;
        (super(t.method.toUpperCase(), t.url, t),
          (this._req = t),
          (this.headers = this._req.headers),
          (this.fetchMetrics = null == (r = this._req) ? void 0 : r.fetchMetrics),
          (this[I] = this._req[eM] || {}),
          (this.streaming = !1));
      }
      get originalRequest() {
        return (
          (this._req[eM] = this[eM]),
          (this._req.url = this.url),
          (this._req.cookies = this.cookies),
          this._req
        );
      }
      set originalRequest(t) {
        this._req = t;
      }
      stream() {
        if (this.streaming)
          throw Object.defineProperty(
            Error('Invariant: NodeNextRequest.stream() can only be called once'),
            '__NEXT_ERROR_CODE',
            { value: 'E467', enumerable: !1, configurable: !0 },
          );
        return (
          (this.streaming = !0),
          new ReadableStream({
            start: (t) => {
              (this._req.on('data', (r) => {
                t.enqueue(new Uint8Array(r));
              }),
                this._req.on('end', () => {
                  t.close();
                }),
                this._req.on('error', (r) => {
                  t.error(r);
                }));
            },
          })
        );
      }
    }
    async function tD(t, r, n, i) {
      {
        var a;
        ((r.statusCode = n.status), (r.statusMessage = n.statusText));
        let o = ['set-cookie', 'www-authenticate', 'proxy-authenticate', 'vary'];
        null == (a = n.headers) ||
          a.forEach((t, n) => {
            if ('x-middleware-set-cookie' !== n.toLowerCase())
              if ('set-cookie' === n.toLowerCase()) for (let i of eF(t)) r.appendHeader(n, i);
              else {
                let i = void 0 !== r.getHeader(n);
                (o.includes(n.toLowerCase()) || !i) && r.appendHeader(n, t);
              }
          });
        let { originalResponse: s } = r;
        n.body && 'HEAD' !== t.method ? await td(n.body, s, i) : s.end();
      }
    }
    (t.s(
      [
        'NodeNextRequest',
        0,
        tA,
        'NodeNextResponse',
        0,
        class extends tP {
          get originalResponse() {
            return (tO in this && (this._res[tO] = this[tO]), this._res);
          }
          constructor(t) {
            (super(t), (this._res = t), (this.textBody = void 0));
          }
          get sent() {
            return this._res.finished || this._res.headersSent;
          }
          get statusCode() {
            return this._res.statusCode;
          }
          set statusCode(t) {
            this._res.statusCode = t;
          }
          get statusMessage() {
            return this._res.statusMessage;
          }
          set statusMessage(t) {
            this._res.statusMessage = t;
          }
          setHeader(t, r) {
            return (this._res.setHeader(t, r), this);
          }
          removeHeader(t) {
            return (this._res.removeHeader(t), this);
          }
          getHeaderValues(t) {
            let r = this._res.getHeader(t);
            if (void 0 !== r) return (Array.isArray(r) ? r : [r]).map((t) => t.toString());
          }
          hasHeader(t) {
            return this._res.hasHeader(t);
          }
          getHeader(t) {
            let r = this.getHeaderValues(t);
            return Array.isArray(r) ? r.join(',') : void 0;
          }
          getHeaders() {
            return this._res.getHeaders();
          }
          appendHeader(t, r) {
            let n = this.getHeaderValues(t) ?? [];
            return (n.includes(r) || this._res.setHeader(t, [...n, r]), this);
          }
          body(t) {
            return ((this.textBody = t), this);
          }
          send() {
            this._res.end(this.textBody);
          }
          onClose(t) {
            this.originalResponse.on('close', t);
          }
        },
      ],
      37519,
    ),
      t.s(
        [
          'getRevalidateReason',
          0,
          function (t) {
            return t.isOnDemandRevalidate ? 'on-demand' : t.isStaticGeneration ? 'stale' : void 0;
          },
        ],
        67944,
      ),
      t.s(['sendResponse', 0, tD], 61091),
      t.s(
        [
          'getCacheControlHeader',
          0,
          function ({ revalidate: t, expire: r }) {
            let n = 'number' == typeof t && void 0 !== r && t < r ? `, stale-while-revalidate=${r - t}` : '';
            return 0 === t
              ? 'private, no-cache, no-store, max-age=0, must-revalidate'
              : 'number' == typeof t
                ? `s-maxage=${t}${n}`
                : `s-maxage=31536000${n}`;
          },
        ],
        5311,
      ));
  },
  43275,
  (t, r, n) => {
    'use strict';
    r.exports = t.r(18622);
  },
  89216,
  (t, r, n) => {
    'use strict';
    r.exports = t.r(43275).vendored['react-rsc'].React;
  },
];

//# sourceMappingURL=%5Broot-of-the-server%5D__0y9hhye._.js.map
