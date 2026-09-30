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
  794,
  (t, r, n) => {
    r.exports = t.x('node:dns/promises', () => require('node:dns/promises'));
  },
  61095,
  (t, r, n) => {
    r.exports = t.x('node:net', () => require('node:net'));
  },
  24423,
  (t, r, n) => {
    r.exports = t.x('jsdom-8711bdfeef42ef3f', () => require('jsdom-8711bdfeef42ef3f'));
  },
  49510,
  (t) => {
    'use strict';
    let r, n, i, a, o;
    (t.s(
      [
        '$ZodAsyncError',
        () => tG,
        '$ZodEncodeError',
        () => tK,
        '$brand',
        () => tW,
        '$constructor',
        () => tJ,
        'NEVER',
        () => tB,
        'config',
        () => tq,
        'globalConfig',
        () => tH,
      ],
      89409,
    ),
      t.s(
        [
          'BIGINT_FORMAT_RANGES',
          () => tr,
          'CONSTANT_CATCH',
          () => tL,
          'Class',
          () => tT,
          'NUMBER_FORMAT_RANGES',
          () => tt,
          'aborted',
          () => tf,
          'allowsEval',
          () => eY,
          'assert',
          () => eI,
          'assertEqual',
          () => e$,
          'assertIs',
          () => ew,
          'assertNever',
          () => ek,
          'assertNotEqual',
          () => e_,
          'assignProp',
          () => ej,
          'attachSchema',
          () => tv,
          'base64ToUint8Array',
          () => tI,
          'base64urlToUint8Array',
          () => tO,
          'cached',
          () => eE,
          'captureStackTrace',
          () => eq,
          'cleanEnum',
          () => tk,
          'cleanRegex',
          () => eD,
          'clone',
          () => e3,
          'cloneDef',
          () => eV,
          'codePointLength',
          () => t$,
          'constantCatch',
          () => tM,
          'createTransparentProxy',
          () => e7,
          'defineLazy',
          () => eU,
          'defineLazyInternal',
          () => tC,
          'derived',
          () => tU,
          'esc',
          () => eK,
          'escapeRegex',
          () => e9,
          'explicitlyAborted',
          () => tm,
          'extend',
          () => to,
          'finalizeIssue',
          () => th,
          'floatSafeRemainder',
          () => eP,
          'getElementAtPath',
          () => eJ,
          'getEnumValues',
          () => eS,
          'getLengthableOrigin',
          () => t_,
          'getParsedType',
          () => e4,
          'getSizableOrigin',
          () => ty,
          'hexToUint8Array',
          () => tA,
          'hide',
          () => tz,
          'installLazyProp',
          () => tZ,
          'isObject',
          () => eX,
          'isPlainObject',
          () => eQ,
          'issue',
          () => tw,
          'joinValues',
          () => eO,
          'jsonStringifyReplacer',
          () => eN,
          'members',
          () => tD,
          'merge',
          () => tl,
          'mergeDefs',
          () => eF,
          'normalizeParams',
          () => e5,
          'nullish',
          () => eT,
          'numKeys',
          () => e1,
          'objectClone',
          () => eR,
          'omit',
          () => ta,
          'optionalKeys',
          () => te,
          'own',
          () => tP,
          'parsedType',
          () => tx,
          'partial',
          () => td,
          'pick',
          () => tn,
          'prefixIssues',
          () => tp,
          'primitiveTypes',
          () => e2,
          'promiseAllObject',
          () => eW,
          'propertyKeyTypes',
          () => e6,
          'randomString',
          () => eG,
          'rawShape',
          () => eC,
          'required',
          () => tc,
          'safeExtend',
          () => tu,
          'shallowClone',
          () => e0,
          'slugify',
          () => eH,
          'stringifyPrimitive',
          () => e8,
          'toZod',
          () => ex,
          'uint8ArrayToBase64',
          () => tS,
          'uint8ArrayToBase64url',
          () => tN,
          'uint8ArrayToHex',
          () => tE,
          'unwrapMessage',
          () => tg,
        ],
        85914,
      ));
    var s,
      u,
      l,
      d,
      c = t.i(66680);
    function f(t, r, n) {
      let i = (0, c.randomBytes)(12),
        a = (0, c.createCipheriv)('aes-256-gcm', t, i);
      return (
        a.setAAD(Buffer.from(n, 'utf8')),
        [i, Buffer.concat([a.update(r, 'utf8'), a.final()]), a.getAuthTag()]
          .map((t) => t.toString('base64url'))
          .join('.')
      );
    }
    function m(t, r, n) {
      let [i, a, o] = r.split('.');
      if (!i || !a || !o) throw Error('Malformed sealed value');
      let s = (0, c.createDecipheriv)('aes-256-gcm', t, Buffer.from(i, 'base64url'));
      return (
        s.setAAD(Buffer.from(n, 'utf8')),
        s.setAuthTag(Buffer.from(o, 'base64url')),
        Buffer.concat([s.update(Buffer.from(a, 'base64url')), s.final()]).toString('utf8')
      );
    }
    function p(t = 32) {
      return (0, c.randomBytes)(t).toString('base64url');
    }
    function g(t) {
      return `nexus-web:session:${(0, c.createHash)('sha256').update(t).digest('base64url')}`;
    }
    class v extends Error {
      static code = 'ERR_JOSE_GENERIC';
      code = 'ERR_JOSE_GENERIC';
      constructor(t, r) {
        (super(t, r), (this.name = this.constructor.name), Error.captureStackTrace?.(this, this.constructor));
      }
    }
    class h extends v {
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
    class y extends v {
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
    class b extends v {
      static code = 'ERR_JOSE_ALG_NOT_ALLOWED';
      code = 'ERR_JOSE_ALG_NOT_ALLOWED';
    }
    class $ extends v {
      static code = 'ERR_JOSE_NOT_SUPPORTED';
      code = 'ERR_JOSE_NOT_SUPPORTED';
    }
    class _ extends v {
      static code = 'ERR_JWS_INVALID';
      code = 'ERR_JWS_INVALID';
    }
    class x extends v {
      static code = 'ERR_JWT_INVALID';
      code = 'ERR_JWT_INVALID';
    }
    class w extends v {
      static code = 'ERR_JWKS_INVALID';
      code = 'ERR_JWKS_INVALID';
    }
    class k extends v {
      static code = 'ERR_JWKS_NO_MATCHING_KEY';
      code = 'ERR_JWKS_NO_MATCHING_KEY';
      constructor(t = 'no applicable key found in the JSON Web Key Set', r) {
        super(t, r);
      }
    }
    class I extends v {
      [Symbol.asyncIterator] = async function* () {};
      static code = 'ERR_JWKS_MULTIPLE_MATCHING_KEYS';
      code = 'ERR_JWKS_MULTIPLE_MATCHING_KEYS';
      constructor(t = 'multiple matching keys found in the JSON Web Key Set', r) {
        super(t, r);
      }
    }
    class S extends v {
      static code = 'ERR_JWKS_TIMEOUT';
      code = 'ERR_JWKS_TIMEOUT';
      constructor(t = 'request timed out', r) {
        super(t, r);
      }
    }
    class O extends v {
      static code = 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED';
      code = 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED';
      constructor(t = 'signature verification failed', r) {
        super(t, r);
      }
    }
    let N = new TextEncoder(),
      A = new TextDecoder(),
      E = new TextDecoder('utf-8', { fatal: !0 }),
      T = /[^\x00-\x7f]/;
    function D(t) {
      if ('string' == typeof t && t.length >= 128) {
        if (T.test(t)) throw TypeError('non-ASCII string encountered in encode()');
        return N.encode(t);
      }
      let r = new Uint8Array(t.length);
      for (let n = 0; n < t.length; n++) {
        let i = t.charCodeAt(n);
        if (i > 127) throw TypeError('non-ASCII string encountered in encode()');
        r[n] = i;
      }
      return r;
    }
    function P(t) {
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
        })('string' == typeof t ? t : A.decode(t), !0);
      } catch (t) {
        throw TypeError('The input to be decoded is not correctly encoded.', { cause: t });
      }
    }
    function z(t) {
      if ('object' != typeof t || null === t || '[object Object]' !== Object.prototype.toString.call(t))
        return !1;
      let r = Object.getPrototypeOf(t);
      return null === r || null === Object.getPrototypeOf(r);
    }
    function U(t) {
      return z(t) && Array.isArray(t.keys) && Array.from(t.keys).every(z);
    }
    function R(t, r, n) {
      try {
        return P(t);
      } catch {
        throw new n(`Failed to base64url decode the ${r}`);
      }
    }
    let j = { __proto__: null, b64: !0 };
    async function C(t, n, i) {
      let a,
        o,
        { alg: s, secret: u } = t,
        l = 'decrypt' === i || 'sign' === i;
      if (u && n instanceof Uint8Array) return n;
      if (z(n)) {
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
          throw B(s, n, u);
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
          return P(a.k);
        if (!Object.isFrozen(n)) {
          let { key_ops: t } = n;
          (Array.isArray(t) && Object.freeze(t), Object.freeze(n));
        }
      } else {
        if (!M(n)) throw B(s, n, u);
        let t = u ? 'secret' : l ? 'private' : 'public';
        if (n.type !== t && (u || ['secret', 'public', 'private'].includes(n.type)))
          throw TypeError(`${n[Symbol.toStringTag]} instances must be of type "${t}" for the ${s} algorithm`);
        if (L(n)) return n;
        if ('secret' === (o = n).type) return o.export();
      }
      let d = (r ||= new WeakMap()).get(n);
      if (d?.[s]) return d[s];
      if ((d || r.set(n, (d = {})), o && 'function' == typeof o.toCryptoKey)) {
        let r = 'public' === o.type,
          n = Z[o.asymmetricKeyDetails?.namedCurve],
          i = t.resolve?.({ crv: n, asymmetricKeyType: o.asymmetricKeyType }) ?? t.subtle;
        return (d[s] = o.toCryptoKey(i, r, t.usages[+!r]));
      }
      return (((a ??= o.export({ format: 'jwk' })).alg = s), (d[s] = await J(t, a)));
    }
    let Z = { __proto__: null, prime256v1: 'P-256', secp384r1: 'P-384', secp521r1: 'P-521' },
      L = (t) => {
        if (t?.[Symbol.toStringTag] === 'CryptoKey') return !0;
        try {
          return t instanceof CryptoKey;
        } catch {
          return !1;
        }
      },
      M = (t) => L(t) || t?.[Symbol.toStringTag] === 'KeyObject';
    function B(t, r, n) {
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
    let F = (t, r = 'algorithm.name') =>
      TypeError(`CryptoKey does not support this operation, its ${r} must be ${t}`);
    function V(t) {
      return { __proto__: null, ...t };
    }
    async function J(t, r, n) {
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
    async function W(t, r, n, i = !1) {
      return (
        t instanceof Uint8Array && (t = await crypto.subtle.importKey('raw', t, r, i, [n])),
        (function (t, r, n) {
          let i = t.algorithm;
          if (i.name !== r.name) throw F(r.name);
          if (r.hash && i.hash?.name !== r.hash) throw F(r.hash, 'algorithm.hash');
          if (r.namedCurve && i.namedCurve !== r.namedCurve) throw F(r.namedCurve, 'algorithm.namedCurve');
          if (void 0 !== r.length && i.length !== r.length) throw F(r.length, 'algorithm.length');
          if (n && !t.usages.includes(n))
            throw TypeError(`CryptoKey does not support this operation, its usages must include ${n}.`);
        })(t, r, n),
        t
      );
    }
    let G = [['verify'], ['sign']];
    function K(t) {
      let r = { name: 'HMAC', hash: `SHA-${t}` };
      return { kty: ['oct'], secret: !0, subtle: r, signing: r, usages: G };
    }
    function H(t, r) {
      let n = { name: r ? 'RSA-PSS' : 'RSASSA-PKCS1-v1_5', hash: `SHA-${t}` };
      return {
        kty: ['RSA'],
        subtle: n,
        signing: r ? { ...n, saltLength: r } : n,
        usages: G,
        minRsaBits: 2048,
      };
    }
    function q(t, r) {
      return {
        kty: ['EC'],
        crv: t,
        subtle: { name: 'ECDSA', namedCurve: t },
        signing: { name: 'ECDSA', hash: `SHA-${r}` },
        usages: G,
      };
    }
    function X() {
      let t = { name: 'Ed25519' };
      return { kty: ['OKP'], crv: 'Ed25519', subtle: t, signing: t, usages: G };
    }
    function Y(t) {
      let r = { name: `ML-DSA-${t}` };
      return { kty: ['AKP'], subtle: r, signing: r, usages: G };
    }
    let Q = (function (t) {
      let r = { __proto__: null };
      for (let n in t) r[n] = { ...t[n], alg: n };
      return r;
    })({
      HS256: K(256),
      HS384: K(384),
      HS512: K(512),
      RS256: H(256),
      RS384: H(384),
      RS512: H(512),
      PS256: H(256, 32),
      PS384: H(384, 48),
      PS512: H(512, 64),
      ES256: q('P-256', 256),
      ES384: q('P-384', 384),
      ES512: q('P-521', 512),
      EdDSA: X(),
      Ed25519: X(),
      'ML-DSA-44': Y(44),
      'ML-DSA-65': Y(65),
      'ML-DSA-87': Y(87),
    });
    async function ee(t, r, n) {
      let i = t.get(r) || t.set(r, {}).get(r),
        { alg: a } = n;
      if (void 0 === i[a]) {
        let t = J(n, r, !0)
          .then((t) => {
            if ('public' !== t.type) throw new w('JSON Web Key Set members must be public keys');
            return ((i[a] = t), t);
          })
          .catch((r) => {
            throw (i[a] === t && delete i[a], r);
          });
        i[a] = t;
      }
      return i[a];
    }
    function et(t) {
      let r;
      try {
        r = structuredClone(t);
      } catch {}
      if (!U(r)) throw new w('JSON Web Key Set malformed');
      let n = r.keys.map((t) => {
          let r = V(t);
          return (Array.isArray(r.key_ops) && (r.key_ops = [...r.key_ops]), r);
        }),
        i = new WeakMap();
      return Object.defineProperty(
        async (t, a) => {
          let { alg: o, kid: s } = { ...t, ...a?.header },
            u = 'string' == typeof o ? Q[o] : void 0;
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
          if (!c) throw new k();
          if (1 !== c) {
            let t = new I();
            throw (
              (t[Symbol.asyncIterator] = async function* () {
                for (let t of l)
                  try {
                    yield await ee(i, t, u);
                  } catch {}
              }),
              t
            );
          }
          return ee(i, d, u);
        },
        'jwks',
        { value: () => structuredClone(r) },
      );
    }
    (typeof navigator > 'u' || !navigator.userAgent?.startsWith?.('Mozilla/5.0 ')) && (n = 'jose/v6.2.12');
    let er = Symbol();
    async function en(t, r, n, i = fetch) {
      let a = await i(t, { method: 'GET', signal: n, redirect: 'manual', headers: r }).catch((t) => {
        throw 'TimeoutError' === t.name ? new S() : t;
      });
      if (200 !== a.status) throw new v('Expected 200 OK from the JSON Web Key Set HTTP response');
      try {
        return await a.json();
      } catch {
        throw new v('Failed to parse the JSON Web Key Set HTTP response as JSON');
      }
    }
    let ei = Symbol();
    function ea(t, r) {
      return Number.isFinite(t) && Date.now() < t + r;
    }
    function eo(t, r, n) {
      if (Number.isNaN(t)) throw TypeError(`"${n}" option must not be NaN`);
      return 'number' == typeof t ? t : r;
    }
    function es(t) {
      try {
        return D(t);
      } catch {
        throw new _('JWS Compact Serialization payload must use only ASCII characters');
      }
    }
    async function eu(t, r, n, i, a) {
      let { protected: o, header: s, payload: u } = t,
        l =
          a ??
          (void 0 === o
            ? {}
            : (function (t, r, n) {
                let i;
                try {
                  i = JSON.parse(E.decode(P(t)));
                } catch {
                  throw new r(n);
                }
                if (!z(i)) throw new r(n);
                return i;
              })(o, _, 'JWS Protected Header is invalid'));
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
        throw new _('JWS Protected and JWS Unprotected Header Parameter names must be disjoint');
      let d = { ...l, ...s },
        c = (function (t, r) {
          if (r.includes('b64')) {
            let r = t.b64;
            if ('boolean' != typeof r)
              throw new _('The "b64" (base64url-encode payload) Header Parameter must be a boolean');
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
          })(_, j, r[1], l, d),
        ),
        { alg: f } = d;
      if ('string' != typeof f || !f)
        throw new _('JWS "alg" (Algorithm) Header Parameter missing or invalid');
      if (r[0] && !r[0].has(f)) throw new b('"alg" (Algorithm) Header Parameter value not allowed');
      if (c) {
        if ('string' != typeof u) throw new _('JWS Payload must be a string');
      } else if ('string' != typeof u && !(u instanceof Uint8Array))
        throw new _('JWS Payload must be a string or an Uint8Array instance');
      let m = c || 'string' != typeof u ? u : i(u),
        p = !1;
      'function' == typeof n && ((n = await n(l, t)), (p = !0));
      let g = (function (t) {
          let r = 'string' == typeof t ? Q[t] : void 0;
          if (!r) throw new $(`alg ${t} is not supported either by JOSE or your javascript runtime`);
          return r;
        })(f),
        v = (function (...t) {
          let r = new Uint8Array(t.reduce((t, { length: r }) => t + r, 0)),
            n = 0;
          for (let i of t) (r.set(i, n), (n += i.length));
          return r;
        })(
          void 0 !== o ? D(o) : new Uint8Array(),
          D('.'),
          'string' == typeof m
            ? (r[2] ??= (function (t, r, n) {
                try {
                  return D(t);
                } catch {
                  throw new n(`The ${r} is not a valid base64url string`);
                }
              })(m, 'payload', _))
            : m,
        ),
        h = R(t.signature, 'signature', _),
        y = await C(g, n, 'verify'),
        x = await W(y, g.subtle, 'verify');
      g.minRsaBits &&
        (function (t, r) {
          let { modulusLength: n } = r.algorithm;
          if ('number' != typeof n || n < 2048)
            throw TypeError(`${t} requires key modulusLength to be 2048 bits or larger`);
        })(g.alg, x);
      let w = !1;
      try {
        w = await crypto.subtle.verify(g.signing, x, h, v);
      } catch {}
      if (!w) throw new O();
      let k = { payload: 'string' == typeof m ? R(m, 'payload', _) : m };
      return (
        void 0 !== o && (k.protectedHeader = l),
        void 0 !== s && (k.unprotectedHeader = s),
        p ? [{ ...k, key: y }, c] : [k, c]
      );
    }
    async function el(t, r, n) {
      if ((t instanceof Uint8Array && (t = A.decode(t)), 'string' != typeof t))
        throw new _('Compact JWS must be a string or Uint8Array');
      let { 0: i, 1: a, 2: o, length: s } = t.split('.');
      if (3 !== s) throw new _('Invalid Compact JWS');
      return eu({ payload: a, protected: i, signature: o }, r, n, es);
    }
    let ed = { s: 1, m: 60, h: 3600, d: 86400, w: 604800, y: 0x1e187e0 },
      ec =
        /^(\+|\-)? ?(\d+|\d+\.\d+) ?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)(?: (ago|from now))?$/i,
      ef = 'check_failed';
    function em() {
      throw TypeError('Invalid time period format');
    }
    function ep(t) {
      'string' != typeof t && em();
      let r = ec.exec(t);
      (!r || (r[4] && r[1])) && em();
      let n = Math.round(parseFloat(r[2]) * ed[r[3][0].toLowerCase()]);
      return (Number.isFinite(n) || em(), '-' === r[1] || 'ago' === r[4] ? -n : n);
    }
    function eg(t, r) {
      if (!Number.isFinite(r)) throw TypeError(`Invalid ${t} input`);
      return r;
    }
    let ev = (t) => {
      let r = t.toLowerCase();
      return t.includes('/') ? r : `application/${r}`;
    };
    function eh(t, r, n = !1) {
      let i = t[r];
      if (!(void 0 === i && !n)) {
        if ('number' != typeof i) throw new h(`"${r}" claim must be a number`, t, r, 'invalid');
        return i;
      }
    }
    function ey(t, r) {
      throw new h(`unexpected "${r}" claim value`, t, r, ef);
    }
    async function eb(t, r, n) {
      let [i, a] = await el(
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
      if (!a) throw new x('JWTs MUST NOT use unencoded payload');
      let o = (function (t, r, n = {}) {
        let i, a, o;
        try {
          i = JSON.parse(E.decode(r));
        } catch {}
        if (!z(i)) throw new x('JWT Claims Set must be a top-level JSON object');
        let { typ: s } = n;
        if (void 0 !== s && ('string' != typeof t.typ || ev(t.typ) !== ev(s)))
          throw new h('unexpected "typ" JWT header value', i, 'typ', ef);
        let { requiredClaims: u = [], issuer: l, subject: d, audience: c, maxTokenAge: f } = n,
          m = [...u];
        for (let t of (void 0 !== f && m.push('iat'),
        void 0 !== c && m.push('aud'),
        void 0 !== d && m.push('sub'),
        void 0 !== l && m.push('iss'),
        new Set(m.reverse())))
          if (!Object.hasOwn(i, t)) throw new h(`missing required "${t}" claim`, i, t, 'missing');
        (void 0 === l || (Array.isArray(l) ? l : [l]).includes(i.iss) || ey(i, 'iss'),
          void 0 !== d && i.sub !== d && ey(i, 'sub'),
          void 0 === c ||
            ((a = i.aud),
            (o = 'string' == typeof c ? [c] : c),
            'string' == typeof a ? o.includes(a) : !!Array.isArray(a) && o.some((t) => a.includes(t))) ||
            ey(i, 'aud'));
        let { clockTolerance: p } = n,
          g = 0;
        if ('string' == typeof p) g = ep(p);
        else if (void 0 !== p) {
          if ('number' != typeof p) throw TypeError('Invalid clockTolerance option type');
          g = p;
        }
        eg('clockTolerance option', g);
        let { currentDate: v } = n,
          b = eg('currentDate option', Math.floor((void 0 === v ? new Date() : v).getTime() / 1e3)),
          $ = eh(i, 'iat', void 0 !== f),
          _ = eh(i, 'nbf');
        if (void 0 !== _ && _ > b + g) throw new h('"nbf" claim timestamp check failed', i, 'nbf', ef);
        let w = eh(i, 'exp');
        if (void 0 !== w && w <= b - g) throw new y('"exp" claim timestamp check failed', i, 'exp', ef);
        if (void 0 !== f) {
          let t = b - $;
          if (t - g > eg('maxTokenAge option', 'number' == typeof f ? f : ep(f)))
            throw new y('"iat" claim timestamp check failed (too far in the past)', i, 'iat', ef);
          if (t < -g)
            throw new h('"iat" claim timestamp check failed (it should be in the past)', i, 'iat', ef);
        }
        return i;
      })(i.protectedHeader, i.payload, n);
      return { ...i, payload: o };
    }
    function e$(t) {
      return t;
    }
    function e_(t) {
      return t;
    }
    function ex() {
      return (t) => t;
    }
    function ew(t) {}
    function ek(t) {
      throw Error('Unexpected value in exhaustive check');
    }
    function eI(t) {}
    function eS(t) {
      let r = Object.values(t).filter((t) => 'number' == typeof t);
      return Object.entries(t)
        .filter(([t, n]) => -1 === r.indexOf(+t))
        .map(([t, r]) => r);
    }
    function eO(t, r = '|') {
      return t.map((t) => e8(t)).join(r);
    }
    function eN(t, r) {
      return 'bigint' == typeof r ? r.toString() : r;
    }
    (t.s([], 66242), t.i(66242), t.s([], 67930), t.i(67930));
    class eA {
      constructor(t) {
        ((this._getter = t), (this._value = void 0));
      }
      get value() {
        let t = this._getter;
        return (void 0 !== t && ((this._value = t()), (this._getter = void 0)), this._value);
      }
    }
    function eE(t) {
      return new eA(t);
    }
    function eT(t) {
      return null == t;
    }
    function eD(t) {
      let r = +!!t.startsWith('^'),
        n = t.endsWith('$') ? t.length - 1 : t.length;
      return t.slice(r, n);
    }
    function eP(t, r) {
      let n = t / r,
        i = Math.round(n),
        a = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
      return Math.abs(n - i) < a ? 0 : n - i;
    }
    let ez = Symbol('evaluating');
    function eU(t, r, n) {
      let i;
      Object.defineProperty(t, r, {
        get() {
          if (i !== ez) return (void 0 === i && ((i = ez), (i = n())), i);
        },
        set(n) {
          Object.defineProperty(t, r, { value: n });
        },
        configurable: !0,
      });
    }
    function eR(t) {
      return Object.create(Object.getPrototypeOf(t), Object.getOwnPropertyDescriptors(t));
    }
    function ej(t, r, n) {
      Object.defineProperty(t, r, { value: n, writable: !0, enumerable: !0, configurable: !0 });
    }
    function eC(t) {
      let r = Object.getOwnPropertyDescriptor(t, 'shape');
      return r?.get ? r.get.raw : r?.value;
    }
    function eZ(t) {
      return eC(t._zod.def) ?? t._zod.def.shape;
    }
    function eL(t, r, n) {
      Object.defineProperty(t, r, {
        get() {
          let t = n();
          return (ej(this, r, t), t);
        },
        enumerable: !0,
        configurable: !0,
      });
    }
    function eM(t, r, n) {
      r in t ? ej(t, r, n) : (t[r] = n);
    }
    function eB(t, r, n, i) {
      let a = eZ(r);
      for (let o of n) {
        let n = Object.getOwnPropertyDescriptor(a, o);
        n.enumerable &&
          (n.get
            ? eL(t, o, () => {
                let t = r._zod.def.shape[o];
                return i ? i(t, o) : t;
              })
            : eM(t, o, i ? i(n.value, o) : n.value));
      }
    }
    function eF(...t) {
      let r = {};
      for (let n of t) Object.assign(r, Object.getOwnPropertyDescriptors(n));
      return Object.defineProperties({}, r);
    }
    function eV(t) {
      return eF(t._zod.def);
    }
    function eJ(t, r) {
      return r ? r.reduce((t, r) => t?.[r], t) : t;
    }
    function eW(t) {
      let r = Object.keys(t);
      return Promise.all(r.map((r) => t[r])).then((t) => {
        let n = {};
        for (let i = 0; i < r.length; i++) n[r[i]] = t[i];
        return n;
      });
    }
    function eG(t = 10) {
      let r = 'abcdefghijklmnopqrstuvwxyz',
        n = '';
      for (let i = 0; i < t; i++) n += r[Math.floor(Math.random() * r.length)];
      return n;
    }
    function eK(t) {
      return JSON.stringify(t);
    }
    function eH(t) {
      return t
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
    }
    let eq = 'captureStackTrace' in Error ? Error.captureStackTrace : (...t) => {};
    function eX(t) {
      return 'object' == typeof t && null !== t && !Array.isArray(t);
    }
    let eY = eE(() => {
      if (tH.jitless || ('u' > typeof navigator && navigator?.userAgent?.includes('Cloudflare'))) return !1;
      try {
        return (Function(''), !0);
      } catch (t) {
        return !1;
      }
    });
    function eQ(t) {
      if (!1 === eX(t)) return !1;
      let r = t.constructor;
      if (void 0 === r || 'function' != typeof r) return !0;
      let n = r.prototype;
      return !1 !== eX(n) && !1 !== Object.prototype.hasOwnProperty.call(n, 'isPrototypeOf');
    }
    function e0(t) {
      return eQ(t)
        ? { ...t }
        : Array.isArray(t)
          ? [...t]
          : t instanceof Map
            ? new Map(t)
            : t instanceof Set
              ? new Set(t)
              : t;
    }
    function e1(t) {
      let r = 0;
      for (let n in t) Object.prototype.hasOwnProperty.call(t, n) && r++;
      return r;
    }
    let e4 = (t) => {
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
      e6 = new Set(['string', 'number', 'symbol']),
      e2 = new Set(['string', 'number', 'bigint', 'boolean', 'symbol', 'undefined']);
    function e9(t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    function e3(t, r, n) {
      let i = new t._zod.constr(r ?? t._zod.def);
      return ((!r || n?.parent) && (i._zod.parent = t), i);
    }
    function e5(t) {
      if (!t) return {};
      if ('string' == typeof t) return { error: () => t };
      if (t?.message !== void 0) {
        if (t?.error !== void 0) throw Error('Cannot specify both `message` and `error` params');
        t.error = t.message;
      }
      return (delete t.message, 'string' == typeof t.error) ? { ...t, error: () => t.error } : t;
    }
    function e7(t) {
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
    function e8(t) {
      return 'bigint' == typeof t ? t.toString() + 'n' : 'string' == typeof t ? `"${t}"` : `${t}`;
    }
    function te(t) {
      return Object.keys(t).filter((r) => void 0 !== t[r]._zod.optin && 'optional' === t[r]._zod.optout);
    }
    let tt = {
        safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
        int32: [-0x80000000, 0x7fffffff],
        uint32: [0, 0xffffffff],
        float32: [-34028234663852886e22, 34028234663852886e22],
        float64: [-Number.MAX_VALUE, Number.MAX_VALUE],
      },
      tr = {
        int64: [BigInt('-9223372036854775808'), BigInt('9223372036854775807')],
        uint64: [BigInt(0), BigInt('18446744073709551615')],
      };
    function tn(t, r) {
      let n = t._zod.def,
        i = n.checks;
      if (i && i.length > 0) throw Error('.pick() cannot be used on object schemas containing refinements');
      let a = {};
      return (eB(a, t, ti(t, r)), e3(t, eF(n, { shape: a, checks: [] })));
    }
    function ti(t, r) {
      let n = eZ(t),
        i = [];
      for (let t of Reflect.ownKeys(r)) {
        if (!Object.getOwnPropertyDescriptor(n, t)?.enumerable)
          throw Error(`Unrecognized key: "${String(t)}"`);
        r[t] && i.push(t);
      }
      return i;
    }
    function ta(t, r) {
      let n = t._zod.def,
        i = n.checks;
      if (i && i.length > 0) throw Error('.omit() cannot be used on object schemas containing refinements');
      let a = new Set(ti(t, r)),
        o = {};
      return (
        eB(
          o,
          t,
          Reflect.ownKeys(eZ(t)).filter((t) => !a.has(t)),
        ),
        e3(t, eF(n, { shape: o, checks: [] }))
      );
    }
    function to(t, r) {
      if (!eQ(r)) throw Error('Invalid input to extend: expected a plain object');
      let n = t._zod.def.checks;
      if (n && n.length > 0) {
        let n = eZ(t);
        for (let t of Reflect.ownKeys(r))
          if (void 0 !== Object.getOwnPropertyDescriptor(n, t))
            throw Error(
              'Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.',
            );
      }
      return e3(t, eF(t._zod.def, { shape: ts(t, r) }));
    }
    function ts(t, r) {
      let n = {};
      eB(n, t, Reflect.ownKeys(eZ(t)));
      for (let t of Reflect.ownKeys(r)) {
        let i = Object.getOwnPropertyDescriptor(r, t);
        i.enumerable && (i.get ? eL(n, t, () => r[t]) : eM(n, t, i.value));
      }
      return n;
    }
    function tu(t, r) {
      if (!eQ(r)) throw Error('Invalid input to safeExtend: expected a plain object');
      return e3(t, eF(t._zod.def, { shape: ts(t, r) }));
    }
    function tl(t, r) {
      if (!r?._zod?.def)
        throw Error(
          'Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.',
        );
      if (t._zod.def.checks?.length)
        throw Error(
          '.merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.',
        );
      let n = {};
      (eB(n, t, Reflect.ownKeys(eZ(t))), eB(n, r, Reflect.ownKeys(eZ(r))));
      let i = eF(t._zod.def, {
        shape: n,
        get catchall() {
          return r._zod.def.catchall;
        },
        checks: r._zod.def.checks ?? [],
      });
      return e3(t, i);
    }
    function td(t, r, n, i = 'partial') {
      let a = r._zod.def.checks;
      if (a && a.length > 0) throw Error(`.${i}() cannot be used on object schemas containing refinements`);
      let o = n ? new Set(ti(r, n)) : void 0,
        s = {};
      return (
        eB(
          s,
          r,
          Reflect.ownKeys(eZ(r)),
          t && ((r, n) => (o && !o.has(n) ? r : new t({ type: 'optional', innerType: r }))),
        ),
        e3(r, eF(r._zod.def, { shape: s, checks: [] }))
      );
    }
    function tc(t, r, n) {
      let i = n ? new Set(ti(r, n)) : void 0,
        a = {};
      return (
        eB(a, r, Reflect.ownKeys(eZ(r)), (r, n) =>
          i && !i.has(n) ? r : new t({ type: 'nonoptional', innerType: r }),
        ),
        e3(r, eF(r._zod.def, { shape: a }))
      );
    }
    function tf(t, r = 0) {
      if (!0 === t.aborted) return !0;
      for (let n = r; n < t.issues.length; n++) if (t.issues[n]?.continue !== !0) return !0;
      return !1;
    }
    function tm(t, r = 0) {
      if (!0 === t.aborted) return !0;
      for (let n = r; n < t.issues.length; n++) if (t.issues[n]?.continue === !1) return !0;
      return !1;
    }
    function tp(t, r) {
      return r.map((r) => (r.path ?? (r.path = []), r.path.unshift(t), r));
    }
    function tg(t) {
      return 'string' == typeof t ? t : t?.message;
    }
    function tv(t, r, n) {
      var i;
      for (let a = r; a < t.length; a++) (i = t[a]).schema ?? (i.schema = n);
    }
    function th(t, r, n) {
      let i = t.inst?._zod?.traits;
      i?.has('$ZodType') && (i.has('$ZodCheck') ? (t.schema ?? (t.schema = t.inst)) : (t.schema = t.inst));
      let a = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0,
        o = t.message
          ? t.message
          : (tg(t.inst?._zod.def?.error?.(t)) ??
            tg(a?.(t)) ??
            tg(r?.error?.(t)) ??
            tg(n.customError?.(t)) ??
            tg(n.localeError?.(t)) ??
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
    function ty(t) {
      return t instanceof Set ? 'set' : t instanceof Map ? 'map' : t instanceof File ? 'file' : 'unknown';
    }
    let tb = /[\uD800-\uDBFF]/;
    function t$(t) {
      let r = t.length;
      if (!tb.test(t)) return r;
      let n = r;
      for (let i = 0; i < r - 1; i++)
        (64512 & t.charCodeAt(i)) == 55296 && (64512 & t.charCodeAt(i + 1)) == 56320 && (n--, i++);
      return n;
    }
    function t_(t) {
      return Array.isArray(t) ? 'array' : 'string' == typeof t ? 'string' : 'unknown';
    }
    function tx(t) {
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
    function tw(...t) {
      let [r, n, i] = t;
      return 'string' == typeof r ? { message: r, code: 'custom', input: n, inst: i } : { ...r };
    }
    function tk(t) {
      return Object.entries(t)
        .filter(([t, r]) => Number.isNaN(Number.parseInt(t, 10)))
        .map((t) => t[1]);
    }
    function tI(t) {
      let r = atob(t),
        n = new Uint8Array(r.length);
      for (let t = 0; t < r.length; t++) n[t] = r.charCodeAt(t);
      return n;
    }
    function tS(t) {
      let r = '';
      for (let n = 0; n < t.length; n++) r += String.fromCharCode(t[n]);
      return btoa(r);
    }
    function tO(t) {
      let r = t.replace(/-/g, '+').replace(/_/g, '/'),
        n = '='.repeat((4 - (r.length % 4)) % 4);
      return tI(r + n);
    }
    function tN(t) {
      return tS(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
    }
    function tA(t) {
      let r = t.replace(/^0x/, '');
      if (r.length % 2 != 0) throw Error('Invalid hex string length');
      let n = new Uint8Array(r.length / 2);
      for (let t = 0; t < r.length; t += 2) n[t / 2] = Number.parseInt(r.slice(t, t + 2), 16);
      return n;
    }
    function tE(t) {
      return Array.from(t)
        .map((t) => t.toString(16).padStart(2, '0'))
        .join('');
    }
    class tT {
      constructor(...t) {}
    }
    function tD(t, r) {
      for (let n in r) {
        let i = Object.getOwnPropertyDescriptor(r, n);
        i.get
          ? Object.defineProperty(t, n, { ...i, enumerable: !1 })
          : (function (t, r, n) {
              Object.defineProperty(t, r, {
                configurable: !0,
                get() {
                  return this == null ? n : tP(this, r, n.bind(this));
                },
                set(t) {
                  tP(this, r, t);
                },
              });
            })(t, n, i.value);
      }
    }
    function tP(t, r, n, i = !0) {
      return (Object.defineProperty(t, r, { configurable: !0, writable: !0, enumerable: i, value: n }), n);
    }
    function tz(t, r, n) {
      return tP(t, r, n, !1);
    }
    function tU(t, r) {
      for (let n in t) {
        let i = t[n];
        Object.defineProperty(r, n, {
          configurable: !0,
          enumerable: !0,
          get() {
            return tP(this, n, i(this));
          },
          set(t) {
            tP(this, n, t);
          },
        });
      }
      return r;
    }
    let tR = !1,
      tj = {
        configurable: !0,
        get() {
          tR = !0;
        },
      };
    function tC(t, r, n) {
      let a = Object.getPrototypeOf(t._zod);
      if (r in a && i !== t._zod) {
        i = void 0;
        return;
      }
      ((i = t._zod),
        Object.defineProperty(a, r, {
          configurable: !0,
          get() {
            Object.defineProperty(this, r, tj);
            let t = tR;
            tR = !1;
            try {
              let i = n(this);
              return (
                tR
                  ? delete this[r]
                  : Object.defineProperty(this, r, { configurable: !0, writable: !0, value: i }),
                (tR = tR || t),
                i
              );
            } catch (n) {
              throw (delete this[r], (tR = tR || t), n);
            }
          },
          set(t) {
            Object.defineProperty(this, r, { configurable: !0, writable: !0, value: t });
          },
        }));
    }
    function tZ(t, r, n, i) {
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
    let tL = '~constantCatch';
    function tM(t) {
      let r = () => t;
      return ((r[tL] = !0), r);
    }
    let tB = Object.freeze({ status: 'aborted' }),
      tF = { value: void 0, enumerable: !1 },
      tV = 'captureStackTrace' in Error ? Error : null;
    function tJ(t, r, n, i) {
      function a(t) {
        ((this.def = t), (this.constr = d), (this.traits = new Set()));
      }
      a.prototype = {};
      let o = n && new WeakSet();
      function s(i, s) {
        if (i._zod) {
          if (i._zod.traits.has(t)) return;
        } else {
          tF.value = new a(s);
          try {
            Object.defineProperty(i, '_zod', tF);
          } finally {
            tF.value = void 0;
          }
        }
        if ((i._zod.traits.add(t), r(i, s), o)) {
          let t = Object.getPrototypeOf(i),
            r = i._zod.constr.prototype,
            a = t;
          for (; a && a !== r;) a = Object.getPrototypeOf(a);
          let s = a ?? t;
          o.has(s) || (o.add(s), tD(s, n));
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
    let tW = Symbol('zod_brand');
    class tG extends Error {
      constructor() {
        super('Encountered Promise during synchronous parse. Use .parseAsync() instead.');
      }
    }
    class tK extends Error {
      constructor(t) {
        (super(`Encountered unidirectional transform during encode: ${t}`), (this.name = 'ZodEncodeError'));
      }
    }
    (u = globalThis).__zod_globalConfig ?? (u.__zod_globalConfig = {});
    let tH = globalThis.__zod_globalConfig;
    function tq(t) {
      return (t && Object.assign(tH, t), tH);
    }
    t.i(89409);
    let tX = {
        get: function () {
          let t = this._zod;
          return (t.message ?? (t.message = JSON.stringify(t.def, eN, 2)), t.message);
        },
        set: function (t) {
          this._zod.message = t;
        },
        enumerable: !0,
        configurable: !0,
      },
      tY = { value: void 0, enumerable: !1 },
      tQ = new WeakSet([Object.prototype, Error.prototype]),
      t0 = (t, r) => {
        ((t.name = '$ZodError'),
          (tY.value = r),
          Object.defineProperty(t, 'issues', tY),
          (tY.value = void 0),
          Object.defineProperty(t, 'message', tX));
        let n = Object.getPrototypeOf(t);
        tQ.has(n) ||
          (tQ.add(n),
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
      t1 = tJ('$ZodError', t0),
      t4 = tJ('$ZodError', t0, void 0, { Parent: Error });
    function t6(t, r = (t) => t.message) {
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
    function t2(t, r = (t) => t.message) {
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
    function t9(t, r = (t) => t.message) {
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
    function t3(t) {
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
    function t5(t) {
      let r = [];
      for (let n of [...t.issues].sort((t, r) => (t.path ?? []).length - (r.path ?? []).length))
        (r.push(`✖ ${n.message}`), n.path?.length && r.push(`  → at ${t3(n.path)}`));
      return r.join('\n');
    }
    function t7(t, r) {
      return { callee: r?.callee ?? t, Err: r?.Err };
    }
    t.s(
      [
        '$ZodError',
        0,
        t1,
        '$ZodRealError',
        0,
        t4,
        'flattenError',
        0,
        t6,
        'formatError',
        0,
        t2,
        'prettifyError',
        0,
        t5,
        'toDotPath',
        0,
        t3,
        'treeifyError',
        0,
        t9,
      ],
      31537,
    );
    let t8 = (t) => {
        let r = (n, i, a, o) => {
          let s = a ? { ...a, async: !1 } : { async: !1 },
            u = n._zod.run({ value: i, issues: [] }, s);
          if (u instanceof Promise) throw new tG();
          if (u.issues.length) {
            let n = new (o?.Err ?? t)(u.issues.map((t) => th(t, s, tq())));
            throw (eq(n, o?.callee ?? r), n);
          }
          return u.value;
        };
        return r;
      },
      re = t8(t4),
      rt = (t) => {
        let r = async (n, i, a, o) => {
          let s = a ? { ...a, async: !0 } : { async: !0 },
            u = n._zod.run({ value: i, issues: [] }, s);
          if ((u instanceof Promise && (u = await u), u.issues.length)) {
            let n = new (o?.Err ?? t)(u.issues.map((t) => th(t, s, tq())));
            throw (eq(n, o?.callee ?? r), n);
          }
          return u.value;
        };
        return r;
      },
      rr = rt(t4),
      rn = (t) => (r, n, i) => {
        let a = i ? { ...i, async: !1 } : { async: !1 },
          o = r._zod.run({ value: n, issues: [] }, a);
        if (o instanceof Promise) throw new tG();
        return o.issues.length ? ra(t, o.issues, a) : { success: !0, data: o.value };
      },
      ri = rn(t4);
    function ra(t, r, n) {
      let i;
      return {
        success: !1,
        get error() {
          return (i || ((i = new t(r.map((t) => th(t, n, tq())))), (r = void 0), (n = void 0)), i);
        },
        set error(e) {
          ((i = e), (r = void 0), (n = void 0));
        },
      };
    }
    let ro = (t) => async (r, n, i) => {
        let a = i ? { ...i, async: !0 } : { async: !0 },
          o = r._zod.run({ value: n, issues: [] }, a);
        return (
          o instanceof Promise && (o = await o),
          o.issues.length ? ra(t, o.issues, a) : { success: !0, data: o.value }
        );
      },
      rs = ro(t4),
      ru = Symbol.for('zod.compile.invalid'),
      rl = Symbol.for('zod.compile.fallback'),
      rd = (t, r, n) => {
        let i = t._zod.bag.validator;
        if (void 0 !== i) {
          if (i(r) !== ru) return !0;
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
            ? ((l[rl] = !0), (u = d({ value: o, issues: [] }, l)))
            : (u = a._zod.run({ value: o, issues: [] }, l)),
          u instanceof Promise)
        )
          throw new tG();
        return 0 === u.issues.length;
      },
      rc = async (t, r, n) => {
        let i = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 },
          a = t._zod.run({ value: r, issues: [] }, i);
        return (a instanceof Promise && (a = await a), 0 === a.issues.length);
      },
      rf = (t) => {
        let r = t8(t),
          n = (t, i, a, o) =>
            r(t, i, a ? { ...a, direction: 'backward' } : { direction: 'backward' }, t7(n, o));
        return n;
      },
      rm = rf(t4),
      rp = (t) => {
        let r = t8(t),
          n = (t, i, a, o) => r(t, i, a, t7(n, o));
        return n;
      },
      rg = rp(t4),
      rv = (t) => {
        let r = rt(t),
          n = async (t, i, a, o) => {
            let s = a ? { ...a, direction: 'backward' } : { direction: 'backward' };
            return await r(t, i, s, t7(n, o));
          };
        return n;
      },
      rh = rv(t4),
      ry = (t) => {
        let r = rt(t),
          n = async (t, i, a, o) => await r(t, i, a, t7(n, o));
        return n;
      },
      rb = ry(t4),
      r$ = (t) => (r, n, i) => {
        let a = i ? { ...i, direction: 'backward' } : { direction: 'backward' };
        return rn(t)(r, n, a);
      },
      r_ = r$(t4),
      rx = (t) => (r, n, i) => rn(t)(r, n, i),
      rw = rx(t4),
      rk = (t) => async (r, n, i) => {
        let a = i ? { ...i, direction: 'backward' } : { direction: 'backward' };
        return ro(t)(r, n, a);
      },
      rI = rk(t4),
      rS = (t) => async (r, n, i) => ro(t)(r, n, i),
      rO = rS(t4);
    (t.s(
      [
        '_decode',
        0,
        rp,
        '_decodeAsync',
        0,
        ry,
        '_encode',
        0,
        rf,
        '_encodeAsync',
        0,
        rv,
        '_parse',
        0,
        t8,
        '_parseAsync',
        0,
        rt,
        '_safeDecode',
        0,
        rx,
        '_safeDecodeAsync',
        0,
        rS,
        '_safeEncode',
        0,
        r$,
        '_safeEncodeAsync',
        0,
        rk,
        '_safeParse',
        0,
        rn,
        '_safeParseAsync',
        0,
        ro,
        'decode',
        0,
        rg,
        'decodeAsync',
        0,
        rb,
        'encode',
        0,
        rm,
        'encodeAsync',
        0,
        rh,
        'parse',
        0,
        re,
        'parseAsync',
        0,
        rr,
        'safeDecode',
        0,
        rw,
        'safeDecodeAsync',
        0,
        rO,
        'safeEncode',
        0,
        r_,
        'safeEncodeAsync',
        0,
        rI,
        'safeParse',
        0,
        ri,
        'safeParseAsync',
        0,
        rs,
        'validate',
        0,
        rd,
        'validateAsync',
        0,
        rc,
      ],
      12135,
    ),
      t.i(12135),
      t.i(31537));
    let rN = /^[cC][0-9a-z]{6,}$/,
      rA = /^[0-9a-z]+$/,
      rE = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/,
      rT = /^[0-9a-vA-V]{20}$/,
      rD = /^[A-Za-z0-9]{27}$/,
      rP = /^[a-zA-Z0-9_-]{21}$/;
    function rz(t) {
      return RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
    }
    let rU = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/,
      rR = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/,
      rj = (t) =>
        t
          ? RegExp(
              `^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`,
            )
          : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/,
      rC = rj(4),
      rZ = rj(6),
      rL = rj(7),
      rM =
        /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/,
      rB = /^[^\s@"]{1,64}@[^\s@]{1,255}$/u;
    function rF() {
      return RegExp(
        '^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$',
        'u',
      );
    }
    let rV =
        /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/,
      rJ =
        /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/,
      rW = (t) => {
        let r = e9(t ?? ':');
        return RegExp(`^(?:[0-9A-F]{2}${r}){5}[0-9A-F]{2}$|^(?:[0-9a-f]{2}${r}){5}[0-9a-f]{2}$`);
      },
      rG =
        /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/,
      rK =
        /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/,
      rH = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/,
      rq = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/,
      rX =
        /^(?=.{1,253}\.?$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[-0-9a-zA-Z]{0,61}[0-9a-zA-Z])?)*\.?$/,
      rY = /^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/,
      rQ = /^https?$/,
      r0 = /^\+[1-9]\d{6,14}$/,
      r1 = /^\d(?:[ -]?\d){11,18}$/,
      r4 =
        /^(?:AED|AFN|ALL|AMD|AOA|ARS|AUD|AWG|AZN|BAM|BBD|BDT|BHD|BIF|BMD|BND|BOB|BOV|BRL|BSD|BTN|BWP|BYN|BZD|CAD|CDF|CHE|CHF|CHW|CLF|CLP|CNY|COP|COU|CRC|CUP|CVE|CZK|DJF|DKK|DOP|DZD|EGP|ERN|ETB|EUR|FJD|FKP|GBP|GEL|GHS|GIP|GMD|GNF|GTQ|GYD|HKD|HNL|HTG|HUF|IDR|ILS|INR|IQD|IRR|ISK|JMD|JOD|JPY|KES|KGS|KHR|KMF|KPW|KRW|KWD|KYD|KZT|LAK|LBP|LKR|LRD|LSL|LYD|MAD|MDL|MGA|MKD|MMK|MNT|MOP|MRU|MUR|MVR|MWK|MXN|MXV|MYR|MZN|NAD|NGN|NIO|NOK|NPR|NZD|OMR|PAB|PEN|PGK|PHP|PKR|PLN|PYG|QAR|RON|RSD|RUB|RWF|SAR|SBD|SCR|SDG|SEK|SGD|SHP|SLE|SOS|SRD|SSP|STN|SVC|SYP|SZL|THB|TJS|TMT|TND|TOP|TRY|TTD|TWD|TZS|UAH|UGX|USD|USN|UYI|UYU|UYW|UZS|VED|VES|VND|VUV|WST|XAD|XAF|XAG|XAU|XBA|XBB|XBC|XBD|XCD|XCG|XDR|XOF|XPD|XPF|XPT|XSU|XTS|XUA|XXX|YER|ZAR|ZMW|ZWG)$/,
      r6 = /^[A-Z]{2}(?!00|01|99)\d{2}[A-Z0-9]{11,30}$/,
      r2 =
        '(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))',
      r9 = RegExp(`^${r2}$`);
    function r3(t) {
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
    function r5(t) {
      return RegExp(`^${r3(t)}$`);
    }
    function r7(t) {
      let r = ['Z'];
      t.offset && r.push('([+-](?:[01]\\d|2[0-3]):[0-5]\\d)');
      let n = `${r3({ precision: t.precision, seconds: !0 })}(?:${r.join('|')})`,
        i = t.local ? `${n}|${r3({ precision: t.precision })}` : n;
      return RegExp(`^${r2}T(?:${i})$`);
    }
    let r8 = /^[\s\S]{0,}$/,
      ne = (t) => {
        let r = t ? `[\\s\\S]{${t?.minimum ?? 0},${t?.maximum ?? ''}}` : '[\\s\\S]*';
        return RegExp(`^${r}$`);
      },
      nt = /^-?\d+n?$/,
      nr = /^-?\d+$/,
      nn = /^-?\d+(?:\.\d+)?$/,
      ni = /^(?:true|false)$/i,
      na = /^null$/i,
      no = /^undefined$/i,
      ns = /^[^A-Z]*$/,
      nu = /^[^a-z]*$/,
      nl = /^[0-9a-fA-F]*$/;
    function nd(t, r) {
      return RegExp(`^[A-Za-z0-9+/]{${t}}${r}$`);
    }
    function nc(t) {
      return RegExp(`^[A-Za-z0-9_-]{${t}}$`);
    }
    let nf = nd(22, '=='),
      nm = nc(22),
      np = nd(27, '='),
      ng = nc(27),
      nv = nd(43, '='),
      nh = nc(43),
      ny = nd(64, ''),
      nb = nc(64),
      n$ = nd(86, '=='),
      n_ = nc(86);
    t.s(
      [
        'anyString',
        0,
        r8,
        'base64',
        0,
        rH,
        'base64url',
        0,
        rq,
        'bigint',
        0,
        nt,
        'boolean',
        0,
        ni,
        'browserEmail',
        0,
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/,
        'cidrv4',
        0,
        rG,
        'cidrv6',
        0,
        rK,
        'creditCard',
        0,
        r1,
        'cuid',
        0,
        rN,
        'cuid2',
        0,
        rA,
        'currencyCode',
        0,
        r4,
        'date',
        0,
        r9,
        'datetime',
        0,
        r7,
        'domain',
        0,
        rY,
        'duration',
        0,
        rU,
        'e164',
        0,
        r0,
        'email',
        0,
        rM,
        'emoji',
        0,
        rF,
        'extendedDuration',
        0,
        /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/,
        'guid',
        0,
        rR,
        'hex',
        0,
        nl,
        'hostname',
        0,
        rX,
        'html5Email',
        0,
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/,
        'httpProtocol',
        0,
        rQ,
        'iban',
        0,
        r6,
        'idnEmail',
        0,
        rB,
        'integer',
        0,
        nr,
        'ipv4',
        0,
        rV,
        'ipv6',
        0,
        rJ,
        'ksuid',
        0,
        rD,
        'lowercase',
        0,
        ns,
        'mac',
        0,
        rW,
        'md5_base64',
        0,
        nf,
        'md5_base64url',
        0,
        nm,
        'md5_hex',
        0,
        /^[0-9a-fA-F]{32}$/,
        'nanoid',
        0,
        rP,
        'nanoidOfLength',
        0,
        rz,
        'null',
        0,
        na,
        'number',
        0,
        nn,
        'rfc5322Email',
        0,
        /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
        'sha1_base64',
        0,
        np,
        'sha1_base64url',
        0,
        ng,
        'sha1_hex',
        0,
        /^[0-9a-fA-F]{40}$/,
        'sha256_base64',
        0,
        nv,
        'sha256_base64url',
        0,
        nh,
        'sha256_hex',
        0,
        /^[0-9a-fA-F]{64}$/,
        'sha384_base64',
        0,
        ny,
        'sha384_base64url',
        0,
        nb,
        'sha384_hex',
        0,
        /^[0-9a-fA-F]{96}$/,
        'sha512_base64',
        0,
        n$,
        'sha512_base64url',
        0,
        n_,
        'sha512_hex',
        0,
        /^[0-9a-fA-F]{128}$/,
        'string',
        0,
        ne,
        'time',
        0,
        r5,
        'ulid',
        0,
        rE,
        'undefined',
        0,
        no,
        'unicodeEmail',
        0,
        rB,
        'uppercase',
        0,
        nu,
        'uuid',
        0,
        rj,
        'uuid4',
        0,
        rC,
        'uuid6',
        0,
        rZ,
        'uuid7',
        0,
        rL,
        'xid',
        0,
        rT,
      ],
      84078,
    );
    let nx = tJ('$ZodCheck', (t, r) => {
        var n;
        (t._zod ?? (t._zod = {}), (t._zod.def = r), (n = t._zod).onattach ?? (n.onattach = []));
      }),
      nw = (t) => {
        let r = t.value;
        return !eT(r) && void 0 !== r.size;
      },
      nk = (t) => {
        let r = t.value;
        return !eT(r) && void 0 !== r.length;
      },
      nI = { number: 'number', bigint: 'bigint', object: 'date' },
      nS = tJ('$ZodCheckLessThan', (t, r) => {
        nx.init(t, r);
        let n = nI[typeof r.value];
        t._zod.check = (i) => {
          (r.inclusive ? i.value <= r.value : i.value < r.value) ||
            i.issues.push({
              origin: nI[typeof i.value] ?? n,
              code: 'too_big',
              maximum: 'object' == typeof r.value ? r.value.getTime() : r.value,
              input: i.value,
              inclusive: r.inclusive,
              inst: t,
              continue: !r.abort,
            });
        };
      }),
      nO = tJ('$ZodCheckGreaterThan', (t, r) => {
        nx.init(t, r);
        let n = nI[typeof r.value];
        t._zod.check = (i) => {
          (r.inclusive ? i.value >= r.value : i.value > r.value) ||
            i.issues.push({
              origin: nI[typeof i.value] ?? n,
              code: 'too_small',
              minimum: 'object' == typeof r.value ? r.value.getTime() : r.value,
              input: i.value,
              inclusive: r.inclusive,
              inst: t,
              continue: !r.abort,
            });
        };
      }),
      nN = tJ('$ZodCheckMultipleOf', (t, r) => {
        (nx.init(t, r),
          (t._zod.check = (n) => {
            if (typeof n.value != typeof r.value)
              throw Error('Cannot mix number and bigint in multiple_of check.');
            ('bigint' == typeof n.value
              ? r.value !== BigInt(0) && n.value % r.value === BigInt(0)
              : 0 === eP(n.value, r.value)) ||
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
      nA = tJ('$ZodCheckNumberFormat', (t, r) => {
        (nx.init(t, r), (r.format = r.format || 'float64'));
        let n = r.format?.includes('int'),
          i = n ? 'int' : 'number',
          [a, o] = tt[r.format];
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
      nE = tJ('$ZodCheckBigIntFormat', (t, r) => {
        nx.init(t, r);
        let [n, i] = tr[r.format];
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
      nT = tJ('$ZodCheckMaxSize', (t, r) => {
        var n;
        (nx.init(t, r),
          (n = t._zod.def).when ?? (n.when = nw),
          (t._zod.check = (n) => {
            let i = n.value;
            i.size <= r.maximum ||
              n.issues.push({
                origin: ty(i),
                code: 'too_big',
                maximum: r.maximum,
                inclusive: !0,
                input: i,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      nD = tJ('$ZodCheckMinSize', (t, r) => {
        var n;
        (nx.init(t, r),
          (n = t._zod.def).when ?? (n.when = nw),
          (t._zod.check = (n) => {
            let i = n.value;
            i.size >= r.minimum ||
              n.issues.push({
                origin: ty(i),
                code: 'too_small',
                minimum: r.minimum,
                inclusive: !0,
                input: i,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      nP = tJ('$ZodCheckSizeEquals', (t, r) => {
        var n;
        (nx.init(t, r),
          (n = t._zod.def).when ?? (n.when = nw),
          (t._zod.check = (n) => {
            let i = n.value,
              a = i.size;
            if (a === r.size) return;
            let o = a > r.size;
            n.issues.push({
              origin: ty(i),
              ...(o ? { code: 'too_big', maximum: r.size } : { code: 'too_small', minimum: r.size }),
              inclusive: !0,
              exact: !0,
              input: n.value,
              inst: t,
              continue: !r.abort,
            });
          }));
      }),
      nz = tJ('$ZodCheckMaxLength', (t, r) => {
        var n;
        (nx.init(t, r),
          (n = t._zod.def).when ?? (n.when = nk),
          (t._zod.check = (n) => {
            let i = n.value,
              a = i.length;
            if (('string' == typeof i && a > r.maximum ? t$(i) : a) <= r.maximum) return;
            let o = t_(i);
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
      nU = tJ('$ZodCheckMinLength', (t, r) => {
        var n;
        (nx.init(t, r),
          (n = t._zod.def).when ?? (n.when = nk),
          (t._zod.check = (n) => {
            let i = n.value,
              a = i.length;
            if (('string' == typeof i && a >= r.minimum && a < 2 * r.minimum ? t$(i) : a) >= r.minimum)
              return;
            let o = t_(i);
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
      nR = tJ('$ZodCheckLengthEquals', (t, r) => {
        var n;
        (nx.init(t, r),
          (n = t._zod.def).when ?? (n.when = nk),
          (t._zod.check = (n) => {
            let i = n.value,
              a = i.length,
              o = 'string' == typeof i && a >= r.length && a <= 2 * r.length ? t$(i) : a;
            if (o === r.length) return;
            let s = t_(i),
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
      nj = tJ('$ZodCheckStringFormat', (t, r) => {
        var n, i;
        (nx.init(t, r),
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
      nC = tJ('$ZodCheckRegex', (t, r) => {
        (nj.init(t, r),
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
      nZ = tJ('$ZodCheckLowerCase', (t, r) => {
        (r.pattern ?? (r.pattern = ns), nj.init(t, r));
      }),
      nL = tJ('$ZodCheckUpperCase', (t, r) => {
        (r.pattern ?? (r.pattern = nu), nj.init(t, r));
      }),
      nM = tJ('$ZodCheckIncludes', (t, r) => {
        nx.init(t, r);
        let n = e9(r.includes),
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
      nB = tJ('$ZodCheckStartsWith', (t, r) => {
        nx.init(t, r);
        let n = RegExp(`^${e9(r.prefix)}.*`);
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
      nF = tJ('$ZodCheckEndsWith', (t, r) => {
        nx.init(t, r);
        let n = RegExp(`.*${e9(r.suffix)}$`);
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
      t.issues.length && r.issues.push(...tp(n, t.issues));
    }
    let nJ = tJ('$ZodCheckProperty', (t, r) => {
        (nx.init(t, r),
          (t._zod.check = (t) => {
            let n = r.schema._zod.run({ value: t.value[r.property], issues: [] }, {});
            if (n instanceof Promise) return n.then((n) => nV(n, t, r.property));
            nV(n, t, r.property);
          }));
      }),
      nW = tJ('$ZodCheckProperties', (t, r) => {
        let n;
        (nx.init(t, r),
          tz(t, Symbol.iterator, function* () {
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
      nG = tJ('$ZodCheckMimeType', (t, r) => {
        nx.init(t, r);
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
      nK = tJ('$ZodCheckOverwrite', (t, r) => {
        (nx.init(t, r),
          (t._zod.check = (t) => {
            t.value = r.tx(t.value);
          }));
      });
    t.s(
      [
        '$ZodCheck',
        0,
        nx,
        '$ZodCheckBigIntFormat',
        0,
        nE,
        '$ZodCheckEndsWith',
        0,
        nF,
        '$ZodCheckGreaterThan',
        0,
        nO,
        '$ZodCheckIncludes',
        0,
        nM,
        '$ZodCheckLengthEquals',
        0,
        nR,
        '$ZodCheckLessThan',
        0,
        nS,
        '$ZodCheckLowerCase',
        0,
        nZ,
        '$ZodCheckMaxLength',
        0,
        nz,
        '$ZodCheckMaxSize',
        0,
        nT,
        '$ZodCheckMimeType',
        0,
        nG,
        '$ZodCheckMinLength',
        0,
        nU,
        '$ZodCheckMinSize',
        0,
        nD,
        '$ZodCheckMultipleOf',
        0,
        nN,
        '$ZodCheckNumberFormat',
        0,
        nA,
        '$ZodCheckOverwrite',
        0,
        nK,
        '$ZodCheckProperties',
        0,
        nW,
        '$ZodCheckProperty',
        0,
        nJ,
        '$ZodCheckRegex',
        0,
        nC,
        '$ZodCheckSizeEquals',
        0,
        nP,
        '$ZodCheckStartsWith',
        0,
        nB,
        '$ZodCheckStringFormat',
        0,
        nj,
        '$ZodCheckUpperCase',
        0,
        nL,
      ],
      57785,
    );
    class nH {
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
    t.s(['Doc', 0, nH], 63827);
    let nq = { major: 4, minor: 6, patch: 5 };
    t.s(['version', 0, nq], 53062);
    let nX = tJ(
        '$ZodType',
        (t, r) => {
          var n;
          (t ?? (t = {}), (t._zod.def = r), (t._zod.bag = t._zod.bag || {}), (t._zod.version = nq));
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
                let o = tf(r);
                for (let s of n) {
                  if (s._zod.def.when) {
                    if (tm(r) || !s._zod.def.when(r)) continue;
                  } else if (o) continue;
                  let n = r.issues.length,
                    u = s._zod.check(r);
                  if (u instanceof Promise && i?.async === !1) throw new tG();
                  if (a || u instanceof Promise)
                    a = (a ?? Promise.resolve()).then(async () => {
                      (await u, r.issues.length !== n && (tv(r.issues, n, t), o || (o = tf(r, n))));
                    });
                  else {
                    if (r.issues.length === n) continue;
                    (tv(r.issues, n, t), o || (o = tf(r, n)));
                  }
                }
                return a ? a.then(() => r) : r;
              },
              n = (n, i, o) => {
                if (tf(n)) return ((n.aborted = !0), n);
                let s = r(i, a, o);
                if (s instanceof Promise) {
                  if (!1 === o.async) throw new tG();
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
                if (!1 === o.async) throw new tG();
                return s.then((t) => r(t, a, o));
              }
              return r(s, a, o);
            };
          }
        },
        {
          get '~standard'() {
            return tz(this, '~standard', n0(this));
          },
          set '~standard'(value) {
            tP(this, '~standard', value);
          },
        },
      ),
      nY = (t, r) => (t.issues.length ? { issues: t.issues.map((t) => th(t, r, tq())) } : { value: t.value });
    async function nQ(t, r) {
      let n = { async: !0 };
      return nY(await t._zod.run({ value: r, issues: [] }, n), n);
    }
    function n0(t) {
      return {
        validate: (r) => {
          let n = { async: !1 };
          try {
            let i = t._zod.run({ value: r, issues: [] }, n);
            if (!(i instanceof Promise)) return nY(i, n);
          } catch (t) {}
          return nQ(t, r);
        },
        vendor: 'zod',
        version: 1,
      };
    }
    let n1 = tJ('$ZodString', (t, r) => {
        (nX.init(t, r),
          (t._zod.pattern = r.pattern ?? r8),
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
      n4 = tJ('$ZodStringFormat', (t, r) => {
        (nj.init(t, r), n1.init(t, r));
      }),
      n6 = tJ('$ZodGUID', (t, r) => {
        (r.pattern ?? (r.pattern = rR), n4.init(t, r));
      }),
      n2 = tJ('$ZodUUID', (t, r) => {
        if (r.version) {
          let t = { v1: 1, v2: 2, v3: 3, v4: 4, v5: 5, v6: 6, v7: 7, v8: 8 }[r.version];
          if (void 0 === t) throw Error(`Invalid UUID version: "${r.version}"`);
          r.pattern ?? (r.pattern = rj(t));
        } else r.pattern ?? (r.pattern = rj());
        n4.init(t, r);
      }),
      n9 = tJ('$ZodEmail', (t, r) => {
        (r.pattern ?? (r.pattern = rM), n4.init(t, r));
      });
    function n3(t) {
      try {
        if ('u' > typeof URL && 'function' == typeof URL.canParse) return URL.canParse(t);
        return (new URL(t), !0);
      } catch {
        return !1;
      }
    }
    function n5(t, r) {
      return 'normalize' in r || 'hostname' in r || 'protocol' in r ? n7(t, r) : n3(t) || 2;
    }
    function n7(t, r) {
      if (!r.normalize && r.protocol?.source === rQ.source && !/^https?:\/\//i.test(t)) return 1;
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
    let n8 = /[\t\n\r]/g;
    function ie(t) {
      return t.replace(n8, '');
    }
    function it(t, r) {
      return ((r.lastIndex = 0), r.test(t.hostname));
    }
    function ir(t, r) {
      return ((r.lastIndex = 0), r.test(t.protocol.endsWith(':') ? t.protocol.slice(0, -1) : t.protocol));
    }
    let ii = tJ('$ZodURL', (t, r) => {
        (n4.init(t, r),
          (t._zod.check = (n) => {
            try {
              let i = n.value.trim(),
                a = n5(i, r);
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
                n.value = ie(i);
                return;
              }
              (r.hostname &&
                !it(a, r.hostname) &&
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
                  !ir(a, r.protocol) &&
                  n.issues.push({
                    code: 'invalid_format',
                    format: 'url',
                    note: 'Invalid protocol',
                    pattern: r.protocol.source,
                    input: n.value,
                    inst: t,
                    continue: !r.abort,
                  }),
                (n.value = r.normalize ? a.href : ie(i)));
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
      ia = tJ('$ZodEmoji', (t, r) => {
        (r.pattern ?? (r.pattern = rF()), n4.init(t, r));
      }),
      io = tJ('$ZodNanoID', (t, r) => {
        if (void 0 !== r.length && (!Number.isInteger(r.length) || r.length < 1))
          throw Error(`Invalid nanoid length: ${r.length}`);
        (r.pattern ?? (r.pattern = void 0 === r.length ? rP : rz(r.length)), n4.init(t, r));
      }),
      is = tJ('$ZodCUID', (t, r) => {
        (r.pattern ?? (r.pattern = rN), n4.init(t, r));
      }),
      iu = tJ('$ZodCUID2', (t, r) => {
        (r.pattern ?? (r.pattern = rA), n4.init(t, r));
      }),
      il = tJ('$ZodULID', (t, r) => {
        (r.pattern ?? (r.pattern = rE), n4.init(t, r));
      }),
      id = tJ('$ZodXID', (t, r) => {
        (r.pattern ?? (r.pattern = rT), n4.init(t, r));
      }),
      ic = tJ('$ZodKSUID', (t, r) => {
        (r.pattern ?? (r.pattern = rD), n4.init(t, r));
      }),
      im = tJ('$ZodISODateTime', (t, r) => {
        (r.pattern ?? (r.pattern = r7(r)), n4.init(t, r));
      }),
      ip = tJ('$ZodISODate', (t, r) => {
        (r.pattern ?? (r.pattern = r9), n4.init(t, r));
      }),
      ig = tJ('$ZodISOTime', (t, r) => {
        (r.pattern ?? (r.pattern = r5(r)), n4.init(t, r));
      }),
      iv = tJ('$ZodISODuration', (t, r) => {
        (r.pattern ?? (r.pattern = rU), n4.init(t, r));
      }),
      ih = tJ('$ZodIPv4', (t, r) => {
        (r.pattern ?? (r.pattern = rV), n4.init(t, r));
      }),
      iy = /^[0-9a-fA-F:.]+$/;
    function ib(t) {
      return !!iy.test(t) && n3(`http://[${t}]`);
    }
    let i$ = tJ('$ZodIPv6', (t, r) => {
        (r.pattern ?? (r.pattern = rJ),
          n4.init(t, r),
          (t._zod.check = (n) => {
            ib(n.value) ||
              n.issues.push({
                code: 'invalid_format',
                format: 'ipv6',
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      i_ = tJ('$ZodMAC', (t, r) => {
        (r.pattern ?? (r.pattern = rW(r.delimiter)), n4.init(t, r));
      }),
      ix = tJ('$ZodCIDRv4', (t, r) => {
        (r.pattern ?? (r.pattern = rG), n4.init(t, r));
      });
    function iw(t) {
      let r = t.split('/');
      if (2 !== r.length) return !1;
      let [n, i] = r;
      if (!i) return !1;
      let a = Number(i);
      return `${a}` === i && !(a < 0) && !(a > 128) && ib(n);
    }
    let ik = tJ('$ZodCIDRv6', (t, r) => {
      (r.pattern ?? (r.pattern = rK),
        n4.init(t, r),
        (t._zod.check = (n) => {
          iw(n.value) ||
            n.issues.push({
              code: 'invalid_format',
              format: 'cidrv6',
              input: n.value,
              inst: t,
              continue: !r.abort,
            });
        }));
    });
    function iI(t) {
      if ('' === t) return !0;
      if (/\s/.test(t) || t.length % 4 != 0) return !1;
      try {
        return (atob(t), !0);
      } catch {
        return !1;
      }
    }
    let iS = /^[0-9a-zA-Z+/]*={0,2}$/,
      iO = tJ('$ZodBase64', (t, r) => {
        (r.pattern ?? (r.pattern = iS),
          n4.init(t, r),
          (t._zod.check = (n) => {
            iI(n.value) ||
              n.issues.push({
                code: 'invalid_format',
                format: 'base64',
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      iN = /^[A-Za-z0-9_-]*$/;
    function iA(t) {
      if (!iN.test(t)) return !1;
      let r = t.replace(/[-_]/g, (t) => ('-' === t ? '+' : '/'));
      return iI(r.padEnd(4 * Math.ceil(r.length / 4), '='));
    }
    let iE = tJ('$ZodBase64URL', (t, r) => {
        (r.pattern ?? (r.pattern = iN),
          n4.init(t, r),
          (t._zod.check = (n) => {
            iA(n.value) ||
              n.issues.push({
                code: 'invalid_format',
                format: 'base64url',
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      iT = tJ('$ZodE164', (t, r) => {
        (r.pattern ?? (r.pattern = r0), n4.init(t, r));
      }),
      iD = /[- ]/g;
    function iP(t) {
      return (
        !!r1.test(t) &&
        (function (t) {
          let r = t.length,
            n = 1,
            i = 0;
          for (; r;) {
            let a = t.charCodeAt(--r) - 48;
            ((n ^= 1), (i += n ? [0, 2, 4, 6, 8, 1, 3, 5, 7, 9][a] : a));
          }
          return i % 10 == 0;
        })(t.replace(iD, ''))
      );
    }
    let iz = tJ('$ZodCreditCard', (t, r) => {
      (r.pattern ?? (r.pattern = r1),
        n4.init(t, r),
        (t._zod.check = (n) => {
          iP(n.value) ||
            n.issues.push({
              code: 'invalid_format',
              format: 'credit_card',
              input: n.value,
              inst: t,
              continue: !r.abort,
            });
        }));
    });
    function iU(t) {
      return (
        !!r6.test(t) &&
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
    let iR = tJ('$ZodIBAN', (t, r) => {
      (r.pattern ?? (r.pattern = r6),
        n4.init(t, r),
        (t._zod.check = (n) => {
          iU(n.value) ||
            n.issues.push({
              code: 'invalid_format',
              format: 'iban',
              input: n.value,
              inst: t,
              continue: !r.abort,
            });
        }));
    });
    function ij(t, r = null) {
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
    let iC = tJ('$ZodJWT', (t, r) => {
        (n4.init(t, r),
          (t._zod.check = (n) => {
            ij(n.value, r.alg) ||
              n.issues.push({
                code: 'invalid_format',
                format: 'jwt',
                input: n.value,
                inst: t,
                continue: !r.abort,
              });
          }));
      }),
      iZ = tJ('$ZodCustomStringFormat', (t, r) => {
        (n4.init(t, r),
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
      iL = tJ('$ZodNumber', (t, r) => {
        (nX.init(t, r),
          (t._zod.pattern = nn),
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
      iM = tJ('$ZodNumberFormat', (t, r) => {
        (nA.init(t, r), iL.init(t, r));
      }),
      iB = tJ('$ZodBoolean', (t, r) => {
        (nX.init(t, r),
          (t._zod.pattern = ni),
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
      iF = tJ('$ZodBigInt', (t, r) => {
        (nX.init(t, r),
          (t._zod.pattern = nt),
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
      iV = tJ('$ZodBigIntFormat', (t, r) => {
        (nE.init(t, r), iF.init(t, r));
      }),
      iJ = tJ('$ZodSymbol', (t, r) => {
        (nX.init(t, r),
          (t._zod.parse = (r, n) => {
            let i = r.value;
            return (
              'symbol' == typeof i ||
                r.issues.push({ expected: 'symbol', code: 'invalid_type', input: i, inst: t }),
              r
            );
          }));
      }),
      iW = tJ('$ZodUndefined', (t, r) => {
        (nX.init(t, r),
          (t._zod.pattern = no),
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
      iG = tJ('$ZodNull', (t, r) => {
        (nX.init(t, r),
          (t._zod.pattern = na),
          (t._zod.values = new Set([null])),
          (t._zod.parse = (r, n) => {
            let i = r.value;
            return (
              null === i || r.issues.push({ expected: 'null', code: 'invalid_type', input: i, inst: t }),
              r
            );
          }));
      }),
      iK = tJ('$ZodAny', (t, r) => {
        (nX.init(t, r), (t._zod.parse = (t) => t));
      }),
      iH = tJ('$ZodUnknown', (t, r) => {
        (nX.init(t, r), (t._zod.parse = (t) => t));
      }),
      iq = tJ('$ZodNever', (t, r) => {
        (nX.init(t, r),
          (t._zod.parse = (r, n) => (
            r.issues.push({ expected: 'never', code: 'invalid_type', input: r.value, inst: t }),
            r
          )));
      }),
      iX = tJ('$ZodVoid', (t, r) => {
        (nX.init(t, r),
          (t._zod.parse = (r, n) => {
            let i = r.value;
            return (
              void 0 === i || r.issues.push({ expected: 'void', code: 'invalid_type', input: i, inst: t }),
              r
            );
          }));
      }),
      iY = tJ('$ZodDate', (t, r) => {
        (nX.init(t, r),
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
    function iQ(t, r, n) {
      (t.issues.length && r.issues.push(...tp(n, t.issues)), (r.value[n] = t.value));
    }
    let i0 = tJ('$ZodArray', (t, r) => {
      nX.init(t, r);
      let n = tH.memoizer;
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
            if (l instanceof Promise) s.push(l.then((r) => iQ(r, i, t)));
            else if ((iQ(l, i, t), u && 0 !== l.issues.length && tf(l))) break;
          }
          return s.length ? Promise.all(s).then(() => i) : i;
        }));
    });
    function i1(t, r, n, i, a, o) {
      let s = n in i,
        u = 'optional' === o;
      if (s || !u || 'optional' !== a) {
        if (t.issues.length) {
          if (void 0 !== a && u && !s) return;
          r.issues.push(...tp(n, t.issues));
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
    let i4 = [];
    function i6(t) {
      let r = Object.keys(t.shape),
        n = Object.getOwnPropertySymbols(t.shape),
        i = n.length ? n : i4,
        a = i.length ? [...r, ...i] : r;
      for (let r of a)
        if (!t.shape?.[r]?._zod?.traits?.has('$ZodType'))
          throw Error(`Invalid element at key "${String(r)}": expected a Zod schema`);
      let o = te(t.shape);
      return {
        ...t,
        allKeys: a,
        symbolKeys: i,
        keySet: new Set(r),
        numKeys: r.length,
        optionalKeys: new Set(o),
      };
    }
    function i2(t, r, n, i, a, o, s) {
      let u = [],
        l = a.keySet,
        d = a.catchall._zod,
        c = d.def.type,
        f = d.optin,
        m = d.optout,
        p = 0;
      for (let a in r) {
        if (s && n.issues.length !== p) {
          if (tf(n, p)) break;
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
        o instanceof Promise ? t.push(o.then((t) => i1(t, n, a, r, f, m))) : i1(o, n, a, r, f, m);
      }
      return (u.length &&
        n.issues.push({ code: 'unrecognized_keys', keys: u, input: r, inst: o, continue: !0 }),
      t.length)
        ? Promise.all(t).then(() => n)
        : n;
    }
    let i9 = tJ('$ZodObject', (t, r) => {
        let n;
        nX.init(t, r);
        let i = Object.getOwnPropertyDescriptor(r, 'shape'),
          a = i?.get ? i.get.raw : (r.shape ?? {});
        if (a) {
          let t = () => {
            let n = { ...a };
            return (Object.defineProperty(r, 'shape', { value: n }), (t.raw = n), n);
          };
          ((t.raw = a), Object.defineProperty(r, 'shape', { get: t }));
        }
        let o = eE(() => i6(r));
        tC(t, 'propValues', (t) => {
          let r = t.def.shape,
            n = {};
          for (let t in r) {
            let i = r[t]._zod;
            if (i.values) {
              for (let r of (Object.prototype.hasOwnProperty.call(n, t) || ej(n, t, new Set()), i.values))
                n[t].add(r);
              void 0 !== i.optin && n[t].add(void 0);
            }
          }
          return n;
        });
        let s = r.catchall,
          u = tH.memoizer;
        (u?.attach(t),
          (t._zod.parse = (r, i) => {
            n ?? (n = o.value);
            let a = r.value;
            if (!eX(a))
              return (r.issues.push({ expected: 'object', code: 'invalid_type', input: a, inst: t }), r);
            r.value = u ? u.alloc(t, r, {}, i) : {};
            let l = [],
              d = n.shape,
              c = i?.abortEarly,
              f = r.issues.length;
            for (let t of n.allKeys) {
              if (c && r.issues.length !== f) {
                if (tf(r, f)) break;
                f = r.issues.length;
              }
              if ('__proto__' === t) continue;
              let n = d[t],
                o = n._zod.optin,
                s = n._zod.optout,
                u = n._zod.run({ value: a[t], issues: [] }, i);
              u instanceof Promise ? l.push(u.then((n) => i1(n, r, t, a, o, s))) : i1(u, r, t, a, o, s);
            }
            return s ? i2(l, a, r, i, o.value, t, !0 === c) : l.length ? Promise.all(l).then(() => r) : r;
          }));
      }),
      i3 = tJ('$ZodObjectJIT', (t, r) => {
        let n, i;
        i9.init(t, r);
        let a = t._zod.parse,
          o = eE(() => i6(r)),
          s = tH.memoizer,
          u = !tH.jitless,
          l = u && eY.value,
          d = r.catchall;
        t._zod.parse = (c, f) => {
          i ?? (i = o.value);
          let m = c.value;
          return eX(m)
            ? u && l && f?.async === !1 && !0 !== f.jitless
              ? (n ||
                  (n = ((r) => {
                    let n = o.value,
                      i = n.symbolKeys,
                      a = new nH(['payload', 'ctx'], { shape: r, inst: t, memo: s, syms: i }),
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
                        o = 'symbol' == typeof t ? `syms[${i.indexOf(t)}]` : eK(t),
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
                ? i2([], m, c, f, i, t, f?.abortEarly === !0)
                : c
              : a(c, f)
            : (c.issues.push({ expected: 'object', code: 'invalid_type', input: m, inst: t }), c);
        };
      });
    function i5(t, r, n, i) {
      for (let n of t) if (0 === n.issues.length) return ((r.value = n.value), r);
      let a = t.filter((t) => !tf(t));
      return 1 === a.length
        ? ((r.value = a[0].value), a[0])
        : (r.issues.push({
            code: 'invalid_union',
            input: r.value,
            inst: n,
            errors: t.map((t) => t.issues.map((t) => th(t, i, tq()))),
          }),
          r);
    }
    let i7 = tJ('$ZodUnion', (t, r) => {
      (nX.init(t, r),
        tC(t, 'optin', (t) =>
          t.def.options.some((t) => 'defaulted' === t._zod.optin)
            ? 'defaulted'
            : t.def.options.some((t) => void 0 !== t._zod.optin)
              ? 'optional'
              : void 0,
        ),
        tC(t, 'optout', (t) =>
          t.def.options.some((t) => 'optional' === t._zod.optout) ? 'optional' : void 0,
        ),
        tC(t, 'values', (t) => {
          if (t.def.options.every((t) => t._zod.values))
            return new Set(t.def.options.flatMap((t) => Array.from(t._zod.values)));
        }),
        tC(t, 'pattern', (t) => {
          if (t.def.options.every((t) => t._zod.pattern)) {
            let r = t.def.options.map((t) => t._zod.pattern);
            return RegExp(`^(${r.map((t) => eD(t.source)).join('|')})$`);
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
        return o ? Promise.all(s).then((r) => i5(r, i, t, a)) : i5(s, i, t, a);
      };
    });
    function i8(t, r, n, i) {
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
                errors: t.map((t) => t.issues.map((t) => th(t, i, tq()))),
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
    let ae = tJ('$ZodXor', (t, r) => {
      (i7.init(t, r), (r.inclusive = !1));
      let n = 1 === r.options.length ? r.options[0]._zod.run : null;
      t._zod.parse = (i, a) => {
        if (n) return n(i, a);
        let o = !1,
          s = [];
        for (let t of r.options) {
          let r = t._zod.run({ value: i.value, issues: [] }, a);
          r instanceof Promise ? (s.push(r), (o = !0)) : s.push(r);
        }
        return o ? Promise.all(s).then((r) => i8(r, i, t, a)) : i8(s, i, t, a);
      };
    });
    function at(t, r) {
      let n = t._zod,
        i = n.bag.optionsMap;
      i || ((i = ar(n.def)), (n.bag.optionsMap = i));
      let a = i.get(r);
      if (null === a) throw Error(`Ambiguous discriminator value "${String(r)}"`);
      return a;
    }
    function ar(t) {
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
    let an = tJ('$ZodDiscriminatedUnion', (t, r) => {
        ((r.inclusive = !1), i7.init(t, r));
        let n = t._zod.parse;
        (tC(t, 'propValues', (t) => {
          let r = {},
            n = 0;
          for (let i of t.def.options) {
            let a = i._zod.propValues;
            if (!a || 0 === Object.keys(a).length)
              throw Error(`Invalid discriminated union option at index "${t.def.options.indexOf(i)}"`);
            for (let [i, o] of (a[t.def.discriminator]?.has(void 0) && n++, Object.entries(a)))
              for (let t of (Object.prototype.hasOwnProperty.call(r, i) || ej(r, i, new Set()), o))
                r[i].add(t);
          }
          return (!t.def.unionFallback && n > 1 && r[t.def.discriminator]?.delete(void 0), r);
        }),
          r.options.forEach((t, n) => {
            let i = eC(t._zod.def);
            if (i && !Object.prototype.hasOwnProperty.call(i, r.discriminator))
              throw Error(`Invalid discriminated union option at index "${n}"`);
          }));
        let i = eE(() => ar(r));
        t._zod.parse = (a, o) => {
          let s = a.value;
          if (!eX(s))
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
      ai = tJ('$ZodIntersection', (t, r) => {
        (nX.init(t, r),
          (t._zod.parse = (t, n) => {
            let i = t.value,
              a = r.left._zod.run({ value: i, issues: [] }, n),
              o = r.right._zod.run({ value: i, issues: [] }, n);
            return a instanceof Promise || o instanceof Promise
              ? Promise.all([a, o]).then(([r, n]) => ao(t, r, n))
              : ao(t, a, o);
          }));
      });
    function aa(t, r) {
      if (t === r || (t instanceof Date && r instanceof Date && +t == +r)) return { valid: !0, data: t };
      if (eQ(t) && eQ(r)) {
        let n = Object.keys(r),
          i = Object.keys(t).filter((t) => -1 !== n.indexOf(t)),
          a = { ...t, ...r };
        for (let n of (Object.prototype.hasOwnProperty.call(a, '__proto__') && delete a.__proto__, i)) {
          if ('__proto__' === n) continue;
          let i = aa(t[n], r[n]);
          if (!i.valid) return { valid: !1, mergeErrorPath: [n, ...i.mergeErrorPath] };
          a[n] = i.data;
        }
        return { valid: !0, data: a };
      }
      if (Array.isArray(t) && Array.isArray(r)) {
        if (t.length !== r.length) return { valid: !1, mergeErrorPath: [] };
        let n = [];
        for (let i = 0; i < t.length; i++) {
          let a = aa(t[i], r[i]);
          if (!a.valid) return { valid: !1, mergeErrorPath: [i, ...a.mergeErrorPath] };
          n.push(a.data);
        }
        return { valid: !0, data: n };
      }
      return { valid: !1, mergeErrorPath: [] };
    }
    function ao(t, r, n) {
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
      let l = aa(r.value, n.value);
      if (!l.valid) {
        if (tf(t)) return t;
        throw Error(`Unmergable intersection. Error path: ${JSON.stringify(l.mergeErrorPath)}`);
      }
      return ((t.value = l.data), t);
    }
    let as = tJ('$ZodTuple', (t, r) => {
      nX.init(t, r);
      let n = r.items,
        i = tH.memoizer;
      (i?.attach(t),
        (t._zod.parse = (a, o) => {
          let s = a.value;
          if (!Array.isArray(s))
            return (a.issues.push({ input: s, inst: t, expected: 'tuple', code: 'invalid_type' }), a);
          a.value = i ? i.alloc(t, a, [], o) : [];
          let u = [],
            l = au(n, 'optin'),
            d = au(n, 'optout');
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
              : ((c[t] = r), f && !m && r.issues.length && (m = tf(r)));
          }
          if (r.rest && !m) {
            let t = n.length - 1,
              i = s.slice(n.length),
              l = a.issues.length;
            for (let n of i) {
              if (f && a.issues.length !== l) {
                if (tf(a, l)) break;
                l = a.issues.length;
              }
              t++;
              let i = r.rest._zod.run({ value: n, issues: [] }, o);
              i instanceof Promise ? u.push(i.then((r) => al(r, a, t))) : al(i, a, t);
            }
          }
          return u.length ? Promise.all(u).then(() => ad(c, a, n, s, d)) : ad(c, a, n, s, d);
        }));
    });
    function au(t, r) {
      for (let n = t.length - 1; n >= 0; n--)
        if (!('optin' === r ? void 0 !== t[n]._zod.optin : 'optional' === t[n]._zod.optout)) return n + 1;
      return 0;
    }
    function al(t, r, n) {
      (t.issues.length && r.issues.push(...tp(n, t.issues)), (r.value[n] = t.value));
    }
    function ad(t, r, n, i, a) {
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
          r.issues.push(...tp(o, s.issues));
        }
        r.value[o] = s.value;
      }
      for (let t = r.value.length - 1; t >= i.length; t--)
        if ('optional' === n[t]._zod.optout && void 0 === r.value[t]) r.value.length = t;
        else break;
      return r;
    }
    let ac = tJ('$ZodRecord', (t, r) => {
        nX.init(t, r);
        let n = tH.memoizer;
        (n?.attach(t),
          (t._zod.parse = (i, a) => {
            let o = i.value;
            if (!eQ(o))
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
                      issues: u.issues.map((t) => th(t, a, tq())),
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
                          (t.issues.length && i.issues.push(...tp(n, t.issues)), (i.value[l] = t.value));
                        }),
                      )
                    : (c.issues.length && i.issues.push(...tp(n, c.issues)), (i.value[l] = c.value));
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
                if ('string' == typeof d && nn.test(d) && n.issues.length) {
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
                          issues: n.issues.map((t) => th(t, a, tq())),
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
                        (t.issues.length && i.issues.push(...tp(d, t.issues)), (i.value[c] = t.value));
                      }),
                    )
                  : (f.issues.length && i.issues.push(...tp(d, f.issues)), (i.value[c] = f.value));
              }
              l &&
                l.length > 0 &&
                i.issues.push({ code: 'unrecognized_keys', input: o, inst: t, keys: l, continue: !0 });
            }
            return s.length ? Promise.all(s).then(() => i) : i;
          }));
      }),
      af = tJ('$ZodMap', (t, r) => {
        nX.init(t, r);
        let n = tH.memoizer;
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
                if (tf(i, l)) break;
                l = i.issues.length;
              }
              let c = r.keyType._zod.run({ value: n, issues: [] }, a),
                f = r.valueType._zod.run({ value: d, issues: [] }, a);
              c instanceof Promise || f instanceof Promise
                ? s.push(
                    Promise.all([c, f]).then(([r, s]) => {
                      am(r, s, i, n, o, t, a);
                    }),
                  )
                : am(c, f, i, n, o, t, a);
            }
            return s.length ? Promise.all(s).then(() => i) : i;
          }));
      });
    function am(t, r, n, i, a, o, s) {
      (t.issues.length &&
        (e6.has(typeof i)
          ? n.issues.push(...tp(i, t.issues))
          : n.issues.push({
              code: 'invalid_key',
              origin: 'map',
              input: a,
              inst: o,
              issues: t.issues.map((t) => th(t, s, tq())),
            })),
        r.issues.length &&
          (e6.has(typeof i)
            ? n.issues.push(...tp(i, r.issues))
            : n.issues.push({
                origin: 'map',
                code: 'invalid_element',
                input: a,
                inst: o,
                key: i,
                issues: r.issues.map((t) => th(t, s, tq())),
              })),
        n.value.set(t.value, r.value));
    }
    let ap = tJ('$ZodSet', (t, r) => {
      nX.init(t, r);
      let n = tH.memoizer;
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
              if (tf(i, l)) break;
              l = i.issues.length;
            }
            let n = r.valueType._zod.run({ value: t, issues: [] }, a);
            n instanceof Promise ? s.push(n.then((t) => ag(t, i))) : ag(n, i);
          }
          return s.length ? Promise.all(s).then(() => i) : i;
        }));
    });
    function ag(t, r) {
      (t.issues.length && r.issues.push(...t.issues), r.value.add(t.value));
    }
    let av = tJ('$ZodEnum', (t, r) => {
        nX.init(t, r);
        let n = eS(r.entries),
          i = new Set(n);
        ((t._zod.values = i),
          tC(t, 'pattern', (t) => {
            let r = eS(t.def.entries).filter((t) => e6.has(typeof t));
            return new RegExp(r.length ? `^(${r.map((t) => e9(t.toString())).join('|')})$` : '^[^\\s\\S]$');
          }),
          (t._zod.parse = (r, a) => {
            let o = r.value;
            return (i.has(o) || r.issues.push({ code: 'invalid_value', values: n, input: o, inst: t }), r);
          }));
      }),
      ah = tJ('$ZodLiteral', (t, r) => {
        nX.init(t, r);
        let n = new Set(r.values);
        ((t._zod.values = n),
          tC(t, 'pattern', (t) => {
            let r = t.def.values;
            return new RegExp(
              r.length
                ? `^(${r.map((t) => ('string' == typeof t ? e9(t) : t ? e9(t.toString()) : String(t))).join('|')})$`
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
      ay = tJ('$ZodFile', (t, r) => {
        (nX.init(t, r),
          (t._zod.parse = (r, n) => {
            let i = r.value;
            return (
              i instanceof File ||
                r.issues.push({ expected: 'file', code: 'invalid_type', input: i, inst: t }),
              r
            );
          }));
      }),
      ab = tJ('$ZodTransform', (t, r) => {
        (nX.init(t, r),
          (t._zod.optin = 'optional'),
          tH.memoizer?.guard(t),
          (t._zod.parse = (n, i) => {
            if ('backward' === i.direction) throw new tK(t.constructor.name);
            let a = r.transform(n.value, n);
            if (i.async)
              return (a instanceof Promise ? a : Promise.resolve(a)).then((t) => ((n.value = t), n));
            if (a instanceof Promise) throw new tG();
            return ((n.value = a), n);
          }));
      });
    function a$(t, r) {
      return ((t.value = r.issues.length ? void 0 : r.value), t);
    }
    let a_ = tJ('$ZodOptional', (t, r) => {
        (nX.init(t, r),
          tC(t, 'optin', (t) => ('defaulted' === t.def.innerType._zod.optin ? 'defaulted' : 'optional')),
          (t._zod.optout = 'optional'),
          tC(t, 'values', (t) => {
            let r = t.def.innerType._zod.values;
            return r ? new Set([...r, void 0]) : void 0;
          }),
          tC(t, 'pattern', (t) => {
            let r = t.def.innerType._zod.pattern;
            return r ? RegExp(`^(${eD(r.source)})?$`) : void 0;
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
      ax = tJ('$ZodExactOptional', (t, r) => {
        (a_.init(t, r),
          tC(t, 'values', (t) => t.def.innerType._zod.values),
          tC(t, 'pattern', (t) => t.def.innerType._zod.pattern),
          (t._zod.parse = (t, n) => r.innerType._zod.run(t, n)));
      }),
      aw = tJ('$ZodNullable', (t, r) => {
        (nX.init(t, r),
          tC(t, 'optin', (t) => t.def.innerType._zod.optin),
          tC(t, 'optout', (t) => t.def.innerType._zod.optout),
          tC(t, 'pattern', (t) => {
            let r = t.def.innerType._zod.pattern;
            return r ? RegExp(`^(${eD(r.source)}|null)$`) : void 0;
          }),
          tC(t, 'values', (t) =>
            t.def.innerType._zod.values ? new Set([...t.def.innerType._zod.values, null]) : void 0,
          ),
          (t._zod.parse = (t, n) => (null === t.value ? t : r.innerType._zod.run(t, n))));
      }),
      ak = tJ('$ZodDefault', (t, r) => {
        (nX.init(t, r),
          (t._zod.optin = 'defaulted'),
          tC(t, 'values', (t) => t.def.innerType._zod.values),
          (t._zod.parse = (t, n) => {
            if ('backward' === n.direction) return r.innerType._zod.run(t, n);
            if (void 0 === t.value) return ((t.value = r.defaultValue), t);
            let i = r.innerType._zod.run(t, n);
            return i instanceof Promise ? i.then((t) => aI(t, r)) : aI(i, r);
          }));
      });
    function aI(t, r) {
      return (void 0 === t.value && (t.value = r.defaultValue), t);
    }
    let aS = tJ('$ZodPrefault', (t, r) => {
        (nX.init(t, r),
          (t._zod.optin = 'defaulted'),
          tC(t, 'values', (t) => t.def.innerType._zod.values),
          (t._zod.parse = (t, n) => (
            'backward' === n.direction || (void 0 === t.value && (t.value = r.defaultValue)),
            r.innerType._zod.run(t, n)
          )));
      }),
      aO = tJ('$ZodNonOptional', (t, r) => {
        (nX.init(t, r),
          tC(t, 'values', (t) => {
            let r = t.def.innerType._zod.values;
            return r ? new Set([...r].filter((t) => void 0 !== t)) : void 0;
          }),
          (t._zod.parse = (n, i) => {
            let a = r.innerType._zod.run(n, i);
            return a instanceof Promise ? a.then((r) => aN(r, t)) : aN(a, t);
          }));
      });
    function aN(t, r) {
      return (
        t.issues.length ||
          void 0 !== t.value ||
          t.issues.push({ code: 'invalid_type', expected: 'nonoptional', input: t.value, inst: r }),
        t
      );
    }
    let aA = tJ('$ZodSuccess', (t, r) => {
      (nX.init(t, r),
        (t._zod.parse = (t, n) => {
          if ('backward' === n.direction) throw new tK('ZodSuccess');
          let i = r.innerType._zod.run(t, n);
          return i instanceof Promise
            ? i.then((r) => ((t.value = 0 === r.issues.length), t))
            : ((t.value = 0 === i.issues.length), t);
        }));
    });
    function aE(t, r, n, i) {
      return (
        r.issues.length
          ? (t.value = n.catchValue({
              ...r,
              value: t.value,
              error: { issues: r.issues.map((t) => th(t, i, tq())) },
              input: t.value,
            }))
          : ((t.value = r.value), r.memo && (t.memo = !0)),
        t
      );
    }
    let aT = tJ('$ZodCatch', (t, r) => {
        (nX.init(t, r),
          tC(t, 'optin', (t) => ('defaulted' === t.def.innerType._zod.optin ? 'defaulted' : 'optional')),
          tC(t, 'optout', (t) => t.def.innerType._zod.optout),
          tC(t, 'values', (t) => t.def.innerType._zod.values),
          (t._zod.parse = (t, n) => {
            if ('backward' === n.direction) return r.innerType._zod.run(t, n);
            let i = r.innerType._zod.run({ value: t.value, issues: [] }, n);
            return i instanceof Promise ? i.then((i) => aE(t, i, r, n)) : aE(t, i, r, n);
          }));
      }),
      aD = tJ('$ZodNaN', (t, r) => {
        (nX.init(t, r),
          (t._zod.parse = (r, n) => (
            ('number' == typeof r.value && Number.isNaN(r.value)) ||
              r.issues.push({ input: r.value, inst: t, expected: 'nan', code: 'invalid_type' }),
            r
          )));
      }),
      aP = tJ('$ZodPipe', (t, r) => {
        (nX.init(t, r),
          tC(t, 'values', (t) => t.def.in._zod.values),
          tC(t, 'optin', (t) => t.def.in._zod.optin),
          tC(t, 'optout', (t) => t.def.out._zod.optout),
          tC(t, 'propValues', (t) => t.def.in._zod.propValues),
          (t._zod.parse = (t, n) => {
            if ('backward' === n.direction) {
              let i = r.out._zod.run(t, n);
              return i instanceof Promise ? i.then((t) => az(t, r.in, n)) : az(i, r.in, n);
            }
            let i = r.in._zod.run(t, n);
            return i instanceof Promise ? i.then((t) => az(t, r.out, n)) : az(i, r.out, n);
          }));
      });
    function az(t, r, n) {
      return t.issues.some((t) => 'unrecognized_keys' !== t.code)
        ? ((t.aborted = !0), t)
        : r._zod.run({ value: t.value, issues: t.issues }, n);
    }
    let aU = tJ('$ZodCodec', (t, r) => {
      (nX.init(t, r),
        tC(t, 'values', (t) => t.def.in._zod.values),
        tC(t, 'optin', (t) => t.def.in._zod.optin),
        tC(t, 'optout', (t) => t.def.out._zod.optout),
        tC(t, 'propValues', (t) => t.def.in._zod.propValues),
        (t._zod.parse = (t, n) => {
          if ('forward' === (n.direction || 'forward')) {
            let i = r.in._zod.run(t, n);
            return i instanceof Promise ? i.then((t) => aR(t, r, n)) : aR(i, r, n);
          }
          {
            let i = r.out._zod.run(t, n);
            return i instanceof Promise ? i.then((t) => aR(t, r, n)) : aR(i, r, n);
          }
        }));
    });
    function aR(t, r, n) {
      if (t.issues.length) return ((t.aborted = !0), t);
      if ('forward' === (n.direction || 'forward')) {
        let i = r.transform(t.value, t);
        return i instanceof Promise ? i.then((i) => aj(t, i, r.out, n)) : aj(t, i, r.out, n);
      }
      {
        let i = r.reverseTransform(t.value, t);
        return i instanceof Promise ? i.then((i) => aj(t, i, r.in, n)) : aj(t, i, r.in, n);
      }
    }
    function aj(t, r, n, i) {
      return t.issues.length ? ((t.aborted = !0), t) : n._zod.run({ value: r, issues: t.issues }, i);
    }
    let aC = tJ('$ZodPreprocess', (t, r) => {
        aP.init(t, r);
      }),
      aZ = tJ('$ZodReadonly', (t, r) => {
        (nX.init(t, r),
          tC(t, 'propValues', (t) => t.def.innerType._zod.propValues),
          tC(t, 'values', (t) => t.def.innerType._zod.values),
          tC(t, 'optin', (t) => t.def.innerType?._zod?.optin),
          tC(t, 'optout', (t) => t.def.innerType?._zod?.optout),
          (t._zod.parse = (t, n) => {
            if ('backward' === n.direction) return r.innerType._zod.run(t, n);
            let i = r.innerType._zod.run(t, n);
            return i instanceof Promise ? i.then(aL) : aL(i);
          }));
      });
    function aL(t) {
      return (t.memo || (t.value = Object.freeze(t.value)), t);
    }
    let aM = tJ('$ZodTemplateLiteral', (t, r) => {
        nX.init(t, r);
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
                return i && r && n && n !== r ? i.replace(eD(r), () => eD(n)) : i;
              }
              if (n.options) {
                let r = n.options.map(t);
                if (r.every(Boolean)) return `^(${r.map((t) => eD(t)).join('|')})$`;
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
                if (void 0 !== r || void 0 !== n) return ne({ minimum: r, maximum: n }).source;
                let s = t._zod.pattern;
                return (o && s === nn ? nr : s)?.source;
              })(r);
            })(t);
            if (!r)
              throw Error(`Invalid template literal part, no pattern found: ${[...t._zod.traits].shift()}`);
            n.push(eD(r));
          } else if (null === t || e2.has(typeof t)) n.push(e9(`${t}`));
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
      aB = tJ(
        '$ZodFunction',
        (t, r) => (
          nX.init(t, r),
          Object.defineProperty(t, '_def', { value: r }),
          (t._zod.def = r),
          (t.implement = (r) => {
            if ('function' != typeof r) throw Error('implement() must be called with a function');
            return Object.defineProperty(
              function (...n) {
                let i = Reflect.apply(r, this, t._def.input ? re(t._def.input, n) : n);
                return t._def.output ? re(t._def.output, i) : i;
              },
              '_zod',
              { value: t._zod, enumerable: !1 },
            );
          }),
          (t.implementAsync = (r) => {
            if ('function' != typeof r) throw Error('implementAsync() must be called with a function');
            return Object.defineProperty(
              async function (...n) {
                let i = t._def.input ? await rr(t._def.input, n) : n,
                  a = await Reflect.apply(r, this, i);
                return t._def.output ? await rr(t._def.output, a) : a;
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
                    input: new as({ type: 'tuple', items: r[0], rest: r[1] }),
                    output: t._def.output,
                  }
                : { type: 'function', input: r[0], output: t._def.output },
            );
          }),
          (t.output = (r) => new t.constructor({ type: 'function', input: t._def.input, output: r })),
          t
        ),
      ),
      aF = tJ('$ZodPromise', (t, r) => {
        (nX.init(t, r),
          (t._zod.parse = (t, n) =>
            Promise.resolve(t.value).then((t) => r.innerType._zod.run({ value: t, issues: [] }, n))));
      }),
      aV = tJ('$ZodLazy', (t, r) => {
        (nX.init(t, r),
          eU(t._zod, 'innerType', () => (r._cachedInner || (r._cachedInner = r.getter()), r._cachedInner)),
          tC(t, 'pattern', (t) => t.innerType?._zod?.pattern),
          tC(t, 'propValues', (t) => t.innerType?._zod?.propValues),
          tC(t, 'optin', (t) => t.innerType?._zod?.optin ?? void 0),
          tC(t, 'optout', (t) => t.innerType?._zod?.optout ?? void 0),
          (t._zod.parse = (r, n) => t._zod.innerType._zod.run(r, n)));
      }),
      aJ = tJ('$ZodCustom', (t, r) => {
        (nx.init(t, r),
          nX.init(t, r),
          (t._zod.parse = (t, r) => t),
          (t._zod.check = (n) => {
            let i = n.value,
              a = r.fn(i);
            if (a instanceof Promise) return a.then((r) => aW(r, n, i, t));
            aW(a, n, i, t);
          }));
      });
    function aW(t, r, n, i) {
      if (!t) {
        let t = {
          code: 'custom',
          input: n,
          inst: i,
          path: [...(i._zod.def.path ?? [])],
          continue: !i._zod.def.abort,
        };
        (i._zod.def.params && (t.params = i._zod.def.params), r.issues.push(tw(t)));
      }
    }
    (t.s(
      [
        '$ZodAny',
        0,
        iK,
        '$ZodArray',
        0,
        i0,
        '$ZodBase64',
        0,
        iO,
        '$ZodBase64URL',
        0,
        iE,
        '$ZodBigInt',
        0,
        iF,
        '$ZodBigIntFormat',
        0,
        iV,
        '$ZodBoolean',
        0,
        iB,
        '$ZodCIDRv4',
        0,
        ix,
        '$ZodCIDRv6',
        0,
        ik,
        '$ZodCUID',
        0,
        is,
        '$ZodCUID2',
        0,
        iu,
        '$ZodCatch',
        0,
        aT,
        '$ZodCodec',
        0,
        aU,
        '$ZodCreditCard',
        0,
        iz,
        '$ZodCustom',
        0,
        aJ,
        '$ZodCustomStringFormat',
        0,
        iZ,
        '$ZodDate',
        0,
        iY,
        '$ZodDefault',
        0,
        ak,
        '$ZodDiscriminatedUnion',
        0,
        an,
        '$ZodE164',
        0,
        iT,
        '$ZodEmail',
        0,
        n9,
        '$ZodEmoji',
        0,
        ia,
        '$ZodEnum',
        0,
        av,
        '$ZodExactOptional',
        0,
        ax,
        '$ZodFile',
        0,
        ay,
        '$ZodFunction',
        0,
        aB,
        '$ZodGUID',
        0,
        n6,
        '$ZodIBAN',
        0,
        iR,
        '$ZodIPv4',
        0,
        ih,
        '$ZodIPv6',
        0,
        i$,
        '$ZodISODate',
        0,
        ip,
        '$ZodISODateTime',
        0,
        im,
        '$ZodISODuration',
        0,
        iv,
        '$ZodISOTime',
        0,
        ig,
        '$ZodIntersection',
        0,
        ai,
        '$ZodJWT',
        0,
        iC,
        '$ZodKSUID',
        0,
        ic,
        '$ZodLazy',
        0,
        aV,
        '$ZodLiteral',
        0,
        ah,
        '$ZodMAC',
        0,
        i_,
        '$ZodMap',
        0,
        af,
        '$ZodNaN',
        0,
        aD,
        '$ZodNanoID',
        0,
        io,
        '$ZodNever',
        0,
        iq,
        '$ZodNonOptional',
        0,
        aO,
        '$ZodNull',
        0,
        iG,
        '$ZodNullable',
        0,
        aw,
        '$ZodNumber',
        0,
        iL,
        '$ZodNumberFormat',
        0,
        iM,
        '$ZodObject',
        0,
        i9,
        '$ZodObjectJIT',
        0,
        i3,
        '$ZodOptional',
        0,
        a_,
        '$ZodPipe',
        0,
        aP,
        '$ZodPrefault',
        0,
        aS,
        '$ZodPreprocess',
        0,
        aC,
        '$ZodPromise',
        0,
        aF,
        '$ZodReadonly',
        0,
        aZ,
        '$ZodRecord',
        0,
        ac,
        '$ZodSet',
        0,
        ap,
        '$ZodString',
        0,
        n1,
        '$ZodStringFormat',
        0,
        n4,
        '$ZodSuccess',
        0,
        aA,
        '$ZodSymbol',
        0,
        iJ,
        '$ZodTemplateLiteral',
        0,
        aM,
        '$ZodTransform',
        0,
        ab,
        '$ZodTuple',
        0,
        as,
        '$ZodType',
        0,
        nX,
        '$ZodULID',
        0,
        il,
        '$ZodURL',
        0,
        ii,
        '$ZodUUID',
        0,
        n2,
        '$ZodUndefined',
        0,
        iW,
        '$ZodUnion',
        0,
        i7,
        '$ZodUnknown',
        0,
        iH,
        '$ZodVoid',
        0,
        iX,
        '$ZodXID',
        0,
        id,
        '$ZodXor',
        0,
        ae,
        'URL_BAD_FORMAT',
        0,
        1,
        'URL_UNPARSEABLE',
        0,
        2,
        'base64Charset',
        0,
        iS,
        'base64urlCharset',
        0,
        iN,
        'canParseURL',
        0,
        n3,
        'getDiscriminatedOption',
        0,
        at,
        'isValidBase64',
        0,
        iI,
        'isValidBase64URL',
        0,
        iA,
        'isValidCIDRv6',
        0,
        iw,
        'isValidCreditCard',
        0,
        iP,
        'isValidIBAN',
        0,
        iU,
        'isValidIPv6',
        0,
        ib,
        'isValidJWT',
        0,
        ij,
        'mergeValues',
        0,
        aa,
        'parseURLObject',
        0,
        n7,
        'standardProps',
        0,
        n0,
        'stripTabAndNewline',
        0,
        ie,
        'urlHostnameOk',
        0,
        it,
        'urlProtocolOk',
        0,
        ir,
        'validateURL',
        0,
        n5,
      ],
      22480,
    ),
      t.i(22480),
      t.s(
        [
          '$ZodAny',
          0,
          iK,
          '$ZodArray',
          0,
          i0,
          '$ZodBase64',
          0,
          iO,
          '$ZodBase64URL',
          0,
          iE,
          '$ZodBigInt',
          0,
          iF,
          '$ZodBigIntFormat',
          0,
          iV,
          '$ZodBoolean',
          0,
          iB,
          '$ZodCIDRv4',
          0,
          ix,
          '$ZodCIDRv6',
          0,
          ik,
          '$ZodCUID',
          0,
          is,
          '$ZodCUID2',
          0,
          iu,
          '$ZodCatch',
          0,
          aT,
          '$ZodCodec',
          0,
          aU,
          '$ZodCreditCard',
          0,
          iz,
          '$ZodCustom',
          0,
          aJ,
          '$ZodCustomStringFormat',
          0,
          iZ,
          '$ZodDate',
          0,
          iY,
          '$ZodDefault',
          0,
          ak,
          '$ZodDiscriminatedUnion',
          0,
          an,
          '$ZodE164',
          0,
          iT,
          '$ZodEmail',
          0,
          n9,
          '$ZodEmoji',
          0,
          ia,
          '$ZodEnum',
          0,
          av,
          '$ZodExactOptional',
          0,
          ax,
          '$ZodFile',
          0,
          ay,
          '$ZodFunction',
          0,
          aB,
          '$ZodGUID',
          0,
          n6,
          '$ZodIBAN',
          0,
          iR,
          '$ZodIPv4',
          0,
          ih,
          '$ZodIPv6',
          0,
          i$,
          '$ZodISODate',
          0,
          ip,
          '$ZodISODateTime',
          0,
          im,
          '$ZodISODuration',
          0,
          iv,
          '$ZodISOTime',
          0,
          ig,
          '$ZodIntersection',
          0,
          ai,
          '$ZodJWT',
          0,
          iC,
          '$ZodKSUID',
          0,
          ic,
          '$ZodLazy',
          0,
          aV,
          '$ZodLiteral',
          0,
          ah,
          '$ZodMAC',
          0,
          i_,
          '$ZodMap',
          0,
          af,
          '$ZodNaN',
          0,
          aD,
          '$ZodNanoID',
          0,
          io,
          '$ZodNever',
          0,
          iq,
          '$ZodNonOptional',
          0,
          aO,
          '$ZodNull',
          0,
          iG,
          '$ZodNullable',
          0,
          aw,
          '$ZodNumber',
          0,
          iL,
          '$ZodNumberFormat',
          0,
          iM,
          '$ZodObject',
          0,
          i9,
          '$ZodObjectJIT',
          0,
          i3,
          '$ZodOptional',
          0,
          a_,
          '$ZodPipe',
          0,
          aP,
          '$ZodPrefault',
          0,
          aS,
          '$ZodPreprocess',
          0,
          aC,
          '$ZodPromise',
          0,
          aF,
          '$ZodReadonly',
          0,
          aZ,
          '$ZodRecord',
          0,
          ac,
          '$ZodSet',
          0,
          ap,
          '$ZodString',
          0,
          n1,
          '$ZodStringFormat',
          0,
          n4,
          '$ZodSuccess',
          0,
          aA,
          '$ZodSymbol',
          0,
          iJ,
          '$ZodTemplateLiteral',
          0,
          aM,
          '$ZodTransform',
          0,
          ab,
          '$ZodTuple',
          0,
          as,
          '$ZodType',
          0,
          nX,
          '$ZodULID',
          0,
          il,
          '$ZodURL',
          0,
          ii,
          '$ZodUUID',
          0,
          n2,
          '$ZodUndefined',
          0,
          iW,
          '$ZodUnion',
          0,
          i7,
          '$ZodUnknown',
          0,
          iH,
          '$ZodVoid',
          0,
          iX,
          '$ZodXID',
          0,
          id,
          '$ZodXor',
          0,
          ae,
          'URL_BAD_FORMAT',
          0,
          1,
          'URL_UNPARSEABLE',
          0,
          2,
          'base64Charset',
          0,
          iS,
          'base64urlCharset',
          0,
          iN,
          'canParseURL',
          0,
          n3,
          'clone',
          0,
          e3,
          'getDiscriminatedOption',
          0,
          at,
          'isValidBase64',
          0,
          iI,
          'isValidBase64URL',
          0,
          iA,
          'isValidCIDRv6',
          0,
          iw,
          'isValidCreditCard',
          0,
          iP,
          'isValidIBAN',
          0,
          iU,
          'isValidIPv6',
          0,
          ib,
          'isValidJWT',
          0,
          ij,
          'mergeValues',
          0,
          aa,
          'parseURLObject',
          0,
          n7,
          'standardProps',
          0,
          n0,
          'stripTabAndNewline',
          0,
          ie,
          'urlHostnameOk',
          0,
          it,
          'urlProtocolOk',
          0,
          ir,
          'validateURL',
          0,
          n5,
        ],
        20345,
      ),
      t.i(20345));
    class aG extends Error {
      constructor() {
        (super('Cannot parse a reference cycle that closes through a transform'),
          (this.name = 'ZodCyclicError'));
      }
    }
    let aK = '~memo',
      aH = [];
    function aq(t) {
      return null !== t && 'object' == typeof t;
    }
    function aX(t) {
      return t.map((t) => (t.path ? { ...t, path: t.path.slice() } : { ...t }));
    }
    let aY = new WeakMap();
    function aQ(t, r, n) {
      var i, a;
      let o = aY.get(t);
      if (void 0 !== o) return 2 * !!o;
      if (r.has(t)) return 2;
      r.add(t);
      let s = 0,
        u = (t) => {
          if (2 !== s && t?._zod) {
            let i = aQ(t, r, n);
            i > s && (s = i);
          }
        },
        l = (t) => {
          t > s && (s = t);
        },
        d = t._zod.def;
      switch (d.type) {
        case 'object': {
          let t = eC(d);
          (l(
            t
              ? ((t, i) => {
                  let a = 0;
                  for (let o of Reflect.ownKeys(t)) {
                    let s = Object.getOwnPropertyDescriptor(t, o);
                    if (i && !s.enumerable) continue;
                    let u = s.get ? 1 : s.value?._zod ? aQ(s.value, r, n) : 0;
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
          l(i ? aQ(i, r, !1) : 1);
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
      return (r.delete(t), (i = t), 1 !== (a = s) && aY.set(i, 2 === a), a);
    }
    function a0(t) {
      return 0 !== aQ(t, new Set(), !0);
    }
    let a1 = [],
      a4 = {
        alloc(t, r, n) {
          let i = a;
          if (!i) return n;
          a = void 0;
          let o = { value: n, issues: null };
          return (i.set(r.value, o), a1.push(o), n);
        },
        guard(t) {
          var r;
          ((r = t._zod).deferred ?? (r.deferred = []),
            t._zod.deferred.push(() => {
              let r = t._zod.parse,
                n = (t, n) => {
                  if ('backward' !== n.direction && a2(n, t.value)) throw new aG();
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
                    let i = aQ(t, new Set(), !1);
                    if (0 === i) return ((t._zod.parse = r), t._zod.run === u && (t._zod.run = r), r(l, d));
                    2 === i || s ? (n = !0) : (s = !0);
                  }
                  let f = l.value;
                  if (!aq(f)) return r(l, d);
                  let m = d[aK];
                  if ((m || ((m = { buckets: new WeakMap(), backEdges: void 0 }), (d[aK] = m)), i === d))
                    c = o;
                  else {
                    var p;
                    let r;
                    ((r = (p = m).buckets.get(t)) || ((r = new WeakMap()), p.buckets.set(t, r)),
                      (c = r),
                      (i = d),
                      (o = c));
                  }
                  let g = c.get(f);
                  if (g)
                    return (
                      (l.value = g.value),
                      g.issues
                        ? g.issues.length && l.issues.push(...aX(g.issues))
                        : ((l.memo = !0),
                          m.backEdges ?? (m.backEdges = new WeakSet()),
                          m.backEdges.add(g.value)),
                      l
                    );
                  a = c;
                  let v = a1.length,
                    h = r(l, d);
                  a = void 0;
                  let y = a1.length > v ? a1.pop() : void 0;
                  return h instanceof Promise
                    ? h.then((t) => (y && (y.issues = t.issues.length ? aX(t.issues) : aH), t))
                    : (y && (y.issues = h.issues.length ? aX(h.issues) : aH), h);
                };
              ((t._zod.parse = u), t._zod.run === r && (t._zod.run = u));
            }));
        },
      };
    function a6() {
      return a4;
    }
    function a2(t, r) {
      let n = t[aK]?.backEdges;
      return void 0 !== n && aq(r) && n.has(r);
    }
    (t.s(
      ['$ZodCyclicError', 0, aG, 'isBackEdge', 0, a2, 'isRecursiveSchema', 0, a0, 'memoizer', 0, a6],
      99187,
    ),
      t.i(99187),
      t.i(57785),
      t.i(53062));
    var a9 = t.i(85914),
      a3 = t.i(84078);
    function a5(t, r, n, i) {
      let a = Math.abs(t),
        o = a % 10,
        s = a % 100;
      return s >= 11 && s <= 19 ? i : 1 === o ? r : o >= 2 && o <= 4 ? n : i;
    }
    function a7() {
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
                  r = i(tx(n.input), n.input);
                return `Invalid input: expected ${t}, received ${r}`;
              }
              case 'invalid_value':
                if (1 === n.values.length) return `Invalid input: expected ${e8(n.values[0])}`;
                return `Invalid option: expected one of ${eO(n.values, '|')}`;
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
                return `Unrecognized key${n.keys.length > 1 ? 's' : ''}: ${eO(n.keys, ', ')}`;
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
    function a8(t, r, n) {
      return 1 === Math.abs(t) ? r : n;
    }
    function oe(t) {
      if (!t) return '';
      let r = t[t.length - 1];
      return t + (['ա', 'ե', 'ը', 'ի', 'ո', 'ու', 'օ'].includes(r) ? 'ն' : 'ը');
    }
    function ot() {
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
                  r = tx(i.input),
                  a = n[r] ?? r;
                if (/^[A-Z]/.test(i.expected))
                  return `ទិន្នន័យបញ្ចូលមិនត្រឹមត្រូវ៖ ត្រូវការ instanceof ${i.expected} ប៉ុន្តែទទួលបាន ${a}`;
                return `ទិន្នន័យបញ្ចូលមិនត្រឹមត្រូវ៖ ត្រូវការ ${t} ប៉ុន្តែទទួលបាន ${a}`;
              }
              case 'invalid_value':
                if (1 === i.values.length) return `ទិន្នន័យបញ្ចូលមិនត្រឹមត្រូវ៖ ត្រូវការ ${e8(i.values[0])}`;
                return `ជម្រើសមិនត្រឹមត្រូវ៖ ត្រូវជាមួយក្នុងចំណោម ${eO(i.values, '|')}`;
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
                return `រកឃើញសោមិនស្គាល់៖ ${eO(i.keys, ', ')}`;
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
    let or = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    function on(t) {
      let r = Math.abs(t),
        n = r % 10,
        i = r % 100;
      return (i >= 11 && i <= 19) || 0 === n ? 'many' : 1 === n ? 'one' : 'few';
    }
    function oi(t, r, n, i) {
      let a = Math.abs(t),
        o = a % 10,
        s = a % 100;
      return s >= 11 && s <= 19 ? i : 1 === o ? r : o >= 2 && o <= 4 ? n : i;
    }
    function oa() {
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
                  r = tx(i.input),
                  a = n[r] ?? r;
                if (/^[A-Z]/.test(i.expected))
                  return `Неправильні вхідні дані: очікується instanceof ${i.expected}, отримано ${a}`;
                return `Неправильні вхідні дані: очікується ${t}, отримано ${a}`;
              }
              case 'invalid_value':
                if (1 === i.values.length) return `Неправильні вхідні дані: очікується ${e8(i.values[0])}`;
                return `Неправильна опція: очікується одне з ${eO(i.values, '|')}`;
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
                return `Нерозпізнаний ключ${i.keys.length > 1 ? 'і' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `مدخلات غير مقبولة: يفترض إدخال instanceof ${i.expected}، ولكن تم إدخال ${a}`;
                    return `مدخلات غير مقبولة: يفترض إدخال ${t}، ولكن تم إدخال ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `مدخلات غير مقبولة: يفترض إدخال ${e8(i.values[0])}`;
                    return `اختيار غير مقبول: يتوقع انتقاء أحد هذه الخيارات: ${eO(i.values, '|')}`;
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
                    return `معرف${i.keys.length > 1 ? 'ات' : ''} غريب${i.keys.length > 1 ? 'ة' : ''}: ${eO(i.keys, '، ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Yanlış dəyər: g\xf6zlənilən instanceof ${i.expected}, daxil olan ${a}`;
                    return `Yanlış dəyər: g\xf6zlənilən ${t}, daxil olan ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Yanlış dəyər: g\xf6zlənilən ${e8(i.values[0])}`;
                    return `Yanlış se\xe7im: aşağıdakılardan biri olmalıdır: ${eO(i.values, '|')}`;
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
                    return `Tanınmayan a\xe7ar${i.keys.length > 1 ? 'lar' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Няправільны ўвод: чакаўся instanceof ${i.expected}, атрымана ${a}`;
                    return `Няправільны ўвод: чакаўся ${t}, атрымана ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Няправільны ўвод: чакалася ${e8(i.values[0])}`;
                    return `Няправільны варыянт: чакаўся адзін з ${eO(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = a5(Number(i.maximum), n.unit.one, n.unit.few, n.unit.many);
                      return `Занадта вялікі: чакалася, што ${i.origin ?? 'значэнне'} павінна ${n.verb} ${r}${i.maximum.toString()} ${t}`;
                    }
                    return `Занадта вялікі: чакалася, што ${i.origin ?? 'значэнне'} павінна быць ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = a5(Number(i.minimum), n.unit.one, n.unit.few, n.unit.many);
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
                    return `Нераспазнаны ${i.keys.length > 1 ? 'ключы' : 'ключ'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Невалиден вход: очакван instanceof ${i.expected}, получен ${a}`;
                    return `Невалиден вход: очакван ${t}, получен ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Невалиден вход: очакван ${e8(i.values[0])}`;
                    return `Невалидна опция: очаквано едно от ${eO(i.values, '|')}`;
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
                    return `Неразпознат${i.keys.length > 1 ? 'и' : ''} ключ${i.keys.length > 1 ? 'ове' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    return `অবৈধ ইনপুট: প্রত্যাশিত ${t}, প্রাপ্ত ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `অবৈধ ইনপুট: প্রত্যাশিত ${e8(i.values[0])}`;
                    return `অবৈধ অপশন: ${eO(i.values, ' | ')} এর মধ্যে একটি প্রত্যাশিত`;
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
                    return `অচেনা কী${i.keys.length > 1 ? 'গুলো' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Tipus inv\xe0lid: s'esperava instanceof ${i.expected}, s'ha rebut ${a}`;
                    return `Tipus inv\xe0lid: s'esperava ${t}, s'ha rebut ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Valor inv\xe0lid: s'esperava ${e8(i.values[0])}`;
                    return `Opci\xf3 inv\xe0lida: s'esperava una de ${eO(i.values, ' o ')}`;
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
                    return `Clau${i.keys.length > 1 ? 's' : ''} no reconeguda${i.keys.length > 1 ? 's' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r,
                      o = ['ا', 'و', 'ۆ', 'وو', 'ە', 'ی', 'ێ'].some((t) => a.endsWith(t)) ? 'یە' : 'ە',
                      s = /^[a-zA-Z]+$/.test(a);
                    if ('null' === r || 'undefined' === r) return 'داواکراوە';
                    return `چاوەڕوانکراوە ${t} بێت، بەڵام ${a}${s ? '' : o}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `بەهاکە نادرووستە: چاوەڕوانکراوە ${e8(i.values[0])} بێت`;
                    return `هەڵبژاردەی نادروست: چاوەڕوانکراوە یەکێک بێت لە ${eO(i.values, '|')}`;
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
                    return `کلیلی نەناسراو: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Neplatn\xfd vstup: oček\xe1v\xe1no instanceof ${i.expected}, obdrženo ${a}`;
                    return `Neplatn\xfd vstup: oček\xe1v\xe1no ${t}, obdrženo ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Neplatn\xfd vstup: oček\xe1v\xe1no ${e8(i.values[0])}`;
                    return `Neplatn\xe1 možnost: oček\xe1v\xe1na jedna z hodnot ${eO(i.values, '|')}`;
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
                    return `Nezn\xe1m\xe9 kl\xedče: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ugyldigt input: forventede instanceof ${i.expected}, fik ${a}`;
                    return `Ugyldigt input: forventede ${t}, fik ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ugyldig v\xe6rdi: forventede ${e8(i.values[0])}`;
                    return `Ugyldigt valg: forventede en af f\xf8lgende ${eO(i.values, '|')}`;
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
                    return `${i.keys.length > 1 ? 'Ukendte nøgler' : 'Ukendt nøgle'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ung\xfcltige Eingabe: erwartet instanceof ${i.expected}, erhalten ${a}`;
                    return `Ung\xfcltige Eingabe: erwartet ${t}, erhalten ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ung\xfcltige Eingabe: erwartet ${e8(i.values[0])}`;
                    return `Ung\xfcltige Option: erwartet eine von ${eO(i.values, '|')}`;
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
                    return `${i.keys.length > 1 ? 'Unbekannte Schlüssel' : 'Unbekannter Schlüssel'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if ('string' == typeof i.expected && /^[A-Z]/.test(i.expected))
                      return `Μη έγκυρη είσοδος: αναμενόταν instanceof ${i.expected}, λήφθηκε ${a}`;
                    return `Μη έγκυρη είσοδος: αναμενόταν ${t}, λήφθηκε ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Μη έγκυρη είσοδος: αναμενόταν ${e8(i.values[0])}`;
                    return `Μη έγκυρη επιλογή: αναμενόταν ένα από ${eO(i.values, '|')}`;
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
                    return `Άγνωστ${i.keys.length > 1 ? 'α' : 'ο'} κλειδ${i.keys.length > 1 ? 'ιά' : 'ί'}: ${eO(i.keys, ', ')}`;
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
        a7,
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Nevalida enigo: atendiĝis instanceof ${i.expected}, riceviĝis ${a}`;
                    return `Nevalida enigo: atendiĝis ${t}, riceviĝis ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Nevalida enigo: atendiĝis ${e8(i.values[0])}`;
                    return `Nevalida opcio: atendiĝis unu el ${eO(i.values, '|')}`;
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
                    return `Nekonata${i.keys.length > 1 ? 'j' : ''} ŝlosilo${i.keys.length > 1 ? 'j' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Entrada inv\xe1lida: se esperaba instanceof ${i.expected}, recibido ${a}`;
                    return `Entrada inv\xe1lida: se esperaba ${t}, recibido ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Entrada inv\xe1lida: se esperaba ${e8(i.values[0])}`;
                    return `Opci\xf3n inv\xe1lida: se esperaba una de ${eO(i.values, '|')}`;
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
                    return `Llave${i.keys.length > 1 ? 's' : ''} desconocida${i.keys.length > 1 ? 's' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `ورودی نامعتبر: می‌بایست instanceof ${i.expected} می‌بود، ${a} دریافت شد`;
                    return `ورودی نامعتبر: می‌بایست ${t} می‌بود، ${a} دریافت شد`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `ورودی نامعتبر: می‌بایست ${e8(i.values[0])} می‌بود`;
                    return `گزینه نامعتبر: می‌بایست یکی از ${eO(i.values, '|')} می‌بود`;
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
                    return `کلید${i.keys.length > 1 ? 'های' : ''} ناشناس: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Virheellinen tyyppi: odotettiin instanceof ${i.expected}, oli ${a}`;
                    return `Virheellinen tyyppi: odotettiin ${t}, oli ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `Virheellinen sy\xf6te: t\xe4ytyy olla ${e8(i.values[0])}`;
                    return `Virheellinen valinta: t\xe4ytyy olla yksi seuraavista: ${eO(i.values, '|')}`;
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
                    return `${i.keys.length > 1 ? 'Tuntemattomat avaimet' : 'Tuntematon avain'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Entr\xe9e invalide : instance de ${i.expected} attendu, ${a} re\xe7u`;
                    return `Entr\xe9e invalide : ${t} attendu, ${a} re\xe7u`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Entr\xe9e invalide : ${e8(i.values[0])} attendu`;
                    return `Option invalide : une valeur parmi ${eO(i.values, '|')} attendue`;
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
                    return `Cl\xe9${i.keys.length > 1 ? 's' : ''} non reconnue${i.keys.length > 1 ? 's' : ''} : ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Entr\xe9e invalide : attendu instanceof ${i.expected}, re\xe7u ${a}`;
                    return `Entr\xe9e invalide : attendu ${t}, re\xe7u ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Entr\xe9e invalide : attendu ${e8(i.values[0])}`;
                    return `Option invalide : attendu l'une des valeurs suivantes ${eO(i.values, '|')}`;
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
                    return `Cl\xe9${i.keys.length > 1 ? 's' : ''} non reconnue${i.keys.length > 1 ? 's' : ''} : ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    return `અમાન્ય ઇનપુટ: અપેક્ષિત ${t}, પ્રાપ્ત ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `અમાન્ય ઇનપુટ: અપેક્ષિત ${e8(i.values[0])}`;
                    return `અમાન્ય વિકલ્પ: ${eO(i.values, ' | ')} માધ્યમથી એક અપેક્ષિત`;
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
                    return `ઓળખી શકાતા નહીં તે કી${i.keys.length > 1 ? 'ઓ' : ''}: ${eO(i.keys, ', ')}`;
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
                      o = tx(r.input),
                      s = l[o] ?? t[o]?.label ?? o;
                    if (/^[A-Z]/.test(r.expected))
                      return `קלט לא תקין: צריך להיות instanceof ${r.expected}, התקבל ${s}`;
                    return `קלט לא תקין: צריך להיות ${a}, התקבל ${s}`;
                  }
                  case 'invalid_value': {
                    if (1 === r.values.length) return `ערך לא תקין: הערך חייב להיות ${e8(r.values[0])}`;
                    let t = r.values.map((t) => e8(t));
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
                    return `מפתח${r.keys.length > 1 ? 'ות' : ''} לא מזוה${r.keys.length > 1 ? 'ים' : 'ה'}: ${eO(r.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    return `अमान्य इनपुट: अपेक्षित ${t}, प्राप्त ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `अमान्य इनपुट: अपेक्षित ${e8(i.values[0])}`;
                    return `अमान्य विकल्प: अपेक्षित मानों में से एक ${eO(i.values, '|')}`;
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
                    return `अपरिचित कुंजी${i.keys.length > 1 ? 'याँ' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Neispravan unos: očekuje se instanceof ${i.expected}, a primljeno je ${a}`;
                    return `Neispravan unos: očekuje se ${t}, a primljeno je ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Neispravna vrijednost: očekivano ${e8(i.values[0])}`;
                    return `Neispravna opcija: očekivano jedno od ${eO(i.values, '|')}`;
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
                    return `Neprepoznat${i.keys.length > 1 ? 'i ključevi' : ' ključ'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `\xc9rv\xe9nytelen bemenet: a v\xe1rt \xe9rt\xe9k instanceof ${i.expected}, a kapott \xe9rt\xe9k ${a}`;
                    return `\xc9rv\xe9nytelen bemenet: a v\xe1rt \xe9rt\xe9k ${t}, a kapott \xe9rt\xe9k ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `\xc9rv\xe9nytelen bemenet: a v\xe1rt \xe9rt\xe9k ${e8(i.values[0])}`;
                    return `\xc9rv\xe9nytelen opci\xf3: valamelyik \xe9rt\xe9k v\xe1rt ${eO(i.values, '|')}`;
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
                    return `Ismeretlen kulcs${i.keys.length > 1 ? 's' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Սխալ մուտքագրում․ սպասվում էր instanceof ${i.expected}, ստացվել է ${a}`;
                    return `Սխալ մուտքագրում․ սպասվում էր ${t}, ստացվել է ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Սխալ մուտքագրում․ սպասվում էր ${e8(i.values[1])}`;
                    return `Սխալ տարբերակ․ սպասվում էր հետևյալներից մեկը՝ ${eO(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = a8(Number(i.maximum), n.unit.one, n.unit.many);
                      return `Չափազանց մեծ արժեք․ սպասվում է, որ ${oe(i.origin ?? 'արժեք')} կունենա ${r}${i.maximum.toString()} ${t}`;
                    }
                    return `Չափազանց մեծ արժեք․ սպասվում է, որ ${oe(i.origin ?? 'արժեք')} լինի ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = a8(Number(i.minimum), n.unit.one, n.unit.many);
                      return `Չափազանց փոքր արժեք․ սպասվում է, որ ${oe(i.origin)} կունենա ${r}${i.minimum.toString()} ${t}`;
                    }
                    return `Չափազանց փոքր արժեք․ սպասվում է, որ ${oe(i.origin)} լինի ${r}${i.minimum.toString()}`;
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
                    return `Չճանաչված բանալի${i.keys.length > 1 ? 'ներ' : ''}. ${eO(i.keys, ', ')}`;
                  case 'invalid_key':
                    return `Սխալ բանալի ${oe(i.origin)}-ում`;
                  case 'invalid_union':
                  default:
                    return 'Սխալ մուտքագրում';
                  case 'invalid_element':
                    return `Սխալ արժեք ${oe(i.origin)}-ում`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Input tidak valid: diharapkan instanceof ${i.expected}, diterima ${a}`;
                    return `Input tidak valid: diharapkan ${t}, diterima ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Input tidak valid: diharapkan ${e8(i.values[0])}`;
                    return `Pilihan tidak valid: diharapkan salah satu dari ${eO(i.values, '|')}`;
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
                    return `Kunci tidak dikenali ${i.keys.length > 1 ? 's' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Rangt gildi: \xde\xfa sl\xf3st inn ${a} \xfear sem \xe1 a\xf0 vera instanceof ${i.expected}`;
                    return `Rangt gildi: \xde\xfa sl\xf3st inn ${a} \xfear sem \xe1 a\xf0 vera ${t}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Rangt gildi: gert r\xe1\xf0 fyrir ${e8(i.values[0])}`;
                    return `\xd3gilt val: m\xe1 vera eitt af eftirfarandi ${eO(i.values, '|')}`;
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
                    return `\xd3\xfeekkt ${i.keys.length > 1 ? 'ir lyklar' : 'ur lykill'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Input non valido: atteso instanceof ${i.expected}, ricevuto ${a}`;
                    return `Input non valido: atteso ${t}, ricevuto ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Input non valido: atteso ${e8(i.values[0])}`;
                    return `Opzione non valida: atteso uno tra ${eO(i.values, '|')}`;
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
                    return `Chiav${i.keys.length > 1 ? 'i' : 'e'} non riconosciut${i.keys.length > 1 ? 'e' : 'a'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `無効な入力: instanceof ${i.expected}が期待されましたが、${a}が入力されました`;
                    return `無効な入力: ${t}が期待されましたが、${a}が入力されました`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `無効な入力: ${e8(i.values[0])}が期待されました`;
                    return `無効な選択: ${eO(i.values, '、')}のいずれかである必要があります`;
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
                    return `認識されていないキー${i.keys.length > 1 ? '群' : ''}: ${eO(i.keys, '、')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `არასწორი შეყვანა: მოსალოდნელი instanceof ${i.expected}, მიღებული ${a}`;
                    return `არასწორი შეყვანა: მოსალოდნელი ${t}, მიღებული ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `არასწორი შეყვანა: მოსალოდნელი ${e8(i.values[0])}`;
                    return `არასწორი ვარიანტი: მოსალოდნელია ერთ-ერთი ${eO(i.values, '|')}-დან`;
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
                    return `უცნობი გასაღებ${i.keys.length > 1 ? 'ები' : 'ი'}: ${eO(i.keys, ', ')}`;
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
          return ot();
        },
        'km',
        0,
        ot,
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    return `ಅಮಾನ್ಯ ಇನ್‌ಪುಟ್: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${t}, ಸ್ವೀಕರಿಸಿದನು ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `ಅಮಾನ್ಯ ಇನ್‌ಪುಟ್: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${e8(i.values[0])}`;
                    return `ಅಮಾನ್ಯ ಆಯ್ಕೆ: ಇವುಗಳಲ್ಲಿ ಒಂದನ್ನು ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${eO(i.values, '|')}`;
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
                    return `ಗುರುತಿಸಲಾಗದ ಕೀ ${i.keys.length > 1 ? 's' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `잘못된 입력: 예상 타입은 instanceof ${i.expected}, 받은 타입은 ${a}입니다`;
                    return `잘못된 입력: 예상 타입은 ${t}, 받은 타입은 ${a}입니다`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `잘못된 입력: 값은 ${e8(i.values[0])} 이어야 합니다`;
                    return `잘못된 옵션: ${eO(i.values, '또는 ')} 중 하나여야 합니다`;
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
                    return `인식할 수 없는 키: ${eO(i.keys, ', ')}`;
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
                      n = tx(t.input),
                      a = i[n] ?? n;
                    if (/^[A-Z]/.test(t.expected))
                      return `Gautas tipas ${a}, o tikėtasi - instanceof ${t.expected}`;
                    return `Gautas tipas ${a}, o tikėtasi - ${r}`;
                  }
                  case 'invalid_value':
                    if (1 === t.values.length) return `Privalo būti ${e8(t.values[0])}`;
                    return `Privalo būti vienas iš ${eO(t.values, '|')} pasirinkimų`;
                  case 'too_big': {
                    let n = i[t.origin] ?? t.origin,
                      a = r(t.origin, on(Number(t.maximum)), t.inclusive ?? !1, 'smaller');
                    if (a?.verb)
                      return `${or(n ?? t.origin ?? 'reikšmė')} ${a.verb} ${t.maximum.toString()} ${a.unit ?? 'elementų'}`;
                    let o = t.inclusive ? 'ne didesnis kaip' : 'mažesnis kaip';
                    return `${or(n ?? t.origin ?? 'reikšmė')} turi būti ${o} ${t.maximum.toString()} ${a?.unit}`;
                  }
                  case 'too_small': {
                    let n = i[t.origin] ?? t.origin,
                      a = r(t.origin, on(Number(t.minimum)), t.inclusive ?? !1, 'bigger');
                    if (a?.verb)
                      return `${or(n ?? t.origin ?? 'reikšmė')} ${a.verb} ${t.minimum.toString()} ${a.unit ?? 'elementų'}`;
                    let o = t.inclusive ? 'ne mažesnis kaip' : 'didesnis kaip';
                    return `${or(n ?? t.origin ?? 'reikšmė')} turi būti ${o} ${t.minimum.toString()} ${a?.unit}`;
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
                    return `Neatpažint${t.keys.length > 1 ? 'i' : 'as'} rakt${t.keys.length > 1 ? 'ai' : 'as'}: ${eO(t.keys, ', ')}`;
                  case 'invalid_key':
                    return 'Rastas klaidingas raktas';
                  case 'invalid_union':
                  default:
                    return 'Klaidinga įvestis';
                  case 'invalid_element': {
                    let r = i[t.origin] ?? t.origin;
                    return `${or(r ?? t.origin ?? 'reikšmė')} turi klaidingą įvestį`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Грешен внес: се очекува instanceof ${i.expected}, примено ${a}`;
                    return `Грешен внес: се очекува ${t}, примено ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Invalid input: expected ${e8(i.values[0])}`;
                    return `Грешана опција: се очекува една ${eO(i.values, '|')}`;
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
                    return `${i.keys.length > 1 ? 'Непрепознаени клучеви' : 'Непрепознаен клуч'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Input tidak sah: dijangka instanceof ${i.expected}, diterima ${a}`;
                    return `Input tidak sah: dijangka ${t}, diterima ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Input tidak sah: dijangka ${e8(i.values[0])}`;
                    return `Pilihan tidak sah: dijangka salah satu daripada ${eO(i.values, '|')}`;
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
                    return `Kunci tidak dikenali: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    return `अमान्य इनपुट: अपेक्षित ${t}, प्राप्त ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `अमान्य इनपुट: अपेक्षित ${e8(i.values[0])}`;
                    return `अमान्य विकल्प: अपेक्षित मानहरू मध्ये एक ${eO(i.values, '|')}`;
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
                    return `अपरिचित कुञ्जी${i.keys.length > 1 ? 'हरू' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ongeldige invoer: verwacht instanceof ${i.expected}, ontving ${a}`;
                    return `Ongeldige invoer: verwacht ${t}, ontving ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ongeldige invoer: verwacht ${e8(i.values[0])}`;
                    return `Ongeldige optie: verwacht \xe9\xe9n van ${eO(i.values, '|')}`;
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
                    return `Onbekende key${i.keys.length > 1 ? 's' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ugyldig input: forventa instanceof ${i.expected}, fekk ${a}`;
                    return `Ugyldig input: forventa ${t}, fekk ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ugyldig verdi: forventa ${e8(i.values[0])}`;
                    return `Ugyldig val: forventa eitt av ${eO(i.values, '|')}`;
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
                    return `${i.keys.length > 1 ? 'Ukjende nøklar' : 'Ukjend nøkkel'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ugyldig input: forventet instanceof ${i.expected}, fikk ${a}`;
                    return `Ugyldig input: forventet ${t}, fikk ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ugyldig verdi: forventet ${e8(i.values[0])}`;
                    return `Ugyldig valg: forventet en av ${eO(i.values, '|')}`;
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
                    return `${i.keys.length > 1 ? 'Ukjente nøkler' : 'Ukjent nøkkel'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `F\xe2sit giren: umulan instanceof ${i.expected}, alınan ${a}`;
                    return `F\xe2sit giren: umulan ${t}, alınan ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `F\xe2sit giren: umulan ${e8(i.values[0])}`;
                    return `F\xe2sit tercih: m\xfbteberler ${eO(i.values, '|')}`;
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
                    return `Tanınmayan anahtar ${i.keys.length > 1 ? 's' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Nieprawidłowe dane wejściowe: oczekiwano instanceof ${i.expected}, otrzymano ${a}`;
                    return `Nieprawidłowe dane wejściowe: oczekiwano ${t}, otrzymano ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `Nieprawidłowe dane wejściowe: oczekiwano ${e8(i.values[0])}`;
                    return `Nieprawidłowa opcja: oczekiwano jednej z wartości ${eO(i.values, '|')}`;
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
                    return `Nierozpoznane klucze${i.keys.length > 1 ? 's' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `ناسم ورودي: باید instanceof ${i.expected} وای, مګر ${a} ترلاسه شو`;
                    return `ناسم ورودي: باید ${t} وای, مګر ${a} ترلاسه شو`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `ناسم ورودي: باید ${e8(i.values[0])} وای`;
                    return `ناسم انتخاب: باید یو له ${eO(i.values, '|')} څخه وای`;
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
                    return `ناسم ${i.keys.length > 1 ? 'کلیډونه' : 'کلیډ'}: ${eO(i.keys, ', ')}`;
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
                      r = o(tx(n.input), 'indefinite');
                    return `Entrada inv\xe1lida: esperava ${t}, recebeu ${r}`;
                  }
                  case 'invalid_value':
                    if (1 === n.values.length) return `Entrada inv\xe1lida: esperava ${e8(n.values[0])}`;
                    return `Op\xe7\xe3o inv\xe1lida: esperava uma das seguintes op\xe7\xf5es: ${eO(n.values, '|')}`;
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
                    return `Chave${t} inv\xe1lida${t}: ${eO(n.keys, ', ')}`;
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
                      r = o(tx(n.input), 'indefinite');
                    return `Entrada inv\xe1lida: esperava ${t}, recebeu ${r}`;
                  }
                  case 'invalid_value':
                    if (1 === n.values.length) return `Entrada inv\xe1lida: esperava ${e8(n.values[0])}`;
                    return `Op\xe7\xe3o inv\xe1lida: esperava uma das seguintes op\xe7\xf5es: ${eO(n.values, '|')}`;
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
                    return `Chave${t} inv\xe1lida${t}: ${eO(n.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    return `Intrare invalidă: așteptat ${t}, primit ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Intrare invalidă: așteptat ${e8(i.values[0])}`;
                    return `Opțiune invalidă: așteptat una dintre ${eO(i.values, '|')}`;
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
                    return `Chei nerecunoscute: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Неверный ввод: ожидалось instanceof ${i.expected}, получено ${a}`;
                    return `Неверный ввод: ожидалось ${t}, получено ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Неверный ввод: ожидалось ${e8(i.values[0])}`;
                    return `Неверный вариант: ожидалось одно из ${eO(i.values, '|')}`;
                  case 'too_big': {
                    let r = i.inclusive ? '<=' : '<',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = oi(Number(i.maximum), n.unit.one, n.unit.few, n.unit.many);
                      return `Слишком большое значение: ожидалось, что ${i.origin ?? 'значение'} будет иметь ${r}${i.maximum.toString()} ${t}`;
                    }
                    return `Слишком большое значение: ожидалось, что ${i.origin ?? 'значение'} будет ${r}${i.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let r = i.inclusive ? '>=' : '>',
                      n = t[i.origin] ?? null;
                    if (n) {
                      let t = oi(Number(i.minimum), n.unit.one, n.unit.few, n.unit.many);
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
                    return `Нераспознанн${i.keys.length > 1 ? 'ые' : 'ый'} ключ${i.keys.length > 1 ? 'и' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Neplatn\xfd vstup: očak\xe1van\xe9 instanceof ${i.expected}, obdržan\xe9 ${a}`;
                    return `Neplatn\xfd vstup: očak\xe1van\xe9 ${t}, obdržan\xe9 ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Neplatn\xfd vstup: očak\xe1van\xe9 ${e8(i.values[0])}`;
                    return `Neplatn\xfd vstup: očak\xe1van\xe1 jedna z hodn\xf4t ${eO(i.values, '|')}`;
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
                    return `Nezn\xe1me kl\xfače: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Neveljaven vnos: pričakovano instanceof ${i.expected}, prejeto ${a}`;
                    return `Neveljaven vnos: pričakovano ${t}, prejeto ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Neveljaven vnos: pričakovano ${e8(i.values[0])}`;
                    return `Neveljavna možnost: pričakovano eno izmed ${eO(i.values, '|')}`;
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
                    return `Neprepoznan${i.keys.length > 1 ? 'i ključi' : ' ključ'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ogiltig inmatning: f\xf6rv\xe4ntat instanceof ${i.expected}, fick ${a}`;
                    return `Ogiltig inmatning: f\xf6rv\xe4ntat ${t}, fick ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ogiltig inmatning: f\xf6rv\xe4ntat ${e8(i.values[0])}`;
                    return `Ogiltigt val: f\xf6rv\xe4ntade en av ${eO(i.values, '|')}`;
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
                    return `${i.keys.length > 1 ? 'Okända nycklar' : 'Okänd nyckel'}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `தவறான உள்ளீடு: எதிர்பார்க்கப்பட்டது instanceof ${i.expected}, பெறப்பட்டது ${a}`;
                    return `தவறான உள்ளீடு: எதிர்பார்க்கப்பட்டது ${t}, பெறப்பட்டது ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `தவறான உள்ளீடு: எதிர்பார்க்கப்பட்டது ${e8(i.values[0])}`;
                    return `தவறான விருப்பம்: எதிர்பார்க்கப்பட்டது ${eO(i.values, '|')} இல் ஒன்று`;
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
                    return `அடையாளம் தெரியாத விசை${i.keys.length > 1 ? 'கள்' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    return `Вуруди нодуруст: ${t} интизор мерафт, ${a} гирифта шуд`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Вуруди нодуруст: ${e8(i.values[0])} интизор мерафт`;
                    return `Интихоби нодуруст: яке аз ${eO(i.values, '|')} интизор мерафт`;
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
                    return `Калид${i.keys.length > 1 ? 'ҳои' : 'и'} номаълум: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `ประเภทข้อมูลไม่ถูกต้อง: ควรเป็น instanceof ${i.expected} แต่ได้รับ ${a}`;
                    return `ประเภทข้อมูลไม่ถูกต้อง: ควรเป็น ${t} แต่ได้รับ ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `ค่าไม่ถูกต้อง: ควรเป็น ${e8(i.values[0])}`;
                    return `ตัวเลือกไม่ถูกต้อง: ควรเป็นหนึ่งใน ${eO(i.values, '|')}`;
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
                    return `พบคีย์ที่ไม่รู้จัก: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    return `N\xe4dogry baha: garaşylan ${t} \xfderine ${a} alyndy`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `N\xe4dogry baha: ${e8(i.values[0])} bolmaly`;
                    return `N\xe4dogry sa\xfdlaw: aşakdakylardan biri bolmaly: ${eO(i.values, '|')}`;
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
                    return `Tanalma\xfdan a\xe7ar${i.keys.length > 1 ? 'lar' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Ge\xe7ersiz değer: beklenen instanceof ${i.expected}, alınan ${a}`;
                    return `Ge\xe7ersiz değer: beklenen ${t}, alınan ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Ge\xe7ersiz değer: beklenen ${e8(i.values[0])}`;
                    return `Ge\xe7ersiz se\xe7enek: aşağıdakilerden biri olmalı: ${eO(i.values, '|')}`;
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
                    return `Tanınmayan anahtar${i.keys.length > 1 ? 'lar' : ''}: ${eO(i.keys, ', ')}`;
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
          return oa();
        },
        'uk',
        0,
        oa,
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `غلط ان پٹ: instanceof ${i.expected} متوقع تھا، ${a} موصول ہوا`;
                    return `غلط ان پٹ: ${t} متوقع تھا، ${a} موصول ہوا`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `غلط ان پٹ: ${e8(i.values[0])} متوقع تھا`;
                    return `غلط آپشن: ${eO(i.values, '|')} میں سے ایک متوقع تھا`;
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
                    return `غیر تسلیم شدہ کی${i.keys.length > 1 ? 'ز' : ''}: ${eO(i.keys, '، ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Noto‘g‘ri kirish: kutilgan instanceof ${i.expected}, qabul qilingan ${a}`;
                    return `Noto‘g‘ri kirish: kutilgan ${t}, qabul qilingan ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `Noto‘g‘ri kirish: kutilgan ${e8(i.values[0])}`;
                    return `Noto‘g‘ri variant: quyidagilardan biri kutilgan ${eO(i.values, '|')}`;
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
                    return `Noma’lum kalit${i.keys.length > 1 ? 'lar' : ''}: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `Đầu v\xe0o kh\xf4ng hợp lệ: mong đợi instanceof ${i.expected}, nhận được ${a}`;
                    return `Đầu v\xe0o kh\xf4ng hợp lệ: mong đợi ${t}, nhận được ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `Đầu v\xe0o kh\xf4ng hợp lệ: mong đợi ${e8(i.values[0])}`;
                    return `T\xf9y chọn kh\xf4ng hợp lệ: mong đợi một trong c\xe1c gi\xe1 trị ${eO(i.values, '|')}`;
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
                    return `Kh\xf3a kh\xf4ng được nhận dạng: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `\xccb\xe1wọl\xe9 aṣ\xecṣe: a n\xed l\xe1ti fi instanceof ${i.expected}, \xe0mọ̀ a r\xed ${a}`;
                    return `\xccb\xe1wọl\xe9 aṣ\xecṣe: a n\xed l\xe1ti fi ${t}, \xe0mọ̀ a r\xed ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length)
                      return `\xccb\xe1wọl\xe9 aṣ\xecṣe: a n\xed l\xe1ti fi ${e8(i.values[0])}`;
                    return `\xc0ṣ\xe0y\xe0n aṣ\xecṣe: yan ọ̀kan l\xe1ra ${eO(i.values, '|')}`;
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
                    return `Bọt\xecn\xec \xe0\xecmọ̀: ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `无效输入：期望 instanceof ${i.expected}，实际接收 ${a}`;
                    return `无效输入：期望 ${t}，实际接收 ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `无效输入：期望 ${e8(i.values[0])}`;
                    return `无效选项：期望以下之一 ${eO(i.values, '|')}`;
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
                    return `出现未知的键(key): ${eO(i.keys, ', ')}`;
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
                      r = tx(i.input),
                      a = n[r] ?? r;
                    if (/^[A-Z]/.test(i.expected))
                      return `無效的輸入值：預期為 instanceof ${i.expected}，但收到 ${a}`;
                    return `無效的輸入值：預期為 ${t}，但收到 ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === i.values.length) return `無效的輸入值：預期為 ${e8(i.values[0])}`;
                    return `無效的選項：預期為以下其中之一 ${eO(i.values, '|')}`;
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
                    return `無法識別的鍵值${i.keys.length > 1 ? '們' : ''}：${eO(i.keys, '、')}`;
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
    var oo = t.i(70405);
    let os = Symbol('ZodOutput'),
      ou = Symbol('ZodInput');
    class ol {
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
    function od() {
      return new ol();
    }
    (l = globalThis).__zod_globalRegistry ?? (l.__zod_globalRegistry = od());
    let oc = globalThis.__zod_globalRegistry;
    (t.s(
      ['$ZodRegistry', 0, ol, '$input', 0, ou, '$output', 0, os, 'globalRegistry', 0, oc, 'registry', 0, od],
      10363,
    ),
      t.i(10363),
      t.i(63827));
    let of = Symbol.for('zod.compile.invalid'),
      om = Symbol.for('zod.compile.fallback');
    class op extends Error {
      constructor(t = 'z.compile does not support async refinements, transforms, or checks') {
        (super(t), (this.name = 'ZodCompileAsyncError'));
      }
    }
    class og extends Error {
      constructor(t, r = !0) {
        (super(`z.compile does not support ${t}; this schema must use the runtime parser`),
          (this.name = 'ZodCompileUnsupportedError'),
          (this.islandable = r));
      }
    }
    function ov(t, r) {
      try {
        let r = oy(t),
          n = oh(t, r);
        return (
          (n._zod.bag.validator = (function (t, r) {
            try {
              return oy(t, { assertOnly: !0 });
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
    function oh(t, r) {
      if (a0(t)) throw new og('a schema whose subtree contains a reference cycle');
      let n = e3(t),
        i = t._zod.run,
        a = i.__originalRun ?? i,
        o = (t, n) => {
          if (n?.async || n?.direction === 'backward' || n?.skipChecks || n?.[om] || (n && a2(n, t.value)))
            return a(t, n);
          let i = r(t.value);
          return i !== of ? ((t.value = i), t) : (n && (n[om] = !0), a(t, n));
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
                return a !== of ? { success: !0, data: a } : i(t, r);
              };
            }
            if ('function' == typeof r.parse) {
              let i = r.parse;
              t.parse = (t, r) => {
                let a = n(t);
                return a !== of ? a : i(t, r);
              };
            }
          })(n, t, r),
        n
      );
    }
    function oy(t, r) {
      let n,
        i = !0;
      try {
        i = a0(t);
      } catch {}
      if (i) throw new og('a schema whose subtree contains a reference cycle');
      let a = { constants: new Map(), constantCounter: 0, varCounter: 0, definite: !0 },
        o = new nH(['input']),
        s = oP(o, a, t, 'input', !r?.assertOnly);
      o.write(null === s ? 'return true;' : `return ${s};`);
      let u = ['INVALID', ...a.constants.keys()],
        l = [of, ...a.constants.values()],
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
        throw new og(`this schema (generated code failed to evaluate: ${t.message})`);
      }
      return (r?.debug && (n.code = c), (n.definite = a.definite), n);
    }
    function ob(t, r) {
      for (let [n, i] of t.constants) if (i === r) return n;
      let n = `c${t.constantCounter++}`;
      return (t.constants.set(n, r), n);
    }
    function o$(t, r) {
      return ((t.definite = !1), ob(t, r));
    }
    function o_(t) {
      return `v${t.varCounter++}`;
    }
    function ox(t, r) {
      let n = t._zod.run({ value: r, issues: [] }, {});
      return n && 'function' == typeof n.then ? of : 0 === n.issues.length ? n.value : of;
    }
    function ow(t, r, n, i, a = !0) {
      let o = t.content.length,
        s = r.constants.size,
        u = r.constantCounter,
        l = r.varCounter;
      try {
        return oP(t, r, n, i, a);
      } catch (v) {
        var d, c, f, m;
        let a, p, g;
        if (!(v instanceof og) || !v.islandable) throw v;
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
          (a = ob(c, f)),
          (p = ob(c, ox)),
          (g = o_(c)),
          d.write(`const ${g} = ${p}(${a}, ${m});`),
          d.write(`if (${g} === INVALID) return INVALID;`),
          g
        );
      }
    }
    let ok = new Set(['max_size', 'min_size', 'size_equals', 'max_length', 'min_length', 'length_equals']);
    function oI(t, r, n, i) {
      let a = ob(r, t$),
        o = o_(r);
      return (t.write(`const ${o} = typeof ${n} === "string" && ${i} ? ${a}(${n}) : ${n}.length;`), o);
    }
    function oS(t, r) {
      if ('number' != typeof t || !Number.isFinite(t)) throw new og(`${r} bound of type ${typeof t}`);
      return `${t}`;
    }
    function oO(t, r) {
      if ('bigint' == typeof r) return `${r}n`;
      if ('number' == typeof r) {
        if (Number.isNaN(r)) throw new og('comparison check with NaN bound');
        return `${r}`;
      }
      if (r instanceof Date) {
        if (Number.isNaN(r.getTime())) throw new og('comparison check with Invalid Date bound');
        return ob(t, r);
      }
      throw new og(`comparison check bound of type ${typeof r}`);
    }
    function oN(t, r, n) {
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
          throw new og(`number format ${i}`);
      }
    }
    function oA() {
      throw new tG();
    }
    function oE(t) {
      this.issues.push(t);
    }
    let oT = new Set([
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
    function oD(t, r, n, i, a = !0) {
      let o = n.format;
      if ('base64' === o) {
        let n = ob(r, iI);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('base64url' === o) {
        let n = ob(r, iA);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('jwt' === o) {
        let a = ob(r, ij),
          o = ob(r, n.alg ?? null);
        return (t.write(`if (!${a}(${i}, ${o})) return INVALID;`), i);
      }
      if ('ipv6' === o) {
        let n = ob(r, ib);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('cidrv6' === o) {
        let n = ob(r, iw);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('credit_card' === o) {
        let n = ob(r, iP);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('iban' === o) {
        let n = ob(r, iU);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if ('url' === o || 'httpurl' === o || n.normalize || void 0 !== n.hostname || void 0 !== n.protocol) {
        let o = ob(r, n5),
          s = ob(r, n),
          u = o_(r),
          l = o_(r);
        if (
          (t.write(`const ${u} = ${i}.trim();`),
          t.write(`const ${l} = ${o}(${u}, ${s});`),
          t.write(`if (typeof ${l} === "number") return INVALID;`),
          void 0 !== n.hostname)
        ) {
          let n = ob(r, it);
          t.write(`if (!${n}(${l}, ${s}.hostname)) return INVALID;`);
        }
        if (void 0 !== n.protocol) {
          let n = ob(r, ir);
          t.write(`if (!${n}(${l}, ${s}.protocol)) return INVALID;`);
        }
        if (!a) return null;
        let d = o_(r),
          c = n.normalize ? `${l}.href` : `${ob(r, ie)}(${u})`;
        return (t.write(`const ${d} = ${c};`), d);
      }
      let s = n.fn;
      if (s) {
        if (oZ(s)) throw new og(`async string format ${o}`);
        let n = ob(r, s);
        return (t.write(`if (!${n}(${i})) return INVALID;`), i);
      }
      if (oT.has(o) && n.pattern) {
        let a = ob(r, n.pattern);
        return (t.write(`${a}.lastIndex = 0;`), t.write(`if (!${a}.test(${i})) return INVALID;`), i);
      }
      let u = n.format;
      switch (u) {
        case 'regex':
          throw new og('regex format without a pattern');
        case 'lowercase':
          t.write(`if (${i} !== ${i}.toLowerCase()) return INVALID;`);
          break;
        case 'uppercase':
          t.write(`if (${i} !== ${i}.toUpperCase()) return INVALID;`);
          break;
        case 'includes':
          t.write(`if (!${i}.includes(${eK(n.includes)})) return INVALID;`);
          break;
        case 'starts_with': {
          let r = n.prefix;
          t.write(`if (${i}.slice(0, ${r.length}) !== ${eK(r)}) return INVALID;`);
          break;
        }
        case 'ends_with': {
          let r = n.suffix;
          t.write(`if (${i}.slice(-${r.length}) !== ${eK(r)}) return INVALID;`);
          break;
        }
        default:
          throw new og(`string format ${u}`);
      }
      return i;
    }
    function oP(t, r, n, i, a = !0) {
      var o,
        s,
        u,
        l,
        d,
        c,
        f,
        m,
        p,
        g,
        v,
        h,
        y,
        b,
        $,
        _,
        x,
        w,
        k,
        I,
        S,
        O,
        N,
        A,
        E,
        T,
        D,
        P,
        z,
        U,
        R,
        j,
        C,
        Z,
        L,
        M,
        B,
        F,
        V;
      let J,
        W = n._zod.def,
        G = W.type;
      if (W.coerce) throw new og(`coercion (z.coerce.${G}())`);
      let K = a || !!W.checks?.length;
      switch (G) {
        case 'string':
          J = (function (t, r, n, i, a = !0) {
            t.write(`if (typeof ${i} !== "string") return INVALID;`);
            let o = n._zod.def;
            return void 0 === o.format ? i : oD(t, r, o, i, a);
          })(t, r, n, i, K);
          break;
        case 'number':
          let H;
          ((o = t),
            (s = n),
            (u = i),
            o.write(`if (typeof ${u} !== "number" || !Number.isFinite(${u})) return INVALID;`),
            'number_format' === (H = s._zod.def).check && H.format && oN(o, { format: H.format }, u),
            (J = u));
          break;
        case 'boolean':
          ((l = t), (d = i), l.write(`if (typeof ${d} !== "boolean") return INVALID;`), (J = d));
          break;
        case 'bigint':
          J = (function (t, r, n) {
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
          ((c = t), (f = i), c.write(`if (typeof ${f} !== "symbol") return INVALID;`), (J = f));
          break;
        case 'undefined':
          ((m = t), (p = i), m.write(`if (${p} !== undefined) return INVALID;`), (J = p));
          break;
        case 'null':
          ((g = t), (v = i), g.write(`if (${v} !== null) return INVALID;`), (J = v));
          break;
        case 'any':
        case 'unknown':
          J = i;
          break;
        case 'never':
          (t.write('return INVALID;'), (J = i));
          break;
        case 'void':
          ((h = t), (y = i), h.write(`if (${y} !== undefined) return INVALID;`), (J = y));
          break;
        case 'nan':
          ((b = t),
            ($ = i),
            b.write(`if (typeof ${$} !== "number" || !Number.isNaN(${$})) return INVALID;`),
            (J = $));
          break;
        case 'date':
          ((_ = t),
            (x = i),
            _.write(`if (!(${x} instanceof Date) || Number.isNaN(${x}.getTime())) return INVALID;`),
            (J = x));
          break;
        case 'object':
          J = (function (t, r, n, i, a = !0) {
            let o = n._zod.def;
            t.write(`if (typeof ${i} !== "object" || ${i} === null || Array.isArray(${i})) return INVALID;`);
            let s = o.shape,
              u = Object.keys(s),
              l = Object.getOwnPropertySymbols(s),
              d = l.length ? [...u, ...l] : u,
              c = (t) => ('symbol' == typeof t ? ob(r, t) : eK(t));
            if (u.includes('__proto__')) throw new og('object shape key "__proto__"');
            let f = new Map();
            for (let n of d) {
              let o = s[n],
                u = c(n),
                l = o_(r);
              if ((t.write(`const ${l} = ${i}[${u}];`), void 0 !== o._zod.optin)) {
                let a = o_(r);
                (t.write(`let ${a} = (() => {`),
                  t.indented((t) => {
                    let n = ow(t, r, o, l);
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
                let s = ow(t, r, o, l, a);
                null !== s && f.set(n, s);
              }
            }
            let p = o.catchall,
              g = 'none';
            if (p) {
              let r = p._zod.def.type;
              if ('never' === r) {
                let r = u.map((t) => `k !== ${eK(t)}`).join(' && ') || 'true';
                (t.write(`for (const k in ${i}) {`),
                  t.indented((t) => {
                    t.write(`if (${r}) return INVALID;`);
                  }),
                  t.write('}'));
              } else
                g = ('unknown' !== r && 'any' !== r) || p._zod.def.checks?.length ? 'schema' : 'passthrough';
            }
            let v = o_(r),
              h = d.some((t) => oU(s[t]) || oz(s[t]));
            if (!a) {
              if ('schema' === g) {
                let n = u.length > 0 ? ob(r, new Set(u)) : null;
                (t.write(`for (const k in ${i}) {`),
                  t.indented((t) => {
                    (t.write('if (k === "__proto__") continue;'), n && t.write(`if (${n}.has(k)) continue;`));
                    let a = o_(r);
                    (t.write(`const ${a} = ${i}[k];`), ow(t, r, p, a, !1));
                  }),
                  t.write('}'));
              }
              return null;
            }
            if (h)
              for (let r of (t.write(`const ${v} = {};`), d)) {
                let n = c(r),
                  a = f.get(r);
                oz(s[r])
                  ? t.write(`if (${n} in ${i}) ${v}[${n}] = ${a};`)
                  : oU(s[r])
                    ? t.write(`if (${a} !== undefined || ${n} in ${i}) ${v}[${n}] = ${a};`)
                    : t.write(`${v}[${n}] = ${a};`);
              }
            else {
              let r = d.map((t) => `${'symbol' == typeof t ? `[${c(t)}]` : eK(t)}: ${f.get(t)}`).join(', ');
              t.write(`const ${v} = { ${r} };`);
            }
            if ('none' !== g) {
              let n = u.length > 0 ? ob(r, new Set(u)) : null;
              (t.write(`for (const k in ${i}) {`),
                t.indented((t) => {
                  if (
                    (t.write('if (k === "__proto__") continue;'),
                    n && t.write(`if (${n}.has(k)) continue;`),
                    'passthrough' === g)
                  )
                    t.write(`${v}[k] = ${i}[k];`);
                  else {
                    let n = o_(r);
                    t.write(`const ${n} = ${i}[k];`);
                    let a = ow(t, r, p, n);
                    t.write(`${v}[k] = ${a};`);
                  }
                }),
                t.write('}'));
            }
            return v;
          })(t, r, n, i, K);
          break;
        case 'optional':
          J = (function (t, r, n, i, a = !0) {
            var o;
            let s = n._zod.def;
            if (((o = n), o._zod.traits?.has('$ZodExactOptional') === !0)) return oP(t, r, s.innerType, i, a);
            if ('defaulted' === s.innerType._zod.optin) {
              let n = o_(r),
                a = o_(r);
              return (
                t.write(`let ${n};`),
                t.write(`if (${i} === undefined) {`),
                t.indented((t) => {
                  (t.write(`const ${a} = (() => {`),
                    t.indented((t) => {
                      let n = oP(t, r, s.innerType, i);
                      t.write(`return ${n};`);
                    }),
                    t.write('})();'),
                    t.write(`if (${a} !== INVALID) ${n} = ${a};`));
                }),
                t.write('} else {'),
                t.indented((t) => {
                  let a = oP(t, r, s.innerType, i);
                  t.write(`${n} = ${a};`);
                }),
                t.write('}'),
                n
              );
            }
            let u = a ? o_(r) : null;
            return (
              u && t.write(`let ${u};`),
              t.write(`if (${i} !== undefined) {`),
              t.indented((t) => {
                let n = oP(t, r, s.innerType, i, a);
                u && null !== n && t.write(`${u} = ${n};`);
              }),
              t.write('}'),
              u
            );
          })(t, r, n, i, K);
          break;
        case 'nullable':
          J = (function (t, r, n, i, a = !0) {
            let o = n._zod.def,
              s = a ? o_(r) : null;
            return (
              s && t.write(`let ${s} = null;`),
              t.write(`if (${i} !== null) {`),
              t.indented((t) => {
                let n = oP(t, r, o.innerType, i, a);
                s && null !== n && t.write(`${s} = ${n};`);
              }),
              t.write('}'),
              s
            );
          })(t, r, n, i, K);
          break;
        case 'array':
          J = (function (t, r, n, i, a = !0) {
            let o = n._zod.def;
            t.write(`if (!Array.isArray(${i})) return INVALID;`);
            let s = a ? o_(r) : null,
              u = o_(r),
              l = o_(r);
            return (
              s && t.write(`const ${s} = new Array(${i}.length);`),
              t.write(`for (let ${u} = 0; ${u} < ${i}.length; ${u}++) {`),
              t.indented((t) => {
                t.write(`const ${l} = ${i}[${u}];`);
                let n = ow(t, r, o.element, l, a);
                s && null !== n && t.write(`${s}[${u}] = ${n};`);
              }),
              t.write('}'),
              s
            );
          })(t, r, n, i, K);
          break;
        case 'literal':
          J = (function (t, r, n, i) {
            let a = n._zod.def.values;
            if (1 !== a.length) {
              let n = ob(r, new Set(a));
              return (t.write(`if (!${n}.has(${i})) return INVALID;`), i);
            }
            let o = a[0];
            if ('number' == typeof o && Number.isNaN(o)) {
              let n = ob(r, new Set(a));
              return (t.write(`if (!${n}.has(${i})) return INVALID;`), i);
            }
            if ('string' == typeof o) t.write(`if (${i} !== ${eK(o)}) return INVALID;`);
            else if ('number' == typeof o || 'boolean' == typeof o)
              t.write(`if (${i} !== ${o}) return INVALID;`);
            else if (null === o) t.write(`if (${i} !== null) return INVALID;`);
            else if (void 0 === o) t.write(`if (${i} !== undefined) return INVALID;`);
            else if ('bigint' == typeof o) t.write(`if (${i} !== ${o}n) return INVALID;`);
            else throw new og(`literal type ${typeof o}`);
            return i;
          })(t, r, n, i);
          break;
        case 'enum':
          J = (function (t, r, n, i) {
            let a = n._zod.values;
            if (!a) throw new og('enum schema without enumerated values');
            let o = ob(r, a);
            return (t.write(`if (!${o}.has(${i})) return INVALID;`), i);
          })(t, r, n, i);
          break;
        case 'readonly': {
          let a = oR(t, r, n, i),
            o = o_(r);
          (t.write(`const ${o} = Object.freeze(${a});`), (J = o));
          break;
        }
        case 'success':
          (oR(t, r, n, i), (J = 'true'));
          break;
        case 'default':
        case 'prefault':
          J = (function (t, r, n, i) {
            let a = n._zod.def,
              o = Object.getOwnPropertyDescriptor(n._zod.def, 'defaultValue')
                ? () => n._zod.def.defaultValue
                : void 0;
            if ('prefault' === n._zod.def.type) {
              if (!o) return oP(t, r, a.innerType, i);
              let n = ob(r, o),
                s = o_(r);
              return (
                t.write(`let ${s} = ${i};`),
                t.write(`if (${i} === undefined) ${s} = ${n}();`),
                oP(t, r, a.innerType, s)
              );
            }
            let s = o_(r);
            if (o) {
              let n = ob(r, o),
                u = ob(r, e0);
              (t.write(`let ${s};`),
                t.write(`if (${i} === undefined) {`),
                t.indented((t) => {
                  t.write(`${s} = ${u}(${n}());`);
                }),
                t.write('} else {'),
                t.indented((t) => {
                  let o = oP(t, r, a.innerType, i);
                  t.write(`${s} = ${o} === undefined ? ${u}(${n}()) : ${o};`);
                }),
                t.write('}'));
            } else
              (t.write(`let ${s};`),
                t.write(`if (${i} !== undefined) {`),
                t.indented((t) => {
                  let n = oP(t, r, a.innerType, i);
                  t.write(`${s} = ${n};`);
                }),
                t.write('}'));
            return s;
          })(t, r, n, i);
          break;
        case 'nonoptional':
          let q, X;
          ((w = t),
            (k = r),
            (I = n),
            (S = i),
            (q = oP(w, k, I._zod.def.innerType, S)),
            (X = o_(k)),
            w.write(`const ${X} = ${q};`),
            w.write(`if (${X} === undefined) return INVALID;`),
            (J = X));
          break;
        case 'tuple':
          J = (function (t, r, n, i) {
            let a = n._zod.def,
              o = a.items,
              s = a.rest;
            t.write(`if (!Array.isArray(${i})) return INVALID;`);
            let u = oj(o, 'optin'),
              l = oj(o, 'optout');
            s
              ? t.write(`if (${i}.length < ${u}) return INVALID;`)
              : t.write(`if (${i}.length < ${u} || ${i}.length > ${o.length}) return INVALID;`);
            let d = o_(r);
            t.write(`const ${d} = [];`);
            for (let n = 0; n < o.length; n++) {
              let a = o[n];
              if (n >= l)
                (t.write(`if (${d}.length === ${n}) {`),
                  t.indented((t) => {
                    (t.write(`if (${n} < ${i}.length) {`),
                      t.indented((t) => {
                        let o = o_(r);
                        t.write(`const ${o} = ${i}[${n}];`);
                        let s = ow(t, r, a, o);
                        t.write(`${d}[${n}] = ${s};`);
                      }),
                      t.write('} else {'),
                      t.indented((t) => {
                        if (oz(a)) return void t.write(`${d}.length = ${n};`);
                        let i = o_(r),
                          o = o_(r);
                        (t.write(`const ${i} = undefined;`),
                          t.write(`const ${o} = (() => {`),
                          t.indented((t) => {
                            let n = ow(t, r, a, i);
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
                let o = o_(r);
                t.write(`const ${o} = ${i}[${n}];`);
                let s = ow(t, r, a, o);
                t.write(`${d}[${n}] = ${s};`);
              }
            }
            if (s) {
              let n = o_(r),
                a = o_(r);
              (t.write(`for (let ${n} = ${o.length}; ${n} < ${i}.length; ${n}++) {`),
                t.indented((t) => {
                  t.write(`const ${a} = ${i}[${n}];`);
                  let o = ow(t, r, s, a);
                  t.write(`${d}[${n}] = ${o};`);
                }),
                t.write('}'));
            }
            return d;
          })(t, r, n, i);
          break;
        case 'union':
          J = (function (t, r, n, i) {
            let a = n._zod.def,
              o = a.options;
            if (a.discriminator)
              return (function (t, r, n, i) {
                if (n.unionFallback) throw new og('discriminated union with unionFallback');
                if (0 === n.options.length) return (t.write('return INVALID;'), i);
                let a = o_(r),
                  o = o_(r);
                (t.write(`const ${a} = ${i}?.[${eK(n.discriminator)}];`), t.write(`let ${o};`));
                let s = !0,
                  u = new Set();
                for (let l of n.options) {
                  let d = l._zod.propValues?.[n.discriminator];
                  if (!d || 0 === d.size)
                    throw new og('discriminated union option without static discriminator values');
                  for (let t of d) {
                    if (u.has(t)) throw new og(`duplicate discriminator value ${String(t)}`);
                    u.add(t);
                  }
                  let c = Array.from(d, (t) =>
                      (function (t, r, n) {
                        if ('string' == typeof n) return `${r} === ${eK(n)}`;
                        if ('number' == typeof n)
                          return Number.isNaN(n) ? `Number.isNaN(${r})` : `${r} === ${n}`;
                        if ('boolean' == typeof n) return `${r} === ${n}`;
                        if (null === n) return `${r} === null`;
                        if (void 0 === n) return `${r} === undefined`;
                        if ('bigint' == typeof n) return `${r} === ${n}n`;
                        if ('symbol' == typeof n) {
                          let i = ob(t, n);
                          return `${r} === ${i}`;
                        }
                        throw new og(`literal discriminator value ${String(n)}`);
                      })(r, a, t),
                    ),
                    f = s ? 'if' : 'else if';
                  (t.write(`${f} (${c.join(' || ')}) {`),
                    t.indented((t) => {
                      let n = oP(t, r, l, i);
                      t.write(`${o} = ${n};`);
                    }),
                    t.write('}'),
                    (s = !1));
                }
                return (t.write('else { return INVALID; }'), o);
              })(t, r, a, i);
            if (!1 === a.inclusive) throw new og('exclusive unions (z.xor)');
            if (0 === o.length) return (t.write('return INVALID;'), i);
            if (1 === o.length) return oP(t, r, o[0], i);
            if (o.every((t) => 'literal' === t._zod.def.type && !t._zod.def.checks?.length)) {
              let n = ob(r, new Set(o.flatMap((t) => t._zod.def.values)));
              return (t.write(`if (!${n}.has(${i})) return INVALID;`), i);
            }
            let s = o_(r);
            t.write(`let ${s};`);
            for (let n = 0; n < o.length; n++) {
              let a = o[n];
              (0 === n ? t.write(`${s} = (() => {`) : t.write(`if (${s} === INVALID) ${s} = (() => {`),
                t.indented((t) => {
                  let n = oP(t, r, a, i);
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
            (A = n),
            (E = i),
            (Y = A._zod.def),
            (N.definite = !1),
            (Q = ow(O, N, Y.left, E)),
            (ee = ow(O, N, Y.right, E)),
            (et = ob(N, aa)),
            (er = o_(N)),
            O.write(`const ${er} = ${et}(${Q}, ${ee});`),
            O.write(`if (!${er}.valid) return INVALID;`),
            (J = `${er}.data`));
          break;
        case 'record':
          J = (function (t, r, n, i) {
            let a = n._zod.def,
              o = ob(r, eQ);
            t.write(`if (!${o}(${i})) return INVALID;`);
            let s = o_(r),
              u = o_(r),
              l = o_(r);
            t.write(`const ${s} = {};`);
            let d = a.partial ? void 0 : a.keyType._zod.values;
            if (d) {
              let n = [];
              for (let o of d) {
                var c, f;
                if ('string' != typeof o && 'number' != typeof o && 'symbol' != typeof o)
                  throw new og(`record key value ${String(o)}`);
                let u = 'number' == typeof o ? o.toString() : o;
                if ('__proto__' === u) throw new og('record key "__proto__"');
                n.push(u);
                let l = ob(r, o),
                  d = oP(t, r, a.keyType, l),
                  m = o_(r);
                t.write(`const ${m} = ${i}[${((c = r), 'string' == typeof (f = u) ? eK(f) : ob(c, f))}];`);
                let p = ow(t, r, a.valueType, m);
                t.write(`${s}[${d}] = ${p};`);
              }
              let o = ob(r, new Set(n));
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
                o = oy(a.keyType);
              !1 === o.definite && (r.definite = !1);
              let l = ob(r, o),
                d = ob(r, nn),
                c = o_(r);
              return (
                oC(t, r, i, u, (t) => {
                  (t.write(`let ${c} = ${l}(${u});`),
                    t.write(
                      `if (${c} === INVALID && typeof ${u} === "string" && ${d}.test(${u})) ${c} = ${l}(Number(${u}));`,
                    ),
                    n
                      ? t.write(`if (${c} === INVALID) { ${s}[${u}] = ${i}[${u}]; continue; }`)
                      : t.write(`if (${c} === INVALID) return INVALID;`),
                    t.write(`if (${c} === "__proto__") continue;`));
                  let o = o_(r);
                  t.write(`const ${o} = ${i}[${u}];`);
                  let f = ow(t, r, a.valueType, o);
                  t.write(`${s}[${c}] = ${f};`);
                }),
                s
              );
            }
            return (
              oC(
                t,
                r,
                i,
                u,
                (t) => {
                  t.write(`const ${l} = ${i}[${u}];`);
                  let n = ow(t, r, a.valueType, l);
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
          ((T = t),
            (D = r),
            (P = n),
            (z = i),
            (en = P._zod.def),
            T.write(`if (!(${z} instanceof Map)) return INVALID;`),
            (ei = o_(D)),
            (ea = o_(D)),
            (eo = o_(D)),
            T.write(`const ${ei} = new Map();`),
            T.write(`for (const [${ea}, ${eo}] of ${z}) {`),
            T.indented((t) => {
              let r = oP(t, D, en.keyType, ea),
                n = oP(t, D, en.valueType, eo);
              t.write(`${ei}.set(${r}, ${n});`);
            }),
            T.write('}'),
            (J = ei));
          break;
        case 'set':
          let es, eu, el;
          ((U = t),
            (R = r),
            (j = n),
            (C = i),
            (es = j._zod.def),
            U.write(`if (!(${C} instanceof Set)) return INVALID;`),
            (eu = o_(R)),
            (el = o_(R)),
            U.write(`const ${eu} = new Set();`),
            U.write(`for (const ${el} of ${C}) {`),
            U.indented((t) => {
              let r = oP(t, R, es.valueType, el);
              t.write(`${eu}.add(${r});`);
            }),
            U.write('}'),
            (J = eu));
          break;
        case 'file':
          ((Z = t), (L = i), Z.write(`if (!(${L} instanceof File)) return INVALID;`), (J = L));
          break;
        case 'template_literal':
          J = (function (t, r, n, i) {
            t.write(`if (typeof ${i} !== "string") return INVALID;`);
            let a = n._zod.pattern;
            if (a) {
              let n = ob(r, a);
              (t.write(`${n}.lastIndex = 0;`), t.write(`if (!${n}.test(${i})) return INVALID;`));
            }
            return i;
          })(t, r, n, i);
          break;
        case 'lazy':
          let ed, ec, ef;
          ((M = t),
            (B = r),
            (F = n),
            (V = i),
            (ed = o$(B, F._zod.def.getter)),
            (ec = ob(B, { parser: null })),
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
            (ef = o_(B)),
            M.write(`const ${ef} = ${ec}.parser(${V});`),
            M.write(`if (${ef} === INVALID) return INVALID;`),
            (J = ef));
          break;
        case 'pipe':
          J = (function (t, r, n, i) {
            let a = n._zod.def,
              o = oP(t, r, a.in, i);
            if (!a.transform) return oP(t, r, a.out, o);
            {
              if (oZ(a.transform)) throw new op('z.compile: async transforms in pipes are not supported');
              let n = a.transform,
                i = o$(r, (t) => {
                  let r = { value: t, issues: [], addIssue: oE },
                    i = n(t, r);
                  return i instanceof Promise ? of : 0 === r.issues.length ? i : of;
                }),
                s = o_(r);
              return (
                t.write(`const ${s} = ${i}(${o});`),
                t.write(`if (${s} === INVALID) return INVALID;`),
                oP(t, r, a.out, s)
              );
            }
          })(t, r, n, i);
          break;
        case 'custom':
          J = (function (t, r, n, i) {
            let a = n._zod.def;
            if (a.fn) {
              if (oZ(a.fn)) throw new op('z.compile: async custom predicates are not supported');
              let n = o$(r, a.fn),
                o = ob(r, oA),
                s = o_(r);
              (t.write(`const ${s} = ${n}(${i});`),
                t.write(`if (${s} instanceof Promise) ${o}();`),
                t.write(`if (!${s}) return INVALID;`));
            } else throw new og('custom schema without a predicate function');
            return i;
          })(t, r, n, i);
          break;
        case 'transform':
          J = (function (t, r, n, i) {
            let a = n._zod.def;
            if (a.transform) {
              if (oZ(a.transform)) throw new op('z.compile: async transforms are not supported');
              let n = a.transform,
                o = o$(r, (t) => {
                  let r = { value: t, issues: [], addIssue: oE },
                    i = n(t, r);
                  return i instanceof Promise ? of : 0 === r.issues.length ? i : of;
                }),
                s = o_(r);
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
          J = (function (t, r, n, i) {
            let a = n._zod.def;
            if (!a.catchValue[tL])
              throw new og('catch with a callback (only a constant catch value compiles)', !1);
            let o = o_(r);
            (t.write(`let ${o} = (() => {`),
              t.indented((t) => {
                let n = ow(t, r, a.innerType, i);
                t.write(`return ${n};`);
              }),
              t.write('})();'));
            let s = ob(r, a.innerType),
              u = o$(r, a.catchValue),
              l = ob(r, oL);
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
          throw new og(`schema type ${G}`);
      }
      return null === J
        ? null
        : (function (t, r, n, i) {
            let a = n._zod.def.checks;
            if (!a || 0 === a.length) return i;
            let o = i;
            for (let n of a) {
              let i = n._zod.def;
              if (i.when && !ok.has(i.check)) throw new og('check with a custom "when" condition');
              switch (i.check) {
                case 'greater_than':
                  !(function (t, r, n, i) {
                    let a = n.inclusive ? '<' : '<=';
                    t.write(`if (${i} ${a} ${oO(r, n.value)}) return INVALID;`);
                  })(t, r, i, o);
                  break;
                case 'less_than':
                  !(function (t, r, n, i) {
                    let a = n.inclusive ? '>' : '>=';
                    t.write(`if (${i} ${a} ${oO(r, n.value)}) return INVALID;`);
                  })(t, r, i, o);
                  break;
                case 'multiple_of':
                  !(function (t, r, n, i) {
                    if ('bigint' == typeof n.value) {
                      if (n.value === BigInt(0)) throw new og('multiple_of check with a zero divisor');
                      t.write(`if (${i} % ${n.value}n !== 0n) return INVALID;`);
                    } else {
                      let a = ob(r, eP);
                      t.write(`if (${a}(${i}, ${oS(n.value, 'multiple_of')}) !== 0) return INVALID;`);
                    }
                  })(t, r, i, o);
                  break;
                case 'number_format':
                  oN(t, i, o);
                  break;
                case 'min_length': {
                  let n = oS(i.minimum, 'min_length'),
                    a = oI(t, r, o, `${o}.length >= ${n} && ${o}.length < ${2 * i.minimum}`);
                  t.write(`if (${a} < ${n}) return INVALID;`);
                  break;
                }
                case 'max_length': {
                  let n = oS(i.maximum, 'max_length'),
                    a = oI(t, r, o, `${o}.length > ${n}`);
                  t.write(`if (${a} > ${n}) return INVALID;`);
                  break;
                }
                case 'length_equals': {
                  let n = oS(i.length, 'length_equals'),
                    a = oI(t, r, o, `${o}.length >= ${n} && ${o}.length <= ${2 * i.length}`);
                  t.write(`if (${a} !== ${n}) return INVALID;`);
                  break;
                }
                case 'min_size':
                  t.write(`if (${o}.size < ${oS(i.minimum, 'min_size')}) return INVALID;`);
                  break;
                case 'max_size':
                  t.write(`if (${o}.size > ${oS(i.maximum, 'max_size')}) return INVALID;`);
                  break;
                case 'size_equals':
                  t.write(`if (${o}.size !== ${oS(i.size, 'size_equals')}) return INVALID;`);
                  break;
                case 'string_format':
                  o = oD(t, r, i, o);
                  break;
                case 'custom':
                  o = (function (t, r, n, i) {
                    let a = n._zod.def;
                    if (a.fn) {
                      if (oZ(a.fn)) throw new op('z.compile: async .refine() predicates are not supported');
                      let n = o$(r, a.fn),
                        o = ob(r, oA),
                        s = o_(r);
                      return (
                        t.write(`const ${s} = ${n}(${i});`),
                        t.write(`if (${s} instanceof Promise) ${o}();`),
                        t.write(`if (!${s}) return INVALID;`),
                        i
                      );
                    }
                    if (n._zod.check) {
                      if (oZ(n._zod.check))
                        throw new op('z.compile: async .superRefine() / check functions are not supported');
                      let a = n._zod.check,
                        o = o$(r, (t) => {
                          let r = { value: t, issues: [], addIssue: oE };
                          return (a(r) instanceof Promise && oA(), 0 === r.issues.length ? r.value : of);
                        }),
                        s = o_(r);
                      return (
                        t.write(`const ${s} = ${o}(${i});`),
                        t.write(`if (${s} === INVALID) return INVALID;`),
                        s
                      );
                    }
                    throw new og('custom check without a predicate or check function');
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
                          throw new og(`bigint format ${i}`);
                      }
                  })(t, i, o);
                  break;
                case 'mime_type':
                  !(function (t, r, n, i) {
                    let a = n.mime;
                    if (a && a.length > 0) {
                      let n = ob(r, new Set(a));
                      t.write(`if (!${n}.has(${i}.type)) return INVALID;`);
                    }
                  })(t, r, i, o);
                  break;
                case 'property':
                  !(function (t, r, n, i) {
                    let a = `${i}[${JSON.stringify(n.property)}]`;
                    oP(t, r, n.schema, a);
                  })(t, r, i, o);
                  break;
                case 'properties':
                  !(function (t, r, n, i) {
                    if (n.when) throw new og('check with a custom "when" condition');
                    t.write(`if (${i} == null) return INVALID;`);
                    let a = n.shape;
                    for (let n of Reflect.ownKeys(a)) {
                      let o = 'symbol' == typeof n ? ob(r, n) : eK(n),
                        s = o_(r);
                      (t.write(`const ${s} = ${i}[${o}];`), ow(t, r, a[n], s, !1));
                    }
                  })(t, r, i, o);
                  break;
                case 'overwrite': {
                  let i = o_(r);
                  ((function (t, r, n, i, a) {
                    let o = n._zod.def.tx;
                    if (!o) throw new og('overwrite check without a transform function');
                    if (oZ(o)) throw new op('z.compile: async overwrite transforms are not supported');
                    let s = ob(r, o);
                    t.write(`const ${a} = ${s}(${i});`);
                  })(t, r, n, o, i),
                    (o = i));
                  break;
                }
                default:
                  throw new og(`check type ${i.check}`);
              }
            }
            return o;
          })(t, r, n, J);
    }
    function oz(t) {
      return 'optional' === t._zod.optin && 'optional' === t._zod.optout;
    }
    function oU(t) {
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
    function oR(t, r, n, i) {
      return oP(t, r, n._zod.def.innerType, i);
    }
    function oj(t, r) {
      for (let n = t.length - 1; n >= 0; n--)
        if (!('optin' === r ? void 0 !== t[n]._zod.optin : 'optional' === t[n]._zod.optout)) return n + 1;
      return 0;
    }
    function oC(t, r, n, i, a, o) {
      let s = ob(r, Object.prototype.propertyIsEnumerable),
        u = o_(r),
        l = o_(r),
        d = o_(r);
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
    function oZ(t) {
      return (
        'function' == typeof t &&
        ('AsyncFunction' === t.constructor.name || 'AsyncFunction' === t[Symbol.toStringTag])
      );
    }
    function oL(t, r, n) {
      let i = t._zod.run({ value: n, issues: [] }, {});
      return i && 'function' == typeof i.then ? of : 0 === i.issues.length ? i.value : r();
    }
    function oM(t) {
      return (t.checks && (t.checks = [...t.checks]), t);
    }
    function oB(t, r) {
      return new t(oM({ type: 'string', ...e5(r) }));
    }
    function oF(t, r) {
      return new t(oM({ type: 'string', coerce: !0, ...e5(r) }));
    }
    function oV(t, r) {
      return new t({ type: 'string', format: 'email', check: 'string_format', abort: !1, ...e5(r) });
    }
    function oJ(t, r) {
      return new t({ type: 'string', format: 'guid', check: 'string_format', abort: !1, ...e5(r) });
    }
    function oW(t, r) {
      return new t({ type: 'string', format: 'uuid', check: 'string_format', abort: !1, ...e5(r) });
    }
    function oG(t, r) {
      return new t({
        type: 'string',
        format: 'uuid',
        check: 'string_format',
        abort: !1,
        version: 'v4',
        ...e5(r),
      });
    }
    function oK(t, r) {
      return new t({
        type: 'string',
        format: 'uuid',
        check: 'string_format',
        abort: !1,
        version: 'v6',
        ...e5(r),
      });
    }
    function oH(t, r) {
      return new t({
        type: 'string',
        format: 'uuid',
        check: 'string_format',
        abort: !1,
        version: 'v7',
        ...e5(r),
      });
    }
    function oq(t, r) {
      return new t({ type: 'string', format: 'url', check: 'string_format', abort: !1, ...e5(r) });
    }
    function oX(t, r) {
      return new t({ type: 'string', format: 'emoji', check: 'string_format', abort: !1, ...e5(r) });
    }
    function oY(t, r) {
      return new t({ type: 'string', format: 'nanoid', check: 'string_format', abort: !1, ...e5(r) });
    }
    function oQ(t, r) {
      return new t({ type: 'string', format: 'cuid', check: 'string_format', abort: !1, ...e5(r) });
    }
    function o0(t, r) {
      return new t({ type: 'string', format: 'cuid2', check: 'string_format', abort: !1, ...e5(r) });
    }
    function o1(t, r) {
      return new t({ type: 'string', format: 'ulid', check: 'string_format', abort: !1, ...e5(r) });
    }
    function o4(t, r) {
      return new t({ type: 'string', format: 'xid', check: 'string_format', abort: !1, ...e5(r) });
    }
    function o6(t, r) {
      return new t({ type: 'string', format: 'ksuid', check: 'string_format', abort: !1, ...e5(r) });
    }
    function o2(t, r) {
      return new t({ type: 'string', format: 'ipv4', check: 'string_format', abort: !1, ...e5(r) });
    }
    function o9(t, r) {
      return new t({ type: 'string', format: 'ipv6', check: 'string_format', abort: !1, ...e5(r) });
    }
    function o3(t, r) {
      return new t({ type: 'string', format: 'mac', check: 'string_format', abort: !1, ...e5(r) });
    }
    function o5(t, r) {
      return new t({ type: 'string', format: 'cidrv4', check: 'string_format', abort: !1, ...e5(r) });
    }
    function o7(t, r) {
      return new t({ type: 'string', format: 'cidrv6', check: 'string_format', abort: !1, ...e5(r) });
    }
    function o8(t, r) {
      return new t({ type: 'string', format: 'base64', check: 'string_format', abort: !1, ...e5(r) });
    }
    function se(t, r) {
      return new t({ type: 'string', format: 'base64url', check: 'string_format', abort: !1, ...e5(r) });
    }
    function st(t, r) {
      return new t({ type: 'string', format: 'e164', check: 'string_format', abort: !1, ...e5(r) });
    }
    function sr(t, r) {
      return new t({ type: 'string', format: 'credit_card', check: 'string_format', abort: !1, ...e5(r) });
    }
    function sn(t, r) {
      return new t({ type: 'string', format: 'iban', check: 'string_format', abort: !1, ...e5(r) });
    }
    function si(t, r) {
      return new t({ type: 'string', format: 'jwt', check: 'string_format', abort: !1, ...e5(r) });
    }
    (t.s(
      [
        'INVALID',
        0,
        of,
        'ZodCompileAsyncError',
        0,
        op,
        'ZodCompileUnsupportedError',
        0,
        og,
        'compile',
        0,
        ov,
        'compileFn',
        0,
        oy,
        'withParser',
        0,
        oh,
      ],
      62792,
    ),
      t.i(62792));
    let sa = { Any: null, Minute: -1, Second: 0, Millisecond: 3, Microsecond: 6 };
    function so(t, r) {
      return new t({
        type: 'string',
        format: 'datetime',
        check: 'string_format',
        offset: !1,
        local: !1,
        precision: null,
        ...e5(r),
      });
    }
    function ss(t, r) {
      return new t({ type: 'string', format: 'date', check: 'string_format', ...e5(r) });
    }
    function su(t, r) {
      return new t({ type: 'string', format: 'time', check: 'string_format', precision: null, ...e5(r) });
    }
    function sl(t, r) {
      return new t({ type: 'string', format: 'duration', check: 'string_format', ...e5(r) });
    }
    function sd(t, r) {
      return new t(oM({ type: 'number', checks: [], ...e5(r) }));
    }
    function sc(t, r) {
      return new t(oM({ type: 'number', coerce: !0, checks: [], ...e5(r) }));
    }
    function sf(t, r) {
      return new t({ type: 'number', check: 'number_format', abort: !1, format: 'safeint', ...e5(r) });
    }
    function sm(t, r) {
      return new t({ type: 'number', check: 'number_format', abort: !1, format: 'float32', ...e5(r) });
    }
    function sp(t, r) {
      return new t({ type: 'number', check: 'number_format', abort: !1, format: 'float64', ...e5(r) });
    }
    function sg(t, r) {
      return new t({ type: 'number', check: 'number_format', abort: !1, format: 'int32', ...e5(r) });
    }
    function sv(t, r) {
      return new t({ type: 'number', check: 'number_format', abort: !1, format: 'uint32', ...e5(r) });
    }
    function sh(t, r) {
      return new t({ type: 'boolean', ...e5(r) });
    }
    function sy(t, r) {
      return new t({ type: 'boolean', coerce: !0, ...e5(r) });
    }
    function sb(t, r) {
      return new t({ type: 'bigint', ...e5(r) });
    }
    function s$(t, r) {
      return new t({ type: 'bigint', coerce: !0, ...e5(r) });
    }
    function s_(t, r) {
      return new t({ type: 'bigint', check: 'bigint_format', abort: !1, format: 'int64', ...e5(r) });
    }
    function sx(t, r) {
      return new t({ type: 'bigint', check: 'bigint_format', abort: !1, format: 'uint64', ...e5(r) });
    }
    function sw(t, r) {
      return new t({ type: 'symbol', ...e5(r) });
    }
    function sk(t, r) {
      return new t({ type: 'undefined', ...e5(r) });
    }
    function sI(t, r) {
      return new t({ type: 'null', ...e5(r) });
    }
    function sS(t) {
      return new t({ type: 'any' });
    }
    function sO(t) {
      return new t({ type: 'unknown' });
    }
    function sN(t, r) {
      return new t({ type: 'never', ...e5(r) });
    }
    function sA(t, r) {
      return new t({ type: 'void', ...e5(r) });
    }
    function sE(t, r) {
      return new t({ type: 'date', ...e5(r) });
    }
    function sT(t, r) {
      return new t({ type: 'date', coerce: !0, ...e5(r) });
    }
    function sD(t, r) {
      return new t({ type: 'nan', ...e5(r) });
    }
    function sP(t, r) {
      return new nS({ check: 'less_than', ...e5(r), value: t, inclusive: !1 });
    }
    function sz(t, r) {
      return new nS({ check: 'less_than', ...e5(r), value: t, inclusive: !0 });
    }
    function sU(t, r) {
      return new nO({ check: 'greater_than', ...e5(r), value: t, inclusive: !1 });
    }
    function sR(t, r) {
      return new nO({ check: 'greater_than', ...e5(r), value: t, inclusive: !0 });
    }
    function sj(t) {
      return sU(0, t);
    }
    function sC(t) {
      return sP(0, t);
    }
    function sZ(t) {
      return sz(0, t);
    }
    function sL(t) {
      return sR(0, t);
    }
    function sM(t, r) {
      return new nN({ check: 'multiple_of', ...e5(r), value: t });
    }
    function sB(t, r) {
      return new nT({ check: 'max_size', ...e5(r), maximum: t });
    }
    function sF(t, r) {
      return new nD({ check: 'min_size', ...e5(r), minimum: t });
    }
    function sV(t, r) {
      return new nP({ check: 'size_equals', ...e5(r), size: t });
    }
    function sJ(t, r) {
      return new nz({ check: 'max_length', ...e5(r), maximum: t });
    }
    function sW(t, r) {
      return new nU({ check: 'min_length', ...e5(r), minimum: t });
    }
    function sG(t, r) {
      return new nR({ check: 'length_equals', ...e5(r), length: t });
    }
    function sK(t, r) {
      return new nC({ check: 'string_format', format: 'regex', ...e5(r), pattern: t });
    }
    function sH(t) {
      return new nZ({ check: 'string_format', format: 'lowercase', ...e5(t) });
    }
    function sq(t) {
      return new nL({ check: 'string_format', format: 'uppercase', ...e5(t) });
    }
    function sX(t, r) {
      return new nM({ check: 'string_format', format: 'includes', ...e5(r), includes: t });
    }
    function sY(t, r) {
      return new nB({ check: 'string_format', format: 'starts_with', ...e5(r), prefix: t });
    }
    function sQ(t, r) {
      return new nF({ check: 'string_format', format: 'ends_with', ...e5(r), suffix: t });
    }
    function s0(t, r, n) {
      return new nJ({ check: 'property', property: t, schema: r, ...e5(n) });
    }
    function s1(t, r) {
      return new nW({ check: 'properties', shape: t, ...e5(r) });
    }
    function s4(t, r) {
      return new nG({ check: 'mime_type', mime: t, ...e5(r) });
    }
    function s6(t) {
      return new nK({ check: 'overwrite', tx: t });
    }
    function s2(t) {
      return s6((r) => r.normalize(t));
    }
    function s9() {
      return s6((t) => t.trim());
    }
    function s3() {
      return s6((t) => t.toLowerCase());
    }
    function s5() {
      return s6((t) => t.toUpperCase());
    }
    function s7() {
      return s6((t) => eH(t));
    }
    function s8(t, r, n) {
      return new t({ type: 'array', element: r, ...e5(n) });
    }
    function ue(t, r, n) {
      return new t({ type: 'union', options: r, ...e5(n) });
    }
    function ut(t, r, n) {
      return new t({ type: 'union', options: r, inclusive: !1, ...e5(n) });
    }
    function ur(t, r, n, i) {
      return new t({ type: 'union', options: n, discriminator: r, ...e5(i) });
    }
    function un(t, r, n) {
      return new t({ type: 'intersection', left: r, right: n });
    }
    function ui(t, r, n, i) {
      let a = n instanceof nX,
        o = a ? i : n;
      return new t({ type: 'tuple', items: r, rest: a ? n : null, ...e5(o) });
    }
    function ua(t, r, n, i) {
      return new t({ type: 'record', keyType: r, valueType: n, ...e5(i) });
    }
    function uo(t, r, n, i) {
      return new t({ type: 'map', keyType: r, valueType: n, ...e5(i) });
    }
    function us(t, r, n) {
      return new t({ type: 'set', valueType: r, ...e5(n) });
    }
    function uu(t, r, n) {
      return new t({
        type: 'enum',
        entries: Array.isArray(r) ? Object.fromEntries(r.map((t) => [t, t])) : r,
        ...e5(n),
      });
    }
    function ul(t, r, n) {
      return new t({ type: 'enum', entries: r, ...e5(n) });
    }
    function ud(t, r, n) {
      return new t({ type: 'literal', values: Array.isArray(r) ? r : [r], ...e5(n) });
    }
    function uc(t, r) {
      return new t({ type: 'file', ...e5(r) });
    }
    function uf(t, r) {
      return new t({ type: 'transform', transform: r });
    }
    function um(t, r) {
      return new t({ type: 'optional', innerType: r });
    }
    function up(t, r) {
      return new t({ type: 'nullable', innerType: r });
    }
    function ug(t, r, n) {
      return new t({
        type: 'default',
        innerType: r,
        get defaultValue() {
          return 'function' == typeof n ? n() : e0(n);
        },
      });
    }
    function uv(t, r, n) {
      return new t({ type: 'nonoptional', innerType: r, ...e5(n) });
    }
    function uh(t, r) {
      return new t({ type: 'success', innerType: r });
    }
    function uy(t, r, n) {
      return new t({ type: 'catch', innerType: r, catchValue: 'function' == typeof n ? n : tM(n) });
    }
    function ub(t, r, n) {
      return new t({ type: 'pipe', in: r, out: n });
    }
    function u$(t, r) {
      return new t({ type: 'readonly', innerType: r });
    }
    function u_(t, r, n) {
      return new t({ type: 'template_literal', parts: r, ...e5(n) });
    }
    function ux(t, r) {
      return new t({ type: 'lazy', getter: r });
    }
    function uw(t, r) {
      return new t({ type: 'promise', innerType: r });
    }
    function uk(t, r, n) {
      let i = e5(n);
      return (i.abort ?? (i.abort = !0), new t({ type: 'custom', check: 'custom', fn: r, ...i }));
    }
    function uI(t, r, n) {
      return new t({ type: 'custom', check: 'custom', fn: r, ...e5(n) });
    }
    function uS(t, r) {
      let n = uO(
        (r) => (
          (r.addIssue = (t) => {
            'string' == typeof t
              ? r.issues.push(tw(t, r.value, n._zod.def))
              : (t.fatal && (t.continue = !1),
                t.code ?? (t.code = 'custom'),
                'input' in t || (t.input = r.value),
                t.inst ?? (t.inst = n),
                t.continue ?? (t.continue = !n._zod.def.abort),
                r.issues.push(tw(t)));
          }),
          t(r.value, r)
        ),
        r,
      );
      return n;
    }
    function uO(t, r) {
      let n = new nx({ check: 'custom', ...e5(r) });
      return ((n._zod.check = t), n);
    }
    function uN(t) {
      let r = new nx({ check: 'describe' });
      return (
        (r._zod.onattach = [
          (r) => {
            let n = oc.get(r) ?? {};
            oc.add(r, { ...n, description: t });
          },
        ]),
        (r._zod.check = () => {}),
        r
      );
    }
    function uA(t) {
      let r = new nx({ check: 'meta' });
      return (
        (r._zod.onattach = [
          (r) => {
            let n = oc.get(r) ?? {};
            oc.add(r, { ...n, ...t });
          },
        ]),
        (r._zod.check = () => {}),
        r
      );
    }
    function uE(t, r) {
      let n = e5(r),
        i = n.truthy ?? ['true', '1', 'yes', 'on', 'y', 'enabled'],
        a = n.falsy ?? ['false', '0', 'no', 'off', 'n', 'disabled'];
      'sensitive' !== n.case &&
        ((i = i.map((t) => ('string' == typeof t ? t.toLowerCase() : t))),
        (a = a.map((t) => ('string' == typeof t ? t.toLowerCase() : t))));
      let o = new Set(i),
        s = new Set(a),
        u = t.Codec ?? aU,
        l = t.Boolean ?? iB,
        d = new u({
          type: 'pipe',
          in: new (t.String ?? n1)({ type: 'string', error: n.error }),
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
    function uT(t, r, n, i = {}) {
      let a = {
        check: 'string_format',
        type: 'string',
        format: r,
        fn: 'function' == typeof n ? n : (t) => n.test(t),
        ...e5(i),
      };
      return (n instanceof RegExp && (a.pattern = n), new t(a));
    }
    function uD(t, ...r) {
      for (let n of r)
        for (let r of Reflect.ownKeys(n)) Object.prototype.propertyIsEnumerable.call(n, r) && ej(t, r, n[r]);
      return t;
    }
    function uP(t) {
      let r = t?.target ?? 'draft-2020-12';
      return (
        'draft-4' === r && (r = 'draft-04'),
        'draft-7' === r && (r = 'draft-07'),
        {
          processors: t.processors ?? {},
          metadataRegistry: t?.metadata ?? oc,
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
    function uz(t, r, n, i, a) {
      let o =
        'function' == typeof r.unrepresentable
          ? r.unrepresentable({ zodSchema: t, path: i.path, message: a })
          : r.unrepresentable;
      if ('any' === o) return !1;
      if (void 0 === o || 'throw' === o) throw Error(a);
      return (Object.assign(n, o), !0);
    }
    function uU(t, r, n = { path: [], schemaPath: [] }) {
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
        o && (s.ref || (s.ref = o), uU(o, r, i), (r.seen.get(o).isParent = !0));
      }
      let l = r.metadataRegistry.get(t);
      return (
        l && uD(s.schema, l),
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
    function uR(t) {
      return t.replace(/~/g, '~0').replace(/\//g, '~1');
    }
    function uj(t, r) {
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
              return ((r[1].defId = o), { defId: o, ref: `${a('__shared')}#/${i}/${uR(o)}` });
            }
            let a = `#/${i}/`;
            if (r[1] === n && !r[1].schema.id) return { ref: '#' };
            let o = r[1].schema.id ?? `__schema${t.counter++}`;
            return { defId: o, ref: a + uR(o) };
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
        sa,
        '_any',
        0,
        sS,
        '_array',
        0,
        s8,
        '_base64',
        0,
        o8,
        '_base64url',
        0,
        se,
        '_bigint',
        0,
        sb,
        '_boolean',
        0,
        sh,
        '_catch',
        0,
        uy,
        '_check',
        0,
        uO,
        '_cidrv4',
        0,
        o5,
        '_cidrv6',
        0,
        o7,
        '_coercedBigint',
        0,
        s$,
        '_coercedBoolean',
        0,
        sy,
        '_coercedDate',
        0,
        sT,
        '_coercedNumber',
        0,
        sc,
        '_coercedString',
        0,
        oF,
        '_creditCard',
        0,
        sr,
        '_cuid',
        0,
        oQ,
        '_cuid2',
        0,
        o0,
        '_custom',
        0,
        uk,
        '_date',
        0,
        sE,
        '_default',
        0,
        ug,
        '_discriminatedUnion',
        0,
        ur,
        '_e164',
        0,
        st,
        '_email',
        0,
        oV,
        '_emoji',
        0,
        oX,
        '_endsWith',
        0,
        sQ,
        '_enum',
        0,
        uu,
        '_file',
        0,
        uc,
        '_float32',
        0,
        sm,
        '_float64',
        0,
        sp,
        '_gt',
        0,
        sU,
        '_gte',
        0,
        sR,
        '_guid',
        0,
        oJ,
        '_iban',
        0,
        sn,
        '_includes',
        0,
        sX,
        '_int',
        0,
        sf,
        '_int32',
        0,
        sg,
        '_int64',
        0,
        s_,
        '_intersection',
        0,
        un,
        '_ipv4',
        0,
        o2,
        '_ipv6',
        0,
        o9,
        '_isoDate',
        0,
        ss,
        '_isoDateTime',
        0,
        so,
        '_isoDuration',
        0,
        sl,
        '_isoTime',
        0,
        su,
        '_jwt',
        0,
        si,
        '_ksuid',
        0,
        o6,
        '_lazy',
        0,
        ux,
        '_length',
        0,
        sG,
        '_literal',
        0,
        ud,
        '_lowercase',
        0,
        sH,
        '_lt',
        0,
        sP,
        '_lte',
        0,
        sz,
        '_mac',
        0,
        o3,
        '_map',
        0,
        uo,
        '_max',
        0,
        sz,
        '_maxLength',
        0,
        sJ,
        '_maxSize',
        0,
        sB,
        '_mime',
        0,
        s4,
        '_min',
        0,
        sR,
        '_minLength',
        0,
        sW,
        '_minSize',
        0,
        sF,
        '_multipleOf',
        0,
        sM,
        '_nan',
        0,
        sD,
        '_nanoid',
        0,
        oY,
        '_nativeEnum',
        0,
        ul,
        '_negative',
        0,
        sC,
        '_never',
        0,
        sN,
        '_nonnegative',
        0,
        sL,
        '_nonoptional',
        0,
        uv,
        '_nonpositive',
        0,
        sZ,
        '_normalize',
        0,
        s2,
        '_null',
        0,
        sI,
        '_nullable',
        0,
        up,
        '_number',
        0,
        sd,
        '_optional',
        0,
        um,
        '_overwrite',
        0,
        s6,
        '_pipe',
        0,
        ub,
        '_positive',
        0,
        sj,
        '_promise',
        0,
        uw,
        '_properties',
        0,
        s1,
        '_property',
        0,
        s0,
        '_readonly',
        0,
        u$,
        '_record',
        0,
        ua,
        '_refine',
        0,
        uI,
        '_regex',
        0,
        sK,
        '_set',
        0,
        us,
        '_size',
        0,
        sV,
        '_slugify',
        0,
        s7,
        '_startsWith',
        0,
        sY,
        '_string',
        0,
        oB,
        '_stringFormat',
        0,
        uT,
        '_stringbool',
        0,
        uE,
        '_success',
        0,
        uh,
        '_superRefine',
        0,
        uS,
        '_symbol',
        0,
        sw,
        '_templateLiteral',
        0,
        u_,
        '_toLowerCase',
        0,
        s3,
        '_toUpperCase',
        0,
        s5,
        '_transform',
        0,
        uf,
        '_trim',
        0,
        s9,
        '_tuple',
        0,
        ui,
        '_uint32',
        0,
        sv,
        '_uint64',
        0,
        sx,
        '_ulid',
        0,
        o1,
        '_undefined',
        0,
        sk,
        '_union',
        0,
        ue,
        '_unknown',
        0,
        sO,
        '_uppercase',
        0,
        sq,
        '_url',
        0,
        oq,
        '_uuid',
        0,
        oW,
        '_uuidv4',
        0,
        oG,
        '_uuidv6',
        0,
        oK,
        '_uuidv7',
        0,
        oH,
        '_void',
        0,
        sA,
        '_xid',
        0,
        o4,
        '_xor',
        0,
        ut,
        'describe',
        0,
        uN,
        'meta',
        0,
        uA,
      ],
      71780,
    ),
      t.i(71780));
    let uC = new Set(['type', 'properties', 'required', 'additionalProperties']),
      uZ = ['oneOf', 'anyOf'];
    function uL(t) {
      let r = t.additionalProperties;
      return void 0 === r || !1 === r || 'object' != typeof r || null === r
        ? null
        : Object.keys(r).length
          ? r
          : null;
    }
    function uM(t) {
      let r = [];
      for (let n of t) {
        if ('object' != typeof n || 'object' !== n.type) return null;
        for (let t in n) if (!uC.has(t)) return null;
        r.push(n);
      }
      let n = {},
        i = new Set();
      for (let t of r) {
        for (let i in t.properties) {
          if (Object.prototype.hasOwnProperty.call(n, i)) continue;
          let t = [];
          for (let n of r) {
            let r = n.properties?.[i] ?? uL(n);
            null != r && (t.some((t) => JSON.stringify(t) === JSON.stringify(r)) || t.push(r));
          }
          ej(n, i, 1 === t.length ? t[0] : (uM(t) ?? { allOf: t }));
        }
        for (let r of t.required ?? []) i.add(r);
      }
      let a = { type: 'object', properties: n };
      if ((i.size && (a.required = [...i]), r.every((t) => !1 === t.additionalProperties)))
        a.additionalProperties = !1;
      else {
        let t = [];
        for (let n of r) {
          let r = uL(n);
          r && !t.some((t) => JSON.stringify(t) === JSON.stringify(r)) && t.push(r);
        }
        1 === t.length
          ? (a.additionalProperties = t[0])
          : t.length > 1 && (a.additionalProperties = { allOf: t });
      }
      return a;
    }
    function uB(t, r) {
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
              : uD(a, u),
            uD(a, o),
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
                for (let r of uC) if (r in t) return;
                let n = r.filter((t) => uZ.some((r) => Array.isArray(t[r]))),
                  i = null;
                if (n.length) {
                  let t = n[0],
                    a = uZ.find((r) => Array.isArray(t[r]));
                  if (1 !== Object.keys(t).length) return;
                  let o = r.filter((r) => r !== t),
                    s = t[a].map((t) => uM([...o, t]));
                  if (s.some((t) => !t)) return;
                  i = { [a]: s };
                } else i = uM(r);
                i && (delete t.allOf, uD(t, i));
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
      uD(a, n.defId ? n.schema : (n.def ?? n.schema));
      let o = t.metadataRegistry.get(r)?.id;
      void 0 !== o && a.id === o && delete a.id;
      let s = t.external?.defs ?? {};
      if (!t.external || t.sharedEmitDoneFor !== t.external)
        for (let r of t.seen.entries()) {
          let t = r[1];
          t.def && t.defId && (t.def.id === t.defId && delete t.def.id, ej(s, t.defId, t.def));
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
    let uF =
        (t, r = {}) =>
        (n) => {
          let i = uP({ ...n, processors: r });
          return (uU(t, i), uj(i, t), uB(i, t));
        },
      uV =
        (t, r, n = {}) =>
        (i) => {
          let { libraryOptions: a, target: o } = i ?? {},
            s = uP({ ...(a ?? {}), target: o, io: r, processors: n });
          return (uU(t, s), uj(s, t), uB(s, t));
        };
    (t.s(
      [
        'createStandardJSONSchemaMethod',
        0,
        uV,
        'createToJSONSchemaMethod',
        0,
        uF,
        'extractDefs',
        0,
        uj,
        'finalize',
        0,
        uB,
        'handleUnrepresentable',
        0,
        uz,
        'initializeContext',
        0,
        uP,
        'process',
        0,
        uU,
        'processSchema',
        0,
        uU,
      ],
      55312,
    ),
      t.i(55312));
    let uJ = (t, r, n) => {
        (void 0 === t[r] || n > t[r]) && (t[r] = n);
      },
      uW = (t, r, n) => {
        (void 0 === t[r] || n < t[r]) && (t[r] = n);
      },
      uG = (t, r) => {
        (uJ(t, 'minimum', r), uW(t, 'maximum', r));
      },
      uK = (t, r) => {
        (t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(r) || t.multipleOf.push(r));
      },
      uH = (t, r) => {
        (t.patterns ?? (t.patterns = new Set()), t.patterns.add(r));
      },
      uq = (t, r) => {
        t.mime = t.mime ? t.mime.filter((t) => r.includes(t)) : [...r];
      },
      uX = (t, r) => {
        ((t.format = r), r.includes('int') && (t.isInt = !0));
      },
      uY = (t, r) => uJ(t, 'minimum', r.minimum),
      uQ = (t, r) => uW(t, 'maximum', r.maximum),
      u0 = (t) => (r, n) => {
        uX(r, n.format);
        let [i, a] = t[n.format];
        (uJ(r, 'minimum', i), uW(r, 'maximum', a));
      },
      u1 = {
        greater_than: (t, r) => uJ(t, r.inclusive ? 'minimum' : 'exclusiveMinimum', r.value),
        less_than: (t, r) => uW(t, r.inclusive ? 'maximum' : 'exclusiveMaximum', r.value),
        multiple_of: (t, r) => uK(t, r.value),
        number_format: u0(tt),
        bigint_format: u0(tr),
        min_length: uY,
        max_length: uQ,
        length_equals: (t, r) => uG(t, r.length),
        min_size: uY,
        max_size: uQ,
        size_equals: (t, r) => uG(t, r.size),
        string_format: (t, r) => {
          (uX(t, r.format),
            r.pattern && uH(t, r.pattern),
            ('base64' === r.format || 'base64url' === r.format) && (t.contentEncoding = r.format),
            (r.local || -1 === r.precision) && (t.laxFormat = !0));
        },
        mime_type: (t, r) => uq(t, r.mime),
      };
    function u4(t) {
      let r = {},
        n = t._zod.def;
      for (let i of t._zod.traits.has('$ZodCheck') ? [t, ...(n.checks ?? [])] : (n.checks ?? []))
        u1[i._zod.def.check]?.(r, i._zod.def);
      let i = t._zod.bag;
      for (let t of (void 0 !== i.minimum && uJ(r, 'minimum', i.minimum),
      void 0 !== i.exclusiveMinimum && uJ(r, 'exclusiveMinimum', i.exclusiveMinimum),
      void 0 !== i.maximum && uW(r, 'maximum', i.maximum),
      void 0 !== i.exclusiveMaximum && uW(r, 'exclusiveMaximum', i.exclusiveMaximum),
      void 0 !== i.multipleOf && uK(r, i.multipleOf),
      void 0 !== i.format && (r.format ?? (r.format = i.format), i.format.includes('int') && (r.isInt = !0)),
      i.mime && uq(r, i.mime),
      i.patterns ?? []))
        uH(r, t);
      return r;
    }
    let u6 = { guid: 'uuid', url: 'uri', datetime: 'date-time', json_string: 'json-string', regex: '' },
      u2 = new Map([
        [iS, rH],
        [iN, rq],
      ]),
      u9 = (t) => u2.get(t) ?? t,
      u3 = (t, r, n, i) => {
        n.type = 'string';
        let { minimum: a, maximum: o, format: s, patterns: u, contentEncoding: l, laxFormat: d } = u4(t);
        if (
          ('number' == typeof a && (n.minLength = a),
          'number' == typeof o && (n.maxLength = o),
          s &&
            ((n.format = u6[s] ?? s),
            '' === n.format && delete n.format,
            ('time' === s || d) && delete n.format),
          l && (n.contentEncoding = l),
          u && u.size > 0)
        ) {
          let t = [...u].map(u9);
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
      u5 = (t, r, n, i) => {
        let {
          minimum: a,
          maximum: o,
          multipleOf: s,
          exclusiveMaximum: u,
          exclusiveMinimum: l,
          isInt: d,
        } = u4(t);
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
              : uz(t, r, n, i, `A multipleOf divisor of ${o} cannot be represented in JSON Schema`);
          let [o, ...u] = a;
          (void 0 !== o && (n.multipleOf = o),
            u.length && (n.allOf = [...(n.allOf ?? []), ...u.map((t) => ({ multipleOf: t }))]));
        }
      },
      u7 = (t, r, n, i) => {
        n.type = 'boolean';
      },
      u8 = (t, r, n, i) => {
        uz(t, r, n, i, 'BigInt cannot be represented in JSON Schema');
      },
      le = (t, r, n, i) => {
        uz(t, r, n, i, 'Symbols cannot be represented in JSON Schema');
      },
      lt = (t, r, n, i) => {
        'openapi-3.0' === r.target
          ? ((n.type = 'string'), (n.nullable = !0), (n.enum = [null]))
          : (n.type = 'null');
      },
      lr = (t, r, n, i) => {
        uz(t, r, n, i, 'Undefined cannot be represented in JSON Schema');
      },
      ln = (t, r, n, i) => {
        uz(t, r, n, i, 'Void cannot be represented in JSON Schema');
      },
      li = (t, r, n, i) => {
        n.not = {};
      },
      la = (t, r, n, i) => {},
      lo = (t, r, n, i) => {},
      ls = (t, r, n, i) => {
        uz(t, r, n, i, 'Date cannot be represented in JSON Schema');
      },
      lu = (t, r, n, i) => {
        let a = eS(t._zod.def.entries);
        if (0 === a.length) {
          n.not = {};
          return;
        }
        (a.every((t) => 'number' == typeof t) && (n.type = 'number'),
          a.every((t) => 'string' == typeof t) && (n.type = 'string'),
          (n.enum = a));
      },
      ll = (t, r, n, i) => {
        let a = t._zod.def;
        if (0 === a.values.length) {
          n.not = {};
          return;
        }
        let o = [];
        for (let s of a.values)
          if (void 0 === s) {
            if (uz(t, r, n, i, 'Literal `undefined` cannot be represented in JSON Schema')) return;
          } else if ('bigint' == typeof s) {
            if (uz(t, r, n, i, 'BigInt literals cannot be represented in JSON Schema')) return;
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
      ld = (t, r, n, i) => {
        uz(t, r, n, i, 'NaN cannot be represented in JSON Schema');
      },
      lc = (t, r, n, i) => {
        let a = t._zod.pattern;
        if (!a) throw Error('Pattern not found in template literal');
        ((n.type = 'string'), (n.pattern = a.source));
      },
      lf = (t, r, n, i) => {
        ((n.type = 'string'), (n.format = 'binary'), (n.contentEncoding = 'binary'));
        let { minimum: a, maximum: o, mime: s } = u4(t);
        (void 0 !== a && (n.minLength = a),
          void 0 !== o && (n.maxLength = o),
          s &&
            (0 === s.length
              ? (n.not = {})
              : 1 === s.length
                ? (n.contentMediaType = s[0])
                : (n.anyOf = s.map((t) => ({ contentMediaType: t })))));
      },
      lm = (t, r, n, i) => {
        n.type = 'boolean';
      },
      lp = (t, r, n, i) => {
        uz(t, r, n, i, 'Custom types cannot be represented in JSON Schema');
      },
      lg = (t, r, n, i) => {
        uz(t, r, n, i, 'Function types cannot be represented in JSON Schema');
      },
      lv = (t, r, n, i) => {
        uz(t, r, n, i, 'Transforms cannot be represented in JSON Schema');
      },
      lh = (t, r, n, i) => {
        uz(t, r, n, i, 'Map cannot be represented in JSON Schema');
      },
      ly = (t, r, n, i) => {
        uz(t, r, n, i, 'Set cannot be represented in JSON Schema');
      },
      lb = (t, r, n, i) => {
        let a = t._zod.def,
          { minimum: o, maximum: s } = u4(t);
        ('number' == typeof o && (n.minItems = o),
          'number' == typeof s && (n.maxItems = s),
          (n.type = 'array'),
          (n.items = uU(a.element, r, { ...i, path: [...i.path, 'items'] })));
      };
    function l$(t) {
      let r = t._zod.def;
      return 'pipe' === r.type && r.in._zod.traits.has('$ZodTransform')
        ? l$(r.out)
        : 'catch' === r.type
          ? l$(r.innerType)
          : t._zod.optin;
    }
    let l_ = (t, r, n, i) => {
        let a = t._zod.def,
          o = a.shape;
        if (
          Object.getOwnPropertySymbols(o).length &&
          uz(t, r, n, i, 'Symbol keys cannot be represented in JSON Schema')
        )
          return;
        for (let t in ((n.type = 'object'), (n.properties = {}), o))
          ej(n.properties, t, uU(o[t], r, { ...i, path: [...i.path, 'properties', t] }));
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
                (n.additionalProperties = uU(a.catchall, r, {
                  ...i,
                  path: [...i.path, 'additionalProperties'],
                }))
              : 'output' === r.io && (n.additionalProperties = !1));
      },
      lx = (t, r, n, i) => {
        let a = t._zod.def,
          o = !1 === a.inclusive,
          s = a.options.map((t, n) => uU(t, r, { ...i, path: [...i.path, o ? 'oneOf' : 'anyOf', n] }));
        o ? (n.oneOf = s) : (n.anyOf = s);
      },
      lw = (t, r, n, i) => {
        let a = t._zod.def,
          o = uU(a.left, r, { ...i, path: [...i.path, 'allOf', 0] }),
          s = uU(a.right, r, { ...i, path: [...i.path, 'allOf', 1] }),
          u = (t) => 'allOf' in t && 1 === Object.keys(t).length,
          l = [...(u(o) ? o.allOf : [o]), ...(u(s) ? s.allOf : [s])];
        ((n.allOf = l), r.intersections.push(l));
      },
      lk = (t, r, n, i) => {
        let a = t._zod.def;
        n.type = 'array';
        let o = 'draft-2020-12' === r.target ? 'prefixItems' : 'items',
          s = 'draft-2020-12' === r.target || 'openapi-3.0' === r.target ? 'items' : 'additionalItems',
          u = a.items.map((t, n) => uU(t, r, { ...i, path: [...i.path, o, n] })),
          l = a.rest
            ? uU(a.rest, r, {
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
        let { minimum: m, maximum: p } = u4(t);
        ('number' == typeof m && (n.minItems = m), 'number' == typeof p && (n.maxItems = p));
      },
      lI = new WeakMap(),
      lS = (t, r, n, i) => {
        let a = t._zod.def;
        n.type = 'object';
        let o = a.keyType,
          s = u4(o).patterns;
        if ('loose' === a.mode && s && s.size > 0) {
          let t = uU(a.valueType, r, { ...i, path: [...i.path, 'patternProperties', '*'] });
          for (let r of ((n.patternProperties = {}), s)) ej(n.patternProperties, u9(r).source, t);
        } else {
          if ('draft-07' === r.target || 'draft-2020-12' === r.target) {
            n.propertyNames = uU(a.keyType, r, { ...i, path: [...i.path, 'propertyNames'] });
            let o = lI.get(r);
            (o ||
              ((o = []),
              lI.set(r, o),
              r.deferred.push(() =>
                (function (t) {
                  let r = new Map();
                  for (let n of t.seen.values()) n.def && !r.has(n.schema) && r.set(n.schema, n);
                  let n = new Map();
                  for (let i of lI.get(t) ?? []) {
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
                        ...g
                      } = n;
                      return (
                        g.enum
                          ? (g.enum = g.enum.map((t) => ('number' == typeof t ? String(t) : t)))
                          : 'number' == typeof g.const && (g.const = String(g.const)),
                        o &&
                          ((g.type = 'string'), s || (g.pattern = (a.includes('number') ? nn : nr).source)),
                        g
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
          n.additionalProperties = uU(a.valueType, r, { ...i, path: [...i.path, 'additionalProperties'] });
        }
        let u = o._zod.values,
          l = 'input' === r.io && void 0 !== l$(a.valueType);
        if (u && !a.partial && !l) {
          let t = [...u].filter((t) => 'string' == typeof t || 'number' == typeof t);
          t.length > 0 && (n.required = t.map(String));
        }
      },
      lO = (t, r, n, i) => {
        let a = t._zod.def,
          o = uU(a.innerType, r, i),
          s = r.seen.get(t);
        'openapi-3.0' === r.target
          ? ((s.ref = a.innerType), (n.nullable = !0))
          : (n.anyOf = [o, { type: 'null' }]);
      },
      lN = (t, r, n, i) => {
        let a = t._zod.def;
        (uU(a.innerType, r, i), (r.seen.get(t).ref = a.innerType));
      },
      lA = Symbol();
    function lE(t, r, n, i, a) {
      let o = !1,
        s = JSON.stringify(t, (t, r) => ('bigint' != typeof r ? r : ((o = !0), null)));
      return o ? (uz(r, n, i, a, 'BigInt defaults cannot be represented in JSON Schema'), lA) : JSON.parse(s);
    }
    let lT = (t, r, n, i) => {
        let a = t._zod.def;
        (uU(a.innerType, r, i), (r.seen.get(t).ref = a.innerType));
        let o = lE(a.defaultValue, t, r, n, i);
        o !== lA && (n.default = o);
      },
      lD = (t, r, n, i) => {
        let a = t._zod.def;
        if ((uU(a.innerType, r, i), (r.seen.get(t).ref = a.innerType), 'input' !== r.io)) return;
        let o = lE(a.defaultValue, t, r, n, i);
        o !== lA && (n._prefault = o);
      },
      lP = (t, r, n, i) => {
        let a,
          o = t._zod.def;
        (uU(o.innerType, r, i), (r.seen.get(t).ref = o.innerType));
        try {
          a = o.catchValue(void 0);
        } catch {
          uz(t, r, n, i, 'Dynamic catch values are not supported in JSON Schema');
          return;
        }
        n.default = a;
      },
      lz = (t, r, n, i) => {
        let a = t._zod.def,
          o = a.in._zod.traits.has('$ZodTransform'),
          s = 'input' === r.io ? (o ? a.out : a.in) : a.out;
        (uU(s, r, i), (r.seen.get(t).ref = s));
      },
      lU = (t, r, n, i) => {
        let a = t._zod.def;
        (uU(a.innerType, r, i), (r.seen.get(t).ref = a.innerType), (n.readOnly = !0));
      },
      lR = (t, r, n, i) => {
        let a = t._zod.def;
        (uU(a.innerType, r, i), (r.seen.get(t).ref = a.innerType));
      },
      lj = (t, r, n, i) => {
        let a = t._zod.def;
        (uU(a.innerType, r, i), (r.seen.get(t).ref = a.innerType));
      },
      lC = (t, r, n, i) => {
        let a = t._zod.innerType;
        (uU(a, r, i), (r.seen.get(t).ref = a));
      },
      lZ = {
        string: u3,
        number: u5,
        boolean: u7,
        bigint: u8,
        symbol: le,
        null: lt,
        undefined: lr,
        void: ln,
        never: li,
        any: la,
        unknown: lo,
        date: ls,
        enum: lu,
        literal: ll,
        nan: ld,
        template_literal: lc,
        file: lf,
        success: lm,
        custom: lp,
        function: lg,
        transform: lv,
        map: lh,
        set: ly,
        array: lb,
        object: l_,
        union: lx,
        intersection: lw,
        tuple: lk,
        record: lS,
        nullable: lO,
        nonoptional: lN,
        default: lT,
        prefault: lD,
        catch: lP,
        pipe: lz,
        readonly: lU,
        promise: lR,
        optional: lj,
        lazy: lC,
      };
    function lL(t, r) {
      if ('_idmap' in t) {
        let n = uP({ ...r, processors: lZ }),
          i = {};
        for (let r of t._idmap.entries()) {
          let [t, i] = r;
          uU(i, n);
        }
        let a = {};
        for (let o of ((n.external = { registry: t, uri: r?.uri, defs: i }), t._idmap.entries())) {
          let [t, r] = o;
          (uj(n, r), ej(a, t, uB(n, r)));
        }
        return (
          Object.keys(i).length > 0 &&
            (a.__shared = { ['draft-2020-12' === n.target ? '$defs' : 'definitions']: i }),
          { schemas: a }
        );
      }
      let n = uP({ ...r, processors: lZ });
      return (uU(t, n), uj(n, t), uB(n, t));
    }
    t.s([], 11461);
    var lM = t.i(11461);
    t.s(
      [
        '$ZodAny',
        0,
        iK,
        '$ZodArray',
        0,
        i0,
        '$ZodAsyncError',
        0,
        tG,
        '$ZodBase64',
        0,
        iO,
        '$ZodBase64URL',
        0,
        iE,
        '$ZodBigInt',
        0,
        iF,
        '$ZodBigIntFormat',
        0,
        iV,
        '$ZodBoolean',
        0,
        iB,
        '$ZodCIDRv4',
        0,
        ix,
        '$ZodCIDRv6',
        0,
        ik,
        '$ZodCUID',
        0,
        is,
        '$ZodCUID2',
        0,
        iu,
        '$ZodCatch',
        0,
        aT,
        '$ZodCheck',
        0,
        nx,
        '$ZodCheckBigIntFormat',
        0,
        nE,
        '$ZodCheckEndsWith',
        0,
        nF,
        '$ZodCheckGreaterThan',
        0,
        nO,
        '$ZodCheckIncludes',
        0,
        nM,
        '$ZodCheckLengthEquals',
        0,
        nR,
        '$ZodCheckLessThan',
        0,
        nS,
        '$ZodCheckLowerCase',
        0,
        nZ,
        '$ZodCheckMaxLength',
        0,
        nz,
        '$ZodCheckMaxSize',
        0,
        nT,
        '$ZodCheckMimeType',
        0,
        nG,
        '$ZodCheckMinLength',
        0,
        nU,
        '$ZodCheckMinSize',
        0,
        nD,
        '$ZodCheckMultipleOf',
        0,
        nN,
        '$ZodCheckNumberFormat',
        0,
        nA,
        '$ZodCheckOverwrite',
        0,
        nK,
        '$ZodCheckProperties',
        0,
        nW,
        '$ZodCheckProperty',
        0,
        nJ,
        '$ZodCheckRegex',
        0,
        nC,
        '$ZodCheckSizeEquals',
        0,
        nP,
        '$ZodCheckStartsWith',
        0,
        nB,
        '$ZodCheckStringFormat',
        0,
        nj,
        '$ZodCheckUpperCase',
        0,
        nL,
        '$ZodCodec',
        0,
        aU,
        '$ZodCreditCard',
        0,
        iz,
        '$ZodCustom',
        0,
        aJ,
        '$ZodCustomStringFormat',
        0,
        iZ,
        '$ZodCyclicError',
        0,
        aG,
        '$ZodDate',
        0,
        iY,
        '$ZodDefault',
        0,
        ak,
        '$ZodDiscriminatedUnion',
        0,
        an,
        '$ZodE164',
        0,
        iT,
        '$ZodEmail',
        0,
        n9,
        '$ZodEmoji',
        0,
        ia,
        '$ZodEncodeError',
        0,
        tK,
        '$ZodEnum',
        0,
        av,
        '$ZodError',
        0,
        t1,
        '$ZodExactOptional',
        0,
        ax,
        '$ZodFile',
        0,
        ay,
        '$ZodFunction',
        0,
        aB,
        '$ZodGUID',
        0,
        n6,
        '$ZodIBAN',
        0,
        iR,
        '$ZodIPv4',
        0,
        ih,
        '$ZodIPv6',
        0,
        i$,
        '$ZodISODate',
        0,
        ip,
        '$ZodISODateTime',
        0,
        im,
        '$ZodISODuration',
        0,
        iv,
        '$ZodISOTime',
        0,
        ig,
        '$ZodIntersection',
        0,
        ai,
        '$ZodJWT',
        0,
        iC,
        '$ZodKSUID',
        0,
        ic,
        '$ZodLazy',
        0,
        aV,
        '$ZodLiteral',
        0,
        ah,
        '$ZodMAC',
        0,
        i_,
        '$ZodMap',
        0,
        af,
        '$ZodNaN',
        0,
        aD,
        '$ZodNanoID',
        0,
        io,
        '$ZodNever',
        0,
        iq,
        '$ZodNonOptional',
        0,
        aO,
        '$ZodNull',
        0,
        iG,
        '$ZodNullable',
        0,
        aw,
        '$ZodNumber',
        0,
        iL,
        '$ZodNumberFormat',
        0,
        iM,
        '$ZodObject',
        0,
        i9,
        '$ZodObjectJIT',
        0,
        i3,
        '$ZodOptional',
        0,
        a_,
        '$ZodPipe',
        0,
        aP,
        '$ZodPrefault',
        0,
        aS,
        '$ZodPreprocess',
        0,
        aC,
        '$ZodPromise',
        0,
        aF,
        '$ZodReadonly',
        0,
        aZ,
        '$ZodRealError',
        0,
        t4,
        '$ZodRecord',
        0,
        ac,
        '$ZodRegistry',
        0,
        ol,
        '$ZodSet',
        0,
        ap,
        '$ZodString',
        0,
        n1,
        '$ZodStringFormat',
        0,
        n4,
        '$ZodSuccess',
        0,
        aA,
        '$ZodSymbol',
        0,
        iJ,
        '$ZodTemplateLiteral',
        0,
        aM,
        '$ZodTransform',
        0,
        ab,
        '$ZodTuple',
        0,
        as,
        '$ZodType',
        0,
        nX,
        '$ZodULID',
        0,
        il,
        '$ZodURL',
        0,
        ii,
        '$ZodUUID',
        0,
        n2,
        '$ZodUndefined',
        0,
        iW,
        '$ZodUnion',
        0,
        i7,
        '$ZodUnknown',
        0,
        iH,
        '$ZodVoid',
        0,
        iX,
        '$ZodXID',
        0,
        id,
        '$ZodXor',
        0,
        ae,
        '$brand',
        0,
        tW,
        '$constructor',
        0,
        tJ,
        '$input',
        0,
        ou,
        '$output',
        0,
        os,
        'Doc',
        0,
        nH,
        'INVALID',
        0,
        of,
        'JSONSchema',
        0,
        lM,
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
              (this.ctx = uP({
                processors: lZ,
                target: r,
                ...(t?.metadata && { metadata: t.metadata }),
                ...(t?.unrepresentable && { unrepresentable: t.unrepresentable }),
                ...(t?.override && { override: t.override }),
                ...(t?.io && { io: t.io }),
              })));
          }
          process(t, r = { path: [], schemaPath: [] }) {
            return uU(t, this.ctx, r);
          }
          emit(t, r) {
            (r &&
              (r.cycles && (this.ctx.cycles = r.cycles),
              r.reused && (this.ctx.reused = r.reused),
              r.external && (this.ctx.external = r.external)),
              (this.ctx.sharedDefsExtractedFor = void 0),
              (this.ctx.sharedEmitDoneFor = void 0),
              uj(this.ctx, t));
            let { '~standard': n, ...i } = uB(this.ctx, t);
            return i;
          }
        },
        'NEVER',
        0,
        tB,
        'TimePrecision',
        0,
        sa,
        'URL_BAD_FORMAT',
        0,
        1,
        'URL_UNPARSEABLE',
        0,
        2,
        'ZodCompileAsyncError',
        0,
        op,
        'ZodCompileUnsupportedError',
        0,
        og,
        '_any',
        0,
        sS,
        '_array',
        0,
        s8,
        '_base64',
        0,
        o8,
        '_base64url',
        0,
        se,
        '_bigint',
        0,
        sb,
        '_boolean',
        0,
        sh,
        '_catch',
        0,
        uy,
        '_check',
        0,
        uO,
        '_cidrv4',
        0,
        o5,
        '_cidrv6',
        0,
        o7,
        '_coercedBigint',
        0,
        s$,
        '_coercedBoolean',
        0,
        sy,
        '_coercedDate',
        0,
        sT,
        '_coercedNumber',
        0,
        sc,
        '_coercedString',
        0,
        oF,
        '_creditCard',
        0,
        sr,
        '_cuid',
        0,
        oQ,
        '_cuid2',
        0,
        o0,
        '_custom',
        0,
        uk,
        '_date',
        0,
        sE,
        '_decode',
        0,
        rp,
        '_decodeAsync',
        0,
        ry,
        '_default',
        0,
        ug,
        '_discriminatedUnion',
        0,
        ur,
        '_e164',
        0,
        st,
        '_email',
        0,
        oV,
        '_emoji',
        0,
        oX,
        '_encode',
        0,
        rf,
        '_encodeAsync',
        0,
        rv,
        '_endsWith',
        0,
        sQ,
        '_enum',
        0,
        uu,
        '_file',
        0,
        uc,
        '_float32',
        0,
        sm,
        '_float64',
        0,
        sp,
        '_gt',
        0,
        sU,
        '_gte',
        0,
        sR,
        '_guid',
        0,
        oJ,
        '_iban',
        0,
        sn,
        '_includes',
        0,
        sX,
        '_int',
        0,
        sf,
        '_int32',
        0,
        sg,
        '_int64',
        0,
        s_,
        '_intersection',
        0,
        un,
        '_ipv4',
        0,
        o2,
        '_ipv6',
        0,
        o9,
        '_isoDate',
        0,
        ss,
        '_isoDateTime',
        0,
        so,
        '_isoDuration',
        0,
        sl,
        '_isoTime',
        0,
        su,
        '_jwt',
        0,
        si,
        '_ksuid',
        0,
        o6,
        '_lazy',
        0,
        ux,
        '_length',
        0,
        sG,
        '_literal',
        0,
        ud,
        '_lowercase',
        0,
        sH,
        '_lt',
        0,
        sP,
        '_lte',
        0,
        sz,
        '_mac',
        0,
        o3,
        '_map',
        0,
        uo,
        '_max',
        0,
        sz,
        '_maxLength',
        0,
        sJ,
        '_maxSize',
        0,
        sB,
        '_mime',
        0,
        s4,
        '_min',
        0,
        sR,
        '_minLength',
        0,
        sW,
        '_minSize',
        0,
        sF,
        '_multipleOf',
        0,
        sM,
        '_nan',
        0,
        sD,
        '_nanoid',
        0,
        oY,
        '_nativeEnum',
        0,
        ul,
        '_negative',
        0,
        sC,
        '_never',
        0,
        sN,
        '_nonnegative',
        0,
        sL,
        '_nonoptional',
        0,
        uv,
        '_nonpositive',
        0,
        sZ,
        '_normalize',
        0,
        s2,
        '_null',
        0,
        sI,
        '_nullable',
        0,
        up,
        '_number',
        0,
        sd,
        '_optional',
        0,
        um,
        '_overwrite',
        0,
        s6,
        '_parse',
        0,
        t8,
        '_parseAsync',
        0,
        rt,
        '_pipe',
        0,
        ub,
        '_positive',
        0,
        sj,
        '_promise',
        0,
        uw,
        '_properties',
        0,
        s1,
        '_property',
        0,
        s0,
        '_readonly',
        0,
        u$,
        '_record',
        0,
        ua,
        '_refine',
        0,
        uI,
        '_regex',
        0,
        sK,
        '_safeDecode',
        0,
        rx,
        '_safeDecodeAsync',
        0,
        rS,
        '_safeEncode',
        0,
        r$,
        '_safeEncodeAsync',
        0,
        rk,
        '_safeParse',
        0,
        rn,
        '_safeParseAsync',
        0,
        ro,
        '_set',
        0,
        us,
        '_size',
        0,
        sV,
        '_slugify',
        0,
        s7,
        '_startsWith',
        0,
        sY,
        '_string',
        0,
        oB,
        '_stringFormat',
        0,
        uT,
        '_stringbool',
        0,
        uE,
        '_success',
        0,
        uh,
        '_superRefine',
        0,
        uS,
        '_symbol',
        0,
        sw,
        '_templateLiteral',
        0,
        u_,
        '_toLowerCase',
        0,
        s3,
        '_toUpperCase',
        0,
        s5,
        '_transform',
        0,
        uf,
        '_trim',
        0,
        s9,
        '_tuple',
        0,
        ui,
        '_uint32',
        0,
        sv,
        '_uint64',
        0,
        sx,
        '_ulid',
        0,
        o1,
        '_undefined',
        0,
        sk,
        '_union',
        0,
        ue,
        '_unknown',
        0,
        sO,
        '_uppercase',
        0,
        sq,
        '_url',
        0,
        oq,
        '_uuid',
        0,
        oW,
        '_uuidv4',
        0,
        oG,
        '_uuidv6',
        0,
        oK,
        '_uuidv7',
        0,
        oH,
        '_void',
        0,
        sA,
        '_xid',
        0,
        o4,
        '_xor',
        0,
        ut,
        'base64Charset',
        0,
        iS,
        'base64urlCharset',
        0,
        iN,
        'canParseURL',
        0,
        n3,
        'clone',
        0,
        e3,
        'compile',
        0,
        ov,
        'compileFn',
        0,
        oy,
        'config',
        0,
        tq,
        'createStandardJSONSchemaMethod',
        0,
        uV,
        'createToJSONSchemaMethod',
        0,
        uF,
        'decode',
        0,
        rg,
        'decodeAsync',
        0,
        rb,
        'describe',
        0,
        uN,
        'encode',
        0,
        rm,
        'encodeAsync',
        0,
        rh,
        'extractDefs',
        0,
        uj,
        'finalize',
        0,
        uB,
        'flattenError',
        0,
        t6,
        'formatError',
        0,
        t2,
        'getDiscriminatedOption',
        0,
        at,
        'globalConfig',
        0,
        tH,
        'globalRegistry',
        0,
        oc,
        'handleUnrepresentable',
        0,
        uz,
        'initializeContext',
        0,
        uP,
        'isBackEdge',
        0,
        a2,
        'isRecursiveSchema',
        0,
        a0,
        'isValidBase64',
        0,
        iI,
        'isValidBase64URL',
        0,
        iA,
        'isValidCIDRv6',
        0,
        iw,
        'isValidCreditCard',
        0,
        iP,
        'isValidIBAN',
        0,
        iU,
        'isValidIPv6',
        0,
        ib,
        'isValidJWT',
        0,
        ij,
        'locales',
        0,
        oo,
        'memoizer',
        0,
        a6,
        'mergeValues',
        0,
        aa,
        'meta',
        0,
        uA,
        'parse',
        0,
        re,
        'parseAsync',
        0,
        rr,
        'parseURLObject',
        0,
        n7,
        'prettifyError',
        0,
        t5,
        'process',
        0,
        uU,
        'processSchema',
        0,
        uU,
        'regexes',
        0,
        a3,
        'registry',
        0,
        od,
        'safeDecode',
        0,
        rw,
        'safeDecodeAsync',
        0,
        rO,
        'safeEncode',
        0,
        r_,
        'safeEncodeAsync',
        0,
        rI,
        'safeParse',
        0,
        ri,
        'safeParseAsync',
        0,
        rs,
        'standardProps',
        0,
        n0,
        'stripTabAndNewline',
        0,
        ie,
        'toDotPath',
        0,
        t3,
        'toJSONSchema',
        0,
        lL,
        'toZod',
        0,
        ex,
        'treeifyError',
        0,
        t9,
        'urlHostnameOk',
        0,
        it,
        'urlProtocolOk',
        0,
        ir,
        'util',
        0,
        a9,
        'validate',
        0,
        rd,
        'validateAsync',
        0,
        rc,
        'validateURL',
        0,
        n5,
        'version',
        0,
        nq,
        'withParser',
        0,
        oh,
      ],
      20929,
    );
    var lB = t.i(20929),
      lF = a3,
      lV = a9;
    let lJ = new WeakSet([Object.prototype, Error.prototype]);
    function lW(t, r, n) {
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
    let lG = (t, r) => {
        (t1.init(t, r), (t.name = 'ZodError'));
        let n = Object.getPrototypeOf(t);
        lJ.has(n) ||
          (lJ.add(n),
          lW(n, 'format', (t) => (r) => t2(t, r)),
          lW(n, 'flatten', (t) => (r) => t6(t, r)),
          lW(n, 'addIssue', (t) => (r) => {
            (t.issues.push(r), (t.message = JSON.stringify(t.issues, eN, 2)));
          }),
          lW(n, 'addIssues', (t) => (r) => {
            (t.issues.push(...r), (t.message = JSON.stringify(t.issues, eN, 2)));
          }),
          Object.defineProperty(n, 'isEmpty', {
            configurable: !0,
            enumerable: !1,
            get() {
              return 0 === this.issues.length;
            },
          }));
      },
      lK = tJ('ZodError', lG),
      lH = tJ('ZodError', lG, void 0, { Parent: Error });
    t.s(['ZodError', 0, lK, 'ZodRealError', 0, lH], 61259);
    let lq = t8(lH),
      lX = rt(lH),
      lY = rn(lH),
      lQ = ro(lH),
      l0 = rf(lH),
      l1 = rp(lH),
      l4 = rv(lH),
      l6 = ry(lH),
      l2 = r$(lH),
      l9 = rx(lH),
      l3 = rk(lH),
      l5 = rS(lH);
    function l7() {
      tH.memoizer || tq({ memoizer: a6() });
    }
    t.s(
      [
        'decode',
        0,
        l1,
        'decodeAsync',
        0,
        l6,
        'encode',
        0,
        l0,
        'encodeAsync',
        0,
        l4,
        'parse',
        0,
        lq,
        'parseAsync',
        0,
        lX,
        'safeDecode',
        0,
        l9,
        'safeDecodeAsync',
        0,
        l5,
        'safeEncode',
        0,
        l2,
        'safeEncodeAsync',
        0,
        l3,
        'safeParse',
        0,
        lY,
        'safeParseAsync',
        0,
        lQ,
      ],
      45447,
    );
    let l8 = tJ(
        'ZodType',
        (t, r) => (tH.localeError || tq(a7()), nX.init(t, r), (t.def = r), (t.type = r.type), t),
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
            return e3(this, t, r);
          },
          brand() {
            return this;
          },
          register(t, r) {
            return (t.add(this, r), this);
          },
          refine(t, r) {
            return this.check(fC(t, r));
          },
          superRefine(t, r) {
            return this.check(fZ(t, r));
          },
          overwrite(t) {
            return this.check(s6(t));
          },
          optional() {
            return ft(this);
          },
          exactOptional() {
            return fn(this);
          },
          nullable() {
            return fa(this);
          },
          nullish() {
            return ft(fa(this));
          },
          nonoptional(t) {
            return ff(this, t);
          },
          array() {
            return cT(this);
          },
          or(t) {
            return cC([this, t]);
          },
          and(t) {
            return cV(this, t);
          },
          transform(t) {
            return f$(this, c8(t));
          },
          default(t) {
            return fu(this, t);
          },
          prefault(t) {
            return fd(this, t);
          },
          catch(t) {
            return fv(this, t);
          },
          pipe(t) {
            return f$(this, t);
          },
          readonly() {
            return fS(this);
          },
          describe(t) {
            let r = this.clone();
            return (oc.add(r, { description: t }), r);
          },
          meta(...t) {
            if (0 === t.length) return oc.get(this);
            let r = this.clone();
            return (oc.add(r, t[0]), r);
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
              ...n0(this),
              jsonSchema: { input: uV(this, 'input'), output: uV(this, 'output') },
            });
          },
          set '~standard'(value) {
            lV.own(this, '~standard', value);
          },
          parse: function t(r, n) {
            return lq(this, r, n, { callee: t });
          },
          parseAsync: async function t(r, n) {
            return await lX(this, r, n, { callee: t });
          },
          safeParse(t, r) {
            return lY(this, t, r);
          },
          async safeParseAsync(t, r) {
            return lQ(this, t, r);
          },
          get spa() {
            return this?.safeParseAsync;
          },
          set spa(value) {
            lV.own(this, 'spa', value);
          },
          validate(t, r) {
            return rd(this, t, r);
          },
          validateAsync(t, r) {
            return rc(this, t, r);
          },
          encode: function t(r, n) {
            return l0(this, r, n, { callee: t });
          },
          decode: function t(r, n) {
            return l1(this, r, n, { callee: t });
          },
          encodeAsync: async function t(r, n) {
            return await l4(this, r, n, { callee: t });
          },
          decodeAsync: async function t(r, n) {
            return await l6(this, r, n, { callee: t });
          },
          safeEncode(t, r) {
            return l2(this, t, r);
          },
          safeDecode(t, r) {
            return l9(this, t, r);
          },
          async safeEncodeAsync(t, r) {
            return l3(this, t, r);
          },
          async safeDecodeAsync(t, r) {
            return l5(this, t, r);
          },
          toJSONSchema(t) {
            return uF(this, {})(t);
          },
          get description() {
            return oc.get(this)?.description;
          },
          get _def() {
            return this._zod.def;
          },
        },
      ),
      de = tJ(
        '_ZodString',
        (t, r) => {
          (n1.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => u3(t, r, n, i)));
        },
        lV.derived(
          {
            format: (t) => u4(t).format ?? null,
            minLength: (t) => u4(t).minimum ?? null,
            maxLength: (t) => u4(t).maximum ?? null,
          },
          {
            regex(...t) {
              return this.check(sK(...t));
            },
            includes(...t) {
              return this.check(sX(...t));
            },
            startsWith(...t) {
              return this.check(sY(...t));
            },
            endsWith(...t) {
              return this.check(sQ(...t));
            },
            min(...t) {
              return this.check(sW(...t));
            },
            max(...t) {
              return this.check(sJ(...t));
            },
            length(...t) {
              return this.check(sG(...t));
            },
            nonempty(...t) {
              return this.check(sW(1, ...t));
            },
            lowercase(t) {
              return this.check(sH(t));
            },
            uppercase(t) {
              return this.check(sq(t));
            },
            trim() {
              return this.check(s9());
            },
            normalize(...t) {
              return this.check(s2(...t));
            },
            toLowerCase() {
              return this.check(s3());
            },
            toUpperCase() {
              return this.check(s5());
            },
            slugify() {
              return this.check(s7());
            },
          },
        ),
      ),
      dt = tJ(
        'ZodString',
        (t, r) => {
          (n1.init(t, r), de.init(t, r));
        },
        {
          email(t) {
            return this.check(oV(dl, t));
          },
          url(t) {
            return this.check(oq(dy, t));
          },
          jwt(t) {
            return this.check(si(d1, t));
          },
          emoji(t) {
            return this.check(oX(d_, t));
          },
          guid(t) {
            return this.check(oJ(dc, t));
          },
          uuid(t) {
            return this.check(oW(dm, t));
          },
          uuidv4(t) {
            return this.check(oG(dm, t));
          },
          uuidv6(t) {
            return this.check(oK(dm, t));
          },
          uuidv7(t) {
            return this.check(oH(dm, t));
          },
          nanoid(t) {
            return this.check(oY(dw, t));
          },
          cuid(t) {
            return this.check(oQ(dI, t));
          },
          cuid2(t) {
            return this.check(o0(dO, t));
          },
          ulid(t) {
            return this.check(o1(dA, t));
          },
          base64(t) {
            return this.check(o8(dJ, t));
          },
          base64url(t) {
            return this.check(se(dG, t));
          },
          xid(t) {
            return this.check(o4(dT, t));
          },
          ksuid(t) {
            return this.check(o6(dP, t));
          },
          ipv4(t) {
            return this.check(o2(dU, t));
          },
          ipv6(t) {
            return this.check(o9(dZ, t));
          },
          cidrv4(t) {
            return this.check(o5(dM, t));
          },
          cidrv6(t) {
            return this.check(o7(dF, t));
          },
          e164(t) {
            return this.check(st(dH, t));
          },
          datetime(t) {
            return this.check(so(di, t));
          },
          date(t) {
            return this.check(ss(da, t));
          },
          time(t) {
            return this.check(su(ds, t));
          },
          duration(t) {
            return this.check(sl(du, t));
          },
        },
      );
    function dr(t) {
      return oB(dt, t);
    }
    let dn = tJ('ZodStringFormat', (t, r) => {
        (n4.init(t, r), de.init(t, r));
      }),
      di = tJ('ZodISODateTime', (t, r) => {
        (im.init(t, r), dn.init(t, r));
      }),
      da = tJ('ZodISODate', (t, r) => {
        (ip.init(t, r), dn.init(t, r));
      }),
      ds = tJ('ZodISOTime', (t, r) => {
        (ig.init(t, r), dn.init(t, r));
      }),
      du = tJ('ZodISODuration', (t, r) => {
        (iv.init(t, r), dn.init(t, r));
      }),
      dl = tJ('ZodEmail', (t, r) => {
        (n9.init(t, r), dn.init(t, r));
      });
    function dd(t) {
      return oV(dl, t);
    }
    let dc = tJ('ZodGUID', (t, r) => {
      (n6.init(t, r), dn.init(t, r));
    });
    function df(t) {
      return oJ(dc, t);
    }
    let dm = tJ('ZodUUID', (t, r) => {
      (n2.init(t, r), dn.init(t, r));
    });
    function dp(t) {
      return oW(dm, t);
    }
    function dg(t) {
      return oG(dm, t);
    }
    function dv(t) {
      return oK(dm, t);
    }
    function dh(t) {
      return oH(dm, t);
    }
    let dy = tJ('ZodURL', (t, r) => {
      (ii.init(t, r), dn.init(t, r));
    });
    function db(t) {
      return oq(dy, t);
    }
    function d$(t) {
      return oq(dy, { protocol: rQ, hostname: rY, ...lV.normalizeParams(t) });
    }
    let d_ = tJ('ZodEmoji', (t, r) => {
      (ia.init(t, r), dn.init(t, r));
    });
    function dx(t) {
      return oX(d_, t);
    }
    let dw = tJ('ZodNanoID', (t, r) => {
      (io.init(t, r), dn.init(t, r));
    });
    function dk(t) {
      return oY(dw, t);
    }
    let dI = tJ('ZodCUID', (t, r) => {
      (is.init(t, r), dn.init(t, r));
    });
    function dS(t) {
      return oQ(dI, t);
    }
    let dO = tJ('ZodCUID2', (t, r) => {
      (iu.init(t, r), dn.init(t, r));
    });
    function dN(t) {
      return o0(dO, t);
    }
    let dA = tJ('ZodULID', (t, r) => {
      (il.init(t, r), dn.init(t, r));
    });
    function dE(t) {
      return o1(dA, t);
    }
    let dT = tJ('ZodXID', (t, r) => {
      (id.init(t, r), dn.init(t, r));
    });
    function dD(t) {
      return o4(dT, t);
    }
    let dP = tJ('ZodKSUID', (t, r) => {
      (ic.init(t, r), dn.init(t, r));
    });
    function dz(t) {
      return o6(dP, t);
    }
    let dU = tJ('ZodIPv4', (t, r) => {
      (ih.init(t, r), dn.init(t, r));
    });
    function dR(t) {
      return o2(dU, t);
    }
    let dj = tJ('ZodMAC', (t, r) => {
      (i_.init(t, r), dn.init(t, r));
    });
    function dC(t) {
      return o3(dj, t);
    }
    let dZ = tJ('ZodIPv6', (t, r) => {
      (i$.init(t, r), dn.init(t, r));
    });
    function dL(t) {
      return o9(dZ, t);
    }
    let dM = tJ('ZodCIDRv4', (t, r) => {
      (ix.init(t, r), dn.init(t, r));
    });
    function dB(t) {
      return o5(dM, t);
    }
    let dF = tJ('ZodCIDRv6', (t, r) => {
      (ik.init(t, r), dn.init(t, r));
    });
    function dV(t) {
      return o7(dF, t);
    }
    let dJ = tJ('ZodBase64', (t, r) => {
      (iO.init(t, r), dn.init(t, r));
    });
    function dW(t) {
      return o8(dJ, t);
    }
    let dG = tJ('ZodBase64URL', (t, r) => {
      (iE.init(t, r), dn.init(t, r));
    });
    function dK(t) {
      return se(dG, t);
    }
    let dH = tJ('ZodE164', (t, r) => {
      (iT.init(t, r), dn.init(t, r));
    });
    function dq(t) {
      return st(dH, t);
    }
    let dX = tJ('ZodCreditCard', (t, r) => {
      (iz.init(t, r), dn.init(t, r));
    });
    function dY(t) {
      return sr(dX, t);
    }
    let dQ = tJ('ZodIBAN', (t, r) => {
      (iR.init(t, r), dn.init(t, r));
    });
    function d0(t) {
      return sn(dQ, t);
    }
    let d1 = tJ('ZodJWT', (t, r) => {
      (iC.init(t, r), dn.init(t, r));
    });
    function d4(t) {
      return si(d1, t);
    }
    let d6 = tJ('ZodCustomStringFormat', (t, r) => {
      (iZ.init(t, r), dn.init(t, r));
    });
    function d2(t, r, n = {}) {
      return uT(d6, t, r, n);
    }
    function d9(t) {
      return uT(d6, 'hostname', rX, t);
    }
    function d3(t) {
      return uT(d6, 'hex', nl, t);
    }
    function d5(t) {
      return uT(d6, 'currency_code', r4, t);
    }
    function d7(t, r) {
      let n = r?.enc ?? 'hex',
        i = `${t}_${n}`,
        a = lF[i];
      if (!a) throw Error(`Unrecognized hash format: ${i}`);
      return uT(d6, i, a, r);
    }
    let d8 = tJ(
      'ZodNumber',
      (t, r) => {
        (iL.init(t, r),
          l8.init(t, r),
          (t._zod.processJSONSchema = (r, n, i) => u5(t, r, n, i)),
          (t.isFinite = !0));
      },
      lV.derived(
        {
          minValue: (t) => {
            let { minimum: r, exclusiveMinimum: n } = u4(t);
            return Math.max(r ?? -1 / 0, n ?? -1 / 0);
          },
          maxValue: (t) => {
            let { maximum: r, exclusiveMaximum: n } = u4(t);
            return Math.min(r ?? 1 / 0, n ?? 1 / 0);
          },
          isInt: (t) => {
            let { isInt: r, multipleOf: n } = u4(t);
            return !!r || !!n?.some(Number.isSafeInteger);
          },
          format: (t) => u4(t).format ?? null,
        },
        {
          gt(t, r) {
            return this.check(sU(t, r));
          },
          gte(t, r) {
            return this.check(sR(t, r));
          },
          min(t, r) {
            return this.check(sR(t, r));
          },
          lt(t, r) {
            return this.check(sP(t, r));
          },
          lte(t, r) {
            return this.check(sz(t, r));
          },
          max(t, r) {
            return this.check(sz(t, r));
          },
          int(t) {
            return this.check(cr(t));
          },
          safe(t) {
            return this.check(cr(t));
          },
          positive(t) {
            return this.check(sU(0, t));
          },
          nonnegative(t) {
            return this.check(sR(0, t));
          },
          negative(t) {
            return this.check(sP(0, t));
          },
          nonpositive(t) {
            return this.check(sz(0, t));
          },
          multipleOf(t, r) {
            return this.check(sM(t, r));
          },
          step(t, r) {
            return this.check(sM(t, r));
          },
          finite() {
            return this;
          },
        },
      ),
    );
    function ce(t) {
      return sd(d8, t);
    }
    let ct = tJ('ZodNumberFormat', (t, r) => {
      (iM.init(t, r), d8.init(t, r));
    });
    function cr(t) {
      return sf(ct, t);
    }
    function cn(t) {
      return sm(ct, t);
    }
    function ci(t) {
      return sp(ct, t);
    }
    function ca(t) {
      return sg(ct, t);
    }
    function co(t) {
      return sv(ct, t);
    }
    let cs = tJ('ZodBoolean', (t, r) => {
      (iB.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => u7(t, r, n, i)));
    });
    function cu(t) {
      return sh(cs, t);
    }
    let cl = tJ(
      'ZodBigInt',
      (t, r) => {
        (iF.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => u8(t, r, n, i)));
      },
      lV.derived(
        {
          minValue: (t) => u4(t).minimum ?? null,
          maxValue: (t) => u4(t).maximum ?? null,
          format: (t) => u4(t).format ?? null,
        },
        {
          gte(t, r) {
            return this.check(sR(t, r));
          },
          min(t, r) {
            return this.check(sR(t, r));
          },
          gt(t, r) {
            return this.check(sU(t, r));
          },
          lt(t, r) {
            return this.check(sP(t, r));
          },
          lte(t, r) {
            return this.check(sz(t, r));
          },
          max(t, r) {
            return this.check(sz(t, r));
          },
          positive(t) {
            return this.check(sU(BigInt(0), t));
          },
          negative(t) {
            return this.check(sP(BigInt(0), t));
          },
          nonpositive(t) {
            return this.check(sz(BigInt(0), t));
          },
          nonnegative(t) {
            return this.check(sR(BigInt(0), t));
          },
          multipleOf(t, r) {
            return this.check(sM(t, r));
          },
        },
      ),
    );
    function cd(t) {
      return sb(cl, t);
    }
    let cc = tJ('ZodBigIntFormat', (t, r) => {
      (iV.init(t, r), cl.init(t, r));
    });
    function cf(t) {
      return s_(cc, t);
    }
    function cm(t) {
      return sx(cc, t);
    }
    let cp = tJ('ZodSymbol', (t, r) => {
      (iJ.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => le(t, r, n, i)));
    });
    function cg(t) {
      return sw(cp, t);
    }
    let cv = tJ('ZodUndefined', (t, r) => {
      (iW.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lr(t, r, n, i)));
    });
    function ch(t) {
      return sk(cv, t);
    }
    let cy = tJ('ZodNull', (t, r) => {
      (iG.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lt(t, r, n, i)));
    });
    function cb(t) {
      return sI(cy, t);
    }
    let c$ = tJ('ZodAny', (t, r) => {
      (iK.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => la(t, r, n, i)));
    });
    function c_() {
      return sS(c$);
    }
    let cx = tJ('ZodUnknown', (t, r) => {
      (iH.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lo(t, r, n, i)));
    });
    function cw() {
      return sO(cx);
    }
    let ck = tJ('ZodNever', (t, r) => {
      (iq.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => li(t, r, n, i)));
    });
    function cI(t) {
      return sN(ck, t);
    }
    let cS = tJ('ZodVoid', (t, r) => {
      (iX.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => ln(t, r, n, i)));
    });
    function cO(t) {
      return sA(cS, t);
    }
    let cN = tJ(
      'ZodDate',
      (t, r) => {
        (iY.init(t, r),
          l8.init(t, r),
          (t._zod.processJSONSchema = (r, n, i) => ls(t, r, n, i)),
          (t.min = (r, n) => t.check(sR(r, n))),
          (t.max = (r, n) => t.check(sz(r, n))));
      },
      lV.derived(
        {
          minDate: (t) => {
            let { minimum: r } = u4(t);
            return r ? new Date(r) : null;
          },
          maxDate: (t) => {
            let { maximum: r } = u4(t);
            return r ? new Date(r) : null;
          },
        },
        {},
      ),
    );
    function cA(t) {
      return sE(cN, t);
    }
    let cE = tJ(
      'ZodArray',
      (t, r) => {
        (l7(),
          i0.init(t, r),
          l8.init(t, r),
          (t._zod.processJSONSchema = (r, n, i) => lb(t, r, n, i)),
          (t.element = r.element));
      },
      {
        min(t, r) {
          return this.check(sW(t, r));
        },
        nonempty(t) {
          return this.check(sW(1, t));
        },
        max(t, r) {
          return this.check(sJ(t, r));
        },
        length(t, r) {
          return this.check(sG(t, r));
        },
        unwrap() {
          return this.element;
        },
      },
    );
    function cT(t, r) {
      return s8(cE, t, r);
    }
    function cD(t) {
      return c4(Object.keys(t._zod.def.shape));
    }
    let cP = tJ(
      'ZodObject',
      (t, r) => {
        (l7(),
          i3.init(t, r),
          l8.init(t, r),
          (t._zod.processJSONSchema = (r, n, i) => l_(t, r, n, i)),
          lV.installLazyProp(t, 'shape', (t) => t._zod.def.shape, !1));
      },
      {
        keyof() {
          return c4(Object.keys(this._zod.def.shape));
        },
        catchall(t) {
          return this.clone(lV.mergeDefs(this._zod.def, { catchall: t }));
        },
        passthrough() {
          return this.clone(lV.mergeDefs(this._zod.def, { catchall: cw() }));
        },
        loose() {
          return this.clone(lV.mergeDefs(this._zod.def, { catchall: cw() }));
        },
        strict() {
          return this.clone(lV.mergeDefs(this._zod.def, { catchall: cI() }));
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
          return lV.partial(fe, this, t[0]);
        },
        exactPartial(...t) {
          return lV.partial(fr, this, t[0], 'exactPartial');
        },
        required(...t) {
          return lV.required(fc, this, t[0]);
        },
      },
    );
    function cz(t, r) {
      return new cP({ type: 'object', shape: t ?? {}, ...lV.normalizeParams(r) });
    }
    function cU(t, r) {
      return new cP({ type: 'object', shape: t, catchall: cI(), ...lV.normalizeParams(r) });
    }
    function cR(t, r) {
      return new cP({ type: 'object', shape: t, catchall: cw(), ...lV.normalizeParams(r) });
    }
    let cj = tJ('ZodUnion', (t, r) => {
      (i7.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lx(t, r, n, i)),
        (t.options = r.options));
    });
    function cC(t, r) {
      return new cj({ type: 'union', options: t, ...lV.normalizeParams(r) });
    }
    let cZ = tJ('ZodXor', (t, r) => {
      (cj.init(t, r),
        ae.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lx(t, r, n, i)),
        (t.options = r.options));
    });
    function cL(t, r) {
      return new cZ({ type: 'union', options: t, inclusive: !1, ...lV.normalizeParams(r) });
    }
    let cM = tJ('ZodDiscriminatedUnion', (t, r) => {
      (cj.init(t, r), an.init(t, r));
    });
    function cB(t, r, n) {
      return new cM({ type: 'union', options: r, discriminator: t, ...lV.normalizeParams(n) });
    }
    let cF = tJ('ZodIntersection', (t, r) => {
      (ai.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lw(t, r, n, i)));
    });
    function cV(t, r) {
      return new cF({ type: 'intersection', left: t, right: r });
    }
    let cJ = tJ(
      'ZodTuple',
      (t, r) => {
        (l7(), as.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lk(t, r, n, i)));
      },
      {
        rest(t) {
          return this.clone({ ...this._zod.def, rest: t });
        },
        partial() {
          let t = this._zod.def;
          if (t.checks?.length)
            throw Error('.partial() cannot be used on tuple schemas containing refinements');
          return this.clone({ ...t, items: t.items.map((t) => new fe({ type: 'optional', innerType: t })) });
        },
      },
    );
    function cW(t, r, n) {
      let i = r instanceof nX,
        a = i ? n : r;
      return new cJ({ type: 'tuple', items: t, rest: i ? r : null, ...lV.normalizeParams(a) });
    }
    let cG = tJ('ZodRecord', (t, r) => {
      (l7(),
        ac.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lS(t, r, n, i)),
        (t.keyType = r.keyType),
        (t.valueType = r.valueType));
    });
    function cK(t, r, n) {
      return new cG(
        r && r._zod
          ? { type: 'record', keyType: t, valueType: r, ...lV.normalizeParams(n) }
          : { type: 'record', keyType: dr(), valueType: t, ...lV.normalizeParams(r) },
      );
    }
    function cH(t, r, n) {
      return new cG({ type: 'record', keyType: t, valueType: r, ...lV.normalizeParams(n), partial: !0 });
    }
    function cq(t, r, n) {
      return new cG({ type: 'record', keyType: t, valueType: r, mode: 'loose', ...lV.normalizeParams(n) });
    }
    let cX = tJ('ZodMap', (t, r) => {
      (l7(),
        af.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lh(t, r, n, i)),
        (t.keyType = r.keyType),
        (t.valueType = r.valueType),
        (t.min = (...r) => t.check(sF(...r))),
        (t.nonempty = (r) => t.check(sF(1, r))),
        (t.max = (...r) => t.check(sB(...r))),
        (t.size = (...r) => t.check(sV(...r))));
    });
    function cY(t, r, n) {
      return new cX({ type: 'map', keyType: t, valueType: r, ...lV.normalizeParams(n) });
    }
    let cQ = tJ('ZodSet', (t, r) => {
      (l7(),
        ap.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => ly(t, r, n, i)),
        (t.min = (...r) => t.check(sF(...r))),
        (t.nonempty = (r) => t.check(sF(1, r))),
        (t.max = (...r) => t.check(sB(...r))),
        (t.size = (...r) => t.check(sV(...r))));
    });
    function c0(t, r) {
      return new cQ({ type: 'set', valueType: t, ...lV.normalizeParams(r) });
    }
    let c1 = tJ('ZodEnum', (t, r) => {
      (av.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lu(t, r, n, i)),
        (t.enum = r.entries),
        (t.options = [...t._zod.values]));
      let n = new Set(Object.keys(r.entries));
      ((t.extract = (t, i) => {
        let a = {};
        for (let i of t)
          if (n.has(i)) a[i] = r.entries[i];
          else throw Error(`Key ${i} not found in enum`);
        return new c1({ ...r, checks: [], ...lV.normalizeParams(i), entries: a });
      }),
        (t.exclude = (t, i) => {
          let a = { ...r.entries };
          for (let r of t)
            if (n.has(r)) delete a[r];
            else throw Error(`Key ${r} not found in enum`);
          return new c1({ ...r, checks: [], ...lV.normalizeParams(i), entries: a });
        }));
    });
    function c4(t, r) {
      return new c1({
        type: 'enum',
        entries: Array.isArray(t) ? Object.fromEntries(t.map((t) => [t, t])) : t,
        ...lV.normalizeParams(r),
      });
    }
    function c6(t, r) {
      return new c1({ type: 'enum', entries: t, ...lV.normalizeParams(r) });
    }
    let c2 = tJ('ZodLiteral', (t, r) => {
      (ah.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => ll(t, r, n, i)),
        (t.values = new Set(r.values)),
        Object.defineProperty(t, 'value', {
          get() {
            if (r.values.length > 1)
              throw Error('This schema contains multiple valid literal values. Use `.values` instead.');
            return r.values[0];
          },
        }));
    });
    function c9(t, r) {
      return new c2({ type: 'literal', values: Array.isArray(t) ? t : [t], ...lV.normalizeParams(r) });
    }
    let c3 = tJ('ZodFile', (t, r) => {
      (ay.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lf(t, r, n, i)),
        (t.min = (r, n) => t.check(sF(r, n))),
        (t.max = (r, n) => t.check(sB(r, n))),
        (t.mime = (r, n) => t.check(s4(Array.isArray(r) ? r : [r], n))));
    });
    function c5(t) {
      return uc(c3, t);
    }
    let c7 = tJ('ZodTransform', (t, r) => {
      (l7(),
        ab.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lv(t, r, n, i)),
        (t._zod.parse = (n, i) => {
          if ('backward' === i.direction) throw new tK(t.constructor.name);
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
    function c8(t) {
      return new c7({ type: 'transform', transform: t });
    }
    let fe = tJ('ZodOptional', (t, r) => {
      (a_.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lj(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function ft(t) {
      return new fe({ type: 'optional', innerType: t });
    }
    let fr = tJ('ZodExactOptional', (t, r) => {
      (ax.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lj(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function fn(t) {
      return new fr({ type: 'optional', innerType: t });
    }
    let fi = tJ('ZodNullable', (t, r) => {
      (aw.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lO(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function fa(t) {
      return new fi({ type: 'nullable', innerType: t });
    }
    function fo(t) {
      return ft(fa(t));
    }
    let fs = tJ('ZodDefault', (t, r) => {
      (ak.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lT(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType),
        (t.removeDefault = t.unwrap));
    });
    function fu(t, r) {
      return new fs({
        type: 'default',
        innerType: t,
        get defaultValue() {
          return 'function' == typeof r ? r() : lV.shallowClone(r);
        },
      });
    }
    let fl = tJ('ZodPrefault', (t, r) => {
      (aS.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lD(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function fd(t, r) {
      return new fl({
        type: 'prefault',
        innerType: t,
        get defaultValue() {
          return 'function' == typeof r ? r() : lV.shallowClone(r);
        },
      });
    }
    let fc = tJ('ZodNonOptional', (t, r) => {
      (aO.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lN(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function ff(t, r) {
      return new fc({ type: 'nonoptional', innerType: t, ...lV.normalizeParams(r) });
    }
    let fm = tJ('ZodSuccess', (t, r) => {
      (aA.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lm(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function fp(t) {
      return new fm({ type: 'success', innerType: t });
    }
    let fg = tJ('ZodCatch', (t, r) => {
      (aT.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lP(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType),
        (t.removeCatch = t.unwrap));
    });
    function fv(t, r) {
      return new fg({
        type: 'catch',
        innerType: t,
        catchValue: 'function' == typeof r ? r : lV.constantCatch(r),
      });
    }
    let fh = tJ('ZodNaN', (t, r) => {
      (aD.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => ld(t, r, n, i)));
    });
    function fy(t) {
      return sD(fh, t);
    }
    let fb = tJ('ZodPipe', (t, r) => {
      (aP.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lz(t, r, n, i)),
        (t.in = r.in),
        (t.out = r.out));
    });
    function f$(t, r) {
      return new fb({ type: 'pipe', in: t, out: r });
    }
    let f_ = tJ('ZodCodec', (t, r) => {
      (fb.init(t, r), aU.init(t, r));
    });
    function fx(t, r, n) {
      return new f_({ type: 'pipe', in: t, out: r, transform: n.decode, reverseTransform: n.encode });
    }
    function fw(t) {
      let r = t._zod.def;
      return new f_({
        type: 'pipe',
        in: r.out,
        out: r.in,
        transform: r.reverseTransform,
        reverseTransform: r.transform,
      });
    }
    let fk = tJ('ZodPreprocess', (t, r) => {
        (fb.init(t, r), aC.init(t, r));
      }),
      fI = tJ('ZodReadonly', (t, r) => {
        (aZ.init(t, r),
          l8.init(t, r),
          (t._zod.processJSONSchema = (r, n, i) => lU(t, r, n, i)),
          (t.unwrap = () => t._zod.def.innerType));
      });
    function fS(t) {
      return new fI({ type: 'readonly', innerType: t });
    }
    let fO = tJ('ZodTemplateLiteral', (t, r) => {
      (aM.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lc(t, r, n, i)));
    });
    function fN(t, r) {
      return new fO({ type: 'template_literal', parts: t, ...lV.normalizeParams(r) });
    }
    let fA = tJ('ZodLazy', (t, r) => {
      (aV.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lC(t, r, n, i)),
        (t.unwrap = () => t._zod.def.getter()));
    });
    function fE(t) {
      return new fA({ type: 'lazy', getter: t });
    }
    let fT = tJ('ZodPromise', (t, r) => {
      (aF.init(t, r),
        l8.init(t, r),
        (t._zod.processJSONSchema = (r, n, i) => lR(t, r, n, i)),
        (t.unwrap = () => t._zod.def.innerType));
    });
    function fD(t) {
      return new fT({ type: 'promise', innerType: t });
    }
    let fP = tJ('ZodFunction', (t, r) => {
      (aB.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lg(t, r, n, i)));
    });
    function fz(t) {
      return new fP({
        type: 'function',
        input: Array.isArray(t?.input) ? cW(t?.input) : (t?.input ?? cT(cw())),
        output: t?.output ?? cw(),
      });
    }
    let fU = tJ('ZodCustom', (t, r) => {
      (aJ.init(t, r), l8.init(t, r), (t._zod.processJSONSchema = (r, n, i) => lp(t, r, n, i)));
    });
    function fR(t) {
      let r = new nx({ check: 'custom' });
      return ((r._zod.check = t), r);
    }
    function fj(t, r) {
      return uk(fU, t ?? (() => !0), r);
    }
    function fC(t, r = {}) {
      return uI(fU, t, r);
    }
    function fZ(t, r) {
      return uS(t, r);
    }
    let fL = tJ(
      'ZodInstanceOf',
      (t, r) => {
        fU.init(t, r);
      },
      {
        properties(t, r) {
          return this.check(s1(t, r));
        },
      },
    );
    function fM(t, r = {}) {
      let n = new fL({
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
    let fB = (...t) => uE({ Codec: f_, Boolean: cs, String: dt }, ...t);
    function fF(t) {
      let r = fE(() => cC([dr(t), ce(), cu(), cb(), cT(r), cK(dr(), r)]));
      return r;
    }
    function fV(t, r) {
      return new fk({ type: 'pipe', in: c8(t), out: r });
    }
    t.s(
      [
        'ZodAny',
        0,
        c$,
        'ZodArray',
        0,
        cE,
        'ZodBase64',
        0,
        dJ,
        'ZodBase64URL',
        0,
        dG,
        'ZodBigInt',
        0,
        cl,
        'ZodBigIntFormat',
        0,
        cc,
        'ZodBoolean',
        0,
        cs,
        'ZodCIDRv4',
        0,
        dM,
        'ZodCIDRv6',
        0,
        dF,
        'ZodCUID',
        0,
        dI,
        'ZodCUID2',
        0,
        dO,
        'ZodCatch',
        0,
        fg,
        'ZodCodec',
        0,
        f_,
        'ZodCreditCard',
        0,
        dX,
        'ZodCustom',
        0,
        fU,
        'ZodCustomStringFormat',
        0,
        d6,
        'ZodDate',
        0,
        cN,
        'ZodDefault',
        0,
        fs,
        'ZodDiscriminatedUnion',
        0,
        cM,
        'ZodE164',
        0,
        dH,
        'ZodEmail',
        0,
        dl,
        'ZodEmoji',
        0,
        d_,
        'ZodEnum',
        0,
        c1,
        'ZodExactOptional',
        0,
        fr,
        'ZodFile',
        0,
        c3,
        'ZodFunction',
        0,
        fP,
        'ZodGUID',
        0,
        dc,
        'ZodIBAN',
        0,
        dQ,
        'ZodIPv4',
        0,
        dU,
        'ZodIPv6',
        0,
        dZ,
        'ZodISODate',
        0,
        da,
        'ZodISODateTime',
        0,
        di,
        'ZodISODuration',
        0,
        du,
        'ZodISOTime',
        0,
        ds,
        'ZodInstanceOf',
        0,
        fL,
        'ZodIntersection',
        0,
        cF,
        'ZodJWT',
        0,
        d1,
        'ZodKSUID',
        0,
        dP,
        'ZodLazy',
        0,
        fA,
        'ZodLiteral',
        0,
        c2,
        'ZodMAC',
        0,
        dj,
        'ZodMap',
        0,
        cX,
        'ZodNaN',
        0,
        fh,
        'ZodNanoID',
        0,
        dw,
        'ZodNever',
        0,
        ck,
        'ZodNonOptional',
        0,
        fc,
        'ZodNull',
        0,
        cy,
        'ZodNullable',
        0,
        fi,
        'ZodNumber',
        0,
        d8,
        'ZodNumberFormat',
        0,
        ct,
        'ZodObject',
        0,
        cP,
        'ZodOptional',
        0,
        fe,
        'ZodPipe',
        0,
        fb,
        'ZodPrefault',
        0,
        fl,
        'ZodPreprocess',
        0,
        fk,
        'ZodPromise',
        0,
        fT,
        'ZodReadonly',
        0,
        fI,
        'ZodRecord',
        0,
        cG,
        'ZodSet',
        0,
        cQ,
        'ZodString',
        0,
        dt,
        'ZodStringFormat',
        0,
        dn,
        'ZodSuccess',
        0,
        fm,
        'ZodSymbol',
        0,
        cp,
        'ZodTemplateLiteral',
        0,
        fO,
        'ZodTransform',
        0,
        c7,
        'ZodTuple',
        0,
        cJ,
        'ZodType',
        0,
        l8,
        'ZodULID',
        0,
        dA,
        'ZodURL',
        0,
        dy,
        'ZodUUID',
        0,
        dm,
        'ZodUndefined',
        0,
        cv,
        'ZodUnion',
        0,
        cj,
        'ZodUnknown',
        0,
        cx,
        'ZodVoid',
        0,
        cS,
        'ZodXID',
        0,
        dT,
        'ZodXor',
        0,
        cZ,
        '_ZodString',
        0,
        de,
        '_default',
        0,
        fu,
        '_function',
        0,
        fz,
        'any',
        0,
        c_,
        'array',
        0,
        cT,
        'base64',
        0,
        dW,
        'base64url',
        0,
        dK,
        'bigint',
        0,
        cd,
        'boolean',
        0,
        cu,
        'catch',
        0,
        fv,
        'check',
        0,
        fR,
        'cidrv4',
        0,
        dB,
        'cidrv6',
        0,
        dV,
        'codec',
        0,
        fx,
        'creditCard',
        0,
        dY,
        'cuid',
        0,
        dS,
        'cuid2',
        0,
        dN,
        'currencyCode',
        0,
        d5,
        'custom',
        0,
        fj,
        'date',
        0,
        cA,
        'describe',
        0,
        uN,
        'discriminatedUnion',
        0,
        cB,
        'e164',
        0,
        dq,
        'email',
        0,
        dd,
        'emoji',
        0,
        dx,
        'enum',
        0,
        c4,
        'exactOptional',
        0,
        fn,
        'file',
        0,
        c5,
        'float32',
        0,
        cn,
        'float64',
        0,
        ci,
        'function',
        0,
        fz,
        'guid',
        0,
        df,
        'hash',
        0,
        d7,
        'hex',
        0,
        d3,
        'hostname',
        0,
        d9,
        'httpUrl',
        0,
        d$,
        'iban',
        0,
        d0,
        'instanceof',
        0,
        fM,
        'int',
        0,
        cr,
        'int32',
        0,
        ca,
        'int64',
        0,
        cf,
        'intersection',
        0,
        cV,
        'invertCodec',
        0,
        fw,
        'ipv4',
        0,
        dR,
        'ipv6',
        0,
        dL,
        'json',
        0,
        fF,
        'jwt',
        0,
        d4,
        'keyof',
        0,
        cD,
        'ksuid',
        0,
        dz,
        'lazy',
        0,
        fE,
        'literal',
        0,
        c9,
        'looseObject',
        0,
        cR,
        'looseRecord',
        0,
        cq,
        'mac',
        0,
        dC,
        'map',
        0,
        cY,
        'meta',
        0,
        uA,
        'nan',
        0,
        fy,
        'nanoid',
        0,
        dk,
        'nativeEnum',
        0,
        c6,
        'never',
        0,
        cI,
        'nonoptional',
        0,
        ff,
        'null',
        0,
        cb,
        'nullable',
        0,
        fa,
        'nullish',
        0,
        fo,
        'number',
        0,
        ce,
        'object',
        0,
        cz,
        'optional',
        0,
        ft,
        'partialRecord',
        0,
        cH,
        'pipe',
        0,
        f$,
        'prefault',
        0,
        fd,
        'preprocess',
        0,
        fV,
        'promise',
        0,
        fD,
        'readonly',
        0,
        fS,
        'record',
        0,
        cK,
        'refine',
        0,
        fC,
        'set',
        0,
        c0,
        'strictObject',
        0,
        cU,
        'string',
        0,
        dr,
        'stringFormat',
        0,
        d2,
        'stringbool',
        0,
        fB,
        'success',
        0,
        fp,
        'superRefine',
        0,
        fZ,
        'symbol',
        0,
        cg,
        'templateLiteral',
        0,
        fN,
        'transform',
        0,
        c8,
        'tuple',
        0,
        cW,
        'uint32',
        0,
        co,
        'uint64',
        0,
        cm,
        'ulid',
        0,
        dE,
        'undefined',
        0,
        ch,
        'union',
        0,
        cC,
        'unknown',
        0,
        cw,
        'url',
        0,
        db,
        'uuid',
        0,
        dp,
        'uuidv4',
        0,
        dg,
        'uuidv6',
        0,
        dv,
        'uuidv7',
        0,
        dh,
        'void',
        0,
        cO,
        'xid',
        0,
        dD,
        'xor',
        0,
        cL,
      ],
      58292,
    );
    var fJ = t.i(58292);
    (t.s([], 16123),
      t.i(16123),
      t.s(
        [
          'endsWith',
          0,
          sQ,
          'gt',
          0,
          sU,
          'gte',
          0,
          sR,
          'includes',
          0,
          sX,
          'length',
          0,
          sG,
          'lowercase',
          0,
          sH,
          'lt',
          0,
          sP,
          'lte',
          0,
          sz,
          'maxLength',
          0,
          sJ,
          'maxSize',
          0,
          sB,
          'mime',
          0,
          s4,
          'minLength',
          0,
          sW,
          'minSize',
          0,
          sF,
          'multipleOf',
          0,
          sM,
          'negative',
          0,
          sC,
          'nonnegative',
          0,
          sL,
          'nonpositive',
          0,
          sZ,
          'normalize',
          0,
          s2,
          'overwrite',
          0,
          s6,
          'positive',
          0,
          sj,
          'properties',
          0,
          s1,
          'property',
          0,
          s0,
          'regex',
          0,
          sK,
          'size',
          0,
          sV,
          'slugify',
          0,
          s7,
          'startsWith',
          0,
          sY,
          'toLowerCase',
          0,
          s3,
          'toUpperCase',
          0,
          s5,
          'trim',
          0,
          s9,
          'uppercase',
          0,
          sq,
        ],
        15768,
      ));
    var fW = t.i(15768);
    (t.i(61259),
      t.i(45447),
      t.s(
        [
          'decode',
          0,
          l1,
          'decodeAsync',
          0,
          l6,
          'encode',
          0,
          l0,
          'encodeAsync',
          0,
          l4,
          'parse',
          0,
          lq,
          'parseAsync',
          0,
          lX,
          'safeDecode',
          0,
          l9,
          'safeDecodeAsync',
          0,
          l5,
          'safeEncode',
          0,
          l2,
          'safeEncodeAsync',
          0,
          l3,
          'safeParse',
          0,
          lY,
          'safeParseAsync',
          0,
          lQ,
          'validate',
          0,
          rd,
          'validateAsync',
          0,
          rc,
        ],
        69230,
      ),
      t.i(69230));
    let fG = {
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
    function fK(t) {
      tq({ customError: t });
    }
    function fH() {
      return tq().customError;
    }
    (d || (d = {}),
      t.s(
        ['ZodFirstPartyTypeKind', 0, d, 'ZodIssueCode', 0, fG, 'getErrorMap', 0, fH, 'setErrorMap', 0, fK],
        51779,
      ),
      t.i(51779),
      t.s(
        [
          '$brand',
          0,
          tW,
          'ZodFirstPartyTypeKind',
          0,
          d,
          'ZodIssueCode',
          0,
          fG,
          'config',
          0,
          tq,
          'getErrorMap',
          0,
          fH,
          'setErrorMap',
          0,
          fK,
        ],
        77244,
      ),
      t.i(77244));
    var lF = a3,
      lV = a9;
    function fq(t) {
      return so(di, t);
    }
    function fX(t) {
      return ss(da, t);
    }
    function fY(t) {
      return su(ds, t);
    }
    function fQ(t) {
      return sl(du, t);
    }
    (t.s(['date', 0, fX, 'datetime', 0, fq, 'duration', 0, fQ, 'time', 0, fY], 76053),
      t.i(76053),
      t.s(
        [
          'ZodISODate',
          0,
          da,
          'ZodISODateTime',
          0,
          di,
          'ZodISODuration',
          0,
          du,
          'ZodISOTime',
          0,
          ds,
          'date',
          0,
          fX,
          'datetime',
          0,
          fq,
          'duration',
          0,
          fQ,
          'time',
          0,
          fY,
        ],
        37031,
      ));
    var f0 = t.i(37031);
    let f1 = { ...fJ, ...fW, iso: f0 },
      f4 = new Set([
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
    function f6(t, r) {
      return t.map((t, n) => (n < r ? t : t.optional()));
    }
    let f2 = new Set([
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
      f9 = new Set([
        'properties',
        'patternProperties',
        'dependentSchemas',
        'dependencies',
        '$defs',
        'definitions',
      ]);
    function f3(t) {
      return (
        'object' == typeof t &&
        null !== t &&
        (Array.isArray(t)
          ? t.some(f3)
          : 'string' == typeof t.$ref ||
            Object.entries(t).some(([t, r]) =>
              f2.has(t)
                ? f3(r)
                : !!f9.has(t) && 'object' == typeof r && null !== r && Object.values(r).some(f3),
            ))
      );
    }
    function f5(t) {
      return 1 === t ? 'element' : 'elements';
    }
    function f7(t, r) {
      if (!1 !== t) return void 0 === t || !0 === t ? f1.any() : me(t, r);
    }
    let f8 = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
    function me(t, r) {
      if ('boolean' == typeof t) return t ? f1.any() : f1.never();
      let n = (function t(r, n) {
          var i, a, o, s;
          let u;
          if (void 0 !== r.not) {
            if ('object' == typeof r.not && 0 === Object.keys(r.not).length) return f1.never();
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
              return f1.lazy(() => {
                if (!n.refs.has(t)) throw Error(`Circular reference not resolved: ${t}`);
                return n.refs.get(t);
              });
            n.processing.add(t);
            let i = me(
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
              return f1.null();
            if (0 === t.length) return f1.never();
            if (1 === t.length) return f1.literal(t[0]);
            if (t.every((t) => 'string' == typeof t)) return f1.enum(t);
            let i = t.map((t) => f1.literal(t));
            return i.length < 2 ? i[0] : f1.union([i[0], i[1], ...i.slice(2)]);
          }
          if (void 0 !== r.const) return f1.literal(r.const);
          let l = r.type;
          if (Array.isArray(l)) {
            let i = l.map((i) => t({ ...r, type: i }, n));
            return 0 === i.length ? f1.never() : 1 === i.length ? i[0] : f1.union(i);
          }
          if (!l) return f1.any();
          switch (l) {
            case 'string': {
              let t = f1.string();
              if (r.format) {
                let n = r.format;
                'email' === n
                  ? (t = t.check(f1.email()))
                  : 'uri' === n || 'uri-reference' === n
                    ? (t = t.check(f1.url()))
                    : 'uuid' === n || 'guid' === n
                      ? (t = t.check(f1.uuid()))
                      : 'date-time' === n
                        ? (t = t.check(f1.iso.datetime({ offset: !0 })))
                        : 'date' === n
                          ? (t = t.check(f1.iso.date()))
                          : 'time' === n
                            ? (t = t.check(f1.regex(f8)))
                            : 'duration' === n
                              ? (t = t.check(f1.iso.duration()))
                              : 'hostname' === n
                                ? (t = t.check(f1.hostname()))
                                : 'ipv4' === n
                                  ? (t = t.check(f1.ipv4()))
                                  : 'ipv6' === n
                                    ? (t = t.check(f1.ipv6()))
                                    : 'mac' === n
                                      ? (t = t.check(f1.mac()))
                                      : 'cidr' === n
                                        ? (t = t.check(f1.cidrv4()))
                                        : 'cidr-v6' === n
                                          ? (t = t.check(f1.cidrv6()))
                                          : 'base64' === n
                                            ? (t = t.check(f1.base64()))
                                            : 'base64url' === n
                                              ? (t = t.check(f1.base64url()))
                                              : 'e164' === n
                                                ? (t = t.check(f1.e164()))
                                                : 'credit_card' === n
                                                  ? (t = t.check(f1.creditCard()))
                                                  : 'iban' === n
                                                    ? (t = t.check(f1.iban()))
                                                    : 'jwt' === n
                                                      ? (t = t.check(f1.jwt()))
                                                      : 'emoji' === n
                                                        ? (t = t.check(f1.emoji()))
                                                        : 'nanoid' === n
                                                          ? (t = t.check(f1.nanoid()))
                                                          : 'cuid' === n
                                                            ? (t = t.check(f1.cuid()))
                                                            : 'cuid2' === n
                                                              ? (t = t.check(f1.cuid2()))
                                                              : 'ulid' === n
                                                                ? (t = t.check(f1.ulid()))
                                                                : 'xid' === n
                                                                  ? (t = t.check(f1.xid()))
                                                                  : 'ksuid' === n &&
                                                                    (t = t.check(f1.ksuid()));
              }
              ('number' == typeof r.minLength && (t = t.min(r.minLength)),
                'number' == typeof r.maxLength && (t = t.max(r.maxLength)),
                r.pattern && (t = t.regex(new RegExp(r.pattern))),
                (u = t));
              break;
            }
            case 'number':
            case 'integer': {
              let t = 'integer' === l ? f1.number().int() : f1.number();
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
              u = f1.boolean();
              break;
            case 'null':
              u = f1.null();
              break;
            case 'object': {
              let t = {},
                o = r.properties || {},
                s = new Set(r.required || []),
                l = 'object' == typeof r.additionalProperties ? me(r.additionalProperties, n) : void 0;
              for (let [r, i] of Object.entries(o)) {
                let a = me(i, n);
                ej(t, r, s.has(r) ? a : a.optional());
              }
              if (r.patternProperties) {
                let i = r.patternProperties,
                  a = Object.keys(i),
                  o = [];
                for (let t of a) {
                  let r = me(i[t], n),
                    a = f1.string().regex(new RegExp(t));
                  o.push(f1.looseRecord(a, r));
                }
                let s = [];
                if (
                  (Object.keys(t).length > 0 && s.push(f1.object(t).passthrough()),
                  s.push(...o),
                  0 === s.length)
                )
                  u = f1.object({}).passthrough();
                else if (1 === s.length) u = s[0];
                else {
                  let t = f1.intersection(s[0], s[1]);
                  for (let r = 2; r < s.length; r++) t = f1.intersection(t, s[r]);
                  u = t;
                }
                if (!1 === r.additionalProperties) {
                  let r = Object.keys(t),
                    n = a.map((t) => new RegExp(t)),
                    i = u;
                  u = u.check((t) => {
                    if (!eQ(t.value)) return;
                    let a = [];
                    for (let i of Object.keys(t.value))
                      !r.includes(i) && (n.some((t) => t.test(i)) || a.push(i));
                    a.length &&
                      t.issues.push({ code: 'unrecognized_keys', keys: a, input: t.value, inst: i });
                  });
                }
              } else {
                let n = f1.object(t);
                u = !1 === r.additionalProperties ? n.strict() : l ? n.catchall(l) : n.passthrough();
              }
              let d = void 0 !== r.propertyNames && !0 !== r.propertyNames,
                c = 'number' == typeof r.minProperties ? r.minProperties : void 0,
                f = 'number' == typeof r.maxProperties ? r.maxProperties : void 0;
              if (d || void 0 !== c || void 0 !== f) {
                let t;
                (d &&
                  (t = me(
                    'object' == typeof r.propertyNames && void 0 === r.propertyNames.type
                      ? { type: 'string', ...r.propertyNames }
                      : r.propertyNames,
                    n,
                  )),
                  (i = u),
                  (a = { keySchema: t, minProperties: c, maxProperties: f }),
                  (u = f1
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
                  o = f6(
                    t.map((t) => me(t, n)),
                    a,
                  ),
                  s = Array.isArray(i) ? void 0 : f7(i, n),
                  l = f1.tuple(o);
                ((u = s ? l.rest(s) : l),
                  'number' == typeof r.minItems && (u = u.check(f1.minLength(r.minItems))),
                  'number' == typeof r.maxItems && (u = u.check(f1.maxLength(r.maxItems))));
              } else if (Array.isArray(i)) {
                let t = 'number' == typeof r.minItems ? r.minItems : 0,
                  a = f6(
                    i.map((t) => me(t, n)),
                    t,
                  ),
                  o = f7(r.additionalItems, n),
                  s = f1.tuple(a);
                ((u = o ? s.rest(o) : s),
                  'number' == typeof r.minItems && (u = u.check(f1.minLength(r.minItems))),
                  'number' == typeof r.maxItems && (u = u.check(f1.maxLength(r.maxItems))));
              } else if (void 0 !== i) {
                let t = me(i, n),
                  a = f1.array(t);
                ('number' == typeof r.minItems && (a = a.min(r.minItems)),
                  'number' == typeof r.maxItems && (a = a.max(r.maxItems)),
                  (u = a));
              } else u = f1.array(f1.any());
              (!0 === r.uniqueItems || void 0 !== r.contains) &&
                ((o = u),
                (s = {
                  uniqueItems: !0 === r.uniqueItems,
                  containsSchema: void 0 !== r.contains ? me(r.contains, n) : void 0,
                  minContains: 'number' == typeof r.minContains ? r.minContains : void 0,
                  maxContains: 'number' == typeof r.maxContains ? r.maxContains : void 0,
                }),
                (u = f1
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
                            message: `Array must contain at least ${n} matching ${f5(n)}; found ${a}`,
                            input: r,
                            continue: !0,
                          }),
                          void 0 !== s.maxContains &&
                            a > s.maxContains &&
                            t.issues.push({
                              code: 'custom',
                              message: `Array must contain at most ${s.maxContains} matching ${f5(s.maxContains)}`,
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
        let a = t.anyOf.map((t) => me(t, r)),
          o = f1.union(a);
        n = i ? f1.intersection(n, o) : o;
      }
      if (t.oneOf && Array.isArray(t.oneOf)) {
        let a = t.oneOf.map((t) => me(t, r)),
          o = f1.xor(a);
        n = i ? f1.intersection(n, o) : o;
      }
      if (t.allOf && Array.isArray(t.allOf))
        if (0 === t.allOf.length) n = i ? n : f1.any();
        else {
          let a = i ? n : me(t.allOf[0], r),
            o = +!i;
          for (let n = o; n < t.allOf.length; n++) a = f1.intersection(a, me(t.allOf[n], r));
          n = a;
        }
      (!0 === t.nullable && 'openapi-3.0' === r.version && (n = f1.nullable(n)),
        !0 === t.readOnly && (n = f1.readonly(n)),
        void 0 !== t.default && (n = n.default(t.default)));
      let a = {};
      for (let r of ['$id', 'id', '$comment', '$anchor', '$vocabulary', '$dynamicRef', '$dynamicAnchor'])
        r in t && (a[r] = t[r]);
      for (let r of ['contentEncoding', 'contentMediaType', 'contentSchema']) r in t && (a[r] = t[r]);
      if ('object' === t.type && void 0 === t.$ref)
        for (let r of (void 0 === t.propertyNames ||
          f3(t.propertyNames) ||
          (a.propertyNames = t.propertyNames),
        ['minProperties', 'maxProperties']))
          void 0 !== t[r] && (a[r] = t[r]);
      if ('array' === t.type && void 0 === t.$ref)
        for (let r of (void 0 === t.contains || f3(t.contains) || (a.contains = t.contains),
        ['uniqueItems', 'minContains', 'maxContains']))
          void 0 !== t[r] && (a[r] = t[r]);
      for (let r of Object.keys(t)) f4.has(r) || ej(a, r, t[r]);
      return (
        Object.keys(a).length > 0 && r.registry.add(n, a),
        t.description && (n = n.describe(t.description)),
        n
      );
    }
    let mt = Symbol('z.visit/resolving');
    function mr(t, r) {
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
        if (a === mt) return new aV({ type: 'lazy', getter: () => i.get(r) });
        if (void 0 !== a) return a;
        i.set(r, mt);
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
                  o ? e3(r, { ...n, shape: s, catchall: u }) : r
                );
              }
              case 'array': {
                let i = t(n.element);
                return i === n.element ? r : e3(r, { ...n, element: i });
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
                  a ? e3(r, { ...n, items: o, rest: s }) : r
                );
              }
              case 'record':
              case 'map': {
                let i = t(n.keyType),
                  a = t(n.valueType);
                return i === n.keyType && a === n.valueType ? r : e3(r, { ...n, keyType: i, valueType: a });
              }
              case 'set': {
                let i = t(n.valueType);
                return i === n.valueType ? r : e3(r, { ...n, valueType: i });
              }
              case 'union': {
                let i = n.options,
                  a = !1,
                  o = [];
                for (let r of i) {
                  let n = t(r);
                  (n !== r && (a = !0), o.push(n));
                }
                return a ? e3(r, { ...n, options: o }) : r;
              }
              case 'intersection': {
                let i = t(n.left),
                  a = t(n.right);
                return i === n.left && a === n.right ? r : e3(r, { ...n, left: i, right: a });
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
                return i === n.innerType ? r : e3(r, { ...n, innerType: i });
              }
              case 'pipe': {
                let i = t(n.in),
                  a = t(n.out);
                return i === n.in && a === n.out ? r : e3(r, { ...n, in: i, out: a });
              }
              case 'function': {
                let i = t(n.input),
                  a = t(n.output);
                return i === n.input && a === n.output ? r : e3(r, { ...n, input: i, output: a });
              }
              case 'lazy': {
                let i = n.getter,
                  { _cachedInner: a, ...o } = n;
                return e3(r, { ...o, getter: () => t(i()) });
              }
              default:
                return r;
            }
          })(r),
          s = n(o, o !== r);
        return (i.set(r, s), s);
      })(t);
    }
    function mn(t) {
      return (function (t, r) {
        if (!r?.length) return t;
        let n = t._zod.def;
        return e3(t, eF(n, { checks: [...(n.checks ?? []), ...r] }), { parent: !0 });
      })(t.out, t.checks);
    }
    t.s(
      [
        'bigint',
        0,
        function (t) {
          return s$(cl, t);
        },
        'boolean',
        0,
        function (t) {
          return sy(cs, t);
        },
        'date',
        0,
        function (t) {
          return sT(cN, t);
        },
        'number',
        0,
        function (t) {
          return sc(d8, t);
        },
        'string',
        0,
        function (t) {
          return oF(dt, t);
        },
      ],
      36837,
    );
    var mi = t.i(36837);
    t.s(
      [
        '$brand',
        0,
        tW,
        '$input',
        0,
        ou,
        '$output',
        0,
        os,
        'INVALID',
        0,
        of,
        'NEVER',
        0,
        tB,
        'TimePrecision',
        0,
        sa,
        'ZodAny',
        0,
        c$,
        'ZodArray',
        0,
        cE,
        'ZodBase64',
        0,
        dJ,
        'ZodBase64URL',
        0,
        dG,
        'ZodBigInt',
        0,
        cl,
        'ZodBigIntFormat',
        0,
        cc,
        'ZodBoolean',
        0,
        cs,
        'ZodCIDRv4',
        0,
        dM,
        'ZodCIDRv6',
        0,
        dF,
        'ZodCUID',
        0,
        dI,
        'ZodCUID2',
        0,
        dO,
        'ZodCatch',
        0,
        fg,
        'ZodCodec',
        0,
        f_,
        'ZodCompileAsyncError',
        0,
        op,
        'ZodCompileUnsupportedError',
        0,
        og,
        'ZodCreditCard',
        0,
        dX,
        'ZodCustom',
        0,
        fU,
        'ZodCustomStringFormat',
        0,
        d6,
        'ZodDate',
        0,
        cN,
        'ZodDefault',
        0,
        fs,
        'ZodDiscriminatedUnion',
        0,
        cM,
        'ZodE164',
        0,
        dH,
        'ZodEmail',
        0,
        dl,
        'ZodEmoji',
        0,
        d_,
        'ZodEnum',
        0,
        c1,
        'ZodError',
        0,
        lK,
        'ZodExactOptional',
        0,
        fr,
        'ZodFile',
        0,
        c3,
        'ZodFirstPartyTypeKind',
        0,
        d,
        'ZodFunction',
        0,
        fP,
        'ZodGUID',
        0,
        dc,
        'ZodIBAN',
        0,
        dQ,
        'ZodIPv4',
        0,
        dU,
        'ZodIPv6',
        0,
        dZ,
        'ZodISODate',
        0,
        da,
        'ZodISODateTime',
        0,
        di,
        'ZodISODuration',
        0,
        du,
        'ZodISOTime',
        0,
        ds,
        'ZodInstanceOf',
        0,
        fL,
        'ZodIntersection',
        0,
        cF,
        'ZodIssueCode',
        0,
        fG,
        'ZodJWT',
        0,
        d1,
        'ZodKSUID',
        0,
        dP,
        'ZodLazy',
        0,
        fA,
        'ZodLiteral',
        0,
        c2,
        'ZodMAC',
        0,
        dj,
        'ZodMap',
        0,
        cX,
        'ZodNaN',
        0,
        fh,
        'ZodNanoID',
        0,
        dw,
        'ZodNever',
        0,
        ck,
        'ZodNonOptional',
        0,
        fc,
        'ZodNull',
        0,
        cy,
        'ZodNullable',
        0,
        fi,
        'ZodNumber',
        0,
        d8,
        'ZodNumberFormat',
        0,
        ct,
        'ZodObject',
        0,
        cP,
        'ZodOptional',
        0,
        fe,
        'ZodPipe',
        0,
        fb,
        'ZodPrefault',
        0,
        fl,
        'ZodPreprocess',
        0,
        fk,
        'ZodPromise',
        0,
        fT,
        'ZodReadonly',
        0,
        fI,
        'ZodRealError',
        0,
        lH,
        'ZodRecord',
        0,
        cG,
        'ZodSet',
        0,
        cQ,
        'ZodString',
        0,
        dt,
        'ZodStringFormat',
        0,
        dn,
        'ZodSuccess',
        0,
        fm,
        'ZodSymbol',
        0,
        cp,
        'ZodTemplateLiteral',
        0,
        fO,
        'ZodTransform',
        0,
        c7,
        'ZodTuple',
        0,
        cJ,
        'ZodType',
        0,
        l8,
        'ZodULID',
        0,
        dA,
        'ZodURL',
        0,
        dy,
        'ZodUUID',
        0,
        dm,
        'ZodUndefined',
        0,
        cv,
        'ZodUnion',
        0,
        cj,
        'ZodUnknown',
        0,
        cx,
        'ZodVoid',
        0,
        cS,
        'ZodXID',
        0,
        dT,
        'ZodXor',
        0,
        cZ,
        '_ZodString',
        0,
        de,
        '_default',
        0,
        fu,
        '_function',
        0,
        fz,
        'any',
        0,
        c_,
        'array',
        0,
        cT,
        'base64',
        0,
        dW,
        'base64url',
        0,
        dK,
        'bigint',
        0,
        cd,
        'boolean',
        0,
        cu,
        'catch',
        0,
        fv,
        'check',
        0,
        fR,
        'cidrv4',
        0,
        dB,
        'cidrv6',
        0,
        dV,
        'clone',
        0,
        e3,
        'codec',
        0,
        fx,
        'coerce',
        0,
        mi,
        'compile',
        0,
        ov,
        'config',
        0,
        tq,
        'core',
        0,
        lB,
        'creditCard',
        0,
        dY,
        'cuid',
        0,
        dS,
        'cuid2',
        0,
        dN,
        'currencyCode',
        0,
        d5,
        'custom',
        0,
        fj,
        'date',
        0,
        cA,
        'decode',
        0,
        l1,
        'decodeAsync',
        0,
        l6,
        'deepPartial',
        0,
        function (t) {
          return mr(t, {
            object: (t) => t.partial(),
            union: (t) => {
              let r = t._zod.def;
              return void 0 === r.discriminator ? t : cC(r.options);
            },
          });
        },
        'describe',
        0,
        uN,
        'discriminatedUnion',
        0,
        cB,
        'e164',
        0,
        dq,
        'email',
        0,
        dd,
        'emoji',
        0,
        dx,
        'encode',
        0,
        l0,
        'encodeAsync',
        0,
        l4,
        'endsWith',
        0,
        sQ,
        'enum',
        0,
        c4,
        'exactOptional',
        0,
        fn,
        'file',
        0,
        c5,
        'flattenError',
        0,
        t6,
        'float32',
        0,
        cn,
        'float64',
        0,
        ci,
        'formatError',
        0,
        t2,
        'fromJSONSchema',
        0,
        function (t, r) {
          var n, i;
          let a, o;
          if ('boolean' == typeof t) return t ? f1.any() : f1.never();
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
            registry: r?.registry ?? oc,
          };
          return me(a, s);
        },
        'function',
        0,
        fz,
        'getDiscriminatedOption',
        0,
        at,
        'getErrorMap',
        0,
        fH,
        'globalRegistry',
        0,
        oc,
        'gt',
        0,
        sU,
        'gte',
        0,
        sR,
        'guid',
        0,
        df,
        'hash',
        0,
        d7,
        'hex',
        0,
        d3,
        'hostname',
        0,
        d9,
        'httpUrl',
        0,
        d$,
        'iban',
        0,
        d0,
        'includes',
        0,
        sX,
        'input',
        0,
        function (t) {
          return mr(t, {
            pipe: (t) => {
              var r;
              return (r = t._zod.def).in._zod.traits.has('$ZodTransform') ? mn(r) : r.in;
            },
            default: (t, r) => (r ? ft(t._zod.def.innerType) : t),
            catch: (t, r) => (r ? t._zod.def.innerType : t),
          });
        },
        'instanceof',
        0,
        fM,
        'int',
        0,
        cr,
        'int32',
        0,
        ca,
        'int64',
        0,
        cf,
        'intersection',
        0,
        cV,
        'invertCodec',
        0,
        fw,
        'ipv4',
        0,
        dR,
        'ipv6',
        0,
        dL,
        'iso',
        0,
        f0,
        'json',
        0,
        fF,
        'jwt',
        0,
        d4,
        'keyof',
        0,
        cD,
        'ksuid',
        0,
        dz,
        'lazy',
        0,
        fE,
        'length',
        0,
        sG,
        'literal',
        0,
        c9,
        'locales',
        0,
        oo,
        'looseObject',
        0,
        cR,
        'looseRecord',
        0,
        cq,
        'lowercase',
        0,
        sH,
        'lt',
        0,
        sP,
        'lte',
        0,
        sz,
        'mac',
        0,
        dC,
        'map',
        0,
        cY,
        'maxLength',
        0,
        sJ,
        'maxSize',
        0,
        sB,
        'memoizer',
        0,
        a6,
        'meta',
        0,
        uA,
        'mime',
        0,
        s4,
        'minLength',
        0,
        sW,
        'minSize',
        0,
        sF,
        'multipleOf',
        0,
        sM,
        'nan',
        0,
        fy,
        'nanoid',
        0,
        dk,
        'nativeEnum',
        0,
        c6,
        'negative',
        0,
        sC,
        'never',
        0,
        cI,
        'nonnegative',
        0,
        sL,
        'nonoptional',
        0,
        ff,
        'nonpositive',
        0,
        sZ,
        'normalize',
        0,
        s2,
        'null',
        0,
        cb,
        'nullable',
        0,
        fa,
        'nullish',
        0,
        fo,
        'number',
        0,
        ce,
        'object',
        0,
        cz,
        'optional',
        0,
        ft,
        'output',
        0,
        function (t) {
          return mr(t, { pipe: (t) => mn(t._zod.def), prefault: (t, r) => (r ? t._zod.def.innerType : t) });
        },
        'overwrite',
        0,
        s6,
        'parse',
        0,
        lq,
        'parseAsync',
        0,
        lX,
        'partialRecord',
        0,
        cH,
        'pipe',
        0,
        f$,
        'positive',
        0,
        sj,
        'prefault',
        0,
        fd,
        'preprocess',
        0,
        fV,
        'prettifyError',
        0,
        t5,
        'promise',
        0,
        fD,
        'properties',
        0,
        s1,
        'property',
        0,
        s0,
        'readonly',
        0,
        fS,
        'record',
        0,
        cK,
        'refine',
        0,
        fC,
        'regex',
        0,
        sK,
        'regexes',
        () => lF,
        'registry',
        0,
        od,
        'safeDecode',
        0,
        l9,
        'safeDecodeAsync',
        0,
        l5,
        'safeEncode',
        0,
        l2,
        'safeEncodeAsync',
        0,
        l3,
        'safeParse',
        0,
        lY,
        'safeParseAsync',
        0,
        lQ,
        'set',
        0,
        c0,
        'setErrorMap',
        0,
        fK,
        'size',
        0,
        sV,
        'slugify',
        0,
        s7,
        'startsWith',
        0,
        sY,
        'strictObject',
        0,
        cU,
        'string',
        0,
        dr,
        'stringFormat',
        0,
        d2,
        'stringbool',
        0,
        fB,
        'success',
        0,
        fp,
        'superRefine',
        0,
        fZ,
        'symbol',
        0,
        cg,
        'templateLiteral',
        0,
        fN,
        'toJSONSchema',
        0,
        lL,
        'toLowerCase',
        0,
        s3,
        'toUpperCase',
        0,
        s5,
        'toZod',
        0,
        ex,
        'transform',
        0,
        c8,
        'treeifyError',
        0,
        t9,
        'trim',
        0,
        s9,
        'tuple',
        0,
        cW,
        'uint32',
        0,
        co,
        'uint64',
        0,
        cm,
        'ulid',
        0,
        dE,
        'undefined',
        0,
        ch,
        'union',
        0,
        cC,
        'unknown',
        0,
        cw,
        'uppercase',
        0,
        sq,
        'url',
        0,
        db,
        'util',
        () => lV,
        'uuid',
        0,
        dp,
        'uuidv4',
        0,
        dg,
        'uuidv6',
        0,
        dv,
        'uuidv7',
        0,
        dh,
        'validate',
        0,
        rd,
        'validateAsync',
        0,
        rc,
        'void',
        0,
        cO,
        'withParser',
        0,
        oh,
        'xid',
        0,
        dD,
        'xor',
        0,
        cL,
      ],
      18768,
    );
    var ma = t.i(18768),
      ma = ma;
    let mo = ma.object({
        issuer: ma.url(),
        authorization_endpoint: ma.url(),
        token_endpoint: ma.url(),
        jwks_uri: ma.url(),
        end_session_endpoint: ma.url().optional(),
      }),
      ms = ma.object({
        access_token: ma.string().min(1),
        token_type: ma.string(),
        expires_in: ma.number().int().positive(),
        refresh_token: ma.string().min(1).optional(),
        id_token: ma.string().min(1).optional(),
        scope: ma.string().optional(),
      });
    class mu extends Error {
      code;
      constructor(t, r) {
        (super(r), (this.code = t), (this.name = 'OidcError'));
      }
    }
    class ml {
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
            if (!t.ok) throw new mu('discovery_failed', `Discovery answered HTTP ${t.status}`);
            let r = mo.parse(await t.json());
            if (r.issuer !== this.issuer)
              throw new mu('issuer_mismatch', 'Discovery issuer differs from configuration');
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
          throw new mu(
            'string' == typeof i.error ? i.error : 'token_error',
            `Token endpoint answered HTTP ${n.status}`,
          );
        return ms.parse(i);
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
                s = eo(i.cooldownDuration, 3e4, 'cooldownDuration'),
                u = eo(i.cacheMaxAge, 6e5, 'cacheMaxAge'),
                l = new Headers(i.headers);
              (n && !l.has('User-Agent') && l.set('User-Agent', n),
                l.has('accept') || l.set('accept', 'application/json, application/jwk-set+json'));
              let d = i[er],
                c = i[ei],
                f,
                m,
                p = 0,
                g = 0,
                v;
              if (c && 'object' == typeof c) {
                let { uat: t, jwks: r } = c;
                ea(t, u) && U(r) && ((f = t), (v = et(r)));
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
                    n = (m = en(r, l, AbortSignal.timeout(o), d)
                      .then((r) => {
                        let n = et(r);
                        if (t <= g) return;
                        v = n;
                        let i = Date.now();
                        (c && ((c.uat = i), (c.jwks = r)), (f = i), (g = t));
                      })
                      .finally(() => {
                        m === n && (m = void 0);
                      }));
                }
                await m;
              };
              return Object.defineProperties(
                async (t, r) => {
                  (v && ea(f, u)) || (await h());
                  try {
                    return await v(t, r);
                  } catch (n) {
                    if (n instanceof k && !ea(f, s)) return (await h(), v(t, r));
                    throw n;
                  }
                },
                {
                  coolingDown: { get: () => ea(f, s), enumerable: !0 },
                  fresh: { get: () => ea(f, u), enumerable: !0 },
                  reload: { value: h, enumerable: !0 },
                  reloading: { get: () => !!m, enumerable: !0 },
                  jwks: { value: () => v?.jwks(), enumerable: !0 },
                },
              );
            })(new URL(t)))
        )(i.jwks_uri);
        let { payload: a } = await eb(t, this.keys, {
          issuer: i.issuer,
          audience: this.clientId,
          algorithms: ['ES256'],
        }).catch(() => {
          throw new mu('invalid_id_token', 'ID token verification failed');
        });
        if (a.nonce !== r) throw new mu('invalid_id_token', 'ID token nonce mismatch');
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
    class md extends Error {
      constructor() {
        (super('The sign-in session has expired'), (this.name = 'SessionExpiredError'));
      }
    }
    class mc {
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
        let r = p();
        return (await this.save(r, t), r);
      }
      async save(t, r) {
        let n = g(t);
        await this.kv.set(n, f(this.key, JSON.stringify(r), n), 'EX', this.ttlSeconds);
      }
      async get(t) {
        if (!t) return null;
        let r = g(t),
          n = await this.kv.get(r);
        if (!n) return null;
        try {
          return JSON.parse(m(this.key, n, r));
        } catch {
          return (await this.kv.del(r), null);
        }
      }
      async destroy(t) {
        await this.kv.del(g(t));
      }
      static accessFrom(t, r) {
        return { token: t.access_token, expiresAt: r + 1e3 * t.expires_in };
      }
      async accessToken(t, r, n) {
        let i = await this.get(t);
        if (!i) throw new md();
        let a = i.access[r];
        if (a && this.fresh(a)) return a.token;
        let o = (this.refreshing.get(t) ?? Promise.resolve())
            .catch(() => void 0)
            .then(async () => {
              let i = await this.get(t);
              if (!i) throw new md();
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
        if (!r.refreshToken) throw (await this.destroy(t), new md());
        try {
          a = await i.refresh(r.refreshToken, n);
        } catch {
          throw (await this.destroy(t), new md());
        }
        let o = mc.accessFrom(a, this.now());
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
    let mf = '__Host-nm_session',
      mm = '__Host-nm_login';
    function mp(t) {
      return `${t.name}=${t.value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${t.maxAgeSeconds}`;
    }
    function mg(t, r) {
      for (let n of (t ?? '').split(';')) {
        let [t, ...i] = n.trim().split('=');
        if (t === r) return i.join('=');
      }
    }
    function mv(t) {
      return `${t.replace(/\/+$/, '')}/auth/callback`;
    }
    async function mh(t, r) {
      let n,
        { verifier: i, challenge: a } = {
          verifier: (n = p(32)),
          challenge: (0, c.createHash)('sha256').update(n).digest('base64url'),
        },
        o = {
          state: p(16),
          nonce: p(16),
          verifier: i,
          returnTo: r && /^\/(?![/\\])/.test(r) ? r : '/',
          createdAt: (t.now ?? Date.now)(),
        };
      return {
        location: await t.oidc.authorizationUrl({
          redirectUri: mv(t.publicUrl),
          challenge: a,
          state: o.state,
          nonce: o.nonce,
          resources: t.resources,
          ...(t.scope ? { scope: t.scope } : {}),
        }),
        cookie: { name: mm, value: f(t.key, JSON.stringify(o), mm), maxAgeSeconds: 600 },
      };
    }
    async function my(t, r, n) {
      let i,
        a = (t.now ?? Date.now)(),
        o = r.searchParams.get('error');
      if (o) throw new mu(o, 'The identity provider refused the sign-in');
      if (!n) throw new mu('login_expired', 'The sign-in request expired');
      try {
        i = JSON.parse(m(t.key, n, mm));
      } catch {
        throw new mu('login_expired', 'The sign-in request expired');
      }
      if (a - i.createdAt > 6e5) throw new mu('login_expired', 'The sign-in request expired');
      if (r.searchParams.get('state') !== i.state)
        throw new mu('state_mismatch', 'The sign-in response does not match');
      let s = r.searchParams.get('code');
      if (!s) throw new mu('missing_code', 'The sign-in response has no code');
      let u = await t.oidc.exchangeCode(s, i.verifier, mv(t.publicUrl), t.resources[0]);
      if (!u.id_token) throw new mu('invalid_id_token', 'The sign-in response has no ID token');
      let l = await t.oidc.verifyIdToken(u.id_token, i.nonce);
      return {
        sessionId: await t.sessions.create({
          subject: l.sub,
          email: l.email,
          name: l.name,
          idToken: u.id_token,
          refreshToken: u.refresh_token ?? null,
          access: { [t.resources[0]]: mc.accessFrom(u, a) },
          createdAt: a,
        }),
        returnTo: i.returnTo,
      };
    }
    async function mb(t, r) {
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
    function m_(t, r = []) {
      let n = new Headers({ location: t, 'cache-control': 'no-store' });
      for (let t of r) n.append('set-cookie', t);
      return new Response(null, { status: 302, headers: n });
    }
    let mx = (t) => mp({ name: t, value: '', maxAgeSeconds: 0 });
    var mw = t.i(794),
      mk = t.i(61095);
    let mI = /^image\/(png|gif|jpe?g|webp|avif|bmp|x-icon|vnd\.microsoft\.icon)$/i,
      mS = new mk.BlockList();
    for (let [t, r] of [
      ['0.0.0.0', 8],
      ['10.0.0.0', 8],
      ['100.64.0.0', 10],
      ['127.0.0.0', 8],
      ['169.254.0.0', 16],
      ['172.16.0.0', 12],
      ['192.0.0.0', 24],
      ['192.168.0.0', 16],
      ['198.18.0.0', 15],
      ['224.0.0.0', 4],
      ['240.0.0.0', 4],
    ])
      mS.addSubnet(t, r, 'ipv4');
    for (let [t, r] of [
      ['::', 128],
      ['::1', 128],
      ['fc00::', 7],
      ['fe80::', 10],
      ['ff00::', 8],
      ['64:ff9b::', 96],
    ])
      mS.addSubnet(t, r, 'ipv6');
    let mO = (t) => (0, mw.lookup)(t, { all: !0, verbatim: !0 });
    function mN(t, r) {
      return Response.json(
        { type: 'about:blank', title: r, status: t },
        { status: t, headers: { 'content-type': 'application/problem+json' } },
      );
    }
    async function mA(t, r = {}) {
      let n,
        i = r.fetch ?? fetch,
        a = r.resolve ?? mO;
      try {
        n = new URL(t ?? '');
      } catch {
        return mN(400, 'Invalid image address');
      }
      for (let t = 0; t <= (r.maxRedirects ?? 3); t += 1) {
        if (('https:' !== n.protocol && 'http:' !== n.protocol) || n.username || n.password)
          return mN(400, 'Unsupported image address');
        let t = n.hostname.replace(/^\[|\]$/g, ''),
          r = (0, mk.isIP)(t) ? [{ address: t }] : await a(t).catch(() => []);
        if (
          0 === r.length ||
          r.some((t) =>
            (function t(r) {
              let n = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(r)?.[1];
              if (n) return t(n);
              let i = (0, mk.isIP)(r);
              return 0 === i || mS.check(r, 4 === i ? 'ipv4' : 'ipv6');
            })(t.address),
          )
        )
          return mN(403, 'Image address not allowed');
        let o = await i(n, {
          redirect: 'manual',
          headers: { accept: 'image/*', 'user-agent': 'NexusMail-ImageProxy/1.0' },
          signal: AbortSignal.timeout(1e4),
        }).catch(() => null);
        if (!o) return mN(502, 'Image unavailable');
        let s = o.headers.get('location');
        if (o.status >= 300 && o.status < 400 && s) {
          n = new URL(s, n);
          continue;
        }
        let u = o.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
        if (!o.ok || !mI.test(u)) return mN(502, 'Image unavailable');
        if (Number(o.headers.get('content-length') ?? '0') > 0xa00000) return mN(413, 'Image too large');
        let l = new Uint8Array(await o.arrayBuffer());
        if (l.byteLength > 0xa00000) return mN(413, 'Image too large');
        return new Response(l, {
          status: 200,
          headers: {
            'content-type': u,
            'cache-control': 'private, max-age=86400',
            'x-content-type-options': 'nosniff',
            'content-security-policy': "default-src 'none'",
          },
        });
      }
      return mN(508, 'Too many redirects');
    }
    let mE = [
        /^\/\.well-known\/jmap$/,
        /^\/jmap\/session$/,
        /^\/jmap\/?$/,
        /^\/jmap\/upload\/[^/]+\/?$/,
        /^\/jmap\/download\/[^/]+\/[^/]+\/[^/]+$/,
        /^\/jmap\/eventsource\/?$/,
      ],
      mT = ['accept', 'content-type', 'content-length', 'last-event-id'],
      mD = ['content-type', 'content-length', 'content-disposition', 'cache-control', 'etag', 'location'];
    function mP(t, r, n) {
      return Response.json(
        { type: r, title: n, status: t },
        { status: t, headers: { 'content-type': 'application/problem+json' } },
      );
    }
    async function mz(t, r) {
      let n,
        i = new URL(t.url);
      if (!mE.some((t) => t.test(i.pathname))) return mP(404, 'about:blank', 'Not Found');
      if (m$(t, r.publicOrigin)) return mP(403, 'about:blank', 'Cross-site request refused');
      if (!r.sessionId) return mP(401, 'about:blank', 'Sign-in required');
      try {
        n = await r.sessions.accessToken(r.sessionId, 'urn:nexus:mail', r.oidc);
      } catch (t) {
        if (t instanceof md) return mP(401, 'about:blank', 'Sign-in required');
        throw t;
      }
      let a = new Headers({ authorization: `Bearer ${n}` });
      for (let r of mT) {
        let n = t.headers.get(r);
        null !== n && a.set(r, n);
      }
      let o = 'GET' !== t.method && 'HEAD' !== t.method,
        s = await (r.fetch ?? fetch)(`${r.jmapUrl.replace(/\/+$/, '')}${i.pathname}${i.search}`, {
          method: t.method,
          headers: a,
          body: o ? t.body : null,
          redirect: 'manual',
          ...(o ? { duplex: 'half' } : {}),
          signal: t.signal,
        });
      if (401 === s.status) return mP(502, 'about:blank', 'The mail server refused the session token');
      let u = new Headers({ 'x-content-type-options': 'nosniff' });
      for (let t of mD) {
        let r = s.headers.get(t);
        null !== r && u.set(t, r);
      }
      let l = u.get('location');
      if (null !== l) {
        let t = new URL(l, r.jmapUrl);
        u.set('location', `${r.publicOrigin}${t.pathname}${t.search}`);
      }
      return new Response(s.body, { status: s.status, headers: u });
    }
    function mU(t, r) {
      ((this.v = t), (this.k = r));
    }
    function mR(t, r) {
      (null == r || r > t.length) && (r = t.length);
      for (var n = 0, i = Array(r); n < r; n++) i[n] = t[n];
      return i;
    }
    function mj(t) {
      var r, n;
      function i(r, n) {
        try {
          var o = t[r](n),
            s = o.value,
            u = s instanceof mU;
          Promise.resolve(u ? s.v : s).then(
            function (n) {
              if (u) {
                var l = 'return' === r && s.k ? r : 'next';
                if (!s.k || n.done) return i(l, n);
                n = t[l](n).value;
              }
              a(!!o.done, n);
            },
            function (t) {
              i('throw', t);
            },
          );
        } catch (t) {
          a(2, t);
        }
      }
      function a(t, a) {
        (2 === t ? r.reject(a) : r.resolve({ value: a, done: t }),
          (r = r.next) ? i(r.key, r.arg) : (n = null));
      }
      ((this._invoke = function (t, a) {
        return new Promise(function (o, s) {
          var u = { key: t, arg: a, resolve: o, reject: s, next: null };
          n ? (n = n.next = u) : ((r = n = u), i(t, a));
        });
      }),
        'function' != typeof t.return && (this.return = void 0));
    }
    ((mj.prototype[('function' == typeof Symbol && Symbol.asyncIterator) || '@@asyncIterator'] = function () {
      return this;
    }),
      (mj.prototype.next = function (t) {
        return this._invoke('next', t);
      }),
      (mj.prototype.throw = function (t) {
        return this._invoke('throw', t);
      }),
      (mj.prototype.return = function (t) {
        return this._invoke('return', t);
      }));
    let mC = Object.entries,
      mZ = Object.setPrototypeOf,
      mL = Object.isFrozen,
      mM = Object.getPrototypeOf,
      mB = Object.getOwnPropertyDescriptor,
      mF = Object.freeze,
      mV = Object.seal,
      mJ = Object.create,
      mW = 'u' > typeof Reflect && Reflect,
      mG = mW.apply,
      mK = mW.construct;
    (mF ||
      (mF = function (t) {
        return t;
      }),
      mV ||
        (mV = function (t) {
          return t;
        }),
      mG ||
        (mG = function (t, r) {
          for (var n = arguments.length, i = Array(n > 2 ? n - 2 : 0), a = 2; a < n; a++)
            i[a - 2] = arguments[a];
          return t.apply(r, i);
        }),
      mK ||
        (mK = function (t) {
          for (var r = arguments.length, n = Array(r > 1 ? r - 1 : 0), i = 1; i < r; i++)
            n[i - 1] = arguments[i];
          return new t(...n);
        }));
    let mH = pa(Array.prototype.forEach);
    Array.prototype.indexOf;
    let mq = pa(Array.prototype.lastIndexOf),
      mX = pa(Array.prototype.pop),
      mY = pa(Array.prototype.push);
    Array.prototype.slice;
    let mQ = pa(Array.prototype.splice),
      m0 = Array.isArray,
      m1 = pa(String.prototype.toLowerCase),
      m4 = pa(String.prototype.toString),
      m6 = pa(String.prototype.match),
      m2 = pa(String.prototype.replace),
      m9 = pa(String.prototype.indexOf),
      m3 = pa(String.prototype.trim),
      m5 = pa(Number.prototype.toString),
      m7 = pa(Boolean.prototype.toString),
      m8 = 'u' < typeof BigInt ? null : pa(BigInt.prototype.toString),
      pe = 'u' < typeof Symbol ? null : pa(Symbol.prototype.toString),
      pt = pa(Object.prototype.hasOwnProperty),
      pr = pa(Object.prototype.toString),
      pn = pa(RegExp.prototype.test),
      pi =
        ((s = TypeError),
        function () {
          for (var t = arguments.length, r = Array(t), n = 0; n < t; n++) r[n] = arguments[n];
          return mK(s, r);
        });
    function pa(t) {
      return function (r) {
        r instanceof RegExp && (r.lastIndex = 0);
        for (var n = arguments.length, i = Array(n > 1 ? n - 1 : 0), a = 1; a < n; a++)
          i[a - 1] = arguments[a];
        return mG(t, r, i);
      };
    }
    function po(t, r) {
      let n = arguments.length > 2 && void 0 !== arguments[2] ? arguments[2] : m1;
      if ((mZ && mZ(t, null), !m0(r))) return t;
      let i = r.length;
      for (; i--;) {
        let a = r[i];
        if ('string' == typeof a) {
          let t = n(a);
          t !== a && (mL(r) || (r[i] = t), (a = t));
        }
        t[a] = !0;
      }
      return t;
    }
    function ps(t) {
      let r = mJ(null);
      for (let i of mC(t)) {
        var n =
          (function (t) {
            if (Array.isArray(t)) return t;
          })(i) ||
          (function (t) {
            var r = null == t ? null : ('u' > typeof Symbol && t[Symbol.iterator]) || t['@@iterator'];
            if (null != r) {
              var n,
                i,
                a,
                o,
                s = [],
                u = !0,
                l = !1;
              try {
                ((a = (r = r.call(t)).next), !1);
                for (; !(u = (n = a.call(r)).done) && (s.push(n.value), 2 !== s.length); u = !0);
              } catch (t) {
                ((l = !0), (i = t));
              } finally {
                try {
                  if (!u && null != r.return && ((o = r.return()), Object(o) !== o)) return;
                } finally {
                  if (l) throw i;
                }
              }
              return s;
            }
          })(i) ||
          (function (t) {
            if (t) {
              if ('string' == typeof t) return mR(t, 2);
              var r = {}.toString.call(t).slice(8, -1);
              return (
                'Object' === r && t.constructor && (r = t.constructor.name),
                'Map' === r || 'Set' === r
                  ? Array.from(t)
                  : 'Arguments' === r || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)
                    ? mR(t, 2)
                    : void 0
              );
            }
          })(i) ||
          (function () {
            throw TypeError(
              'Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.',
            );
          })();
        let a = n[0],
          o = n[1];
        pt(t, a) &&
          (m0(o)
            ? (r[a] = (function (t) {
                for (let r = 0; r < t.length; r++) pt(t, r) || (t[r] = null);
                return t;
              })(o))
            : o && 'object' == typeof o && o.constructor === Object
              ? (r[a] = ps(o))
              : (r[a] = o));
      }
      return r;
    }
    function pu(t, r) {
      for (; null !== t;) {
        let n = mB(t, r);
        if (n) {
          if (n.get) return pa(n.get);
          if ('function' == typeof n.value) return pa(n.value);
        }
        t = mM(t);
      }
      return function () {
        return null;
      };
    }
    let pl = mF([
        'a',
        'abbr',
        'acronym',
        'address',
        'area',
        'article',
        'aside',
        'audio',
        'b',
        'bdi',
        'bdo',
        'big',
        'blink',
        'blockquote',
        'body',
        'br',
        'button',
        'canvas',
        'caption',
        'center',
        'cite',
        'code',
        'col',
        'colgroup',
        'content',
        'data',
        'datalist',
        'dd',
        'decorator',
        'del',
        'details',
        'dfn',
        'dialog',
        'dir',
        'div',
        'dl',
        'dt',
        'element',
        'em',
        'fieldset',
        'figcaption',
        'figure',
        'font',
        'footer',
        'form',
        'h1',
        'h2',
        'h3',
        'h4',
        'h5',
        'h6',
        'head',
        'header',
        'hgroup',
        'hr',
        'html',
        'i',
        'img',
        'input',
        'ins',
        'kbd',
        'label',
        'legend',
        'li',
        'main',
        'map',
        'mark',
        'marquee',
        'menu',
        'menuitem',
        'meter',
        'nav',
        'nobr',
        'ol',
        'optgroup',
        'option',
        'output',
        'p',
        'picture',
        'pre',
        'progress',
        'q',
        'rp',
        'rt',
        'ruby',
        's',
        'samp',
        'search',
        'section',
        'select',
        'shadow',
        'slot',
        'small',
        'source',
        'spacer',
        'span',
        'strike',
        'strong',
        'style',
        'sub',
        'summary',
        'sup',
        'table',
        'tbody',
        'td',
        'template',
        'textarea',
        'tfoot',
        'th',
        'thead',
        'time',
        'tr',
        'track',
        'tt',
        'u',
        'ul',
        'var',
        'video',
        'wbr',
      ]),
      pd = mF([
        'svg',
        'a',
        'altglyph',
        'altglyphdef',
        'altglyphitem',
        'animatecolor',
        'animatemotion',
        'animatetransform',
        'circle',
        'clippath',
        'defs',
        'desc',
        'ellipse',
        'enterkeyhint',
        'exportparts',
        'filter',
        'font',
        'g',
        'glyph',
        'glyphref',
        'hkern',
        'image',
        'inputmode',
        'line',
        'lineargradient',
        'marker',
        'mask',
        'metadata',
        'mpath',
        'part',
        'path',
        'pattern',
        'polygon',
        'polyline',
        'radialgradient',
        'rect',
        'stop',
        'style',
        'switch',
        'symbol',
        'text',
        'textpath',
        'title',
        'tref',
        'tspan',
        'view',
        'vkern',
      ]),
      pc = mF([
        'feBlend',
        'feColorMatrix',
        'feComponentTransfer',
        'feComposite',
        'feConvolveMatrix',
        'feDiffuseLighting',
        'feDisplacementMap',
        'feDistantLight',
        'feDropShadow',
        'feFlood',
        'feFuncA',
        'feFuncB',
        'feFuncG',
        'feFuncR',
        'feGaussianBlur',
        'feImage',
        'feMerge',
        'feMergeNode',
        'feMorphology',
        'feOffset',
        'fePointLight',
        'feSpecularLighting',
        'feSpotLight',
        'feTile',
        'feTurbulence',
      ]),
      pf = mF([
        'animate',
        'color-profile',
        'cursor',
        'discard',
        'font-face',
        'font-face-format',
        'font-face-name',
        'font-face-src',
        'font-face-uri',
        'foreignobject',
        'hatch',
        'hatchpath',
        'mesh',
        'meshgradient',
        'meshpatch',
        'meshrow',
        'missing-glyph',
        'script',
        'set',
        'solidcolor',
        'unknown',
        'use',
      ]),
      pm = mF([
        'math',
        'menclose',
        'merror',
        'mfenced',
        'mfrac',
        'mglyph',
        'mi',
        'mlabeledtr',
        'mmultiscripts',
        'mn',
        'mo',
        'mover',
        'mpadded',
        'mphantom',
        'mroot',
        'mrow',
        'ms',
        'mspace',
        'msqrt',
        'mstyle',
        'msub',
        'msup',
        'msubsup',
        'mtable',
        'mtd',
        'mtext',
        'mtr',
        'munder',
        'munderover',
        'mprescripts',
      ]),
      pp = mF([
        'maction',
        'maligngroup',
        'malignmark',
        'mlongdiv',
        'mscarries',
        'mscarry',
        'msgroup',
        'mstack',
        'msline',
        'msrow',
        'semantics',
        'annotation',
        'annotation-xml',
        'mprescripts',
        'none',
      ]),
      pg = mF(['#text']),
      pv = mF([
        'accept',
        'action',
        'align',
        'alt',
        'autocapitalize',
        'autocomplete',
        'autopictureinpicture',
        'autoplay',
        'background',
        'bgcolor',
        'border',
        'capture',
        'cellpadding',
        'cellspacing',
        'checked',
        'cite',
        'class',
        'clear',
        'color',
        'cols',
        'colspan',
        'command',
        'commandfor',
        'controls',
        'controlslist',
        'coords',
        'crossorigin',
        'datetime',
        'decoding',
        'default',
        'dir',
        'disabled',
        'disablepictureinpicture',
        'disableremoteplayback',
        'download',
        'draggable',
        'enctype',
        'enterkeyhint',
        'exportparts',
        'face',
        'for',
        'headers',
        'height',
        'hidden',
        'high',
        'href',
        'hreflang',
        'id',
        'inert',
        'inputmode',
        'integrity',
        'ismap',
        'kind',
        'label',
        'lang',
        'list',
        'loading',
        'loop',
        'low',
        'max',
        'maxlength',
        'media',
        'method',
        'min',
        'minlength',
        'multiple',
        'muted',
        'name',
        'nonce',
        'noshade',
        'novalidate',
        'nowrap',
        'open',
        'optimum',
        'part',
        'pattern',
        'placeholder',
        'playsinline',
        'popover',
        'popovertarget',
        'popovertargetaction',
        'poster',
        'preload',
        'pubdate',
        'radiogroup',
        'readonly',
        'rel',
        'required',
        'rev',
        'reversed',
        'role',
        'rows',
        'rowspan',
        'spellcheck',
        'scope',
        'selected',
        'shape',
        'size',
        'sizes',
        'slot',
        'span',
        'srclang',
        'start',
        'src',
        'srcset',
        'step',
        'style',
        'summary',
        'tabindex',
        'title',
        'translate',
        'type',
        'usemap',
        'valign',
        'value',
        'width',
        'wrap',
        'xmlns',
      ]),
      ph = mF([
        'accent-height',
        'accumulate',
        'additive',
        'alignment-baseline',
        'amplitude',
        'ascent',
        'attributename',
        'attributetype',
        'azimuth',
        'basefrequency',
        'baseline-shift',
        'begin',
        'bias',
        'by',
        'class',
        'clip',
        'clippathunits',
        'clip-path',
        'clip-rule',
        'color',
        'color-interpolation',
        'color-interpolation-filters',
        'color-profile',
        'color-rendering',
        'cx',
        'cy',
        'd',
        'dx',
        'dy',
        'diffuseconstant',
        'direction',
        'display',
        'divisor',
        'dominant-baseline',
        'dur',
        'edgemode',
        'elevation',
        'end',
        'exponent',
        'fill',
        'fill-opacity',
        'fill-rule',
        'filter',
        'filterunits',
        'flood-color',
        'flood-opacity',
        'font-family',
        'font-size',
        'font-size-adjust',
        'font-stretch',
        'font-style',
        'font-variant',
        'font-weight',
        'fx',
        'fy',
        'g1',
        'g2',
        'glyph-name',
        'glyphref',
        'gradientunits',
        'gradienttransform',
        'height',
        'href',
        'id',
        'image-rendering',
        'in',
        'in2',
        'intercept',
        'k',
        'k1',
        'k2',
        'k3',
        'k4',
        'kerning',
        'keypoints',
        'keysplines',
        'keytimes',
        'lang',
        'lengthadjust',
        'letter-spacing',
        'kernelmatrix',
        'kernelunitlength',
        'lighting-color',
        'local',
        'marker-end',
        'marker-mid',
        'marker-start',
        'markerheight',
        'markerunits',
        'markerwidth',
        'maskcontentunits',
        'maskunits',
        'max',
        'mask',
        'mask-type',
        'media',
        'method',
        'mode',
        'min',
        'name',
        'numoctaves',
        'offset',
        'operator',
        'opacity',
        'order',
        'orient',
        'orientation',
        'origin',
        'overflow',
        'paint-order',
        'path',
        'pathlength',
        'patterncontentunits',
        'patterntransform',
        'patternunits',
        'pointer-events',
        'points',
        'preservealpha',
        'preserveaspectratio',
        'primitiveunits',
        'r',
        'rx',
        'ry',
        'radius',
        'refx',
        'refy',
        'repeatcount',
        'repeatdur',
        'restart',
        'result',
        'rotate',
        'scale',
        'seed',
        'shape-rendering',
        'slope',
        'specularconstant',
        'specularexponent',
        'spreadmethod',
        'startoffset',
        'stddeviation',
        'stitchtiles',
        'stop-color',
        'stop-opacity',
        'stroke-dasharray',
        'stroke-dashoffset',
        'stroke-linecap',
        'stroke-linejoin',
        'stroke-miterlimit',
        'stroke-opacity',
        'stroke',
        'stroke-width',
        'style',
        'surfacescale',
        'systemlanguage',
        'tabindex',
        'tablevalues',
        'targetx',
        'targety',
        'transform',
        'transform-origin',
        'text-anchor',
        'text-decoration',
        'text-orientation',
        'text-rendering',
        'textlength',
        'type',
        'u1',
        'u2',
        'unicode',
        'values',
        'vector-effect',
        'viewbox',
        'visibility',
        'version',
        'vert-adv-y',
        'vert-origin-x',
        'vert-origin-y',
        'width',
        'word-spacing',
        'wrap',
        'writing-mode',
        'xchannelselector',
        'ychannelselector',
        'x',
        'x1',
        'x2',
        'xmlns',
        'y',
        'y1',
        'y2',
        'z',
        'zoomandpan',
      ]),
      py = mF([
        'accent',
        'accentunder',
        'align',
        'bevelled',
        'close',
        'columnalign',
        'columnlines',
        'columnspacing',
        'columnspan',
        'denomalign',
        'depth',
        'dir',
        'display',
        'displaystyle',
        'encoding',
        'fence',
        'frame',
        'height',
        'href',
        'id',
        'largeop',
        'length',
        'linethickness',
        'lquote',
        'lspace',
        'mathbackground',
        'mathcolor',
        'mathsize',
        'mathvariant',
        'maxsize',
        'minsize',
        'movablelimits',
        'notation',
        'numalign',
        'open',
        'rowalign',
        'rowlines',
        'rowspacing',
        'rowspan',
        'rspace',
        'rquote',
        'scriptlevel',
        'scriptminsize',
        'scriptsizemultiplier',
        'selection',
        'separator',
        'separators',
        'stretchy',
        'subscriptshift',
        'supscriptshift',
        'symmetric',
        'voffset',
        'width',
        'xmlns',
      ]),
      pb = mF(['xlink:href', 'xml:id', 'xlink:title', 'xml:space', 'xmlns:xlink']),
      p$ = mV(/{{[\w\W]*|^[\w\W]*}}/g),
      p_ = mV(/<%[\w\W]*|^[\w\W]*%>/g),
      px = mV(/\${[\w\W]*/g),
      pw = mV(/^data-[\-\w.\u00B7-\uFFFF]+$/),
      pk = mV(/^aria-[\-\w]+$/),
      pI = mV(
        /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
      ),
      pS = mV(/^(?:\w+script|data):/i),
      pO = mV(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),
      pN = mV(/^html$/i),
      pA = mV(/^[a-z][.\w]*(-[.\w]+)+$/i),
      pE = mV(/<[/\w!]/g),
      pT = mV(/<[/\w]/g),
      pD = mV(/<\/no(script|embed|frames)/i),
      pP = mV(/\/>/i),
      pz = ['style', 'script', 'xmp', 'iframe', 'noembed', 'noframes', 'plaintext', 'noscript'],
      pU = mF(po({}, pz)),
      pR =
        ((o = {}),
        mH(pz, (t) => {
          o[t] = mV(RegExp('</' + t + '(?=[\\t\\n\\f\\r />])', 'i'));
        }),
        mF(o)),
      pj = function (t, r) {
        if ('object' != typeof t || 'function' != typeof t.createPolicy) return null;
        let n = null,
          i = 'data-tt-policy-suffix';
        r && r.hasAttribute(i) && (n = r.getAttribute(i));
        let a = 'dompurify' + (n ? '#' + n : '');
        try {
          return t.createPolicy(a, { createHTML: (t) => t, createScriptURL: (t) => t });
        } catch (t) {
          return (console.warn('TrustedTypes policy ' + a + ' could not be created.'), null);
        }
      },
      pC = function () {
        return {
          afterSanitizeAttributes: [],
          afterSanitizeElements: [],
          afterSanitizeShadowDOM: [],
          beforeSanitizeAttributes: [],
          beforeSanitizeElements: [],
          beforeSanitizeShadowDOM: [],
          uponSanitizeAttribute: [],
          uponSanitizeElement: [],
          uponSanitizeShadowNode: [],
        };
      },
      pZ = function (t, r, n, i) {
        return pt(t, r) && m0(t[r]) ? po(i.base ? ps(i.base) : {}, t[r], i.transform) : n;
      },
      pL = function (t, r, n) {
        let i = pt(t, r) ? t[r] : void 0;
        return i && 'object' == typeof i ? ps(i) : n();
      };
    var pM = (function t() {
      let r,
        n,
        i = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : null,
        a = (r) => t(r);
      if (
        ((a.version = '3.4.16'),
        (a.removed = []),
        !i || !i.document || 9 !== i.document.nodeType || !i.Element)
      )
        return ((a.isSupported = !1), a);
      let o = i.document,
        s = o,
        u = s.currentScript;
      i.DocumentFragment;
      let l = i.HTMLTemplateElement,
        d = i.Node,
        c = i.Element,
        f = i.NodeFilter;
      (void 0 === i.NamedNodeMap && (i.NamedNodeMap || i.MozNamedAttrMap), i.HTMLFormElement);
      let m = i.DOMParser,
        p = i.trustedTypes,
        g = c.prototype,
        v = pu(g, 'cloneNode'),
        h = pu(g, 'remove'),
        y = pu(g, 'removeAttributeNode'),
        b = pu(g, 'nextSibling'),
        $ = pu(g, 'childNodes'),
        _ = pu(g, 'parentNode'),
        x = pu(g, 'shadowRoot'),
        w = pu(g, 'attributes'),
        k = d && d.prototype ? pu(d.prototype, 'nodeType') : null,
        I = d && d.prototype ? pu(d.prototype, 'nodeName') : null,
        S = d && d.prototype ? pu(d.prototype, 'ownerDocument') : null,
        O = function (t) {
          return k ? k(t) : t.nodeType;
        },
        N = function (t) {
          return I ? I(t) : t.nodeName;
        };
      if ('function' == typeof l) {
        let t = o.createElement('template');
        t.content && t.content.ownerDocument && (o = t.content.ownerDocument);
      }
      let A = '',
        E = !1,
        T = 0,
        D = function () {
          if (T > 0)
            throw pi(
              'A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the "DOMPurify and Trusted Types" section of the README.',
            );
        },
        P = function (t) {
          (D(), T++);
          try {
            return r.createHTML(t);
          } finally {
            T--;
          }
        },
        z = function (t) {
          (D(), T++);
          try {
            return r.createScriptURL(t);
          } finally {
            T--;
          }
        },
        U = o,
        R = U.implementation,
        j = U.createNodeIterator,
        C = U.createDocumentFragment,
        Z = U.getElementsByTagName,
        L = s.importNode,
        M = pC();
      a.isSupported =
        'function' == typeof mC && 'function' == typeof _ && R && void 0 !== R.createHTMLDocument;
      let B = pI,
        F = null,
        V = po({}, [...pl, ...pd, ...pc, ...pm, ...pg]),
        J = null,
        W = po({}, [...pv, ...ph, ...py, ...pb]),
        G = Object.seal(
          mJ(null, {
            tagNameCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
            attributeNameCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
            allowCustomizedBuiltInElements: { writable: !0, configurable: !1, enumerable: !0, value: !1 },
          }),
        ),
        K = null,
        H = null,
        q = Object.seal(
          mJ(null, {
            tagCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
            attributeCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
          }),
        ),
        X = !0,
        Y = !0,
        Q = !1,
        ee = !0,
        et = !1,
        er = !0,
        en = !1,
        ei = !1,
        ea = null,
        eo = null,
        es = !1,
        eu = !1,
        el = !1,
        ed = !1,
        ec = !0,
        ef = !1,
        em = 'user-content-',
        ep = !0,
        eg = !1,
        ev = {},
        eh = null,
        ey = po({}, [
          'annotation-xml',
          'audio',
          'colgroup',
          'desc',
          'foreignobject',
          'head',
          'iframe',
          'math',
          'mi',
          'mn',
          'mo',
          'ms',
          'mtext',
          'noembed',
          'noframes',
          'noscript',
          'plaintext',
          'script',
          'selectedcontent',
          'style',
          'svg',
          'template',
          'thead',
          'title',
          'video',
          'xmp',
        ]),
        eb = null,
        e$ = po({}, ['audio', 'video', 'img', 'source', 'image', 'track']),
        e_ = null,
        ex = po({}, [
          'alt',
          'class',
          'for',
          'id',
          'label',
          'name',
          'pattern',
          'placeholder',
          'role',
          'summary',
          'title',
          'value',
          'style',
          'xmlns',
        ]),
        ew = 'http://www.w3.org/1998/Math/MathML',
        ek = 'http://www.w3.org/2000/svg',
        eI = 'http://www.w3.org/1999/xhtml',
        eS = eI,
        eO = !1,
        eN = null,
        eA = po({}, [ew, ek, eI], m4),
        eE = mF(['mi', 'mo', 'mn', 'ms', 'mtext']),
        eT = po({}, eE),
        eD = mF(['annotation-xml']),
        eP = po({}, eD),
        ez = po({}, ['title', 'style', 'font', 'a', 'script']),
        eU = null,
        eR = ['application/xhtml+xml', 'text/html'],
        ej = null,
        eC = null,
        eZ = o.createElement('form'),
        eL = function (t) {
          return t instanceof RegExp || t instanceof Function;
        },
        eM = function () {
          let t = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : {};
          if (eC && eC === t) return;
          ((t && 'object' == typeof t) || (t = {}),
            (t = ps(t)),
            (ej =
              'application/xhtml+xml' ===
              (eU = -1 === eR.indexOf(t.PARSER_MEDIA_TYPE) ? 'text/html' : t.PARSER_MEDIA_TYPE)
                ? m4
                : m1),
            (F = pZ(t, 'ALLOWED_TAGS', V, { transform: ej })),
            (J = pZ(t, 'ALLOWED_ATTR', W, { transform: ej })),
            (eN = pZ(t, 'ALLOWED_NAMESPACES', eA, { transform: m4 })),
            (e_ = pZ(t, 'ADD_URI_SAFE_ATTR', ex, { transform: ej, base: ex })),
            (eb = pZ(t, 'ADD_DATA_URI_TAGS', e$, { transform: ej, base: e$ })),
            (eh = pZ(t, 'FORBID_CONTENTS', ey, { transform: ej })),
            (K = pZ(t, 'FORBID_TAGS', ps({}), { transform: ej })),
            (H = pZ(t, 'FORBID_ATTR', ps({}), { transform: ej })),
            (ev =
              !!pt(t, 'USE_PROFILES') &&
              (t.USE_PROFILES && 'object' == typeof t.USE_PROFILES ? ps(t.USE_PROFILES) : t.USE_PROFILES)),
            (X = !1 !== t.ALLOW_ARIA_ATTR),
            (Y = !1 !== t.ALLOW_DATA_ATTR),
            (Q = t.ALLOW_UNKNOWN_PROTOCOLS || !1),
            (ee = !1 !== t.ALLOW_SELF_CLOSE_IN_ATTR),
            (et = t.SAFE_FOR_TEMPLATES || !1),
            (er = !1 !== t.SAFE_FOR_XML),
            (en = t.WHOLE_DOCUMENT || !1),
            (eu = t.RETURN_DOM || !1),
            (el = t.RETURN_DOM_FRAGMENT || !1),
            (ed = t.RETURN_TRUSTED_TYPE || !1),
            (es = t.FORCE_BODY || !1),
            (ec = !1 !== t.SANITIZE_DOM),
            (ef = t.SANITIZE_NAMED_PROPS || !1),
            (ep = !1 !== t.KEEP_CONTENT),
            (eg = t.IN_PLACE || !1),
            (B = !(function (t) {
              try {
                return (pn(t, ''), !0);
              } catch (t) {
                return !1;
              }
            })(t.ALLOWED_URI_REGEXP)
              ? pI
              : t.ALLOWED_URI_REGEXP),
            (eS = 'string' == typeof t.NAMESPACE ? t.NAMESPACE : eI),
            (eT = pL(t, 'MATHML_TEXT_INTEGRATION_POINTS', () => po({}, eE))),
            (eP = pL(t, 'HTML_INTEGRATION_POINTS', () => po({}, eD))));
          let i = pL(t, 'CUSTOM_ELEMENT_HANDLING', () => mJ(null));
          if (
            ((G = mJ(null)),
            pt(i, 'tagNameCheck') && eL(i.tagNameCheck) && (G.tagNameCheck = i.tagNameCheck),
            pt(i, 'attributeNameCheck') &&
              eL(i.attributeNameCheck) &&
              (G.attributeNameCheck = i.attributeNameCheck),
            pt(i, 'allowCustomizedBuiltInElements') &&
              'boolean' == typeof i.allowCustomizedBuiltInElements &&
              (G.allowCustomizedBuiltInElements = i.allowCustomizedBuiltInElements),
            mV(G),
            et && (Y = !1),
            el && (eu = !0),
            ev &&
              ((F = po({}, pg)),
              (J = mJ(null)),
              !0 === ev.html && (po(F, pl), po(J, pv)),
              !0 === ev.svg && (po(F, pd), po(J, ph), po(J, pb)),
              !0 === ev.svgFilters && (po(F, pc), po(J, ph), po(J, pb)),
              !0 === ev.mathMl && (po(F, pm), po(J, py), po(J, pb))),
            (q.tagCheck = null),
            (q.attributeCheck = null),
            pt(t, 'ADD_TAGS') &&
              ('function' == typeof t.ADD_TAGS
                ? (q.tagCheck = t.ADD_TAGS)
                : m0(t.ADD_TAGS) && (F === V && (F = ps(F)), po(F, t.ADD_TAGS, ej))),
            pt(t, 'ADD_ATTR') &&
              ('function' == typeof t.ADD_ATTR
                ? (q.attributeCheck = t.ADD_ATTR)
                : m0(t.ADD_ATTR) && (J === W && (J = ps(J)), po(J, t.ADD_ATTR, ej))),
            pt(t, 'ADD_FORBID_CONTENTS') &&
              m0(t.ADD_FORBID_CONTENTS) &&
              (eh === ey && (eh = ps(eh)), po(eh, t.ADD_FORBID_CONTENTS, ej)),
            ep && (F['#text'] = !0),
            en && po(F, ['html', 'head', 'body']),
            F.table && (po(F, ['tbody']), delete K.tbody),
            t.TRUSTED_TYPES_POLICY)
          ) {
            if ('function' != typeof t.TRUSTED_TYPES_POLICY.createHTML)
              throw pi('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');
            if ('function' != typeof t.TRUSTED_TYPES_POLICY.createScriptURL)
              throw pi('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');
            let n = r;
            r = t.TRUSTED_TYPES_POLICY;
            try {
              A = P('');
            } catch (t) {
              throw ((r = n), t);
            }
          } else
            null === t.TRUSTED_TYPES_POLICY
              ? ((r = void 0), (A = ''))
              : (void 0 === r && (E || ((n = pj(p, u)), (E = !0)), (r = n)),
                r && 'string' == typeof A && (A = P('')));
          (mF && mF(t), (eC = t));
        },
        eB = po({}, [...pd, ...pc, ...pf]),
        eF = po({}, [...pm, ...pp]),
        eV = function (t) {
          var r, n, i;
          let a = _(t);
          (a && a.tagName) || (a = { namespaceURI: eS, tagName: 'template' });
          let o = m1(t.tagName),
            s = m1(a.tagName);
          return (
            !!eN[t.namespaceURI] &&
            (t.namespaceURI === ek
              ? (r = a).namespaceURI === eI
                ? 'svg' === o
                : r.namespaceURI === ew
                  ? 'svg' === o && ('annotation-xml' === s || eT[s])
                  : !!eB[o]
              : t.namespaceURI === ew
                ? (n = a).namespaceURI === eI
                  ? 'math' === o
                  : n.namespaceURI === ek
                    ? 'math' === o && eP[s]
                    : !!eF[o]
                : t.namespaceURI === eI
                  ? ((i = a).namespaceURI !== ek || !!eP[s]) &&
                    (i.namespaceURI !== ew || !!eT[s]) &&
                    !eF[o] &&
                    (ez[o] || !eB[o])
                  : 'application/xhtml+xml' === eU && !!eN[t.namespaceURI])
          );
        },
        eJ = function (t) {
          mY(a.removed, { element: t });
          try {
            _(t).removeChild(t);
          } catch (r) {
            if ((h(t), !_(t)))
              throw pi(
                'a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place',
              );
          }
        },
        eW = function (t, r, n) {
          try {
            y(t, r);
          } catch (r) {
            try {
              t.removeAttribute(n);
            } catch (t) {}
          }
        },
        eG = function (t) {
          eq(t);
          let r = $(t);
          if (r) {
            let t = [];
            (mH(r, (r) => {
              mY(t, r);
            }),
              mH(t, (t) => {
                try {
                  h(t);
                } catch (t) {}
              }));
          }
          let n = w(t);
          if (n)
            for (let r = n.length - 1; r >= 0; --r) {
              let i = n[r],
                a = i && i.name;
              'string' == typeof a && eW(t, i, a);
            }
        },
        eK = function (t, r, n) {
          if (!n)
            try {
              n = r.getAttributeNode(t);
            } catch (t) {
              n = null;
            }
          mY(a.removed, { attribute: n || null, from: r });
          try {
            n ? y(r, n) : r.removeAttribute(t);
          } catch (n) {
            try {
              r.removeAttribute(t);
            } catch (t) {}
          }
          if ('is' === t)
            if (eu || el)
              try {
                eJ(r);
              } catch (t) {}
            else
              try {
                r.setAttribute(t, '');
              } catch (t) {}
        },
        eH = function (t) {
          let r = w(t);
          if (r)
            for (let n = r.length - 1; n >= 0; --n) {
              let i = r[n],
                a = i && i.name;
              'string' != typeof a || J[ej(a)] || eW(t, i, a);
            }
        },
        eq = function (t) {
          let r = [t];
          for (; r.length > 0;) {
            let t = r.pop();
            1 === O(t) && eH(t);
            let n = $(t);
            if (n) for (let t = n.length - 1; t >= 0; --t) r.push(n[t]);
          }
        },
        eX = function (t, r) {
          return !!er && ('patchsrc' === t || ('for' === t && 'label' !== r && 'output' !== r));
        },
        eY = function (t) {
          if (!er) return;
          let r = [t];
          for (; r.length > 0;) {
            let t = r.pop(),
              n = O(t);
            if (7 === n || (8 === n && pn(pT, t.data))) {
              try {
                h(t);
              } catch (t) {}
              continue;
            }
            if (1 === n) {
              let r = ej(N(t));
              try {
                (t.hasAttribute && t.hasAttribute('patchsrc') && t.removeAttribute('patchsrc'),
                  t.hasAttribute && t.hasAttribute('for') && eX('for', r) && t.removeAttribute('for'));
              } catch (t) {}
            }
            let i = $(t);
            if (i) for (let t = i.length - 1; t >= 0; --t) r.push(i[t]);
          }
        },
        eQ = function (t) {
          let n = null,
            i = null;
          if (es) t = '<remove></remove>' + t;
          else {
            let r = m6(t, /^[\r\n\t ]+/);
            i = r && r[0];
          }
          'application/xhtml+xml' === eU &&
            eS === eI &&
            (t = '<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' + t + '</body></html>');
          let a = r ? P(t) : t;
          if (eS === eI)
            try {
              n = new m().parseFromString(a, eU);
            } catch (t) {}
          if (!n || !n.documentElement) {
            n = R.createDocument(eS, 'template', null);
            try {
              n.documentElement.innerHTML = eO ? A : a;
            } catch (t) {}
          }
          let s = n.body || n.documentElement;
          return (t && i && s.insertBefore(o.createTextNode(i), s.childNodes[0] || null), eS === eI)
            ? Z.call(n, en ? 'html' : 'body')[0]
            : en
              ? n.documentElement
              : s;
        },
        e0 = function (t) {
          let r = S ? S(t) : t.ownerDocument;
          return j.call(
            r || t,
            t,
            f.SHOW_ELEMENT |
              f.SHOW_COMMENT |
              f.SHOW_TEXT |
              f.SHOW_PROCESSING_INSTRUCTION |
              f.SHOW_CDATA_SECTION,
            null,
          );
        },
        e1 = function (t) {
          return ((t = m2(t, p$, ' ')), (t = m2(t, p_, ' ')), (t = m2(t, px, ' ')));
        },
        e4 = function (t) {
          var r;
          t.normalize();
          let n = S ? S(t) : t.ownerDocument,
            i = j.call(
              n || t,
              t,
              f.SHOW_TEXT | f.SHOW_COMMENT | f.SHOW_CDATA_SECTION | f.SHOW_PROCESSING_INSTRUCTION,
              null,
            ),
            a = i.nextNode();
          for (; a;) ((a.data = e1(a.data)), (a = i.nextNode()));
          let o = null == (r = t.querySelectorAll) ? void 0 : r.call(t, 'template');
          o &&
            mH(o, (t) => {
              e2(t.content) && e4(t.content);
            });
        },
        e6 = function (t) {
          let r = I ? I(t) : null;
          return (
            'string' == typeof r &&
            'form' === ej(r) &&
            ('string' != typeof t.nodeName ||
              'string' != typeof t.textContent ||
              'function' != typeof t.removeChild ||
              t.attributes !== w(t) ||
              'function' != typeof t.removeAttribute ||
              'function' != typeof t.removeAttributeNode ||
              'function' != typeof t.getAttributeNode ||
              'function' != typeof t.setAttribute ||
              'string' != typeof t.namespaceURI ||
              'function' != typeof t.insertBefore ||
              'function' != typeof t.hasChildNodes ||
              t.nodeType !== k(t) ||
              t.childNodes !== $(t))
          );
        },
        e2 = function (t) {
          if (!k || 'object' != typeof t || null === t) return !1;
          try {
            return 11 === k(t);
          } catch (t) {
            return !1;
          }
        },
        e9 = function (t) {
          if (!k || 'object' != typeof t || null === t) return !1;
          try {
            return 'number' == typeof k(t);
          } catch (t) {
            return !1;
          }
        };
      function e3(t, r, n) {
        0 !== t.length &&
          mH(t, (t) => {
            t.call(a, r, n, eC);
          });
      }
      let e5 = function (t, r) {
          if (t instanceof RegExp) return pn(t, r);
          if (t instanceof Function) {
            for (var n = arguments.length, i = Array(n > 2 ? n - 2 : 0), a = 2; a < n; a++)
              i[a - 2] = arguments[a];
            return !!t(r, ...i);
          }
          return !1;
        },
        e7 = function (t, r, n) {
          if (!K[r] && ti(r) && e5(G.tagNameCheck, r)) return !1;
          if (ep && !eh[r]) {
            let r = _(t),
              i = $(t);
            if (i && r) {
              let a = i.length;
              for (let o = a - 1; o >= 0; --o) {
                let a = t === n ? v(i[o], !0) : i[o];
                r.insertBefore(a, b(t));
              }
            }
          }
          return (eJ(t), !0);
        },
        e8 = function (t, r, n, i) {
          return 0 === t.length ? r : r === n || r === i ? ps(r) : r;
        },
        te = function (t, r) {
          return t !== r && null === _(t) && (eg && eq(t), !0);
        },
        tt = function (t, r) {
          if ((e3(M.beforeSanitizeElements, t, null), te(t, r))) return !0;
          if (e6(t)) return (eJ(t), !0);
          let n = ej(N(t));
          if (
            ((F = e8(M.uponSanitizeElement, F, V, ea)),
            e3(M.uponSanitizeElement, t, { tagName: n, allowedTags: F }),
            te(t, r))
          )
            return !0;
          if (
            (er &&
              t.hasChildNodes() &&
              !e9(t.firstElementChild) &&
              pn(pE, t.textContent) &&
              pn(pE, t.innerHTML)) ||
            (er &&
              t.namespaceURI === eI &&
              pU[n] &&
              (e9(t.firstElementChild) || ('string' == typeof t.textContent && pn(pR[n], t.textContent)))) ||
            7 === t.nodeType ||
            (er && 8 === t.nodeType && pn(pT, t.data))
          )
            return (eJ(t), !0);
          if (K[n] || (!(q.tagCheck instanceof Function && q.tagCheck(n)) && !F[n])) {
            let i = e7(t, n, r);
            return !!(!1 === i && (e3(M.afterSanitizeElements, t, null), te(t, r))) || i;
          }
          if (
            (1 === O(t) && !eV(t)) ||
            (('noscript' === n || 'noembed' === n || 'noframes' === n) && pn(pD, t.innerHTML))
          )
            return (eJ(t), !0);
          if (et && 3 === t.nodeType) {
            let r = e1(t.textContent);
            t.textContent !== r && (mY(a.removed, { element: t.cloneNode() }), (t.textContent = r));
          }
          return (e3(M.afterSanitizeElements, t, null), te(t, r));
        },
        tr = function (t, r, n) {
          if (H[r] || eX(r, t) || (ec && ('id' === r || 'name' === r) && (n in o || n in eZ))) return !1;
          let i = J[r] || (q.attributeCheck instanceof Function && q.attributeCheck(r, t));
          return (
            !!((Y && pn(pw, r)) || (X && pn(pk, r))) ||
            (i
              ? !(
                  !(e_[r] || pn(B, m2(n, pO, ''))) &&
                  (('src' !== r && 'xlink:href' !== r && 'href' !== r) ||
                    'script' === t ||
                    0 !== m9(n, 'data:') ||
                    !eb[t]) &&
                  (!Q || pn(pS, m2(n, pO, '')))
                ) || !n
              : (ti(t) && e5(G.tagNameCheck, t) && e5(G.attributeNameCheck, r, t)) ||
                ('is' === r && G.allowCustomizedBuiltInElements && e5(G.tagNameCheck, n)))
          );
        },
        tn = po({}, [
          'annotation-xml',
          'color-profile',
          'font-face',
          'font-face-format',
          'font-face-name',
          'font-face-src',
          'font-face-uri',
          'missing-glyph',
        ]),
        ti = function (t) {
          return !tn[m1(t)] && pn(pA, t);
        },
        ta = function (t, n, i, a) {
          if (r && 'object' == typeof p && 'function' == typeof p.getAttributeType && !i)
            switch (p.getAttributeType(t, n)) {
              case 'TrustedHTML':
                return P(a);
              case 'TrustedScriptURL':
                return z(a);
            }
          return a;
        },
        to = function (t, r, n, i) {
          try {
            if ((n ? t.setAttributeNS(n, r, i) : t.setAttribute(r, i), e6(t))) return (eJ(t), !1);
            return !0;
          } catch (n) {
            return (eK(r, t), !1);
          }
        },
        ts = function (t, r) {
          if ((e3(M.beforeSanitizeAttributes, t, null), te(t, r))) return;
          let n = t.attributes;
          if (!n || e6(t)) return;
          let i = {
              attrName: '',
              attrValue: '',
              keepAttr: !0,
              allowedAttributes: (J = e8(M.uponSanitizeAttribute, J, W, eo)),
              forceKeepAttr: void 0,
            },
            o = n.length,
            s = ej(t.nodeName);
          for (; o--;) {
            let r = n[o],
              u = r.name,
              l = r.namespaceURI,
              d = r.value,
              c = ej(u),
              f = 'value' === u ? d : m3(d),
              m = !1;
            if (
              ((i.attrName = c),
              (i.attrValue = f),
              (i.keepAttr = !0),
              (i.forceKeepAttr = void 0),
              e3(M.uponSanitizeAttribute, t, i),
              (f = i.attrValue),
              ef && ('id' === c || 'name' === c) && 0 !== m9(f, em) && (eK(u, t, r), (f = em + f), (m = !0)),
              (er &&
                pn(
                  /((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i,
                  f,
                )) ||
                ('attributename' === c && m6(f, 'href')))
            ) {
              eK(u, t, r);
              continue;
            }
            if (!i.forceKeepAttr) {
              if (!i.keepAttr || (!ee && pn(pP, f)) || (et && (f = e1(f)), !tr(s, c, f))) {
                eK(u, t, r);
                continue;
              }
              (f = ta(s, c, l, f)) !== d && to(t, u, l, f) && m && mX(a.removed);
            }
          }
          (e3(M.afterSanitizeAttributes, t, null), te(t, r));
        },
        tu = function (t) {
          let r = null,
            n = e0(t);
          for (e3(M.beforeSanitizeShadowDOM, t, null); (r = n.nextNode());)
            if (
              (e3(M.uponSanitizeShadowNode, r, null),
              tt(r, t),
              ts(r, t),
              e2(r.content) && tu(r.content),
              1 === O(r))
            ) {
              let t = x(r);
              e2(t) && (tl(t), tu(t));
            }
          e3(M.afterSanitizeShadowDOM, t, null);
        },
        tl = function (t) {
          let r = [{ node: t, shadow: null }];
          for (; r.length > 0;) {
            let t = r.pop();
            if (t.shadow) {
              tu(t.shadow);
              continue;
            }
            let n = t.node,
              i = 1 === O(n),
              a = $(n);
            if (a) for (let t = a.length - 1; t >= 0; --t) r.push({ node: a[t], shadow: null });
            if (i) {
              let t = I ? I(n) : null;
              if ('string' == typeof t && 'template' === ej(t)) {
                let t = n.content;
                e2(t) && r.push({ node: t, shadow: null });
              }
            }
            if (i) {
              let t = x(n);
              e2(t) && r.push({ node: null, shadow: t }, { node: t, shadow: null });
            }
          }
        };
      return (
        (a.sanitize = function (t) {
          let n = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : {},
            i = null,
            o = null,
            u = null,
            l = null;
          if (
            ((eO = !t) && (t = '<!-->'),
            'string' != typeof t &&
              !e9(t) &&
              'string' !=
                typeof (t = (function (t) {
                  switch (typeof t) {
                    case 'string':
                      return t;
                    case 'number':
                      return m5(t);
                    case 'boolean':
                      return m7(t);
                    case 'bigint':
                      return m8 ? m8(t) : '0';
                    case 'symbol':
                      return pe ? pe(t) : 'Symbol()';
                    case 'undefined':
                    default:
                      return pr(t);
                    case 'function':
                    case 'object': {
                      if (null === t) return pr(t);
                      let r = pu(t, 'toString');
                      if ('function' == typeof r) {
                        let n = r(t);
                        return 'string' == typeof n ? n : pr(n);
                      }
                      return pr(t);
                    }
                  }
                })(t)))
          )
            throw pi('dirty is not a string, aborting');
          if (!a.isSupported) return t;
          (ei ? ((F = ea), (J = eo)) : eM(n),
            (M.uponSanitizeElement.length > 0 || M.uponSanitizeAttribute.length > 0) && (F = ps(F)),
            M.uponSanitizeAttribute.length > 0 && (J = ps(J)),
            (a.removed = []));
          let d = eg && 'string' != typeof t && e9(t);
          if (d) {
            eY(t);
            let r = N(t);
            if ('string' == typeof r) {
              let n = ej(r);
              if (!F[n] || K[n]) throw (eG(t), pi('root node is forbidden and cannot be sanitized in-place'));
            }
            if (e6(t)) throw (eG(t), pi('root node is clobbered and cannot be sanitized in-place'));
            try {
              tl(t);
            } catch (r) {
              throw (eG(t), r);
            }
          } else if (e9(t))
            ((1 === (o = (i = eQ('<!---->')).ownerDocument.importNode(t, !0)).nodeType &&
              'BODY' === o.nodeName) ||
            'HTML' === o.nodeName
              ? (i = o)
              : i.appendChild(o),
              tl(i));
          else {
            if (!eu && !et && !en && -1 === t.indexOf('<')) return r && ed ? P(t) : t;
            if (!(i = eQ(t))) return eu ? null : ed ? A : '';
          }
          i && es && eJ(i.firstChild);
          let c = d ? t : i;
          try {
            let t = e0(c);
            for (; (u = t.nextNode());) (tt(u, c), ts(u, c), e2(u.content) && tu(u.content));
          } catch (r) {
            throw (
              d &&
                (eG(t),
                mH(a.removed, (t) => {
                  t.element && eq(t.element);
                })),
              r
            );
          }
          if (d) {
            let r = !1;
            if (
              (mH(a.removed, (n) => {
                n.element && (n.element === t && (r = !0), eq(n.element));
              }),
              r)
            )
              throw pi(
                'a node selected for removal could not be safely returned; refusing to sanitize in place',
              );
            return (et && e4(t), t);
          }
          if (eu) {
            if ((et && e4(i), el))
              for (l = C.call(i.ownerDocument); i.firstChild;) l.appendChild(i.firstChild);
            else l = i;
            return ((J.shadowroot || J.shadowrootmode) && (l = L.call(s, l, !0)), l);
          }
          let f = en ? i.outerHTML : i.innerHTML;
          return (
            en &&
              F['!doctype'] &&
              i.ownerDocument &&
              i.ownerDocument.doctype &&
              i.ownerDocument.doctype.name &&
              pn(pN, i.ownerDocument.doctype.name) &&
              (f = '<!DOCTYPE ' + i.ownerDocument.doctype.name + '>\n' + f),
            et && (f = e1(f)),
            r && ed ? P(f) : f
          );
        }),
        (a.setConfig = function () {
          let t = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : {};
          (eM(t), (ei = !0), (ea = F), (eo = J));
        }),
        (a.clearConfig = function () {
          ((eC = null), (ei = !1), (ea = null), (eo = null), (r = n), (A = ''));
        }),
        (a.isValidAttribute = function (t, r, n) {
          return (eC || eM({}), tr(ej(t), ej(r), n));
        }),
        (a.addHook = function (t, r) {
          'function' != typeof r || (pt(M, t) && mY(M[t], r));
        }),
        (a.removeHook = function (t, r) {
          if (pt(M, t)) {
            if (void 0 !== r) {
              let n = mq(M[t], r);
              return -1 === n ? void 0 : mQ(M[t], n, 1)[0];
            }
            return mX(M[t]);
          }
        }),
        (a.removeHooks = function (t) {
          pt(M, t) && (M[t] = []);
        }),
        (a.removeAllHooks = function () {
          M = pC();
        }),
        a
      );
    })();
    let pB = [
        'script',
        'noscript',
        'form',
        'input',
        'button',
        'select',
        'option',
        'textarea',
        'iframe',
        'frame',
        'frameset',
        'object',
        'embed',
        'applet',
        'link',
        'meta',
        'base',
        'svg',
        'math',
        'template',
        'portal',
        'dialog',
        'audio',
        'video',
        'source',
        'track',
      ],
      pF = ['srcset', 'action', 'formaction', 'ping', 'autofocus', 'contenteditable', 'draggable'],
      pV = /^(?:https?:|mailto:|tel:|cid:|data:image\/(?:png|gif|jpe?g|webp);|#)/i,
      pJ =
        /^(?:(?:https?|mailto|tel|cid):|data:image\/(?:png|gif|jpe?g|webp);|[^a-z]|[a-z+.-]+(?:[^a-z+.:-]|$))/i,
      pW = /^https?:/i,
      pG = /url\(\s*(['"]?)(.*?)\1\s*\)/gi;
    var pK = t.i(24423);
    async function pH(t, r, n, i, a) {
      var o, s;
      let u, l;
      if (!a.sessionId) return new Response('Sign-in required', { status: 401 });
      try {
        u = await a.sessions.accessToken(a.sessionId, 'urn:nexus:mail', a.oidc);
      } catch (t) {
        if (t instanceof md) return new Response('Sign-in required', { status: 401 });
        throw t;
      }
      let d = await (a.fetch ?? fetch)(`${a.jmapUrl.replace(/\/+$/, '')}/jmap/`, {
        method: 'POST',
        headers: { authorization: `Bearer ${u}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'],
          methodCalls: [
            [
              'Email/get',
              {
                accountId: t,
                ids: [r],
                properties: ['bodyValues', 'htmlBody', 'textBody', 'attachments'],
                fetchHTMLBodyValues: !0,
                fetchTextBodyValues: !0,
                maxBodyValueBytes: 2097152,
              },
              'r',
            ],
          ],
        }),
      });
      if (!d.ok) return new Response('Message unavailable', { status: 502 });
      let c = await d.json(),
        f = c.methodResponses[0]?.[1].list?.[0];
      if (!f) return new Response('Message not found', { status: 404 });
      let m = f.htmlBody.find((t) => 'text/html' === t.type),
        p = f.textBody.find((t) => 'text/plain' === t.type),
        g = new Map(
          [...f.attachments, ...f.htmlBody]
            .filter((t) => t.cid && t.blobId)
            .map((r) => [
              String(r.cid).replace(/^<|>$/g, ''),
              `/jmap/download/${encodeURIComponent(t)}/${encodeURIComponent(String(r.blobId))}/${encodeURIComponent(r.name ?? 'inline')}?accept=${encodeURIComponent(r.type)}`,
            ]),
        ),
        v = '',
        h = 0;
      if (m?.partId && f.bodyValues[m.partId]) {
        let { window: t } = new pK.JSDOM(''),
          r = (function (t, r, n) {
            let i = pM(r),
              a = 0,
              o = 0,
              s = (t) =>
                t
                  .replace(/@import[^;]*;?/gi, '')
                  .replace(/expression\s*\(/gi, 'blocked(')
                  .replace(pG, (t, r, i) => {
                    if (/^data:image\//i.test(i)) return `url('${i}')`;
                    if (/^cid:/i.test(i)) {
                      let t = n.inline?.(i.slice(4));
                      return t ? `url('${t}')` : 'none';
                    }
                    if (pW.test(i)) {
                      if (n.allowRemote) return `url('${n.proxy(i)}')`;
                      a += 1;
                    }
                    return 'none';
                  });
            (i.addHook('uponSanitizeElement', (t, r) => {
              'style' === r.tagName && t.textContent && (t.textContent = s(t.textContent));
            }),
              i.addHook('afterSanitizeAttributes', (t) => {
                for (let r of ['href', 'src', 'background', 'poster', 'xlink:href']) {
                  let n = t.getAttribute(r);
                  null === n || pV.test(n.trim()) || t.removeAttribute(r);
                }
                let r = t.getAttribute('style');
                null !== r && t.setAttribute('style', s(r));
                let i = t.getAttribute('background');
                if (
                  (null !== i &&
                    pW.test(i) &&
                    (n.allowRemote
                      ? t.setAttribute('background', n.proxy(i))
                      : (t.removeAttribute('background'), (a += 1))),
                  'IMG' === t.tagName)
                ) {
                  let r,
                    i,
                    s,
                    u,
                    l = t.getAttribute('src') ?? '';
                  if (
                    ((r = t.getAttribute('width')),
                    (i = t.getAttribute('height')),
                    (s = (t.getAttribute('style') ?? '').replace(/\s/g, '').toLowerCase()),
                    (((u = (t) => null !== t && /^[01](px)?$/i.test(t.trim()))(r) && u(i)) ||
                      /(^|;)(width:[01]px;?height:[01]px|height:[01]px;?width:[01]px)/.test(s) ||
                      /display:none|visibility:hidden/.test(s)) &&
                      (pW.test(l) || '' === l))
                  ) {
                    (t.setAttribute('data-nexus-tracker', 'true'), (o += 1));
                    return;
                  }
                  if (/^cid:/i.test(l)) {
                    let r = n.inline?.(l.slice(4));
                    r ? t.setAttribute('src', r) : t.removeAttribute('src');
                  } else
                    pW.test(l) &&
                      (n.allowRemote
                        ? t.setAttribute('src', n.proxy(l))
                        : (t.setAttribute('data-nexus-blocked', 'true'),
                          t.setAttribute(
                            'src',
                            'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',
                          ),
                          (a += 1)));
                }
                'A' === t.tagName &&
                  t.hasAttribute('href') &&
                  (t.setAttribute('target', '_blank'), t.setAttribute('rel', 'noopener noreferrer'));
              }));
            let u = i.sanitize(t, {
              WHOLE_DOCUMENT: !1,
              FORBID_TAGS: pB,
              FORBID_ATTR: pF,
              ADD_TAGS: ['style'],
              ADD_ATTR: ['target', 'background', 'bgcolor', 'align', 'valign', 'cellpadding', 'cellspacing'],
              ALLOW_DATA_ATTR: !1,
              ALLOWED_URI_REGEXP: pJ,
              FORCE_BODY: !0,
              RETURN_DOM: !0,
            });
            for (let t of (i.removeAllHooks(), u.querySelectorAll('[data-nexus-tracker]'))) t.remove();
            return { html: u.innerHTML, blockedRemote: a, removedTrackers: o };
          })(f.bodyValues[m.partId]?.value ?? '', t, {
            allowRemote: n,
            proxy: (t) => `/api/image-proxy?url=${encodeURIComponent(t)}`,
            inline: (t) => g.get(t),
          });
        (t.close(), (v = r.html), (h = r.blockedRemote));
      } else {
        let t;
        p?.partId &&
          ((t = (f.bodyValues[p.partId]?.value ?? '')
            .replace(/[&<>"']/g, (t) => `&#${t.charCodeAt(0)};`)
            .replace(/\bhttps?:\/\/[^\s<]+/g, (t) => `<a href="${t}">${t}</a>`)),
          (v = `<div style="white-space:pre-wrap">${t}</div>`));
      }
      let y = `default-src 'none'; img-src data: blob: ${a.publicOrigin}; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'; frame-ancestors 'self'; sandbox allow-popups allow-popups-to-escape-sandbox`;
      return new Response(
        ((o = v),
        (s = a.publicOrigin),
        (l = `default-src 'none'; img-src data: blob: ${s}; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'`),
        `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${l}"><meta name="color-scheme" content="${i}"><meta name="referrer" content="no-referrer"><style>html,body{margin:0;padding:0;overflow-wrap:anywhere}body{padding:16px;font:15px/1.5 Figtree,system-ui,sans-serif}img{max-width:100%;height:auto}</style></head><body>${o}</body></html>`),
        {
          status: 200,
          headers: {
            ...{
              'content-type': 'text/html; charset=utf-8',
              'content-security-policy': y,
              'x-content-type-options': 'nosniff',
              'referrer-policy': 'no-referrer',
              'cache-control': 'private, no-store',
            },
            'x-nexus-blocked-remote': String(h),
          },
        },
      );
    }
    var pq = t.i(41612),
      ma = ma;
    let pX = ma.object({
        PUBLIC_URL: ma.url(),
        ACCOUNTS_ISSUER: ma.url(),
        OIDC_CLIENT_ID: ma.string().min(1).default('nexus-webmail'),
        JMAP_URL: ma.url(),
        VALKEY_URL: ma.url(),
        SESSION_KEY: ma
          .string()
          .refine((t) => 32 === Buffer.from(t, 'base64').length, 'must be 32 bytes, base64 encoded'),
        SESSION_TTL_DAYS: ma.coerce.number().int().min(1).max(90).default(14),
      }),
      pY = null,
      pQ = null;
    function p0() {
      if (pQ) return pQ;
      let t = (function (t = process.env) {
          return (pY ??= pX.parse(t));
        })(),
        r = Buffer.from(t.SESSION_KEY, 'base64'),
        n = new mc(new pq.Redis(t.VALKEY_URL, { maxRetriesPerRequest: 3 }), r, 86400 * t.SESSION_TTL_DAYS);
      return (pQ = {
        auth: {
          oidc: new ml(t.ACCOUNTS_ISSUER, t.OIDC_CLIENT_ID),
          sessions: n,
          key: r,
          publicUrl: t.PUBLIC_URL,
          resources: ['urn:nexus:mail', 'urn:nexus:accounts'],
        },
        jmapUrl: t.JMAP_URL,
        publicOrigin: new URL(t.PUBLIC_URL).origin,
      });
    }
    let p1 = {
        async login(t) {
          let r = await mh(p0().auth, new URL(t.url).searchParams.get('returnTo'));
          return m_(r.location, [mp(r.cookie)]);
        },
        async callback(t) {
          let { auth: r } = p0(),
            n = r.publicUrl.replace(/\/+$/, '');
          try {
            let { sessionId: i, returnTo: a } = await my(r, new URL(t.url), mg(t.headers.get('cookie'), mm));
            return m_(`${n}${a}`, [mp({ name: mf, value: i, maxAgeSeconds: r.sessions.ttl }), mx(mm)]);
          } catch (t) {
            if (!(t instanceof mu)) throw t;
            return m_(`${n}/signed-out?reason=${encodeURIComponent(t.code)}`, [mx(mm)]);
          }
        },
        async signOut(t) {
          let { auth: r, publicOrigin: n } = p0();
          if (m$(t, n)) return new Response(null, { status: 403 });
          let i = await mb(r, mg(t.headers.get('cookie'), mf));
          return Response.json(
            { location: i },
            { headers: { 'set-cookie': mx(mf), 'cache-control': 'no-store' } },
          );
        },
        async me(t) {
          let r = await p0().auth.sessions.get(mg(t.headers.get('cookie'), mf));
          return r
            ? Response.json(
                { signedIn: !0, subject: r.subject, email: r.email, name: r.name },
                { headers: { 'cache-control': 'no-store' } },
              )
            : Response.json({ signedIn: !1 }, { status: 401, headers: { 'cache-control': 'no-store' } });
        },
      },
      p4 = p1.login,
      p6 = p1.callback,
      p2 = p1.signOut,
      p9 = p1.me;
    async function p3(t) {
      let { auth: r } = p0();
      return (await r.sessions.get(mg(t.headers.get('cookie'), mf)))
        ? mA(new URL(t.url).searchParams.get('url'))
        : new Response(null, { status: 401 });
    }
    t.s(
      [
        'callback',
        0,
        p6,
        'imageProxy',
        0,
        p3,
        'jmap',
        0,
        function (t) {
          let { auth: r, jmapUrl: n, publicOrigin: i, fetch: a } = p0();
          return mz(t, {
            sessions: r.sessions,
            oidc: r.oidc,
            jmapUrl: n,
            publicOrigin: i,
            sessionId: mg(t.headers.get('cookie'), mf),
            ...(a ? { fetch: a } : {}),
          });
        },
        'login',
        0,
        p4,
        'me',
        0,
        p9,
        'render',
        0,
        function (t) {
          let { auth: r, jmapUrl: n, publicOrigin: i, fetch: a } = p0(),
            o = new URL(t.url).searchParams;
          return pH(
            o.get('account') ?? '',
            o.get('email') ?? '',
            '1' === o.get('remote'),
            'dark' === o.get('theme') ? 'dark' : 'light',
            {
              sessions: r.sessions,
              oidc: r.oidc,
              jmapUrl: n,
              publicOrigin: i,
              sessionId: mg(t.headers.get('cookie'), mf),
              ...(a ? { fetch: a } : {}),
            },
          );
        },
        'signOut',
        0,
        p2,
      ],
      49510,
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
        RequestCookies: () => v,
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
          priority: v,
        } = Object.fromEntries(i.map(([t, r]) => [t.toLowerCase().replace(/-/g, ''), r]));
      {
        var h,
          y,
          b = {
            name: r,
            value: decodeURIComponent(n),
            domain: a,
            ...(o && { expires: new Date(o) }),
            ...(s && { httpOnly: !0 }),
            ...('string' == typeof u && { maxAge: Number(u) }),
            path: l,
            ...(d && { sameSite: p.includes((h = (h = d).toLowerCase())) ? h : void 0 }),
            ...(c && { secure: !0 }),
            ...(v && { priority: g.includes((y = (y = v).toLowerCase())) ? y : void 0 }),
            ...(m && { partitioned: !0 }),
          };
        let t = {};
        for (let r in b) b[r] && (t[r] = b[r]);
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
      g = ['low', 'medium', 'high'],
      v = class {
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
        g,
        v,
        h,
        y,
        b,
        $,
        _,
        x,
        w,
        k = {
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
        I = {};
      function S(t) {
        var r = I[t];
        if (void 0 !== r) return r.exports;
        var n = (I[t] = { exports: {} }),
          i = !0;
        try {
          (k[t].call(n.exports, n, n.exports, S), (i = !1));
        } finally {
          i && delete I[t];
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
        (g = S(779)),
        Object.defineProperty(O, 'ProxyTracer', {
          enumerable: !0,
          get: function () {
            return g.ProxyTracer;
          },
        }),
        (v = S(498)),
        Object.defineProperty(O, 'ProxyTracerProvider', {
          enumerable: !0,
          get: function () {
            return v.ProxyTracerProvider;
          },
        }),
        (h = S(312)),
        Object.defineProperty(O, 'SamplingDecision', {
          enumerable: !0,
          get: function () {
            return h.SamplingDecision;
          },
        }),
        (y = S(613)),
        Object.defineProperty(O, 'SpanKind', {
          enumerable: !0,
          get: function () {
            return y.SpanKind;
          },
        }),
        (b = S(854)),
        Object.defineProperty(O, 'SpanStatusCode', {
          enumerable: !0,
          get: function () {
            return b.SpanStatusCode;
          },
        }),
        ($ = S(731)),
        Object.defineProperty(O, 'TraceFlags', {
          enumerable: !0,
          get: function () {
            return $.TraceFlags;
          },
        }),
        (_ = S(87)),
        Object.defineProperty(O, 'createTraceState', {
          enumerable: !0,
          get: function () {
            return _.createTraceState;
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
      g,
      v,
      h,
      y,
      b,
      $,
      _,
      x,
      w,
      k,
      I =
        (((x = {}).PAGES = 'PAGES'),
        (x.PAGES_API = 'PAGES_API'),
        (x.APP_PAGE = 'APP_PAGE'),
        (x.APP_ROUTE = 'APP_ROUTE'),
        (x.IMAGE = 'IMAGE'),
        x);
    t.s(['RouteKind', 0, I], 8692);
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
      A =
        (((u = A || {}).compression = 'NextNodeServer.compression'),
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
      E = (((l = E || {}).startServer = 'startServer.startServer'), l),
      T =
        (((d = T || {}).getServerSideProps = 'Render.getServerSideProps'),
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
      P = (((f = P || {}).executeRoute = 'Router.executeRoute'), f),
      z = (((m = z || {}).runHandler = 'Node.runHandler'), m),
      U = (((p = U || {}).runHandler = 'AppRouteRouteHandlers.runHandler'), p),
      R =
        (((g = R || {}).generateMetadata = 'ResolveMetadata.generateMetadata'),
        (g.generateViewport = 'ResolveMetadata.generateViewport'),
        g),
      j = (((v = j || {}).execute = 'Middleware.execute'), v);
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
        A,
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
    let { context: B, propagation: F, trace: V, SpanStatusCode: J, SpanKind: W, ROOT_CONTEXT: G } = r;
    class K extends Error {
      constructor(t, r) {
        (super(), (this.bubble = t), (this.result = r));
      }
    }
    let H = (t, r) => {
        ('object' == typeof r && null !== r && r instanceof K && r.bubble
          ? t.setAttribute('next.bubble', !0)
          : (r && (t.recordException(r), t.setAttribute('error.type', r.name)),
            t.setStatus({ code: J.ERROR, message: null == r ? void 0 : r.message })),
          t.end());
      },
      q = new Map(),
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
            return V.getTracer('next.js', '0.0.1');
          }
          isOpenTelemetryEnabled() {
            var t, r;
            let n = V.getSpan(B.active());
            if (null == n ? void 0 : n.isRecording()) return !0;
            let i = V.getTracerProvider();
            return (
              !('getDelegate' in i) ||
              (null == i.getDelegate || null == (r = i.getDelegate.call(i)) || null == (t = r.constructor)
                ? void 0
                : t.name) !== 'NoopTracerProvider'
            );
          }
          getContext() {
            return B;
          }
          getTracePropagationData() {
            let t = B.active(),
              r = [];
            return (F.inject(t, r, Q), r);
          }
          getActiveScopeSpan() {
            let t = M(),
              r = null == t ? void 0 : t.getActiveLocalSpan();
            return r && (null == t ? void 0 : t.isOpenTelemetryIsolatedSpan(r)) ? r : V.getSpan(B.active());
          }
          runWithDetachedContext(t) {
            return L || this.isOpenTelemetryEnabled() ? B.with(G, t) : t();
          }
          withPropagatedContext(t, r, n, i = !1) {
            let a = B.active();
            if (!L && !this.isOpenTelemetryEnabled() && !V.getSpanContext(a)) return r();
            if (i) {
              let i = F.extract(G, t, n);
              if (V.getSpanContext(i)) return B.with(i, r);
              let o = F.extract(a, t, n);
              return B.with(o, r);
            }
            if (V.getSpanContext(a)) return r();
            let o = F.extract(a, t, n);
            return B.with(o, r);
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
            let p = f ? B.active() : this.getSpanContext(c);
            p || (p = (null == B ? void 0 : B.active()) ?? G);
            let g = p.getValue(X),
              v = 'number' != typeof g || !q.has(g),
              h = Y++;
            return (
              (l.attributes = {
                'next.span_category': 'nextjs',
                'next.span_name': d,
                'next.span_type': r,
                ...l.attributes,
              }),
              B.with(p.setValue(X, h), () =>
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
                        q.delete(h),
                        n &&
                          performance.measure(
                            `${L}:next-${(r.split('.').pop() || '').replace(/[A-Z]/g, (t) => '-' + t.toLowerCase())}`,
                            { start: n, end: performance.now() },
                          ));
                    };
                  if ((v && q.set(h, new Map(Object.entries(l.attributes ?? {}))), u.length > 1))
                    try {
                      return u(t, (r) => {
                        r ? H(t, r) : t.end();
                      });
                    } catch (r) {
                      throw (H(t, r), r);
                    } finally {
                      a();
                    }
                  try {
                    let r = u(t);
                    if (null !== r && 'object' == typeof r && 'then' in r && 'function' == typeof r.then)
                      return r
                        .then((r) => (t.end(), r))
                        .catch((r) => {
                          throw (H(t, r), r);
                        })
                        .finally(a);
                    return (t.end(), a(), r);
                  } catch (r) {
                    throw (H(t, r), a(), r);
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
              l.isOpenTelemetryIsolatedSpan(u) ? s(u) : B.with(V.setSpan(B.active(), u), s, void 0, u),
            );
          }
          createLocalRecordingSpan(t, r, n, i, a) {
            let o = (null == a ? void 0 : a.spanContext()) ?? V.getSpanContext(n),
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
                    let i = r.getContext().bind(B.active(), s);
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
              u = (s ? void 0 : this.getSpanContext(o)) ?? B.active();
            if (!(null == a ? void 0 : a.isLocalSpanRecordingEnabled()))
              return this.getTracerInstance().startSpan(r, i, u);
            let l =
              !s && this.isOpenTelemetryEnabled() ? this.getTracerInstance().startSpan(r, i, u) : void 0;
            return this.createLocalRecordingSpan(r, i, u, l, s);
          }
          getSpanContext(t) {
            return t ? V.setSpan(B.active(), t) : void 0;
          }
          getRootSpanAttributes() {
            let t = B.active().getValue(X);
            return q.get(t);
          }
          setRootSpanAttribute(t, r) {
            let n = B.active().getValue(X),
              i = q.get(n);
            i && !i.has(t) && i.set(t, r);
          }
          withSpan(t, r) {
            let n = M();
            return (null == n ? void 0 : n.isLocalRecordingSpan(t))
              ? n.withLocalSpan(t, () =>
                  n.isOpenTelemetryIsolatedSpan(t) ? r() : B.with(V.setSpan(B.active(), t), r),
                )
              : B.with(V.setSpan(B.active(), t), r);
          }
        })()),
        () => i);
    t.s(['SpanKind', 0, W, 'SpanStatusCode', 0, J, 'getTracer', 0, ee], 65215);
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
                er.default.unstable_postpone(eg(i, a)))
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
    function eg(t, r) {
      return `Route ${t} needs to bail out of prerendering at this point because it used ${r}. React throws this special object to indicate where. It should not be caught by your own try/catch. Learn more: https://nextjs.org/docs/messages/ppr-caught-error`;
    }
    if (
      !1 ===
      ((y = eg('%%%', '^^^')).includes('needs to bail out of prerendering at this point because it used') &&
        y.includes('Learn more: https://nextjs.org/docs/messages/ppr-caught-error'))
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
    let ev = () => {};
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
        r && !r.locked && r.cancel('Response object has been garbage collected').then(ev);
      }));
    let ey = new Set(['traceparent', 'tracestate']);
    class eb {
      constructor() {
        let t, r;
        ((this.promise = new Promise((n, i) => {
          ((t = n), (r = i));
        })),
          (this.resolve = t),
          (this.reject = r));
      }
    }
    class e$ {
      constructor(t, r, n) {
        ((this.prev = null), (this.next = null), (this.key = t), (this.data = r), (this.size = n));
      }
    }
    class e_ {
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
          (this.head = new e_()),
          (this.tail = new e_()),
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
          let i = new e$(t, r, n);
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
    let { env: ew, stdout: ek } = (null == (w = globalThis) ? void 0 : w.process) ?? {},
      eI =
        ew &&
        !ew.NO_COLOR &&
        (ew.FORCE_COLOR || ((null == ek ? void 0 : ek.isTTY) && !ew.CI && 'dumb' !== ew.TERM)),
      eS = (t, r, n, i) => {
        let a = t.substring(0, i) + n,
          o = t.substring(i + r.length),
          s = o.indexOf(r);
        return ~s ? a + eS(o, r, n, s) : a + o;
      },
      eO = (t, r, n = t) =>
        eI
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
    let eA = eO('\x1b[31m', '\x1b[39m'),
      eE = eO('\x1b[32m', '\x1b[39m'),
      eT = eO('\x1b[33m', '\x1b[39m');
    eO('\x1b[34m', '\x1b[39m');
    let eD = eO('\x1b[35m', '\x1b[39m');
    (eO('\x1b[38;2;173;127;168m', '\x1b[39m'), eO('\x1b[36m', '\x1b[39m'));
    let eP = eO('\x1b[37m', '\x1b[39m');
    (eO('\x1b[90m', '\x1b[39m'),
      eO('\x1b[40m', '\x1b[49m'),
      eO('\x1b[41m', '\x1b[49m'),
      eO('\x1b[42m', '\x1b[49m'),
      eO('\x1b[43m', '\x1b[49m'),
      eO('\x1b[44m', '\x1b[49m'),
      eO('\x1b[45m', '\x1b[49m'),
      eO('\x1b[46m', '\x1b[49m'),
      eO('\x1b[47m', '\x1b[49m'),
      eP(eN('○')),
      eA(eN('⨯')),
      eT(eN('⚠')),
      eP(eN(' ')),
      eE(eN('✓')),
      eD(eN('»')),
      new ex(1e4, (t) => t.length),
      new ex(1e4, (t) => t.length));
    var ez =
        (((b = {}).APP_PAGE = 'APP_PAGE'),
        (b.APP_ROUTE = 'APP_ROUTE'),
        (b.PAGES = 'PAGES'),
        (b.FETCH = 'FETCH'),
        (b.REDIRECT = 'REDIRECT'),
        (b.IMAGE = 'IMAGE'),
        b),
      eU =
        ((($ = {}).APP_PAGE = 'APP_PAGE'),
        ($.APP_ROUTE = 'APP_ROUTE'),
        ($.PAGES = 'PAGES'),
        ($.FETCH = 'FETCH'),
        ($.IMAGE = 'IMAGE'),
        $);
    function eR() {}
    (t.s(['CachedRouteKind', 0, ez, 'IncrementalCacheKind', 0, eU], 88126), new TextEncoder());
    let ej = new TextEncoder();
    function eC(t) {
      return new ReadableStream({
        start(r) {
          (r.enqueue(ej.encode(t)), r.close());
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
    function eB(t, r) {
      let n = t[eM] || {};
      return 'string' == typeof r ? n[r] : n;
    }
    function eF(t, r) {
      return ((t[eM] = r), r);
    }
    function eV(t) {
      let r = new Headers();
      for (let [n, i] of Object.entries(t))
        for (let t of Array.isArray(i) ? i : [i])
          void 0 !== t && ('number' == typeof t && (t = t.toString()), r.append(n, t));
      return r;
    }
    function eJ(t) {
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
    function eW(t) {
      let r = {},
        n = [];
      if (t)
        for (let [i, a] of t.entries())
          'set-cookie' === i.toLowerCase()
            ? (n.push(...eJ(a)), (r[i] = 1 === n.length ? n[0] : n))
            : (r[i] = a);
      return r;
    }
    function eG(t) {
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
    function eH(t) {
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
    function eq(t, r) {
      if (!t.startsWith('/') || !r) return t;
      let { pathname: n, query: i, hash: a } = eH(t);
      return `${r}${n}${i}${a}`;
    }
    function eX(t, r) {
      if (!t.startsWith('/') || !r) return t;
      let { pathname: n, query: i, hash: a } = eH(t);
      return `${n}${r}${i}${a}`;
    }
    function eY(t, r) {
      if ('string' != typeof t) return !1;
      let { pathname: n } = eH(t);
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
          let i = eB(t);
          return ((i[r] = n), eF(t, i));
        },
        'getRequestMeta',
        0,
        eB,
        'setRequestMeta',
        0,
        eF,
      ],
      77481,
    ),
      t.s(
        [
          'fromNodeOutgoingHttpHeaders',
          0,
          eV,
          'splitCookiesString',
          0,
          eJ,
          'toNodeOutgoingHttpHeaders',
          0,
          eW,
          'validateURL',
          0,
          eG,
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
    let e1 = /^(?:127(?:\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)){3}|\[::1\]|localhost)$/;
    function e4(t, r) {
      let n = new URL(String(t), r && String(r));
      return (e1.test(n.hostname) && (n.hostname = 'localhost'), n);
    }
    let e6 = Symbol('NextURLInternal');
    class e2 {
      constructor(t, r, n) {
        let i, a;
        (('object' == typeof r && 'pathname' in r) || 'string' == typeof r
          ? ((i = r), (a = n || {}))
          : (a = n || r || {}),
          (this[e6] = { url: e4(t, i ?? a.base), options: a, basePath: '' }),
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
            return !i && (eY(a, '/api') || eY(a, `/${r.toLowerCase()}`)) ? t : eq(t, `/${r}`);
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
            (r = eX(eq(r, `/_next/data/${t.buildId}`), '/' === t.pathname ? 'index.json' : '.json')),
          (r = eq(r, t.basePath)),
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
        ((this[e6].url = e4(t)), this.analyze());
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
    var e5 = t.i(50096);
    let e7 = Symbol('internal request');
    class e8 extends Request {
      constructor(t, r = {}) {
        const n = 'string' != typeof t && 'url' in t ? t.url : String(t);
        (eG(n),
          r.body && 'half' !== r.duplex && (r.duplex = 'half'),
          t instanceof Request ? super(t, r) : super(n, r));
        const i = new e2(n, { headers: eW(this.headers), nextConfig: r.nextConfig });
        this[e7] = { cookies: new e5.RequestCookies(this.headers), nextUrl: i, url: i.toString() };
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
        return this[e7].cookies;
      }
      get nextUrl() {
        return this[e7].nextUrl;
      }
      get page() {
        throw new e9();
      }
      get ua() {
        throw new e3();
      }
      get url() {
        return this[e7].url;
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
          let r = eB(t, 'initURL');
          n = r && r.startsWith('http') ? new URL(t.url, r) : new URL(t.url, 'http://n');
        }
        return new e8(n, {
          method: t.method,
          headers: eV(t.headers),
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
            headers: eV(t.headers),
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
              i = new eb();
            function a() {
              i.resolve();
            }
            (t.on('drain', a),
              t.once('close', () => {
                (t.off('drain', a), i.resolve());
              }));
            let o = new eb();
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
                      ee().trace(A.startResponse, { spanName: 'start response' }, () => void 0));
                  }
                  try {
                    let n = t.write(r);
                    ('flush' in t && 'function' == typeof t.flush && t.flush(),
                      n || (await i.promise, (i = new eb())));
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
          s = new eb();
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
              (r.flushHeaders(), ee().trace(A.startResponse, { spanName: 'start response' }, () => void 0));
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
                    return ((i = i.then(() => o.pipeTo(n))).catch(eR), r);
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
    let tg = /[^\t\x20-\x7e]/,
      tv = /[^\t\x20-\x7e]+/g,
      th = Symbol.for('next-patch');
    function ty(t, r, n) {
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
    async function tb(t, r, n, i, a, o) {
      let s = await t.arrayBuffer(),
        u = {
          headers: Object.fromEntries(t.headers.entries()),
          body: Buffer.from(s).toString('base64'),
          status: t.status,
          url: t.url,
        };
      return (
        n && (await i.set(r, { kind: ez.FETCH, data: u, revalidate: a }, n)),
        await o(),
        new Response(s, { headers: t.headers, status: t.status, statusText: t.statusText })
      );
    }
    async function t$(t, r, n, i, a, o, s, u, l, d) {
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
            (null == o || o.set(n, u), i && (await a.set(n, { kind: ez.FETCH, data: u, revalidate: s }, i)));
          })
          .catch((t) => {
            (null == d ? void 0 : d.aborted) || console.warn('Failed to set fetch cache', u, t);
          })
          .finally(l),
        p = `cache-set-${n}`,
        g = (t.pendingRevalidates ??= {}),
        v = Promise.resolve();
      return (
        p in g && (v = g[p]),
        (g[p] = v
          .then(() => m)
          .finally(() => {
            (null == g ? void 0 : g[p]) && delete g[p];
          })),
        f
      );
    }
    let t_ = null;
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
                ((n = Array.from(s.headers.entries()).filter(([t]) => !ey.has(t.toLowerCase()))),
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
                g = n.getStore(),
                v = g ? (0, ea.getCacheSignal)(g) : null;
              v && v.beginRead();
              let h = ee().trace(
                c ? A.internalFetch : D.fetch,
                {
                  hideSpan: f,
                  kind: W.CLIENT,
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
                  let y = i && 'object' == typeof i && 'string' == typeof i.method;
                  if (y && a) {
                    let { next: t, ...r } = a;
                    ((i = new Request(i, r)), (a = t ? { next: t } : void 0));
                  }
                  let b = (t) => (null == a ? void 0 : a[t]) || (y ? i[t] : null),
                    $ = (t) => {
                      var r, n, o;
                      return void 0 !== (null == a || null == (r = a.next) ? void 0 : r[t])
                        ? null == a || null == (n = a.next)
                          ? void 0
                          : n[t]
                        : y
                          ? null == (o = i.next)
                            ? void 0
                            : o[t]
                          : void 0;
                    },
                    _ = $('revalidate'),
                    x = _,
                    w = (function (t, r) {
                      let n = [],
                        i = [];
                      for (let a = 0; a < t.length; a++) {
                        let o = t[a];
                        if ('string' != typeof o)
                          i.push({ tag: o, reason: 'invalid type, must be a string' });
                        else if (o.length > 256) i.push({ tag: o, reason: 'exceeded max length of 256' });
                        else n.push(tg.test(o) ? o.replace(tv, (t) => encodeURIComponent(t)) : o);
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
                    })($('tags') || [], `fetch ${i.toString()}`);
                  if (g)
                    switch (g.type) {
                      case 'prerender':
                      case 'prerender-runtime':
                      case 'prerender-client':
                      case 'validation-client':
                      case 'prerender-ppr':
                      case 'prerender-legacy':
                      case 'cache':
                      case 'private-cache':
                        o = g;
                    }
                  if (o && Array.isArray(w)) {
                    let t = o.tags ?? (o.tags = []);
                    for (let r of w) t.includes(r) || t.push(r);
                  }
                  let k = null == g ? void 0 : g.implicitTags,
                    I = p.fetchCache;
                  g && 'unstable-cache' === g.type && (I = 'force-no-store');
                  let S = !!p.isUnstableNoStore,
                    O = b('cache'),
                    N = '';
                  'string' == typeof O &&
                    void 0 !== x &&
                    (('force-cache' === O && 0 === x) || ('no-store' === O && (x > 0 || !1 === x))) &&
                    ((s = `Specified "cache: ${O}" and "revalidate: ${x}", only one should be specified.`),
                    (O = void 0),
                    (x = void 0));
                  let A =
                      'no-cache' === O || 'no-store' === O || 'force-no-store' === I || 'only-no-store' === I,
                    E = !I && !O && !x && p.forceDynamic;
                  ('force-cache' === O && void 0 === x ? (x = !1) : (A || E) && (x = 0),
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
                  let T = b('headers'),
                    D = 'function' == typeof (null == T ? void 0 : T.get) ? T : new Headers(T || {}),
                    P = D.get('authorization') || D.get('cookie'),
                    z = !['get', 'head'].includes(
                      (null == (n = b('method')) ? void 0 : n.toLowerCase()) || 'get',
                    ),
                    U = void 0 == I && (void 0 == O || 'default' === O) && void 0 == x,
                    R = !!((P || z) && (null == o ? void 0 : o.revalidate) === 0),
                    j = !1;
                  if ((!R && U && (p.isBuildTimePrerendering ? (j = !0) : (R = !0)), U && void 0 !== g))
                    switch (g.type) {
                      case 'prerender':
                      case 'prerender-runtime':
                      case 'prerender-client':
                        return (v && (v.endRead(), (v = null)), ec(g.renderSignal, p.route, 'fetch()'));
                    }
                  switch (I) {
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
                      ? 'default-cache' !== I || S
                        ? 'default-no-store' === I
                          ? ((h = 0), (N = 'fetchCache = default-no-store'))
                          : S
                            ? ((h = 0), (N = 'noStore call'))
                            : R
                              ? ((h = 0), (N = 'auto no cache'))
                              : ((N = 'auto cache'), (h = o ? o.revalidate : 0xfffffffe))
                        : ((h = 0xfffffffe), (N = 'fetchCache = default-cache'))
                      : N || (N = `revalidate: ${h}`),
                    !(p.forceStatic && 0 === h) && !R && o && h < o.revalidate)
                  ) {
                    if (0 === h) {
                      if (g)
                        switch (g.type) {
                          case 'prerender':
                          case 'prerender-client':
                          case 'prerender-runtime':
                          case 'validation-client':
                            return (v && (v.endRead(), (v = null)), ec(g.renderSignal, p.route, 'fetch()'));
                        }
                      ep(p, g, `revalidate: 0 fetch ${i} ${p.route}`);
                    }
                    o && _ === h && (o.revalidate = h);
                  }
                  let C = 'number' == typeof h && h > 0,
                    { incrementalCache: Z } = p,
                    L = !1;
                  if (g)
                    switch (g.type) {
                      case 'request':
                      case 'cache':
                      case 'private-cache':
                        ((L = g.isHmrRefresh ?? !1), (d = g.serverComponentsHmrCache));
                    }
                  if (Z && (C || d))
                    try {
                      u = await Z.generateCacheKey(l, y ? i : a);
                    } catch (t) {
                      console.error('Failed to generate cache key for', i, t);
                    }
                  let M = p.nextFetchId ?? 1;
                  p.nextFetchId = M + 1;
                  let B = () => {},
                    F = async (n, o) => {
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
                      if (y) {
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
                              ty(p, r, {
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
                                    isImplicitBuildTimeCache: j,
                                  }
                                : void 0;
                            switch (null == g ? void 0 : g.type) {
                              case 'prerender':
                              case 'prerender-client':
                              case 'validation-client':
                              case 'prerender-runtime':
                                return tb(t, u, n, Z, r, B);
                              case 'request':
                              case 'prerender-ppr':
                              case 'prerender-legacy':
                              case 'cache':
                              case 'private-cache':
                              case 'unstable-cache':
                              case 'generate-static-params':
                              case void 0:
                                return t$(p, t, u, n, Z, d, r, i, B, b('signal'));
                            }
                          }
                          return (await B(), t);
                        })
                        .catch((t) => {
                          throw (B(), t);
                        });
                    },
                    V = !1,
                    J = !1;
                  if (u && Z) {
                    let t;
                    if ((L && d && ((t = d.get(u)), (J = !0)), C && !t)) {
                      B = await Z.lock(u);
                      let r = p.isOnDemandRevalidate
                        ? null
                        : await Z.get(u, {
                            kind: eU.FETCH,
                            revalidate: h,
                            fetchUrl: l,
                            fetchIdx: M,
                            tags: w,
                            softTags: null == k ? void 0 : k.tags,
                          });
                      if (U && g)
                        switch (g.type) {
                          case 'prerender':
                          case 'prerender-client':
                          case 'validation-client':
                          case 'prerender-runtime':
                            await (t_ ||
                              (t_ = new Promise((t) => {
                                setTimeout(() => {
                                  ((t_ = null), t());
                                }, 0);
                              })),
                            t_);
                        }
                      if (
                        (r ? await B() : (f = 'cache-control: no-cache (hard refresh)'),
                        (null == r ? void 0 : r.value) && r.value.kind === ez.FETCH)
                      )
                        if (p.isStaticGeneration && r.isStale) V = !0;
                        else {
                          if (r.isStale && ((p.pendingRevalidates ??= {}), !p.pendingRevalidates[u])) {
                            let t = F(!0)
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
                        ty(p, r, {
                          start: m,
                          url: l,
                          cacheReason: N,
                          cacheStatus: J ? 'hmr' : 'hit',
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
                      if (g)
                        switch (g.type) {
                          case 'prerender':
                          case 'prerender-client':
                          case 'prerender-runtime':
                          case 'validation-client':
                            return (v && (v.endRead(), (v = null)), ec(g.renderSignal, p.route, 'fetch()'));
                        }
                      ep(p, g, `no-store fetch ${i} ${p.route}`);
                    }
                    let r = 'next' in a,
                      { next: n = {} } = a;
                    if ('number' == typeof n.revalidate && o && n.revalidate < o.revalidate) {
                      if (0 === n.revalidate) {
                        if (g)
                          switch (g.type) {
                            case 'prerender':
                            case 'prerender-client':
                            case 'prerender-runtime':
                            case 'validation-client':
                              return ec(g.renderSignal, p.route, 'fetch()');
                          }
                        ep(p, g, `revalidate: 0 fetch ${i} ${p.route}`);
                      }
                      (p.forceStatic && 0 === n.revalidate) || (o.revalidate = n.revalidate);
                    }
                    r && delete a.next;
                  }
                  if (!u || !V) return F(!1, f);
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
                    let n = F(!0, f).then(eh);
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
              if (v)
                try {
                  return await h;
                } finally {
                  v && v.endRead();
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
    function tk(t) {
      return Object.defineProperty(
        Error(`Failed to find Server Action${t ? ` "${t}"` : ''}. This request might be from an older or newer deployment.
Read more: https://nextjs.org/docs/messages/failed-to-find-server-action`),
        '__NEXT_ERROR_CODE',
        { value: 'E974', enumerable: !1, configurable: !0 },
      );
    }
    let tI = Symbol.for('next.server.manifests'),
      tS = globalThis;
    (t.s(
      [
        'setManifestsSingleton',
        0,
        function ({ page: t, clientReferenceManifest: r, serverActionsManifest: n }) {
          let i = tS[tI],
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
            tS[tI] = {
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
                        let t = tS[tI];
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
                  if (!u) throw tk(r);
                  let l = eo.workAsyncStorage.getStore();
                  if (!(s = l ? u[eY((o = l.page), 'app') ? o : 'app' + o] : Object.values(u).at(0)))
                    throw tk(r);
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
      (((_ = {})[(_.SeeOther = 303)] = 'SeeOther'),
      (_[(_.TemporaryRedirect = 307)] = 'TemporaryRedirect'),
      (_[(_.PermanentRedirect = 308)] = 'PermanentRedirect'),
      _);
    class tA {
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
    class tE {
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
    class tT extends tA {
      static #e = (k = eM);
      constructor(t) {
        var r;
        (super(t.method.toUpperCase(), t.url, t),
          (this._req = t),
          (this.headers = this._req.headers),
          (this.fetchMetrics = null == (r = this._req) ? void 0 : r.fetchMetrics),
          (this[k] = this._req[eM] || {}),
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
              if ('set-cookie' === n.toLowerCase()) for (let i of eJ(t)) r.appendHeader(n, i);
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
        tT,
        'NodeNextResponse',
        0,
        class extends tE {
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

//# sourceMappingURL=%5Broot-of-the-server%5D__1iu90z-._.js.map
