module.exports = [
  2403,
  (a) => {
    'use strict';
    let b, c, d, f;
    (a.s(
      [
        '$ZodAsyncError',
        () => bR,
        '$ZodEncodeError',
        () => bS,
        '$brand',
        () => bQ,
        '$constructor',
        () => bP,
        'NEVER',
        () => bM,
        'config',
        () => bU,
        'globalConfig',
        () => bT,
      ],
      12963,
    ),
      a.s(
        [
          'BIGINT_FORMAT_RANGES',
          () => a8,
          'CONSTANT_CATCH',
          () => bK,
          'Class',
          () => bB,
          'NUMBER_FORMAT_RANGES',
          () => a7,
          'aborted',
          () => bi,
          'allowsEval',
          () => aW,
          'assert',
          () => av,
          'assertEqual',
          () => aq,
          'assertIs',
          () => at,
          'assertNever',
          () => au,
          'assertNotEqual',
          () => ar,
          'assignProp',
          () => aH,
          'attachSchema',
          () => bm,
          'base64ToUint8Array',
          () => bv,
          'base64urlToUint8Array',
          () => bx,
          'cached',
          () => aA,
          'captureStackTrace',
          () => aU,
          'cleanEnum',
          () => bu,
          'cleanRegex',
          () => aC,
          'clone',
          () => a2,
          'cloneDef',
          () => aO,
          'codePointLength',
          () => bq,
          'constantCatch',
          () => bL,
          'createTransparentProxy',
          () => a4,
          'defineLazy',
          () => aF,
          'defineLazyInternal',
          () => bI,
          'derived',
          () => bF,
          'esc',
          () => aS,
          'escapeRegex',
          () => a1,
          'explicitlyAborted',
          () => bj,
          'extend',
          () => bc,
          'finalizeIssue',
          () => bn,
          'floatSafeRemainder',
          () => aD,
          'getElementAtPath',
          () => aP,
          'getEnumValues',
          () => aw,
          'getLengthableOrigin',
          () => br,
          'getParsedType',
          () => a$,
          'getSizableOrigin',
          () => bo,
          'hexToUint8Array',
          () => bz,
          'hide',
          () => bE,
          'installLazyProp',
          () => bJ,
          'isObject',
          () => aV,
          'isPlainObject',
          () => aX,
          'issue',
          () => bt,
          'joinValues',
          () => ax,
          'jsonStringifyReplacer',
          () => ay,
          'members',
          () => bC,
          'merge',
          () => bf,
          'mergeDefs',
          () => aN,
          'normalizeParams',
          () => a3,
          'nullish',
          () => aB,
          'numKeys',
          () => aZ,
          'objectClone',
          () => aG,
          'omit',
          () => bb,
          'optionalKeys',
          () => a6,
          'own',
          () => bD,
          'parsedType',
          () => bs,
          'partial',
          () => bg,
          'pick',
          () => a9,
          'prefixIssues',
          () => bk,
          'primitiveTypes',
          () => a0,
          'promiseAllObject',
          () => aQ,
          'propertyKeyTypes',
          () => a_,
          'randomString',
          () => aR,
          'rawShape',
          () => aI,
          'required',
          () => bh,
          'safeExtend',
          () => be,
          'shallowClone',
          () => aY,
          'slugify',
          () => aT,
          'stringifyPrimitive',
          () => a5,
          'toZod',
          () => as,
          'uint8ArrayToBase64',
          () => bw,
          'uint8ArrayToBase64url',
          () => by,
          'uint8ArrayToHex',
          () => bA,
          'unwrapMessage',
          () => bl,
        ],
        18130,
      ));
    var g,
      h,
      i,
      j = a.i(4161),
      k = a.i(66680);
    function l(a) {
      return `nexus-web:session:${(0, k.createHash)('sha256').update(a).digest('base64url')}`;
    }
    class m extends Error {
      static code = 'ERR_JOSE_GENERIC';
      code = 'ERR_JOSE_GENERIC';
      constructor(a, b) {
        (super(a, b), (this.name = this.constructor.name), Error.captureStackTrace?.(this, this.constructor));
      }
    }
    class n extends m {
      static code = 'ERR_JWT_CLAIM_VALIDATION_FAILED';
      code = 'ERR_JWT_CLAIM_VALIDATION_FAILED';
      claim;
      reason;
      payload;
      constructor(a, b, c = 'unspecified', d = 'unspecified') {
        (super(a, { cause: { claim: c, reason: d, payload: b } }),
          (this.claim = c),
          (this.reason = d),
          (this.payload = b));
      }
    }
    class o extends m {
      static code = 'ERR_JWT_EXPIRED';
      code = 'ERR_JWT_EXPIRED';
      claim;
      reason;
      payload;
      constructor(a, b, c = 'unspecified', d = 'unspecified') {
        (super(a, { cause: { claim: c, reason: d, payload: b } }),
          (this.claim = c),
          (this.reason = d),
          (this.payload = b));
      }
    }
    class p extends m {
      static code = 'ERR_JOSE_ALG_NOT_ALLOWED';
      code = 'ERR_JOSE_ALG_NOT_ALLOWED';
    }
    class q extends m {
      static code = 'ERR_JOSE_NOT_SUPPORTED';
      code = 'ERR_JOSE_NOT_SUPPORTED';
    }
    class r extends m {
      static code = 'ERR_JWS_INVALID';
      code = 'ERR_JWS_INVALID';
    }
    class s extends m {
      static code = 'ERR_JWT_INVALID';
      code = 'ERR_JWT_INVALID';
    }
    class t extends m {
      static code = 'ERR_JWKS_INVALID';
      code = 'ERR_JWKS_INVALID';
    }
    class u extends m {
      static code = 'ERR_JWKS_NO_MATCHING_KEY';
      code = 'ERR_JWKS_NO_MATCHING_KEY';
      constructor(a = 'no applicable key found in the JSON Web Key Set', b) {
        super(a, b);
      }
    }
    class v extends m {
      [Symbol.asyncIterator] = async function* () {};
      static code = 'ERR_JWKS_MULTIPLE_MATCHING_KEYS';
      code = 'ERR_JWKS_MULTIPLE_MATCHING_KEYS';
      constructor(a = 'multiple matching keys found in the JSON Web Key Set', b) {
        super(a, b);
      }
    }
    class w extends m {
      static code = 'ERR_JWKS_TIMEOUT';
      code = 'ERR_JWKS_TIMEOUT';
      constructor(a = 'request timed out', b) {
        super(a, b);
      }
    }
    class x extends m {
      static code = 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED';
      code = 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED';
      constructor(a = 'signature verification failed', b) {
        super(a, b);
      }
    }
    let y = new TextEncoder(),
      z = new TextDecoder(),
      A = new TextDecoder('utf-8', { fatal: !0 }),
      B = /[^\x00-\x7f]/;
    function C(a) {
      if ('string' == typeof a && a.length >= 128) {
        if (B.test(a)) throw TypeError('non-ASCII string encountered in encode()');
        return y.encode(a);
      }
      let b = new Uint8Array(a.length);
      for (let c = 0; c < a.length; c++) {
        let d = a.charCodeAt(c);
        if (d > 127) throw TypeError('non-ASCII string encountered in encode()');
        b[c] = d;
      }
      return b;
    }
    function D(a) {
      try {
        return (function (a, b = !1) {
          if (Uint8Array.fromBase64)
            return Uint8Array.fromBase64(a, { alphabet: b ? 'base64url' : 'base64' });
          if (b) {
            if (a.includes('+') || a.includes('/')) throw TypeError('Invalid base64url');
            a = a.replace(/-/g, '+').replace(/_/g, '/');
          }
          let c = atob(a),
            d = new Uint8Array(c.length);
          for (let a = 0; a < c.length; a++) d[a] = c.charCodeAt(a);
          return d;
        })('string' == typeof a ? a : z.decode(a), !0);
      } catch (a) {
        throw TypeError('The input to be decoded is not correctly encoded.', { cause: a });
      }
    }
    function E(a) {
      if ('object' != typeof a || null === a || '[object Object]' !== Object.prototype.toString.call(a))
        return !1;
      let b = Object.getPrototypeOf(a);
      return null === b || null === Object.getPrototypeOf(b);
    }
    function F(a) {
      return E(a) && Array.isArray(a.keys) && Array.from(a.keys).every(E);
    }
    function G(a, b, c) {
      try {
        return D(a);
      } catch {
        throw new c(`Failed to base64url decode the ${b}`);
      }
    }
    let H = { __proto__: null, b64: !0 };
    async function I(a, c, d) {
      let f,
        g,
        { alg: h, secret: i } = a,
        j = 'decrypt' === d || 'sign' === d;
      if (i && c instanceof Uint8Array) return c;
      if (E(c)) {
        if (
          'string' !=
          typeof (f = (function (a) {
            let b = O(a);
            if (void 0 !== b.ext && 'boolean' != typeof b.ext)
              throw TypeError('"ext" (Extractable) Parameter must be a boolean');
            if (void 0 !== b.key_ops) {
              let a = b.key_ops,
                c = Array.isArray(a) ? [...a] : void 0;
              if (!c || c.some((a) => 'string' != typeof a) || new Set(c).size !== c.length)
                throw TypeError('"key_ops" (Key Operations) Parameter must be an array of unique strings');
              b.key_ops = c;
            }
            return b;
          })(c)).kty
        )
          throw M(h, c, i);
        if (
          !(i
            ? 'oct' === f.kty && 'string' == typeof f.k
            : 'oct' !== f.kty &&
              (j
                ? ('AKP' === f.kty && 'string' == typeof f.priv) || 'string' == typeof f.d
                : void 0 === f.d && void 0 === f.priv))
        )
          throw TypeError(
            i
              ? 'JSON Web Key for symmetric algorithms must have JWK "kty" (Key Type) equal to "oct" and the JWK "k" (Key Value) present'
              : `JSON Web Key for this operation must be a ${j ? 'private' : 'public'} JWK`,
          );
        if (
          (((a, b, c) => {
            let { alg: d } = a;
            if (void 0 !== b.use) {
              let a = 'sign' === c || 'verify' === c ? 'sig' : 'enc';
              if (b.use !== a)
                throw TypeError(`Invalid key for this operation, its "use" must be "${a}" when present`);
            }
            if (void 0 !== b.alg && b.alg !== d)
              throw TypeError(`Invalid key for this operation, its "alg" must be "${d}" when present`);
            if (Array.isArray(b.key_ops)) {
              let d = 'encrypt' === c || 'decrypt' === c ? a.ops?.[+('encrypt' !== c)] : c;
              if (d && !b.key_ops.includes(d))
                throw TypeError(
                  `Invalid key for this operation, its "key_ops" must include "${d}" when present`,
                );
            }
          })(a, f, d),
          'oct' === f.kty)
        )
          return D(f.k);
        if (!Object.isFrozen(c)) {
          let { key_ops: a } = c;
          (Array.isArray(a) && Object.freeze(a), Object.freeze(c));
        }
      } else {
        if (!L(c)) throw M(h, c, i);
        let a = i ? 'secret' : j ? 'private' : 'public';
        if (c.type !== a && (i || ['secret', 'public', 'private'].includes(c.type)))
          throw TypeError(`${c[Symbol.toStringTag]} instances must be of type "${a}" for the ${h} algorithm`);
        if (K(c)) return c;
        if ('secret' === (g = c).type) return g.export();
      }
      let k = (b ||= new WeakMap()).get(c);
      if (k?.[h]) return k[h];
      if ((k || b.set(c, (k = {})), g && 'function' == typeof g.toCryptoKey)) {
        let b = 'public' === g.type,
          c = J[g.asymmetricKeyDetails?.namedCurve],
          d = a.resolve?.({ crv: c, asymmetricKeyType: g.asymmetricKeyType }) ?? a.subtle;
        return (k[h] = g.toCryptoKey(d, b, a.usages[+!b]));
      }
      return (((f ??= g.export({ format: 'jwk' })).alg = h), (k[h] = await P(a, f)));
    }
    let J = { __proto__: null, prime256v1: 'P-256', secp384r1: 'P-384', secp521r1: 'P-521' },
      K = (a) => {
        if (a?.[Symbol.toStringTag] === 'CryptoKey') return !0;
        try {
          return a instanceof CryptoKey;
        } catch {
          return !1;
        }
      },
      L = (a) => K(a) || a?.[Symbol.toStringTag] === 'KeyObject';
    function M(a, b, c) {
      let d = ['CryptoKey', 'KeyObject', 'JSON Web Key'];
      return (
        c && d.push('Uint8Array'),
        TypeError(
          (function (a, b, ...c) {
            if (c.length > 2) {
              let b = c.pop();
              a += `one of type ${c.join(', ')}, or ${b}.`;
            } else 2 === c.length ? (a += `one of type ${c[0]} or ${c[1]}.`) : (a += `of type ${c[0]}.`);
            return (
              null == b
                ? (a += ` Received ${b}`)
                : 'function' == typeof b && b.name
                  ? (a += ` Received function ${b.name}`)
                  : 'object' == typeof b &&
                    null != b &&
                    b.constructor?.name &&
                    (a += ` Received an instance of ${b.constructor.name}`),
              a
            );
          })(`Key for the ${a} algorithm must be `, b, ...d),
        )
      );
    }
    let N = (a, b = 'algorithm.name') =>
      TypeError(`CryptoKey does not support this operation, its ${b} must be ${a}`);
    function O(a) {
      return { __proto__: null, ...a };
    }
    async function P(a, b, c) {
      if (!a.kty.includes(b.kty)) throw new q('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
      let d = a.resolve?.({ kty: b.kty, crv: b.crv }) ?? a.subtle,
        f = !!(b.d || b.priv),
        g = { ...b, ext: c ?? b.ext };
      return (
        'AKP' !== g.kty && delete g.alg,
        delete g.use,
        crypto.subtle.importKey('jwk', g, d, g.ext ?? !f, b.key_ops ?? a.usages[+!!f])
      );
    }
    async function Q(a, b, c, d = !1) {
      return (
        a instanceof Uint8Array && (a = await crypto.subtle.importKey('raw', a, b, d, [c])),
        (function (a, b, c) {
          let d = a.algorithm;
          if (d.name !== b.name) throw N(b.name);
          if (b.hash && d.hash?.name !== b.hash) throw N(b.hash, 'algorithm.hash');
          if (b.namedCurve && d.namedCurve !== b.namedCurve) throw N(b.namedCurve, 'algorithm.namedCurve');
          if (void 0 !== b.length && d.length !== b.length) throw N(b.length, 'algorithm.length');
          if (c && !a.usages.includes(c))
            throw TypeError(`CryptoKey does not support this operation, its usages must include ${c}.`);
        })(a, b, c),
        a
      );
    }
    let R = [['verify'], ['sign']];
    function S(a) {
      let b = { name: 'HMAC', hash: `SHA-${a}` };
      return { kty: ['oct'], secret: !0, subtle: b, signing: b, usages: R };
    }
    function T(a, b) {
      let c = { name: b ? 'RSA-PSS' : 'RSASSA-PKCS1-v1_5', hash: `SHA-${a}` };
      return {
        kty: ['RSA'],
        subtle: c,
        signing: b ? { ...c, saltLength: b } : c,
        usages: R,
        minRsaBits: 2048,
      };
    }
    function U(a, b) {
      return {
        kty: ['EC'],
        crv: a,
        subtle: { name: 'ECDSA', namedCurve: a },
        signing: { name: 'ECDSA', hash: `SHA-${b}` },
        usages: R,
      };
    }
    function V() {
      let a = { name: 'Ed25519' };
      return { kty: ['OKP'], crv: 'Ed25519', subtle: a, signing: a, usages: R };
    }
    function W(a) {
      let b = { name: `ML-DSA-${a}` };
      return { kty: ['AKP'], subtle: b, signing: b, usages: R };
    }
    let X = (function (a) {
      let b = { __proto__: null };
      for (let c in a) b[c] = { ...a[c], alg: c };
      return b;
    })({
      HS256: S(256),
      HS384: S(384),
      HS512: S(512),
      RS256: T(256),
      RS384: T(384),
      RS512: T(512),
      PS256: T(256, 32),
      PS384: T(384, 48),
      PS512: T(512, 64),
      ES256: U('P-256', 256),
      ES384: U('P-384', 384),
      ES512: U('P-521', 512),
      EdDSA: V(),
      Ed25519: V(),
      'ML-DSA-44': W(44),
      'ML-DSA-65': W(65),
      'ML-DSA-87': W(87),
    });
    async function Y(a, b, c) {
      let d = a.get(b) || a.set(b, {}).get(b),
        { alg: f } = c;
      if (void 0 === d[f]) {
        let a = P(c, b, !0)
          .then((a) => {
            if ('public' !== a.type) throw new t('JSON Web Key Set members must be public keys');
            return ((d[f] = a), a);
          })
          .catch((b) => {
            throw (d[f] === a && delete d[f], b);
          });
        d[f] = a;
      }
      return d[f];
    }
    function Z(a) {
      let b;
      try {
        b = structuredClone(a);
      } catch {}
      if (!F(b)) throw new t('JSON Web Key Set malformed');
      let c = b.keys.map((a) => {
          let b = O(a);
          return (Array.isArray(b.key_ops) && (b.key_ops = [...b.key_ops]), b);
        }),
        d = new WeakMap();
      return Object.defineProperty(
        async (a, f) => {
          let { alg: g, kid: h } = { ...a, ...f?.header },
            i = 'string' == typeof g ? X[g] : void 0;
          if (!i || i.secret) throw new q('Unsupported "alg" value for a JSON Web Key Set');
          let j = b.keys.filter((a, b) =>
              (function (a, b, c, d) {
                let { kty: f, key_ops: g, ext: h, kid: i, alg: j, use: k, crv: l } = a;
                return (
                  (void 0 === h || 'boolean' == typeof h) &&
                  (void 0 === g ||
                    (Array.isArray(g) &&
                      g.every((a, b) => 'string' == typeof a && g.indexOf(a) === b) &&
                      g.includes('verify'))) &&
                  b.kty.includes(f) &&
                  (void 0 === d || ('string' == typeof d && d === i)) &&
                  (void 0 === j ? 'AKP' !== f : c === j) &&
                  (void 0 === k || 'sig' === k) &&
                  (!b.crv || l === b.crv)
                );
              })(c[b], i, g, h),
            ),
            { 0: k, length: l } = j;
          if (!l) throw new u();
          if (1 !== l) {
            let a = new v();
            throw (
              (a[Symbol.asyncIterator] = async function* () {
                for (let a of j)
                  try {
                    yield await Y(d, a, i);
                  } catch {}
              }),
              a
            );
          }
          return Y(d, k, i);
        },
        'jwks',
        { value: () => structuredClone(b) },
      );
    }
    (typeof navigator > 'u' || !navigator.userAgent?.startsWith?.('Mozilla/5.0 ')) && (c = 'jose/v6.2.12');
    let $ = Symbol();
    async function _(a, b, c, d = fetch) {
      let f = await d(a, { method: 'GET', signal: c, redirect: 'manual', headers: b }).catch((a) => {
        throw 'TimeoutError' === a.name ? new w() : a;
      });
      if (200 !== f.status) throw new m('Expected 200 OK from the JSON Web Key Set HTTP response');
      try {
        return await f.json();
      } catch {
        throw new m('Failed to parse the JSON Web Key Set HTTP response as JSON');
      }
    }
    let aa = Symbol();
    function ab(a, b) {
      return Number.isFinite(a) && Date.now() < a + b;
    }
    function ac(a, b, c) {
      if (Number.isNaN(a)) throw TypeError(`"${c}" option must not be NaN`);
      return 'number' == typeof a ? a : b;
    }
    function ad(a) {
      try {
        return C(a);
      } catch {
        throw new r('JWS Compact Serialization payload must use only ASCII characters');
      }
    }
    async function ae(a, b, c, d, f) {
      let { protected: g, header: h, payload: i } = a,
        j =
          f ??
          (void 0 === g
            ? {}
            : (function (a, b, c) {
                let d;
                try {
                  d = JSON.parse(A.decode(D(a)));
                } catch {
                  throw new b(c);
                }
                if (!E(d)) throw new b(c);
                return d;
              })(g, r, 'JWS Protected Header is invalid'));
      if (
        !(function (...a) {
          let b = new Set();
          for (let c of a)
            if (c)
              for (let a of Object.keys(c)) {
                if (b.has(a)) return !1;
                b.add(a);
              }
          return !0;
        })(j, h)
      )
        throw new r('JWS Protected and JWS Unprotected Header Parameter names must be disjoint');
      let k = { ...j, ...h },
        l = (function (a, b) {
          if (b.includes('b64')) {
            let b = a.b64;
            if ('boolean' != typeof b)
              throw new r('The "b64" (base64url-encode payload) Header Parameter must be a boolean');
            return b;
          }
          return !0;
        })(
          j,
          (function (a, b, c, d, f) {
            if (void 0 !== f.crit && d?.crit === void 0)
              throw new a('"crit" (Critical) Header Parameter MUST be integrity protected');
            if (!d || void 0 === d.crit) return [];
            if (
              !Array.isArray(d.crit) ||
              0 === d.crit.length ||
              d.crit.some((a) => 'string' != typeof a || 0 === a.length)
            )
              throw new a(
                '"crit" (Critical) Header Parameter MUST be an array of non-empty strings when present',
              );
            let g = void 0 === c ? b : { __proto__: null, ...c, ...b };
            for (let b of d.crit) {
              if (!(b in g)) throw new q(`Extension Header Parameter "${b}" is not recognized`);
              if (!Object.hasOwn(f, b) || void 0 === f[b])
                throw new a(`Extension Header Parameter "${b}" is missing`);
              if (g[b] && (!Object.hasOwn(d, b) || void 0 === d[b]))
                throw new a(`Extension Header Parameter "${b}" MUST be integrity protected`);
            }
            return d.crit;
          })(r, H, b[1], j, k),
        ),
        { alg: m } = k;
      if ('string' != typeof m || !m)
        throw new r('JWS "alg" (Algorithm) Header Parameter missing or invalid');
      if (b[0] && !b[0].has(m)) throw new p('"alg" (Algorithm) Header Parameter value not allowed');
      if (l) {
        if ('string' != typeof i) throw new r('JWS Payload must be a string');
      } else if ('string' != typeof i && !(i instanceof Uint8Array))
        throw new r('JWS Payload must be a string or an Uint8Array instance');
      let n = l || 'string' != typeof i ? i : d(i),
        o = !1;
      'function' == typeof c && ((c = await c(j, a)), (o = !0));
      let s = (function (a) {
          let b = 'string' == typeof a ? X[a] : void 0;
          if (!b) throw new q(`alg ${a} is not supported either by JOSE or your javascript runtime`);
          return b;
        })(m),
        t = (function (...a) {
          let b = new Uint8Array(a.reduce((a, { length: b }) => a + b, 0)),
            c = 0;
          for (let d of a) (b.set(d, c), (c += d.length));
          return b;
        })(
          void 0 !== g ? C(g) : new Uint8Array(),
          C('.'),
          'string' == typeof n
            ? (b[2] ??= (function (a, b, c) {
                try {
                  return C(a);
                } catch {
                  throw new c(`The ${b} is not a valid base64url string`);
                }
              })(n, 'payload', r))
            : n,
        ),
        u = G(a.signature, 'signature', r),
        v = await I(s, c, 'verify'),
        w = await Q(v, s.subtle, 'verify');
      s.minRsaBits &&
        (function (a, b) {
          let { modulusLength: c } = b.algorithm;
          if ('number' != typeof c || c < 2048)
            throw TypeError(`${a} requires key modulusLength to be 2048 bits or larger`);
        })(s.alg, w);
      let y = !1;
      try {
        y = await crypto.subtle.verify(s.signing, w, u, t);
      } catch {}
      if (!y) throw new x();
      let z = { payload: 'string' == typeof n ? G(n, 'payload', r) : n };
      return (
        void 0 !== g && (z.protectedHeader = j),
        void 0 !== h && (z.unprotectedHeader = h),
        o ? [{ ...z, key: v }, l] : [z, l]
      );
    }
    async function af(a, b, c) {
      if ((a instanceof Uint8Array && (a = z.decode(a)), 'string' != typeof a))
        throw new r('Compact JWS must be a string or Uint8Array');
      let { 0: d, 1: f, 2: g, length: h } = a.split('.');
      if (3 !== h) throw new r('Invalid Compact JWS');
      return ae({ payload: f, protected: d, signature: g }, b, c, ad);
    }
    let ag = { s: 1, m: 60, h: 3600, d: 86400, w: 604800, y: 0x1e187e0 },
      ah =
        /^(\+|\-)? ?(\d+|\d+\.\d+) ?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)(?: (ago|from now))?$/i,
      ai = 'check_failed';
    function aj() {
      throw TypeError('Invalid time period format');
    }
    function ak(a) {
      'string' != typeof a && aj();
      let b = ah.exec(a);
      (!b || (b[4] && b[1])) && aj();
      let c = Math.round(parseFloat(b[2]) * ag[b[3][0].toLowerCase()]);
      return (Number.isFinite(c) || aj(), '-' === b[1] || 'ago' === b[4] ? -c : c);
    }
    function al(a, b) {
      if (!Number.isFinite(b)) throw TypeError(`Invalid ${a} input`);
      return b;
    }
    let am = (a) => {
      let b = a.toLowerCase();
      return a.includes('/') ? b : `application/${b}`;
    };
    function an(a, b, c = !1) {
      let d = a[b];
      if (!(void 0 === d && !c)) {
        if ('number' != typeof d) throw new n(`"${b}" claim must be a number`, a, b, 'invalid');
        return d;
      }
    }
    function ao(a, b) {
      throw new n(`unexpected "${b}" claim value`, a, b, ai);
    }
    async function ap(a, b, c) {
      let [d, f] = await af(
        a,
        [
          c &&
            (function (a, b) {
              if (void 0 !== b && (!Array.isArray(b) || b.some((a) => 'string' != typeof a)))
                throw TypeError(`"${a}" option must be an array of strings`);
              return void 0 === b ? void 0 : new Set(b);
            })('algorithms', c.algorithms),
          c?.crit,
        ],
        b,
      );
      if (!f) throw new s('JWTs MUST NOT use unencoded payload');
      let g = (function (a, b, c = {}) {
        let d, f, g;
        try {
          d = JSON.parse(A.decode(b));
        } catch {}
        if (!E(d)) throw new s('JWT Claims Set must be a top-level JSON object');
        let { typ: h } = c;
        if (void 0 !== h && ('string' != typeof a.typ || am(a.typ) !== am(h)))
          throw new n('unexpected "typ" JWT header value', d, 'typ', ai);
        let { requiredClaims: i = [], issuer: j, subject: k, audience: l, maxTokenAge: m } = c,
          p = [...i];
        for (let a of (void 0 !== m && p.push('iat'),
        void 0 !== l && p.push('aud'),
        void 0 !== k && p.push('sub'),
        void 0 !== j && p.push('iss'),
        new Set(p.reverse())))
          if (!Object.hasOwn(d, a)) throw new n(`missing required "${a}" claim`, d, a, 'missing');
        (void 0 === j || (Array.isArray(j) ? j : [j]).includes(d.iss) || ao(d, 'iss'),
          void 0 !== k && d.sub !== k && ao(d, 'sub'),
          void 0 === l ||
            ((f = d.aud),
            (g = 'string' == typeof l ? [l] : l),
            'string' == typeof f ? g.includes(f) : !!Array.isArray(f) && g.some((a) => f.includes(a))) ||
            ao(d, 'aud'));
        let { clockTolerance: q } = c,
          r = 0;
        if ('string' == typeof q) r = ak(q);
        else if (void 0 !== q) {
          if ('number' != typeof q) throw TypeError('Invalid clockTolerance option type');
          r = q;
        }
        al('clockTolerance option', r);
        let { currentDate: t } = c,
          u = al('currentDate option', Math.floor((void 0 === t ? new Date() : t).getTime() / 1e3)),
          v = an(d, 'iat', void 0 !== m),
          w = an(d, 'nbf');
        if (void 0 !== w && w > u + r) throw new n('"nbf" claim timestamp check failed', d, 'nbf', ai);
        let x = an(d, 'exp');
        if (void 0 !== x && x <= u - r) throw new o('"exp" claim timestamp check failed', d, 'exp', ai);
        if (void 0 !== m) {
          let a = u - v;
          if (a - r > al('maxTokenAge option', 'number' == typeof m ? m : ak(m)))
            throw new o('"iat" claim timestamp check failed (too far in the past)', d, 'iat', ai);
          if (a < -r)
            throw new n('"iat" claim timestamp check failed (it should be in the past)', d, 'iat', ai);
        }
        return d;
      })(d.protectedHeader, d.payload, c);
      return { ...d, payload: g };
    }
    function aq(a) {
      return a;
    }
    function ar(a) {
      return a;
    }
    function as() {
      return (a) => a;
    }
    function at(a) {}
    function au(a) {
      throw Error('Unexpected value in exhaustive check');
    }
    function av(a) {}
    function aw(a) {
      let b = Object.values(a).filter((a) => 'number' == typeof a);
      return Object.entries(a)
        .filter(([a, c]) => -1 === b.indexOf(+a))
        .map(([a, b]) => b);
    }
    function ax(a, b = '|') {
      return a.map((a) => a5(a)).join(b);
    }
    function ay(a, b) {
      return 'bigint' == typeof b ? b.toString() : b;
    }
    (a.s([], 72533), a.i(72533), a.s([], 22579), a.i(22579));
    class az {
      constructor(a) {
        ((this._getter = a), (this._value = void 0));
      }
      get value() {
        let a = this._getter;
        return (void 0 !== a && ((this._value = a()), (this._getter = void 0)), this._value);
      }
    }
    function aA(a) {
      return new az(a);
    }
    function aB(a) {
      return null == a;
    }
    function aC(a) {
      let b = +!!a.startsWith('^'),
        c = a.endsWith('$') ? a.length - 1 : a.length;
      return a.slice(b, c);
    }
    function aD(a, b) {
      let c = a / b,
        d = Math.round(c),
        f = 4 * Number.EPSILON * Math.max(Math.abs(c), 1);
      return Math.abs(c - d) < f ? 0 : c - d;
    }
    let aE = Symbol('evaluating');
    function aF(a, b, c) {
      let d;
      Object.defineProperty(a, b, {
        get() {
          if (d !== aE) return (void 0 === d && ((d = aE), (d = c())), d);
        },
        set(c) {
          Object.defineProperty(a, b, { value: c });
        },
        configurable: !0,
      });
    }
    function aG(a) {
      return Object.create(Object.getPrototypeOf(a), Object.getOwnPropertyDescriptors(a));
    }
    function aH(a, b, c) {
      Object.defineProperty(a, b, { value: c, writable: !0, enumerable: !0, configurable: !0 });
    }
    function aI(a) {
      let b = Object.getOwnPropertyDescriptor(a, 'shape');
      return b?.get ? b.get.raw : b?.value;
    }
    function aJ(a) {
      return aI(a._zod.def) ?? a._zod.def.shape;
    }
    function aK(a, b, c) {
      Object.defineProperty(a, b, {
        get() {
          let a = c();
          return (aH(this, b, a), a);
        },
        enumerable: !0,
        configurable: !0,
      });
    }
    function aL(a, b, c) {
      b in a ? aH(a, b, c) : (a[b] = c);
    }
    function aM(a, b, c, d) {
      let f = aJ(b);
      for (let g of c) {
        let c = Object.getOwnPropertyDescriptor(f, g);
        c.enumerable &&
          (c.get
            ? aK(a, g, () => {
                let a = b._zod.def.shape[g];
                return d ? d(a, g) : a;
              })
            : aL(a, g, d ? d(c.value, g) : c.value));
      }
    }
    function aN(...a) {
      let b = {};
      for (let c of a) Object.assign(b, Object.getOwnPropertyDescriptors(c));
      return Object.defineProperties({}, b);
    }
    function aO(a) {
      return aN(a._zod.def);
    }
    function aP(a, b) {
      return b ? b.reduce((a, b) => a?.[b], a) : a;
    }
    function aQ(a) {
      let b = Object.keys(a);
      return Promise.all(b.map((b) => a[b])).then((a) => {
        let c = {};
        for (let d = 0; d < b.length; d++) c[b[d]] = a[d];
        return c;
      });
    }
    function aR(a = 10) {
      let b = 'abcdefghijklmnopqrstuvwxyz',
        c = '';
      for (let d = 0; d < a; d++) c += b[Math.floor(Math.random() * b.length)];
      return c;
    }
    function aS(a) {
      return JSON.stringify(a);
    }
    function aT(a) {
      return a
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
    }
    let aU = 'captureStackTrace' in Error ? Error.captureStackTrace : (...a) => {};
    function aV(a) {
      return 'object' == typeof a && null !== a && !Array.isArray(a);
    }
    let aW = aA(() => {
      if (bT.jitless || ('u' > typeof navigator && navigator?.userAgent?.includes('Cloudflare'))) return !1;
      try {
        return (Function(''), !0);
      } catch (a) {
        return !1;
      }
    });
    function aX(a) {
      if (!1 === aV(a)) return !1;
      let b = a.constructor;
      if (void 0 === b || 'function' != typeof b) return !0;
      let c = b.prototype;
      return !1 !== aV(c) && !1 !== Object.prototype.hasOwnProperty.call(c, 'isPrototypeOf');
    }
    function aY(a) {
      return aX(a)
        ? { ...a }
        : Array.isArray(a)
          ? [...a]
          : a instanceof Map
            ? new Map(a)
            : a instanceof Set
              ? new Set(a)
              : a;
    }
    function aZ(a) {
      let b = 0;
      for (let c in a) Object.prototype.hasOwnProperty.call(a, c) && b++;
      return b;
    }
    let a$ = (a) => {
        let b = typeof a;
        switch (b) {
          case 'undefined':
            return 'undefined';
          case 'string':
            return 'string';
          case 'number':
            return Number.isNaN(a) ? 'nan' : 'number';
          case 'boolean':
            return 'boolean';
          case 'function':
            return 'function';
          case 'bigint':
            return 'bigint';
          case 'symbol':
            return 'symbol';
          case 'object':
            if (Array.isArray(a)) return 'array';
            if (null === a) return 'null';
            if (a.then && 'function' == typeof a.then && a.catch && 'function' == typeof a.catch)
              return 'promise';
            if ('u' > typeof Map && a instanceof Map) return 'map';
            if ('u' > typeof Set && a instanceof Set) return 'set';
            if ('u' > typeof Date && a instanceof Date) return 'date';
            if ('u' > typeof File && a instanceof File) return 'file';
            return 'object';
          default:
            throw Error(`Unknown data type: ${b}`);
        }
      },
      a_ = new Set(['string', 'number', 'symbol']),
      a0 = new Set(['string', 'number', 'bigint', 'boolean', 'symbol', 'undefined']);
    function a1(a) {
      return a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    function a2(a, b, c) {
      let d = new a._zod.constr(b ?? a._zod.def);
      return ((!b || c?.parent) && (d._zod.parent = a), d);
    }
    function a3(a) {
      if (!a) return {};
      if ('string' == typeof a) return { error: () => a };
      if (a?.message !== void 0) {
        if (a?.error !== void 0) throw Error('Cannot specify both `message` and `error` params');
        a.error = a.message;
      }
      return (delete a.message, 'string' == typeof a.error) ? { ...a, error: () => a.error } : a;
    }
    function a4(a) {
      let b;
      return new Proxy(
        {},
        {
          get: (c, d, f) => (b ?? (b = a()), Reflect.get(b, d, f)),
          set: (c, d, f, g) => (b ?? (b = a()), Reflect.set(b, d, f, g)),
          has: (c, d) => (b ?? (b = a()), Reflect.has(b, d)),
          deleteProperty: (c, d) => (b ?? (b = a()), Reflect.deleteProperty(b, d)),
          ownKeys: (c) => (b ?? (b = a()), Reflect.ownKeys(b)),
          getOwnPropertyDescriptor: (c, d) => (b ?? (b = a()), Reflect.getOwnPropertyDescriptor(b, d)),
          defineProperty: (c, d, f) => (b ?? (b = a()), Reflect.defineProperty(b, d, f)),
        },
      );
    }
    function a5(a) {
      return 'bigint' == typeof a ? a.toString() + 'n' : 'string' == typeof a ? `"${a}"` : `${a}`;
    }
    function a6(a) {
      return Object.keys(a).filter((b) => void 0 !== a[b]._zod.optin && 'optional' === a[b]._zod.optout);
    }
    let a7 = {
        safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
        int32: [-0x80000000, 0x7fffffff],
        uint32: [0, 0xffffffff],
        float32: [-34028234663852886e22, 34028234663852886e22],
        float64: [-Number.MAX_VALUE, Number.MAX_VALUE],
      },
      a8 = {
        int64: [BigInt('-9223372036854775808'), BigInt('9223372036854775807')],
        uint64: [BigInt(0), BigInt('18446744073709551615')],
      };
    function a9(a, b) {
      let c = a._zod.def,
        d = c.checks;
      if (d && d.length > 0) throw Error('.pick() cannot be used on object schemas containing refinements');
      let f = {};
      return (aM(f, a, ba(a, b)), a2(a, aN(c, { shape: f, checks: [] })));
    }
    function ba(a, b) {
      let c = aJ(a),
        d = [];
      for (let a of Reflect.ownKeys(b)) {
        if (!Object.getOwnPropertyDescriptor(c, a)?.enumerable)
          throw Error(`Unrecognized key: "${String(a)}"`);
        b[a] && d.push(a);
      }
      return d;
    }
    function bb(a, b) {
      let c = a._zod.def,
        d = c.checks;
      if (d && d.length > 0) throw Error('.omit() cannot be used on object schemas containing refinements');
      let f = new Set(ba(a, b)),
        g = {};
      return (
        aM(
          g,
          a,
          Reflect.ownKeys(aJ(a)).filter((a) => !f.has(a)),
        ),
        a2(a, aN(c, { shape: g, checks: [] }))
      );
    }
    function bc(a, b) {
      if (!aX(b)) throw Error('Invalid input to extend: expected a plain object');
      let c = a._zod.def.checks;
      if (c && c.length > 0) {
        let c = aJ(a);
        for (let a of Reflect.ownKeys(b))
          if (void 0 !== Object.getOwnPropertyDescriptor(c, a))
            throw Error(
              'Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.',
            );
      }
      return a2(a, aN(a._zod.def, { shape: bd(a, b) }));
    }
    function bd(a, b) {
      let c = {};
      aM(c, a, Reflect.ownKeys(aJ(a)));
      for (let a of Reflect.ownKeys(b)) {
        let d = Object.getOwnPropertyDescriptor(b, a);
        d.enumerable && (d.get ? aK(c, a, () => b[a]) : aL(c, a, d.value));
      }
      return c;
    }
    function be(a, b) {
      if (!aX(b)) throw Error('Invalid input to safeExtend: expected a plain object');
      return a2(a, aN(a._zod.def, { shape: bd(a, b) }));
    }
    function bf(a, b) {
      if (!b?._zod?.def)
        throw Error(
          'Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.',
        );
      if (a._zod.def.checks?.length)
        throw Error(
          '.merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.',
        );
      let c = {};
      (aM(c, a, Reflect.ownKeys(aJ(a))), aM(c, b, Reflect.ownKeys(aJ(b))));
      let d = aN(a._zod.def, {
        shape: c,
        get catchall() {
          return b._zod.def.catchall;
        },
        checks: b._zod.def.checks ?? [],
      });
      return a2(a, d);
    }
    function bg(a, b, c, d = 'partial') {
      let f = b._zod.def.checks;
      if (f && f.length > 0) throw Error(`.${d}() cannot be used on object schemas containing refinements`);
      let g = c ? new Set(ba(b, c)) : void 0,
        h = {};
      return (
        aM(
          h,
          b,
          Reflect.ownKeys(aJ(b)),
          a && ((b, c) => (g && !g.has(c) ? b : new a({ type: 'optional', innerType: b }))),
        ),
        a2(b, aN(b._zod.def, { shape: h, checks: [] }))
      );
    }
    function bh(a, b, c) {
      let d = c ? new Set(ba(b, c)) : void 0,
        f = {};
      return (
        aM(f, b, Reflect.ownKeys(aJ(b)), (b, c) =>
          d && !d.has(c) ? b : new a({ type: 'nonoptional', innerType: b }),
        ),
        a2(b, aN(b._zod.def, { shape: f }))
      );
    }
    function bi(a, b = 0) {
      if (!0 === a.aborted) return !0;
      for (let c = b; c < a.issues.length; c++) if (a.issues[c]?.continue !== !0) return !0;
      return !1;
    }
    function bj(a, b = 0) {
      if (!0 === a.aborted) return !0;
      for (let c = b; c < a.issues.length; c++) if (a.issues[c]?.continue === !1) return !0;
      return !1;
    }
    function bk(a, b) {
      return b.map((b) => (b.path ?? (b.path = []), b.path.unshift(a), b));
    }
    function bl(a) {
      return 'string' == typeof a ? a : a?.message;
    }
    function bm(a, b, c) {
      var d;
      for (let f = b; f < a.length; f++) (d = a[f]).schema ?? (d.schema = c);
    }
    function bn(a, b, c) {
      let d = a.inst?._zod?.traits;
      d?.has('$ZodType') && (d.has('$ZodCheck') ? (a.schema ?? (a.schema = a.inst)) : (a.schema = a.inst));
      let f = a.schema !== a.inst ? a.schema?._zod.def?.error : void 0,
        g = a.message
          ? a.message
          : (bl(a.inst?._zod.def?.error?.(a)) ??
            bl(f?.(a)) ??
            bl(b?.error?.(a)) ??
            bl(c.customError?.(a)) ??
            bl(c.localeError?.(a)) ??
            'Invalid input'),
        h = {};
      for (let b of Object.keys(a))
        'inst' !== b &&
          'schema' !== b &&
          'continue' !== b &&
          'input' !== b &&
          '__proto__' !== b &&
          (h[b] = a[b]);
      return (h.path ?? (h.path = []), (h.message = g), b?.reportInput && (h.input = a.input), h);
    }
    function bo(a) {
      return a instanceof Set ? 'set' : a instanceof Map ? 'map' : a instanceof File ? 'file' : 'unknown';
    }
    let bp = /[\uD800-\uDBFF]/;
    function bq(a) {
      let b = a.length;
      if (!bp.test(a)) return b;
      let c = b;
      for (let d = 0; d < b - 1; d++)
        (64512 & a.charCodeAt(d)) == 55296 && (64512 & a.charCodeAt(d + 1)) == 56320 && (c--, d++);
      return c;
    }
    function br(a) {
      return Array.isArray(a) ? 'array' : 'string' == typeof a ? 'string' : 'unknown';
    }
    function bs(a) {
      let b = typeof a;
      switch (b) {
        case 'number':
          return Number.isNaN(a) ? 'nan' : 'number';
        case 'object':
          if (null === a) return 'null';
          if (Array.isArray(a)) return 'array';
          if (a && Object.getPrototypeOf(a) !== Object.prototype && 'constructor' in a && a.constructor)
            return a.constructor.name;
      }
      return b;
    }
    function bt(...a) {
      let [b, c, d] = a;
      return 'string' == typeof b ? { message: b, code: 'custom', input: c, inst: d } : { ...b };
    }
    function bu(a) {
      return Object.entries(a)
        .filter(([a, b]) => Number.isNaN(Number.parseInt(a, 10)))
        .map((a) => a[1]);
    }
    function bv(a) {
      let b = atob(a),
        c = new Uint8Array(b.length);
      for (let a = 0; a < b.length; a++) c[a] = b.charCodeAt(a);
      return c;
    }
    function bw(a) {
      let b = '';
      for (let c = 0; c < a.length; c++) b += String.fromCharCode(a[c]);
      return btoa(b);
    }
    function bx(a) {
      let b = a.replace(/-/g, '+').replace(/_/g, '/'),
        c = '='.repeat((4 - (b.length % 4)) % 4);
      return bv(b + c);
    }
    function by(a) {
      return bw(a).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
    }
    function bz(a) {
      let b = a.replace(/^0x/, '');
      if (b.length % 2 != 0) throw Error('Invalid hex string length');
      let c = new Uint8Array(b.length / 2);
      for (let a = 0; a < b.length; a += 2) c[a / 2] = Number.parseInt(b.slice(a, a + 2), 16);
      return c;
    }
    function bA(a) {
      return Array.from(a)
        .map((a) => a.toString(16).padStart(2, '0'))
        .join('');
    }
    class bB {
      constructor(...a) {}
    }
    function bC(a, b) {
      for (let c in b) {
        let d = Object.getOwnPropertyDescriptor(b, c);
        d.get
          ? Object.defineProperty(a, c, { ...d, enumerable: !1 })
          : (function (a, b, c) {
              Object.defineProperty(a, b, {
                configurable: !0,
                get() {
                  return this == null ? c : bD(this, b, c.bind(this));
                },
                set(a) {
                  bD(this, b, a);
                },
              });
            })(a, c, d.value);
      }
    }
    function bD(a, b, c, d = !0) {
      return (Object.defineProperty(a, b, { configurable: !0, writable: !0, enumerable: d, value: c }), c);
    }
    function bE(a, b, c) {
      return bD(a, b, c, !1);
    }
    function bF(a, b) {
      for (let c in a) {
        let d = a[c];
        Object.defineProperty(b, c, {
          configurable: !0,
          enumerable: !0,
          get() {
            return bD(this, c, d(this));
          },
          set(a) {
            bD(this, c, a);
          },
        });
      }
      return b;
    }
    let bG = !1,
      bH = {
        configurable: !0,
        get() {
          bG = !0;
        },
      };
    function bI(a, b, c) {
      let f = Object.getPrototypeOf(a._zod);
      if (b in f && d !== a._zod) {
        d = void 0;
        return;
      }
      ((d = a._zod),
        Object.defineProperty(f, b, {
          configurable: !0,
          get() {
            Object.defineProperty(this, b, bH);
            let a = bG;
            bG = !1;
            try {
              let d = c(this);
              return (
                bG
                  ? delete this[b]
                  : Object.defineProperty(this, b, { configurable: !0, writable: !0, value: d }),
                (bG = bG || a),
                d
              );
            } catch (c) {
              throw (delete this[b], (bG = bG || a), c);
            }
          },
          set(a) {
            Object.defineProperty(this, b, { configurable: !0, writable: !0, value: a });
          },
        }));
    }
    function bJ(a, b, c, d) {
      let f,
        g = b in (f = Object.getPrototypeOf(a)) ? void 0 : f;
      g &&
        Object.defineProperty(g, b, {
          configurable: !0,
          get() {
            let a = { configurable: !0, writable: !0, enumerable: d, value: void 0 };
            return (
              Object.defineProperty(this, b, a),
              (a.value = c(this)),
              Object.defineProperty(this, b, a),
              a.value
            );
          },
          set(a) {
            Object.defineProperty(this, b, { configurable: !0, writable: !0, enumerable: d, value: a });
          },
        });
    }
    let bK = '~constantCatch';
    function bL(a) {
      let b = () => a;
      return ((b[bK] = !0), b);
    }
    let bM = Object.freeze({ status: 'aborted' }),
      bN = { value: void 0, enumerable: !1 },
      bO = 'captureStackTrace' in Error ? Error : null;
    function bP(a, b, c, d) {
      function f(a) {
        ((this.def = a), (this.constr = k), (this.traits = new Set()));
      }
      f.prototype = {};
      let g = c && new WeakSet();
      function h(d, h) {
        if (d._zod) {
          if (d._zod.traits.has(a)) return;
        } else {
          bN.value = new f(h);
          try {
            Object.defineProperty(d, '_zod', bN);
          } finally {
            bN.value = void 0;
          }
        }
        if ((d._zod.traits.add(a), b(d, h), g)) {
          let a = Object.getPrototypeOf(d),
            b = d._zod.constr.prototype,
            f = a;
          for (; f && f !== b;) f = Object.getPrototypeOf(f);
          let h = f ?? a;
          g.has(h) || (g.add(h), bC(h, c));
        }
        let i = k.prototype;
        for (let a in i) Object.prototype.hasOwnProperty.call(i, a) && (a in d || (d[a] = i[a].bind(d)));
      }
      let i = d?.Parent ?? Object;
      class j extends i {}
      function k(a) {
        let b = d?.Parent
          ? (function (a) {
              let b = bO;
              if (b) {
                let c = b.stackTraceLimit;
                if ('number' == typeof c) {
                  try {
                    b.stackTraceLimit = 0;
                  } catch {
                    return ((bO = null), new a());
                  }
                  try {
                    return new a();
                  } finally {
                    b.stackTraceLimit = c;
                  }
                }
              }
              return new a();
            })(j)
          : this;
        h(b, a);
        let c = b._zod.deferred;
        if (c) {
          for (let a of c) a();
          b._zod.deferred = void 0;
        }
        let f = globalThis.__zod_globalConfig?.postProcessor;
        return (f && f(b), b);
      }
      return (
        Object.defineProperty(j, 'name', { value: a }),
        Object.defineProperty(k, 'init', { value: h }),
        Object.defineProperty(k, Symbol.hasInstance, {
          value: (b) => (!!d?.Parent && b instanceof d.Parent) || b?._zod?.traits?.has(a),
        }),
        Object.defineProperty(k, 'name', { value: a }),
        k
      );
    }
    let bQ = Symbol('zod_brand');
    class bR extends Error {
      constructor() {
        super('Encountered Promise during synchronous parse. Use .parseAsync() instead.');
      }
    }
    class bS extends Error {
      constructor(a) {
        (super(`Encountered unidirectional transform during encode: ${a}`), (this.name = 'ZodEncodeError'));
      }
    }
    (g = globalThis).__zod_globalConfig ?? (g.__zod_globalConfig = {});
    let bT = globalThis.__zod_globalConfig;
    function bU(a) {
      return (a && Object.assign(bT, a), bT);
    }
    a.i(12963);
    let bV = {
        get: function () {
          let a = this._zod;
          return (a.message ?? (a.message = JSON.stringify(a.def, ay, 2)), a.message);
        },
        set: function (a) {
          this._zod.message = a;
        },
        enumerable: !0,
        configurable: !0,
      },
      bW = { value: void 0, enumerable: !1 },
      bX = new WeakSet([Object.prototype, Error.prototype]),
      bY = (a, b) => {
        ((a.name = '$ZodError'),
          (bW.value = b),
          Object.defineProperty(a, 'issues', bW),
          (bW.value = void 0),
          Object.defineProperty(a, 'message', bV));
        let c = Object.getPrototypeOf(a);
        bX.has(c) ||
          (bX.add(c),
          Object.defineProperty(c, 'toString', {
            configurable: !0,
            enumerable: !1,
            get() {
              let a = () => this.message;
              return (
                Object.defineProperty(this, 'toString', { value: a, configurable: !0, writable: !0 }),
                a
              );
            },
            set(a) {
              Object.defineProperty(this, 'toString', { value: a, configurable: !0, writable: !0 });
            },
          }));
      },
      bZ = bP('$ZodError', bY),
      b$ = bP('$ZodError', bY, void 0, { Parent: Error });
    function b_(a, b = (a) => a.message) {
      let c = {},
        d = [];
      for (let h of a.issues)
        if (h.path.length > 0) {
          var f, g;
          ((f = h.path[0]),
          (g = () => []),
          !Object.prototype.hasOwnProperty.call(c, f) &&
            ('__proto__' === f
              ? Object.defineProperty(c, f, { value: g(), writable: !0, enumerable: !0, configurable: !0 })
              : (c[f] = g())),
          c[f]).push(b(h));
        } else d.push(b(h));
      return { formErrors: d, fieldErrors: c };
    }
    function b0(a, b = (a) => a.message) {
      let c = { _errors: [] },
        d = (a, f = []) => {
          for (let g of a.issues)
            if ('invalid_union' === g.code && g.errors.length)
              g.errors.map((a) => d({ issues: a }, [...f, ...g.path]));
            else if ('invalid_key' === g.code) d({ issues: g.issues }, [...f, ...g.path]);
            else if ('invalid_element' === g.code) d({ issues: g.issues }, [...f, ...g.path]);
            else {
              let a = [...f, ...g.path];
              if (0 === a.length) c._errors.push(b(g));
              else {
                let d = c,
                  f = 0;
                for (; f < a.length;) {
                  let c = a[f],
                    h = f === a.length - 1;
                  if ('_errors' === c) {
                    (h && d._errors.push(b(g)), f++);
                    continue;
                  }
                  Object.prototype.hasOwnProperty.call(d, c) ||
                    Object.defineProperty(d, c, {
                      value: { _errors: [] },
                      enumerable: !0,
                      writable: !0,
                      configurable: !0,
                    });
                  let i = d[c];
                  (h && i._errors.push(b(g)), (d = i), f++);
                }
              }
            }
        };
      return (d(a), c);
    }
    function b1(a, b = (a) => a.message) {
      let c = { errors: [] },
        d = (a, f = []) => {
          var g;
          for (let h of a.issues)
            if ('invalid_union' === h.code && h.errors.length)
              h.errors.map((a) => d({ issues: a }, [...f, ...h.path]));
            else if ('invalid_key' === h.code) d({ issues: h.issues }, [...f, ...h.path]);
            else if ('invalid_element' === h.code) d({ issues: h.issues }, [...f, ...h.path]);
            else {
              let a = [...f, ...h.path];
              if (0 === a.length) {
                c.errors.push(b(h));
                continue;
              }
              let d = c,
                i = 0;
              for (; i < a.length;) {
                let c = a[i],
                  f = i === a.length - 1;
                ('string' == typeof c
                  ? (d.properties ?? (d.properties = {}),
                    Object.prototype.hasOwnProperty.call(d.properties, c) ||
                      Object.defineProperty(d.properties, c, {
                        value: { errors: [] },
                        enumerable: !0,
                        writable: !0,
                        configurable: !0,
                      }),
                    (d = d.properties[c]))
                  : (d.items ?? (d.items = []),
                    (g = d.items)[c] ?? (g[c] = { errors: [] }),
                    (d = d.items[c])),
                  f && d.errors.push(b(h)),
                  i++);
              }
            }
        };
      return (d(a), c);
    }
    function b2(a) {
      let b = [];
      for (let c of a.map((a) => ('object' == typeof a ? a.key : a)))
        'number' == typeof c
          ? b.push(`[${c}]`)
          : 'symbol' == typeof c
            ? b.push(`[${JSON.stringify(String(c))}]`)
            : /[^\w$]/.test(c)
              ? b.push(`[${JSON.stringify(c)}]`)
              : (b.length && b.push('.'), b.push(c));
      return b.join('');
    }
    function b3(a) {
      let b = [];
      for (let c of [...a.issues].sort((a, b) => (a.path ?? []).length - (b.path ?? []).length))
        (b.push(`✖ ${c.message}`), c.path?.length && b.push(`  → at ${b2(c.path)}`));
      return b.join('\n');
    }
    function b4(a, b) {
      return { callee: b?.callee ?? a, Err: b?.Err };
    }
    a.s(
      [
        '$ZodError',
        0,
        bZ,
        '$ZodRealError',
        0,
        b$,
        'flattenError',
        0,
        b_,
        'formatError',
        0,
        b0,
        'prettifyError',
        0,
        b3,
        'toDotPath',
        0,
        b2,
        'treeifyError',
        0,
        b1,
      ],
      76747,
    );
    let b5 = (a) => {
        let b = (c, d, f, g) => {
          let h = f ? { ...f, async: !1 } : { async: !1 },
            i = c._zod.run({ value: d, issues: [] }, h);
          if (i instanceof Promise) throw new bR();
          if (i.issues.length) {
            let c = new (g?.Err ?? a)(i.issues.map((a) => bn(a, h, bU())));
            throw (aU(c, g?.callee ?? b), c);
          }
          return i.value;
        };
        return b;
      },
      b6 = b5(b$),
      b7 = (a) => {
        let b = async (c, d, f, g) => {
          let h = f ? { ...f, async: !0 } : { async: !0 },
            i = c._zod.run({ value: d, issues: [] }, h);
          if ((i instanceof Promise && (i = await i), i.issues.length)) {
            let c = new (g?.Err ?? a)(i.issues.map((a) => bn(a, h, bU())));
            throw (aU(c, g?.callee ?? b), c);
          }
          return i.value;
        };
        return b;
      },
      b8 = b7(b$),
      b9 = (a) => (b, c, d) => {
        let f = d ? { ...d, async: !1 } : { async: !1 },
          g = b._zod.run({ value: c, issues: [] }, f);
        if (g instanceof Promise) throw new bR();
        return g.issues.length ? cb(a, g.issues, f) : { success: !0, data: g.value };
      },
      ca = b9(b$);
    function cb(a, b, c) {
      let d;
      return {
        success: !1,
        get error() {
          return (d || ((d = new a(b.map((a) => bn(a, c, bU())))), (b = void 0), (c = void 0)), d);
        },
        set error(e) {
          ((d = e), (b = void 0), (c = void 0));
        },
      };
    }
    let cc = (a) => async (b, c, d) => {
        let f = d ? { ...d, async: !0 } : { async: !0 },
          g = b._zod.run({ value: c, issues: [] }, f);
        return (
          g instanceof Promise && (g = await g),
          g.issues.length ? cb(a, g.issues, f) : { success: !0, data: g.value }
        );
      },
      cd = cc(b$),
      ce = Symbol.for('zod.compile.invalid'),
      cf = Symbol.for('zod.compile.fallback'),
      cg = (a, b, c) => {
        let d = a._zod.bag.validator;
        if (void 0 !== d) {
          if (d(b) !== ce) return !0;
          if (!0 === d.definite && void 0 === c) return !1;
        }
        var f = a,
          g = b,
          h = c;
        let i,
          j = h ? { ...h, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 },
          k = f._zod.bag.fallbackRun;
        if (
          (k
            ? ((j[cf] = !0), (i = k({ value: g, issues: [] }, j)))
            : (i = f._zod.run({ value: g, issues: [] }, j)),
          i instanceof Promise)
        )
          throw new bR();
        return 0 === i.issues.length;
      },
      ch = async (a, b, c) => {
        let d = c ? { ...c, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 },
          f = a._zod.run({ value: b, issues: [] }, d);
        return (f instanceof Promise && (f = await f), 0 === f.issues.length);
      },
      ci = (a) => {
        let b = b5(a),
          c = (a, d, f, g) =>
            b(a, d, f ? { ...f, direction: 'backward' } : { direction: 'backward' }, b4(c, g));
        return c;
      },
      cj = ci(b$),
      ck = (a) => {
        let b = b5(a),
          c = (a, d, f, g) => b(a, d, f, b4(c, g));
        return c;
      },
      cl = ck(b$),
      cm = (a) => {
        let b = b7(a),
          c = async (a, d, f, g) => {
            let h = f ? { ...f, direction: 'backward' } : { direction: 'backward' };
            return await b(a, d, h, b4(c, g));
          };
        return c;
      },
      cn = cm(b$),
      co = (a) => {
        let b = b7(a),
          c = async (a, d, f, g) => await b(a, d, f, b4(c, g));
        return c;
      },
      cp = co(b$),
      cq = (a) => (b, c, d) => {
        let f = d ? { ...d, direction: 'backward' } : { direction: 'backward' };
        return b9(a)(b, c, f);
      },
      cr = cq(b$),
      cs = (a) => (b, c, d) => b9(a)(b, c, d),
      ct = cs(b$),
      cu = (a) => async (b, c, d) => {
        let f = d ? { ...d, direction: 'backward' } : { direction: 'backward' };
        return cc(a)(b, c, f);
      },
      cv = cu(b$),
      cw = (a) => async (b, c, d) => cc(a)(b, c, d),
      cx = cw(b$);
    (a.s(
      [
        '_decode',
        0,
        ck,
        '_decodeAsync',
        0,
        co,
        '_encode',
        0,
        ci,
        '_encodeAsync',
        0,
        cm,
        '_parse',
        0,
        b5,
        '_parseAsync',
        0,
        b7,
        '_safeDecode',
        0,
        cs,
        '_safeDecodeAsync',
        0,
        cw,
        '_safeEncode',
        0,
        cq,
        '_safeEncodeAsync',
        0,
        cu,
        '_safeParse',
        0,
        b9,
        '_safeParseAsync',
        0,
        cc,
        'decode',
        0,
        cl,
        'decodeAsync',
        0,
        cp,
        'encode',
        0,
        cj,
        'encodeAsync',
        0,
        cn,
        'parse',
        0,
        b6,
        'parseAsync',
        0,
        b8,
        'safeDecode',
        0,
        ct,
        'safeDecodeAsync',
        0,
        cx,
        'safeEncode',
        0,
        cr,
        'safeEncodeAsync',
        0,
        cv,
        'safeParse',
        0,
        ca,
        'safeParseAsync',
        0,
        cd,
        'validate',
        0,
        cg,
        'validateAsync',
        0,
        ch,
      ],
      13735,
    ),
      a.i(13735),
      a.i(76747));
    let cy = /^[cC][0-9a-z]{6,}$/,
      cz = /^[0-9a-z]+$/,
      cA = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/,
      cB = /^[0-9a-vA-V]{20}$/,
      cC = /^[A-Za-z0-9]{27}$/,
      cD = /^[a-zA-Z0-9_-]{21}$/;
    function cE(a) {
      return RegExp(`^[a-zA-Z0-9_-]{${a}}$`);
    }
    let cF = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/,
      cG = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/,
      cH = (a) =>
        a
          ? RegExp(
              `^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${a}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`,
            )
          : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/,
      cI = cH(4),
      cJ = cH(6),
      cK = cH(7),
      cL =
        /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/,
      cM = /^[^\s@"]{1,64}@[^\s@]{1,255}$/u;
    function cN() {
      return RegExp(
        '^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$',
        'u',
      );
    }
    let cO =
        /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/,
      cP =
        /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/,
      cQ = (a) => {
        let b = a1(a ?? ':');
        return RegExp(`^(?:[0-9A-F]{2}${b}){5}[0-9A-F]{2}$|^(?:[0-9a-f]{2}${b}){5}[0-9a-f]{2}$`);
      },
      cR =
        /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/,
      cS =
        /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/,
      cT = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/,
      cU = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/,
      cV =
        /^(?=.{1,253}\.?$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[-0-9a-zA-Z]{0,61}[0-9a-zA-Z])?)*\.?$/,
      cW = /^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/,
      cX = /^https?$/,
      cY = /^\+[1-9]\d{6,14}$/,
      cZ = /^\d(?:[ -]?\d){11,18}$/,
      c$ =
        /^(?:AED|AFN|ALL|AMD|AOA|ARS|AUD|AWG|AZN|BAM|BBD|BDT|BHD|BIF|BMD|BND|BOB|BOV|BRL|BSD|BTN|BWP|BYN|BZD|CAD|CDF|CHE|CHF|CHW|CLF|CLP|CNY|COP|COU|CRC|CUP|CVE|CZK|DJF|DKK|DOP|DZD|EGP|ERN|ETB|EUR|FJD|FKP|GBP|GEL|GHS|GIP|GMD|GNF|GTQ|GYD|HKD|HNL|HTG|HUF|IDR|ILS|INR|IQD|IRR|ISK|JMD|JOD|JPY|KES|KGS|KHR|KMF|KPW|KRW|KWD|KYD|KZT|LAK|LBP|LKR|LRD|LSL|LYD|MAD|MDL|MGA|MKD|MMK|MNT|MOP|MRU|MUR|MVR|MWK|MXN|MXV|MYR|MZN|NAD|NGN|NIO|NOK|NPR|NZD|OMR|PAB|PEN|PGK|PHP|PKR|PLN|PYG|QAR|RON|RSD|RUB|RWF|SAR|SBD|SCR|SDG|SEK|SGD|SHP|SLE|SOS|SRD|SSP|STN|SVC|SYP|SZL|THB|TJS|TMT|TND|TOP|TRY|TTD|TWD|TZS|UAH|UGX|USD|USN|UYI|UYU|UYW|UZS|VED|VES|VND|VUV|WST|XAD|XAF|XAG|XAU|XBA|XBB|XBC|XBD|XCD|XCG|XDR|XOF|XPD|XPF|XPT|XSU|XTS|XUA|XXX|YER|ZAR|ZMW|ZWG)$/,
      c_ = /^[A-Z]{2}(?!00|01|99)\d{2}[A-Z0-9]{11,30}$/,
      c0 =
        '(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))',
      c1 = RegExp(`^${c0}$`);
    function c2(a) {
      let b = '(?:[01]\\d|2[0-3]):[0-5]\\d';
      return 'number' == typeof a.precision
        ? -1 === a.precision
          ? `${b}`
          : 0 === a.precision
            ? `${b}:[0-5]\\d`
            : `${b}:[0-5]\\d\\.\\d{${a.precision}}`
        : a.seconds
          ? `${b}:[0-5]\\d(?:\\.\\d+)?`
          : `${b}(?::[0-5]\\d(?:\\.\\d+)?)?`;
    }
    function c3(a) {
      return RegExp(`^${c2(a)}$`);
    }
    function c4(a) {
      let b = ['Z'];
      a.offset && b.push('([+-](?:[01]\\d|2[0-3]):[0-5]\\d)');
      let c = `${c2({ precision: a.precision, seconds: !0 })}(?:${b.join('|')})`,
        d = a.local ? `${c}|${c2({ precision: a.precision })}` : c;
      return RegExp(`^${c0}T(?:${d})$`);
    }
    let c5 = /^[\s\S]{0,}$/,
      c6 = (a) => {
        let b = a ? `[\\s\\S]{${a?.minimum ?? 0},${a?.maximum ?? ''}}` : '[\\s\\S]*';
        return RegExp(`^${b}$`);
      },
      c7 = /^-?\d+n?$/,
      c8 = /^-?\d+$/,
      c9 = /^-?\d+(?:\.\d+)?$/,
      da = /^(?:true|false)$/i,
      db = /^null$/i,
      dc = /^undefined$/i,
      dd = /^[^A-Z]*$/,
      de = /^[^a-z]*$/,
      df = /^[0-9a-fA-F]*$/;
    function dg(a, b) {
      return RegExp(`^[A-Za-z0-9+/]{${a}}${b}$`);
    }
    function dh(a) {
      return RegExp(`^[A-Za-z0-9_-]{${a}}$`);
    }
    let di = dg(22, '=='),
      dj = dh(22),
      dk = dg(27, '='),
      dl = dh(27),
      dm = dg(43, '='),
      dn = dh(43),
      dp = dg(64, ''),
      dq = dh(64),
      dr = dg(86, '=='),
      ds = dh(86);
    a.s(
      [
        'anyString',
        0,
        c5,
        'base64',
        0,
        cT,
        'base64url',
        0,
        cU,
        'bigint',
        0,
        c7,
        'boolean',
        0,
        da,
        'browserEmail',
        0,
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/,
        'cidrv4',
        0,
        cR,
        'cidrv6',
        0,
        cS,
        'creditCard',
        0,
        cZ,
        'cuid',
        0,
        cy,
        'cuid2',
        0,
        cz,
        'currencyCode',
        0,
        c$,
        'date',
        0,
        c1,
        'datetime',
        0,
        c4,
        'domain',
        0,
        cW,
        'duration',
        0,
        cF,
        'e164',
        0,
        cY,
        'email',
        0,
        cL,
        'emoji',
        0,
        cN,
        'extendedDuration',
        0,
        /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/,
        'guid',
        0,
        cG,
        'hex',
        0,
        df,
        'hostname',
        0,
        cV,
        'html5Email',
        0,
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/,
        'httpProtocol',
        0,
        cX,
        'iban',
        0,
        c_,
        'idnEmail',
        0,
        cM,
        'integer',
        0,
        c8,
        'ipv4',
        0,
        cO,
        'ipv6',
        0,
        cP,
        'ksuid',
        0,
        cC,
        'lowercase',
        0,
        dd,
        'mac',
        0,
        cQ,
        'md5_base64',
        0,
        di,
        'md5_base64url',
        0,
        dj,
        'md5_hex',
        0,
        /^[0-9a-fA-F]{32}$/,
        'nanoid',
        0,
        cD,
        'nanoidOfLength',
        0,
        cE,
        'null',
        0,
        db,
        'number',
        0,
        c9,
        'rfc5322Email',
        0,
        /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
        'sha1_base64',
        0,
        dk,
        'sha1_base64url',
        0,
        dl,
        'sha1_hex',
        0,
        /^[0-9a-fA-F]{40}$/,
        'sha256_base64',
        0,
        dm,
        'sha256_base64url',
        0,
        dn,
        'sha256_hex',
        0,
        /^[0-9a-fA-F]{64}$/,
        'sha384_base64',
        0,
        dp,
        'sha384_base64url',
        0,
        dq,
        'sha384_hex',
        0,
        /^[0-9a-fA-F]{96}$/,
        'sha512_base64',
        0,
        dr,
        'sha512_base64url',
        0,
        ds,
        'sha512_hex',
        0,
        /^[0-9a-fA-F]{128}$/,
        'string',
        0,
        c6,
        'time',
        0,
        c3,
        'ulid',
        0,
        cA,
        'undefined',
        0,
        dc,
        'unicodeEmail',
        0,
        cM,
        'uppercase',
        0,
        de,
        'uuid',
        0,
        cH,
        'uuid4',
        0,
        cI,
        'uuid6',
        0,
        cJ,
        'uuid7',
        0,
        cK,
        'xid',
        0,
        cB,
      ],
      56218,
    );
    let dt = bP('$ZodCheck', (a, b) => {
        var c;
        (a._zod ?? (a._zod = {}), (a._zod.def = b), (c = a._zod).onattach ?? (c.onattach = []));
      }),
      du = (a) => {
        let b = a.value;
        return !aB(b) && void 0 !== b.size;
      },
      dv = (a) => {
        let b = a.value;
        return !aB(b) && void 0 !== b.length;
      },
      dw = { number: 'number', bigint: 'bigint', object: 'date' },
      dx = bP('$ZodCheckLessThan', (a, b) => {
        dt.init(a, b);
        let c = dw[typeof b.value];
        a._zod.check = (d) => {
          (b.inclusive ? d.value <= b.value : d.value < b.value) ||
            d.issues.push({
              origin: dw[typeof d.value] ?? c,
              code: 'too_big',
              maximum: 'object' == typeof b.value ? b.value.getTime() : b.value,
              input: d.value,
              inclusive: b.inclusive,
              inst: a,
              continue: !b.abort,
            });
        };
      }),
      dy = bP('$ZodCheckGreaterThan', (a, b) => {
        dt.init(a, b);
        let c = dw[typeof b.value];
        a._zod.check = (d) => {
          (b.inclusive ? d.value >= b.value : d.value > b.value) ||
            d.issues.push({
              origin: dw[typeof d.value] ?? c,
              code: 'too_small',
              minimum: 'object' == typeof b.value ? b.value.getTime() : b.value,
              input: d.value,
              inclusive: b.inclusive,
              inst: a,
              continue: !b.abort,
            });
        };
      }),
      dz = bP('$ZodCheckMultipleOf', (a, b) => {
        (dt.init(a, b),
          (a._zod.check = (c) => {
            if (typeof c.value != typeof b.value)
              throw Error('Cannot mix number and bigint in multiple_of check.');
            ('bigint' == typeof c.value
              ? b.value !== BigInt(0) && c.value % b.value === BigInt(0)
              : 0 === aD(c.value, b.value)) ||
              c.issues.push({
                origin: typeof c.value,
                code: 'not_multiple_of',
                divisor: b.value,
                input: c.value,
                inst: a,
                continue: !b.abort,
              });
          }));
      }),
      dA = bP('$ZodCheckNumberFormat', (a, b) => {
        (dt.init(a, b), (b.format = b.format || 'float64'));
        let c = b.format?.includes('int'),
          d = c ? 'int' : 'number',
          [f, g] = a7[b.format];
        a._zod.check = (h) => {
          let i = h.value;
          if (c) {
            if (!Number.isInteger(i))
              return void h.issues.push({
                expected: d,
                format: b.format,
                code: 'invalid_type',
                continue: !1,
                input: i,
                inst: a,
              });
            if (!Number.isSafeInteger(i))
              return void (i > 0
                ? h.issues.push({
                    input: i,
                    code: 'too_big',
                    maximum: Number.MAX_SAFE_INTEGER,
                    note: 'Integers must be within the safe integer range.',
                    inst: a,
                    origin: d,
                    inclusive: !0,
                    continue: !b.abort,
                  })
                : h.issues.push({
                    input: i,
                    code: 'too_small',
                    minimum: Number.MIN_SAFE_INTEGER,
                    note: 'Integers must be within the safe integer range.',
                    inst: a,
                    origin: d,
                    inclusive: !0,
                    continue: !b.abort,
                  }));
          }
          (i < f &&
            h.issues.push({
              origin: 'number',
              input: i,
              code: 'too_small',
              minimum: f,
              inclusive: !0,
              inst: a,
              continue: !b.abort,
            }),
            i > g &&
              h.issues.push({
                origin: 'number',
                input: i,
                code: 'too_big',
                maximum: g,
                inclusive: !0,
                inst: a,
                continue: !b.abort,
              }));
        };
      }),
      dB = bP('$ZodCheckBigIntFormat', (a, b) => {
        dt.init(a, b);
        let [c, d] = a8[b.format];
        a._zod.check = (f) => {
          let g = f.value;
          (g < c &&
            f.issues.push({
              origin: 'bigint',
              input: g,
              code: 'too_small',
              minimum: c,
              inclusive: !0,
              inst: a,
              continue: !b.abort,
            }),
            g > d &&
              f.issues.push({
                origin: 'bigint',
                input: g,
                code: 'too_big',
                maximum: d,
                inclusive: !0,
                inst: a,
                continue: !b.abort,
              }));
        };
      }),
      dC = bP('$ZodCheckMaxSize', (a, b) => {
        var c;
        (dt.init(a, b),
          (c = a._zod.def).when ?? (c.when = du),
          (a._zod.check = (c) => {
            let d = c.value;
            d.size <= b.maximum ||
              c.issues.push({
                origin: bo(d),
                code: 'too_big',
                maximum: b.maximum,
                inclusive: !0,
                input: d,
                inst: a,
                continue: !b.abort,
              });
          }));
      }),
      dD = bP('$ZodCheckMinSize', (a, b) => {
        var c;
        (dt.init(a, b),
          (c = a._zod.def).when ?? (c.when = du),
          (a._zod.check = (c) => {
            let d = c.value;
            d.size >= b.minimum ||
              c.issues.push({
                origin: bo(d),
                code: 'too_small',
                minimum: b.minimum,
                inclusive: !0,
                input: d,
                inst: a,
                continue: !b.abort,
              });
          }));
      }),
      dE = bP('$ZodCheckSizeEquals', (a, b) => {
        var c;
        (dt.init(a, b),
          (c = a._zod.def).when ?? (c.when = du),
          (a._zod.check = (c) => {
            let d = c.value,
              f = d.size;
            if (f === b.size) return;
            let g = f > b.size;
            c.issues.push({
              origin: bo(d),
              ...(g ? { code: 'too_big', maximum: b.size } : { code: 'too_small', minimum: b.size }),
              inclusive: !0,
              exact: !0,
              input: c.value,
              inst: a,
              continue: !b.abort,
            });
          }));
      }),
      dF = bP('$ZodCheckMaxLength', (a, b) => {
        var c;
        (dt.init(a, b),
          (c = a._zod.def).when ?? (c.when = dv),
          (a._zod.check = (c) => {
            let d = c.value,
              f = d.length;
            if (('string' == typeof d && f > b.maximum ? bq(d) : f) <= b.maximum) return;
            let g = br(d);
            c.issues.push({
              origin: g,
              code: 'too_big',
              maximum: b.maximum,
              inclusive: !0,
              input: d,
              inst: a,
              continue: !b.abort,
            });
          }));
      }),
      dG = bP('$ZodCheckMinLength', (a, b) => {
        var c;
        (dt.init(a, b),
          (c = a._zod.def).when ?? (c.when = dv),
          (a._zod.check = (c) => {
            let d = c.value,
              f = d.length;
            if (('string' == typeof d && f >= b.minimum && f < 2 * b.minimum ? bq(d) : f) >= b.minimum)
              return;
            let g = br(d);
            c.issues.push({
              origin: g,
              code: 'too_small',
              minimum: b.minimum,
              inclusive: !0,
              input: d,
              inst: a,
              continue: !b.abort,
            });
          }));
      }),
      dH = bP('$ZodCheckLengthEquals', (a, b) => {
        var c;
        (dt.init(a, b),
          (c = a._zod.def).when ?? (c.when = dv),
          (a._zod.check = (c) => {
            let d = c.value,
              f = d.length,
              g = 'string' == typeof d && f >= b.length && f <= 2 * b.length ? bq(d) : f;
            if (g === b.length) return;
            let h = br(d),
              i = g > b.length;
            c.issues.push({
              origin: h,
              ...(i ? { code: 'too_big', maximum: b.length } : { code: 'too_small', minimum: b.length }),
              inclusive: !0,
              exact: !0,
              input: c.value,
              inst: a,
              continue: !b.abort,
            });
          }));
      }),
      dI = bP('$ZodCheckStringFormat', (a, b) => {
        var c, d;
        (dt.init(a, b),
          b.pattern
            ? ((c = a._zod).check ??
              (c.check = (c) => {
                ((b.pattern.lastIndex = 0),
                  b.pattern.test(c.value) ||
                    c.issues.push({
                      origin: 'string',
                      code: 'invalid_format',
                      format: b.format,
                      input: c.value,
                      ...(b.pattern ? { pattern: b.pattern.toString() } : {}),
                      inst: a,
                      continue: !b.abort,
                    }));
              }))
            : ((d = a._zod).check ?? (d.check = () => {})));
      }),
      dJ = bP('$ZodCheckRegex', (a, b) => {
        (dI.init(a, b),
          (a._zod.check = (c) => {
            ((b.pattern.lastIndex = 0),
              b.pattern.test(c.value) ||
                c.issues.push({
                  origin: 'string',
                  code: 'invalid_format',
                  format: 'regex',
                  input: c.value,
                  pattern: b.pattern.toString(),
                  inst: a,
                  continue: !b.abort,
                }));
          }));
      }),
      dK = bP('$ZodCheckLowerCase', (a, b) => {
        (b.pattern ?? (b.pattern = dd), dI.init(a, b));
      }),
      dL = bP('$ZodCheckUpperCase', (a, b) => {
        (b.pattern ?? (b.pattern = de), dI.init(a, b));
      }),
      dM = bP('$ZodCheckIncludes', (a, b) => {
        dt.init(a, b);
        let c = a1(b.includes),
          d = new RegExp('number' == typeof b.position ? `^.{${b.position},}${c}` : c);
        ((b.pattern = d),
          (a._zod.check = (c) => {
            c.value.includes(b.includes, b.position) ||
              c.issues.push({
                origin: 'string',
                code: 'invalid_format',
                format: 'includes',
                includes: b.includes,
                input: c.value,
                inst: a,
                continue: !b.abort,
              });
          }));
      }),
      dN = bP('$ZodCheckStartsWith', (a, b) => {
        dt.init(a, b);
        let c = RegExp(`^${a1(b.prefix)}.*`);
        (b.pattern ?? (b.pattern = c),
          (a._zod.check = (c) => {
            c.value.startsWith(b.prefix) ||
              c.issues.push({
                origin: 'string',
                code: 'invalid_format',
                format: 'starts_with',
                prefix: b.prefix,
                input: c.value,
                inst: a,
                continue: !b.abort,
              });
          }));
      }),
      dO = bP('$ZodCheckEndsWith', (a, b) => {
        dt.init(a, b);
        let c = RegExp(`.*${a1(b.suffix)}$`);
        (b.pattern ?? (b.pattern = c),
          (a._zod.check = (c) => {
            c.value.endsWith(b.suffix) ||
              c.issues.push({
                origin: 'string',
                code: 'invalid_format',
                format: 'ends_with',
                suffix: b.suffix,
                input: c.value,
                inst: a,
                continue: !b.abort,
              });
          }));
      });
    function dP(a, b, c) {
      a.issues.length && b.issues.push(...bk(c, a.issues));
    }
    let dQ = bP('$ZodCheckProperty', (a, b) => {
        (dt.init(a, b),
          (a._zod.check = (a) => {
            let c = b.schema._zod.run({ value: a.value[b.property], issues: [] }, {});
            if (c instanceof Promise) return c.then((c) => dP(c, a, b.property));
            dP(c, a, b.property);
          }));
      }),
      dR = bP('$ZodCheckProperties', (a, b) => {
        let c;
        (dt.init(a, b),
          bE(a, Symbol.iterator, function* () {
            yield a;
          }),
          (a._zod.check = (d) => {
            let f;
            if (null == d.value)
              return void d.issues.push({
                expected: 'object',
                code: 'invalid_type',
                input: d.value,
                inst: a,
              });
            c ?? (c = Reflect.ownKeys(b.shape).map((a) => [a, b.shape[a]]));
            let g = d.value;
            for (let [a, b] of c) {
              let c = b._zod.run({ value: g[a], issues: [] }, {});
              c instanceof Promise ? (f ?? (f = []), f.push(c.then((b) => dP(b, d, a)))) : dP(c, d, a);
            }
            if (f) return Promise.all(f).then(() => void 0);
          }));
      }),
      dS = bP('$ZodCheckMimeType', (a, b) => {
        dt.init(a, b);
        let c = new Set(b.mime);
        a._zod.check = (d) => {
          c.has(d.value.type) ||
            d.issues.push({
              code: 'invalid_value',
              values: b.mime,
              input: d.value.type,
              inst: a,
              continue: !b.abort,
            });
        };
      }),
      dT = bP('$ZodCheckOverwrite', (a, b) => {
        (dt.init(a, b),
          (a._zod.check = (a) => {
            a.value = b.tx(a.value);
          }));
      });
    a.s(
      [
        '$ZodCheck',
        0,
        dt,
        '$ZodCheckBigIntFormat',
        0,
        dB,
        '$ZodCheckEndsWith',
        0,
        dO,
        '$ZodCheckGreaterThan',
        0,
        dy,
        '$ZodCheckIncludes',
        0,
        dM,
        '$ZodCheckLengthEquals',
        0,
        dH,
        '$ZodCheckLessThan',
        0,
        dx,
        '$ZodCheckLowerCase',
        0,
        dK,
        '$ZodCheckMaxLength',
        0,
        dF,
        '$ZodCheckMaxSize',
        0,
        dC,
        '$ZodCheckMimeType',
        0,
        dS,
        '$ZodCheckMinLength',
        0,
        dG,
        '$ZodCheckMinSize',
        0,
        dD,
        '$ZodCheckMultipleOf',
        0,
        dz,
        '$ZodCheckNumberFormat',
        0,
        dA,
        '$ZodCheckOverwrite',
        0,
        dT,
        '$ZodCheckProperties',
        0,
        dR,
        '$ZodCheckProperty',
        0,
        dQ,
        '$ZodCheckRegex',
        0,
        dJ,
        '$ZodCheckSizeEquals',
        0,
        dE,
        '$ZodCheckStartsWith',
        0,
        dN,
        '$ZodCheckStringFormat',
        0,
        dI,
        '$ZodCheckUpperCase',
        0,
        dL,
      ],
      72144,
    );
    class dU {
      constructor(a = [], b = {}) {
        ((this.content = []), (this.indent = 0), (this.args = a), (this.closed = b));
      }
      indented(a) {
        this.indent += 1;
        try {
          a(this);
        } finally {
          this.indent -= 1;
        }
      }
      write(a) {
        if ('function' == typeof a) {
          (a(this, { execution: 'sync' }), a(this, { execution: 'async' }));
          return;
        }
        let b = a.split('\n').filter((a) => a),
          c = Math.min(...b.map((a) => a.length - a.trimStart().length));
        for (let a of b.map((a) => a.slice(c)).map((a) => ' '.repeat(2 * this.indent) + a))
          this.content.push(a);
      }
      compile() {
        let a = Function,
          b = this?.content ?? [''];
        return new a(
          ...Object.keys(this.closed),
          `return function (${this.args.join(', ')}) {
${b.join('\n')}
};`,
        )(...Object.values(this.closed));
      }
    }
    a.s(['Doc', 0, dU], 57192);
    let dV = { major: 4, minor: 6, patch: 5 };
    a.s(['version', 0, dV], 903);
    let dW = bP(
        '$ZodType',
        (a, b) => {
          var c;
          (a ?? (a = {}), (a._zod.def = b), (a._zod.bag = a._zod.bag || {}), (a._zod.version = dV));
          let d = a._zod.def.checks,
            f = a._zod.traits.has('$ZodCheck') ? [a, ...(d ?? [])] : d?.length ? [...d] : [];
          for (let b of f) for (let c of b._zod.onattach) c(a);
          if (0 === f.length)
            ((c = a._zod).deferred ?? (c.deferred = []),
              a._zod.deferred?.push(() => {
                a._zod.run = a._zod.parse;
              }));
          else {
            let b = (b, c, d) => {
                let f;
                if (b.memo) return b;
                let g = bi(b);
                for (let h of c) {
                  if (h._zod.def.when) {
                    if (bj(b) || !h._zod.def.when(b)) continue;
                  } else if (g) continue;
                  let c = b.issues.length,
                    i = h._zod.check(b);
                  if (i instanceof Promise && d?.async === !1) throw new bR();
                  if (f || i instanceof Promise)
                    f = (f ?? Promise.resolve()).then(async () => {
                      (await i, b.issues.length !== c && (bm(b.issues, c, a), g || (g = bi(b, c))));
                    });
                  else {
                    if (b.issues.length === c) continue;
                    (bm(b.issues, c, a), g || (g = bi(b, c)));
                  }
                }
                return f ? f.then(() => b) : b;
              },
              c = (c, d, g) => {
                if (bi(c)) return ((c.aborted = !0), c);
                let h = b(d, f, g);
                if (h instanceof Promise) {
                  if (!1 === g.async) throw new bR();
                  return h.then((b) => a._zod.parse(b, g));
                }
                return a._zod.parse(h, g);
              };
            a._zod.run = (d, g) => {
              if (g.skipChecks) return a._zod.parse(d, g);
              if ('backward' === g.direction) {
                let b = a._zod.parse({ value: d.value, issues: [] }, { ...g, skipChecks: !0 });
                return b instanceof Promise ? b.then((a) => c(a, d, g)) : c(b, d, g);
              }
              let h = a._zod.parse(d, g);
              if (h instanceof Promise) {
                if (!1 === g.async) throw new bR();
                return h.then((a) => b(a, f, g));
              }
              return b(h, f, g);
            };
          }
        },
        {
          get '~standard'() {
            return bE(this, '~standard', dZ(this));
          },
          set '~standard'(value) {
            bD(this, '~standard', value);
          },
        },
      ),
      dX = (a, b) => (a.issues.length ? { issues: a.issues.map((a) => bn(a, b, bU())) } : { value: a.value });
    async function dY(a, b) {
      let c = { async: !0 };
      return dX(await a._zod.run({ value: b, issues: [] }, c), c);
    }
    function dZ(a) {
      return {
        validate: (b) => {
          let c = { async: !1 };
          try {
            let d = a._zod.run({ value: b, issues: [] }, c);
            if (!(d instanceof Promise)) return dX(d, c);
          } catch (a) {}
          return dY(a, b);
        },
        vendor: 'zod',
        version: 1,
      };
    }
    let d$ = bP('$ZodString', (a, b) => {
        (dW.init(a, b),
          (a._zod.pattern = b.pattern ?? c5),
          (a._zod.parse = (c, d) => {
            if (b.coerce)
              try {
                c.value = String(c.value);
              } catch (a) {}
            return (
              'string' == typeof c.value ||
                c.issues.push({ expected: 'string', code: 'invalid_type', input: c.value, inst: a }),
              c
            );
          }));
      }),
      d_ = bP('$ZodStringFormat', (a, b) => {
        (dI.init(a, b), d$.init(a, b));
      }),
      d0 = bP('$ZodGUID', (a, b) => {
        (b.pattern ?? (b.pattern = cG), d_.init(a, b));
      }),
      d1 = bP('$ZodUUID', (a, b) => {
        if (b.version) {
          let a = { v1: 1, v2: 2, v3: 3, v4: 4, v5: 5, v6: 6, v7: 7, v8: 8 }[b.version];
          if (void 0 === a) throw Error(`Invalid UUID version: "${b.version}"`);
          b.pattern ?? (b.pattern = cH(a));
        } else b.pattern ?? (b.pattern = cH());
        d_.init(a, b);
      }),
      d2 = bP('$ZodEmail', (a, b) => {
        (b.pattern ?? (b.pattern = cL), d_.init(a, b));
      });
    function d3(a) {
      try {
        if ('u' > typeof URL && 'function' == typeof URL.canParse) return URL.canParse(a);
        return (new URL(a), !0);
      } catch {
        return !1;
      }
    }
    function d4(a, b) {
      return 'normalize' in b || 'hostname' in b || 'protocol' in b ? d5(a, b) : d3(a) || 2;
    }
    function d5(a, b) {
      if (!b.normalize && b.protocol?.source === cX.source && !/^https?:\/\//i.test(a)) return 1;
      try {
        if ('u' > typeof URL) {
          let b = URL;
          if ('function' == typeof b.parse) return b.parse(a) ?? 2;
        }
        return new URL(a);
      } catch {
        return 2;
      }
    }
    let d6 = /[\t\n\r]/g;
    function d7(a) {
      return a.replace(d6, '');
    }
    function d8(a, b) {
      return ((b.lastIndex = 0), b.test(a.hostname));
    }
    function d9(a, b) {
      return ((b.lastIndex = 0), b.test(a.protocol.endsWith(':') ? a.protocol.slice(0, -1) : a.protocol));
    }
    let ea = bP('$ZodURL', (a, b) => {
        (d_.init(a, b),
          (a._zod.check = (c) => {
            try {
              let d = c.value.trim(),
                f = d4(d, b);
              if (1 === f)
                return void c.issues.push({
                  code: 'invalid_format',
                  format: 'url',
                  note: 'Invalid URL format',
                  input: c.value,
                  inst: a,
                  continue: !b.abort,
                });
              if (2 === f)
                return void c.issues.push({
                  code: 'invalid_format',
                  format: 'url',
                  input: c.value,
                  inst: a,
                  continue: !b.abort,
                });
              if (!0 === f) {
                c.value = d7(d);
                return;
              }
              (b.hostname &&
                !d8(f, b.hostname) &&
                c.issues.push({
                  code: 'invalid_format',
                  format: 'url',
                  note: 'Invalid hostname',
                  pattern: b.hostname.source,
                  input: c.value,
                  inst: a,
                  continue: !b.abort,
                }),
                b.protocol &&
                  !d9(f, b.protocol) &&
                  c.issues.push({
                    code: 'invalid_format',
                    format: 'url',
                    note: 'Invalid protocol',
                    pattern: b.protocol.source,
                    input: c.value,
                    inst: a,
                    continue: !b.abort,
                  }),
                (c.value = b.normalize ? f.href : d7(d)));
              return;
            } catch (d) {
              c.issues.push({
                code: 'invalid_format',
                format: 'url',
                input: c.value,
                inst: a,
                continue: !b.abort,
              });
            }
          }));
      }),
      eb = bP('$ZodEmoji', (a, b) => {
        (b.pattern ?? (b.pattern = cN()), d_.init(a, b));
      }),
      ec = bP('$ZodNanoID', (a, b) => {
        if (void 0 !== b.length && (!Number.isInteger(b.length) || b.length < 1))
          throw Error(`Invalid nanoid length: ${b.length}`);
        (b.pattern ?? (b.pattern = void 0 === b.length ? cD : cE(b.length)), d_.init(a, b));
      }),
      ed = bP('$ZodCUID', (a, b) => {
        (b.pattern ?? (b.pattern = cy), d_.init(a, b));
      }),
      ee = bP('$ZodCUID2', (a, b) => {
        (b.pattern ?? (b.pattern = cz), d_.init(a, b));
      }),
      ef = bP('$ZodULID', (a, b) => {
        (b.pattern ?? (b.pattern = cA), d_.init(a, b));
      }),
      eg = bP('$ZodXID', (a, b) => {
        (b.pattern ?? (b.pattern = cB), d_.init(a, b));
      }),
      eh = bP('$ZodKSUID', (a, b) => {
        (b.pattern ?? (b.pattern = cC), d_.init(a, b));
      }),
      ei = bP('$ZodISODateTime', (a, b) => {
        (b.pattern ?? (b.pattern = c4(b)), d_.init(a, b));
      }),
      ej = bP('$ZodISODate', (a, b) => {
        (b.pattern ?? (b.pattern = c1), d_.init(a, b));
      }),
      ek = bP('$ZodISOTime', (a, b) => {
        (b.pattern ?? (b.pattern = c3(b)), d_.init(a, b));
      }),
      el = bP('$ZodISODuration', (a, b) => {
        (b.pattern ?? (b.pattern = cF), d_.init(a, b));
      }),
      em = bP('$ZodIPv4', (a, b) => {
        (b.pattern ?? (b.pattern = cO), d_.init(a, b));
      }),
      en = /^[0-9a-fA-F:.]+$/;
    function eo(a) {
      return !!en.test(a) && d3(`http://[${a}]`);
    }
    let ep = bP('$ZodIPv6', (a, b) => {
        (b.pattern ?? (b.pattern = cP),
          d_.init(a, b),
          (a._zod.check = (c) => {
            eo(c.value) ||
              c.issues.push({
                code: 'invalid_format',
                format: 'ipv6',
                input: c.value,
                inst: a,
                continue: !b.abort,
              });
          }));
      }),
      eq = bP('$ZodMAC', (a, b) => {
        (b.pattern ?? (b.pattern = cQ(b.delimiter)), d_.init(a, b));
      }),
      er = bP('$ZodCIDRv4', (a, b) => {
        (b.pattern ?? (b.pattern = cR), d_.init(a, b));
      });
    function es(a) {
      let b = a.split('/');
      if (2 !== b.length) return !1;
      let [c, d] = b;
      if (!d) return !1;
      let f = Number(d);
      return `${f}` === d && !(f < 0) && !(f > 128) && eo(c);
    }
    let et = bP('$ZodCIDRv6', (a, b) => {
      (b.pattern ?? (b.pattern = cS),
        d_.init(a, b),
        (a._zod.check = (c) => {
          es(c.value) ||
            c.issues.push({
              code: 'invalid_format',
              format: 'cidrv6',
              input: c.value,
              inst: a,
              continue: !b.abort,
            });
        }));
    });
    function eu(a) {
      if ('' === a) return !0;
      if (/\s/.test(a) || a.length % 4 != 0) return !1;
      try {
        return (atob(a), !0);
      } catch {
        return !1;
      }
    }
    let ev = /^[0-9a-zA-Z+/]*={0,2}$/,
      ew = bP('$ZodBase64', (a, b) => {
        (b.pattern ?? (b.pattern = ev),
          d_.init(a, b),
          (a._zod.check = (c) => {
            eu(c.value) ||
              c.issues.push({
                code: 'invalid_format',
                format: 'base64',
                input: c.value,
                inst: a,
                continue: !b.abort,
              });
          }));
      }),
      ex = /^[A-Za-z0-9_-]*$/;
    function ey(a) {
      if (!ex.test(a)) return !1;
      let b = a.replace(/[-_]/g, (a) => ('-' === a ? '+' : '/'));
      return eu(b.padEnd(4 * Math.ceil(b.length / 4), '='));
    }
    let ez = bP('$ZodBase64URL', (a, b) => {
        (b.pattern ?? (b.pattern = ex),
          d_.init(a, b),
          (a._zod.check = (c) => {
            ey(c.value) ||
              c.issues.push({
                code: 'invalid_format',
                format: 'base64url',
                input: c.value,
                inst: a,
                continue: !b.abort,
              });
          }));
      }),
      eA = bP('$ZodE164', (a, b) => {
        (b.pattern ?? (b.pattern = cY), d_.init(a, b));
      }),
      eB = /[- ]/g;
    function eC(a) {
      return (
        !!cZ.test(a) &&
        (function (a) {
          let b = a.length,
            c = 1,
            d = 0;
          for (; b;) {
            let f = a.charCodeAt(--b) - 48;
            ((c ^= 1), (d += c ? [0, 2, 4, 6, 8, 1, 3, 5, 7, 9][f] : f));
          }
          return d % 10 == 0;
        })(a.replace(eB, ''))
      );
    }
    let eD = bP('$ZodCreditCard', (a, b) => {
      (b.pattern ?? (b.pattern = cZ),
        d_.init(a, b),
        (a._zod.check = (c) => {
          eC(c.value) ||
            c.issues.push({
              code: 'invalid_format',
              format: 'credit_card',
              input: c.value,
              inst: a,
              continue: !b.abort,
            });
        }));
    });
    function eE(a) {
      return (
        !!c_.test(a) &&
        (function (a) {
          let b = 0,
            c = a.length;
          for (let d = 4; d < c; d++) {
            let c = a.charCodeAt(d);
            b = (c >= 65 ? 100 * b + (c - 55) : 10 * b + (c - 48)) % 97;
          }
          for (let c = 0; c < 4; c++) {
            let d = a.charCodeAt(c);
            b = (d >= 65 ? 100 * b + (d - 55) : 10 * b + (d - 48)) % 97;
          }
          return 1 === b;
        })(a)
      );
    }
    let eF = bP('$ZodIBAN', (a, b) => {
      (b.pattern ?? (b.pattern = c_),
        d_.init(a, b),
        (a._zod.check = (c) => {
          eE(c.value) ||
            c.issues.push({
              code: 'invalid_format',
              format: 'iban',
              input: c.value,
              inst: a,
              continue: !b.abort,
            });
        }));
    });
    function eG(a, b = null) {
      try {
        let c = a.split('.');
        if (3 !== c.length) return !1;
        let [d] = c;
        if (!d) return !1;
        let f = JSON.parse(atob(d));
        if (('typ' in f && f?.typ !== 'JWT') || !f.alg || (b && (!('alg' in f) || f.alg !== b))) return !1;
        return !0;
      } catch {
        return !1;
      }
    }
    let eH = bP('$ZodJWT', (a, b) => {
        (d_.init(a, b),
          (a._zod.check = (c) => {
            eG(c.value, b.alg) ||
              c.issues.push({
                code: 'invalid_format',
                format: 'jwt',
                input: c.value,
                inst: a,
                continue: !b.abort,
              });
          }));
      }),
      eI = bP('$ZodCustomStringFormat', (a, b) => {
        (d_.init(a, b),
          (a._zod.check = (c) => {
            b.fn(c.value) ||
              c.issues.push({
                code: 'invalid_format',
                format: b.format,
                input: c.value,
                inst: a,
                continue: !b.abort,
              });
          }));
      }),
      eJ = bP('$ZodNumber', (a, b) => {
        (dW.init(a, b),
          (a._zod.pattern = c9),
          (a._zod.parse = (c, d) => {
            if (b.coerce)
              try {
                c.value = Number(c.value);
              } catch (a) {}
            let f = c.value;
            if ('number' == typeof f && !Number.isNaN(f) && Number.isFinite(f)) return c;
            let g =
              'number' == typeof f
                ? Number.isNaN(f)
                  ? 'NaN'
                  : Number.isFinite(f)
                    ? void 0
                    : String(f)
                : void 0;
            return (
              c.issues.push({
                expected: 'number',
                code: 'invalid_type',
                input: f,
                inst: a,
                ...(g ? { received: g } : {}),
              }),
              c
            );
          }));
      }),
      eK = bP('$ZodNumberFormat', (a, b) => {
        (dA.init(a, b), eJ.init(a, b));
      }),
      eL = bP('$ZodBoolean', (a, b) => {
        (dW.init(a, b),
          (a._zod.pattern = da),
          (a._zod.parse = (c, d) => {
            if (b.coerce)
              try {
                c.value = !!c.value;
              } catch (a) {}
            let f = c.value;
            return (
              'boolean' == typeof f ||
                c.issues.push({ expected: 'boolean', code: 'invalid_type', input: f, inst: a }),
              c
            );
          }));
      }),
      eM = bP('$ZodBigInt', (a, b) => {
        (dW.init(a, b),
          (a._zod.pattern = c7),
          (a._zod.parse = (c, d) => {
            if (b.coerce)
              try {
                c.value = BigInt(c.value);
              } catch (a) {}
            return (
              'bigint' == typeof c.value ||
                c.issues.push({ expected: 'bigint', code: 'invalid_type', input: c.value, inst: a }),
              c
            );
          }));
      }),
      eN = bP('$ZodBigIntFormat', (a, b) => {
        (dB.init(a, b), eM.init(a, b));
      }),
      eO = bP('$ZodSymbol', (a, b) => {
        (dW.init(a, b),
          (a._zod.parse = (b, c) => {
            let d = b.value;
            return (
              'symbol' == typeof d ||
                b.issues.push({ expected: 'symbol', code: 'invalid_type', input: d, inst: a }),
              b
            );
          }));
      }),
      eP = bP('$ZodUndefined', (a, b) => {
        (dW.init(a, b),
          (a._zod.pattern = dc),
          (a._zod.values = new Set([void 0])),
          (a._zod.parse = (b, c) => {
            let d = b.value;
            return (
              void 0 === d ||
                b.issues.push({ expected: 'undefined', code: 'invalid_type', input: d, inst: a }),
              b
            );
          }));
      }),
      eQ = bP('$ZodNull', (a, b) => {
        (dW.init(a, b),
          (a._zod.pattern = db),
          (a._zod.values = new Set([null])),
          (a._zod.parse = (b, c) => {
            let d = b.value;
            return (
              null === d || b.issues.push({ expected: 'null', code: 'invalid_type', input: d, inst: a }),
              b
            );
          }));
      }),
      eR = bP('$ZodAny', (a, b) => {
        (dW.init(a, b), (a._zod.parse = (a) => a));
      }),
      eS = bP('$ZodUnknown', (a, b) => {
        (dW.init(a, b), (a._zod.parse = (a) => a));
      }),
      eT = bP('$ZodNever', (a, b) => {
        (dW.init(a, b),
          (a._zod.parse = (b, c) => (
            b.issues.push({ expected: 'never', code: 'invalid_type', input: b.value, inst: a }),
            b
          )));
      }),
      eU = bP('$ZodVoid', (a, b) => {
        (dW.init(a, b),
          (a._zod.parse = (b, c) => {
            let d = b.value;
            return (
              void 0 === d || b.issues.push({ expected: 'void', code: 'invalid_type', input: d, inst: a }),
              b
            );
          }));
      }),
      eV = bP('$ZodDate', (a, b) => {
        (dW.init(a, b),
          (a._zod.parse = (c, d) => {
            if (b.coerce)
              try {
                c.value = new Date(c.value);
              } catch (a) {}
            let f = c.value,
              g = f instanceof Date;
            return (
              (g && !Number.isNaN(f.getTime())) ||
                c.issues.push({
                  expected: 'date',
                  code: 'invalid_type',
                  input: f,
                  ...(g ? { received: 'Invalid Date' } : {}),
                  inst: a,
                }),
              c
            );
          }));
      });
    function eW(a, b, c) {
      (a.issues.length && b.issues.push(...bk(c, a.issues)), (b.value[c] = a.value));
    }
    let eX = bP('$ZodArray', (a, b) => {
      dW.init(a, b);
      let c = bT.memoizer;
      (c?.attach(a),
        (a._zod.parse = (d, f) => {
          let g = d.value;
          if (!Array.isArray(g))
            return (d.issues.push({ expected: 'array', code: 'invalid_type', input: g, inst: a }), d);
          d.value = c ? c.alloc(a, d, Array(g.length), f) : Array(g.length);
          let h = [],
            i = f?.abortEarly;
          for (let a = 0; a < g.length; a++) {
            let c = g[a],
              j = b.element._zod.run({ value: c, issues: [] }, f);
            if (j instanceof Promise) h.push(j.then((b) => eW(b, d, a)));
            else if ((eW(j, d, a), i && 0 !== j.issues.length && bi(j))) break;
          }
          return h.length ? Promise.all(h).then(() => d) : d;
        }));
    });
    function eY(a, b, c, d, f, g) {
      let h = c in d,
        i = 'optional' === g;
      if (h || !i || 'optional' !== f) {
        if (a.issues.length) {
          if (void 0 !== f && i && !h) return;
          b.issues.push(...bk(c, a.issues));
        }
        if (!h && void 0 === f) {
          a.issues.length ||
            b.issues.push({ code: 'invalid_type', expected: 'nonoptional', input: void 0, path: [c] });
          return;
        }
        void 0 === a.value
          ? (h || ('defaulted' === f && !i)) && (b.value[c] = void 0)
          : (b.value[c] = a.value);
      }
    }
    let eZ = [];
    function e$(a) {
      let b = Object.keys(a.shape),
        c = Object.getOwnPropertySymbols(a.shape),
        d = c.length ? c : eZ,
        f = d.length ? [...b, ...d] : b;
      for (let b of f)
        if (!a.shape?.[b]?._zod?.traits?.has('$ZodType'))
          throw Error(`Invalid element at key "${String(b)}": expected a Zod schema`);
      let g = a6(a.shape);
      return {
        ...a,
        allKeys: f,
        symbolKeys: d,
        keySet: new Set(b),
        numKeys: b.length,
        optionalKeys: new Set(g),
      };
    }
    function e_(a, b, c, d, f, g, h) {
      let i = [],
        j = f.keySet,
        k = f.catchall._zod,
        l = k.def.type,
        m = k.optin,
        n = k.optout,
        o = 0;
      for (let f in b) {
        if (h && c.issues.length !== o) {
          if (bi(c, o)) break;
          o = c.issues.length;
        }
        if (j.has(f)) continue;
        if ('__proto__' === f) {
          'never' === l && i.push(f);
          continue;
        }
        if ('never' === l) {
          i.push(f);
          continue;
        }
        let g = k.run({ value: b[f], issues: [] }, d);
        g instanceof Promise ? a.push(g.then((a) => eY(a, c, f, b, m, n))) : eY(g, c, f, b, m, n);
      }
      return (i.length &&
        c.issues.push({ code: 'unrecognized_keys', keys: i, input: b, inst: g, continue: !0 }),
      a.length)
        ? Promise.all(a).then(() => c)
        : c;
    }
    let e0 = bP('$ZodObject', (a, b) => {
        let c;
        dW.init(a, b);
        let d = Object.getOwnPropertyDescriptor(b, 'shape'),
          f = d?.get ? d.get.raw : (b.shape ?? {});
        if (f) {
          let a = () => {
            let c = { ...f };
            return (Object.defineProperty(b, 'shape', { value: c }), (a.raw = c), c);
          };
          ((a.raw = f), Object.defineProperty(b, 'shape', { get: a }));
        }
        let g = aA(() => e$(b));
        bI(a, 'propValues', (a) => {
          let b = a.def.shape,
            c = {};
          for (let a in b) {
            let d = b[a]._zod;
            if (d.values) {
              for (let b of (Object.prototype.hasOwnProperty.call(c, a) || aH(c, a, new Set()), d.values))
                c[a].add(b);
              void 0 !== d.optin && c[a].add(void 0);
            }
          }
          return c;
        });
        let h = b.catchall,
          i = bT.memoizer;
        (i?.attach(a),
          (a._zod.parse = (b, d) => {
            c ?? (c = g.value);
            let f = b.value;
            if (!aV(f))
              return (b.issues.push({ expected: 'object', code: 'invalid_type', input: f, inst: a }), b);
            b.value = i ? i.alloc(a, b, {}, d) : {};
            let j = [],
              k = c.shape,
              l = d?.abortEarly,
              m = b.issues.length;
            for (let a of c.allKeys) {
              if (l && b.issues.length !== m) {
                if (bi(b, m)) break;
                m = b.issues.length;
              }
              if ('__proto__' === a) continue;
              let c = k[a],
                g = c._zod.optin,
                h = c._zod.optout,
                i = c._zod.run({ value: f[a], issues: [] }, d);
              i instanceof Promise ? j.push(i.then((c) => eY(c, b, a, f, g, h))) : eY(i, b, a, f, g, h);
            }
            return h ? e_(j, f, b, d, g.value, a, !0 === l) : j.length ? Promise.all(j).then(() => b) : b;
          }));
      }),
      e1 = bP('$ZodObjectJIT', (a, b) => {
        let c, d;
        e0.init(a, b);
        let f = a._zod.parse,
          g = aA(() => e$(b)),
          h = bT.memoizer,
          i = !bT.jitless,
          j = i && aW.value,
          k = b.catchall;
        a._zod.parse = (l, m) => {
          d ?? (d = g.value);
          let n = l.value;
          return aV(n)
            ? i && j && m?.async === !1 && !0 !== m.jitless
              ? (c ||
                  (c = ((b) => {
                    let c = g.value,
                      d = c.symbolKeys,
                      f = new dU(['payload', 'ctx'], { shape: b, inst: a, memo: h, syms: d }),
                      i = (a) => `shape[${a}]._zod.run({ value: input[${a}], issues: [] }, ctx)`,
                      j = (a, b) => `
          let ${a}_ab = false;
          for (let i = 0; i < ${a}.issues.length; i++) {
            const iss = ${a}.issues[i];
            iss.path = iss.path ? [${b}, ...iss.path] : [${b}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${a}_ab = true;
          }
          if (${a}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
                    f.write('const input = payload.value;');
                    let k = Object.create(null),
                      l = 0;
                    for (let a of c.allKeys) k[a] = `key_${l++}`;
                    for (let a of (f.write(
                      h ? 'const newResult = memo.alloc(inst, payload, {}, ctx);' : 'const newResult = {};',
                    ),
                    c.allKeys)) {
                      if ('__proto__' === a) continue;
                      let c = k[a],
                        g = 'symbol' == typeof a ? `syms[${d.indexOf(a)}]` : aS(a),
                        h = `${g} in input`,
                        l = b[a],
                        m = l?._zod?.optin,
                        n = void 0 !== m,
                        o = l?._zod?.optout === 'optional';
                      if ((f.write(`const ${c} = ${i(g)};`), n && o)) {
                        let a =
                          'optional' === m ? `${c}_present` : `${c}.value !== undefined || ${c}_present`;
                        f.write(`
        const ${c}_present = ${h};
        if (!${c}.issues.length || ${c}_present) {
          if (${c}.issues.length) {${j(c, g)}
          }

          if (${a}) {
            newResult[${g}] = ${c}.value;
          }
        }

      `);
                      } else
                        n
                          ? (f.write(`
        if (${c}.issues.length) {${j(c, g)}
        }
      `),
                            'defaulted' === m
                              ? f.write(`newResult[${g}] = ${c}.value;`)
                              : f.write(`
        if (${c}.value !== undefined || ${h}) {
          newResult[${g}] = ${c}.value;
        }
      `))
                          : f.write(`
        const ${c}_present = ${h};
        if (${c}.issues.length) {${j(c, g)}
        }
        if (!${c}_present && !${c}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${g}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${c}_present) {
          newResult[${g}] = ${c}.value;
        }

      `);
                    }
                    return (f.write('payload.value = newResult;'), f.write('return payload;'), f.compile());
                  })(b.shape)),
                (l = c(l, m)),
                k)
                ? e_([], n, l, m, d, a, m?.abortEarly === !0)
                : l
              : f(l, m)
            : (l.issues.push({ expected: 'object', code: 'invalid_type', input: n, inst: a }), l);
        };
      });
    function e2(a, b, c, d) {
      for (let c of a) if (0 === c.issues.length) return ((b.value = c.value), b);
      let f = a.filter((a) => !bi(a));
      return 1 === f.length
        ? ((b.value = f[0].value), f[0])
        : (b.issues.push({
            code: 'invalid_union',
            input: b.value,
            inst: c,
            errors: a.map((a) => a.issues.map((a) => bn(a, d, bU()))),
          }),
          b);
    }
    let e3 = bP('$ZodUnion', (a, b) => {
      (dW.init(a, b),
        bI(a, 'optin', (a) =>
          a.def.options.some((a) => 'defaulted' === a._zod.optin)
            ? 'defaulted'
            : a.def.options.some((a) => void 0 !== a._zod.optin)
              ? 'optional'
              : void 0,
        ),
        bI(a, 'optout', (a) =>
          a.def.options.some((a) => 'optional' === a._zod.optout) ? 'optional' : void 0,
        ),
        bI(a, 'values', (a) => {
          if (a.def.options.every((a) => a._zod.values))
            return new Set(a.def.options.flatMap((a) => Array.from(a._zod.values)));
        }),
        bI(a, 'pattern', (a) => {
          if (a.def.options.every((a) => a._zod.pattern)) {
            let b = a.def.options.map((a) => a._zod.pattern);
            return RegExp(`^(${b.map((a) => aC(a.source)).join('|')})$`);
          }
        }));
      let c = 1 === b.options.length ? b.options[0]._zod.run : null;
      a._zod.parse = (d, f) => {
        if (c) return c(d, f);
        let g = !1,
          h = [];
        for (let a of b.options) {
          let b = a._zod.run({ value: d.value, issues: [] }, f);
          if (b instanceof Promise) (h.push(b), (g = !0));
          else {
            if (0 === b.issues.length) return b;
            h.push(b);
          }
        }
        return g ? Promise.all(h).then((b) => e2(b, d, a, f)) : e2(h, d, a, f);
      };
    });
    function e4(a, b, c, d) {
      let f = [];
      for (let b = 0; b < a.length; b++) 0 === a[b].issues.length && f.push(b);
      return (
        1 === f.length
          ? (b.value = a[f[0]].value)
          : 0 === f.length
            ? b.issues.push({
                code: 'invalid_union',
                input: b.value,
                inst: c,
                errors: a.map((a) => a.issues.map((a) => bn(a, d, bU()))),
              })
            : b.issues.push({
                code: 'invalid_union',
                input: b.value,
                inst: c,
                errors: [],
                inclusive: !1,
                matches: f,
              }),
        b
      );
    }
    let e5 = bP('$ZodXor', (a, b) => {
      (e3.init(a, b), (b.inclusive = !1));
      let c = 1 === b.options.length ? b.options[0]._zod.run : null;
      a._zod.parse = (d, f) => {
        if (c) return c(d, f);
        let g = !1,
          h = [];
        for (let a of b.options) {
          let b = a._zod.run({ value: d.value, issues: [] }, f);
          b instanceof Promise ? (h.push(b), (g = !0)) : h.push(b);
        }
        return g ? Promise.all(h).then((b) => e4(b, d, a, f)) : e4(h, d, a, f);
      };
    });
    function e6(a, b) {
      let c = a._zod,
        d = c.bag.optionsMap;
      d || ((d = e7(c.def)), (c.bag.optionsMap = d));
      let f = d.get(b);
      if (null === f) throw Error(`Ambiguous discriminator value "${String(b)}"`);
      return f;
    }
    function e7(a) {
      let b = new Map();
      for (let c of a.options) {
        let d = c._zod.propValues?.[a.discriminator];
        if (!d || 0 === d.size)
          throw Error(`Invalid discriminated union option at index "${a.options.indexOf(c)}"`);
        for (let a of d)
          if (b.has(a)) {
            if (void 0 !== a) throw Error(`Duplicate discriminator value "${String(a)}"`);
            b.set(a, null);
          } else b.set(a, c);
      }
      return b;
    }
    let e8 = bP('$ZodDiscriminatedUnion', (a, b) => {
        ((b.inclusive = !1), e3.init(a, b));
        let c = a._zod.parse;
        (bI(a, 'propValues', (a) => {
          let b = {},
            c = 0;
          for (let d of a.def.options) {
            let f = d._zod.propValues;
            if (!f || 0 === Object.keys(f).length)
              throw Error(`Invalid discriminated union option at index "${a.def.options.indexOf(d)}"`);
            for (let [d, g] of (f[a.def.discriminator]?.has(void 0) && c++, Object.entries(f)))
              for (let a of (Object.prototype.hasOwnProperty.call(b, d) || aH(b, d, new Set()), g))
                b[d].add(a);
          }
          return (!a.def.unionFallback && c > 1 && b[a.def.discriminator]?.delete(void 0), b);
        }),
          b.options.forEach((a, c) => {
            let d = aI(a._zod.def);
            if (d && !Object.prototype.hasOwnProperty.call(d, b.discriminator))
              throw Error(`Invalid discriminated union option at index "${c}"`);
          }));
        let d = aA(() => e7(b));
        a._zod.parse = (f, g) => {
          let h = f.value;
          if (!aV(h))
            return (f.issues.push({ code: 'invalid_type', expected: 'object', input: h, inst: a }), f);
          let i = h?.[b.discriminator],
            j = d.value.get(i);
          return j && (void 0 !== i || 'backward' !== g.direction)
            ? j._zod.run(f, g)
            : b.unionFallback || 'backward' === g.direction
              ? c(f, g)
              : (f.issues.push({
                  code: 'invalid_union',
                  errors: [],
                  note: 'No matching discriminator',
                  discriminator: b.discriminator,
                  options: Array.from(d.value.keys()).filter((a) => null !== d.value.get(a)),
                  input: h,
                  path: [b.discriminator],
                  inst: a,
                }),
                f);
        };
      }),
      e9 = bP('$ZodIntersection', (a, b) => {
        (dW.init(a, b),
          (a._zod.parse = (a, c) => {
            let d = a.value,
              f = b.left._zod.run({ value: d, issues: [] }, c),
              g = b.right._zod.run({ value: d, issues: [] }, c);
            return f instanceof Promise || g instanceof Promise
              ? Promise.all([f, g]).then(([b, c]) => fb(a, b, c))
              : fb(a, f, g);
          }));
      });
    function fa(a, b) {
      if (a === b || (a instanceof Date && b instanceof Date && +a == +b)) return { valid: !0, data: a };
      if (aX(a) && aX(b)) {
        let c = Object.keys(b),
          d = Object.keys(a).filter((a) => -1 !== c.indexOf(a)),
          f = { ...a, ...b };
        for (let c of (Object.prototype.hasOwnProperty.call(f, '__proto__') && delete f.__proto__, d)) {
          if ('__proto__' === c) continue;
          let d = fa(a[c], b[c]);
          if (!d.valid) return { valid: !1, mergeErrorPath: [c, ...d.mergeErrorPath] };
          f[c] = d.data;
        }
        return { valid: !0, data: f };
      }
      if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) return { valid: !1, mergeErrorPath: [] };
        let c = [];
        for (let d = 0; d < a.length; d++) {
          let f = fa(a[d], b[d]);
          if (!f.valid) return { valid: !1, mergeErrorPath: [d, ...f.mergeErrorPath] };
          c.push(f.data);
        }
        return { valid: !0, data: c };
      }
      return { valid: !1, mergeErrorPath: [] };
    }
    function fb(a, b, c) {
      let d,
        f = new Map(),
        g = new Map(),
        h = (a, b) => {
          let c;
          if ('unrecognized_keys' !== a.code || a.path?.length)
            if ('invalid_key' !== a.code || 'record' !== a.origin || a.path?.length !== 1) return !1;
            else {
              let b = String(a.path[0]);
              (g.has(b) || g.set(b, a), (c = [b]));
            }
          else (d ?? (d = a), (c = a.keys));
          for (let a of c) (f.has(a) || f.set(a, {}), (f.get(a)[b] = !0));
          return !0;
        };
      for (let c of b.issues) h(c, 'l') || a.issues.push(c);
      for (let b of c.issues) h(b, 'r') || a.issues.push(b);
      let i = [...f].filter(([, a]) => a.l && a.r).map(([a]) => a);
      if (i.length) {
        let b = d ? i.filter((a) => d.keys.includes(a)) : [];
        for (let c of (b.length && a.issues.push({ ...d, keys: b }), i))
          !b.includes(c) && g.has(c) && a.issues.push(g.get(c));
      }
      let j = fa(b.value, c.value);
      if (!j.valid) {
        if (bi(a)) return a;
        throw Error(`Unmergable intersection. Error path: ${JSON.stringify(j.mergeErrorPath)}`);
      }
      return ((a.value = j.data), a);
    }
    let fc = bP('$ZodTuple', (a, b) => {
      dW.init(a, b);
      let c = b.items,
        d = bT.memoizer;
      (d?.attach(a),
        (a._zod.parse = (f, g) => {
          let h = f.value;
          if (!Array.isArray(h))
            return (f.issues.push({ input: h, inst: a, expected: 'tuple', code: 'invalid_type' }), f);
          f.value = d ? d.alloc(a, f, [], g) : [];
          let i = [],
            j = fd(c, 'optin'),
            k = fd(c, 'optout');
          if (!b.rest) {
            if (h.length < j)
              return (
                f.issues.push({
                  code: 'too_small',
                  minimum: j,
                  inclusive: !0,
                  input: h,
                  inst: a,
                  origin: 'array',
                }),
                f
              );
            h.length > c.length &&
              f.issues.push({
                code: 'too_big',
                maximum: c.length,
                inclusive: !0,
                input: h,
                inst: a,
                origin: 'array',
              });
          }
          let l = Array(c.length),
            m = b.rest ? g?.abortEarly : void 0,
            n = !1;
          for (let a = 0; a < c.length; a++) {
            let b = c[a]._zod.run({ value: h[a], issues: [] }, g);
            b instanceof Promise
              ? i.push(
                  b.then((b) => {
                    l[a] = b;
                  }),
                )
              : ((l[a] = b), m && !n && b.issues.length && (n = bi(b)));
          }
          if (b.rest && !n) {
            let a = c.length - 1,
              d = h.slice(c.length),
              j = f.issues.length;
            for (let c of d) {
              if (m && f.issues.length !== j) {
                if (bi(f, j)) break;
                j = f.issues.length;
              }
              a++;
              let d = b.rest._zod.run({ value: c, issues: [] }, g);
              d instanceof Promise ? i.push(d.then((b) => fe(b, f, a))) : fe(d, f, a);
            }
          }
          return i.length ? Promise.all(i).then(() => ff(l, f, c, h, k)) : ff(l, f, c, h, k);
        }));
    });
    function fd(a, b) {
      for (let c = a.length - 1; c >= 0; c--)
        if (!('optin' === b ? void 0 !== a[c]._zod.optin : 'optional' === a[c]._zod.optout)) return c + 1;
      return 0;
    }
    function fe(a, b, c) {
      (a.issues.length && b.issues.push(...bk(c, a.issues)), (b.value[c] = a.value));
    }
    function ff(a, b, c, d, f) {
      for (let g = 0; g < c.length; g++) {
        let h = a[g],
          i = g < d.length;
        if (!i && g >= f && 'optional' === c[g]._zod.optin) {
          b.value.length = g;
          break;
        }
        if (h.issues.length) {
          if (!i && g >= f) {
            b.value.length = g;
            break;
          }
          b.issues.push(...bk(g, h.issues));
        }
        b.value[g] = h.value;
      }
      for (let a = b.value.length - 1; a >= d.length; a--)
        if ('optional' === c[a]._zod.optout && void 0 === b.value[a]) b.value.length = a;
        else break;
      return b;
    }
    let fg = bP('$ZodRecord', (a, b) => {
        dW.init(a, b);
        let c = bT.memoizer;
        (c?.attach(a),
          (a._zod.parse = (d, f) => {
            let g = d.value;
            if (!aX(g))
              return (d.issues.push({ expected: 'record', code: 'invalid_type', input: g, inst: a }), d);
            let h = [],
              i = b.keyType._zod.values;
            if (i && !b.partial) {
              let j;
              d.value = c ? c.alloc(a, d, {}, f) : {};
              let k = new Set();
              for (let c of i)
                if ('string' == typeof c || 'number' == typeof c || 'symbol' == typeof c) {
                  if ((k.add('number' == typeof c ? c.toString() : c), '__proto__' === c)) continue;
                  let i = b.keyType._zod.run({ value: c, issues: [] }, f);
                  if (i instanceof Promise)
                    throw Error('Async schemas not supported in object keys currently');
                  if (i.issues.length) {
                    d.issues.push({
                      code: 'invalid_key',
                      origin: 'record',
                      issues: i.issues.map((a) => bn(a, f, bU())),
                      input: c,
                      path: [c],
                      inst: a,
                    });
                    continue;
                  }
                  let j = i.value;
                  if ('__proto__' === j) continue;
                  let l = b.valueType._zod.run({ value: g[c], issues: [] }, f);
                  l instanceof Promise
                    ? h.push(
                        l.then((a) => {
                          (a.issues.length && d.issues.push(...bk(c, a.issues)), (d.value[j] = a.value));
                        }),
                      )
                    : (l.issues.length && d.issues.push(...bk(c, l.issues)), (d.value[j] = l.value));
                }
              for (let a in g)
                if (!k.has(a))
                  if ('loose' === b.mode) {
                    if ('__proto__' === a) continue;
                    d.value[a] = g[a];
                  } else (j = j ?? []).push(a);
              j &&
                j.length > 0 &&
                d.issues.push({ code: 'unrecognized_keys', input: g, inst: a, keys: j, continue: !0 });
            } else {
              let j;
              for (let k of ((d.value = c ? c.alloc(a, d, {}, f) : {}), Reflect.ownKeys(g))) {
                if ('__proto__' === k || !Object.prototype.propertyIsEnumerable.call(g, k)) continue;
                let c = b.keyType._zod.run({ value: k, issues: [] }, f);
                if (c instanceof Promise) throw Error('Async schemas not supported in object keys currently');
                if ('string' == typeof k && c9.test(k) && c.issues.length) {
                  let a = b.keyType._zod.run({ value: Number(k), issues: [] }, f);
                  if (a instanceof Promise)
                    throw Error('Async schemas not supported in object keys currently');
                  0 === a.issues.length && (c = a);
                }
                if (c.issues.length) {
                  'loose' === b.mode
                    ? (d.value[k] = g[k])
                    : i
                      ? (j = j ?? []).push(k)
                      : d.issues.push({
                          code: 'invalid_key',
                          origin: 'record',
                          issues: c.issues.map((a) => bn(a, f, bU())),
                          input: k,
                          path: [k],
                          inst: a,
                        });
                  continue;
                }
                let l = c.value;
                if ('__proto__' === l) continue;
                let m = b.valueType._zod.run({ value: g[k], issues: [] }, f);
                m instanceof Promise
                  ? h.push(
                      m.then((a) => {
                        (a.issues.length && d.issues.push(...bk(k, a.issues)), (d.value[l] = a.value));
                      }),
                    )
                  : (m.issues.length && d.issues.push(...bk(k, m.issues)), (d.value[l] = m.value));
              }
              j &&
                j.length > 0 &&
                d.issues.push({ code: 'unrecognized_keys', input: g, inst: a, keys: j, continue: !0 });
            }
            return h.length ? Promise.all(h).then(() => d) : d;
          }));
      }),
      fh = bP('$ZodMap', (a, b) => {
        dW.init(a, b);
        let c = bT.memoizer;
        (c?.attach(a),
          (a._zod.parse = (d, f) => {
            let g = d.value;
            if (!(g instanceof Map))
              return (d.issues.push({ expected: 'map', code: 'invalid_type', input: g, inst: a }), d);
            let h = [];
            d.value = c ? c.alloc(a, d, new Map(), f) : new Map();
            let i = f?.abortEarly,
              j = d.issues.length;
            for (let [c, k] of g) {
              if (i && d.issues.length !== j) {
                if (bi(d, j)) break;
                j = d.issues.length;
              }
              let l = b.keyType._zod.run({ value: c, issues: [] }, f),
                m = b.valueType._zod.run({ value: k, issues: [] }, f);
              l instanceof Promise || m instanceof Promise
                ? h.push(
                    Promise.all([l, m]).then(([b, h]) => {
                      fi(b, h, d, c, g, a, f);
                    }),
                  )
                : fi(l, m, d, c, g, a, f);
            }
            return h.length ? Promise.all(h).then(() => d) : d;
          }));
      });
    function fi(a, b, c, d, f, g, h) {
      (a.issues.length &&
        (a_.has(typeof d)
          ? c.issues.push(...bk(d, a.issues))
          : c.issues.push({
              code: 'invalid_key',
              origin: 'map',
              input: f,
              inst: g,
              issues: a.issues.map((a) => bn(a, h, bU())),
            })),
        b.issues.length &&
          (a_.has(typeof d)
            ? c.issues.push(...bk(d, b.issues))
            : c.issues.push({
                origin: 'map',
                code: 'invalid_element',
                input: f,
                inst: g,
                key: d,
                issues: b.issues.map((a) => bn(a, h, bU())),
              })),
        c.value.set(a.value, b.value));
    }
    let fj = bP('$ZodSet', (a, b) => {
      dW.init(a, b);
      let c = bT.memoizer;
      (c?.attach(a),
        (a._zod.parse = (d, f) => {
          let g = d.value;
          if (!(g instanceof Set))
            return (d.issues.push({ input: g, inst: a, expected: 'set', code: 'invalid_type' }), d);
          let h = [];
          d.value = c ? c.alloc(a, d, new Set(), f) : new Set();
          let i = f?.abortEarly,
            j = d.issues.length;
          for (let a of g) {
            if (i && d.issues.length !== j) {
              if (bi(d, j)) break;
              j = d.issues.length;
            }
            let c = b.valueType._zod.run({ value: a, issues: [] }, f);
            c instanceof Promise ? h.push(c.then((a) => fk(a, d))) : fk(c, d);
          }
          return h.length ? Promise.all(h).then(() => d) : d;
        }));
    });
    function fk(a, b) {
      (a.issues.length && b.issues.push(...a.issues), b.value.add(a.value));
    }
    let fl = bP('$ZodEnum', (a, b) => {
        dW.init(a, b);
        let c = aw(b.entries),
          d = new Set(c);
        ((a._zod.values = d),
          bI(a, 'pattern', (a) => {
            let b = aw(a.def.entries).filter((a) => a_.has(typeof a));
            return new RegExp(b.length ? `^(${b.map((a) => a1(a.toString())).join('|')})$` : '^[^\\s\\S]$');
          }),
          (a._zod.parse = (b, f) => {
            let g = b.value;
            return (d.has(g) || b.issues.push({ code: 'invalid_value', values: c, input: g, inst: a }), b);
          }));
      }),
      fm = bP('$ZodLiteral', (a, b) => {
        dW.init(a, b);
        let c = new Set(b.values);
        ((a._zod.values = c),
          bI(a, 'pattern', (a) => {
            let b = a.def.values;
            return new RegExp(
              b.length
                ? `^(${b.map((a) => ('string' == typeof a ? a1(a) : a ? a1(a.toString()) : String(a))).join('|')})$`
                : '^[^\\s\\S]$',
            );
          }),
          (a._zod.parse = (d, f) => {
            let g = d.value;
            return (
              c.has(g) || d.issues.push({ code: 'invalid_value', values: b.values, input: g, inst: a }),
              d
            );
          }));
      }),
      fn = bP('$ZodFile', (a, b) => {
        (dW.init(a, b),
          (a._zod.parse = (b, c) => {
            let d = b.value;
            return (
              d instanceof File ||
                b.issues.push({ expected: 'file', code: 'invalid_type', input: d, inst: a }),
              b
            );
          }));
      }),
      fo = bP('$ZodTransform', (a, b) => {
        (dW.init(a, b),
          (a._zod.optin = 'optional'),
          bT.memoizer?.guard(a),
          (a._zod.parse = (c, d) => {
            if ('backward' === d.direction) throw new bS(a.constructor.name);
            let f = b.transform(c.value, c);
            if (d.async)
              return (f instanceof Promise ? f : Promise.resolve(f)).then((a) => ((c.value = a), c));
            if (f instanceof Promise) throw new bR();
            return ((c.value = f), c);
          }));
      });
    function fp(a, b) {
      return ((a.value = b.issues.length ? void 0 : b.value), a);
    }
    let fq = bP('$ZodOptional', (a, b) => {
        (dW.init(a, b),
          bI(a, 'optin', (a) => ('defaulted' === a.def.innerType._zod.optin ? 'defaulted' : 'optional')),
          (a._zod.optout = 'optional'),
          bI(a, 'values', (a) => {
            let b = a.def.innerType._zod.values;
            return b ? new Set([...b, void 0]) : void 0;
          }),
          bI(a, 'pattern', (a) => {
            let b = a.def.innerType._zod.pattern;
            return b ? RegExp(`^(${aC(b.source)})?$`) : void 0;
          }),
          (a._zod.parse = (a, c) => {
            if (void 0 === a.value) {
              if ('defaulted' !== b.innerType._zod.optin) return a;
              let d = b.innerType._zod.run({ value: a.value, issues: [] }, c);
              return d instanceof Promise ? d.then((b) => fp(a, b)) : fp(a, d);
            }
            return b.innerType._zod.run(a, c);
          }));
      }),
      fr = bP('$ZodExactOptional', (a, b) => {
        (fq.init(a, b),
          bI(a, 'values', (a) => a.def.innerType._zod.values),
          bI(a, 'pattern', (a) => a.def.innerType._zod.pattern),
          (a._zod.parse = (a, c) => b.innerType._zod.run(a, c)));
      }),
      fs = bP('$ZodNullable', (a, b) => {
        (dW.init(a, b),
          bI(a, 'optin', (a) => a.def.innerType._zod.optin),
          bI(a, 'optout', (a) => a.def.innerType._zod.optout),
          bI(a, 'pattern', (a) => {
            let b = a.def.innerType._zod.pattern;
            return b ? RegExp(`^(${aC(b.source)}|null)$`) : void 0;
          }),
          bI(a, 'values', (a) =>
            a.def.innerType._zod.values ? new Set([...a.def.innerType._zod.values, null]) : void 0,
          ),
          (a._zod.parse = (a, c) => (null === a.value ? a : b.innerType._zod.run(a, c))));
      }),
      ft = bP('$ZodDefault', (a, b) => {
        (dW.init(a, b),
          (a._zod.optin = 'defaulted'),
          bI(a, 'values', (a) => a.def.innerType._zod.values),
          (a._zod.parse = (a, c) => {
            if ('backward' === c.direction) return b.innerType._zod.run(a, c);
            if (void 0 === a.value) return ((a.value = b.defaultValue), a);
            let d = b.innerType._zod.run(a, c);
            return d instanceof Promise ? d.then((a) => fu(a, b)) : fu(d, b);
          }));
      });
    function fu(a, b) {
      return (void 0 === a.value && (a.value = b.defaultValue), a);
    }
    let fv = bP('$ZodPrefault', (a, b) => {
        (dW.init(a, b),
          (a._zod.optin = 'defaulted'),
          bI(a, 'values', (a) => a.def.innerType._zod.values),
          (a._zod.parse = (a, c) => (
            'backward' === c.direction || (void 0 === a.value && (a.value = b.defaultValue)),
            b.innerType._zod.run(a, c)
          )));
      }),
      fw = bP('$ZodNonOptional', (a, b) => {
        (dW.init(a, b),
          bI(a, 'values', (a) => {
            let b = a.def.innerType._zod.values;
            return b ? new Set([...b].filter((a) => void 0 !== a)) : void 0;
          }),
          (a._zod.parse = (c, d) => {
            let f = b.innerType._zod.run(c, d);
            return f instanceof Promise ? f.then((b) => fx(b, a)) : fx(f, a);
          }));
      });
    function fx(a, b) {
      return (
        a.issues.length ||
          void 0 !== a.value ||
          a.issues.push({ code: 'invalid_type', expected: 'nonoptional', input: a.value, inst: b }),
        a
      );
    }
    let fy = bP('$ZodSuccess', (a, b) => {
      (dW.init(a, b),
        (a._zod.parse = (a, c) => {
          if ('backward' === c.direction) throw new bS('ZodSuccess');
          let d = b.innerType._zod.run(a, c);
          return d instanceof Promise
            ? d.then((b) => ((a.value = 0 === b.issues.length), a))
            : ((a.value = 0 === d.issues.length), a);
        }));
    });
    function fz(a, b, c, d) {
      return (
        b.issues.length
          ? (a.value = c.catchValue({
              ...b,
              value: a.value,
              error: { issues: b.issues.map((a) => bn(a, d, bU())) },
              input: a.value,
            }))
          : ((a.value = b.value), b.memo && (a.memo = !0)),
        a
      );
    }
    let fA = bP('$ZodCatch', (a, b) => {
        (dW.init(a, b),
          bI(a, 'optin', (a) => ('defaulted' === a.def.innerType._zod.optin ? 'defaulted' : 'optional')),
          bI(a, 'optout', (a) => a.def.innerType._zod.optout),
          bI(a, 'values', (a) => a.def.innerType._zod.values),
          (a._zod.parse = (a, c) => {
            if ('backward' === c.direction) return b.innerType._zod.run(a, c);
            let d = b.innerType._zod.run({ value: a.value, issues: [] }, c);
            return d instanceof Promise ? d.then((d) => fz(a, d, b, c)) : fz(a, d, b, c);
          }));
      }),
      fB = bP('$ZodNaN', (a, b) => {
        (dW.init(a, b),
          (a._zod.parse = (b, c) => (
            ('number' == typeof b.value && Number.isNaN(b.value)) ||
              b.issues.push({ input: b.value, inst: a, expected: 'nan', code: 'invalid_type' }),
            b
          )));
      }),
      fC = bP('$ZodPipe', (a, b) => {
        (dW.init(a, b),
          bI(a, 'values', (a) => a.def.in._zod.values),
          bI(a, 'optin', (a) => a.def.in._zod.optin),
          bI(a, 'optout', (a) => a.def.out._zod.optout),
          bI(a, 'propValues', (a) => a.def.in._zod.propValues),
          (a._zod.parse = (a, c) => {
            if ('backward' === c.direction) {
              let d = b.out._zod.run(a, c);
              return d instanceof Promise ? d.then((a) => fD(a, b.in, c)) : fD(d, b.in, c);
            }
            let d = b.in._zod.run(a, c);
            return d instanceof Promise ? d.then((a) => fD(a, b.out, c)) : fD(d, b.out, c);
          }));
      });
    function fD(a, b, c) {
      return a.issues.some((a) => 'unrecognized_keys' !== a.code)
        ? ((a.aborted = !0), a)
        : b._zod.run({ value: a.value, issues: a.issues }, c);
    }
    let fE = bP('$ZodCodec', (a, b) => {
      (dW.init(a, b),
        bI(a, 'values', (a) => a.def.in._zod.values),
        bI(a, 'optin', (a) => a.def.in._zod.optin),
        bI(a, 'optout', (a) => a.def.out._zod.optout),
        bI(a, 'propValues', (a) => a.def.in._zod.propValues),
        (a._zod.parse = (a, c) => {
          if ('forward' === (c.direction || 'forward')) {
            let d = b.in._zod.run(a, c);
            return d instanceof Promise ? d.then((a) => fF(a, b, c)) : fF(d, b, c);
          }
          {
            let d = b.out._zod.run(a, c);
            return d instanceof Promise ? d.then((a) => fF(a, b, c)) : fF(d, b, c);
          }
        }));
    });
    function fF(a, b, c) {
      if (a.issues.length) return ((a.aborted = !0), a);
      if ('forward' === (c.direction || 'forward')) {
        let d = b.transform(a.value, a);
        return d instanceof Promise ? d.then((d) => fG(a, d, b.out, c)) : fG(a, d, b.out, c);
      }
      {
        let d = b.reverseTransform(a.value, a);
        return d instanceof Promise ? d.then((d) => fG(a, d, b.in, c)) : fG(a, d, b.in, c);
      }
    }
    function fG(a, b, c, d) {
      return a.issues.length ? ((a.aborted = !0), a) : c._zod.run({ value: b, issues: a.issues }, d);
    }
    let fH = bP('$ZodPreprocess', (a, b) => {
        fC.init(a, b);
      }),
      fI = bP('$ZodReadonly', (a, b) => {
        (dW.init(a, b),
          bI(a, 'propValues', (a) => a.def.innerType._zod.propValues),
          bI(a, 'values', (a) => a.def.innerType._zod.values),
          bI(a, 'optin', (a) => a.def.innerType?._zod?.optin),
          bI(a, 'optout', (a) => a.def.innerType?._zod?.optout),
          (a._zod.parse = (a, c) => {
            if ('backward' === c.direction) return b.innerType._zod.run(a, c);
            let d = b.innerType._zod.run(a, c);
            return d instanceof Promise ? d.then(fJ) : fJ(d);
          }));
      });
    function fJ(a) {
      return (a.memo || (a.value = Object.freeze(a.value)), a);
    }
    let fK = bP('$ZodTemplateLiteral', (a, b) => {
        dW.init(a, b);
        let c = [];
        for (let a of b.parts)
          if ('object' == typeof a && null !== a) {
            let b = (function a(b) {
              let c = b._zod.def,
                d = b._zod.pattern?.source,
                f = c.innerType ?? b._zod.innerType;
              if (f) {
                let b = f._zod.pattern?.source,
                  c = a(f);
                return d && b && c && c !== b ? d.replace(aC(b), () => aC(c)) : d;
              }
              if (c.options) {
                let b = c.options.map(a);
                if (b.every(Boolean)) return `^(${b.map((a) => aC(a)).join('|')})$`;
              }
              return (function (a) {
                let b,
                  c,
                  d = a._zod.def,
                  f = d.pattern,
                  g = !!d.format?.includes('int');
                for (let a of d.checks ?? []) {
                  let d = a._zod.def;
                  (d.pattern && (f = d.pattern), g || (g = !!d.format?.includes('int')));
                  let h = d.minimum ?? d.length,
                    i = d.maximum ?? d.length;
                  (void 0 !== h && (void 0 === b || h > b) && (b = h),
                    void 0 !== i && (void 0 === c || i < c) && (c = i));
                }
                if (f) return f.source;
                if (void 0 !== b && void 0 !== c && b > c) return '(?!)';
                if (void 0 !== b || void 0 !== c) return c6({ minimum: b, maximum: c }).source;
                let h = a._zod.pattern;
                return (g && h === c9 ? c8 : h)?.source;
              })(b);
            })(a);
            if (!b)
              throw Error(`Invalid template literal part, no pattern found: ${[...a._zod.traits].shift()}`);
            c.push(aC(b));
          } else if (null === a || a0.has(typeof a)) c.push(a1(`${a}`));
          else throw Error(`Invalid template literal part: ${a}`);
        ((a._zod.pattern = RegExp(`^${c.join('')}$`)),
          (a._zod.parse = (c, d) => (
            'string' != typeof c.value
              ? c.issues.push({ input: c.value, inst: a, expected: 'string', code: 'invalid_type' })
              : ((a._zod.pattern.lastIndex = 0),
                a._zod.pattern.test(c.value) ||
                  c.issues.push({
                    input: c.value,
                    inst: a,
                    code: 'invalid_format',
                    format: b.format ?? 'template_literal',
                    pattern: a._zod.pattern.source,
                  })),
            c
          )));
      }),
      fL = bP(
        '$ZodFunction',
        (a, b) => (
          dW.init(a, b),
          Object.defineProperty(a, '_def', { value: b }),
          (a._zod.def = b),
          (a.implement = (b) => {
            if ('function' != typeof b) throw Error('implement() must be called with a function');
            return Object.defineProperty(
              function (...c) {
                let d = Reflect.apply(b, this, a._def.input ? b6(a._def.input, c) : c);
                return a._def.output ? b6(a._def.output, d) : d;
              },
              '_zod',
              { value: a._zod, enumerable: !1 },
            );
          }),
          (a.implementAsync = (b) => {
            if ('function' != typeof b) throw Error('implementAsync() must be called with a function');
            return Object.defineProperty(
              async function (...c) {
                let d = a._def.input ? await b8(a._def.input, c) : c,
                  f = await Reflect.apply(b, this, d);
                return a._def.output ? await b8(a._def.output, f) : f;
              },
              '_zod',
              { value: a._zod, enumerable: !1 },
            );
          }),
          (a._zod.parse = (b, c) => (
            'function' != typeof b.value
              ? b.issues.push({ code: 'invalid_type', expected: 'function', input: b.value, inst: a })
              : a._def.output && 'promise' === a._def.output._zod.def.type
                ? (b.value = a.implementAsync(b.value))
                : (b.value = a.implement(b.value)),
            b
          )),
          (a.input = (...b) => {
            let c = a.constructor;
            return new c(
              Array.isArray(b[0])
                ? {
                    type: 'function',
                    input: new fc({ type: 'tuple', items: b[0], rest: b[1] }),
                    output: a._def.output,
                  }
                : { type: 'function', input: b[0], output: a._def.output },
            );
          }),
          (a.output = (b) => new a.constructor({ type: 'function', input: a._def.input, output: b })),
          a
        ),
      ),
      fM = bP('$ZodPromise', (a, b) => {
        (dW.init(a, b),
          (a._zod.parse = (a, c) =>
            Promise.resolve(a.value).then((a) => b.innerType._zod.run({ value: a, issues: [] }, c))));
      }),
      fN = bP('$ZodLazy', (a, b) => {
        (dW.init(a, b),
          aF(a._zod, 'innerType', () => (b._cachedInner || (b._cachedInner = b.getter()), b._cachedInner)),
          bI(a, 'pattern', (a) => a.innerType?._zod?.pattern),
          bI(a, 'propValues', (a) => a.innerType?._zod?.propValues),
          bI(a, 'optin', (a) => a.innerType?._zod?.optin ?? void 0),
          bI(a, 'optout', (a) => a.innerType?._zod?.optout ?? void 0),
          (a._zod.parse = (b, c) => a._zod.innerType._zod.run(b, c)));
      }),
      fO = bP('$ZodCustom', (a, b) => {
        (dt.init(a, b),
          dW.init(a, b),
          (a._zod.parse = (a, b) => a),
          (a._zod.check = (c) => {
            let d = c.value,
              f = b.fn(d);
            if (f instanceof Promise) return f.then((b) => fP(b, c, d, a));
            fP(f, c, d, a);
          }));
      });
    function fP(a, b, c, d) {
      if (!a) {
        let a = {
          code: 'custom',
          input: c,
          inst: d,
          path: [...(d._zod.def.path ?? [])],
          continue: !d._zod.def.abort,
        };
        (d._zod.def.params && (a.params = d._zod.def.params), b.issues.push(bt(a)));
      }
    }
    (a.s(
      [
        '$ZodAny',
        0,
        eR,
        '$ZodArray',
        0,
        eX,
        '$ZodBase64',
        0,
        ew,
        '$ZodBase64URL',
        0,
        ez,
        '$ZodBigInt',
        0,
        eM,
        '$ZodBigIntFormat',
        0,
        eN,
        '$ZodBoolean',
        0,
        eL,
        '$ZodCIDRv4',
        0,
        er,
        '$ZodCIDRv6',
        0,
        et,
        '$ZodCUID',
        0,
        ed,
        '$ZodCUID2',
        0,
        ee,
        '$ZodCatch',
        0,
        fA,
        '$ZodCodec',
        0,
        fE,
        '$ZodCreditCard',
        0,
        eD,
        '$ZodCustom',
        0,
        fO,
        '$ZodCustomStringFormat',
        0,
        eI,
        '$ZodDate',
        0,
        eV,
        '$ZodDefault',
        0,
        ft,
        '$ZodDiscriminatedUnion',
        0,
        e8,
        '$ZodE164',
        0,
        eA,
        '$ZodEmail',
        0,
        d2,
        '$ZodEmoji',
        0,
        eb,
        '$ZodEnum',
        0,
        fl,
        '$ZodExactOptional',
        0,
        fr,
        '$ZodFile',
        0,
        fn,
        '$ZodFunction',
        0,
        fL,
        '$ZodGUID',
        0,
        d0,
        '$ZodIBAN',
        0,
        eF,
        '$ZodIPv4',
        0,
        em,
        '$ZodIPv6',
        0,
        ep,
        '$ZodISODate',
        0,
        ej,
        '$ZodISODateTime',
        0,
        ei,
        '$ZodISODuration',
        0,
        el,
        '$ZodISOTime',
        0,
        ek,
        '$ZodIntersection',
        0,
        e9,
        '$ZodJWT',
        0,
        eH,
        '$ZodKSUID',
        0,
        eh,
        '$ZodLazy',
        0,
        fN,
        '$ZodLiteral',
        0,
        fm,
        '$ZodMAC',
        0,
        eq,
        '$ZodMap',
        0,
        fh,
        '$ZodNaN',
        0,
        fB,
        '$ZodNanoID',
        0,
        ec,
        '$ZodNever',
        0,
        eT,
        '$ZodNonOptional',
        0,
        fw,
        '$ZodNull',
        0,
        eQ,
        '$ZodNullable',
        0,
        fs,
        '$ZodNumber',
        0,
        eJ,
        '$ZodNumberFormat',
        0,
        eK,
        '$ZodObject',
        0,
        e0,
        '$ZodObjectJIT',
        0,
        e1,
        '$ZodOptional',
        0,
        fq,
        '$ZodPipe',
        0,
        fC,
        '$ZodPrefault',
        0,
        fv,
        '$ZodPreprocess',
        0,
        fH,
        '$ZodPromise',
        0,
        fM,
        '$ZodReadonly',
        0,
        fI,
        '$ZodRecord',
        0,
        fg,
        '$ZodSet',
        0,
        fj,
        '$ZodString',
        0,
        d$,
        '$ZodStringFormat',
        0,
        d_,
        '$ZodSuccess',
        0,
        fy,
        '$ZodSymbol',
        0,
        eO,
        '$ZodTemplateLiteral',
        0,
        fK,
        '$ZodTransform',
        0,
        fo,
        '$ZodTuple',
        0,
        fc,
        '$ZodType',
        0,
        dW,
        '$ZodULID',
        0,
        ef,
        '$ZodURL',
        0,
        ea,
        '$ZodUUID',
        0,
        d1,
        '$ZodUndefined',
        0,
        eP,
        '$ZodUnion',
        0,
        e3,
        '$ZodUnknown',
        0,
        eS,
        '$ZodVoid',
        0,
        eU,
        '$ZodXID',
        0,
        eg,
        '$ZodXor',
        0,
        e5,
        'URL_BAD_FORMAT',
        0,
        1,
        'URL_UNPARSEABLE',
        0,
        2,
        'base64Charset',
        0,
        ev,
        'base64urlCharset',
        0,
        ex,
        'canParseURL',
        0,
        d3,
        'getDiscriminatedOption',
        0,
        e6,
        'isValidBase64',
        0,
        eu,
        'isValidBase64URL',
        0,
        ey,
        'isValidCIDRv6',
        0,
        es,
        'isValidCreditCard',
        0,
        eC,
        'isValidIBAN',
        0,
        eE,
        'isValidIPv6',
        0,
        eo,
        'isValidJWT',
        0,
        eG,
        'mergeValues',
        0,
        fa,
        'parseURLObject',
        0,
        d5,
        'standardProps',
        0,
        dZ,
        'stripTabAndNewline',
        0,
        d7,
        'urlHostnameOk',
        0,
        d8,
        'urlProtocolOk',
        0,
        d9,
        'validateURL',
        0,
        d4,
      ],
      2297,
    ),
      a.i(2297),
      a.s(
        [
          '$ZodAny',
          0,
          eR,
          '$ZodArray',
          0,
          eX,
          '$ZodBase64',
          0,
          ew,
          '$ZodBase64URL',
          0,
          ez,
          '$ZodBigInt',
          0,
          eM,
          '$ZodBigIntFormat',
          0,
          eN,
          '$ZodBoolean',
          0,
          eL,
          '$ZodCIDRv4',
          0,
          er,
          '$ZodCIDRv6',
          0,
          et,
          '$ZodCUID',
          0,
          ed,
          '$ZodCUID2',
          0,
          ee,
          '$ZodCatch',
          0,
          fA,
          '$ZodCodec',
          0,
          fE,
          '$ZodCreditCard',
          0,
          eD,
          '$ZodCustom',
          0,
          fO,
          '$ZodCustomStringFormat',
          0,
          eI,
          '$ZodDate',
          0,
          eV,
          '$ZodDefault',
          0,
          ft,
          '$ZodDiscriminatedUnion',
          0,
          e8,
          '$ZodE164',
          0,
          eA,
          '$ZodEmail',
          0,
          d2,
          '$ZodEmoji',
          0,
          eb,
          '$ZodEnum',
          0,
          fl,
          '$ZodExactOptional',
          0,
          fr,
          '$ZodFile',
          0,
          fn,
          '$ZodFunction',
          0,
          fL,
          '$ZodGUID',
          0,
          d0,
          '$ZodIBAN',
          0,
          eF,
          '$ZodIPv4',
          0,
          em,
          '$ZodIPv6',
          0,
          ep,
          '$ZodISODate',
          0,
          ej,
          '$ZodISODateTime',
          0,
          ei,
          '$ZodISODuration',
          0,
          el,
          '$ZodISOTime',
          0,
          ek,
          '$ZodIntersection',
          0,
          e9,
          '$ZodJWT',
          0,
          eH,
          '$ZodKSUID',
          0,
          eh,
          '$ZodLazy',
          0,
          fN,
          '$ZodLiteral',
          0,
          fm,
          '$ZodMAC',
          0,
          eq,
          '$ZodMap',
          0,
          fh,
          '$ZodNaN',
          0,
          fB,
          '$ZodNanoID',
          0,
          ec,
          '$ZodNever',
          0,
          eT,
          '$ZodNonOptional',
          0,
          fw,
          '$ZodNull',
          0,
          eQ,
          '$ZodNullable',
          0,
          fs,
          '$ZodNumber',
          0,
          eJ,
          '$ZodNumberFormat',
          0,
          eK,
          '$ZodObject',
          0,
          e0,
          '$ZodObjectJIT',
          0,
          e1,
          '$ZodOptional',
          0,
          fq,
          '$ZodPipe',
          0,
          fC,
          '$ZodPrefault',
          0,
          fv,
          '$ZodPreprocess',
          0,
          fH,
          '$ZodPromise',
          0,
          fM,
          '$ZodReadonly',
          0,
          fI,
          '$ZodRecord',
          0,
          fg,
          '$ZodSet',
          0,
          fj,
          '$ZodString',
          0,
          d$,
          '$ZodStringFormat',
          0,
          d_,
          '$ZodSuccess',
          0,
          fy,
          '$ZodSymbol',
          0,
          eO,
          '$ZodTemplateLiteral',
          0,
          fK,
          '$ZodTransform',
          0,
          fo,
          '$ZodTuple',
          0,
          fc,
          '$ZodType',
          0,
          dW,
          '$ZodULID',
          0,
          ef,
          '$ZodURL',
          0,
          ea,
          '$ZodUUID',
          0,
          d1,
          '$ZodUndefined',
          0,
          eP,
          '$ZodUnion',
          0,
          e3,
          '$ZodUnknown',
          0,
          eS,
          '$ZodVoid',
          0,
          eU,
          '$ZodXID',
          0,
          eg,
          '$ZodXor',
          0,
          e5,
          'URL_BAD_FORMAT',
          0,
          1,
          'URL_UNPARSEABLE',
          0,
          2,
          'base64Charset',
          0,
          ev,
          'base64urlCharset',
          0,
          ex,
          'canParseURL',
          0,
          d3,
          'clone',
          0,
          a2,
          'getDiscriminatedOption',
          0,
          e6,
          'isValidBase64',
          0,
          eu,
          'isValidBase64URL',
          0,
          ey,
          'isValidCIDRv6',
          0,
          es,
          'isValidCreditCard',
          0,
          eC,
          'isValidIBAN',
          0,
          eE,
          'isValidIPv6',
          0,
          eo,
          'isValidJWT',
          0,
          eG,
          'mergeValues',
          0,
          fa,
          'parseURLObject',
          0,
          d5,
          'standardProps',
          0,
          dZ,
          'stripTabAndNewline',
          0,
          d7,
          'urlHostnameOk',
          0,
          d8,
          'urlProtocolOk',
          0,
          d9,
          'validateURL',
          0,
          d4,
        ],
        1995,
      ),
      a.i(1995));
    class fQ extends Error {
      constructor() {
        (super('Cannot parse a reference cycle that closes through a transform'),
          (this.name = 'ZodCyclicError'));
      }
    }
    let fR = '~memo',
      fS = [];
    function fT(a) {
      return null !== a && 'object' == typeof a;
    }
    function fU(a) {
      return a.map((a) => (a.path ? { ...a, path: a.path.slice() } : { ...a }));
    }
    let fV = new WeakMap();
    function fW(a, b, c) {
      var d, f;
      let g = fV.get(a);
      if (void 0 !== g) return 2 * !!g;
      if (b.has(a)) return 2;
      b.add(a);
      let h = 0,
        i = (a) => {
          if (2 !== h && a?._zod) {
            let d = fW(a, b, c);
            d > h && (h = d);
          }
        },
        j = (a) => {
          a > h && (h = a);
        },
        k = a._zod.def;
      switch (k.type) {
        case 'object': {
          let a = aI(k);
          (j(
            a
              ? ((a, d) => {
                  let f = 0;
                  for (let g of Reflect.ownKeys(a)) {
                    let h = Object.getOwnPropertyDescriptor(a, g);
                    if (d && !h.enumerable) continue;
                    let i = h.get ? 1 : h.value?._zod ? fW(h.value, b, c) : 0;
                    i > f && (f = i);
                  }
                  return f;
                })(a, !0)
              : 1,
          ),
            i(k.catchall));
          break;
        }
        case 'array':
          i(k.element);
          break;
        case 'tuple':
          for (let a of k.items) i(a);
          i(k.rest);
          break;
        case 'record':
        case 'map':
          (i(k.keyType), i(k.valueType));
          break;
        case 'set':
          i(k.valueType);
          break;
        case 'union':
          for (let a of k.options) i(a);
          break;
        case 'intersection':
          (i(k.left), i(k.right));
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
          i(k.innerType);
          break;
        case 'pipe':
          (i(k.in), i(k.out));
          break;
        case 'function':
          (i(k.input), i(k.output));
          break;
        case 'lazy': {
          let d = k._cachedInner ?? (c ? a._zod.innerType : void 0);
          j(d ? fW(d, b, !1) : 1);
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
          for (let a in k) {
            let b = Object.getOwnPropertyDescriptor(k, a);
            if (!b || b.get) continue;
            let c = b.value;
            if (c && 'object' == typeof c) {
              if (c._zod) i(c);
              else if (Array.isArray(c)) for (let a of c) i(a);
            }
          }
      }
      return (b.delete(a), (d = a), 1 !== (f = h) && fV.set(d, 2 === f), f);
    }
    function fX(a) {
      return 0 !== fW(a, new Set(), !0);
    }
    let fY = [],
      fZ = {
        alloc(a, b, c) {
          let d = f;
          if (!d) return c;
          f = void 0;
          let g = { value: c, issues: null };
          return (d.set(b.value, g), fY.push(g), c);
        },
        guard(a) {
          var b;
          ((b = a._zod).deferred ?? (b.deferred = []),
            a._zod.deferred.push(() => {
              let b = a._zod.parse,
                c = (a, c) => {
                  if ('backward' !== c.direction && f_(c, a.value)) throw new fQ();
                  return b(a, c);
                };
              ((a._zod.parse = c), a._zod.run === b && (a._zod.run = c));
            }));
        },
        attach(a) {
          var b;
          let c,
            d,
            g,
            h = !1;
          ((b = a._zod).deferred ?? (b.deferred = []),
            a._zod.deferred.push(() => {
              let b = a._zod.parse,
                i = (j, k) => {
                  let l;
                  if (void 0 === c) {
                    let d = fW(a, new Set(), !1);
                    if (0 === d) return ((a._zod.parse = b), a._zod.run === i && (a._zod.run = b), b(j, k));
                    2 === d || h ? (c = !0) : (h = !0);
                  }
                  let m = j.value;
                  if (!fT(m)) return b(j, k);
                  let n = k[fR];
                  if ((n || ((n = { buckets: new WeakMap(), backEdges: void 0 }), (k[fR] = n)), d === k))
                    l = g;
                  else {
                    var o;
                    let b;
                    ((b = (o = n).buckets.get(a)) || ((b = new WeakMap()), o.buckets.set(a, b)),
                      (l = b),
                      (d = k),
                      (g = l));
                  }
                  let p = l.get(m);
                  if (p)
                    return (
                      (j.value = p.value),
                      p.issues
                        ? p.issues.length && j.issues.push(...fU(p.issues))
                        : ((j.memo = !0),
                          n.backEdges ?? (n.backEdges = new WeakSet()),
                          n.backEdges.add(p.value)),
                      j
                    );
                  f = l;
                  let q = fY.length,
                    r = b(j, k);
                  f = void 0;
                  let s = fY.length > q ? fY.pop() : void 0;
                  return r instanceof Promise
                    ? r.then((a) => (s && (s.issues = a.issues.length ? fU(a.issues) : fS), a))
                    : (s && (s.issues = r.issues.length ? fU(r.issues) : fS), r);
                };
              ((a._zod.parse = i), a._zod.run === b && (a._zod.run = i));
            }));
        },
      };
    function f$() {
      return fZ;
    }
    function f_(a, b) {
      let c = a[fR]?.backEdges;
      return void 0 !== c && fT(b) && c.has(b);
    }
    (a.s(
      ['$ZodCyclicError', 0, fQ, 'isBackEdge', 0, f_, 'isRecursiveSchema', 0, fX, 'memoizer', 0, f$],
      92129,
    ),
      a.i(92129),
      a.i(72144),
      a.i(903));
    var f0 = a.i(18130),
      f1 = a.i(56218);
    function f2(a, b, c, d) {
      let f = Math.abs(a),
        g = f % 10,
        h = f % 100;
      return h >= 11 && h <= 19 ? d : 1 === g ? b : g >= 2 && g <= 4 ? c : d;
    }
    function f3() {
      return {
        localeError: (() => {
          let a = {
              string: { unit: 'characters', verb: 'to have' },
              file: { unit: 'bytes', verb: 'to have' },
              array: { unit: 'items', verb: 'to have' },
              set: { unit: 'items', verb: 'to have' },
              map: { unit: 'entries', verb: 'to have' },
            },
            b = {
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
            c = { nan: 'NaN' };
          function d(a, b) {
            return 'number' !== a || 'number' != typeof b || Number.isFinite(b) ? (c[a] ?? a) : String(b);
          }
          return (c) => {
            switch (c.code) {
              case 'invalid_type': {
                let a = d(c.expected),
                  b = d(bs(c.input), c.input);
                return `Invalid input: expected ${a}, received ${b}`;
              }
              case 'invalid_value':
                if (1 === c.values.length) return `Invalid input: expected ${a5(c.values[0])}`;
                return `Invalid option: expected one of ${ax(c.values, '|')}`;
              case 'too_big': {
                let b = c.exact ? 'exactly ' : c.inclusive ? '<=' : '<',
                  d = a[c.origin] ?? null;
                if (d)
                  return `Too big: expected ${c.origin ?? 'value'} to have ${b}${c.maximum.toString()} ${d.unit ?? 'elements'}`;
                return `Too big: expected ${c.origin ?? 'value'} to be ${b}${c.maximum.toString()}`;
              }
              case 'too_small': {
                let b = c.exact ? 'exactly ' : c.inclusive ? '>=' : '>',
                  d = a[c.origin] ?? null;
                if (d) return `Too small: expected ${c.origin} to have ${b}${c.minimum.toString()} ${d.unit}`;
                return `Too small: expected ${c.origin} to be ${b}${c.minimum.toString()}`;
              }
              case 'invalid_format':
                if ('starts_with' === c.format) return `Invalid string: must start with "${c.prefix}"`;
                if ('ends_with' === c.format) return `Invalid string: must end with "${c.suffix}"`;
                if ('includes' === c.format) return `Invalid string: must include "${c.includes}"`;
                if ('regex' === c.format) return `Invalid string: must match pattern ${c.pattern}`;
                return `Invalid ${b[c.format] ?? c.format}`;
              case 'not_multiple_of':
                return `Invalid number: must be a multiple of ${c.divisor}`;
              case 'unrecognized_keys':
                return `Unrecognized key${c.keys.length > 1 ? 's' : ''}: ${ax(c.keys, ', ')}`;
              case 'invalid_key':
                return `Invalid key in ${c.origin}`;
              case 'invalid_union':
                if (c.options && Array.isArray(c.options) && c.options.length > 0) {
                  let a = c.options.map((a) => `'${a}'`).join(' | ');
                  return `Invalid discriminator value. Expected ${a}`;
                }
                if (!1 === c.inclusive) return 'Invalid input: more than one option matched';
                return 'Invalid input';
              case 'invalid_element':
                return `Invalid value in ${c.origin}`;
              default:
                return 'Invalid input';
            }
          };
        })(),
      };
    }
    function f4(a, b, c) {
      return 1 === Math.abs(a) ? b : c;
    }
    function f5(a) {
      if (!a) return '';
      let b = a[a.length - 1];
      return a + (['ա', 'ե', 'ը', 'ի', 'ո', 'ու', 'օ'].includes(b) ? 'ն' : 'ը');
    }
    function f6() {
      let a, b, c;
      return {
        localeError:
          ((a = {
            string: { unit: 'តួអក្សរ', verb: 'គួរមាន' },
            file: { unit: 'បៃ', verb: 'គួរមាន' },
            array: { unit: 'ធាតុ', verb: 'គួរមាន' },
            set: { unit: 'ធាតុ', verb: 'គួរមាន' },
            map: { unit: 'ធាតុ', verb: 'គួរមាន' },
          }),
          (b = {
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
          (c = { nan: 'NaN', number: 'លេខ', array: 'អារេ (Array)', null: 'គ្មានតម្លៃ (null)' }),
          (d) => {
            switch (d.code) {
              case 'invalid_type': {
                let a = c[d.expected] ?? d.expected,
                  b = bs(d.input),
                  f = c[b] ?? b;
                if (/^[A-Z]/.test(d.expected))
                  return `ទិន្នន័យបញ្ចូលមិនត្រឹមត្រូវ៖ ត្រូវការ instanceof ${d.expected} ប៉ុន្តែទទួលបាន ${f}`;
                return `ទិន្នន័យបញ្ចូលមិនត្រឹមត្រូវ៖ ត្រូវការ ${a} ប៉ុន្តែទទួលបាន ${f}`;
              }
              case 'invalid_value':
                if (1 === d.values.length) return `ទិន្នន័យបញ្ចូលមិនត្រឹមត្រូវ៖ ត្រូវការ ${a5(d.values[0])}`;
                return `ជម្រើសមិនត្រឹមត្រូវ៖ ត្រូវជាមួយក្នុងចំណោម ${ax(d.values, '|')}`;
              case 'too_big': {
                let b = d.inclusive ? '<=' : '<',
                  c = a[d.origin] ?? null;
                if (c)
                  return `ធំពេក៖ ត្រូវការ ${d.origin ?? 'តម្លៃ'} ${b} ${d.maximum.toString()} ${c.unit ?? 'ធាតុ'}`;
                return `ធំពេក៖ ត្រូវការ ${d.origin ?? 'តម្លៃ'} ${b} ${d.maximum.toString()}`;
              }
              case 'too_small': {
                let b = d.inclusive ? '>=' : '>',
                  c = a[d.origin] ?? null;
                if (c) return `តូចពេក៖ ត្រូវការ ${d.origin} ${b} ${d.minimum.toString()} ${c.unit}`;
                return `តូចពេក៖ ត្រូវការ ${d.origin} ${b} ${d.minimum.toString()}`;
              }
              case 'invalid_format':
                if ('starts_with' === d.format)
                  return `ខ្សែអក្សរមិនត្រឹមត្រូវ៖ ត្រូវចាប់ផ្តើមដោយ "${d.prefix}"`;
                if ('ends_with' === d.format) return `ខ្សែអក្សរមិនត្រឹមត្រូវ៖ ត្រូវបញ្ចប់ដោយ "${d.suffix}"`;
                if ('includes' === d.format) return `ខ្សែអក្សរមិនត្រឹមត្រូវ៖ ត្រូវមាន "${d.includes}"`;
                if ('regex' === d.format)
                  return `ខ្សែអក្សរមិនត្រឹមត្រូវ៖ ត្រូវតែផ្គូផ្គងនឹងទម្រង់ដែលបានកំណត់ ${d.pattern}`;
                return `មិនត្រឹមត្រូវ៖ ${b[d.format] ?? d.format}`;
              case 'not_multiple_of':
                return `លេខមិនត្រឹមត្រូវ៖ ត្រូវតែជាពហុគុណនៃ ${d.divisor}`;
              case 'unrecognized_keys':
                return `រកឃើញសោមិនស្គាល់៖ ${ax(d.keys, ', ')}`;
              case 'invalid_key':
                return `សោមិនត្រឹមត្រូវនៅក្នុង ${d.origin}`;
              case 'invalid_union':
              default:
                return 'ទិន្នន័យមិនត្រឹមត្រូវ';
              case 'invalid_element':
                return `ទិន្នន័យមិនត្រឹមត្រូវនៅក្នុង ${d.origin}`;
            }
          }),
      };
    }
    (a.s([], 48676), a.i(48676));
    let f7 = (a) => a.charAt(0).toUpperCase() + a.slice(1);
    function f8(a) {
      let b = Math.abs(a),
        c = b % 10,
        d = b % 100;
      return (d >= 11 && d <= 19) || 0 === c ? 'many' : 1 === c ? 'one' : 'few';
    }
    function f9(a, b, c, d) {
      let f = Math.abs(a),
        g = f % 10,
        h = f % 100;
      return h >= 11 && h <= 19 ? d : 1 === g ? b : g >= 2 && g <= 4 ? c : d;
    }
    function ga() {
      let a, b, c;
      return {
        localeError:
          ((a = {
            string: { unit: 'символів', verb: 'матиме' },
            file: { unit: 'байтів', verb: 'матиме' },
            array: { unit: 'елементів', verb: 'матиме' },
            set: { unit: 'елементів', verb: 'матиме' },
            map: { unit: 'елементів', verb: 'матиме' },
          }),
          (b = {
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
          (c = { nan: 'NaN', number: 'число', array: 'масив' }),
          (d) => {
            switch (d.code) {
              case 'invalid_type': {
                let a = c[d.expected] ?? d.expected,
                  b = bs(d.input),
                  f = c[b] ?? b;
                if (/^[A-Z]/.test(d.expected))
                  return `Неправильні вхідні дані: очікується instanceof ${d.expected}, отримано ${f}`;
                return `Неправильні вхідні дані: очікується ${a}, отримано ${f}`;
              }
              case 'invalid_value':
                if (1 === d.values.length) return `Неправильні вхідні дані: очікується ${a5(d.values[0])}`;
                return `Неправильна опція: очікується одне з ${ax(d.values, '|')}`;
              case 'too_big': {
                let b = d.inclusive ? '<=' : '<',
                  c = a[d.origin] ?? null;
                if (c)
                  return `Занадто велике: очікується, що ${d.origin ?? 'значення'} ${c.verb} ${b}${d.maximum.toString()} ${c.unit ?? 'елементів'}`;
                return `Занадто велике: очікується, що ${d.origin ?? 'значення'} буде ${b}${d.maximum.toString()}`;
              }
              case 'too_small': {
                let b = d.inclusive ? '>=' : '>',
                  c = a[d.origin] ?? null;
                if (c)
                  return `Занадто мале: очікується, що ${d.origin} ${c.verb} ${b}${d.minimum.toString()} ${c.unit}`;
                return `Занадто мале: очікується, що ${d.origin} буде ${b}${d.minimum.toString()}`;
              }
              case 'invalid_format':
                if ('starts_with' === d.format)
                  return `Неправильний рядок: повинен починатися з "${d.prefix}"`;
                if ('ends_with' === d.format)
                  return `Неправильний рядок: повинен закінчуватися на "${d.suffix}"`;
                if ('includes' === d.format) return `Неправильний рядок: повинен містити "${d.includes}"`;
                if ('regex' === d.format)
                  return `Неправильний рядок: повинен відповідати шаблону ${d.pattern}`;
                return `Неправильний ${b[d.format] ?? d.format}`;
              case 'not_multiple_of':
                return `Неправильне число: повинно бути кратним ${d.divisor}`;
              case 'unrecognized_keys':
                return `Нерозпізнаний ключ${d.keys.length > 1 ? 'і' : ''}: ${ax(d.keys, ', ')}`;
              case 'invalid_key':
                return `Неправильний ключ у ${d.origin}`;
              case 'invalid_union':
              default:
                return 'Неправильні вхідні дані';
              case 'invalid_element':
                return `Неправильне значення у ${d.origin}`;
            }
          }),
      };
    }
    a.s(
      [
        'ar',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'حرف', verb: 'أن يحوي' },
                file: { unit: 'بايت', verb: 'أن يحوي' },
                array: { unit: 'عنصر', verb: 'أن يحوي' },
                set: { unit: 'عنصر', verb: 'أن يحوي' },
                map: { unit: 'عنصر', verb: 'أن يحوي' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `مدخلات غير مقبولة: يفترض إدخال instanceof ${d.expected}، ولكن تم إدخال ${f}`;
                    return `مدخلات غير مقبولة: يفترض إدخال ${a}، ولكن تم إدخال ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `مدخلات غير مقبولة: يفترض إدخال ${a5(d.values[0])}`;
                    return `اختيار غير مقبول: يتوقع انتقاء أحد هذه الخيارات: ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return ` أكبر من اللازم: يفترض أن تكون ${d.origin ?? 'القيمة'} ${b} ${d.maximum.toString()} ${c.unit ?? 'عنصر'}`;
                    return `أكبر من اللازم: يفترض أن تكون ${d.origin ?? 'القيمة'} ${b} ${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `أصغر من اللازم: يفترض لـ ${d.origin} أن يكون ${b} ${d.minimum.toString()} ${c.unit}`;
                    return `أصغر من اللازم: يفترض لـ ${d.origin} أن يكون ${b} ${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `نَص غير مقبول: يجب أن يبدأ بـ "${d.prefix}"`;
                    if ('ends_with' === d.format) return `نَص غير مقبول: يجب أن ينتهي بـ "${d.suffix}"`;
                    if ('includes' === d.format) return `نَص غير مقبول: يجب أن يتضمَّن "${d.includes}"`;
                    if ('regex' === d.format) return `نَص غير مقبول: يجب أن يطابق النمط ${d.pattern}`;
                    return `${b[d.format] ?? d.format} غير مقبول`;
                  case 'not_multiple_of':
                    return `رقم غير مقبول: يجب أن يكون من مضاعفات ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `معرف${d.keys.length > 1 ? 'ات' : ''} غريب${d.keys.length > 1 ? 'ة' : ''}: ${ax(d.keys, '، ')}`;
                  case 'invalid_key':
                    return `معرف غير مقبول في ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'مدخل غير مقبول';
                  case 'invalid_element':
                    return `مدخل غير مقبول في ${d.origin}`;
                }
              }),
          };
        },
        'az',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'simvol', verb: 'olmalıdır' },
                file: { unit: 'bayt', verb: 'olmalıdır' },
                array: { unit: 'element', verb: 'olmalıdır' },
                set: { unit: 'element', verb: 'olmalıdır' },
                map: { unit: 'element', verb: 'olmalıdır' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Yanlış dəyər: g\xf6zlənilən instanceof ${d.expected}, daxil olan ${f}`;
                    return `Yanlış dəyər: g\xf6zlənilən ${a}, daxil olan ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Yanlış dəyər: g\xf6zlənilən ${a5(d.values[0])}`;
                    return `Yanlış se\xe7im: aşağıdakılardan biri olmalıdır: ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `\xc7ox b\xf6y\xfck: g\xf6zlənilən ${d.origin ?? 'dəyər'} ${b}${d.maximum.toString()} ${c.unit ?? 'element'}`;
                    return `\xc7ox b\xf6y\xfck: g\xf6zlənilən ${d.origin ?? 'dəyər'} ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `\xc7ox ki\xe7ik: g\xf6zlənilən ${d.origin} ${b}${d.minimum.toString()} ${c.unit}`;
                    return `\xc7ox ki\xe7ik: g\xf6zlənilən ${d.origin} ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `Yanlış mətn: "${d.prefix}" ilə başlamalıdır`;
                    if ('ends_with' === d.format) return `Yanlış mətn: "${d.suffix}" ilə bitməlidir`;
                    if ('includes' === d.format) return `Yanlış mətn: "${d.includes}" daxil olmalıdır`;
                    if ('regex' === d.format) return `Yanlış mətn: ${d.pattern} şablonuna uyğun olmalıdır`;
                    return `Yanlış ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Yanlış ədəd: ${d.divisor} ilə b\xf6l\xfcnə bilən olmalıdır`;
                  case 'unrecognized_keys':
                    return `Tanınmayan a\xe7ar${d.keys.length > 1 ? 'lar' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `${d.origin} daxilində yanlış a\xe7ar`;
                  case 'invalid_union':
                  default:
                    return 'Yanlış dəyər';
                  case 'invalid_element':
                    return `${d.origin} daxilində yanlış dəyər`;
                }
              }),
          };
        },
        'be',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: { one: 'сімвал', few: 'сімвалы', many: 'сімвалаў' }, verb: 'мець' },
                array: { unit: { one: 'элемент', few: 'элементы', many: 'элементаў' }, verb: 'мець' },
                set: { unit: { one: 'элемент', few: 'элементы', many: 'элементаў' }, verb: 'мець' },
                map: { unit: { one: 'элемент', few: 'элементы', many: 'элементаў' }, verb: 'мець' },
                file: { unit: { one: 'байт', few: 'байты', many: 'байтаў' }, verb: 'мець' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'лік', array: 'масіў' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Няправільны ўвод: чакаўся instanceof ${d.expected}, атрымана ${f}`;
                    return `Няправільны ўвод: чакаўся ${a}, атрымана ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Няправільны ўвод: чакалася ${a5(d.values[0])}`;
                    return `Няправільны варыянт: чакаўся адзін з ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c) {
                      let a = f2(Number(d.maximum), c.unit.one, c.unit.few, c.unit.many);
                      return `Занадта вялікі: чакалася, што ${d.origin ?? 'значэнне'} павінна ${c.verb} ${b}${d.maximum.toString()} ${a}`;
                    }
                    return `Занадта вялікі: чакалася, што ${d.origin ?? 'значэнне'} павінна быць ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) {
                      let a = f2(Number(d.minimum), c.unit.one, c.unit.few, c.unit.many);
                      return `Занадта малы: чакалася, што ${d.origin} павінна ${c.verb} ${b}${d.minimum.toString()} ${a}`;
                    }
                    return `Занадта малы: чакалася, што ${d.origin} павінна быць ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Няправільны радок: павінен пачынацца з "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Няправільны радок: павінен заканчвацца на "${d.suffix}"`;
                    if ('includes' === d.format) return `Няправільны радок: павінен змяшчаць "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Няправільны радок: павінен адпавядаць шаблону ${d.pattern}`;
                    return `Няправільны ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Няправільны лік: павінен быць кратным ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Нераспазнаны ${d.keys.length > 1 ? 'ключы' : 'ключ'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Няправільны ключ у ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Няправільны ўвод';
                  case 'invalid_element':
                    return `Няправільнае значэнне ў ${d.origin}`;
                }
              }),
          };
        },
        'bg',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'символа', verb: 'да съдържа' },
                file: { unit: 'байта', verb: 'да съдържа' },
                array: { unit: 'елемента', verb: 'да съдържа' },
                set: { unit: 'елемента', verb: 'да съдържа' },
                map: { unit: 'елемента', verb: 'да съдържа' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'число', array: 'масив' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Невалиден вход: очакван instanceof ${d.expected}, получен ${f}`;
                    return `Невалиден вход: очакван ${a}, получен ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Невалиден вход: очакван ${a5(d.values[0])}`;
                    return `Невалидна опция: очаквано едно от ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Твърде голямо: очаква се ${d.origin ?? 'стойност'} да съдържа ${b}${d.maximum.toString()} ${c.unit ?? 'елемента'}`;
                    return `Твърде голямо: очаква се ${d.origin ?? 'стойност'} да бъде ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Твърде малко: очаква се ${d.origin} да съдържа ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Твърде малко: очаква се ${d.origin} да бъде ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format': {
                    if ('starts_with' === d.format) return `Невалиден низ: трябва да започва с "${d.prefix}"`;
                    if ('ends_with' === d.format) return `Невалиден низ: трябва да завършва с "${d.suffix}"`;
                    if ('includes' === d.format) return `Невалиден низ: трябва да включва "${d.includes}"`;
                    if ('regex' === d.format) return `Невалиден низ: трябва да съвпада с ${d.pattern}`;
                    let a = 'Невалиден';
                    return (
                      'emoji' === d.format && (a = 'Невалидно'),
                      'datetime' === d.format && (a = 'Невалидно'),
                      'date' === d.format && (a = 'Невалидна'),
                      'time' === d.format && (a = 'Невалидно'),
                      'duration' === d.format && (a = 'Невалидна'),
                      `${a} ${b[d.format] ?? d.format}`
                    );
                  }
                  case 'not_multiple_of':
                    return `Невалидно число: трябва да бъде кратно на ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Неразпознат${d.keys.length > 1 ? 'и' : ''} ключ${d.keys.length > 1 ? 'ове' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Невалиден ключ в ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Невалиден вход';
                  case 'invalid_element':
                    return `Невалидна стойност в ${d.origin}`;
                }
              }),
          };
        },
        'bn',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'অক্ষর', verb: 'থাকতে হবে' },
                file: { unit: 'বাইট', verb: 'থাকতে হবে' },
                array: { unit: 'আইটেম', verb: 'থাকতে হবে' },
                set: { unit: 'আইটেম', verb: 'থাকতে হবে' },
                map: { unit: 'এন্ট্রি', verb: 'থাকতে হবে' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    return `অবৈধ ইনপুট: প্রত্যাশিত ${a}, প্রাপ্ত ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `অবৈধ ইনপুট: প্রত্যাশিত ${a5(d.values[0])}`;
                    return `অবৈধ অপশন: ${ax(d.values, ' | ')} এর মধ্যে একটি প্রত্যাশিত`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `অনেক বড়: ${d.origin ?? 'মান'} ${b}${d.maximum.toString()} ${c.unit ?? 'এলিমেন্ট'} হতে হবে`;
                    return `অনেক বড়: ${d.origin ?? 'মান'} ${b}${d.maximum.toString()} হতে হবে`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) return `অনেক ছোট: ${d.origin} ${b}${d.minimum.toString()} ${c.unit} হতে হবে`;
                    return `অনেক ছোট: ${d.origin} ${b}${d.minimum.toString()} হতে হবে`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `অবৈধ স্ট্রিং: "${d.prefix}" দিয়ে শুরু হতে হবে`;
                    if ('ends_with' === d.format) return `অবৈধ স্ট্রিং: "${d.suffix}" দিয়ে শেষ হতে হবে`;
                    if ('includes' === d.format) return `অবৈধ স্ট্রিং: "${d.includes}" অন্তর্ভুক্ত থাকতে হবে`;
                    if ('regex' === d.format) return `অবৈধ স্ট্রিং: ${d.pattern} প্যাটার্ন মিলতে হবে`;
                    return `অবৈধ ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `অবৈধ নম্বর: ${d.divisor} এর গুণিতক হতে হবে`;
                  case 'unrecognized_keys':
                    return `অচেনা কী${d.keys.length > 1 ? 'গুলো' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `${d.origin} এ অবৈধ কী`;
                  case 'invalid_union':
                    if (d.options && Array.isArray(d.options) && d.options.length > 0) {
                      let a = d.options.map((a) => `'${a}'`).join(' | ');
                      return `অবৈধ ডিসক্রিমিনেটর মান। প্রত্যাশিত ${a}`;
                    }
                    return 'অবৈধ ইনপুট';
                  case 'invalid_element':
                    return `${d.origin} এ অবৈধ মান`;
                  default:
                    return 'অবৈধ ইনপুট';
                }
              }),
          };
        },
        'ca',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'caràcters', verb: 'contenir' },
                file: { unit: 'bytes', verb: 'contenir' },
                array: { unit: 'elements', verb: 'contenir' },
                set: { unit: 'elements', verb: 'contenir' },
                map: { unit: 'elements', verb: 'contenir' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Tipus inv\xe0lid: s'esperava instanceof ${d.expected}, s'ha rebut ${f}`;
                    return `Tipus inv\xe0lid: s'esperava ${a}, s'ha rebut ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Valor inv\xe0lid: s'esperava ${a5(d.values[0])}`;
                    return `Opci\xf3 inv\xe0lida: s'esperava una de ${ax(d.values, ' o ')}`;
                  case 'too_big': {
                    let b = d.inclusive ? 'com a màxim' : 'menys de',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Massa gran: s'esperava que ${d.origin ?? 'el valor'} contingu\xe9s ${b} ${d.maximum.toString()} ${c.unit ?? 'elements'}`;
                    return `Massa gran: s'esperava que ${d.origin ?? 'el valor'} fos ${b} ${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? 'com a mínim' : 'més de',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Massa petit: s'esperava que ${d.origin} contingu\xe9s ${b} ${d.minimum.toString()} ${c.unit}`;
                    return `Massa petit: s'esperava que ${d.origin} fos ${b} ${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Format inv\xe0lid: ha de comen\xe7ar amb "${d.prefix}"`;
                    if ('ends_with' === d.format) return `Format inv\xe0lid: ha d'acabar amb "${d.suffix}"`;
                    if ('includes' === d.format) return `Format inv\xe0lid: ha d'incloure "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Format inv\xe0lid: ha de coincidir amb el patr\xf3 ${d.pattern}`;
                    return `Format inv\xe0lid per a ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `N\xfamero inv\xe0lid: ha de ser m\xfaltiple de ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Clau${d.keys.length > 1 ? 's' : ''} no reconeguda${d.keys.length > 1 ? 's' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Clau inv\xe0lida a ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Entrada invàlida';
                  case 'invalid_element':
                    return `Element inv\xe0lid a ${d.origin}`;
                }
              }),
          };
        },
        'ckb',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'پیت', verb: 'بێت' },
                file: { unit: 'بایت', verb: 'بێت' },
                array: { unit: 'دانە', verb: 'بێت' },
                set: { unit: 'دانە', verb: 'بێت' },
                map: { unit: 'دانە', verb: 'بێت' },
              }),
              (b = {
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
              (c = {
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
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b,
                      g = ['ا', 'و', 'ۆ', 'وو', 'ە', 'ی', 'ێ'].some((a) => f.endsWith(a)) ? 'یە' : 'ە',
                      h = /^[a-zA-Z]+$/.test(f);
                    if ('null' === b || 'undefined' === b) return 'داواکراوە';
                    return `چاوەڕوانکراوە ${a} بێت، بەڵام ${f}${h ? '' : g}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length)
                      return `بەهاکە نادرووستە: چاوەڕوانکراوە ${a5(d.values[0])} بێت`;
                    return `هەڵبژاردەی نادروست: چاوەڕوانکراوە یەکێک بێت لە ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = a[d.origin] ?? null;
                    if (b) return `پێویستە بە لایەنی زۆرەوە ${d.maximum.toString()} ${b.unit} ${b.verb}`;
                    return `پێویستە بە لایەنی زۆرەوە ${d.maximum.toString()} بێت`;
                  }
                  case 'too_small': {
                    let b = a[d.origin] ?? null;
                    if (b) return `پێویستە بە لایەنی کەمەوە ${d.minimum.toString()} ${b.unit} ${b.verb}`;
                    return `پێویستە بە لایەنی کەمەوە ${d.minimum.toString()} بێت`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `دەقی نادروست: پێویستە دەستپێبکات بە "${d.prefix}"`;
                    if ('ends_with' === d.format) return `دەقی نادروست: پێویستە کۆتاییبێت بە "${d.suffix}"`;
                    if ('includes' === d.format) return `دەقی نادروست: پێویستە "${d.includes}" لەخۆبگرێت`;
                    if ('regex' === d.format)
                      return `دەقی نادروست: پێویستە لەگەڵ پاتێرنی ${d.pattern} بگونجێت`;
                    return `بەهای ${b[d.format] ?? d.format} نادروستە`;
                  case 'not_multiple_of':
                    return `ژمارەی نادروست: دەبێت چەند هێندە بێت بۆ ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `کلیلی نەناسراو: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `کلیلی نادروست لە ${d.origin}`;
                  case 'invalid_union':
                    if (d.options && Array.isArray(d.options) && d.options.length > 0) {
                      let a = d.options.map((a) => `'${a}'`).join(' | ');
                      return `بەهای نەناسراو هەیە. بەهای چاوەڕوانکراو: ${a}`;
                    }
                    return 'یەکگرتنی نادروست';
                  case 'invalid_element':
                    return `${d.origin} بەهاکە نادروستە`;
                  default:
                    return 'تێکردەی نادروست';
                }
              }),
          };
        },
        'cs',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'znaků', verb: 'mít' },
                file: { unit: 'bajtů', verb: 'mít' },
                array: { unit: 'prvků', verb: 'mít' },
                set: { unit: 'prvků', verb: 'mít' },
                map: { unit: 'prvků', verb: 'mít' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'číslo', string: 'řetězec', function: 'funkce', array: 'pole' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Neplatn\xfd vstup: oček\xe1v\xe1no instanceof ${d.expected}, obdrženo ${f}`;
                    return `Neplatn\xfd vstup: oček\xe1v\xe1no ${a}, obdrženo ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Neplatn\xfd vstup: oček\xe1v\xe1no ${a5(d.values[0])}`;
                    return `Neplatn\xe1 možnost: oček\xe1v\xe1na jedna z hodnot ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Hodnota je př\xedliš velk\xe1: ${d.origin ?? 'hodnota'} mus\xed m\xedt ${b}${d.maximum.toString()} ${c.unit ?? 'prvků'}`;
                    return `Hodnota je př\xedliš velk\xe1: ${d.origin ?? 'hodnota'} mus\xed b\xfdt ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Hodnota je př\xedliš mal\xe1: ${d.origin ?? 'hodnota'} mus\xed m\xedt ${b}${d.minimum.toString()} ${c.unit ?? 'prvků'}`;
                    return `Hodnota je př\xedliš mal\xe1: ${d.origin ?? 'hodnota'} mus\xed b\xfdt ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Neplatn\xfd řetězec: mus\xed zač\xednat na "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Neplatn\xfd řetězec: mus\xed končit na "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `Neplatn\xfd řetězec: mus\xed obsahovat "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Neplatn\xfd řetězec: mus\xed odpov\xeddat vzoru ${d.pattern}`;
                    return `Neplatn\xfd form\xe1t ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Neplatn\xe9 č\xedslo: mus\xed b\xfdt n\xe1sobkem ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Nezn\xe1m\xe9 kl\xedče: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Neplatn\xfd kl\xedč v ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Neplatný vstup';
                  case 'invalid_element':
                    return `Neplatn\xe1 hodnota v ${d.origin}`;
                }
              }),
          };
        },
        'da',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'tegn', verb: 'havde' },
                file: { unit: 'bytes', verb: 'havde' },
                array: { unit: 'elementer', verb: 'indeholdt' },
                set: { unit: 'elementer', verb: 'indeholdt' },
                map: { unit: 'elementer', verb: 'indeholdt' },
              }),
              (b = {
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
              (c = {
                nan: 'NaN',
                string: 'streng',
                number: 'tal',
                boolean: 'boolean',
                array: 'liste',
                object: 'objekt',
                set: 'sæt',
                file: 'fil',
              }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Ugyldigt input: forventede instanceof ${d.expected}, fik ${f}`;
                    return `Ugyldigt input: forventede ${a}, fik ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Ugyldig v\xe6rdi: forventede ${a5(d.values[0])}`;
                    return `Ugyldigt valg: forventede en af f\xf8lgende ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      f = a[d.origin] ?? null,
                      g = c[d.origin] ?? d.origin;
                    if (f)
                      return `For stor: forventede ${g ?? 'value'} ${f.verb} ${b} ${d.maximum.toString()} ${f.unit ?? 'elementer'}`;
                    return `For stor: forventede ${g ?? 'value'} havde ${b} ${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      f = a[d.origin] ?? null,
                      g = c[d.origin] ?? d.origin;
                    if (f)
                      return `For lille: forventede ${g} ${f.verb} ${b} ${d.minimum.toString()} ${f.unit}`;
                    return `For lille: forventede ${g} havde ${b} ${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `Ugyldig streng: skal starte med "${d.prefix}"`;
                    if ('ends_with' === d.format) return `Ugyldig streng: skal ende med "${d.suffix}"`;
                    if ('includes' === d.format) return `Ugyldig streng: skal indeholde "${d.includes}"`;
                    if ('regex' === d.format) return `Ugyldig streng: skal matche m\xf8nsteret ${d.pattern}`;
                    return `Ugyldig ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Ugyldigt tal: skal v\xe6re deleligt med ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `${d.keys.length > 1 ? 'Ukendte nøgler' : 'Ukendt nøgle'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ugyldig n\xf8gle i ${d.origin}`;
                  case 'invalid_union':
                    return 'Ugyldigt input: matcher ingen af de tilladte typer';
                  case 'invalid_element':
                    return `Ugyldig v\xe6rdi i ${d.origin}`;
                  default:
                    return 'Ugyldigt input';
                }
              }),
          };
        },
        'de',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'Zeichen', verb: 'zu haben' },
                file: { unit: 'Bytes', verb: 'zu haben' },
                array: { unit: 'Elemente', verb: 'zu haben' },
                set: { unit: 'Elemente', verb: 'zu haben' },
                map: { unit: 'Elemente', verb: 'zu haben' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'Zahl', array: 'Array' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Ung\xfcltige Eingabe: erwartet instanceof ${d.expected}, erhalten ${f}`;
                    return `Ung\xfcltige Eingabe: erwartet ${a}, erhalten ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Ung\xfcltige Eingabe: erwartet ${a5(d.values[0])}`;
                    return `Ung\xfcltige Option: erwartet eine von ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Zu gro\xdf: erwartet, dass ${d.origin ?? 'Wert'} ${b}${d.maximum.toString()} ${c.unit ?? 'Elemente'} hat`;
                    return `Zu gro\xdf: erwartet, dass ${d.origin ?? 'Wert'} ${b}${d.maximum.toString()} ist`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Zu klein: erwartet, dass ${d.origin} ${b}${d.minimum.toString()} ${c.unit} hat`;
                    return `Zu klein: erwartet, dass ${d.origin} ${b}${d.minimum.toString()} ist`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Ung\xfcltiger String: muss mit "${d.prefix}" beginnen`;
                    if ('ends_with' === d.format) return `Ung\xfcltiger String: muss mit "${d.suffix}" enden`;
                    if ('includes' === d.format)
                      return `Ung\xfcltiger String: muss "${d.includes}" enthalten`;
                    if ('regex' === d.format)
                      return `Ung\xfcltiger String: muss dem Muster ${d.pattern} entsprechen`;
                    return `Ung\xfcltig: ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Ung\xfcltige Zahl: muss ein Vielfaches von ${d.divisor} sein`;
                  case 'unrecognized_keys':
                    return `${d.keys.length > 1 ? 'Unbekannte Schlüssel' : 'Unbekannter Schlüssel'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ung\xfcltiger Schl\xfcssel in ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Ungültige Eingabe';
                  case 'invalid_element':
                    return `Ung\xfcltiger Wert in ${d.origin}`;
                }
              }),
          };
        },
        'el',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'χαρακτήρες', verb: 'να έχει' },
                file: { unit: 'bytes', verb: 'να έχει' },
                array: { unit: 'στοιχεία', verb: 'να έχει' },
                set: { unit: 'στοιχεία', verb: 'να έχει' },
                map: { unit: 'καταχωρήσεις', verb: 'να έχει' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if ('string' == typeof d.expected && /^[A-Z]/.test(d.expected))
                      return `Μη έγκυρη είσοδος: αναμενόταν instanceof ${d.expected}, λήφθηκε ${f}`;
                    return `Μη έγκυρη είσοδος: αναμενόταν ${a}, λήφθηκε ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Μη έγκυρη είσοδος: αναμενόταν ${a5(d.values[0])}`;
                    return `Μη έγκυρη επιλογή: αναμενόταν ένα από ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Πολύ μεγάλο: αναμενόταν ${d.origin ?? 'τιμή'} να έχει ${b}${d.maximum.toString()} ${c.unit ?? 'στοιχεία'}`;
                    return `Πολύ μεγάλο: αναμενόταν ${d.origin ?? 'τιμή'} να είναι ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Πολύ μικρό: αναμενόταν ${d.origin} να έχει ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Πολύ μικρό: αναμενόταν ${d.origin} να είναι ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Μη έγκυρη συμβολοσειρά: πρέπει να ξεκινά με "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Μη έγκυρη συμβολοσειρά: πρέπει να τελειώνει με "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `Μη έγκυρη συμβολοσειρά: πρέπει να περιέχει "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Μη έγκυρη συμβολοσειρά: πρέπει να ταιριάζει με το μοτίβο ${d.pattern}`;
                    return `Μη έγκυρο: ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Μη έγκυρος αριθμός: πρέπει να είναι πολλαπλάσιο του ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Άγνωστ${d.keys.length > 1 ? 'α' : 'ο'} κλειδ${d.keys.length > 1 ? 'ιά' : 'ί'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Μη έγκυρο κλειδί στο ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Μη έγκυρη είσοδος';
                  case 'invalid_element':
                    return `Μη έγκυρη τιμή στο ${d.origin}`;
                }
              }),
          };
        },
        'en',
        0,
        f3,
        'eo',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'karaktrojn', verb: 'havi' },
                file: { unit: 'bajtojn', verb: 'havi' },
                array: { unit: 'elementojn', verb: 'havi' },
                set: { unit: 'elementojn', verb: 'havi' },
                map: { unit: 'elementojn', verb: 'havi' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'nombro', array: 'tabelo', null: 'senvalora' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Nevalida enigo: atendiĝis instanceof ${d.expected}, riceviĝis ${f}`;
                    return `Nevalida enigo: atendiĝis ${a}, riceviĝis ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Nevalida enigo: atendiĝis ${a5(d.values[0])}`;
                    return `Nevalida opcio: atendiĝis unu el ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Tro granda: atendiĝis ke ${d.origin ?? 'valoro'} havu ${b}${d.maximum.toString()} ${c.unit ?? 'elementojn'}`;
                    return `Tro granda: atendiĝis ke ${d.origin ?? 'valoro'} havu ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Tro malgranda: atendiĝis ke ${d.origin} havu ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Tro malgranda: atendiĝis ke ${d.origin} estu ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Nevalida karaktraro: devas komenciĝi per "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Nevalida karaktraro: devas finiĝi per "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `Nevalida karaktraro: devas inkluzivi "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Nevalida karaktraro: devas kongrui kun la modelo ${d.pattern}`;
                    return `Nevalida ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Nevalida nombro: devas esti oblo de ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Nekonata${d.keys.length > 1 ? 'j' : ''} ŝlosilo${d.keys.length > 1 ? 'j' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Nevalida ŝlosilo en ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Nevalida enigo';
                  case 'invalid_element':
                    return `Nevalida valoro en ${d.origin}`;
                }
              }),
          };
        },
        'es',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'caracteres', verb: 'tener' },
                file: { unit: 'bytes', verb: 'tener' },
                array: { unit: 'elementos', verb: 'tener' },
                set: { unit: 'elementos', verb: 'tener' },
              }),
              (b = {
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
              (c = {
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
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Entrada inv\xe1lida: se esperaba instanceof ${d.expected}, recibido ${f}`;
                    return `Entrada inv\xe1lida: se esperaba ${a}, recibido ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Entrada inv\xe1lida: se esperaba ${a5(d.values[0])}`;
                    return `Opci\xf3n inv\xe1lida: se esperaba una de ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      f = a[d.origin] ?? null,
                      g = c[d.origin] ?? d.origin;
                    if (f)
                      return `Demasiado grande: se esperaba que ${g ?? 'valor'} tuviera ${b}${d.maximum.toString()} ${f.unit ?? 'elementos'}`;
                    return `Demasiado grande: se esperaba que ${g ?? 'valor'} fuera ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      f = a[d.origin] ?? null,
                      g = c[d.origin] ?? d.origin;
                    if (f)
                      return `Demasiado peque\xf1o: se esperaba que ${g} tuviera ${b}${d.minimum.toString()} ${f.unit}`;
                    return `Demasiado peque\xf1o: se esperaba que ${g} fuera ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Cadena inv\xe1lida: debe comenzar con "${d.prefix}"`;
                    if ('ends_with' === d.format) return `Cadena inv\xe1lida: debe terminar en "${d.suffix}"`;
                    if ('includes' === d.format) return `Cadena inv\xe1lida: debe incluir "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Cadena inv\xe1lida: debe coincidir con el patr\xf3n ${d.pattern}`;
                    return `Inv\xe1lido ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `N\xfamero inv\xe1lido: debe ser m\xfaltiplo de ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Llave${d.keys.length > 1 ? 's' : ''} desconocida${d.keys.length > 1 ? 's' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Llave inv\xe1lida en ${c[d.origin] ?? d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Entrada inválida';
                  case 'invalid_element':
                    return `Valor inv\xe1lido en ${c[d.origin] ?? d.origin}`;
                }
              }),
          };
        },
        'fa',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'کاراکتر', verb: 'داشته باشد' },
                file: { unit: 'بایت', verb: 'داشته باشد' },
                array: { unit: 'آیتم', verb: 'داشته باشد' },
                set: { unit: 'آیتم', verb: 'داشته باشد' },
                map: { unit: 'آیتم', verb: 'داشته باشد' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'عدد', array: 'آرایه' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `ورودی نامعتبر: می‌بایست instanceof ${d.expected} می‌بود، ${f} دریافت شد`;
                    return `ورودی نامعتبر: می‌بایست ${a} می‌بود، ${f} دریافت شد`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `ورودی نامعتبر: می‌بایست ${a5(d.values[0])} می‌بود`;
                    return `گزینه نامعتبر: می‌بایست یکی از ${ax(d.values, '|')} می‌بود`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `خیلی بزرگ: ${d.origin ?? 'مقدار'} باید ${b}${d.maximum.toString()} ${c.unit ?? 'عنصر'} باشد`;
                    return `خیلی بزرگ: ${d.origin ?? 'مقدار'} باید ${b}${d.maximum.toString()} باشد`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) return `خیلی کوچک: ${d.origin} باید ${b}${d.minimum.toString()} ${c.unit} باشد`;
                    return `خیلی کوچک: ${d.origin} باید ${b}${d.minimum.toString()} باشد`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `رشته نامعتبر: باید با "${d.prefix}" شروع شود`;
                    if ('ends_with' === d.format) return `رشته نامعتبر: باید با "${d.suffix}" تمام شود`;
                    if ('includes' === d.format) return `رشته نامعتبر: باید شامل "${d.includes}" باشد`;
                    if ('regex' === d.format)
                      return `رشته نامعتبر: باید با الگوی ${d.pattern} مطابقت داشته باشد`;
                    return `${b[d.format] ?? d.format} نامعتبر`;
                  case 'not_multiple_of':
                    return `عدد نامعتبر: باید مضرب ${d.divisor} باشد`;
                  case 'unrecognized_keys':
                    return `کلید${d.keys.length > 1 ? 'های' : ''} ناشناس: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `کلید ناشناس در ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'ورودی نامعتبر';
                  case 'invalid_element':
                    return `مقدار نامعتبر در ${d.origin}`;
                }
              }),
          };
        },
        'fi',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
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
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Virheellinen tyyppi: odotettiin instanceof ${d.expected}, oli ${f}`;
                    return `Virheellinen tyyppi: odotettiin ${a}, oli ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length)
                      return `Virheellinen sy\xf6te: t\xe4ytyy olla ${a5(d.values[0])}`;
                    return `Virheellinen valinta: t\xe4ytyy olla yksi seuraavista: ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Liian suuri: ${c.subject} t\xe4ytyy olla ${b}${d.maximum.toString()} ${c.unit}`.trim();
                    return `Liian suuri: arvon t\xe4ytyy olla ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Liian pieni: ${c.subject} t\xe4ytyy olla ${b}${d.minimum.toString()} ${c.unit}`.trim();
                    return `Liian pieni: arvon t\xe4ytyy olla ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Virheellinen sy\xf6te: t\xe4ytyy alkaa "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Virheellinen sy\xf6te: t\xe4ytyy loppua "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `Virheellinen sy\xf6te: t\xe4ytyy sis\xe4lt\xe4\xe4 "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Virheellinen sy\xf6te: t\xe4ytyy vastata s\xe4\xe4nn\xf6llist\xe4 lauseketta ${d.pattern}`;
                    return `Virheellinen ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Virheellinen luku: t\xe4ytyy olla luvun ${d.divisor} monikerta`;
                  case 'unrecognized_keys':
                    return `${d.keys.length > 1 ? 'Tuntemattomat avaimet' : 'Tuntematon avain'}: ${ax(d.keys, ', ')}`;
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
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'caractères', verb: 'avoir' },
                file: { unit: 'octets', verb: 'avoir' },
                array: { unit: 'éléments', verb: 'avoir' },
                set: { unit: 'éléments', verb: 'avoir' },
              }),
              (b = {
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
              (c = {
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
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Entr\xe9e invalide : instance de ${d.expected} attendu, ${f} re\xe7u`;
                    return `Entr\xe9e invalide : ${a} attendu, ${f} re\xe7u`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Entr\xe9e invalide : ${a5(d.values[0])} attendu`;
                    return `Option invalide : une valeur parmi ${ax(d.values, '|')} attendue`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      f = a[d.origin] ?? null;
                    if (f)
                      return `Trop grand : ${c[d.origin] ?? 'valeur'} doit ${f.verb} ${b}${d.maximum.toString()} ${f.unit ?? 'élément(s)'}`;
                    return `Trop grand : ${c[d.origin] ?? 'valeur'} doit \xeatre ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      f = a[d.origin] ?? null;
                    if (f)
                      return `Trop petit : ${c[d.origin] ?? 'valeur'} doit ${f.verb} ${b}${d.minimum.toString()} ${f.unit}`;
                    return `Trop petit : ${c[d.origin] ?? 'valeur'} doit \xeatre ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Cha\xeene de caract\xe8res invalide : doit commencer par "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Cha\xeene de caract\xe8res invalide : doit se terminer par "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `Cha\xeene de caract\xe8res invalide : doit inclure "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Cha\xeene de caract\xe8res invalide : doit correspondre au motif ${d.pattern}`;
                    return `${b[d.format] ?? d.format} invalide`;
                  case 'not_multiple_of':
                    return `Nombre invalide : doit \xeatre un multiple de ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Cl\xe9${d.keys.length > 1 ? 's' : ''} non reconnue${d.keys.length > 1 ? 's' : ''} : ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Cl\xe9 invalide dans ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Entrée invalide';
                  case 'invalid_element':
                    return `Valeur invalide dans ${d.origin}`;
                }
              }),
          };
        },
        'frCA',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'caractères', verb: 'avoir' },
                file: { unit: 'octets', verb: 'avoir' },
                array: { unit: 'éléments', verb: 'avoir' },
                set: { unit: 'éléments', verb: 'avoir' },
                map: { unit: 'éléments', verb: 'avoir' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Entr\xe9e invalide : attendu instanceof ${d.expected}, re\xe7u ${f}`;
                    return `Entr\xe9e invalide : attendu ${a}, re\xe7u ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Entr\xe9e invalide : attendu ${a5(d.values[0])}`;
                    return `Option invalide : attendu l'une des valeurs suivantes ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '≤' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Trop grand : attendu que ${d.origin ?? 'la valeur'} ait ${b}${d.maximum.toString()} ${c.unit}`;
                    return `Trop grand : attendu que ${d.origin ?? 'la valeur'} soit ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '≥' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Trop petit : attendu que ${d.origin} ait ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Trop petit : attendu que ${d.origin} soit ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Cha\xeene invalide : doit commencer par "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Cha\xeene invalide : doit se terminer par "${d.suffix}"`;
                    if ('includes' === d.format) return `Cha\xeene invalide : doit inclure "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Cha\xeene invalide : doit correspondre au motif ${d.pattern}`;
                    return `${b[d.format] ?? d.format} invalide`;
                  case 'not_multiple_of':
                    return `Nombre invalide : doit \xeatre un multiple de ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Cl\xe9${d.keys.length > 1 ? 's' : ''} non reconnue${d.keys.length > 1 ? 's' : ''} : ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Cl\xe9 invalide dans ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Entrée invalide';
                  case 'invalid_element':
                    return `Valeur invalide dans ${d.origin}`;
                }
              }),
          };
        },
        'gu',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'અક્ષર', verb: 'હોવા જોઈએ' },
                file: { unit: 'બાયટ', verb: 'હોવા જોઈએ' },
                array: { unit: 'આઇટમ', verb: 'હોવા જોઈએ' },
                set: { unit: 'આઇટમ', verb: 'હોવા જોઈએ' },
                map: { unit: 'એન્ટ્રી', verb: 'હોવા જોઈએ' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    return `અમાન્ય ઇનપુટ: અપેક્ષિત ${a}, પ્રાપ્ત ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `અમાન્ય ઇનપુટ: અપેક્ષિત ${a5(d.values[0])}`;
                    return `અમાન્ય વિકલ્પ: ${ax(d.values, ' | ')} માધ્યમથી એક અપેક્ષિત`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `ખૂબ મોટું: ${d.origin ?? 'મૂલ્ય'} ${b}${d.maximum.toString()} ${c.unit ?? 'એલિમેન્ટ'} હોવા જોઈએ`;
                    return `ખૂબ મોટું: ${d.origin ?? 'મૂલ્ય'} ${b}${d.maximum.toString()} હોવું જોઈએ`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) return `ખૂબ નાનું: ${d.origin} ${b}${d.minimum.toString()} ${c.unit} હોવા જોઈએ`;
                    return `ખૂબ નાનું: ${d.origin} ${b}${d.minimum.toString()} હોવું જોઈએ`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `અમાન્ય સ્ટ્રિંગ: "${d.prefix}" થી શરૂ થવું જોઈએ`;
                    if ('ends_with' === d.format) return `અમાન્ય સ્ટ્રિંગ: "${d.suffix}" પર સમાપ્ત થવું જોઈએ`;
                    if ('includes' === d.format) return `અમાન્ય સ્ટ્રિંગ: "${d.includes}" શામેલ હોવું જોઈએ`;
                    if ('regex' === d.format)
                      return `અમાન્ય સ્ટ્રિંગ: પેટર્ન ${d.pattern} સાથે મેળ ખાવું જોઈએ`;
                    return `અમાન્ય ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `અમાન્ય નંબર: ${d.divisor} નો ગુણાંક હોવો જોઈએ`;
                  case 'unrecognized_keys':
                    return `ઓળખી શકાતા નહીં તે કી${d.keys.length > 1 ? 'ઓ' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `${d.origin} માં અમાન્ય કી`;
                  case 'invalid_union':
                    if (d.options && Array.isArray(d.options) && d.options.length > 0) {
                      let a = d.options.map((a) => `'${a}'`).join(' | ');
                      return `અમાન્ય ડિસ્ક્રિમિનેટર મૂલ્ય. અપેક્ષિત ${a}`;
                    }
                    return 'અમાન્ય ઇનપુટ';
                  case 'invalid_element':
                    return `${d.origin} માં અમાન્ય મૂલ્ય`;
                  default:
                    return 'અમાન્ય ઇનપુટ';
                }
              }),
          };
        },
        'he',
        0,
        function () {
          let a, b, c, d, f, g, h, i, j;
          return {
            localeError:
              ((a = {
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
              (b = {
                string: { unit: 'תווים', shortLabel: 'קצר', longLabel: 'ארוך' },
                file: { unit: 'בייטים', shortLabel: 'קטן', longLabel: 'גדול' },
                array: { unit: 'פריטים', shortLabel: 'קטן', longLabel: 'גדול' },
                set: { unit: 'פריטים', shortLabel: 'קטן', longLabel: 'גדול' },
                number: { unit: '', shortLabel: 'קטן', longLabel: 'גדול' },
              }),
              (c = (b) => (b ? a[b] : void 0)),
              (d = (b) => {
                let d = c(b);
                return d ? d.label : (b ?? a.unknown.label);
              }),
              (f = (a) => `ה${d(a)}`),
              (g = (a) => {
                let b = c(a);
                return 'f' === (b?.gender ?? 'm') ? 'צריכה להיות' : 'צריך להיות';
              }),
              (h = (a) => (a ? (b[a] ?? null) : null)),
              (i = {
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
              (j = { nan: 'NaN' }),
              (b) => {
                switch (b.code) {
                  case 'invalid_type': {
                    let c = b.expected,
                      f = j[c ?? ''] ?? d(c),
                      g = bs(b.input),
                      h = j[g] ?? a[g]?.label ?? g;
                    if (/^[A-Z]/.test(b.expected))
                      return `קלט לא תקין: צריך להיות instanceof ${b.expected}, התקבל ${h}`;
                    return `קלט לא תקין: צריך להיות ${f}, התקבל ${h}`;
                  }
                  case 'invalid_value': {
                    if (1 === b.values.length) return `ערך לא תקין: הערך חייב להיות ${a5(b.values[0])}`;
                    let a = b.values.map((a) => a5(a));
                    if (2 === b.values.length) return `ערך לא תקין: האפשרויות המתאימות הן ${a[0]} או ${a[1]}`;
                    let c = a[a.length - 1],
                      d = a.slice(0, -1).join(', ');
                    return `ערך לא תקין: האפשרויות המתאימות הן ${d} או ${c}`;
                  }
                  case 'too_big': {
                    let a = h(b.origin),
                      c = f(b.origin ?? 'value');
                    if ('string' === b.origin)
                      return `${a?.longLabel ?? 'ארוך'} מדי: ${c} צריכה להכיל ${b.maximum.toString()} ${a?.unit ?? ''} ${b.inclusive ? 'או פחות' : 'לכל היותר'}`.trim();
                    if ('number' === b.origin) {
                      let a = b.inclusive ? `קטן או שווה ל-${b.maximum}` : `קטן מ-${b.maximum}`;
                      return `גדול מדי: ${c} צריך להיות ${a}`;
                    }
                    if ('array' === b.origin || 'set' === b.origin) {
                      let d = 'set' === b.origin ? 'צריכה' : 'צריך',
                        f = b.inclusive
                          ? `${b.maximum} ${a?.unit ?? ''} או פחות`
                          : `פחות מ-${b.maximum} ${a?.unit ?? ''}`;
                      return `גדול מדי: ${c} ${d} להכיל ${f}`.trim();
                    }
                    let d = b.inclusive ? '<=' : '<',
                      i = g(b.origin ?? 'value');
                    if (a?.unit) return `${a.longLabel} מדי: ${c} ${i} ${d}${b.maximum.toString()} ${a.unit}`;
                    return `${a?.longLabel ?? 'גדול'} מדי: ${c} ${i} ${d}${b.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let a = h(b.origin),
                      c = f(b.origin ?? 'value');
                    if ('string' === b.origin)
                      return `${a?.shortLabel ?? 'קצר'} מדי: ${c} צריכה להכיל ${b.minimum.toString()} ${a?.unit ?? ''} ${b.inclusive ? 'או יותר' : 'לפחות'}`.trim();
                    if ('number' === b.origin) {
                      let a = b.inclusive ? `גדול או שווה ל-${b.minimum}` : `גדול מ-${b.minimum}`;
                      return `קטן מדי: ${c} צריך להיות ${a}`;
                    }
                    if ('array' === b.origin || 'set' === b.origin) {
                      let d = 'set' === b.origin ? 'צריכה' : 'צריך';
                      if (1 === b.minimum && b.inclusive) {
                        let a = (b.origin, 'לפחות פריט אחד');
                        return `קטן מדי: ${c} ${d} להכיל ${a}`;
                      }
                      let f = b.inclusive
                        ? `${b.minimum} ${a?.unit ?? ''} או יותר`
                        : `יותר מ-${b.minimum} ${a?.unit ?? ''}`;
                      return `קטן מדי: ${c} ${d} להכיל ${f}`.trim();
                    }
                    let d = b.inclusive ? '>=' : '>',
                      i = g(b.origin ?? 'value');
                    if (a?.unit)
                      return `${a.shortLabel} מדי: ${c} ${i} ${d}${b.minimum.toString()} ${a.unit}`;
                    return `${a?.shortLabel ?? 'קטן'} מדי: ${c} ${i} ${d}${b.minimum.toString()}`;
                  }
                  case 'invalid_format': {
                    if ('starts_with' === b.format) return `המחרוזת חייבת להתחיל ב "${b.prefix}"`;
                    if ('ends_with' === b.format) return `המחרוזת חייבת להסתיים ב "${b.suffix}"`;
                    if ('includes' === b.format) return `המחרוזת חייבת לכלול "${b.includes}"`;
                    if ('regex' === b.format) return `המחרוזת חייבת להתאים לתבנית ${b.pattern}`;
                    let a = i[b.format],
                      c = a?.label ?? b.format,
                      d = a?.gender ?? 'm';
                    return `${c} לא ${'f' === d ? 'תקינה' : 'תקין'}`;
                  }
                  case 'not_multiple_of':
                    return `מספר לא תקין: חייב להיות מכפלה של ${b.divisor}`;
                  case 'unrecognized_keys':
                    return `מפתח${b.keys.length > 1 ? 'ות' : ''} לא מזוה${b.keys.length > 1 ? 'ים' : 'ה'}: ${ax(b.keys, ', ')}`;
                  case 'invalid_key':
                    return 'שדה לא תקין באובייקט';
                  case 'invalid_union':
                  default:
                    return 'קלט לא תקין';
                  case 'invalid_element': {
                    let a = f(b.origin ?? 'array');
                    return `ערך לא תקין ב${a}`;
                  }
                }
              }),
          };
        },
        'hi',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'अक्षर', verb: 'रखने के लिए' },
                file: { unit: 'बाइट्स', verb: 'रखने के लिए' },
                array: { unit: 'तत्व', verb: 'रखने के लिए' },
                set: { unit: 'तत्व', verb: 'रखने के लिए' },
                map: { unit: 'प्रविष्टियाँ', verb: 'रखने के लिए' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    return `अमान्य इनपुट: अपेक्षित ${a}, प्राप्त ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `अमान्य इनपुट: अपेक्षित ${a5(d.values[0])}`;
                    return `अमान्य विकल्प: अपेक्षित मानों में से एक ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `बहुत बड़ा: अपेक्षित था कि ${d.origin ?? 'मान'} में ${b}${d.maximum} ${c.unit} हों`;
                    return `बहुत बड़ा: अपेक्षित था कि ${d.origin ?? 'मान'} ${b}${d.maximum} हो`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) return `बहुत छोटा: अपेक्षित था कि ${d.origin} में ${b}${d.minimum} ${c.unit} हों`;
                    return `बहुत छोटा: अपेक्षित था कि ${d.origin} ${b}${d.minimum} हो`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `अमान्य स्ट्रिंग: "${d.prefix}" से शुरू होना चाहिए`;
                    if ('ends_with' === d.format)
                      return `अमान्य स्ट्रिंग: "${d.suffix}" पर समाप्त होना चाहिए`;
                    if ('includes' === d.format)
                      return `अमान्य स्ट्रिंग: इसमें "${d.includes}" शामिल होना चाहिए`;
                    if ('regex' === d.format) return `अमान्य स्ट्रिंग: पैटर्न ${d.pattern} से मेल खाना चाहिए`;
                    return `अमान्य ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `अमान्य संख्या: यह ${d.divisor} का गुणज होना चाहिए`;
                  case 'unrecognized_keys':
                    return `अपरिचित कुंजी${d.keys.length > 1 ? 'याँ' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `अमान्य कुंजी: ${d.origin} में`;
                  case 'invalid_union':
                    if (d.options && Array.isArray(d.options) && d.options.length > 0) {
                      let a = d.options.map((a) => `'${a}'`).join(' | ');
                      return `अमान्य डिस्क्रिमिनेटर मान: अपेक्षित ${a}`;
                    }
                    return 'अमान्य इनपुट';
                  case 'invalid_element':
                    return `अमान्य मान: ${d.origin} में`;
                  default:
                    return 'अमान्य इनपुट';
                }
              }),
          };
        },
        'hr',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'znakova', verb: 'imati' },
                file: { unit: 'bajtova', verb: 'imati' },
                array: { unit: 'stavki', verb: 'imati' },
                set: { unit: 'stavki', verb: 'imati' },
              }),
              (b = {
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
              (c = {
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
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Neispravan unos: očekuje se instanceof ${d.expected}, a primljeno je ${f}`;
                    return `Neispravan unos: očekuje se ${a}, a primljeno je ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Neispravna vrijednost: očekivano ${a5(d.values[0])}`;
                    return `Neispravna opcija: očekivano jedno od ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      f = a[d.origin] ?? null,
                      g = c[d.origin] ?? d.origin;
                    if (f)
                      return `Preveliko: očekivano da ${g ?? 'vrijednost'} ima ${b}${d.maximum.toString()} ${f.unit ?? 'elemenata'}`;
                    return `Preveliko: očekivano da ${g ?? 'vrijednost'} bude ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      f = a[d.origin] ?? null,
                      g = c[d.origin] ?? d.origin;
                    if (f) return `Premalo: očekivano da ${g} ima ${b}${d.minimum.toString()} ${f.unit}`;
                    return `Premalo: očekivano da ${g} bude ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Neispravan tekst: mora započinjati s "${d.prefix}"`;
                    if ('ends_with' === d.format) return `Neispravan tekst: mora završavati s "${d.suffix}"`;
                    if ('includes' === d.format) return `Neispravan tekst: mora sadržavati "${d.includes}"`;
                    if ('regex' === d.format) return `Neispravan tekst: mora odgovarati uzorku ${d.pattern}`;
                    return `Neispravna ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Neispravan broj: mora biti višekratnik od ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Neprepoznat${d.keys.length > 1 ? 'i ključevi' : ' ključ'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Neispravan ključ u ${c[d.origin] ?? d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Neispravan unos';
                  case 'invalid_element':
                    return `Neispravna vrijednost u ${c[d.origin] ?? d.origin}`;
                }
              }),
          };
        },
        'hu',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'karakter', verb: 'legyen' },
                file: { unit: 'byte', verb: 'legyen' },
                array: { unit: 'elem', verb: 'legyen' },
                set: { unit: 'elem', verb: 'legyen' },
                map: { unit: 'elem', verb: 'legyen' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'szám', array: 'tömb' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `\xc9rv\xe9nytelen bemenet: a v\xe1rt \xe9rt\xe9k instanceof ${d.expected}, a kapott \xe9rt\xe9k ${f}`;
                    return `\xc9rv\xe9nytelen bemenet: a v\xe1rt \xe9rt\xe9k ${a}, a kapott \xe9rt\xe9k ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length)
                      return `\xc9rv\xe9nytelen bemenet: a v\xe1rt \xe9rt\xe9k ${a5(d.values[0])}`;
                    return `\xc9rv\xe9nytelen opci\xf3: valamelyik \xe9rt\xe9k v\xe1rt ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `T\xfal nagy: ${d.origin ?? 'érték'} m\xe9rete t\xfal nagy ${b}${d.maximum.toString()} ${c.unit ?? 'elem'}`;
                    return `T\xfal nagy: a bemeneti \xe9rt\xe9k ${d.origin ?? 'érték'} t\xfal nagy: ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `T\xfal kicsi: a bemeneti \xe9rt\xe9k ${d.origin} m\xe9rete t\xfal kicsi ${b}${d.minimum.toString()} ${c.unit}`;
                    return `T\xfal kicsi: a bemeneti \xe9rt\xe9k ${d.origin} t\xfal kicsi ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `\xc9rv\xe9nytelen string: "${d.prefix}" \xe9rt\xe9kkel kell kezdődnie`;
                    if ('ends_with' === d.format)
                      return `\xc9rv\xe9nytelen string: "${d.suffix}" \xe9rt\xe9kkel kell v\xe9gződnie`;
                    if ('includes' === d.format)
                      return `\xc9rv\xe9nytelen string: "${d.includes}" \xe9rt\xe9ket kell tartalmaznia`;
                    if ('regex' === d.format)
                      return `\xc9rv\xe9nytelen string: ${d.pattern} mint\xe1nak kell megfelelnie`;
                    return `\xc9rv\xe9nytelen ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `\xc9rv\xe9nytelen sz\xe1m: ${d.divisor} t\xf6bbsz\xf6r\xf6s\xe9nek kell lennie`;
                  case 'unrecognized_keys':
                    return `Ismeretlen kulcs${d.keys.length > 1 ? 's' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `\xc9rv\xe9nytelen kulcs ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Érvénytelen bemenet';
                  case 'invalid_element':
                    return `\xc9rv\xe9nytelen \xe9rt\xe9k: ${d.origin}`;
                }
              }),
          };
        },
        'hy',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: { one: 'նշան', many: 'նշաններ' }, verb: 'ունենալ' },
                file: { unit: { one: 'բայթ', many: 'բայթեր' }, verb: 'ունենալ' },
                array: { unit: { one: 'տարր', many: 'տարրեր' }, verb: 'ունենալ' },
                set: { unit: { one: 'տարր', many: 'տարրեր' }, verb: 'ունենալ' },
                map: { unit: { one: 'տարր', many: 'տարրեր' }, verb: 'ունենալ' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'թիվ', array: 'զանգված' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Սխալ մուտքագրում․ սպասվում էր instanceof ${d.expected}, ստացվել է ${f}`;
                    return `Սխալ մուտքագրում․ սպասվում էր ${a}, ստացվել է ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Սխալ մուտքագրում․ սպասվում էր ${a5(d.values[1])}`;
                    return `Սխալ տարբերակ․ սպասվում էր հետևյալներից մեկը՝ ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c) {
                      let a = f4(Number(d.maximum), c.unit.one, c.unit.many);
                      return `Չափազանց մեծ արժեք․ սպասվում է, որ ${f5(d.origin ?? 'արժեք')} կունենա ${b}${d.maximum.toString()} ${a}`;
                    }
                    return `Չափազանց մեծ արժեք․ սպասվում է, որ ${f5(d.origin ?? 'արժեք')} լինի ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) {
                      let a = f4(Number(d.minimum), c.unit.one, c.unit.many);
                      return `Չափազանց փոքր արժեք․ սպասվում է, որ ${f5(d.origin)} կունենա ${b}${d.minimum.toString()} ${a}`;
                    }
                    return `Չափազանց փոքր արժեք․ սպասվում է, որ ${f5(d.origin)} լինի ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `Սխալ տող․ պետք է սկսվի "${d.prefix}"-ով`;
                    if ('ends_with' === d.format) return `Սխալ տող․ պետք է ավարտվի "${d.suffix}"-ով`;
                    if ('includes' === d.format) return `Սխալ տող․ պետք է պարունակի "${d.includes}"`;
                    if ('regex' === d.format) return `Սխալ տող․ պետք է համապատասխանի ${d.pattern} ձևաչափին`;
                    return `Սխալ ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Սխալ թիվ․ պետք է բազմապատիկ լինի ${d.divisor}-ի`;
                  case 'unrecognized_keys':
                    return `Չճանաչված բանալի${d.keys.length > 1 ? 'ներ' : ''}. ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Սխալ բանալի ${f5(d.origin)}-ում`;
                  case 'invalid_union':
                  default:
                    return 'Սխալ մուտքագրում';
                  case 'invalid_element':
                    return `Սխալ արժեք ${f5(d.origin)}-ում`;
                }
              }),
          };
        },
        'id',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'karakter', verb: 'memiliki' },
                file: { unit: 'byte', verb: 'memiliki' },
                array: { unit: 'item', verb: 'memiliki' },
                set: { unit: 'item', verb: 'memiliki' },
                map: { unit: 'item', verb: 'memiliki' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Input tidak valid: diharapkan instanceof ${d.expected}, diterima ${f}`;
                    return `Input tidak valid: diharapkan ${a}, diterima ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Input tidak valid: diharapkan ${a5(d.values[0])}`;
                    return `Pilihan tidak valid: diharapkan salah satu dari ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Terlalu besar: diharapkan ${d.origin ?? 'value'} memiliki ${b}${d.maximum.toString()} ${c.unit ?? 'elemen'}`;
                    return `Terlalu besar: diharapkan ${d.origin ?? 'value'} menjadi ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Terlalu kecil: diharapkan ${d.origin} memiliki ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Terlalu kecil: diharapkan ${d.origin} menjadi ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `String tidak valid: harus dimulai dengan "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `String tidak valid: harus berakhir dengan "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `String tidak valid: harus menyertakan "${d.includes}"`;
                    if ('regex' === d.format) return `String tidak valid: harus sesuai pola ${d.pattern}`;
                    return `${b[d.format] ?? d.format} tidak valid`;
                  case 'not_multiple_of':
                    return `Angka tidak valid: harus kelipatan dari ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Kunci tidak dikenali ${d.keys.length > 1 ? 's' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Kunci tidak valid di ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Input tidak valid';
                  case 'invalid_element':
                    return `Nilai tidak valid di ${d.origin}`;
                }
              }),
          };
        },
        'is',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'stafi', verb: 'að hafa' },
                file: { unit: 'bæti', verb: 'að hafa' },
                array: { unit: 'hluti', verb: 'að hafa' },
                set: { unit: 'hluti', verb: 'að hafa' },
                map: { unit: 'hluti', verb: 'að hafa' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'númer', array: 'fylki' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Rangt gildi: \xde\xfa sl\xf3st inn ${f} \xfear sem \xe1 a\xf0 vera instanceof ${d.expected}`;
                    return `Rangt gildi: \xde\xfa sl\xf3st inn ${f} \xfear sem \xe1 a\xf0 vera ${a}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Rangt gildi: gert r\xe1\xf0 fyrir ${a5(d.values[0])}`;
                    return `\xd3gilt val: m\xe1 vera eitt af eftirfarandi ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Of st\xf3rt: gert er r\xe1\xf0 fyrir a\xf0 ${d.origin ?? 'gildi'} hafi ${b}${d.maximum.toString()} ${c.unit ?? 'hluti'}`;
                    return `Of st\xf3rt: gert er r\xe1\xf0 fyrir a\xf0 ${d.origin ?? 'gildi'} s\xe9 ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Of l\xedti\xf0: gert er r\xe1\xf0 fyrir a\xf0 ${d.origin} hafi ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Of l\xedti\xf0: gert er r\xe1\xf0 fyrir a\xf0 ${d.origin} s\xe9 ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `\xd3gildur strengur: ver\xf0ur a\xf0 byrja \xe1 "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `\xd3gildur strengur: ver\xf0ur a\xf0 enda \xe1 "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `\xd3gildur strengur: ver\xf0ur a\xf0 innihalda "${d.includes}"`;
                    if ('regex' === d.format)
                      return `\xd3gildur strengur: ver\xf0ur a\xf0 fylgja mynstri ${d.pattern}`;
                    return `Rangt ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `R\xf6ng tala: ver\xf0ur a\xf0 vera margfeldi af ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `\xd3\xfeekkt ${d.keys.length > 1 ? 'ir lyklar' : 'ur lykill'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Rangur lykill \xed ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Rangt gildi';
                  case 'invalid_element':
                    return `Rangt gildi \xed ${d.origin}`;
                }
              }),
          };
        },
        'it',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'caratteri', verb: 'avere' },
                file: { unit: 'byte', verb: 'avere' },
                array: { unit: 'elementi', verb: 'avere' },
                set: { unit: 'elementi', verb: 'avere' },
                map: { unit: 'elementi', verb: 'avere' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'numero', array: 'vettore' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Input non valido: atteso instanceof ${d.expected}, ricevuto ${f}`;
                    return `Input non valido: atteso ${a}, ricevuto ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Input non valido: atteso ${a5(d.values[0])}`;
                    return `Opzione non valida: atteso uno tra ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Troppo grande: ${d.origin ?? 'valore'} deve avere ${b}${d.maximum.toString()} ${c.unit ?? 'elementi'}`;
                    return `Troppo grande: ${d.origin ?? 'valore'} deve essere ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Troppo piccolo: ${d.origin} deve avere ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Troppo piccolo: ${d.origin} deve essere ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Stringa non valida: deve iniziare con "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Stringa non valida: deve terminare con "${d.suffix}"`;
                    if ('includes' === d.format) return `Stringa non valida: deve includere "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Stringa non valida: deve corrispondere al pattern ${d.pattern}`;
                    return `Input non valido: ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Numero non valido: deve essere un multiplo di ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Chiav${d.keys.length > 1 ? 'i' : 'e'} non riconosciut${d.keys.length > 1 ? 'e' : 'a'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Chiave non valida in ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Input non valido';
                  case 'invalid_element':
                    return `Valore non valido in ${d.origin}`;
                }
              }),
          };
        },
        'ja',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: '文字', verb: 'である' },
                file: { unit: 'バイト', verb: 'である' },
                array: { unit: '要素', verb: 'である' },
                set: { unit: '要素', verb: 'である' },
                map: { unit: '要素', verb: 'である' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: '数値', array: '配列' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `無効な入力: instanceof ${d.expected}が期待されましたが、${f}が入力されました`;
                    return `無効な入力: ${a}が期待されましたが、${f}が入力されました`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `無効な入力: ${a5(d.values[0])}が期待されました`;
                    return `無効な選択: ${ax(d.values, '、')}のいずれかである必要があります`;
                  case 'too_big': {
                    let b = d.inclusive ? '以下である' : 'より小さい',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `大きすぎる値: ${d.origin ?? '値'}は${d.maximum.toString()}${c.unit ?? '要素'}${b}必要があります`;
                    return `大きすぎる値: ${d.origin ?? '値'}は${d.maximum.toString()}${b}必要があります`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '以上である' : 'より大きい',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `小さすぎる値: ${d.origin}は${d.minimum.toString()}${c.unit}${b}必要があります`;
                    return `小さすぎる値: ${d.origin}は${d.minimum.toString()}${b}必要があります`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `無効な文字列: "${d.prefix}"で始まる必要があります`;
                    if ('ends_with' === d.format) return `無効な文字列: "${d.suffix}"で終わる必要があります`;
                    if ('includes' === d.format) return `無効な文字列: "${d.includes}"を含む必要があります`;
                    if ('regex' === d.format)
                      return `無効な文字列: パターン${d.pattern}に一致する必要があります`;
                    return `無効な${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `無効な数値: ${d.divisor}の倍数である必要があります`;
                  case 'unrecognized_keys':
                    return `認識されていないキー${d.keys.length > 1 ? '群' : ''}: ${ax(d.keys, '、')}`;
                  case 'invalid_key':
                    return `${d.origin}内の無効なキー`;
                  case 'invalid_union':
                  default:
                    return '無効な入力';
                  case 'invalid_element':
                    return `${d.origin}内の無効な値`;
                }
              }),
          };
        },
        'ka',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'სიმბოლო', verb: 'უნდა შეიცავდეს' },
                file: { unit: 'ბაიტი', verb: 'უნდა შეიცავდეს' },
                array: { unit: 'ელემენტი', verb: 'უნდა შეიცავდეს' },
                set: { unit: 'ელემენტი', verb: 'უნდა შეიცავდეს' },
                map: { unit: 'ელემენტი', verb: 'უნდა შეიცავდეს' },
              }),
              (b = {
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
              (c = {
                nan: 'NaN',
                number: 'რიცხვი',
                string: 'ველი',
                boolean: 'ბულეანი',
                function: 'ფუნქცია',
                array: 'მასივი',
              }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `არასწორი შეყვანა: მოსალოდნელი instanceof ${d.expected}, მიღებული ${f}`;
                    return `არასწორი შეყვანა: მოსალოდნელი ${a}, მიღებული ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `არასწორი შეყვანა: მოსალოდნელი ${a5(d.values[0])}`;
                    return `არასწორი ვარიანტი: მოსალოდნელია ერთ-ერთი ${ax(d.values, '|')}-დან`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `ზედმეტად დიდი: მოსალოდნელი ${d.origin ?? 'მნიშვნელობა'} ${c.verb} ${b}${d.maximum.toString()} ${c.unit}`;
                    return `ზედმეტად დიდი: მოსალოდნელი ${d.origin ?? 'მნიშვნელობა'} იყოს ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `ზედმეტად პატარა: მოსალოდნელი ${d.origin} ${c.verb} ${b}${d.minimum.toString()} ${c.unit}`;
                    return `ზედმეტად პატარა: მოსალოდნელი ${d.origin} იყოს ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `არასწორი ველი: უნდა იწყებოდეს "${d.prefix}"-ით`;
                    if ('ends_with' === d.format) return `არასწორი ველი: უნდა მთავრდებოდეს "${d.suffix}"-ით`;
                    if ('includes' === d.format) return `არასწორი ველი: უნდა შეიცავდეს "${d.includes}"-ს`;
                    if ('regex' === d.format)
                      return `არასწორი ველი: უნდა შეესაბამებოდეს შაბლონს ${d.pattern}`;
                    return `არასწორი ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `არასწორი რიცხვი: უნდა იყოს ${d.divisor}-ის ჯერადი`;
                  case 'unrecognized_keys':
                    return `უცნობი გასაღებ${d.keys.length > 1 ? 'ები' : 'ი'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `არასწორი გასაღები ${d.origin}-ში`;
                  case 'invalid_union':
                  default:
                    return 'არასწორი შეყვანა';
                  case 'invalid_element':
                    return `არასწორი მნიშვნელობა ${d.origin}-ში`;
                }
              }),
          };
        },
        'kh',
        0,
        function () {
          return f6();
        },
        'km',
        0,
        f6,
        'kn',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'ಅಕ್ಷರಗಳು', verb: 'ಹೊಂದಲು' },
                file: { unit: 'ಬೈಟ್‌ಗಳು', verb: 'ಹೊಂದಲು' },
                array: { unit: 'ವಸ್ತುಗಳು', verb: 'ಹೊಂದಲು' },
                set: { unit: 'ವಸ್ತುಗಳು', verb: 'ಹೊಂದಲು' },
                map: { unit: 'entries', verb: 'ಹೊಂದಲು' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    return `ಅಮಾನ್ಯ ಇನ್‌ಪುಟ್: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${a}, ಸ್ವೀಕರಿಸಿದನು ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `ಅಮಾನ್ಯ ಇನ್‌ಪುಟ್: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${a5(d.values[0])}`;
                    return `ಅಮಾನ್ಯ ಆಯ್ಕೆ: ಇವುಗಳಲ್ಲಿ ಒಂದನ್ನು ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `ತುಂಬಾ ದೊಡ್ಡದು: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${d.origin ?? 'value'} ಹೊಂದಲು ${b}${d.maximum.toString()} ${c.unit ?? 'ಅಂಶಗಳು'}`;
                    return `ತುಂಬಾ ದೊಡ್ಡದು: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${d.origin ?? 'value'} ಎಂದು ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `ತುಂಬಾ ಚಿಕ್ಕದು: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${d.origin} ಹೊಂದಲು ${b}${d.minimum.toString()} ${c.unit}`;
                    return `ತುಂಬಾ ಚಿಕ್ಕದು: ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${d.origin} ಎಂದು ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `ಅಮಾನ್ಯವಾದ ಸ್ಟ್ರಿಂಗ್: ಇದರೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಬೇಕು "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `ಅಮಾನ್ಯವಾದ ಸ್ಟ್ರಿಂಗ್: ಇದರೊಂದಿಗೆ ಕೊನೆಗೊಳ್ಳಬೇಕು "${d.suffix}"`;
                    if ('includes' === d.format) return `ಅಮಾನ್ಯ ಸ್ಟ್ರಿಂಗ್: ಒಳಗೊಂಡಿರಬೇಕು "${d.includes}"`;
                    if ('regex' === d.format)
                      return `ಅಮಾನ್ಯವಾದ ಸ್ಟ್ರಿಂಗ್: ಮಾದರಿಗೆ ಹೊಂದಿಕೆಯಾಗಬೇಕು ${d.pattern}`;
                    return `ಅಮಾನ್ಯ ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `ಅಮಾನ್ಯ ಸಂಖ್ಯೆ: ಬಹುಸಂಖ್ಯೆಯಾಗಿರಬೇಕು ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `ಗುರುತಿಸಲಾಗದ ಕೀ ${d.keys.length > 1 ? 's' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `ಅಮಾನ್ಯವಾದ ಕೀ ಇನ್ ${d.origin}`;
                  case 'invalid_union':
                    if (d.options && Array.isArray(d.options) && d.options.length > 0) {
                      let a = d.options.map((a) => `'${a}'`).join(' | ');
                      return `ಅಮಾನ್ಯ ತಾರತಮ್ಯ ಮೌಲ್ಯ. ನಿರೀಕ್ಷಿಸಲಾಗಿದೆ ${a}`;
                    }
                    return 'ಅಮಾನ್ಯ ಇನ್‌ಪುಟ್';
                  case 'invalid_element':
                    return `ರಲ್ಲಿ ಅಮಾನ್ಯ ಮೌಲ್ಯ ${d.origin}`;
                  default:
                    return 'ಅಮಾನ್ಯ ಇನ್‌ಪುಟ್';
                }
              }),
          };
        },
        'ko',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: '문자', verb: 'to have' },
                file: { unit: '바이트', verb: 'to have' },
                array: { unit: '개', verb: 'to have' },
                set: { unit: '개', verb: 'to have' },
                map: { unit: '개', verb: 'to have' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `잘못된 입력: 예상 타입은 instanceof ${d.expected}, 받은 타입은 ${f}입니다`;
                    return `잘못된 입력: 예상 타입은 ${a}, 받은 타입은 ${f}입니다`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `잘못된 입력: 값은 ${a5(d.values[0])} 이어야 합니다`;
                    return `잘못된 옵션: ${ax(d.values, '또는 ')} 중 하나여야 합니다`;
                  case 'too_big': {
                    let b = d.inclusive ? '이하' : '미만',
                      c = '미만' === b ? '이어야 합니다' : '여야 합니다',
                      f = a[d.origin] ?? null,
                      g = f?.unit ?? '요소';
                    if (f) return `${d.origin ?? '값'}이 너무 큽니다: ${d.maximum.toString()}${g} ${b}${c}`;
                    return `${d.origin ?? '값'}이 너무 큽니다: ${d.maximum.toString()} ${b}${c}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '이상' : '초과',
                      c = '이상' === b ? '이어야 합니다' : '여야 합니다',
                      f = a[d.origin] ?? null,
                      g = f?.unit ?? '요소';
                    if (f) return `${d.origin ?? '값'}이 너무 작습니다: ${d.minimum.toString()}${g} ${b}${c}`;
                    return `${d.origin ?? '값'}이 너무 작습니다: ${d.minimum.toString()} ${b}${c}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `잘못된 문자열: "${d.prefix}"(으)로 시작해야 합니다`;
                    if ('ends_with' === d.format) return `잘못된 문자열: "${d.suffix}"(으)로 끝나야 합니다`;
                    if ('includes' === d.format)
                      return `잘못된 문자열: "${d.includes}"을(를) 포함해야 합니다`;
                    if ('regex' === d.format)
                      return `잘못된 문자열: 정규식 ${d.pattern} 패턴과 일치해야 합니다`;
                    return `잘못된 ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `잘못된 숫자: ${d.divisor}의 배수여야 합니다`;
                  case 'unrecognized_keys':
                    return `인식할 수 없는 키: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `잘못된 키: ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return '잘못된 입력';
                  case 'invalid_element':
                    return `잘못된 값: ${d.origin}`;
                }
              }),
          };
        },
        'lt',
        0,
        function () {
          return {
            localeError: (() => {
              let a = {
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
              function b(b, c, d, f) {
                let g = a[b] ?? null;
                return null === g
                  ? g
                  : { unit: g.unit[c], verb: g.verb[f][d ? 'inclusive' : 'notInclusive'] };
              }
              let c = {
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
                d = {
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
              return (a) => {
                switch (a.code) {
                  case 'invalid_type': {
                    let b = d[a.expected] ?? a.expected,
                      c = bs(a.input),
                      f = d[c] ?? c;
                    if (/^[A-Z]/.test(a.expected))
                      return `Gautas tipas ${f}, o tikėtasi - instanceof ${a.expected}`;
                    return `Gautas tipas ${f}, o tikėtasi - ${b}`;
                  }
                  case 'invalid_value':
                    if (1 === a.values.length) return `Privalo būti ${a5(a.values[0])}`;
                    return `Privalo būti vienas iš ${ax(a.values, '|')} pasirinkimų`;
                  case 'too_big': {
                    let c = d[a.origin] ?? a.origin,
                      f = b(a.origin, f8(Number(a.maximum)), a.inclusive ?? !1, 'smaller');
                    if (f?.verb)
                      return `${f7(c ?? a.origin ?? 'reikšmė')} ${f.verb} ${a.maximum.toString()} ${f.unit ?? 'elementų'}`;
                    let g = a.inclusive ? 'ne didesnis kaip' : 'mažesnis kaip';
                    return `${f7(c ?? a.origin ?? 'reikšmė')} turi būti ${g} ${a.maximum.toString()} ${f?.unit}`;
                  }
                  case 'too_small': {
                    let c = d[a.origin] ?? a.origin,
                      f = b(a.origin, f8(Number(a.minimum)), a.inclusive ?? !1, 'bigger');
                    if (f?.verb)
                      return `${f7(c ?? a.origin ?? 'reikšmė')} ${f.verb} ${a.minimum.toString()} ${f.unit ?? 'elementų'}`;
                    let g = a.inclusive ? 'ne mažesnis kaip' : 'didesnis kaip';
                    return `${f7(c ?? a.origin ?? 'reikšmė')} turi būti ${g} ${a.minimum.toString()} ${f?.unit}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === a.format) return `Eilutė privalo prasidėti "${a.prefix}"`;
                    if ('ends_with' === a.format) return `Eilutė privalo pasibaigti "${a.suffix}"`;
                    if ('includes' === a.format) return `Eilutė privalo įtraukti "${a.includes}"`;
                    if ('regex' === a.format) return `Eilutė privalo atitikti ${a.pattern}`;
                    return `Neteisingas ${c[a.format] ?? a.format}`;
                  case 'not_multiple_of':
                    return `Skaičius privalo būti ${a.divisor} kartotinis.`;
                  case 'unrecognized_keys':
                    return `Neatpažint${a.keys.length > 1 ? 'i' : 'as'} rakt${a.keys.length > 1 ? 'ai' : 'as'}: ${ax(a.keys, ', ')}`;
                  case 'invalid_key':
                    return 'Rastas klaidingas raktas';
                  case 'invalid_union':
                  default:
                    return 'Klaidinga įvestis';
                  case 'invalid_element': {
                    let b = d[a.origin] ?? a.origin;
                    return `${f7(b ?? a.origin ?? 'reikšmė')} turi klaidingą įvestį`;
                  }
                }
              };
            })(),
          };
        },
        'mk',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'знаци', verb: 'да имаат' },
                file: { unit: 'бајти', verb: 'да имаат' },
                array: { unit: 'ставки', verb: 'да имаат' },
                set: { unit: 'ставки', verb: 'да имаат' },
                map: { unit: 'ставки', verb: 'да имаат' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'број', array: 'низа' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Грешен внес: се очекува instanceof ${d.expected}, примено ${f}`;
                    return `Грешен внес: се очекува ${a}, примено ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Invalid input: expected ${a5(d.values[0])}`;
                    return `Грешана опција: се очекува една ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Премногу голем: се очекува ${d.origin ?? 'вредноста'} да има ${b}${d.maximum.toString()} ${c.unit ?? 'елементи'}`;
                    return `Премногу голем: се очекува ${d.origin ?? 'вредноста'} да биде ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Премногу мал: се очекува ${d.origin} да има ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Премногу мал: се очекува ${d.origin} да биде ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Неважечка низа: мора да започнува со "${d.prefix}"`;
                    if ('ends_with' === d.format) return `Неважечка низа: мора да завршува со "${d.suffix}"`;
                    if ('includes' === d.format) return `Неважечка низа: мора да вклучува "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Неважечка низа: мора да одгоара на патернот ${d.pattern}`;
                    return `Invalid ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Грешен број: мора да биде делив со ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `${d.keys.length > 1 ? 'Непрепознаени клучеви' : 'Непрепознаен клуч'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Грешен клуч во ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Грешен внес';
                  case 'invalid_element':
                    return `Грешна вредност во ${d.origin}`;
                }
              }),
          };
        },
        'ms',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'aksara', verb: 'mempunyai' },
                file: { unit: 'bait', verb: 'mempunyai' },
                array: { unit: 'elemen', verb: 'mempunyai' },
                set: { unit: 'elemen', verb: 'mempunyai' },
                map: { unit: 'elemen', verb: 'mempunyai' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'nombor' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Input tidak sah: dijangka instanceof ${d.expected}, diterima ${f}`;
                    return `Input tidak sah: dijangka ${a}, diterima ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Input tidak sah: dijangka ${a5(d.values[0])}`;
                    return `Pilihan tidak sah: dijangka salah satu daripada ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Terlalu besar: dijangka ${d.origin ?? 'nilai'} ${c.verb} ${b}${d.maximum.toString()} ${c.unit ?? 'elemen'}`;
                    return `Terlalu besar: dijangka ${d.origin ?? 'nilai'} adalah ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Terlalu kecil: dijangka ${d.origin} ${c.verb} ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Terlalu kecil: dijangka ${d.origin} adalah ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `String tidak sah: mesti bermula dengan "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `String tidak sah: mesti berakhir dengan "${d.suffix}"`;
                    if ('includes' === d.format) return `String tidak sah: mesti mengandungi "${d.includes}"`;
                    if ('regex' === d.format)
                      return `String tidak sah: mesti sepadan dengan corak ${d.pattern}`;
                    return `${b[d.format] ?? d.format} tidak sah`;
                  case 'not_multiple_of':
                    return `Nombor tidak sah: perlu gandaan ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Kunci tidak dikenali: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Kunci tidak sah dalam ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Input tidak sah';
                  case 'invalid_element':
                    return `Nilai tidak sah dalam ${d.origin}`;
                }
              }),
          };
        },
        'ne',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'अक्षर', verb: 'हुनुपर्छ' },
                file: { unit: 'बाइट', verb: 'हुनुपर्छ' },
                array: { unit: 'तत्व', verb: 'हुनुपर्छ' },
                set: { unit: 'तत्व', verb: 'हुनुपर्छ' },
                map: { unit: 'प्रविष्टि', verb: 'हुनुपर्छ' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    return `अमान्य इनपुट: अपेक्षित ${a}, प्राप्त ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `अमान्य इनपुट: अपेक्षित ${a5(d.values[0])}`;
                    return `अमान्य विकल्प: अपेक्षित मानहरू मध्ये एक ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `धेरै ठूलो: ${d.origin ?? 'मान'} मा ${b}${d.maximum.toString()} ${c.unit} ${c.verb}`;
                    return `धेरै ठूलो: ${d.origin ?? 'मान'} ${b}${d.maximum.toString()} हुनुपर्छ`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) return `धेरै सानो: ${d.origin} मा ${b}${d.minimum.toString()} ${c.unit} ${c.verb}`;
                    return `धेरै सानो: ${d.origin} ${b}${d.minimum.toString()} हुनुपर्छ`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `अमान्य स्ट्रिङ: "${d.prefix}" बाट सुरु हुनुपर्छ`;
                    if ('ends_with' === d.format) return `अमान्य स्ट्रिङ: "${d.suffix}" मा समाप्त हुनुपर्छ`;
                    if ('includes' === d.format) return `अमान्य स्ट्रिङ: "${d.includes}" समावेश हुनुपर्छ`;
                    if ('regex' === d.format) return `अमान्य स्ट्रिङ: ढाँचा ${d.pattern} सँग मेल खानुपर्छ`;
                    return `अमान्य ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `अमान्य संख्या: ${d.divisor} को गुणज हुनुपर्छ`;
                  case 'unrecognized_keys':
                    return `अपरिचित कुञ्जी${d.keys.length > 1 ? 'हरू' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `अमान्य कुञ्जी: ${d.origin} मा`;
                  case 'invalid_union':
                    if (d.options && Array.isArray(d.options) && d.options.length > 0) {
                      let a = d.options.map((a) => `'${a}'`).join(' | ');
                      return `अमान्य डिस्क्रिमिनेटर मान: अपेक्षित ${a}`;
                    }
                    return 'अमान्य इनपुट';
                  case 'invalid_element':
                    return `अमान्य मान: ${d.origin} मा`;
                  default:
                    return 'अमान्य इनपुट';
                }
              }),
          };
        },
        'nl',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'tekens', verb: 'heeft' },
                file: { unit: 'bytes', verb: 'heeft' },
                array: { unit: 'elementen', verb: 'heeft' },
                set: { unit: 'elementen', verb: 'heeft' },
                map: { unit: 'elementen', verb: 'heeft' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'getal' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Ongeldige invoer: verwacht instanceof ${d.expected}, ontving ${f}`;
                    return `Ongeldige invoer: verwacht ${a}, ontving ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Ongeldige invoer: verwacht ${a5(d.values[0])}`;
                    return `Ongeldige optie: verwacht \xe9\xe9n van ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null,
                      f = 'date' === d.origin ? 'laat' : 'string' === d.origin ? 'lang' : 'groot';
                    if (c)
                      return `Te ${f}: verwacht dat ${d.origin ?? 'waarde'} ${b}${d.maximum.toString()} ${c.unit ?? 'elementen'} ${c.verb}`;
                    return `Te ${f}: verwacht dat ${d.origin ?? 'waarde'} ${b}${d.maximum.toString()} is`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null,
                      f = 'date' === d.origin ? 'vroeg' : 'string' === d.origin ? 'kort' : 'klein';
                    if (c)
                      return `Te ${f}: verwacht dat ${d.origin} ${b}${d.minimum.toString()} ${c.unit} ${c.verb}`;
                    return `Te ${f}: verwacht dat ${d.origin} ${b}${d.minimum.toString()} is`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `Ongeldige tekst: moet met "${d.prefix}" beginnen`;
                    if ('ends_with' === d.format) return `Ongeldige tekst: moet op "${d.suffix}" eindigen`;
                    if ('includes' === d.format) return `Ongeldige tekst: moet "${d.includes}" bevatten`;
                    if ('regex' === d.format)
                      return `Ongeldige tekst: moet overeenkomen met patroon ${d.pattern}`;
                    return `Ongeldig: ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Ongeldig getal: moet een veelvoud van ${d.divisor} zijn`;
                  case 'unrecognized_keys':
                    return `Onbekende key${d.keys.length > 1 ? 's' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ongeldige key in ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Ongeldige invoer';
                  case 'invalid_element':
                    return `Ongeldige waarde in ${d.origin}`;
                }
              }),
          };
        },
        'nn',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'teikn', verb: 'å ha' },
                file: { unit: 'bytes', verb: 'å ha' },
                array: { unit: 'element', verb: 'å innehalde' },
                set: { unit: 'element', verb: 'å innehalde' },
                map: { unit: 'element', verb: 'å innehalde' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'tal', array: 'liste' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Ugyldig input: forventa instanceof ${d.expected}, fekk ${f}`;
                    return `Ugyldig input: forventa ${a}, fekk ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Ugyldig verdi: forventa ${a5(d.values[0])}`;
                    return `Ugyldig val: forventa eitt av ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `For stor(t): forventa ${d.origin ?? 'value'} til \xe5 ha ${b}${d.maximum.toString()} ${c.unit ?? 'element'}`;
                    return `For stor(t): forventa ${d.origin ?? 'value'} til \xe5 ha ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `For lite(n): forventa ${d.origin} til \xe5 ha ${b}${d.minimum.toString()} ${c.unit}`;
                    return `For lite(n): forventa ${d.origin} til \xe5 ha ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `Ugyldig streng: m\xe5 starte med "${d.prefix}"`;
                    if ('ends_with' === d.format) return `Ugyldig streng: m\xe5 slutte med "${d.suffix}"`;
                    if ('includes' === d.format) return `Ugyldig streng: m\xe5 innehalde "${d.includes}"`;
                    if ('regex' === d.format) return `Ugyldig streng: m\xe5 matche m\xf8nsteret ${d.pattern}`;
                    return `Ugyldig ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Ugyldig tal: m\xe5 vere eit multiplum av ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `${d.keys.length > 1 ? 'Ukjende nøklar' : 'Ukjend nøkkel'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ugyldig n\xf8kkel i ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Ugyldig input';
                  case 'invalid_element':
                    return `Ugyldig verdi i ${d.origin}`;
                }
              }),
          };
        },
        'no',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'tegn', verb: 'å ha' },
                file: { unit: 'bytes', verb: 'å ha' },
                array: { unit: 'elementer', verb: 'å inneholde' },
                set: { unit: 'elementer', verb: 'å inneholde' },
                map: { unit: 'elementer', verb: 'å inneholde' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'tall', array: 'liste' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Ugyldig input: forventet instanceof ${d.expected}, fikk ${f}`;
                    return `Ugyldig input: forventet ${a}, fikk ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Ugyldig verdi: forventet ${a5(d.values[0])}`;
                    return `Ugyldig valg: forventet en av ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `For stor(t): forventet ${d.origin ?? 'value'} til \xe5 ha ${b}${d.maximum.toString()} ${c.unit ?? 'elementer'}`;
                    return `For stor(t): forventet ${d.origin ?? 'value'} til \xe5 ha ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `For lite(n): forventet ${d.origin} til \xe5 ha ${b}${d.minimum.toString()} ${c.unit}`;
                    return `For lite(n): forventet ${d.origin} til \xe5 ha ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `Ugyldig streng: m\xe5 starte med "${d.prefix}"`;
                    if ('ends_with' === d.format) return `Ugyldig streng: m\xe5 ende med "${d.suffix}"`;
                    if ('includes' === d.format) return `Ugyldig streng: m\xe5 inneholde "${d.includes}"`;
                    if ('regex' === d.format) return `Ugyldig streng: m\xe5 matche m\xf8nsteret ${d.pattern}`;
                    return `Ugyldig ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Ugyldig tall: m\xe5 v\xe6re et multiplum av ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `${d.keys.length > 1 ? 'Ukjente nøkler' : 'Ukjent nøkkel'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ugyldig n\xf8kkel i ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Ugyldig input';
                  case 'invalid_element':
                    return `Ugyldig verdi i ${d.origin}`;
                }
              }),
          };
        },
        'ota',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'harf', verb: 'olmalıdır' },
                file: { unit: 'bayt', verb: 'olmalıdır' },
                array: { unit: 'unsur', verb: 'olmalıdır' },
                set: { unit: 'unsur', verb: 'olmalıdır' },
                map: { unit: 'unsur', verb: 'olmalıdır' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'numara', array: 'saf', null: 'gayb' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `F\xe2sit giren: umulan instanceof ${d.expected}, alınan ${f}`;
                    return `F\xe2sit giren: umulan ${a}, alınan ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `F\xe2sit giren: umulan ${a5(d.values[0])}`;
                    return `F\xe2sit tercih: m\xfbteberler ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Fazla b\xfcy\xfck: ${d.origin ?? 'value'}, ${b}${d.maximum.toString()} ${c.unit ?? 'elements'} sahip olmalıydı.`;
                    return `Fazla b\xfcy\xfck: ${d.origin ?? 'value'}, ${b}${d.maximum.toString()} olmalıydı.`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Fazla k\xfc\xe7\xfck: ${d.origin}, ${b}${d.minimum.toString()} ${c.unit} sahip olmalıydı.`;
                    return `Fazla k\xfc\xe7\xfck: ${d.origin}, ${b}${d.minimum.toString()} olmalıydı.`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `F\xe2sit metin: "${d.prefix}" ile başlamalı.`;
                    if ('ends_with' === d.format) return `F\xe2sit metin: "${d.suffix}" ile bitmeli.`;
                    if ('includes' === d.format) return `F\xe2sit metin: "${d.includes}" ihtiv\xe2 etmeli.`;
                    if ('regex' === d.format) return `F\xe2sit metin: ${d.pattern} nakşına uymalı.`;
                    return `F\xe2sit ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `F\xe2sit sayı: ${d.divisor} katı olmalıydı.`;
                  case 'unrecognized_keys':
                    return `Tanınmayan anahtar ${d.keys.length > 1 ? 's' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `${d.origin} i\xe7in tanınmayan anahtar var.`;
                  case 'invalid_union':
                    return 'Giren tanınamadı.';
                  case 'invalid_element':
                    return `${d.origin} i\xe7in tanınmayan kıymet var.`;
                  default:
                    return 'Kıymet tanınamadı.';
                }
              }),
          };
        },
        'pl',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'znaków', verb: 'mieć' },
                file: { unit: 'bajtów', verb: 'mieć' },
                array: { unit: 'elementów', verb: 'mieć' },
                set: { unit: 'elementów', verb: 'mieć' },
                map: { unit: 'elementów', verb: 'mieć' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'liczba', array: 'tablica' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Nieprawidłowe dane wejściowe: oczekiwano instanceof ${d.expected}, otrzymano ${f}`;
                    return `Nieprawidłowe dane wejściowe: oczekiwano ${a}, otrzymano ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length)
                      return `Nieprawidłowe dane wejściowe: oczekiwano ${a5(d.values[0])}`;
                    return `Nieprawidłowa opcja: oczekiwano jednej z wartości ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Za duża wartość: oczekiwano, że ${d.origin ?? 'wartość'} będzie mieć ${b}${d.maximum.toString()} ${c.unit ?? 'elementów'}`;
                    return `Zbyt duż(y/a/e): oczekiwano, że ${d.origin ?? 'wartość'} będzie wynosić ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Za mała wartość: oczekiwano, że ${d.origin ?? 'wartość'} będzie mieć ${b}${d.minimum.toString()} ${c.unit ?? 'elementów'}`;
                    return `Zbyt mał(y/a/e): oczekiwano, że ${d.origin ?? 'wartość'} będzie wynosić ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Nieprawidłowy ciąg znak\xf3w: musi zaczynać się od "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Nieprawidłowy ciąg znak\xf3w: musi kończyć się na "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `Nieprawidłowy ciąg znak\xf3w: musi zawierać "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Nieprawidłowy ciąg znak\xf3w: musi odpowiadać wzorcowi ${d.pattern}`;
                    return `Nieprawidłow(y/a/e) ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Nieprawidłowa liczba: musi być wielokrotnością ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Nierozpoznane klucze${d.keys.length > 1 ? 's' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Nieprawidłowy klucz w ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Nieprawidłowe dane wejściowe';
                  case 'invalid_element':
                    return `Nieprawidłowa wartość w ${d.origin}`;
                }
              }),
          };
        },
        'ps',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'توکي', verb: 'ولري' },
                file: { unit: 'بایټس', verb: 'ولري' },
                array: { unit: 'توکي', verb: 'ولري' },
                set: { unit: 'توکي', verb: 'ولري' },
                map: { unit: 'توکي', verb: 'ولري' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'عدد', array: 'ارې' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `ناسم ورودي: باید instanceof ${d.expected} وای, مګر ${f} ترلاسه شو`;
                    return `ناسم ورودي: باید ${a} وای, مګر ${f} ترلاسه شو`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `ناسم ورودي: باید ${a5(d.values[0])} وای`;
                    return `ناسم انتخاب: باید یو له ${ax(d.values, '|')} څخه وای`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `ډیر لوی: ${d.origin ?? 'ارزښت'} باید ${b}${d.maximum.toString()} ${c.unit ?? 'عنصرونه'} ولري`;
                    return `ډیر لوی: ${d.origin ?? 'ارزښت'} باید ${b}${d.maximum.toString()} وي`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) return `ډیر کوچنی: ${d.origin} باید ${b}${d.minimum.toString()} ${c.unit} ولري`;
                    return `ډیر کوچنی: ${d.origin} باید ${b}${d.minimum.toString()} وي`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `ناسم متن: باید د "${d.prefix}" سره پیل شي`;
                    if ('ends_with' === d.format) return `ناسم متن: باید د "${d.suffix}" سره پای ته ورسيږي`;
                    if ('includes' === d.format) return `ناسم متن: باید "${d.includes}" ولري`;
                    if ('regex' === d.format) return `ناسم متن: باید د ${d.pattern} سره مطابقت ولري`;
                    return `${b[d.format] ?? d.format} ناسم دی`;
                  case 'not_multiple_of':
                    return `ناسم عدد: باید د ${d.divisor} مضرب وي`;
                  case 'unrecognized_keys':
                    return `ناسم ${d.keys.length > 1 ? 'کلیډونه' : 'کلیډ'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `ناسم کلیډ په ${d.origin} کې`;
                  case 'invalid_union':
                  default:
                    return 'ناسمه ورودي';
                  case 'invalid_element':
                    return `ناسم عنصر په ${d.origin} کې`;
                }
              }),
          };
        },
        'pt',
        0,
        function () {
          return {
            localeError: (() => {
              let a = {
                  string: { unit: 'caracteres' },
                  file: { unit: 'bytes' },
                  array: { unit: 'elementos' },
                  set: { unit: 'elementos' },
                  map: { unit: 'entradas' },
                },
                b = {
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
                c = { definite: 'o', indefinite: 'um' },
                d = { definite: 'a', indefinite: 'uma' },
                f = {
                  string: { name: 'texto', articles: c },
                  number: { name: 'número', articles: c },
                  int: { name: 'número inteiro', articles: c },
                  boolean: { name: 'valor booleano', articles: c },
                  bigint: { name: 'número bigint', articles: c },
                  symbol: { name: 'símbolo', articles: c },
                  undefined: { name: 'valor "undefined"', articles: c },
                  null: { name: 'valor "nulo"', articles: c },
                  never: { name: 'valor "never"', articles: c },
                  void: { name: 'valor "void"', articles: c },
                  date: { name: 'data', articles: d },
                  array: { name: 'vetor', articles: c },
                  object: { name: 'objeto', articles: c },
                  tuple: { name: 'tuplo', articles: c },
                  record: { name: 'registo', articles: c },
                  map: { name: 'mapa', articles: c },
                  set: { name: 'conjunto', articles: c },
                  file: { name: 'ficheiro', articles: c },
                  nonoptional: { name: 'valor não opcional', articles: c },
                  nan: { name: 'valor "NaN"', articles: c },
                  function: { name: 'função', articles: d },
                };
              function g(a, b) {
                let d = f[a] ?? { name: `valor "${a}"`, articles: c };
                return `${d.articles[b]} ${d.name}`;
              }
              return (c) => {
                switch (c.code) {
                  case 'invalid_type': {
                    let a = g(c.expected, 'indefinite'),
                      b = g(bs(c.input), 'indefinite');
                    return `Entrada inv\xe1lida: esperava ${a}, recebeu ${b}`;
                  }
                  case 'invalid_value':
                    if (1 === c.values.length) return `Entrada inv\xe1lida: esperava ${a5(c.values[0])}`;
                    return `Op\xe7\xe3o inv\xe1lida: esperava uma das seguintes op\xe7\xf5es: ${ax(c.values, '|')}`;
                  case 'too_big': {
                    let b = c.inclusive ? '<=' : '<',
                      d = a[c.origin] ?? null;
                    if (d)
                      return `Demasiado grande: esperava que ${g(c.origin, 'definite')} tivesse ${b} ${c.maximum.toString()} ${d.unit ?? 'elementos'}`;
                    return `Demasiado grande: esperava que ${g(c.origin, 'definite')} fosse ${b} ${c.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = c.inclusive ? '>=' : '>',
                      d = a[c.origin] ?? null;
                    if (d)
                      return `Demasiado pequeno: esperava que ${g(c.origin, 'definite')} tivesse ${b} ${c.minimum.toString()} ${d.unit ?? 'elementos'}`;
                    return `Demasiado pequeno: esperava que ${g(c.origin, 'definite')} fosse ${b} ${c.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === c.format)
                      return `Texto inv\xe1lido: deve come\xe7ar por "${c.prefix}"`;
                    if ('ends_with' === c.format) return `Texto inv\xe1lido: deve terminar em "${c.suffix}"`;
                    if ('includes' === c.format) return `Texto inv\xe1lido: deve incluir "${c.includes}"`;
                    if ('regex' === c.format)
                      return `Texto inv\xe1lido: deve corresponder ao padr\xe3o ${c.pattern}`;
                    return `Formato d${b[c.format] ?? c.format} inv\xe1lido`;
                  case 'not_multiple_of':
                    return `N\xfamero inv\xe1lido: deve ser m\xfaltiplo de ${c.divisor}`;
                  case 'unrecognized_keys': {
                    let a = c.keys.length > 1 ? 's' : '';
                    return `Chave${a} inv\xe1lida${a}: ${ax(c.keys, ', ')}`;
                  }
                  case 'invalid_key':
                  case 'invalid_element':
                    return `Entrada inv\xe1lida n${g(c.origin, 'definite')}`;
                  case 'invalid_union':
                    if (c.options && Array.isArray(c.options) && c.options.length > 0) {
                      let a = c.options.map((a) => `'${a}'`).join(' | ');
                      return `Valor de discrimina\xe7\xe3o inv\xe1lido. Esperava ${a}`;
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
              let a = {
                  string: { unit: 'caracteres' },
                  file: { unit: 'bytes' },
                  array: { unit: 'elementos' },
                  set: { unit: 'elementos' },
                  map: { unit: 'entradas' },
                },
                b = {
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
                c = { definite: 'o', indefinite: 'um' },
                d = { definite: 'a', indefinite: 'uma' },
                f = {
                  string: { name: 'texto', articles: c },
                  number: { name: 'número', articles: c },
                  int: { name: 'número inteiro', articles: c },
                  boolean: { name: 'valor booleano', articles: c },
                  bigint: { name: 'número bigint', articles: c },
                  symbol: { name: 'símbolo', articles: c },
                  undefined: { name: 'valor "undefined"', articles: c },
                  null: { name: 'valor "nulo"', articles: c },
                  never: { name: 'valor "never"', articles: c },
                  void: { name: 'valor "void"', articles: c },
                  date: { name: 'data', articles: d },
                  array: { name: 'vetor', articles: c },
                  object: { name: 'objeto', articles: c },
                  tuple: { name: 'tupla', articles: d },
                  record: { name: 'registro', articles: c },
                  map: { name: 'mapa', articles: c },
                  set: { name: 'conjunto', articles: c },
                  file: { name: 'arquivo', articles: c },
                  nonoptional: { name: 'valor não opcional', articles: c },
                  nan: { name: 'valor "NaN"', articles: c },
                  function: { name: 'função', articles: d },
                };
              function g(a, b) {
                let d = f[a] ?? { name: `valor "${a}"`, articles: c };
                return `${d.articles[b]} ${d.name}`;
              }
              return (c) => {
                switch (c.code) {
                  case 'invalid_type': {
                    let a = g(c.expected, 'indefinite'),
                      b = g(bs(c.input), 'indefinite');
                    return `Entrada inv\xe1lida: esperava ${a}, recebeu ${b}`;
                  }
                  case 'invalid_value':
                    if (1 === c.values.length) return `Entrada inv\xe1lida: esperava ${a5(c.values[0])}`;
                    return `Op\xe7\xe3o inv\xe1lida: esperava uma das seguintes op\xe7\xf5es: ${ax(c.values, '|')}`;
                  case 'too_big': {
                    let b = c.inclusive ? '<=' : '<',
                      d = a[c.origin] ?? null;
                    if (d)
                      return `Grande demais: esperava que ${g(c.origin, 'definite')} tivesse ${b} ${c.maximum.toString()} ${d.unit ?? 'elementos'}`;
                    return `Grande demais: esperava que ${g(c.origin, 'definite')} fosse ${b} ${c.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = c.inclusive ? '>=' : '>',
                      d = a[c.origin] ?? null;
                    if (d)
                      return `Pequeno demais: esperava que ${g(c.origin, 'definite')} tivesse ${b} ${c.minimum.toString()} ${d.unit ?? 'elementos'}`;
                    return `Pequeno demais: esperava que ${g(c.origin, 'definite')} fosse ${b} ${c.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === c.format)
                      return `Texto inv\xe1lido: deve come\xe7ar com "${c.prefix}"`;
                    if ('ends_with' === c.format) return `Texto inv\xe1lido: deve terminar com "${c.suffix}"`;
                    if ('includes' === c.format) return `Texto inv\xe1lido: deve incluir "${c.includes}"`;
                    if ('regex' === c.format)
                      return `Texto inv\xe1lido: deve corresponder ao padr\xe3o ${c.pattern}`;
                    return `Formato d${b[c.format] ?? c.format} inv\xe1lido`;
                  case 'not_multiple_of':
                    return `N\xfamero inv\xe1lido: deve ser m\xfaltiplo de ${c.divisor}`;
                  case 'unrecognized_keys': {
                    let a = c.keys.length > 1 ? 's' : '';
                    return `Chave${a} inv\xe1lida${a}: ${ax(c.keys, ', ')}`;
                  }
                  case 'invalid_key':
                  case 'invalid_element':
                    return `Entrada inv\xe1lida n${g(c.origin, 'definite')}`;
                  case 'invalid_union':
                    if (c.options && Array.isArray(c.options) && c.options.length > 0) {
                      let a = c.options.map((a) => `'${a}'`).join(' | ');
                      return `Valor de discrimina\xe7\xe3o inv\xe1lido. Esperava ${a}`;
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
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'caractere', verb: 'să aibă' },
                file: { unit: 'octeți', verb: 'să aibă' },
                array: { unit: 'elemente', verb: 'să aibă' },
                set: { unit: 'elemente', verb: 'să aibă' },
                map: { unit: 'intrări', verb: 'să aibă' },
              }),
              (b = {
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
              (c = {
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
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    return `Intrare invalidă: așteptat ${a}, primit ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Intrare invalidă: așteptat ${a5(d.values[0])}`;
                    return `Opțiune invalidă: așteptat una dintre ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Prea mare: așteptat ca ${d.origin ?? 'valoarea'} ${c.verb} ${b}${d.maximum.toString()} ${c.unit ?? 'elemente'}`;
                    return `Prea mare: așteptat ca ${d.origin ?? 'valoarea'} să fie ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Prea mic: așteptat ca ${d.origin} ${c.verb} ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Prea mic: așteptat ca ${d.origin} să fie ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Șir invalid: trebuie să \xeenceapă cu "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Șir invalid: trebuie să se termine cu "${d.suffix}"`;
                    if ('includes' === d.format) return `Șir invalid: trebuie să includă "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Șir invalid: trebuie să se potrivească cu modelul ${d.pattern}`;
                    return `Format invalid: ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Număr invalid: trebuie să fie multiplu de ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Chei nerecunoscute: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Cheie invalidă \xeen ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Intrare invalidă';
                  case 'invalid_element':
                    return `Valoare invalidă \xeen ${d.origin}`;
                }
              }),
          };
        },
        'ru',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: { one: 'символ', few: 'символа', many: 'символов' }, verb: 'иметь' },
                file: { unit: { one: 'байт', few: 'байта', many: 'байт' }, verb: 'иметь' },
                array: { unit: { one: 'элемент', few: 'элемента', many: 'элементов' }, verb: 'иметь' },
                set: { unit: { one: 'элемент', few: 'элемента', many: 'элементов' }, verb: 'иметь' },
                map: { unit: { one: 'элемент', few: 'элемента', many: 'элементов' }, verb: 'иметь' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'число', array: 'массив' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Неверный ввод: ожидалось instanceof ${d.expected}, получено ${f}`;
                    return `Неверный ввод: ожидалось ${a}, получено ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Неверный ввод: ожидалось ${a5(d.values[0])}`;
                    return `Неверный вариант: ожидалось одно из ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c) {
                      let a = f9(Number(d.maximum), c.unit.one, c.unit.few, c.unit.many);
                      return `Слишком большое значение: ожидалось, что ${d.origin ?? 'значение'} будет иметь ${b}${d.maximum.toString()} ${a}`;
                    }
                    return `Слишком большое значение: ожидалось, что ${d.origin ?? 'значение'} будет ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) {
                      let a = f9(Number(d.minimum), c.unit.one, c.unit.few, c.unit.many);
                      return `Слишком маленькое значение: ожидалось, что ${d.origin} будет иметь ${b}${d.minimum.toString()} ${a}`;
                    }
                    return `Слишком маленькое значение: ожидалось, что ${d.origin} будет ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Неверная строка: должна начинаться с "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Неверная строка: должна заканчиваться на "${d.suffix}"`;
                    if ('includes' === d.format) return `Неверная строка: должна содержать "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Неверная строка: должна соответствовать шаблону ${d.pattern}`;
                    return `Неверный ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Неверное число: должно быть кратным ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Нераспознанн${d.keys.length > 1 ? 'ые' : 'ый'} ключ${d.keys.length > 1 ? 'и' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Неверный ключ в ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Неверные входные данные';
                  case 'invalid_element':
                    return `Неверное значение в ${d.origin}`;
                }
              }),
          };
        },
        'sk',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'znakov', verb: 'mať' },
                file: { unit: 'bajtov', verb: 'mať' },
                array: { unit: 'prvkov', verb: 'mať' },
                set: { unit: 'prvkov', verb: 'mať' },
                map: { unit: 'položiek', verb: 'mať' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'číslo', string: 'reťazec', function: 'funkcia', array: 'pole' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Neplatn\xfd vstup: očak\xe1van\xe9 instanceof ${d.expected}, obdržan\xe9 ${f}`;
                    return `Neplatn\xfd vstup: očak\xe1van\xe9 ${a}, obdržan\xe9 ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Neplatn\xfd vstup: očak\xe1van\xe9 ${a5(d.values[0])}`;
                    return `Neplatn\xfd vstup: očak\xe1van\xe1 jedna z hodn\xf4t ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Hodnota je pr\xedliš veľk\xe1: ${d.origin ?? 'hodnota'} mus\xed mať ${b}${d.maximum.toString()} ${c.unit ?? 'prvkov'}`;
                    return `Hodnota je pr\xedliš veľk\xe1: ${d.origin ?? 'hodnota'} mus\xed byť ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Hodnota je pr\xedliš mal\xe1: ${d.origin ?? 'hodnota'} mus\xed mať ${b}${d.minimum.toString()} ${c.unit ?? 'prvkov'}`;
                    return `Hodnota je pr\xedliš mal\xe1: ${d.origin ?? 'hodnota'} mus\xed byť ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Neplatn\xfd reťazec: mus\xed zač\xednať na "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Neplatn\xfd reťazec: mus\xed končiť na "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `Neplatn\xfd reťazec: mus\xed obsahovať "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Neplatn\xfd reťazec: mus\xed zodpovedať vzoru ${d.pattern}`;
                    return `Neplatn\xfd form\xe1t ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Neplatn\xe9 č\xedslo: mus\xed byť n\xe1sobkom ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Nezn\xe1me kl\xfače: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Neplatn\xfd kl\xfač v ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Neplatný vstup';
                  case 'invalid_element':
                    return `Neplatn\xe1 hodnota v ${d.origin}`;
                }
              }),
          };
        },
        'sl',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'znakov', verb: 'imeti' },
                file: { unit: 'bajtov', verb: 'imeti' },
                array: { unit: 'elementov', verb: 'imeti' },
                set: { unit: 'elementov', verb: 'imeti' },
                map: { unit: 'elementov', verb: 'imeti' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'število', array: 'tabela' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Neveljaven vnos: pričakovano instanceof ${d.expected}, prejeto ${f}`;
                    return `Neveljaven vnos: pričakovano ${a}, prejeto ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Neveljaven vnos: pričakovano ${a5(d.values[0])}`;
                    return `Neveljavna možnost: pričakovano eno izmed ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Preveliko: pričakovano, da bo ${d.origin ?? 'vrednost'} imelo ${b}${d.maximum.toString()} ${c.unit ?? 'elementov'}`;
                    return `Preveliko: pričakovano, da bo ${d.origin ?? 'vrednost'} ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Premajhno: pričakovano, da bo ${d.origin} imelo ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Premajhno: pričakovano, da bo ${d.origin} ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `Neveljaven niz: mora se začeti z "${d.prefix}"`;
                    if ('ends_with' === d.format) return `Neveljaven niz: mora se končati z "${d.suffix}"`;
                    if ('includes' === d.format) return `Neveljaven niz: mora vsebovati "${d.includes}"`;
                    if ('regex' === d.format) return `Neveljaven niz: mora ustrezati vzorcu ${d.pattern}`;
                    return `Neveljaven ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Neveljavno število: mora biti večkratnik ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Neprepoznan${d.keys.length > 1 ? 'i ključi' : ' ključ'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Neveljaven ključ v ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Neveljaven vnos';
                  case 'invalid_element':
                    return `Neveljavna vrednost v ${d.origin}`;
                }
              }),
          };
        },
        'sv',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'tecken', verb: 'att ha' },
                file: { unit: 'bytes', verb: 'att ha' },
                array: { unit: 'objekt', verb: 'att innehålla' },
                set: { unit: 'objekt', verb: 'att innehålla' },
                map: { unit: 'objekt', verb: 'att innehålla' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'antal', array: 'lista' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Ogiltig inmatning: f\xf6rv\xe4ntat instanceof ${d.expected}, fick ${f}`;
                    return `Ogiltig inmatning: f\xf6rv\xe4ntat ${a}, fick ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Ogiltig inmatning: f\xf6rv\xe4ntat ${a5(d.values[0])}`;
                    return `Ogiltigt val: f\xf6rv\xe4ntade en av ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `F\xf6r stor(t): f\xf6rv\xe4ntade ${d.origin ?? 'värdet'} att ha ${b}${d.maximum.toString()} ${c.unit ?? 'element'}`;
                    return `F\xf6r stor(t): f\xf6rv\xe4ntat ${d.origin ?? 'värdet'} att ha ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `F\xf6r lite(t): f\xf6rv\xe4ntade ${d.origin ?? 'värdet'} att ha ${b}${d.minimum.toString()} ${c.unit}`;
                    return `F\xf6r lite(t): f\xf6rv\xe4ntade ${d.origin ?? 'värdet'} att ha ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Ogiltig str\xe4ng: m\xe5ste b\xf6rja med "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Ogiltig str\xe4ng: m\xe5ste sluta med "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `Ogiltig str\xe4ng: m\xe5ste inneh\xe5lla "${d.includes}"`;
                    if ('regex' === d.format)
                      return `Ogiltig str\xe4ng: m\xe5ste matcha m\xf6nstret "${d.pattern}"`;
                    return `Ogiltig(t) ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Ogiltigt tal: m\xe5ste vara en multipel av ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `${d.keys.length > 1 ? 'Okända nycklar' : 'Okänd nyckel'}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Ogiltig nyckel i ${d.origin ?? 'värdet'}`;
                  case 'invalid_union':
                  default:
                    return 'Ogiltig input';
                  case 'invalid_element':
                    return `Ogiltigt v\xe4rde i ${d.origin ?? 'värdet'}`;
                }
              }),
          };
        },
        'ta',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'எழுத்துக்கள்', verb: 'கொண்டிருக்க வேண்டும்' },
                file: { unit: 'பைட்டுகள்', verb: 'கொண்டிருக்க வேண்டும்' },
                array: { unit: 'உறுப்புகள்', verb: 'கொண்டிருக்க வேண்டும்' },
                set: { unit: 'உறுப்புகள்', verb: 'கொண்டிருக்க வேண்டும்' },
                map: { unit: 'உறுப்புகள்', verb: 'கொண்டிருக்க வேண்டும்' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'எண்', array: 'அணி', null: 'வெறுமை' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `தவறான உள்ளீடு: எதிர்பார்க்கப்பட்டது instanceof ${d.expected}, பெறப்பட்டது ${f}`;
                    return `தவறான உள்ளீடு: எதிர்பார்க்கப்பட்டது ${a}, பெறப்பட்டது ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length)
                      return `தவறான உள்ளீடு: எதிர்பார்க்கப்பட்டது ${a5(d.values[0])}`;
                    return `தவறான விருப்பம்: எதிர்பார்க்கப்பட்டது ${ax(d.values, '|')} இல் ஒன்று`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `மிக பெரியது: எதிர்பார்க்கப்பட்டது ${d.origin ?? 'மதிப்பு'} ${b}${d.maximum.toString()} ${c.unit ?? 'உறுப்புகள்'} ஆக இருக்க வேண்டும்`;
                    return `மிக பெரியது: எதிர்பார்க்கப்பட்டது ${d.origin ?? 'மதிப்பு'} ${b}${d.maximum.toString()} ஆக இருக்க வேண்டும்`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `மிகச் சிறியது: எதிர்பார்க்கப்பட்டது ${d.origin} ${b}${d.minimum.toString()} ${c.unit} ஆக இருக்க வேண்டும்`;
                    return `மிகச் சிறியது: எதிர்பார்க்கப்பட்டது ${d.origin} ${b}${d.minimum.toString()} ஆக இருக்க வேண்டும்`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `தவறான சரம்: "${d.prefix}" இல் தொடங்க வேண்டும்`;
                    if ('ends_with' === d.format) return `தவறான சரம்: "${d.suffix}" இல் முடிவடைய வேண்டும்`;
                    if ('includes' === d.format) return `தவறான சரம்: "${d.includes}" ஐ உள்ளடக்க வேண்டும்`;
                    if ('regex' === d.format)
                      return `தவறான சரம்: ${d.pattern} முறைபாட்டுடன் பொருந்த வேண்டும்`;
                    return `தவறான ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `தவறான எண்: ${d.divisor} இன் பலமாக இருக்க வேண்டும்`;
                  case 'unrecognized_keys':
                    return `அடையாளம் தெரியாத விசை${d.keys.length > 1 ? 'கள்' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `${d.origin} இல் தவறான விசை`;
                  case 'invalid_union':
                  default:
                    return 'தவறான உள்ளீடு';
                  case 'invalid_element':
                    return `${d.origin} இல் தவறான மதிப்பு`;
                }
              }),
          };
        },
        'tg',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'аломат', verb: 'дошта бошад' },
                file: { unit: 'байт', verb: 'дошта бошад' },
                array: { unit: 'унсур', verb: 'дошта бошад' },
                set: { unit: 'унсур', verb: 'дошта бошад' },
                map: { unit: 'сабт', verb: 'дошта бошад' },
              }),
              (b = {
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
              (c = {
                nan: 'NaN',
                number: 'рақам',
                string: 'сатр',
                array: 'массив',
                object: 'объект',
                date: 'сана',
              }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    return `Вуруди нодуруст: ${a} интизор мерафт, ${f} гирифта шуд`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Вуруди нодуруст: ${a5(d.values[0])} интизор мерафт`;
                    return `Интихоби нодуруст: яке аз ${ax(d.values, '|')} интизор мерафт`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Хеле калон: ${d.origin ?? 'қимат'} бояд ${b}${d.maximum.toString()} ${c.unit} ${c.verb}`;
                    return `Хеле калон: ${d.origin ?? 'қимат'} бояд ${b}${d.maximum.toString()} бошад`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Хеле хурд: ${d.origin} бояд ${b}${d.minimum.toString()} ${c.unit} ${c.verb}`;
                    return `Хеле хурд: ${d.origin} бояд ${b}${d.minimum.toString()} бошад`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `Сатри нодуруст: бояд бо "${d.prefix}" оғоз шавад`;
                    if ('ends_with' === d.format) return `Сатри нодуруст: бояд бо "${d.suffix}" анҷом ёбад`;
                    if ('includes' === d.format)
                      return `Сатри нодуруст: бояд "${d.includes}"-ро дар бар гирад`;
                    if ('regex' === d.format)
                      return `Сатри нодуруст: бояд ба намунаи ${d.pattern} мувофиқат кунад`;
                    return `${b[d.format] ?? d.format}-и нодуруст`;
                  case 'not_multiple_of':
                    return `Рақами нодуруст: бояд ба ${d.divisor} бе бақия тақсим шавад`;
                  case 'unrecognized_keys':
                    return `Калид${d.keys.length > 1 ? 'ҳои' : 'и'} номаълум: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Калиди нодуруст дар ${d.origin}`;
                  case 'invalid_union':
                    if (d.options && Array.isArray(d.options) && d.options.length > 0) {
                      let a = d.options.map((a) => `'${a}'`).join(' | ');
                      return `Қимати нодурусти дискриминатор: ${a} интизор мерафт`;
                    }
                    return 'Вуруди нодуруст';
                  case 'invalid_element':
                    return `Қимати нодуруст дар ${d.origin}`;
                  default:
                    return 'Вуруди нодуруст';
                }
              }),
          };
        },
        'th',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'ตัวอักษร', verb: 'ควรมี' },
                file: { unit: 'ไบต์', verb: 'ควรมี' },
                array: { unit: 'รายการ', verb: 'ควรมี' },
                set: { unit: 'รายการ', verb: 'ควรมี' },
                map: { unit: 'รายการ', verb: 'ควรมี' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'ตัวเลข', array: 'อาร์เรย์ (Array)', null: 'ไม่มีค่า (null)' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `ประเภทข้อมูลไม่ถูกต้อง: ควรเป็น instanceof ${d.expected} แต่ได้รับ ${f}`;
                    return `ประเภทข้อมูลไม่ถูกต้อง: ควรเป็น ${a} แต่ได้รับ ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `ค่าไม่ถูกต้อง: ควรเป็น ${a5(d.values[0])}`;
                    return `ตัวเลือกไม่ถูกต้อง: ควรเป็นหนึ่งใน ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? 'ไม่เกิน' : 'น้อยกว่า',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `เกินกำหนด: ${d.origin ?? 'ค่า'} ควรมี${b} ${d.maximum.toString()} ${c.unit ?? 'รายการ'}`;
                    return `เกินกำหนด: ${d.origin ?? 'ค่า'} ควรมี${b} ${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? 'อย่างน้อย' : 'มากกว่า',
                      c = a[d.origin] ?? null;
                    if (c) return `น้อยกว่ากำหนด: ${d.origin} ควรมี${b} ${d.minimum.toString()} ${c.unit}`;
                    return `น้อยกว่ากำหนด: ${d.origin} ควรมี${b} ${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `รูปแบบไม่ถูกต้อง: ข้อความต้องขึ้นต้นด้วย "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `รูปแบบไม่ถูกต้อง: ข้อความต้องลงท้ายด้วย "${d.suffix}"`;
                    if ('includes' === d.format)
                      return `รูปแบบไม่ถูกต้อง: ข้อความต้องมี "${d.includes}" อยู่ในข้อความ`;
                    if ('regex' === d.format)
                      return `รูปแบบไม่ถูกต้อง: ต้องตรงกับรูปแบบที่กำหนด ${d.pattern}`;
                    return `รูปแบบไม่ถูกต้อง: ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `ตัวเลขไม่ถูกต้อง: ต้องเป็นจำนวนที่หารด้วย ${d.divisor} ได้ลงตัว`;
                  case 'unrecognized_keys':
                    return `พบคีย์ที่ไม่รู้จัก: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `คีย์ไม่ถูกต้องใน ${d.origin}`;
                  case 'invalid_union':
                    return 'ข้อมูลไม่ถูกต้อง: ไม่ตรงกับรูปแบบยูเนียนที่กำหนดไว้';
                  case 'invalid_element':
                    return `ข้อมูลไม่ถูกต้องใน ${d.origin}`;
                  default:
                    return 'ข้อมูลไม่ถูกต้อง';
                }
              }),
          };
        },
        'tk',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'simwol', verb: 'bolmaly' },
                file: { unit: 'baýt', verb: 'bolmaly' },
                array: { unit: 'elementler', verb: 'bolmaly' },
                set: { unit: 'elementler', verb: 'bolmaly' },
                map: { unit: 'elementler', verb: 'bolmaly' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    return `N\xe4dogry baha: garaşylan ${a} \xfderine ${f} alyndy`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `N\xe4dogry baha: ${a5(d.values[0])} bolmaly`;
                    return `N\xe4dogry sa\xfdlaw: aşakdakylardan biri bolmaly: ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Has uly: garaşyl\xfdan ${d.origin ?? 'baha'} ${b} ${d.maximum.toString()} ${c.unit ?? 'element'}`;
                    return `Has uly: garaşyl\xfdan ${d.origin ?? 'baha'} ${b} ${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Has ki\xe7i: garaşyl\xfdan ${d.origin} ${b} ${d.minimum.toString()} ${c.unit}`;
                    return `Has ki\xe7i: garaşyl\xfdan ${d.origin} ${b} ${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `N\xe4dogry setir: "${d.prefix}" bilen başlamaly`;
                    if ('ends_with' === d.format) return `N\xe4dogry setir: "${d.suffix}" bilen gutarmaly`;
                    if ('includes' === d.format) return `N\xe4dogry setir: "${d.includes}" saklamaly`;
                    if ('regex' === d.format) return `N\xe4dogry setir: ${d.pattern} nusga la\xfdyk bolmaly`;
                    return `N\xe4dogry ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `N\xe4dogry san: ${d.divisor} bilen galyndysyz b\xf6l\xfcnmeli`;
                  case 'unrecognized_keys':
                    return `Tanalma\xfdan a\xe7ar${d.keys.length > 1 ? 'lar' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `${d.origin} i\xe7inde n\xe4dogry a\xe7ar`;
                  case 'invalid_union':
                  default:
                    return 'Nädogry baha';
                  case 'invalid_element':
                    return `${d.origin} i\xe7inde n\xe4dogry baha`;
                }
              }),
          };
        },
        'tr',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'karakter', verb: 'olmalı' },
                file: { unit: 'bayt', verb: 'olmalı' },
                array: { unit: 'öğe', verb: 'olmalı' },
                set: { unit: 'öğe', verb: 'olmalı' },
                map: { unit: 'öğe', verb: 'olmalı' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Ge\xe7ersiz değer: beklenen instanceof ${d.expected}, alınan ${f}`;
                    return `Ge\xe7ersiz değer: beklenen ${a}, alınan ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Ge\xe7ersiz değer: beklenen ${a5(d.values[0])}`;
                    return `Ge\xe7ersiz se\xe7enek: aşağıdakilerden biri olmalı: ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `\xc7ok b\xfcy\xfck: beklenen ${d.origin ?? 'değer'} ${b}${d.maximum.toString()} ${c.unit ?? 'öğe'}`;
                    return `\xc7ok b\xfcy\xfck: beklenen ${d.origin ?? 'değer'} ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `\xc7ok k\xfc\xe7\xfck: beklenen ${d.origin} ${b}${d.minimum.toString()} ${c.unit}`;
                    return `\xc7ok k\xfc\xe7\xfck: beklenen ${d.origin} ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `Ge\xe7ersiz metin: "${d.prefix}" ile başlamalı`;
                    if ('ends_with' === d.format) return `Ge\xe7ersiz metin: "${d.suffix}" ile bitmeli`;
                    if ('includes' === d.format) return `Ge\xe7ersiz metin: "${d.includes}" i\xe7ermeli`;
                    if ('regex' === d.format) return `Ge\xe7ersiz metin: ${d.pattern} desenine uymalı`;
                    return `Ge\xe7ersiz ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Ge\xe7ersiz sayı: ${d.divisor} ile tam b\xf6l\xfcnebilmeli`;
                  case 'unrecognized_keys':
                    return `Tanınmayan anahtar${d.keys.length > 1 ? 'lar' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `${d.origin} i\xe7inde ge\xe7ersiz anahtar`;
                  case 'invalid_union':
                  default:
                    return 'Geçersiz değer';
                  case 'invalid_element':
                    return `${d.origin} i\xe7inde ge\xe7ersiz değer`;
                }
              }),
          };
        },
        'ua',
        0,
        function () {
          return ga();
        },
        'uk',
        0,
        ga,
        'ur',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'حروف', verb: 'ہونا' },
                file: { unit: 'بائٹس', verb: 'ہونا' },
                array: { unit: 'آئٹمز', verb: 'ہونا' },
                set: { unit: 'آئٹمز', verb: 'ہونا' },
                map: { unit: 'آئٹمز', verb: 'ہونا' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'نمبر', array: 'آرے', null: 'نل' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `غلط ان پٹ: instanceof ${d.expected} متوقع تھا، ${f} موصول ہوا`;
                    return `غلط ان پٹ: ${a} متوقع تھا، ${f} موصول ہوا`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `غلط ان پٹ: ${a5(d.values[0])} متوقع تھا`;
                    return `غلط آپشن: ${ax(d.values, '|')} میں سے ایک متوقع تھا`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `بہت بڑا: ${d.origin ?? 'ویلیو'} کے ${b}${d.maximum.toString()} ${c.unit ?? 'عناصر'} ہونے متوقع تھے`;
                    return `بہت بڑا: ${d.origin ?? 'ویلیو'} کا ${b}${d.maximum.toString()} ہونا متوقع تھا`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `بہت چھوٹا: ${d.origin} کے ${b}${d.minimum.toString()} ${c.unit} ہونے متوقع تھے`;
                    return `بہت چھوٹا: ${d.origin} کا ${b}${d.minimum.toString()} ہونا متوقع تھا`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `غلط سٹرنگ: "${d.prefix}" سے شروع ہونا چاہیے`;
                    if ('ends_with' === d.format) return `غلط سٹرنگ: "${d.suffix}" پر ختم ہونا چاہیے`;
                    if ('includes' === d.format) return `غلط سٹرنگ: "${d.includes}" شامل ہونا چاہیے`;
                    if ('regex' === d.format) return `غلط سٹرنگ: پیٹرن ${d.pattern} سے میچ ہونا چاہیے`;
                    return `غلط ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `غلط نمبر: ${d.divisor} کا مضاعف ہونا چاہیے`;
                  case 'unrecognized_keys':
                    return `غیر تسلیم شدہ کی${d.keys.length > 1 ? 'ز' : ''}: ${ax(d.keys, '، ')}`;
                  case 'invalid_key':
                    return `${d.origin} میں غلط کی`;
                  case 'invalid_union':
                  default:
                    return 'غلط ان پٹ';
                  case 'invalid_element':
                    return `${d.origin} میں غلط ویلیو`;
                }
              }),
          };
        },
        'uz',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'belgi', verb: 'bo‘lishi kerak' },
                file: { unit: 'bayt', verb: 'bo‘lishi kerak' },
                array: { unit: 'element', verb: 'bo‘lishi kerak' },
                set: { unit: 'element', verb: 'bo‘lishi kerak' },
                map: { unit: 'yozuv', verb: 'bo‘lishi kerak' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'raqam', array: 'massiv' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Noto‘g‘ri kirish: kutilgan instanceof ${d.expected}, qabul qilingan ${f}`;
                    return `Noto‘g‘ri kirish: kutilgan ${a}, qabul qilingan ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `Noto‘g‘ri kirish: kutilgan ${a5(d.values[0])}`;
                    return `Noto‘g‘ri variant: quyidagilardan biri kutilgan ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Juda katta: kutilgan ${d.origin ?? 'qiymat'} ${b}${d.maximum.toString()} ${c.unit} ${c.verb}`;
                    return `Juda katta: kutilgan ${d.origin ?? 'qiymat'} ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Juda kichik: kutilgan ${d.origin} ${b}${d.minimum.toString()} ${c.unit} ${c.verb}`;
                    return `Juda kichik: kutilgan ${d.origin} ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Noto‘g‘ri satr: "${d.prefix}" bilan boshlanishi kerak`;
                    if ('ends_with' === d.format) return `Noto‘g‘ri satr: "${d.suffix}" bilan tugashi kerak`;
                    if ('includes' === d.format)
                      return `Noto‘g‘ri satr: "${d.includes}" ni o‘z ichiga olishi kerak`;
                    if ('regex' === d.format)
                      return `Noto‘g‘ri satr: ${d.pattern} shabloniga mos kelishi kerak`;
                    return `Noto‘g‘ri ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Noto‘g‘ri raqam: ${d.divisor} ning karralisi bo‘lishi kerak`;
                  case 'unrecognized_keys':
                    return `Noma’lum kalit${d.keys.length > 1 ? 'lar' : ''}: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `${d.origin} dagi kalit noto‘g‘ri`;
                  case 'invalid_union':
                  default:
                    return 'Noto‘g‘ri kirish';
                  case 'invalid_element':
                    return `${d.origin} da noto‘g‘ri qiymat`;
                }
              }),
          };
        },
        'vi',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'ký tự', verb: 'có' },
                file: { unit: 'byte', verb: 'có' },
                array: { unit: 'phần tử', verb: 'có' },
                set: { unit: 'phần tử', verb: 'có' },
                map: { unit: 'phần tử', verb: 'có' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'số', array: 'mảng' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `Đầu v\xe0o kh\xf4ng hợp lệ: mong đợi instanceof ${d.expected}, nhận được ${f}`;
                    return `Đầu v\xe0o kh\xf4ng hợp lệ: mong đợi ${a}, nhận được ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length)
                      return `Đầu v\xe0o kh\xf4ng hợp lệ: mong đợi ${a5(d.values[0])}`;
                    return `T\xf9y chọn kh\xf4ng hợp lệ: mong đợi một trong c\xe1c gi\xe1 trị ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Qu\xe1 lớn: mong đợi ${d.origin ?? 'giá trị'} ${c.verb} ${b}${d.maximum.toString()} ${c.unit ?? 'phần tử'}`;
                    return `Qu\xe1 lớn: mong đợi ${d.origin ?? 'giá trị'} ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `Qu\xe1 nhỏ: mong đợi ${d.origin} ${c.verb} ${b}${d.minimum.toString()} ${c.unit}`;
                    return `Qu\xe1 nhỏ: mong đợi ${d.origin} ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format)
                      return `Chuỗi kh\xf4ng hợp lệ: phải bắt đầu bằng "${d.prefix}"`;
                    if ('ends_with' === d.format)
                      return `Chuỗi kh\xf4ng hợp lệ: phải kết th\xfac bằng "${d.suffix}"`;
                    if ('includes' === d.format) return `Chuỗi kh\xf4ng hợp lệ: phải bao gồm "${d.includes}"`;
                    if ('regex' === d.format) return `Chuỗi kh\xf4ng hợp lệ: phải khớp với mẫu ${d.pattern}`;
                    return `${b[d.format] ?? d.format} kh\xf4ng hợp lệ`;
                  case 'not_multiple_of':
                    return `Số kh\xf4ng hợp lệ: phải l\xe0 bội số của ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Kh\xf3a kh\xf4ng được nhận dạng: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Kh\xf3a kh\xf4ng hợp lệ trong ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Đầu vào không hợp lệ';
                  case 'invalid_element':
                    return `Gi\xe1 trị kh\xf4ng hợp lệ trong ${d.origin}`;
                }
              }),
          };
        },
        'yo',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: 'àmi', verb: 'ní' },
                file: { unit: 'bytes', verb: 'ní' },
                array: { unit: 'nkan', verb: 'ní' },
                set: { unit: 'nkan', verb: 'ní' },
                map: { unit: 'nkan', verb: 'ní' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: 'nọ́mbà', array: 'akopọ' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `\xccb\xe1wọl\xe9 aṣ\xecṣe: a n\xed l\xe1ti fi instanceof ${d.expected}, \xe0mọ̀ a r\xed ${f}`;
                    return `\xccb\xe1wọl\xe9 aṣ\xecṣe: a n\xed l\xe1ti fi ${a}, \xe0mọ̀ a r\xed ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length)
                      return `\xccb\xe1wọl\xe9 aṣ\xecṣe: a n\xed l\xe1ti fi ${a5(d.values[0])}`;
                    return `\xc0ṣ\xe0y\xe0n aṣ\xecṣe: yan ọ̀kan l\xe1ra ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `T\xf3 pọ̀ j\xf9: a n\xed l\xe1ti jẹ́ p\xe9 ${d.origin ?? 'iye'} ${c.verb} ${b}${d.maximum} ${c.unit}`;
                    return `T\xf3 pọ̀ j\xf9: a n\xed l\xe1ti jẹ́ ${b}${d.maximum}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `K\xe9r\xe9 ju: a n\xed l\xe1ti jẹ́ p\xe9 ${d.origin} ${c.verb} ${b}${d.minimum} ${c.unit}`;
                    return `K\xe9r\xe9 ju: a n\xed l\xe1ti jẹ́ ${b}${d.minimum}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `Ọ̀rọ̀ aṣ\xecṣe: gbọ́dọ̀ bẹ̀rẹ̀ pẹ̀l\xfa "${d.prefix}"`;
                    if ('ends_with' === d.format) return `Ọ̀rọ̀ aṣ\xecṣe: gbọ́dọ̀ par\xed pẹ̀l\xfa "${d.suffix}"`;
                    if ('includes' === d.format) return `Ọ̀rọ̀ aṣ\xecṣe: gbọ́dọ̀ n\xed "${d.includes}"`;
                    if ('regex' === d.format) return `Ọ̀rọ̀ aṣ\xecṣe: gbọ́dọ̀ b\xe1 \xe0pẹẹrẹ mu ${d.pattern}`;
                    return `Aṣ\xecṣe: ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `Nọ́mb\xe0 aṣ\xecṣe: gbọ́dọ̀ jẹ́ \xe8y\xe0 p\xedp\xedn ti ${d.divisor}`;
                  case 'unrecognized_keys':
                    return `Bọt\xecn\xec \xe0\xecmọ̀: ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `Bọt\xecn\xec aṣ\xecṣe n\xedn\xfa ${d.origin}`;
                  case 'invalid_union':
                  default:
                    return 'Ìbáwọlé aṣìṣe';
                  case 'invalid_element':
                    return `Iye aṣ\xecṣe n\xedn\xfa ${d.origin}`;
                }
              }),
          };
        },
        'zhCN',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: '字符', verb: '包含' },
                file: { unit: '字节', verb: '包含' },
                array: { unit: '项', verb: '包含' },
                set: { unit: '项', verb: '包含' },
                map: { unit: '项', verb: '包含' },
              }),
              (b = {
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
              (c = { nan: 'NaN', number: '数字', array: '数组', null: '空值(null)' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `无效输入：期望 instanceof ${d.expected}，实际接收 ${f}`;
                    return `无效输入：期望 ${a}，实际接收 ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `无效输入：期望 ${a5(d.values[0])}`;
                    return `无效选项：期望以下之一 ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `数值过大：期望 ${d.origin ?? '值'} ${b}${d.maximum.toString()} ${c.unit ?? '个元素'}`;
                    return `数值过大：期望 ${d.origin ?? '值'} ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) return `数值过小：期望 ${d.origin} ${b}${d.minimum.toString()} ${c.unit}`;
                    return `数值过小：期望 ${d.origin} ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `无效字符串：必须以 "${d.prefix}" 开头`;
                    if ('ends_with' === d.format) return `无效字符串：必须以 "${d.suffix}" 结尾`;
                    if ('includes' === d.format) return `无效字符串：必须包含 "${d.includes}"`;
                    if ('regex' === d.format) return `无效字符串：必须满足正则表达式 ${d.pattern}`;
                    return `无效${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `无效数字：必须是 ${d.divisor} 的倍数`;
                  case 'unrecognized_keys':
                    return `出现未知的键(key): ${ax(d.keys, ', ')}`;
                  case 'invalid_key':
                    return `${d.origin} 中的键(key)无效`;
                  case 'invalid_union':
                  default:
                    return '无效输入';
                  case 'invalid_element':
                    return `${d.origin} 中包含无效值(value)`;
                }
              }),
          };
        },
        'zhTW',
        0,
        function () {
          let a, b, c;
          return {
            localeError:
              ((a = {
                string: { unit: '字元', verb: '擁有' },
                file: { unit: '位元組', verb: '擁有' },
                array: { unit: '項目', verb: '擁有' },
                set: { unit: '項目', verb: '擁有' },
                map: { unit: '項目', verb: '擁有' },
              }),
              (b = {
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
              (c = { nan: 'NaN' }),
              (d) => {
                switch (d.code) {
                  case 'invalid_type': {
                    let a = c[d.expected] ?? d.expected,
                      b = bs(d.input),
                      f = c[b] ?? b;
                    if (/^[A-Z]/.test(d.expected))
                      return `無效的輸入值：預期為 instanceof ${d.expected}，但收到 ${f}`;
                    return `無效的輸入值：預期為 ${a}，但收到 ${f}`;
                  }
                  case 'invalid_value':
                    if (1 === d.values.length) return `無效的輸入值：預期為 ${a5(d.values[0])}`;
                    return `無效的選項：預期為以下其中之一 ${ax(d.values, '|')}`;
                  case 'too_big': {
                    let b = d.inclusive ? '<=' : '<',
                      c = a[d.origin] ?? null;
                    if (c)
                      return `數值過大：預期 ${d.origin ?? '值'} 應為 ${b}${d.maximum.toString()} ${c.unit ?? '個元素'}`;
                    return `數值過大：預期 ${d.origin ?? '值'} 應為 ${b}${d.maximum.toString()}`;
                  }
                  case 'too_small': {
                    let b = d.inclusive ? '>=' : '>',
                      c = a[d.origin] ?? null;
                    if (c) return `數值過小：預期 ${d.origin} 應為 ${b}${d.minimum.toString()} ${c.unit}`;
                    return `數值過小：預期 ${d.origin} 應為 ${b}${d.minimum.toString()}`;
                  }
                  case 'invalid_format':
                    if ('starts_with' === d.format) return `無效的字串：必須以 "${d.prefix}" 開頭`;
                    if ('ends_with' === d.format) return `無效的字串：必須以 "${d.suffix}" 結尾`;
                    if ('includes' === d.format) return `無效的字串：必須包含 "${d.includes}"`;
                    if ('regex' === d.format) return `無效的字串：必須符合格式 ${d.pattern}`;
                    return `無效的 ${b[d.format] ?? d.format}`;
                  case 'not_multiple_of':
                    return `無效的數字：必須為 ${d.divisor} 的倍數`;
                  case 'unrecognized_keys':
                    return `無法識別的鍵值${d.keys.length > 1 ? '們' : ''}：${ax(d.keys, '、')}`;
                  case 'invalid_key':
                    return `${d.origin} 中有無效的鍵值`;
                  case 'invalid_union':
                  default:
                    return '無效的輸入值';
                  case 'invalid_element':
                    return `${d.origin} 中有無效的值`;
                }
              }),
          };
        },
      ],
      8879,
    );
    var gb = a.i(8879);
    let gc = Symbol('ZodOutput'),
      gd = Symbol('ZodInput');
    class ge {
      constructor() {
        ((this._map = new WeakMap()), (this._idmap = new Map()));
      }
      add(a, ...b) {
        let c = b[0];
        return (
          this._map.set(a, c),
          c && 'object' == typeof c && 'id' in c && this._idmap.set(c.id, a),
          this
        );
      }
      clear() {
        return ((this._map = new WeakMap()), (this._idmap = new Map()), this);
      }
      remove(a) {
        let b = this._map.get(a);
        return (
          b && 'object' == typeof b && 'id' in b && this._idmap.delete(b.id),
          this._map.delete(a),
          this
        );
      }
      get(a) {
        let b = a._zod.parent;
        if (b) {
          let c = { ...(this.get(b) ?? {}) };
          delete c.id;
          let d = { ...c, ...this._map.get(a) };
          return Object.keys(d).length ? d : void 0;
        }
        return this._map.get(a);
      }
      has(a) {
        return this._map.has(a);
      }
    }
    function gf() {
      return new ge();
    }
    (h = globalThis).__zod_globalRegistry ?? (h.__zod_globalRegistry = gf());
    let gg = globalThis.__zod_globalRegistry;
    (a.s(
      ['$ZodRegistry', 0, ge, '$input', 0, gd, '$output', 0, gc, 'globalRegistry', 0, gg, 'registry', 0, gf],
      98783,
    ),
      a.i(98783),
      a.i(57192));
    let gh = Symbol.for('zod.compile.invalid'),
      gi = Symbol.for('zod.compile.fallback');
    class gj extends Error {
      constructor(a = 'z.compile does not support async refinements, transforms, or checks') {
        (super(a), (this.name = 'ZodCompileAsyncError'));
      }
    }
    class gk extends Error {
      constructor(a, b = !0) {
        (super(`z.compile does not support ${a}; this schema must use the runtime parser`),
          (this.name = 'ZodCompileUnsupportedError'),
          (this.islandable = b));
      }
    }
    function gl(a, b) {
      try {
        let b = gn(a),
          c = gm(a, b);
        return (
          (c._zod.bag.validator = (function (a, b) {
            try {
              return gn(a, { assertOnly: !0 });
            } catch {
              return b;
            }
          })(a, b)),
          c
        );
      } catch (c) {
        if (b?.strict) throw c;
        return a;
      }
    }
    function gm(a, b) {
      if (fX(a)) throw new gk('a schema whose subtree contains a reference cycle');
      let c = a2(a),
        d = a._zod.run,
        f = d.__originalRun ?? d,
        g = (a, c) => {
          if (c?.async || c?.direction === 'backward' || c?.skipChecks || c?.[gi] || (c && f_(c, a.value)))
            return f(a, c);
          let d = b(a.value);
          return d !== gh ? ((a.value = d), a) : (c && (c[gi] = !0), f(a, c));
        };
      return (
        (g.__originalRun = f),
        (c._zod.bag.fallbackRun = f),
        (c._zod.bag.validator = b),
        (c._zod.run = g),
        d.__originalRun ||
          (function (a, b, c) {
            if ('function' == typeof b.safeParse) {
              let d = b.safeParse;
              a.safeParse = (a, b) => {
                let f = c(a);
                return f !== gh ? { success: !0, data: f } : d(a, b);
              };
            }
            if ('function' == typeof b.parse) {
              let d = b.parse;
              a.parse = (a, b) => {
                let f = c(a);
                return f !== gh ? f : d(a, b);
              };
            }
          })(c, a, b),
        c
      );
    }
    function gn(a, b) {
      let c,
        d = !0;
      try {
        d = fX(a);
      } catch {}
      if (d) throw new gk('a schema whose subtree contains a reference cycle');
      let f = { constants: new Map(), constantCounter: 0, varCounter: 0, definite: !0 },
        g = new dU(['input']),
        h = gC(g, f, a, 'input', !b?.assertOnly);
      g.write(null === h ? 'return true;' : `return ${h};`);
      let i = ['INVALID', ...f.constants.keys()],
        j = [gh, ...f.constants.values()],
        k = g.content.join('\n'),
        l = b?.debug
          ? i.length > 0
            ? `// Constants: ${i.join(', ')}
${k}`
            : k
          : '',
        m = Function,
        n = `return (input) => {
${k}
}`;
      try {
        c = new m(...i, n)(...j);
      } catch (a) {
        throw new gk(`this schema (generated code failed to evaluate: ${a.message})`);
      }
      return (b?.debug && (c.code = l), (c.definite = f.definite), c);
    }
    function go(a, b) {
      for (let [c, d] of a.constants) if (d === b) return c;
      let c = `c${a.constantCounter++}`;
      return (a.constants.set(c, b), c);
    }
    function gp(a, b) {
      return ((a.definite = !1), go(a, b));
    }
    function gq(a) {
      return `v${a.varCounter++}`;
    }
    function gr(a, b) {
      let c = a._zod.run({ value: b, issues: [] }, {});
      return c && 'function' == typeof c.then ? gh : 0 === c.issues.length ? c.value : gh;
    }
    function gs(a, b, c, d, f = !0) {
      let g = a.content.length,
        h = b.constants.size,
        i = b.constantCounter,
        j = b.varCounter;
      try {
        return gC(a, b, c, d, f);
      } catch (q) {
        var k, l, m, n;
        let f, o, p;
        if (!(q instanceof gk) || !q.islandable) throw q;
        if (((a.content.length = g), b.constants.size > h))
          for (let a of Array.from(b.constants.keys()).slice(h)) b.constants.delete(a);
        return (
          (b.constantCounter = i),
          (b.varCounter = j),
          (k = a),
          (l = b),
          (m = c),
          (n = d),
          (l.definite = !1),
          (f = go(l, m)),
          (o = go(l, gr)),
          (p = gq(l)),
          k.write(`const ${p} = ${o}(${f}, ${n});`),
          k.write(`if (${p} === INVALID) return INVALID;`),
          p
        );
      }
    }
    let gt = new Set(['max_size', 'min_size', 'size_equals', 'max_length', 'min_length', 'length_equals']);
    function gu(a, b, c, d) {
      let f = go(b, bq),
        g = gq(b);
      return (a.write(`const ${g} = typeof ${c} === "string" && ${d} ? ${f}(${c}) : ${c}.length;`), g);
    }
    function gv(a, b) {
      if ('number' != typeof a || !Number.isFinite(a)) throw new gk(`${b} bound of type ${typeof a}`);
      return `${a}`;
    }
    function gw(a, b) {
      if ('bigint' == typeof b) return `${b}n`;
      if ('number' == typeof b) {
        if (Number.isNaN(b)) throw new gk('comparison check with NaN bound');
        return `${b}`;
      }
      if (b instanceof Date) {
        if (Number.isNaN(b.getTime())) throw new gk('comparison check with Invalid Date bound');
        return go(a, b);
      }
      throw new gk(`comparison check bound of type ${typeof b}`);
    }
    function gx(a, b, c) {
      let d = b.format;
      switch (d) {
        case 'safeint':
          a.write(`if (!Number.isSafeInteger(${c})) return INVALID;`);
          break;
        case 'int32':
          a.write(`if (!Number.isInteger(${c}) || ${c} < -2147483648 || ${c} > 2147483647) return INVALID;`);
          break;
        case 'uint32':
          a.write(`if (!Number.isInteger(${c}) || ${c} < 0 || ${c} > 4294967295) return INVALID;`);
          break;
        case 'float32':
          a.write(
            `if (!Number.isFinite(${c}) || ${c} < -3.4028234663852886e38 || ${c} > 3.4028234663852886e38) return INVALID;`,
          );
          break;
        case 'float64':
          a.write(`if (!Number.isFinite(${c})) return INVALID;`);
          break;
        default:
          throw new gk(`number format ${d}`);
      }
    }
    function gy() {
      throw new bR();
    }
    function gz(a) {
      this.issues.push(a);
    }
    let gA = new Set([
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
    function gB(a, b, c, d, f = !0) {
      let g = c.format;
      if ('base64' === g) {
        let c = go(b, eu);
        return (a.write(`if (!${c}(${d})) return INVALID;`), d);
      }
      if ('base64url' === g) {
        let c = go(b, ey);
        return (a.write(`if (!${c}(${d})) return INVALID;`), d);
      }
      if ('jwt' === g) {
        let f = go(b, eG),
          g = go(b, c.alg ?? null);
        return (a.write(`if (!${f}(${d}, ${g})) return INVALID;`), d);
      }
      if ('ipv6' === g) {
        let c = go(b, eo);
        return (a.write(`if (!${c}(${d})) return INVALID;`), d);
      }
      if ('cidrv6' === g) {
        let c = go(b, es);
        return (a.write(`if (!${c}(${d})) return INVALID;`), d);
      }
      if ('credit_card' === g) {
        let c = go(b, eC);
        return (a.write(`if (!${c}(${d})) return INVALID;`), d);
      }
      if ('iban' === g) {
        let c = go(b, eE);
        return (a.write(`if (!${c}(${d})) return INVALID;`), d);
      }
      if ('url' === g || 'httpurl' === g || c.normalize || void 0 !== c.hostname || void 0 !== c.protocol) {
        let g = go(b, d4),
          h = go(b, c),
          i = gq(b),
          j = gq(b);
        if (
          (a.write(`const ${i} = ${d}.trim();`),
          a.write(`const ${j} = ${g}(${i}, ${h});`),
          a.write(`if (typeof ${j} === "number") return INVALID;`),
          void 0 !== c.hostname)
        ) {
          let c = go(b, d8);
          a.write(`if (!${c}(${j}, ${h}.hostname)) return INVALID;`);
        }
        if (void 0 !== c.protocol) {
          let c = go(b, d9);
          a.write(`if (!${c}(${j}, ${h}.protocol)) return INVALID;`);
        }
        if (!f) return null;
        let k = gq(b),
          l = c.normalize ? `${j}.href` : `${go(b, d7)}(${i})`;
        return (a.write(`const ${k} = ${l};`), k);
      }
      let h = c.fn;
      if (h) {
        if (gI(h)) throw new gk(`async string format ${g}`);
        let c = go(b, h);
        return (a.write(`if (!${c}(${d})) return INVALID;`), d);
      }
      if (gA.has(g) && c.pattern) {
        let f = go(b, c.pattern);
        return (a.write(`${f}.lastIndex = 0;`), a.write(`if (!${f}.test(${d})) return INVALID;`), d);
      }
      let i = c.format;
      switch (i) {
        case 'regex':
          throw new gk('regex format without a pattern');
        case 'lowercase':
          a.write(`if (${d} !== ${d}.toLowerCase()) return INVALID;`);
          break;
        case 'uppercase':
          a.write(`if (${d} !== ${d}.toUpperCase()) return INVALID;`);
          break;
        case 'includes':
          a.write(`if (!${d}.includes(${aS(c.includes)})) return INVALID;`);
          break;
        case 'starts_with': {
          let b = c.prefix;
          a.write(`if (${d}.slice(0, ${b.length}) !== ${aS(b)}) return INVALID;`);
          break;
        }
        case 'ends_with': {
          let b = c.suffix;
          a.write(`if (${d}.slice(-${b.length}) !== ${aS(b)}) return INVALID;`);
          break;
        }
        default:
          throw new gk(`string format ${i}`);
      }
      return d;
    }
    function gC(a, b, c, d, f = !0) {
      var g,
        h,
        i,
        j,
        k,
        l,
        m,
        n,
        o,
        p,
        q,
        r,
        s,
        t,
        u,
        v,
        w,
        x,
        y,
        z,
        A,
        B,
        C,
        D,
        E,
        F,
        G,
        H,
        I,
        J,
        K,
        L,
        M,
        N,
        O,
        P,
        Q,
        R,
        S;
      let T,
        U = c._zod.def,
        V = U.type;
      if (U.coerce) throw new gk(`coercion (z.coerce.${V}())`);
      let W = f || !!U.checks?.length;
      switch (V) {
        case 'string':
          T = (function (a, b, c, d, f = !0) {
            a.write(`if (typeof ${d} !== "string") return INVALID;`);
            let g = c._zod.def;
            return void 0 === g.format ? d : gB(a, b, g, d, f);
          })(a, b, c, d, W);
          break;
        case 'number':
          let X;
          ((g = a),
            (h = c),
            (i = d),
            g.write(`if (typeof ${i} !== "number" || !Number.isFinite(${i})) return INVALID;`),
            'number_format' === (X = h._zod.def).check && X.format && gx(g, { format: X.format }, i),
            (T = i));
          break;
        case 'boolean':
          ((j = a), (k = d), j.write(`if (typeof ${k} !== "boolean") return INVALID;`), (T = k));
          break;
        case 'bigint':
          T = (function (a, b, c) {
            a.write(`if (typeof ${c} !== "bigint") return INVALID;`);
            let d = b._zod.def;
            if (d.format)
              switch (d.format) {
                case 'int64':
                  a.write(`if (${c} < -9223372036854775808n || ${c} > 9223372036854775807n) return INVALID;`);
                  break;
                case 'uint64':
                  a.write(`if (${c} < 0n || ${c} > 18446744073709551615n) return INVALID;`);
              }
            return c;
          })(a, c, d);
          break;
        case 'symbol':
          ((l = a), (m = d), l.write(`if (typeof ${m} !== "symbol") return INVALID;`), (T = m));
          break;
        case 'undefined':
          ((n = a), (o = d), n.write(`if (${o} !== undefined) return INVALID;`), (T = o));
          break;
        case 'null':
          ((p = a), (q = d), p.write(`if (${q} !== null) return INVALID;`), (T = q));
          break;
        case 'any':
        case 'unknown':
          T = d;
          break;
        case 'never':
          (a.write('return INVALID;'), (T = d));
          break;
        case 'void':
          ((r = a), (s = d), r.write(`if (${s} !== undefined) return INVALID;`), (T = s));
          break;
        case 'nan':
          ((t = a),
            (u = d),
            t.write(`if (typeof ${u} !== "number" || !Number.isNaN(${u})) return INVALID;`),
            (T = u));
          break;
        case 'date':
          ((v = a),
            (w = d),
            v.write(`if (!(${w} instanceof Date) || Number.isNaN(${w}.getTime())) return INVALID;`),
            (T = w));
          break;
        case 'object':
          T = (function (a, b, c, d, f = !0) {
            let g = c._zod.def;
            a.write(`if (typeof ${d} !== "object" || ${d} === null || Array.isArray(${d})) return INVALID;`);
            let h = g.shape,
              i = Object.keys(h),
              j = Object.getOwnPropertySymbols(h),
              k = j.length ? [...i, ...j] : i,
              l = (a) => ('symbol' == typeof a ? go(b, a) : aS(a));
            if (i.includes('__proto__')) throw new gk('object shape key "__proto__"');
            let m = new Map();
            for (let c of k) {
              let g = h[c],
                i = l(c),
                j = gq(b);
              if ((a.write(`const ${j} = ${d}[${i}];`), void 0 !== g._zod.optin)) {
                let f = gq(b);
                (a.write(`let ${f} = (() => {`),
                  a.indented((a) => {
                    let c = gs(a, b, g, j);
                    a.write(`return ${c};`);
                  }),
                  a.write('})();'),
                  'optional' === g._zod.optout
                    ? (a.write(`if (${f} === INVALID) {`),
                      a.indented((a) => {
                        (a.write(`if (${i} in ${d}) return INVALID;`), a.write(`${f} = undefined;`));
                      }),
                      a.write('}'))
                    : a.write(`if (${f} === INVALID) return INVALID;`),
                  m.set(c, f));
              } else {
                var n;
                void 0 === (n = g)._zod.optin &&
                  (function a(b) {
                    if (b._zod.def.coerce) return !0;
                    let c = b._zod.def;
                    switch (c.type) {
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
                        return !!c.innerType && a(c.innerType);
                      case 'literal':
                        return !!c.values?.includes(void 0);
                      case 'enum':
                        return !!b._zod.values?.has(void 0);
                      case 'optional':
                      case 'nullable':
                      case 'readonly':
                      case 'success':
                        return !c.innerType || a(c.innerType);
                      case 'union':
                        return !c.options || c.options.some(a);
                      case 'intersection':
                        if (!c.left || !c.right) return !0;
                        return a(c.left) && a(c.right);
                      case 'pipe':
                        return !c.in || a(c.in);
                    }
                  })(n) &&
                  a.write(`if (!(${i} in ${d})) return INVALID;`);
                let h = gs(a, b, g, j, f);
                null !== h && m.set(c, h);
              }
            }
            let o = g.catchall,
              p = 'none';
            if (o) {
              let b = o._zod.def.type;
              if ('never' === b) {
                let b = i.map((a) => `k !== ${aS(a)}`).join(' && ') || 'true';
                (a.write(`for (const k in ${d}) {`),
                  a.indented((a) => {
                    a.write(`if (${b}) return INVALID;`);
                  }),
                  a.write('}'));
              } else
                p = ('unknown' !== b && 'any' !== b) || o._zod.def.checks?.length ? 'schema' : 'passthrough';
            }
            let q = gq(b),
              r = k.some((a) => gE(h[a]) || gD(h[a]));
            if (!f) {
              if ('schema' === p) {
                let c = i.length > 0 ? go(b, new Set(i)) : null;
                (a.write(`for (const k in ${d}) {`),
                  a.indented((a) => {
                    (a.write('if (k === "__proto__") continue;'), c && a.write(`if (${c}.has(k)) continue;`));
                    let f = gq(b);
                    (a.write(`const ${f} = ${d}[k];`), gs(a, b, o, f, !1));
                  }),
                  a.write('}'));
              }
              return null;
            }
            if (r)
              for (let b of (a.write(`const ${q} = {};`), k)) {
                let c = l(b),
                  f = m.get(b);
                gD(h[b])
                  ? a.write(`if (${c} in ${d}) ${q}[${c}] = ${f};`)
                  : gE(h[b])
                    ? a.write(`if (${f} !== undefined || ${c} in ${d}) ${q}[${c}] = ${f};`)
                    : a.write(`${q}[${c}] = ${f};`);
              }
            else {
              let b = k.map((a) => `${'symbol' == typeof a ? `[${l(a)}]` : aS(a)}: ${m.get(a)}`).join(', ');
              a.write(`const ${q} = { ${b} };`);
            }
            if ('none' !== p) {
              let c = i.length > 0 ? go(b, new Set(i)) : null;
              (a.write(`for (const k in ${d}) {`),
                a.indented((a) => {
                  if (
                    (a.write('if (k === "__proto__") continue;'),
                    c && a.write(`if (${c}.has(k)) continue;`),
                    'passthrough' === p)
                  )
                    a.write(`${q}[k] = ${d}[k];`);
                  else {
                    let c = gq(b);
                    a.write(`const ${c} = ${d}[k];`);
                    let f = gs(a, b, o, c);
                    a.write(`${q}[k] = ${f};`);
                  }
                }),
                a.write('}'));
            }
            return q;
          })(a, b, c, d, W);
          break;
        case 'optional':
          T = (function (a, b, c, d, f = !0) {
            var g;
            let h = c._zod.def;
            if (((g = c), g._zod.traits?.has('$ZodExactOptional') === !0)) return gC(a, b, h.innerType, d, f);
            if ('defaulted' === h.innerType._zod.optin) {
              let c = gq(b),
                f = gq(b);
              return (
                a.write(`let ${c};`),
                a.write(`if (${d} === undefined) {`),
                a.indented((a) => {
                  (a.write(`const ${f} = (() => {`),
                    a.indented((a) => {
                      let c = gC(a, b, h.innerType, d);
                      a.write(`return ${c};`);
                    }),
                    a.write('})();'),
                    a.write(`if (${f} !== INVALID) ${c} = ${f};`));
                }),
                a.write('} else {'),
                a.indented((a) => {
                  let f = gC(a, b, h.innerType, d);
                  a.write(`${c} = ${f};`);
                }),
                a.write('}'),
                c
              );
            }
            let i = f ? gq(b) : null;
            return (
              i && a.write(`let ${i};`),
              a.write(`if (${d} !== undefined) {`),
              a.indented((a) => {
                let c = gC(a, b, h.innerType, d, f);
                i && null !== c && a.write(`${i} = ${c};`);
              }),
              a.write('}'),
              i
            );
          })(a, b, c, d, W);
          break;
        case 'nullable':
          T = (function (a, b, c, d, f = !0) {
            let g = c._zod.def,
              h = f ? gq(b) : null;
            return (
              h && a.write(`let ${h} = null;`),
              a.write(`if (${d} !== null) {`),
              a.indented((a) => {
                let c = gC(a, b, g.innerType, d, f);
                h && null !== c && a.write(`${h} = ${c};`);
              }),
              a.write('}'),
              h
            );
          })(a, b, c, d, W);
          break;
        case 'array':
          T = (function (a, b, c, d, f = !0) {
            let g = c._zod.def;
            a.write(`if (!Array.isArray(${d})) return INVALID;`);
            let h = f ? gq(b) : null,
              i = gq(b),
              j = gq(b);
            return (
              h && a.write(`const ${h} = new Array(${d}.length);`),
              a.write(`for (let ${i} = 0; ${i} < ${d}.length; ${i}++) {`),
              a.indented((a) => {
                a.write(`const ${j} = ${d}[${i}];`);
                let c = gs(a, b, g.element, j, f);
                h && null !== c && a.write(`${h}[${i}] = ${c};`);
              }),
              a.write('}'),
              h
            );
          })(a, b, c, d, W);
          break;
        case 'literal':
          T = (function (a, b, c, d) {
            let f = c._zod.def.values;
            if (1 !== f.length) {
              let c = go(b, new Set(f));
              return (a.write(`if (!${c}.has(${d})) return INVALID;`), d);
            }
            let g = f[0];
            if ('number' == typeof g && Number.isNaN(g)) {
              let c = go(b, new Set(f));
              return (a.write(`if (!${c}.has(${d})) return INVALID;`), d);
            }
            if ('string' == typeof g) a.write(`if (${d} !== ${aS(g)}) return INVALID;`);
            else if ('number' == typeof g || 'boolean' == typeof g)
              a.write(`if (${d} !== ${g}) return INVALID;`);
            else if (null === g) a.write(`if (${d} !== null) return INVALID;`);
            else if (void 0 === g) a.write(`if (${d} !== undefined) return INVALID;`);
            else if ('bigint' == typeof g) a.write(`if (${d} !== ${g}n) return INVALID;`);
            else throw new gk(`literal type ${typeof g}`);
            return d;
          })(a, b, c, d);
          break;
        case 'enum':
          T = (function (a, b, c, d) {
            let f = c._zod.values;
            if (!f) throw new gk('enum schema without enumerated values');
            let g = go(b, f);
            return (a.write(`if (!${g}.has(${d})) return INVALID;`), d);
          })(a, b, c, d);
          break;
        case 'readonly': {
          let f = gF(a, b, c, d),
            g = gq(b);
          (a.write(`const ${g} = Object.freeze(${f});`), (T = g));
          break;
        }
        case 'success':
          (gF(a, b, c, d), (T = 'true'));
          break;
        case 'default':
        case 'prefault':
          T = (function (a, b, c, d) {
            let f = c._zod.def,
              g = Object.getOwnPropertyDescriptor(c._zod.def, 'defaultValue')
                ? () => c._zod.def.defaultValue
                : void 0;
            if ('prefault' === c._zod.def.type) {
              if (!g) return gC(a, b, f.innerType, d);
              let c = go(b, g),
                h = gq(b);
              return (
                a.write(`let ${h} = ${d};`),
                a.write(`if (${d} === undefined) ${h} = ${c}();`),
                gC(a, b, f.innerType, h)
              );
            }
            let h = gq(b);
            if (g) {
              let c = go(b, g),
                i = go(b, aY);
              (a.write(`let ${h};`),
                a.write(`if (${d} === undefined) {`),
                a.indented((a) => {
                  a.write(`${h} = ${i}(${c}());`);
                }),
                a.write('} else {'),
                a.indented((a) => {
                  let g = gC(a, b, f.innerType, d);
                  a.write(`${h} = ${g} === undefined ? ${i}(${c}()) : ${g};`);
                }),
                a.write('}'));
            } else
              (a.write(`let ${h};`),
                a.write(`if (${d} !== undefined) {`),
                a.indented((a) => {
                  let c = gC(a, b, f.innerType, d);
                  a.write(`${h} = ${c};`);
                }),
                a.write('}'));
            return h;
          })(a, b, c, d);
          break;
        case 'nonoptional':
          let Y, Z;
          ((x = a),
            (y = b),
            (z = c),
            (A = d),
            (Y = gC(x, y, z._zod.def.innerType, A)),
            (Z = gq(y)),
            x.write(`const ${Z} = ${Y};`),
            x.write(`if (${Z} === undefined) return INVALID;`),
            (T = Z));
          break;
        case 'tuple':
          T = (function (a, b, c, d) {
            let f = c._zod.def,
              g = f.items,
              h = f.rest;
            a.write(`if (!Array.isArray(${d})) return INVALID;`);
            let i = gG(g, 'optin'),
              j = gG(g, 'optout');
            h
              ? a.write(`if (${d}.length < ${i}) return INVALID;`)
              : a.write(`if (${d}.length < ${i} || ${d}.length > ${g.length}) return INVALID;`);
            let k = gq(b);
            a.write(`const ${k} = [];`);
            for (let c = 0; c < g.length; c++) {
              let f = g[c];
              if (c >= j)
                (a.write(`if (${k}.length === ${c}) {`),
                  a.indented((a) => {
                    (a.write(`if (${c} < ${d}.length) {`),
                      a.indented((a) => {
                        let g = gq(b);
                        a.write(`const ${g} = ${d}[${c}];`);
                        let h = gs(a, b, f, g);
                        a.write(`${k}[${c}] = ${h};`);
                      }),
                      a.write('} else {'),
                      a.indented((a) => {
                        if (gD(f)) return void a.write(`${k}.length = ${c};`);
                        let d = gq(b),
                          g = gq(b);
                        (a.write(`const ${d} = undefined;`),
                          a.write(`const ${g} = (() => {`),
                          a.indented((a) => {
                            let c = gs(a, b, f, d);
                            a.write(`return ${c};`);
                          }),
                          a.write('})();'),
                          a.write(`if (${g} === INVALID || ${g} === undefined) ${k}.length = ${c};`),
                          a.write(`else ${k}[${c}] = ${g};`));
                      }),
                      a.write('}'));
                  }),
                  a.write('}'));
              else {
                let g = gq(b);
                a.write(`const ${g} = ${d}[${c}];`);
                let h = gs(a, b, f, g);
                a.write(`${k}[${c}] = ${h};`);
              }
            }
            if (h) {
              let c = gq(b),
                f = gq(b);
              (a.write(`for (let ${c} = ${g.length}; ${c} < ${d}.length; ${c}++) {`),
                a.indented((a) => {
                  a.write(`const ${f} = ${d}[${c}];`);
                  let g = gs(a, b, h, f);
                  a.write(`${k}[${c}] = ${g};`);
                }),
                a.write('}'));
            }
            return k;
          })(a, b, c, d);
          break;
        case 'union':
          T = (function (a, b, c, d) {
            let f = c._zod.def,
              g = f.options;
            if (f.discriminator)
              return (function (a, b, c, d) {
                if (c.unionFallback) throw new gk('discriminated union with unionFallback');
                if (0 === c.options.length) return (a.write('return INVALID;'), d);
                let f = gq(b),
                  g = gq(b);
                (a.write(`const ${f} = ${d}?.[${aS(c.discriminator)}];`), a.write(`let ${g};`));
                let h = !0,
                  i = new Set();
                for (let j of c.options) {
                  let k = j._zod.propValues?.[c.discriminator];
                  if (!k || 0 === k.size)
                    throw new gk('discriminated union option without static discriminator values');
                  for (let a of k) {
                    if (i.has(a)) throw new gk(`duplicate discriminator value ${String(a)}`);
                    i.add(a);
                  }
                  let l = Array.from(k, (a) =>
                      (function (a, b, c) {
                        if ('string' == typeof c) return `${b} === ${aS(c)}`;
                        if ('number' == typeof c)
                          return Number.isNaN(c) ? `Number.isNaN(${b})` : `${b} === ${c}`;
                        if ('boolean' == typeof c) return `${b} === ${c}`;
                        if (null === c) return `${b} === null`;
                        if (void 0 === c) return `${b} === undefined`;
                        if ('bigint' == typeof c) return `${b} === ${c}n`;
                        if ('symbol' == typeof c) {
                          let d = go(a, c);
                          return `${b} === ${d}`;
                        }
                        throw new gk(`literal discriminator value ${String(c)}`);
                      })(b, f, a),
                    ),
                    m = h ? 'if' : 'else if';
                  (a.write(`${m} (${l.join(' || ')}) {`),
                    a.indented((a) => {
                      let c = gC(a, b, j, d);
                      a.write(`${g} = ${c};`);
                    }),
                    a.write('}'),
                    (h = !1));
                }
                return (a.write('else { return INVALID; }'), g);
              })(a, b, f, d);
            if (!1 === f.inclusive) throw new gk('exclusive unions (z.xor)');
            if (0 === g.length) return (a.write('return INVALID;'), d);
            if (1 === g.length) return gC(a, b, g[0], d);
            if (g.every((a) => 'literal' === a._zod.def.type && !a._zod.def.checks?.length)) {
              let c = go(b, new Set(g.flatMap((a) => a._zod.def.values)));
              return (a.write(`if (!${c}.has(${d})) return INVALID;`), d);
            }
            let h = gq(b);
            a.write(`let ${h};`);
            for (let c = 0; c < g.length; c++) {
              let f = g[c];
              (0 === c ? a.write(`${h} = (() => {`) : a.write(`if (${h} === INVALID) ${h} = (() => {`),
                a.indented((a) => {
                  let c = gC(a, b, f, d);
                  a.write(`return ${c};`);
                }),
                a.write('})();'));
            }
            return (a.write(`if (${h} === INVALID) return INVALID;`), h);
          })(a, b, c, d);
          break;
        case 'intersection':
          let $, _, aa, ab, ac;
          ((B = a),
            (C = b),
            (D = c),
            (E = d),
            ($ = D._zod.def),
            (C.definite = !1),
            (_ = gs(B, C, $.left, E)),
            (aa = gs(B, C, $.right, E)),
            (ab = go(C, fa)),
            (ac = gq(C)),
            B.write(`const ${ac} = ${ab}(${_}, ${aa});`),
            B.write(`if (!${ac}.valid) return INVALID;`),
            (T = `${ac}.data`));
          break;
        case 'record':
          T = (function (a, b, c, d) {
            let f = c._zod.def,
              g = go(b, aX);
            a.write(`if (!${g}(${d})) return INVALID;`);
            let h = gq(b),
              i = gq(b),
              j = gq(b);
            a.write(`const ${h} = {};`);
            let k = f.partial ? void 0 : f.keyType._zod.values;
            if (k) {
              let c = [];
              for (let g of k) {
                var l, m;
                if ('string' != typeof g && 'number' != typeof g && 'symbol' != typeof g)
                  throw new gk(`record key value ${String(g)}`);
                let i = 'number' == typeof g ? g.toString() : g;
                if ('__proto__' === i) throw new gk('record key "__proto__"');
                c.push(i);
                let j = go(b, g),
                  k = gC(a, b, f.keyType, j),
                  n = gq(b);
                a.write(`const ${n} = ${d}[${((l = b), 'string' == typeof (m = i) ? aS(m) : go(l, m))}];`);
                let o = gs(a, b, f.valueType, n);
                a.write(`${h}[${k}] = ${o};`);
              }
              let g = go(b, new Set(c));
              return (
                a.write(`for (const ${i} in ${d}) {`),
                a.indented((a) => {
                  (a.write(`if (${g}.has(${i})) continue;`),
                    'loose' === f.mode
                      ? a.write(`if (${i} !== "__proto__") ${h}[${i}] = ${d}[${i}];`)
                      : a.write('return INVALID;'));
                }),
                a.write('}'),
                h
              );
            }
            let n = f.keyType._zod.def;
            if (!('string' === n.type && void 0 === n.format && !n.coerce && (n.checks?.length ?? 0) === 0)) {
              let c = 'loose' === f.mode,
                g = gn(f.keyType);
              !1 === g.definite && (b.definite = !1);
              let j = go(b, g),
                k = go(b, c9),
                l = gq(b);
              return (
                gH(a, b, d, i, (a) => {
                  (a.write(`let ${l} = ${j}(${i});`),
                    a.write(
                      `if (${l} === INVALID && typeof ${i} === "string" && ${k}.test(${i})) ${l} = ${j}(Number(${i}));`,
                    ),
                    c
                      ? a.write(`if (${l} === INVALID) { ${h}[${i}] = ${d}[${i}]; continue; }`)
                      : a.write(`if (${l} === INVALID) return INVALID;`),
                    a.write(`if (${l} === "__proto__") continue;`));
                  let g = gq(b);
                  a.write(`const ${g} = ${d}[${i}];`);
                  let m = gs(a, b, f.valueType, g);
                  a.write(`${h}[${l}] = ${m};`);
                }),
                h
              );
            }
            return (
              gH(
                a,
                b,
                d,
                i,
                (a) => {
                  a.write(`const ${j} = ${d}[${i}];`);
                  let c = gs(a, b, f.valueType, j);
                  a.write(`${h}[${i}] = ${c};`);
                },
                'return INVALID;',
              ),
              h
            );
          })(a, b, c, d);
          break;
        case 'map':
          let ad, ae, af, ag;
          ((F = a),
            (G = b),
            (H = c),
            (I = d),
            (ad = H._zod.def),
            F.write(`if (!(${I} instanceof Map)) return INVALID;`),
            (ae = gq(G)),
            (af = gq(G)),
            (ag = gq(G)),
            F.write(`const ${ae} = new Map();`),
            F.write(`for (const [${af}, ${ag}] of ${I}) {`),
            F.indented((a) => {
              let b = gC(a, G, ad.keyType, af),
                c = gC(a, G, ad.valueType, ag);
              a.write(`${ae}.set(${b}, ${c});`);
            }),
            F.write('}'),
            (T = ae));
          break;
        case 'set':
          let ah, ai, aj;
          ((J = a),
            (K = b),
            (L = c),
            (M = d),
            (ah = L._zod.def),
            J.write(`if (!(${M} instanceof Set)) return INVALID;`),
            (ai = gq(K)),
            (aj = gq(K)),
            J.write(`const ${ai} = new Set();`),
            J.write(`for (const ${aj} of ${M}) {`),
            J.indented((a) => {
              let b = gC(a, K, ah.valueType, aj);
              a.write(`${ai}.add(${b});`);
            }),
            J.write('}'),
            (T = ai));
          break;
        case 'file':
          ((N = a), (O = d), N.write(`if (!(${O} instanceof File)) return INVALID;`), (T = O));
          break;
        case 'template_literal':
          T = (function (a, b, c, d) {
            a.write(`if (typeof ${d} !== "string") return INVALID;`);
            let f = c._zod.pattern;
            if (f) {
              let c = go(b, f);
              (a.write(`${c}.lastIndex = 0;`), a.write(`if (!${c}.test(${d})) return INVALID;`));
            }
            return d;
          })(a, b, c, d);
          break;
        case 'lazy':
          let ak, al, am;
          ((P = a),
            (Q = b),
            (R = c),
            (S = d),
            (ak = gp(Q, R._zod.def.getter)),
            (al = go(Q, { parser: null })),
            P.write(`if (!${al}.parser) {`),
            P.indented((a) => {
              (a.write(`const inner = ${ak}();`),
                a.write(`${al}.parser = function(input) {`),
                a.indented((a) => {
                  (a.write('const result = inner._zod.run({ value: input, issues: [] }, {});'),
                    a.write('return result.issues.length === 0 ? result.value : INVALID;'));
                }),
                a.write('};'));
            }),
            P.write('}'),
            (am = gq(Q)),
            P.write(`const ${am} = ${al}.parser(${S});`),
            P.write(`if (${am} === INVALID) return INVALID;`),
            (T = am));
          break;
        case 'pipe':
          T = (function (a, b, c, d) {
            let f = c._zod.def,
              g = gC(a, b, f.in, d);
            if (!f.transform) return gC(a, b, f.out, g);
            {
              if (gI(f.transform)) throw new gj('z.compile: async transforms in pipes are not supported');
              let c = f.transform,
                d = gp(b, (a) => {
                  let b = { value: a, issues: [], addIssue: gz },
                    d = c(a, b);
                  return d instanceof Promise ? gh : 0 === b.issues.length ? d : gh;
                }),
                h = gq(b);
              return (
                a.write(`const ${h} = ${d}(${g});`),
                a.write(`if (${h} === INVALID) return INVALID;`),
                gC(a, b, f.out, h)
              );
            }
          })(a, b, c, d);
          break;
        case 'custom':
          T = (function (a, b, c, d) {
            let f = c._zod.def;
            if (f.fn) {
              if (gI(f.fn)) throw new gj('z.compile: async custom predicates are not supported');
              let c = gp(b, f.fn),
                g = go(b, gy),
                h = gq(b);
              (a.write(`const ${h} = ${c}(${d});`),
                a.write(`if (${h} instanceof Promise) ${g}();`),
                a.write(`if (!${h}) return INVALID;`));
            } else throw new gk('custom schema without a predicate function');
            return d;
          })(a, b, c, d);
          break;
        case 'transform':
          T = (function (a, b, c, d) {
            let f = c._zod.def;
            if (f.transform) {
              if (gI(f.transform)) throw new gj('z.compile: async transforms are not supported');
              let c = f.transform,
                g = gp(b, (a) => {
                  let b = { value: a, issues: [], addIssue: gz },
                    d = c(a, b);
                  return d instanceof Promise ? gh : 0 === b.issues.length ? d : gh;
                }),
                h = gq(b);
              return (
                a.write(`const ${h} = ${g}(${d});`),
                a.write(`if (${h} === INVALID) return INVALID;`),
                h
              );
            }
            return d;
          })(a, b, c, d);
          break;
        case 'catch':
          T = (function (a, b, c, d) {
            let f = c._zod.def;
            if (!f.catchValue[bK])
              throw new gk('catch with a callback (only a constant catch value compiles)', !1);
            let g = gq(b);
            (a.write(`let ${g} = (() => {`),
              a.indented((a) => {
                let c = gs(a, b, f.innerType, d);
                a.write(`return ${c};`);
              }),
              a.write('})();'));
            let h = go(b, f.innerType),
              i = gp(b, f.catchValue),
              j = go(b, gJ);
            return (
              a.write(`if (${g} === INVALID) {`),
              a.indented((a) => {
                (a.write(`${g} = ${j}(${h}, ${i}, ${d});`), a.write(`if (${g} === INVALID) return INVALID;`));
              }),
              a.write('}'),
              g
            );
          })(a, b, c, d);
          break;
        default:
          throw new gk(`schema type ${V}`);
      }
      return null === T
        ? null
        : (function (a, b, c, d) {
            let f = c._zod.def.checks;
            if (!f || 0 === f.length) return d;
            let g = d;
            for (let c of f) {
              let d = c._zod.def;
              if (d.when && !gt.has(d.check)) throw new gk('check with a custom "when" condition');
              switch (d.check) {
                case 'greater_than':
                  !(function (a, b, c, d) {
                    let f = c.inclusive ? '<' : '<=';
                    a.write(`if (${d} ${f} ${gw(b, c.value)}) return INVALID;`);
                  })(a, b, d, g);
                  break;
                case 'less_than':
                  !(function (a, b, c, d) {
                    let f = c.inclusive ? '>' : '>=';
                    a.write(`if (${d} ${f} ${gw(b, c.value)}) return INVALID;`);
                  })(a, b, d, g);
                  break;
                case 'multiple_of':
                  !(function (a, b, c, d) {
                    if ('bigint' == typeof c.value) {
                      if (c.value === BigInt(0)) throw new gk('multiple_of check with a zero divisor');
                      a.write(`if (${d} % ${c.value}n !== 0n) return INVALID;`);
                    } else {
                      let f = go(b, aD);
                      a.write(`if (${f}(${d}, ${gv(c.value, 'multiple_of')}) !== 0) return INVALID;`);
                    }
                  })(a, b, d, g);
                  break;
                case 'number_format':
                  gx(a, d, g);
                  break;
                case 'min_length': {
                  let c = gv(d.minimum, 'min_length'),
                    f = gu(a, b, g, `${g}.length >= ${c} && ${g}.length < ${2 * d.minimum}`);
                  a.write(`if (${f} < ${c}) return INVALID;`);
                  break;
                }
                case 'max_length': {
                  let c = gv(d.maximum, 'max_length'),
                    f = gu(a, b, g, `${g}.length > ${c}`);
                  a.write(`if (${f} > ${c}) return INVALID;`);
                  break;
                }
                case 'length_equals': {
                  let c = gv(d.length, 'length_equals'),
                    f = gu(a, b, g, `${g}.length >= ${c} && ${g}.length <= ${2 * d.length}`);
                  a.write(`if (${f} !== ${c}) return INVALID;`);
                  break;
                }
                case 'min_size':
                  a.write(`if (${g}.size < ${gv(d.minimum, 'min_size')}) return INVALID;`);
                  break;
                case 'max_size':
                  a.write(`if (${g}.size > ${gv(d.maximum, 'max_size')}) return INVALID;`);
                  break;
                case 'size_equals':
                  a.write(`if (${g}.size !== ${gv(d.size, 'size_equals')}) return INVALID;`);
                  break;
                case 'string_format':
                  g = gB(a, b, d, g);
                  break;
                case 'custom':
                  g = (function (a, b, c, d) {
                    let f = c._zod.def;
                    if (f.fn) {
                      if (gI(f.fn)) throw new gj('z.compile: async .refine() predicates are not supported');
                      let c = gp(b, f.fn),
                        g = go(b, gy),
                        h = gq(b);
                      return (
                        a.write(`const ${h} = ${c}(${d});`),
                        a.write(`if (${h} instanceof Promise) ${g}();`),
                        a.write(`if (!${h}) return INVALID;`),
                        d
                      );
                    }
                    if (c._zod.check) {
                      if (gI(c._zod.check))
                        throw new gj('z.compile: async .superRefine() / check functions are not supported');
                      let f = c._zod.check,
                        g = gp(b, (a) => {
                          let b = { value: a, issues: [], addIssue: gz };
                          return (f(b) instanceof Promise && gy(), 0 === b.issues.length ? b.value : gh);
                        }),
                        h = gq(b);
                      return (
                        a.write(`const ${h} = ${g}(${d});`),
                        a.write(`if (${h} === INVALID) return INVALID;`),
                        h
                      );
                    }
                    throw new gk('custom check without a predicate or check function');
                  })(a, b, c, g);
                  break;
                case 'bigint_format':
                  !(function (a, b, c) {
                    let d = b.format;
                    if (d)
                      switch (d) {
                        case 'int64':
                          a.write(
                            `if (${c} < -9223372036854775808n || ${c} > 9223372036854775807n) return INVALID;`,
                          );
                          break;
                        case 'uint64':
                          a.write(`if (${c} < 0n || ${c} > 18446744073709551615n) return INVALID;`);
                          break;
                        default:
                          throw new gk(`bigint format ${d}`);
                      }
                  })(a, d, g);
                  break;
                case 'mime_type':
                  !(function (a, b, c, d) {
                    let f = c.mime;
                    if (f && f.length > 0) {
                      let c = go(b, new Set(f));
                      a.write(`if (!${c}.has(${d}.type)) return INVALID;`);
                    }
                  })(a, b, d, g);
                  break;
                case 'property':
                  !(function (a, b, c, d) {
                    let f = `${d}[${JSON.stringify(c.property)}]`;
                    gC(a, b, c.schema, f);
                  })(a, b, d, g);
                  break;
                case 'properties':
                  !(function (a, b, c, d) {
                    if (c.when) throw new gk('check with a custom "when" condition');
                    a.write(`if (${d} == null) return INVALID;`);
                    let f = c.shape;
                    for (let c of Reflect.ownKeys(f)) {
                      let g = 'symbol' == typeof c ? go(b, c) : aS(c),
                        h = gq(b);
                      (a.write(`const ${h} = ${d}[${g}];`), gs(a, b, f[c], h, !1));
                    }
                  })(a, b, d, g);
                  break;
                case 'overwrite': {
                  let d = gq(b);
                  ((function (a, b, c, d, f) {
                    let g = c._zod.def.tx;
                    if (!g) throw new gk('overwrite check without a transform function');
                    if (gI(g)) throw new gj('z.compile: async overwrite transforms are not supported');
                    let h = go(b, g);
                    a.write(`const ${f} = ${h}(${d});`);
                  })(a, b, c, g, d),
                    (g = d));
                  break;
                }
                default:
                  throw new gk(`check type ${d.check}`);
              }
            }
            return g;
          })(a, b, c, T);
    }
    function gD(a) {
      return 'optional' === a._zod.optin && 'optional' === a._zod.optout;
    }
    function gE(a) {
      return (
        ('defaulted' !== a._zod.optin || 'optional' === a._zod.optout) &&
        (function a(b) {
          let c = b._zod.def;
          switch (c.type) {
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
              return !!c.values?.includes(void 0);
            case 'enum':
              return !!b._zod.values?.has(void 0);
            case 'optional':
            default:
              return !0;
            case 'nullable':
            case 'readonly':
            case 'nonoptional':
              return !c.innerType || a(c.innerType);
            case 'union':
              return !c.options || c.options.some(a);
            case 'intersection':
              return !c.left || !c.right || a(c.left) || a(c.right);
            case 'pipe':
              return !c.out || a(c.out);
          }
        })(a)
      );
    }
    function gF(a, b, c, d) {
      return gC(a, b, c._zod.def.innerType, d);
    }
    function gG(a, b) {
      for (let c = a.length - 1; c >= 0; c--)
        if (!('optin' === b ? void 0 !== a[c]._zod.optin : 'optional' === a[c]._zod.optout)) return c + 1;
      return 0;
    }
    function gH(a, b, c, d, f, g) {
      let h = go(b, Object.prototype.propertyIsEnumerable),
        i = gq(b),
        j = gq(b),
        k = gq(b);
      (a.write(`const ${i} = Object.getOwnPropertySymbols(${c});`),
        a.write(`const ${j} = Object.getOwnPropertyNames(${c});`),
        a.write(`for (let ${k} = 0; ${k} < ${j}.length; ${k}++) {`),
        a.indented((a) => {
          (a.write(`const ${d} = ${j}[${k}];`),
            a.write(`if (${d} === "__proto__" || !${h}.call(${c}, ${d})) continue;`),
            f(a));
        }),
        a.write('}'),
        a.write(`for (let ${k} = 0; ${k} < ${i}.length; ${k}++) {`),
        a.indented((a) => {
          (a.write(`const ${d} = ${i}[${k}];`),
            a.write(`if (!${h}.call(${c}, ${d})) continue;`),
            g ? a.write(g) : f(a));
        }),
        a.write('}'));
    }
    function gI(a) {
      return (
        'function' == typeof a &&
        ('AsyncFunction' === a.constructor.name || 'AsyncFunction' === a[Symbol.toStringTag])
      );
    }
    function gJ(a, b, c) {
      let d = a._zod.run({ value: c, issues: [] }, {});
      return d && 'function' == typeof d.then ? gh : 0 === d.issues.length ? d.value : b();
    }
    function gK(a) {
      return (a.checks && (a.checks = [...a.checks]), a);
    }
    function gL(a, b) {
      return new a(gK({ type: 'string', ...a3(b) }));
    }
    function gM(a, b) {
      return new a(gK({ type: 'string', coerce: !0, ...a3(b) }));
    }
    function gN(a, b) {
      return new a({ type: 'string', format: 'email', check: 'string_format', abort: !1, ...a3(b) });
    }
    function gO(a, b) {
      return new a({ type: 'string', format: 'guid', check: 'string_format', abort: !1, ...a3(b) });
    }
    function gP(a, b) {
      return new a({ type: 'string', format: 'uuid', check: 'string_format', abort: !1, ...a3(b) });
    }
    function gQ(a, b) {
      return new a({
        type: 'string',
        format: 'uuid',
        check: 'string_format',
        abort: !1,
        version: 'v4',
        ...a3(b),
      });
    }
    function gR(a, b) {
      return new a({
        type: 'string',
        format: 'uuid',
        check: 'string_format',
        abort: !1,
        version: 'v6',
        ...a3(b),
      });
    }
    function gS(a, b) {
      return new a({
        type: 'string',
        format: 'uuid',
        check: 'string_format',
        abort: !1,
        version: 'v7',
        ...a3(b),
      });
    }
    function gT(a, b) {
      return new a({ type: 'string', format: 'url', check: 'string_format', abort: !1, ...a3(b) });
    }
    function gU(a, b) {
      return new a({ type: 'string', format: 'emoji', check: 'string_format', abort: !1, ...a3(b) });
    }
    function gV(a, b) {
      return new a({ type: 'string', format: 'nanoid', check: 'string_format', abort: !1, ...a3(b) });
    }
    function gW(a, b) {
      return new a({ type: 'string', format: 'cuid', check: 'string_format', abort: !1, ...a3(b) });
    }
    function gX(a, b) {
      return new a({ type: 'string', format: 'cuid2', check: 'string_format', abort: !1, ...a3(b) });
    }
    function gY(a, b) {
      return new a({ type: 'string', format: 'ulid', check: 'string_format', abort: !1, ...a3(b) });
    }
    function gZ(a, b) {
      return new a({ type: 'string', format: 'xid', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g$(a, b) {
      return new a({ type: 'string', format: 'ksuid', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g_(a, b) {
      return new a({ type: 'string', format: 'ipv4', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g0(a, b) {
      return new a({ type: 'string', format: 'ipv6', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g1(a, b) {
      return new a({ type: 'string', format: 'mac', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g2(a, b) {
      return new a({ type: 'string', format: 'cidrv4', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g3(a, b) {
      return new a({ type: 'string', format: 'cidrv6', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g4(a, b) {
      return new a({ type: 'string', format: 'base64', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g5(a, b) {
      return new a({ type: 'string', format: 'base64url', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g6(a, b) {
      return new a({ type: 'string', format: 'e164', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g7(a, b) {
      return new a({ type: 'string', format: 'credit_card', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g8(a, b) {
      return new a({ type: 'string', format: 'iban', check: 'string_format', abort: !1, ...a3(b) });
    }
    function g9(a, b) {
      return new a({ type: 'string', format: 'jwt', check: 'string_format', abort: !1, ...a3(b) });
    }
    (a.s(
      [
        'INVALID',
        0,
        gh,
        'ZodCompileAsyncError',
        0,
        gj,
        'ZodCompileUnsupportedError',
        0,
        gk,
        'compile',
        0,
        gl,
        'compileFn',
        0,
        gn,
        'withParser',
        0,
        gm,
      ],
      25003,
    ),
      a.i(25003));
    let ha = { Any: null, Minute: -1, Second: 0, Millisecond: 3, Microsecond: 6 };
    function hb(a, b) {
      return new a({
        type: 'string',
        format: 'datetime',
        check: 'string_format',
        offset: !1,
        local: !1,
        precision: null,
        ...a3(b),
      });
    }
    function hc(a, b) {
      return new a({ type: 'string', format: 'date', check: 'string_format', ...a3(b) });
    }
    function hd(a, b) {
      return new a({ type: 'string', format: 'time', check: 'string_format', precision: null, ...a3(b) });
    }
    function he(a, b) {
      return new a({ type: 'string', format: 'duration', check: 'string_format', ...a3(b) });
    }
    function hf(a, b) {
      return new a(gK({ type: 'number', checks: [], ...a3(b) }));
    }
    function hg(a, b) {
      return new a(gK({ type: 'number', coerce: !0, checks: [], ...a3(b) }));
    }
    function hh(a, b) {
      return new a({ type: 'number', check: 'number_format', abort: !1, format: 'safeint', ...a3(b) });
    }
    function hi(a, b) {
      return new a({ type: 'number', check: 'number_format', abort: !1, format: 'float32', ...a3(b) });
    }
    function hj(a, b) {
      return new a({ type: 'number', check: 'number_format', abort: !1, format: 'float64', ...a3(b) });
    }
    function hk(a, b) {
      return new a({ type: 'number', check: 'number_format', abort: !1, format: 'int32', ...a3(b) });
    }
    function hl(a, b) {
      return new a({ type: 'number', check: 'number_format', abort: !1, format: 'uint32', ...a3(b) });
    }
    function hm(a, b) {
      return new a({ type: 'boolean', ...a3(b) });
    }
    function hn(a, b) {
      return new a({ type: 'boolean', coerce: !0, ...a3(b) });
    }
    function ho(a, b) {
      return new a({ type: 'bigint', ...a3(b) });
    }
    function hp(a, b) {
      return new a({ type: 'bigint', coerce: !0, ...a3(b) });
    }
    function hq(a, b) {
      return new a({ type: 'bigint', check: 'bigint_format', abort: !1, format: 'int64', ...a3(b) });
    }
    function hr(a, b) {
      return new a({ type: 'bigint', check: 'bigint_format', abort: !1, format: 'uint64', ...a3(b) });
    }
    function hs(a, b) {
      return new a({ type: 'symbol', ...a3(b) });
    }
    function ht(a, b) {
      return new a({ type: 'undefined', ...a3(b) });
    }
    function hu(a, b) {
      return new a({ type: 'null', ...a3(b) });
    }
    function hv(a) {
      return new a({ type: 'any' });
    }
    function hw(a) {
      return new a({ type: 'unknown' });
    }
    function hx(a, b) {
      return new a({ type: 'never', ...a3(b) });
    }
    function hy(a, b) {
      return new a({ type: 'void', ...a3(b) });
    }
    function hz(a, b) {
      return new a({ type: 'date', ...a3(b) });
    }
    function hA(a, b) {
      return new a({ type: 'date', coerce: !0, ...a3(b) });
    }
    function hB(a, b) {
      return new a({ type: 'nan', ...a3(b) });
    }
    function hC(a, b) {
      return new dx({ check: 'less_than', ...a3(b), value: a, inclusive: !1 });
    }
    function hD(a, b) {
      return new dx({ check: 'less_than', ...a3(b), value: a, inclusive: !0 });
    }
    function hE(a, b) {
      return new dy({ check: 'greater_than', ...a3(b), value: a, inclusive: !1 });
    }
    function hF(a, b) {
      return new dy({ check: 'greater_than', ...a3(b), value: a, inclusive: !0 });
    }
    function hG(a) {
      return hE(0, a);
    }
    function hH(a) {
      return hC(0, a);
    }
    function hI(a) {
      return hD(0, a);
    }
    function hJ(a) {
      return hF(0, a);
    }
    function hK(a, b) {
      return new dz({ check: 'multiple_of', ...a3(b), value: a });
    }
    function hL(a, b) {
      return new dC({ check: 'max_size', ...a3(b), maximum: a });
    }
    function hM(a, b) {
      return new dD({ check: 'min_size', ...a3(b), minimum: a });
    }
    function hN(a, b) {
      return new dE({ check: 'size_equals', ...a3(b), size: a });
    }
    function hO(a, b) {
      return new dF({ check: 'max_length', ...a3(b), maximum: a });
    }
    function hP(a, b) {
      return new dG({ check: 'min_length', ...a3(b), minimum: a });
    }
    function hQ(a, b) {
      return new dH({ check: 'length_equals', ...a3(b), length: a });
    }
    function hR(a, b) {
      return new dJ({ check: 'string_format', format: 'regex', ...a3(b), pattern: a });
    }
    function hS(a) {
      return new dK({ check: 'string_format', format: 'lowercase', ...a3(a) });
    }
    function hT(a) {
      return new dL({ check: 'string_format', format: 'uppercase', ...a3(a) });
    }
    function hU(a, b) {
      return new dM({ check: 'string_format', format: 'includes', ...a3(b), includes: a });
    }
    function hV(a, b) {
      return new dN({ check: 'string_format', format: 'starts_with', ...a3(b), prefix: a });
    }
    function hW(a, b) {
      return new dO({ check: 'string_format', format: 'ends_with', ...a3(b), suffix: a });
    }
    function hX(a, b, c) {
      return new dQ({ check: 'property', property: a, schema: b, ...a3(c) });
    }
    function hY(a, b) {
      return new dR({ check: 'properties', shape: a, ...a3(b) });
    }
    function hZ(a, b) {
      return new dS({ check: 'mime_type', mime: a, ...a3(b) });
    }
    function h$(a) {
      return new dT({ check: 'overwrite', tx: a });
    }
    function h_(a) {
      return h$((b) => b.normalize(a));
    }
    function h0() {
      return h$((a) => a.trim());
    }
    function h1() {
      return h$((a) => a.toLowerCase());
    }
    function h2() {
      return h$((a) => a.toUpperCase());
    }
    function h3() {
      return h$((a) => aT(a));
    }
    function h4(a, b, c) {
      return new a({ type: 'array', element: b, ...a3(c) });
    }
    function h5(a, b, c) {
      return new a({ type: 'union', options: b, ...a3(c) });
    }
    function h6(a, b, c) {
      return new a({ type: 'union', options: b, inclusive: !1, ...a3(c) });
    }
    function h7(a, b, c, d) {
      return new a({ type: 'union', options: c, discriminator: b, ...a3(d) });
    }
    function h8(a, b, c) {
      return new a({ type: 'intersection', left: b, right: c });
    }
    function h9(a, b, c, d) {
      let f = c instanceof dW,
        g = f ? d : c;
      return new a({ type: 'tuple', items: b, rest: f ? c : null, ...a3(g) });
    }
    function ia(a, b, c, d) {
      return new a({ type: 'record', keyType: b, valueType: c, ...a3(d) });
    }
    function ib(a, b, c, d) {
      return new a({ type: 'map', keyType: b, valueType: c, ...a3(d) });
    }
    function ic(a, b, c) {
      return new a({ type: 'set', valueType: b, ...a3(c) });
    }
    function id(a, b, c) {
      return new a({
        type: 'enum',
        entries: Array.isArray(b) ? Object.fromEntries(b.map((a) => [a, a])) : b,
        ...a3(c),
      });
    }
    function ie(a, b, c) {
      return new a({ type: 'enum', entries: b, ...a3(c) });
    }
    function ig(a, b, c) {
      return new a({ type: 'literal', values: Array.isArray(b) ? b : [b], ...a3(c) });
    }
    function ih(a, b) {
      return new a({ type: 'file', ...a3(b) });
    }
    function ii(a, b) {
      return new a({ type: 'transform', transform: b });
    }
    function ij(a, b) {
      return new a({ type: 'optional', innerType: b });
    }
    function ik(a, b) {
      return new a({ type: 'nullable', innerType: b });
    }
    function il(a, b, c) {
      return new a({
        type: 'default',
        innerType: b,
        get defaultValue() {
          return 'function' == typeof c ? c() : aY(c);
        },
      });
    }
    function im(a, b, c) {
      return new a({ type: 'nonoptional', innerType: b, ...a3(c) });
    }
    function io(a, b) {
      return new a({ type: 'success', innerType: b });
    }
    function ip(a, b, c) {
      return new a({ type: 'catch', innerType: b, catchValue: 'function' == typeof c ? c : bL(c) });
    }
    function iq(a, b, c) {
      return new a({ type: 'pipe', in: b, out: c });
    }
    function ir(a, b) {
      return new a({ type: 'readonly', innerType: b });
    }
    function is(a, b, c) {
      return new a({ type: 'template_literal', parts: b, ...a3(c) });
    }
    function it(a, b) {
      return new a({ type: 'lazy', getter: b });
    }
    function iu(a, b) {
      return new a({ type: 'promise', innerType: b });
    }
    function iv(a, b, c) {
      let d = a3(c);
      return (d.abort ?? (d.abort = !0), new a({ type: 'custom', check: 'custom', fn: b, ...d }));
    }
    function iw(a, b, c) {
      return new a({ type: 'custom', check: 'custom', fn: b, ...a3(c) });
    }
    function ix(a, b) {
      let c = iy(
        (b) => (
          (b.addIssue = (a) => {
            'string' == typeof a
              ? b.issues.push(bt(a, b.value, c._zod.def))
              : (a.fatal && (a.continue = !1),
                a.code ?? (a.code = 'custom'),
                'input' in a || (a.input = b.value),
                a.inst ?? (a.inst = c),
                a.continue ?? (a.continue = !c._zod.def.abort),
                b.issues.push(bt(a)));
          }),
          a(b.value, b)
        ),
        b,
      );
      return c;
    }
    function iy(a, b) {
      let c = new dt({ check: 'custom', ...a3(b) });
      return ((c._zod.check = a), c);
    }
    function iz(a) {
      let b = new dt({ check: 'describe' });
      return (
        (b._zod.onattach = [
          (b) => {
            let c = gg.get(b) ?? {};
            gg.add(b, { ...c, description: a });
          },
        ]),
        (b._zod.check = () => {}),
        b
      );
    }
    function iA(a) {
      let b = new dt({ check: 'meta' });
      return (
        (b._zod.onattach = [
          (b) => {
            let c = gg.get(b) ?? {};
            gg.add(b, { ...c, ...a });
          },
        ]),
        (b._zod.check = () => {}),
        b
      );
    }
    function iB(a, b) {
      let c = a3(b),
        d = c.truthy ?? ['true', '1', 'yes', 'on', 'y', 'enabled'],
        f = c.falsy ?? ['false', '0', 'no', 'off', 'n', 'disabled'];
      'sensitive' !== c.case &&
        ((d = d.map((a) => ('string' == typeof a ? a.toLowerCase() : a))),
        (f = f.map((a) => ('string' == typeof a ? a.toLowerCase() : a))));
      let g = new Set(d),
        h = new Set(f),
        i = a.Codec ?? fE,
        j = a.Boolean ?? eL,
        k = new i({
          type: 'pipe',
          in: new (a.String ?? d$)({ type: 'string', error: c.error }),
          out: new j({ type: 'boolean', error: c.error }),
          transform: (a, b) => {
            let d = a;
            return (
              'sensitive' !== c.case && (d = d.toLowerCase()),
              !!g.has(d) ||
                (!h.has(d) &&
                  (b.issues.push({
                    code: 'invalid_value',
                    expected: 'stringbool',
                    values: [...g, ...h],
                    input: b.value,
                    inst: k,
                    continue: !1,
                  }),
                  {}))
            );
          },
          reverseTransform: (a, b) => (!0 === a ? d[0] || 'true' : f[0] || 'false'),
          error: c.error,
        });
      return (
        (k._zod.bag.truthy = d),
        (k._zod.bag.falsy = f),
        (k._zod.bag.case = c.case ?? 'insensitive'),
        k
      );
    }
    function iC(a, b, c, d = {}) {
      let f = {
        check: 'string_format',
        type: 'string',
        format: b,
        fn: 'function' == typeof c ? c : (a) => c.test(a),
        ...a3(d),
      };
      return (c instanceof RegExp && (f.pattern = c), new a(f));
    }
    function iD(a, ...b) {
      for (let c of b)
        for (let b of Reflect.ownKeys(c)) Object.prototype.propertyIsEnumerable.call(c, b) && aH(a, b, c[b]);
      return a;
    }
    function iE(a) {
      let b = a?.target ?? 'draft-2020-12';
      return (
        'draft-4' === b && (b = 'draft-04'),
        'draft-7' === b && (b = 'draft-07'),
        {
          processors: a.processors ?? {},
          metadataRegistry: a?.metadata ?? gg,
          target: b,
          unrepresentable: a?.unrepresentable ?? 'throw',
          override: a?.override ?? (() => {}),
          io: a?.io ?? 'output',
          counter: 0,
          seen: new Map(),
          sharedDefsExtractedFor: void 0,
          sharedEmitDoneFor: void 0,
          cycles: a?.cycles ?? 'ref',
          reused: a?.reused ?? 'inline',
          intersections: [],
          deferred: [],
          external: a?.external ?? void 0,
        }
      );
    }
    function iF(a, b, c, d, f) {
      let g =
        'function' == typeof b.unrepresentable
          ? b.unrepresentable({ zodSchema: a, path: d.path, message: f })
          : b.unrepresentable;
      if ('any' === g) return !1;
      if (void 0 === g || 'throw' === g) throw Error(f);
      return (Object.assign(c, g), !0);
    }
    function iG(a, b, c = { path: [], schemaPath: [] }) {
      var d;
      let f = a._zod.def,
        g = b.seen.get(a);
      if (g) return (g.count++, c.schemaPath.includes(a) && (g.cycle = c.path), g.schema);
      let h = { schema: {}, count: 1, cycle: void 0, path: c.path };
      (b.seen.set(a, h), (b.sharedDefsExtractedFor = void 0), (b.sharedEmitDoneFor = void 0));
      let i = a._zod.toJSONSchema?.();
      if (i) h.schema = i;
      else {
        let d = { ...c, schemaPath: [...c.schemaPath, a], path: c.path };
        if (a._zod.processJSONSchema) a._zod.processJSONSchema(b, h.schema, d);
        else {
          let c = h.schema,
            g = b.processors[f.type];
          if (!g) throw Error(`[toJSONSchema]: Non-representable type encountered: ${f.type}`);
          g(a, b, c, d);
        }
        let g = a._zod.parent;
        g && (h.ref || (h.ref = g), iG(g, b, d), (b.seen.get(g).isParent = !0));
      }
      let j = b.metadataRegistry.get(a);
      return (
        j && iD(h.schema, j),
        'input' === b.io &&
          (function a(b, c) {
            let d = c ?? { seen: new Set() };
            if (d.seen.has(b)) return !1;
            d.seen.add(b);
            let f = b._zod.def;
            if ('transform' === f.type) return !0;
            if ('array' === f.type) return a(f.element, d);
            if ('set' === f.type) return a(f.valueType, d);
            if ('lazy' === f.type) return a(f.getter(), d);
            if (
              'promise' === f.type ||
              'optional' === f.type ||
              'nonoptional' === f.type ||
              'nullable' === f.type ||
              'readonly' === f.type ||
              'default' === f.type ||
              'prefault' === f.type ||
              'catch' === f.type
            )
              return a(f.innerType, d);
            if ('intersection' === f.type) return a(f.left, d) || a(f.right, d);
            if ('record' === f.type || 'map' === f.type) return a(f.keyType, d) || a(f.valueType, d);
            if ('pipe' === f.type) return !!b._zod.traits.has('$ZodCodec') || a(f.in, d) || a(f.out, d);
            if ('object' === f.type) {
              for (let b in f.shape) if (a(f.shape[b], d)) return !0;
              return !1;
            }
            if ('union' === f.type) {
              for (let b of f.options) if (a(b, d)) return !0;
              return !1;
            }
            if ('tuple' === f.type) {
              for (let b of f.items) if (a(b, d)) return !0;
              if (f.rest && a(f.rest, d)) return !0;
            }
            return !1;
          })(a) &&
          (delete h.schema.examples, delete h.schema.default),
        'input' === b.io &&
          '_prefault' in h.schema &&
          ((d = h.schema).default ?? (d.default = h.schema._prefault)),
        delete h.schema._prefault,
        b.seen.get(a).schema
      );
    }
    function iH(a) {
      return a.replace(/~/g, '~0').replace(/\//g, '~1');
    }
    function iI(a, b) {
      let c = a.seen.get(b);
      if (!c) throw Error('Unprocessed schema. This is a bug in Zod.');
      if (a.external && a.sharedDefsExtractedFor === a.external) return;
      let d = new Map();
      for (let b of a.seen.entries()) {
        let c = a.metadataRegistry.get(b[0])?.id;
        if (c) {
          let a = d.get(c);
          if (a && a !== b[0])
            throw Error(
              `Duplicate schema id "${c}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`,
            );
          d.set(c, b[0]);
        }
      }
      let f = (b) => {
        if (b[1].schema.$ref) return;
        let d = b[1],
          { ref: f, defId: g } = ((b) => {
            let d = 'draft-2020-12' === a.target ? '$defs' : 'definitions';
            if (a.external) {
              let c = a.external.registry.get(b[0])?.id,
                f = a.external.uri ?? ((a) => a);
              if (c) return { ref: f(c) };
              let g = b[1].defId ?? b[1].schema.id ?? `schema${a.counter++}`;
              return ((b[1].defId = g), { defId: g, ref: `${f('__shared')}#/${d}/${iH(g)}` });
            }
            let f = `#/${d}/`;
            if (b[1] === c && !b[1].schema.id) return { ref: '#' };
            let g = b[1].schema.id ?? `__schema${a.counter++}`;
            return { defId: g, ref: f + iH(g) };
          })(b);
        ((d.def = { ...d.schema }), g && (d.defId = g));
        let h = d.schema;
        for (let a in h) delete h[a];
        h.$ref = f;
      };
      if ('throw' === a.cycles)
        for (let b of a.seen.entries()) {
          let a = b[1];
          if (a.cycle)
            throw Error(`Cycle detected: #/${a.cycle?.join('/')}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
        }
      for (let c of a.seen.entries()) {
        let d = c[1];
        if (b === c[0]) {
          f(c);
          continue;
        }
        if (a.external) {
          let d = a.external.registry.get(c[0])?.id;
          if (b !== c[0] && d) {
            f(c);
            continue;
          }
        }
        if (a.metadataRegistry.get(c[0])?.id || d.cycle) {
          f(c);
          continue;
        }
        d.count > 1 && 'ref' === a.reused && f(c);
      }
      a.external && (a.sharedDefsExtractedFor = a.external);
    }
    (a.s(
      [
        'TimePrecision',
        0,
        ha,
        '_any',
        0,
        hv,
        '_array',
        0,
        h4,
        '_base64',
        0,
        g4,
        '_base64url',
        0,
        g5,
        '_bigint',
        0,
        ho,
        '_boolean',
        0,
        hm,
        '_catch',
        0,
        ip,
        '_check',
        0,
        iy,
        '_cidrv4',
        0,
        g2,
        '_cidrv6',
        0,
        g3,
        '_coercedBigint',
        0,
        hp,
        '_coercedBoolean',
        0,
        hn,
        '_coercedDate',
        0,
        hA,
        '_coercedNumber',
        0,
        hg,
        '_coercedString',
        0,
        gM,
        '_creditCard',
        0,
        g7,
        '_cuid',
        0,
        gW,
        '_cuid2',
        0,
        gX,
        '_custom',
        0,
        iv,
        '_date',
        0,
        hz,
        '_default',
        0,
        il,
        '_discriminatedUnion',
        0,
        h7,
        '_e164',
        0,
        g6,
        '_email',
        0,
        gN,
        '_emoji',
        0,
        gU,
        '_endsWith',
        0,
        hW,
        '_enum',
        0,
        id,
        '_file',
        0,
        ih,
        '_float32',
        0,
        hi,
        '_float64',
        0,
        hj,
        '_gt',
        0,
        hE,
        '_gte',
        0,
        hF,
        '_guid',
        0,
        gO,
        '_iban',
        0,
        g8,
        '_includes',
        0,
        hU,
        '_int',
        0,
        hh,
        '_int32',
        0,
        hk,
        '_int64',
        0,
        hq,
        '_intersection',
        0,
        h8,
        '_ipv4',
        0,
        g_,
        '_ipv6',
        0,
        g0,
        '_isoDate',
        0,
        hc,
        '_isoDateTime',
        0,
        hb,
        '_isoDuration',
        0,
        he,
        '_isoTime',
        0,
        hd,
        '_jwt',
        0,
        g9,
        '_ksuid',
        0,
        g$,
        '_lazy',
        0,
        it,
        '_length',
        0,
        hQ,
        '_literal',
        0,
        ig,
        '_lowercase',
        0,
        hS,
        '_lt',
        0,
        hC,
        '_lte',
        0,
        hD,
        '_mac',
        0,
        g1,
        '_map',
        0,
        ib,
        '_max',
        0,
        hD,
        '_maxLength',
        0,
        hO,
        '_maxSize',
        0,
        hL,
        '_mime',
        0,
        hZ,
        '_min',
        0,
        hF,
        '_minLength',
        0,
        hP,
        '_minSize',
        0,
        hM,
        '_multipleOf',
        0,
        hK,
        '_nan',
        0,
        hB,
        '_nanoid',
        0,
        gV,
        '_nativeEnum',
        0,
        ie,
        '_negative',
        0,
        hH,
        '_never',
        0,
        hx,
        '_nonnegative',
        0,
        hJ,
        '_nonoptional',
        0,
        im,
        '_nonpositive',
        0,
        hI,
        '_normalize',
        0,
        h_,
        '_null',
        0,
        hu,
        '_nullable',
        0,
        ik,
        '_number',
        0,
        hf,
        '_optional',
        0,
        ij,
        '_overwrite',
        0,
        h$,
        '_pipe',
        0,
        iq,
        '_positive',
        0,
        hG,
        '_promise',
        0,
        iu,
        '_properties',
        0,
        hY,
        '_property',
        0,
        hX,
        '_readonly',
        0,
        ir,
        '_record',
        0,
        ia,
        '_refine',
        0,
        iw,
        '_regex',
        0,
        hR,
        '_set',
        0,
        ic,
        '_size',
        0,
        hN,
        '_slugify',
        0,
        h3,
        '_startsWith',
        0,
        hV,
        '_string',
        0,
        gL,
        '_stringFormat',
        0,
        iC,
        '_stringbool',
        0,
        iB,
        '_success',
        0,
        io,
        '_superRefine',
        0,
        ix,
        '_symbol',
        0,
        hs,
        '_templateLiteral',
        0,
        is,
        '_toLowerCase',
        0,
        h1,
        '_toUpperCase',
        0,
        h2,
        '_transform',
        0,
        ii,
        '_trim',
        0,
        h0,
        '_tuple',
        0,
        h9,
        '_uint32',
        0,
        hl,
        '_uint64',
        0,
        hr,
        '_ulid',
        0,
        gY,
        '_undefined',
        0,
        ht,
        '_union',
        0,
        h5,
        '_unknown',
        0,
        hw,
        '_uppercase',
        0,
        hT,
        '_url',
        0,
        gT,
        '_uuid',
        0,
        gP,
        '_uuidv4',
        0,
        gQ,
        '_uuidv6',
        0,
        gR,
        '_uuidv7',
        0,
        gS,
        '_void',
        0,
        hy,
        '_xid',
        0,
        gZ,
        '_xor',
        0,
        h6,
        'describe',
        0,
        iz,
        'meta',
        0,
        iA,
      ],
      22860,
    ),
      a.i(22860));
    let iJ = new Set(['type', 'properties', 'required', 'additionalProperties']),
      iK = ['oneOf', 'anyOf'];
    function iL(a) {
      let b = a.additionalProperties;
      return void 0 === b || !1 === b || 'object' != typeof b || null === b
        ? null
        : Object.keys(b).length
          ? b
          : null;
    }
    function iM(a) {
      let b = [];
      for (let c of a) {
        if ('object' != typeof c || 'object' !== c.type) return null;
        for (let a in c) if (!iJ.has(a)) return null;
        b.push(c);
      }
      let c = {},
        d = new Set();
      for (let a of b) {
        for (let d in a.properties) {
          if (Object.prototype.hasOwnProperty.call(c, d)) continue;
          let a = [];
          for (let c of b) {
            let b = c.properties?.[d] ?? iL(c);
            null != b && (a.some((a) => JSON.stringify(a) === JSON.stringify(b)) || a.push(b));
          }
          aH(c, d, 1 === a.length ? a[0] : (iM(a) ?? { allOf: a }));
        }
        for (let b of a.required ?? []) d.add(b);
      }
      let f = { type: 'object', properties: c };
      if ((d.size && (f.required = [...d]), b.every((a) => !1 === a.additionalProperties)))
        f.additionalProperties = !1;
      else {
        let a = [];
        for (let c of b) {
          let b = iL(c);
          b && !a.some((a) => JSON.stringify(a) === JSON.stringify(b)) && a.push(b);
        }
        1 === a.length
          ? (f.additionalProperties = a[0])
          : a.length > 1 && (f.additionalProperties = { allOf: a });
      }
      return f;
    }
    function iN(a, b) {
      let c = a.seen.get(b);
      if (!c) throw Error('Unprocessed schema. This is a bug in Zod.');
      let d = (b) => {
        let c = a.seen.get(b);
        if (null === c.ref) return;
        let f = c.def ?? c.schema,
          g = { ...f },
          h = c.ref;
        if (((c.ref = null), h)) {
          d(h);
          let c = a.seen.get(h),
            i = c.schema;
          if (
            (i.$ref && ('draft-07' === a.target || 'draft-04' === a.target || 'openapi-3.0' === a.target)
              ? ((f.allOf = f.allOf ?? []), f.allOf.push(i))
              : iD(f, i),
            iD(f, g),
            b._zod.parent === h)
          )
            for (let a in f) '$ref' !== a && 'allOf' !== a && (a in g || delete f[a]);
          if (i.$ref && c.def)
            for (let a in f)
              '$ref' !== a &&
                'allOf' !== a &&
                a in c.def &&
                JSON.stringify(f[a]) === JSON.stringify(c.def[a]) &&
                delete f[a];
        }
        let i = b._zod.parent;
        if (i && i !== h) {
          d(i);
          let b = a.seen.get(i);
          if (b?.schema.$ref && ((f.$ref = b.schema.$ref), b.def))
            for (let a in f)
              '$ref' !== a &&
                'allOf' !== a &&
                a in b.def &&
                JSON.stringify(f[a]) === JSON.stringify(b.def[a]) &&
                delete f[a];
        }
        a.override({ zodSchema: b, jsonSchema: f, path: c.path ?? [] });
      };
      if (!a.external || a.sharedEmitDoneFor !== a.external) {
        for (let b of [...a.seen.entries()].reverse()) d(b[0]);
        if ('openapi-3.0' !== a.target)
          for (let b of a.seen.entries())
            !(function a(b) {
              let c = b.anyOf;
              if (!Array.isArray(c) || 0 === c.length || void 0 !== b.type) return;
              let d = [];
              for (let b of c) {
                if (!b || 'object' != typeof b) return;
                a(b);
                let c = Object.keys(b);
                if (1 !== c.length || 'type' !== c[0]) return;
                let f = b.type;
                for (let a of Array.isArray(f) ? f : [f]) {
                  if ('string' != typeof a) return;
                  d.includes(a) || d.push(a);
                }
              }
              (delete b.anyOf, (b.type = 1 === d.length ? d[0] : d));
            })(b[1].def ?? b[1].schema);
        for (let b of a.deferred) b();
        if (a.intersections.length) {
          let b = new Map();
          for (let c of a.seen.values())
            for (let a of [c.schema, c.def]) {
              let c = a?.allOf;
              if (!Array.isArray(c)) continue;
              let d = b.get(c);
              d ? d.push(a) : b.set(c, [a]);
            }
          for (let c of a.intersections)
            for (let a of b.get(c) ?? [])
              !(function (a) {
                let b = a.allOf;
                if (!Array.isArray(b) || b.length < 2) return;
                for (let b of iJ) if (b in a) return;
                let c = b.filter((a) => iK.some((b) => Array.isArray(a[b]))),
                  d = null;
                if (c.length) {
                  let a = c[0],
                    f = iK.find((b) => Array.isArray(a[b]));
                  if (1 !== Object.keys(a).length) return;
                  let g = b.filter((b) => b !== a),
                    h = a[f].map((a) => iM([...g, a]));
                  if (h.some((a) => !a)) return;
                  d = { [f]: h };
                } else d = iM(b);
                d && (delete a.allOf, iD(a, d));
              })(a);
        }
      }
      let f = {};
      if (
        ('draft-2020-12' === a.target
          ? (f.$schema = 'https://json-schema.org/draft/2020-12/schema')
          : 'draft-07' === a.target
            ? (f.$schema = 'http://json-schema.org/draft-07/schema#')
            : 'draft-04' === a.target
              ? (f.$schema = 'http://json-schema.org/draft-04/schema#')
              : a.target,
        a.external?.uri)
      ) {
        let c = a.external.registry.get(b)?.id;
        if (!c) throw Error('Schema is missing an `id` property');
        f.$id = a.external.uri(c);
      }
      iD(f, c.defId ? c.schema : (c.def ?? c.schema));
      let g = a.metadataRegistry.get(b)?.id;
      void 0 !== g && f.id === g && delete f.id;
      let h = a.external?.defs ?? {};
      if (!a.external || a.sharedEmitDoneFor !== a.external)
        for (let b of a.seen.entries()) {
          let a = b[1];
          a.def && a.defId && (a.def.id === a.defId && delete a.def.id, aH(h, a.defId, a.def));
        }
      (a.external && (a.sharedEmitDoneFor = a.external),
        a.external ||
          (Object.keys(h).length > 0 &&
            ('draft-2020-12' === a.target ? (f.$defs = h) : (f.definitions = h))));
      try {
        let c = JSON.parse(JSON.stringify(f));
        return (
          Object.defineProperty(c, '~standard', {
            value: {
              ...b['~standard'],
              jsonSchema: { input: iP(b, 'input', a.processors), output: iP(b, 'output', a.processors) },
            },
            enumerable: !1,
            writable: !1,
          }),
          c
        );
      } catch (a) {
        throw Error('Error converting schema to JSON.');
      }
    }
    let iO =
        (a, b = {}) =>
        (c) => {
          let d = iE({ ...c, processors: b });
          return (iG(a, d), iI(d, a), iN(d, a));
        },
      iP =
        (a, b, c = {}) =>
        (d) => {
          let { libraryOptions: f, target: g } = d ?? {},
            h = iE({ ...(f ?? {}), target: g, io: b, processors: c });
          return (iG(a, h), iI(h, a), iN(h, a));
        };
    (a.s(
      [
        'createStandardJSONSchemaMethod',
        0,
        iP,
        'createToJSONSchemaMethod',
        0,
        iO,
        'extractDefs',
        0,
        iI,
        'finalize',
        0,
        iN,
        'handleUnrepresentable',
        0,
        iF,
        'initializeContext',
        0,
        iE,
        'process',
        0,
        iG,
        'processSchema',
        0,
        iG,
      ],
      3077,
    ),
      a.i(3077));
    let iQ = (a, b, c) => {
        (void 0 === a[b] || c > a[b]) && (a[b] = c);
      },
      iR = (a, b, c) => {
        (void 0 === a[b] || c < a[b]) && (a[b] = c);
      },
      iS = (a, b) => {
        (iQ(a, 'minimum', b), iR(a, 'maximum', b));
      },
      iT = (a, b) => {
        (a.multipleOf ?? (a.multipleOf = []), a.multipleOf.includes(b) || a.multipleOf.push(b));
      },
      iU = (a, b) => {
        (a.patterns ?? (a.patterns = new Set()), a.patterns.add(b));
      },
      iV = (a, b) => {
        a.mime = a.mime ? a.mime.filter((a) => b.includes(a)) : [...b];
      },
      iW = (a, b) => {
        ((a.format = b), b.includes('int') && (a.isInt = !0));
      },
      iX = (a, b) => iQ(a, 'minimum', b.minimum),
      iY = (a, b) => iR(a, 'maximum', b.maximum),
      iZ = (a) => (b, c) => {
        iW(b, c.format);
        let [d, f] = a[c.format];
        (iQ(b, 'minimum', d), iR(b, 'maximum', f));
      },
      i$ = {
        greater_than: (a, b) => iQ(a, b.inclusive ? 'minimum' : 'exclusiveMinimum', b.value),
        less_than: (a, b) => iR(a, b.inclusive ? 'maximum' : 'exclusiveMaximum', b.value),
        multiple_of: (a, b) => iT(a, b.value),
        number_format: iZ(a7),
        bigint_format: iZ(a8),
        min_length: iX,
        max_length: iY,
        length_equals: (a, b) => iS(a, b.length),
        min_size: iX,
        max_size: iY,
        size_equals: (a, b) => iS(a, b.size),
        string_format: (a, b) => {
          (iW(a, b.format),
            b.pattern && iU(a, b.pattern),
            ('base64' === b.format || 'base64url' === b.format) && (a.contentEncoding = b.format),
            (b.local || -1 === b.precision) && (a.laxFormat = !0));
        },
        mime_type: (a, b) => iV(a, b.mime),
      };
    function i_(a) {
      let b = {},
        c = a._zod.def;
      for (let d of a._zod.traits.has('$ZodCheck') ? [a, ...(c.checks ?? [])] : (c.checks ?? []))
        i$[d._zod.def.check]?.(b, d._zod.def);
      let d = a._zod.bag;
      for (let a of (void 0 !== d.minimum && iQ(b, 'minimum', d.minimum),
      void 0 !== d.exclusiveMinimum && iQ(b, 'exclusiveMinimum', d.exclusiveMinimum),
      void 0 !== d.maximum && iR(b, 'maximum', d.maximum),
      void 0 !== d.exclusiveMaximum && iR(b, 'exclusiveMaximum', d.exclusiveMaximum),
      void 0 !== d.multipleOf && iT(b, d.multipleOf),
      void 0 !== d.format && (b.format ?? (b.format = d.format), d.format.includes('int') && (b.isInt = !0)),
      d.mime && iV(b, d.mime),
      d.patterns ?? []))
        iU(b, a);
      return b;
    }
    let i0 = { guid: 'uuid', url: 'uri', datetime: 'date-time', json_string: 'json-string', regex: '' },
      i1 = new Map([
        [ev, cT],
        [ex, cU],
      ]),
      i2 = (a) => i1.get(a) ?? a,
      i3 = (a, b, c, d) => {
        c.type = 'string';
        let { minimum: f, maximum: g, format: h, patterns: i, contentEncoding: j, laxFormat: k } = i_(a);
        if (
          ('number' == typeof f && (c.minLength = f),
          'number' == typeof g && (c.maxLength = g),
          h &&
            ((c.format = i0[h] ?? h),
            '' === c.format && delete c.format,
            ('time' === h || k) && delete c.format),
          j && (c.contentEncoding = j),
          i && i.size > 0)
        ) {
          let a = [...i].map(i2);
          1 === a.length
            ? (c.pattern = a[0].source)
            : a.length > 1 &&
              (c.allOf = [
                ...a.map((a) => ({
                  ...('draft-07' === b.target || 'draft-04' === b.target || 'openapi-3.0' === b.target
                    ? { type: 'string' }
                    : {}),
                  pattern: a.source,
                })),
              ]);
        }
      },
      i4 = (a, b, c, d) => {
        let {
          minimum: f,
          maximum: g,
          multipleOf: h,
          exclusiveMaximum: i,
          exclusiveMinimum: j,
          isInt: k,
        } = i_(a);
        c.type = k ? 'integer' : 'number';
        let l = 'number' == typeof j && j >= (f ?? -1 / 0),
          m = 'number' == typeof i && i <= (g ?? 1 / 0),
          n = 'draft-04' === b.target || 'openapi-3.0' === b.target;
        if (
          (l
            ? n
              ? ((c.minimum = j), (c.exclusiveMinimum = !0))
              : (c.exclusiveMinimum = j)
            : 'number' == typeof f && (c.minimum = f),
          m
            ? n
              ? ((c.maximum = i), (c.exclusiveMaximum = !0))
              : (c.exclusiveMaximum = i)
            : 'number' == typeof g && (c.maximum = g),
          h)
        ) {
          let f = new Set();
          for (let g of h)
            Number.isFinite(g) && 0 !== g
              ? f.add(Math.abs(g))
              : iF(a, b, c, d, `A multipleOf divisor of ${g} cannot be represented in JSON Schema`);
          let [g, ...i] = f;
          (void 0 !== g && (c.multipleOf = g),
            i.length && (c.allOf = [...(c.allOf ?? []), ...i.map((a) => ({ multipleOf: a }))]));
        }
      },
      i5 = (a, b, c, d) => {
        c.type = 'boolean';
      },
      i6 = (a, b, c, d) => {
        iF(a, b, c, d, 'BigInt cannot be represented in JSON Schema');
      },
      i7 = (a, b, c, d) => {
        iF(a, b, c, d, 'Symbols cannot be represented in JSON Schema');
      },
      i8 = (a, b, c, d) => {
        'openapi-3.0' === b.target
          ? ((c.type = 'string'), (c.nullable = !0), (c.enum = [null]))
          : (c.type = 'null');
      },
      i9 = (a, b, c, d) => {
        iF(a, b, c, d, 'Undefined cannot be represented in JSON Schema');
      },
      ja = (a, b, c, d) => {
        iF(a, b, c, d, 'Void cannot be represented in JSON Schema');
      },
      jb = (a, b, c, d) => {
        c.not = {};
      },
      jc = (a, b, c, d) => {},
      jd = (a, b, c, d) => {},
      je = (a, b, c, d) => {
        iF(a, b, c, d, 'Date cannot be represented in JSON Schema');
      },
      jf = (a, b, c, d) => {
        let f = aw(a._zod.def.entries);
        if (0 === f.length) {
          c.not = {};
          return;
        }
        (f.every((a) => 'number' == typeof a) && (c.type = 'number'),
          f.every((a) => 'string' == typeof a) && (c.type = 'string'),
          (c.enum = f));
      },
      jg = (a, b, c, d) => {
        let f = a._zod.def;
        if (0 === f.values.length) {
          c.not = {};
          return;
        }
        let g = [];
        for (let h of f.values)
          if (void 0 === h) {
            if (iF(a, b, c, d, 'Literal `undefined` cannot be represented in JSON Schema')) return;
          } else if ('bigint' == typeof h) {
            if (iF(a, b, c, d, 'BigInt literals cannot be represented in JSON Schema')) return;
            g.push(Number(h));
          } else g.push(h);
        if (0 === g.length);
        else if (1 === g.length) {
          let a = g[0];
          ((c.type = null === a ? 'null' : typeof a),
            'draft-04' === b.target || 'openapi-3.0' === b.target ? (c.enum = [a]) : (c.const = a));
        } else
          (g.every((a) => 'number' == typeof a) && (c.type = 'number'),
            g.every((a) => 'string' == typeof a) && (c.type = 'string'),
            g.every((a) => 'boolean' == typeof a) && (c.type = 'boolean'),
            g.every((a) => null === a) && (c.type = 'null'),
            (c.enum = g));
      },
      jh = (a, b, c, d) => {
        iF(a, b, c, d, 'NaN cannot be represented in JSON Schema');
      },
      ji = (a, b, c, d) => {
        let f = a._zod.pattern;
        if (!f) throw Error('Pattern not found in template literal');
        ((c.type = 'string'), (c.pattern = f.source));
      },
      jj = (a, b, c, d) => {
        ((c.type = 'string'), (c.format = 'binary'), (c.contentEncoding = 'binary'));
        let { minimum: f, maximum: g, mime: h } = i_(a);
        (void 0 !== f && (c.minLength = f),
          void 0 !== g && (c.maxLength = g),
          h &&
            (0 === h.length
              ? (c.not = {})
              : 1 === h.length
                ? (c.contentMediaType = h[0])
                : (c.anyOf = h.map((a) => ({ contentMediaType: a })))));
      },
      jk = (a, b, c, d) => {
        c.type = 'boolean';
      },
      jl = (a, b, c, d) => {
        iF(a, b, c, d, 'Custom types cannot be represented in JSON Schema');
      },
      jm = (a, b, c, d) => {
        iF(a, b, c, d, 'Function types cannot be represented in JSON Schema');
      },
      jn = (a, b, c, d) => {
        iF(a, b, c, d, 'Transforms cannot be represented in JSON Schema');
      },
      jo = (a, b, c, d) => {
        iF(a, b, c, d, 'Map cannot be represented in JSON Schema');
      },
      jp = (a, b, c, d) => {
        iF(a, b, c, d, 'Set cannot be represented in JSON Schema');
      },
      jq = (a, b, c, d) => {
        let f = a._zod.def,
          { minimum: g, maximum: h } = i_(a);
        ('number' == typeof g && (c.minItems = g),
          'number' == typeof h && (c.maxItems = h),
          (c.type = 'array'),
          (c.items = iG(f.element, b, { ...d, path: [...d.path, 'items'] })));
      };
    function jr(a) {
      let b = a._zod.def;
      return 'pipe' === b.type && b.in._zod.traits.has('$ZodTransform')
        ? jr(b.out)
        : 'catch' === b.type
          ? jr(b.innerType)
          : a._zod.optin;
    }
    let js = (a, b, c, d) => {
        let f = a._zod.def,
          g = f.shape;
        if (
          Object.getOwnPropertySymbols(g).length &&
          iF(a, b, c, d, 'Symbol keys cannot be represented in JSON Schema')
        )
          return;
        for (let a in ((c.type = 'object'), (c.properties = {}), g))
          aH(c.properties, a, iG(g[a], b, { ...d, path: [...d.path, 'properties', a] }));
        let h = [];
        for (let a of Object.keys(g)) {
          let c = f.shape[a];
          ('input' === b.io ? void 0 === jr(c) : void 0 === c._zod.optout) && h.push(a);
        }
        (h.length > 0 && (c.required = h),
          f.catchall?._zod.def.type === 'never'
            ? (c.additionalProperties = !1)
            : f.catchall
              ? f.catchall &&
                (c.additionalProperties = iG(f.catchall, b, {
                  ...d,
                  path: [...d.path, 'additionalProperties'],
                }))
              : 'output' === b.io && (c.additionalProperties = !1));
      },
      jt = (a, b, c, d) => {
        let f = a._zod.def,
          g = !1 === f.inclusive,
          h = f.options.map((a, c) => iG(a, b, { ...d, path: [...d.path, g ? 'oneOf' : 'anyOf', c] }));
        g ? (c.oneOf = h) : (c.anyOf = h);
      },
      ju = (a, b, c, d) => {
        let f = a._zod.def,
          g = iG(f.left, b, { ...d, path: [...d.path, 'allOf', 0] }),
          h = iG(f.right, b, { ...d, path: [...d.path, 'allOf', 1] }),
          i = (a) => 'allOf' in a && 1 === Object.keys(a).length,
          j = [...(i(g) ? g.allOf : [g]), ...(i(h) ? h.allOf : [h])];
        ((c.allOf = j), b.intersections.push(j));
      },
      jv = (a, b, c, d) => {
        let f = a._zod.def;
        c.type = 'array';
        let g = 'draft-2020-12' === b.target ? 'prefixItems' : 'items',
          h = 'draft-2020-12' === b.target || 'openapi-3.0' === b.target ? 'items' : 'additionalItems',
          i = f.items.map((a, c) => iG(a, b, { ...d, path: [...d.path, g, c] })),
          j = f.rest
            ? iG(f.rest, b, {
                ...d,
                path: [...d.path, h, ...('openapi-3.0' === b.target ? [f.items.length] : [])],
              })
            : null,
          k = f.items.length;
        for (; k > 0;) {
          let a = f.items[k - 1];
          if (!('input' === b.io ? void 0 !== jr(a) : 'optional' === a._zod.optout)) break;
          k--;
        }
        let l = f.items.length,
          m = !f.rest;
        ('draft-2020-12' === b.target
          ? ((c.prefixItems = i), m ? (c.items = !1) : j && (c.items = j))
          : 'openapi-3.0' === b.target
            ? ((c.items = { anyOf: i }), j && c.items.anyOf.push(j))
            : ((c.items = i), m ? (c.additionalItems = !1) : j && (c.additionalItems = j)),
          k > 0 && (c.minItems = k),
          m && (c.maxItems = l));
        let { minimum: n, maximum: o } = i_(a);
        ('number' == typeof n && (c.minItems = n), 'number' == typeof o && (c.maxItems = o));
      },
      jw = new WeakMap(),
      jx = (a, b, c, d) => {
        let f = a._zod.def;
        c.type = 'object';
        let g = f.keyType,
          h = i_(g).patterns;
        if ('loose' === f.mode && h && h.size > 0) {
          let a = iG(f.valueType, b, { ...d, path: [...d.path, 'patternProperties', '*'] });
          for (let b of ((c.patternProperties = {}), h)) aH(c.patternProperties, i2(b).source, a);
        } else {
          if ('draft-07' === b.target || 'draft-2020-12' === b.target) {
            c.propertyNames = iG(f.keyType, b, { ...d, path: [...d.path, 'propertyNames'] });
            let g = jw.get(b);
            (g ||
              ((g = []),
              jw.set(b, g),
              b.deferred.push(() =>
                (function (a) {
                  let b = new Map();
                  for (let c of a.seen.values()) c.def && !b.has(c.schema) && b.set(c.schema, c);
                  let c = new Map();
                  for (let d of jw.get(a) ?? []) {
                    let f = a.seen.get(d),
                      g = (f?.def ?? f?.schema)?.propertyNames;
                    if (!g || !0 === g || c.has(g)) continue;
                    let h = (function a(b, c, d) {
                      if (c.$ref) {
                        if (d.has(c)) return c;
                        d.add(c);
                        let f = b.get(c)?.def;
                        if (!f) return c;
                        let g = a(b, f, d);
                        return g === f ? c : g;
                      }
                      for (let f of ['anyOf', 'oneOf']) {
                        let g = c[f];
                        if (!Array.isArray(g)) continue;
                        let h = g.map((c) => a(b, c, d));
                        h.some((a, b) => a !== g[b]) && (c = { ...c, [f]: h });
                      }
                      let f = Array.isArray(c.type) ? c.type : [c.type],
                        g = !f.includes('string') && f.some((a) => 'number' === a || 'integer' === a),
                        h = c.enum ?? (void 0 !== c.const ? [c.const] : void 0);
                      if (!g && !h?.some((a) => 'number' == typeof a)) return c;
                      let {
                        minimum: i,
                        maximum: j,
                        exclusiveMinimum: k,
                        exclusiveMaximum: l,
                        multipleOf: m,
                        format: n,
                        id: o,
                        ...p
                      } = c;
                      return (
                        p.enum
                          ? (p.enum = p.enum.map((a) => ('number' == typeof a ? String(a) : a)))
                          : 'number' == typeof p.const && (p.const = String(p.const)),
                        g &&
                          ((p.type = 'string'), h || (p.pattern = (f.includes('number') ? c9 : c8).source)),
                        p
                      );
                    })(b, g, new Set());
                    h !== g && c.set(g, h);
                  }
                  if (c.size)
                    for (let b of a.seen.values())
                      for (let a of [b.schema, b.def]) {
                        let b = a && c.get(a.propertyNames);
                        b && (a.propertyNames = b);
                      }
                })(b),
              )),
              g.push(a));
          }
          c.additionalProperties = iG(f.valueType, b, { ...d, path: [...d.path, 'additionalProperties'] });
        }
        let i = g._zod.values,
          j = 'input' === b.io && void 0 !== jr(f.valueType);
        if (i && !f.partial && !j) {
          let a = [...i].filter((a) => 'string' == typeof a || 'number' == typeof a);
          a.length > 0 && (c.required = a.map(String));
        }
      },
      jy = (a, b, c, d) => {
        let f = a._zod.def,
          g = iG(f.innerType, b, d),
          h = b.seen.get(a);
        'openapi-3.0' === b.target
          ? ((h.ref = f.innerType), (c.nullable = !0))
          : (c.anyOf = [g, { type: 'null' }]);
      },
      jz = (a, b, c, d) => {
        let f = a._zod.def;
        (iG(f.innerType, b, d), (b.seen.get(a).ref = f.innerType));
      },
      jA = Symbol();
    function jB(a, b, c, d, f) {
      let g = !1,
        h = JSON.stringify(a, (a, b) => ('bigint' != typeof b ? b : ((g = !0), null)));
      return g ? (iF(b, c, d, f, 'BigInt defaults cannot be represented in JSON Schema'), jA) : JSON.parse(h);
    }
    let jC = (a, b, c, d) => {
        let f = a._zod.def;
        (iG(f.innerType, b, d), (b.seen.get(a).ref = f.innerType));
        let g = jB(f.defaultValue, a, b, c, d);
        g !== jA && (c.default = g);
      },
      jD = (a, b, c, d) => {
        let f = a._zod.def;
        if ((iG(f.innerType, b, d), (b.seen.get(a).ref = f.innerType), 'input' !== b.io)) return;
        let g = jB(f.defaultValue, a, b, c, d);
        g !== jA && (c._prefault = g);
      },
      jE = (a, b, c, d) => {
        let f,
          g = a._zod.def;
        (iG(g.innerType, b, d), (b.seen.get(a).ref = g.innerType));
        try {
          f = g.catchValue(void 0);
        } catch {
          iF(a, b, c, d, 'Dynamic catch values are not supported in JSON Schema');
          return;
        }
        c.default = f;
      },
      jF = (a, b, c, d) => {
        let f = a._zod.def,
          g = f.in._zod.traits.has('$ZodTransform'),
          h = 'input' === b.io ? (g ? f.out : f.in) : f.out;
        (iG(h, b, d), (b.seen.get(a).ref = h));
      },
      jG = (a, b, c, d) => {
        let f = a._zod.def;
        (iG(f.innerType, b, d), (b.seen.get(a).ref = f.innerType), (c.readOnly = !0));
      },
      jH = (a, b, c, d) => {
        let f = a._zod.def;
        (iG(f.innerType, b, d), (b.seen.get(a).ref = f.innerType));
      },
      jI = (a, b, c, d) => {
        let f = a._zod.def;
        (iG(f.innerType, b, d), (b.seen.get(a).ref = f.innerType));
      },
      jJ = (a, b, c, d) => {
        let f = a._zod.innerType;
        (iG(f, b, d), (b.seen.get(a).ref = f));
      },
      jK = {
        string: i3,
        number: i4,
        boolean: i5,
        bigint: i6,
        symbol: i7,
        null: i8,
        undefined: i9,
        void: ja,
        never: jb,
        any: jc,
        unknown: jd,
        date: je,
        enum: jf,
        literal: jg,
        nan: jh,
        template_literal: ji,
        file: jj,
        success: jk,
        custom: jl,
        function: jm,
        transform: jn,
        map: jo,
        set: jp,
        array: jq,
        object: js,
        union: jt,
        intersection: ju,
        tuple: jv,
        record: jx,
        nullable: jy,
        nonoptional: jz,
        default: jC,
        prefault: jD,
        catch: jE,
        pipe: jF,
        readonly: jG,
        promise: jH,
        optional: jI,
        lazy: jJ,
      };
    function jL(a, b) {
      if ('_idmap' in a) {
        let c = iE({ ...b, processors: jK }),
          d = {};
        for (let b of a._idmap.entries()) {
          let [a, d] = b;
          iG(d, c);
        }
        let f = {};
        for (let g of ((c.external = { registry: a, uri: b?.uri, defs: d }), a._idmap.entries())) {
          let [a, b] = g;
          (iI(c, b), aH(f, a, iN(c, b)));
        }
        return (
          Object.keys(d).length > 0 &&
            (f.__shared = { ['draft-2020-12' === c.target ? '$defs' : 'definitions']: d }),
          { schemas: f }
        );
      }
      let c = iE({ ...b, processors: jK });
      return (iG(a, c), iI(c, a), iN(c, a));
    }
    a.s([], 3569);
    var jM = a.i(3569);
    a.s(
      [
        '$ZodAny',
        0,
        eR,
        '$ZodArray',
        0,
        eX,
        '$ZodAsyncError',
        0,
        bR,
        '$ZodBase64',
        0,
        ew,
        '$ZodBase64URL',
        0,
        ez,
        '$ZodBigInt',
        0,
        eM,
        '$ZodBigIntFormat',
        0,
        eN,
        '$ZodBoolean',
        0,
        eL,
        '$ZodCIDRv4',
        0,
        er,
        '$ZodCIDRv6',
        0,
        et,
        '$ZodCUID',
        0,
        ed,
        '$ZodCUID2',
        0,
        ee,
        '$ZodCatch',
        0,
        fA,
        '$ZodCheck',
        0,
        dt,
        '$ZodCheckBigIntFormat',
        0,
        dB,
        '$ZodCheckEndsWith',
        0,
        dO,
        '$ZodCheckGreaterThan',
        0,
        dy,
        '$ZodCheckIncludes',
        0,
        dM,
        '$ZodCheckLengthEquals',
        0,
        dH,
        '$ZodCheckLessThan',
        0,
        dx,
        '$ZodCheckLowerCase',
        0,
        dK,
        '$ZodCheckMaxLength',
        0,
        dF,
        '$ZodCheckMaxSize',
        0,
        dC,
        '$ZodCheckMimeType',
        0,
        dS,
        '$ZodCheckMinLength',
        0,
        dG,
        '$ZodCheckMinSize',
        0,
        dD,
        '$ZodCheckMultipleOf',
        0,
        dz,
        '$ZodCheckNumberFormat',
        0,
        dA,
        '$ZodCheckOverwrite',
        0,
        dT,
        '$ZodCheckProperties',
        0,
        dR,
        '$ZodCheckProperty',
        0,
        dQ,
        '$ZodCheckRegex',
        0,
        dJ,
        '$ZodCheckSizeEquals',
        0,
        dE,
        '$ZodCheckStartsWith',
        0,
        dN,
        '$ZodCheckStringFormat',
        0,
        dI,
        '$ZodCheckUpperCase',
        0,
        dL,
        '$ZodCodec',
        0,
        fE,
        '$ZodCreditCard',
        0,
        eD,
        '$ZodCustom',
        0,
        fO,
        '$ZodCustomStringFormat',
        0,
        eI,
        '$ZodCyclicError',
        0,
        fQ,
        '$ZodDate',
        0,
        eV,
        '$ZodDefault',
        0,
        ft,
        '$ZodDiscriminatedUnion',
        0,
        e8,
        '$ZodE164',
        0,
        eA,
        '$ZodEmail',
        0,
        d2,
        '$ZodEmoji',
        0,
        eb,
        '$ZodEncodeError',
        0,
        bS,
        '$ZodEnum',
        0,
        fl,
        '$ZodError',
        0,
        bZ,
        '$ZodExactOptional',
        0,
        fr,
        '$ZodFile',
        0,
        fn,
        '$ZodFunction',
        0,
        fL,
        '$ZodGUID',
        0,
        d0,
        '$ZodIBAN',
        0,
        eF,
        '$ZodIPv4',
        0,
        em,
        '$ZodIPv6',
        0,
        ep,
        '$ZodISODate',
        0,
        ej,
        '$ZodISODateTime',
        0,
        ei,
        '$ZodISODuration',
        0,
        el,
        '$ZodISOTime',
        0,
        ek,
        '$ZodIntersection',
        0,
        e9,
        '$ZodJWT',
        0,
        eH,
        '$ZodKSUID',
        0,
        eh,
        '$ZodLazy',
        0,
        fN,
        '$ZodLiteral',
        0,
        fm,
        '$ZodMAC',
        0,
        eq,
        '$ZodMap',
        0,
        fh,
        '$ZodNaN',
        0,
        fB,
        '$ZodNanoID',
        0,
        ec,
        '$ZodNever',
        0,
        eT,
        '$ZodNonOptional',
        0,
        fw,
        '$ZodNull',
        0,
        eQ,
        '$ZodNullable',
        0,
        fs,
        '$ZodNumber',
        0,
        eJ,
        '$ZodNumberFormat',
        0,
        eK,
        '$ZodObject',
        0,
        e0,
        '$ZodObjectJIT',
        0,
        e1,
        '$ZodOptional',
        0,
        fq,
        '$ZodPipe',
        0,
        fC,
        '$ZodPrefault',
        0,
        fv,
        '$ZodPreprocess',
        0,
        fH,
        '$ZodPromise',
        0,
        fM,
        '$ZodReadonly',
        0,
        fI,
        '$ZodRealError',
        0,
        b$,
        '$ZodRecord',
        0,
        fg,
        '$ZodRegistry',
        0,
        ge,
        '$ZodSet',
        0,
        fj,
        '$ZodString',
        0,
        d$,
        '$ZodStringFormat',
        0,
        d_,
        '$ZodSuccess',
        0,
        fy,
        '$ZodSymbol',
        0,
        eO,
        '$ZodTemplateLiteral',
        0,
        fK,
        '$ZodTransform',
        0,
        fo,
        '$ZodTuple',
        0,
        fc,
        '$ZodType',
        0,
        dW,
        '$ZodULID',
        0,
        ef,
        '$ZodURL',
        0,
        ea,
        '$ZodUUID',
        0,
        d1,
        '$ZodUndefined',
        0,
        eP,
        '$ZodUnion',
        0,
        e3,
        '$ZodUnknown',
        0,
        eS,
        '$ZodVoid',
        0,
        eU,
        '$ZodXID',
        0,
        eg,
        '$ZodXor',
        0,
        e5,
        '$brand',
        0,
        bQ,
        '$constructor',
        0,
        bP,
        '$input',
        0,
        gd,
        '$output',
        0,
        gc,
        'Doc',
        0,
        dU,
        'INVALID',
        0,
        gh,
        'JSONSchema',
        0,
        jM,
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
          set counter(a) {
            this.ctx.counter = a;
          }
          get seen() {
            return this.ctx.seen;
          }
          constructor(a) {
            let b = a?.target ?? 'draft-2020-12';
            ('draft-4' === b && (b = 'draft-04'),
              'draft-7' === b && (b = 'draft-07'),
              (this.ctx = iE({
                processors: jK,
                target: b,
                ...(a?.metadata && { metadata: a.metadata }),
                ...(a?.unrepresentable && { unrepresentable: a.unrepresentable }),
                ...(a?.override && { override: a.override }),
                ...(a?.io && { io: a.io }),
              })));
          }
          process(a, b = { path: [], schemaPath: [] }) {
            return iG(a, this.ctx, b);
          }
          emit(a, b) {
            (b &&
              (b.cycles && (this.ctx.cycles = b.cycles),
              b.reused && (this.ctx.reused = b.reused),
              b.external && (this.ctx.external = b.external)),
              (this.ctx.sharedDefsExtractedFor = void 0),
              (this.ctx.sharedEmitDoneFor = void 0),
              iI(this.ctx, a));
            let { '~standard': c, ...d } = iN(this.ctx, a);
            return d;
          }
        },
        'NEVER',
        0,
        bM,
        'TimePrecision',
        0,
        ha,
        'URL_BAD_FORMAT',
        0,
        1,
        'URL_UNPARSEABLE',
        0,
        2,
        'ZodCompileAsyncError',
        0,
        gj,
        'ZodCompileUnsupportedError',
        0,
        gk,
        '_any',
        0,
        hv,
        '_array',
        0,
        h4,
        '_base64',
        0,
        g4,
        '_base64url',
        0,
        g5,
        '_bigint',
        0,
        ho,
        '_boolean',
        0,
        hm,
        '_catch',
        0,
        ip,
        '_check',
        0,
        iy,
        '_cidrv4',
        0,
        g2,
        '_cidrv6',
        0,
        g3,
        '_coercedBigint',
        0,
        hp,
        '_coercedBoolean',
        0,
        hn,
        '_coercedDate',
        0,
        hA,
        '_coercedNumber',
        0,
        hg,
        '_coercedString',
        0,
        gM,
        '_creditCard',
        0,
        g7,
        '_cuid',
        0,
        gW,
        '_cuid2',
        0,
        gX,
        '_custom',
        0,
        iv,
        '_date',
        0,
        hz,
        '_decode',
        0,
        ck,
        '_decodeAsync',
        0,
        co,
        '_default',
        0,
        il,
        '_discriminatedUnion',
        0,
        h7,
        '_e164',
        0,
        g6,
        '_email',
        0,
        gN,
        '_emoji',
        0,
        gU,
        '_encode',
        0,
        ci,
        '_encodeAsync',
        0,
        cm,
        '_endsWith',
        0,
        hW,
        '_enum',
        0,
        id,
        '_file',
        0,
        ih,
        '_float32',
        0,
        hi,
        '_float64',
        0,
        hj,
        '_gt',
        0,
        hE,
        '_gte',
        0,
        hF,
        '_guid',
        0,
        gO,
        '_iban',
        0,
        g8,
        '_includes',
        0,
        hU,
        '_int',
        0,
        hh,
        '_int32',
        0,
        hk,
        '_int64',
        0,
        hq,
        '_intersection',
        0,
        h8,
        '_ipv4',
        0,
        g_,
        '_ipv6',
        0,
        g0,
        '_isoDate',
        0,
        hc,
        '_isoDateTime',
        0,
        hb,
        '_isoDuration',
        0,
        he,
        '_isoTime',
        0,
        hd,
        '_jwt',
        0,
        g9,
        '_ksuid',
        0,
        g$,
        '_lazy',
        0,
        it,
        '_length',
        0,
        hQ,
        '_literal',
        0,
        ig,
        '_lowercase',
        0,
        hS,
        '_lt',
        0,
        hC,
        '_lte',
        0,
        hD,
        '_mac',
        0,
        g1,
        '_map',
        0,
        ib,
        '_max',
        0,
        hD,
        '_maxLength',
        0,
        hO,
        '_maxSize',
        0,
        hL,
        '_mime',
        0,
        hZ,
        '_min',
        0,
        hF,
        '_minLength',
        0,
        hP,
        '_minSize',
        0,
        hM,
        '_multipleOf',
        0,
        hK,
        '_nan',
        0,
        hB,
        '_nanoid',
        0,
        gV,
        '_nativeEnum',
        0,
        ie,
        '_negative',
        0,
        hH,
        '_never',
        0,
        hx,
        '_nonnegative',
        0,
        hJ,
        '_nonoptional',
        0,
        im,
        '_nonpositive',
        0,
        hI,
        '_normalize',
        0,
        h_,
        '_null',
        0,
        hu,
        '_nullable',
        0,
        ik,
        '_number',
        0,
        hf,
        '_optional',
        0,
        ij,
        '_overwrite',
        0,
        h$,
        '_parse',
        0,
        b5,
        '_parseAsync',
        0,
        b7,
        '_pipe',
        0,
        iq,
        '_positive',
        0,
        hG,
        '_promise',
        0,
        iu,
        '_properties',
        0,
        hY,
        '_property',
        0,
        hX,
        '_readonly',
        0,
        ir,
        '_record',
        0,
        ia,
        '_refine',
        0,
        iw,
        '_regex',
        0,
        hR,
        '_safeDecode',
        0,
        cs,
        '_safeDecodeAsync',
        0,
        cw,
        '_safeEncode',
        0,
        cq,
        '_safeEncodeAsync',
        0,
        cu,
        '_safeParse',
        0,
        b9,
        '_safeParseAsync',
        0,
        cc,
        '_set',
        0,
        ic,
        '_size',
        0,
        hN,
        '_slugify',
        0,
        h3,
        '_startsWith',
        0,
        hV,
        '_string',
        0,
        gL,
        '_stringFormat',
        0,
        iC,
        '_stringbool',
        0,
        iB,
        '_success',
        0,
        io,
        '_superRefine',
        0,
        ix,
        '_symbol',
        0,
        hs,
        '_templateLiteral',
        0,
        is,
        '_toLowerCase',
        0,
        h1,
        '_toUpperCase',
        0,
        h2,
        '_transform',
        0,
        ii,
        '_trim',
        0,
        h0,
        '_tuple',
        0,
        h9,
        '_uint32',
        0,
        hl,
        '_uint64',
        0,
        hr,
        '_ulid',
        0,
        gY,
        '_undefined',
        0,
        ht,
        '_union',
        0,
        h5,
        '_unknown',
        0,
        hw,
        '_uppercase',
        0,
        hT,
        '_url',
        0,
        gT,
        '_uuid',
        0,
        gP,
        '_uuidv4',
        0,
        gQ,
        '_uuidv6',
        0,
        gR,
        '_uuidv7',
        0,
        gS,
        '_void',
        0,
        hy,
        '_xid',
        0,
        gZ,
        '_xor',
        0,
        h6,
        'base64Charset',
        0,
        ev,
        'base64urlCharset',
        0,
        ex,
        'canParseURL',
        0,
        d3,
        'clone',
        0,
        a2,
        'compile',
        0,
        gl,
        'compileFn',
        0,
        gn,
        'config',
        0,
        bU,
        'createStandardJSONSchemaMethod',
        0,
        iP,
        'createToJSONSchemaMethod',
        0,
        iO,
        'decode',
        0,
        cl,
        'decodeAsync',
        0,
        cp,
        'describe',
        0,
        iz,
        'encode',
        0,
        cj,
        'encodeAsync',
        0,
        cn,
        'extractDefs',
        0,
        iI,
        'finalize',
        0,
        iN,
        'flattenError',
        0,
        b_,
        'formatError',
        0,
        b0,
        'getDiscriminatedOption',
        0,
        e6,
        'globalConfig',
        0,
        bT,
        'globalRegistry',
        0,
        gg,
        'handleUnrepresentable',
        0,
        iF,
        'initializeContext',
        0,
        iE,
        'isBackEdge',
        0,
        f_,
        'isRecursiveSchema',
        0,
        fX,
        'isValidBase64',
        0,
        eu,
        'isValidBase64URL',
        0,
        ey,
        'isValidCIDRv6',
        0,
        es,
        'isValidCreditCard',
        0,
        eC,
        'isValidIBAN',
        0,
        eE,
        'isValidIPv6',
        0,
        eo,
        'isValidJWT',
        0,
        eG,
        'locales',
        0,
        gb,
        'memoizer',
        0,
        f$,
        'mergeValues',
        0,
        fa,
        'meta',
        0,
        iA,
        'parse',
        0,
        b6,
        'parseAsync',
        0,
        b8,
        'parseURLObject',
        0,
        d5,
        'prettifyError',
        0,
        b3,
        'process',
        0,
        iG,
        'processSchema',
        0,
        iG,
        'regexes',
        0,
        f1,
        'registry',
        0,
        gf,
        'safeDecode',
        0,
        ct,
        'safeDecodeAsync',
        0,
        cx,
        'safeEncode',
        0,
        cr,
        'safeEncodeAsync',
        0,
        cv,
        'safeParse',
        0,
        ca,
        'safeParseAsync',
        0,
        cd,
        'standardProps',
        0,
        dZ,
        'stripTabAndNewline',
        0,
        d7,
        'toDotPath',
        0,
        b2,
        'toJSONSchema',
        0,
        jL,
        'toZod',
        0,
        as,
        'treeifyError',
        0,
        b1,
        'urlHostnameOk',
        0,
        d8,
        'urlProtocolOk',
        0,
        d9,
        'util',
        0,
        f0,
        'validate',
        0,
        cg,
        'validateAsync',
        0,
        ch,
        'validateURL',
        0,
        d4,
        'version',
        0,
        dV,
        'withParser',
        0,
        gm,
      ],
      97796,
    );
    var jN = a.i(97796),
      jO = f1,
      jP = f0;
    let jQ = new WeakSet([Object.prototype, Error.prototype]);
    function jR(a, b, c) {
      Object.defineProperty(a, b, {
        configurable: !0,
        enumerable: !1,
        get() {
          let a = c(this);
          return (Object.defineProperty(this, b, { value: a, configurable: !0, writable: !0 }), a);
        },
        set(a) {
          Object.defineProperty(this, b, { value: a, configurable: !0, writable: !0 });
        },
      });
    }
    let jS = (a, b) => {
        (bZ.init(a, b), (a.name = 'ZodError'));
        let c = Object.getPrototypeOf(a);
        jQ.has(c) ||
          (jQ.add(c),
          jR(c, 'format', (a) => (b) => b0(a, b)),
          jR(c, 'flatten', (a) => (b) => b_(a, b)),
          jR(c, 'addIssue', (a) => (b) => {
            (a.issues.push(b), (a.message = JSON.stringify(a.issues, ay, 2)));
          }),
          jR(c, 'addIssues', (a) => (b) => {
            (a.issues.push(...b), (a.message = JSON.stringify(a.issues, ay, 2)));
          }),
          Object.defineProperty(c, 'isEmpty', {
            configurable: !0,
            enumerable: !1,
            get() {
              return 0 === this.issues.length;
            },
          }));
      },
      jT = bP('ZodError', jS),
      jU = bP('ZodError', jS, void 0, { Parent: Error });
    a.s(['ZodError', 0, jT, 'ZodRealError', 0, jU], 53741);
    let jV = b5(jU),
      jW = b7(jU),
      jX = b9(jU),
      jY = cc(jU),
      jZ = ci(jU),
      j$ = ck(jU),
      j_ = cm(jU),
      j0 = co(jU),
      j1 = cq(jU),
      j2 = cs(jU),
      j3 = cu(jU),
      j4 = cw(jU);
    function j5() {
      bT.memoizer || bU({ memoizer: f$() });
    }
    a.s(
      [
        'decode',
        0,
        j$,
        'decodeAsync',
        0,
        j0,
        'encode',
        0,
        jZ,
        'encodeAsync',
        0,
        j_,
        'parse',
        0,
        jV,
        'parseAsync',
        0,
        jW,
        'safeDecode',
        0,
        j2,
        'safeDecodeAsync',
        0,
        j4,
        'safeEncode',
        0,
        j1,
        'safeEncodeAsync',
        0,
        j3,
        'safeParse',
        0,
        jX,
        'safeParseAsync',
        0,
        jY,
      ],
      57186,
    );
    let j6 = bP(
        'ZodType',
        (a, b) => (bT.localeError || bU(f3()), dW.init(a, b), (a.def = b), (a.type = b.type), a),
        {
          check(...a) {
            let b = this.def;
            return this.clone(
              jP.mergeDefs(b, {
                checks: [
                  ...(b.checks ?? []),
                  ...a.map((a) =>
                    'function' == typeof a
                      ? { _zod: { check: a, def: { check: 'custom' }, onattach: [] } }
                      : a,
                  ),
                ],
              }),
              { parent: !0 },
            );
          },
          with(...a) {
            return this.check(...a);
          },
          clone(a, b) {
            return a2(this, a, b);
          },
          brand() {
            return this;
          },
          register(a, b) {
            return (a.add(this, b), this);
          },
          refine(a, b) {
            return this.check(mI(a, b));
          },
          superRefine(a, b) {
            return this.check(mJ(a, b));
          },
          overwrite(a) {
            return this.check(h$(a));
          },
          optional() {
            return l7(this);
          },
          exactOptional() {
            return l9(this);
          },
          nullable() {
            return mb(this);
          },
          nullish() {
            return l7(mb(this));
          },
          nonoptional(a) {
            return mi(this, a);
          },
          array() {
            return lB(this);
          },
          or(a) {
            return lI([this, a]);
          },
          and(a) {
            return lO(this, a);
          },
          transform(a) {
            return mq(this, l5(a));
          },
          default(a) {
            return me(this, a);
          },
          prefault(a) {
            return mg(this, a);
          },
          catch(a) {
            return mm(this, a);
          },
          pipe(a) {
            return mq(this, a);
          },
          readonly() {
            return mw(this);
          },
          describe(a) {
            let b = this.clone();
            return (gg.add(b, { description: a }), b);
          },
          meta(...a) {
            if (0 === a.length) return gg.get(this);
            let b = this.clone();
            return (gg.add(b, a[0]), b);
          },
          isOptional() {
            return this.safeParse(void 0).success;
          },
          isNullable() {
            return this.safeParse(null).success;
          },
          apply(a, ...b) {
            return 0 === b.length ? a(this) : a(this, ...b);
          },
          get '~standard'() {
            return jP.hide(this, '~standard', {
              ...dZ(this),
              jsonSchema: { input: iP(this, 'input'), output: iP(this, 'output') },
            });
          },
          set '~standard'(value) {
            jP.own(this, '~standard', value);
          },
          parse: function a(b, c) {
            return jV(this, b, c, { callee: a });
          },
          parseAsync: async function a(b, c) {
            return await jW(this, b, c, { callee: a });
          },
          safeParse(a, b) {
            return jX(this, a, b);
          },
          async safeParseAsync(a, b) {
            return jY(this, a, b);
          },
          get spa() {
            return this?.safeParseAsync;
          },
          set spa(value) {
            jP.own(this, 'spa', value);
          },
          validate(a, b) {
            return cg(this, a, b);
          },
          validateAsync(a, b) {
            return ch(this, a, b);
          },
          encode: function a(b, c) {
            return jZ(this, b, c, { callee: a });
          },
          decode: function a(b, c) {
            return j$(this, b, c, { callee: a });
          },
          encodeAsync: async function a(b, c) {
            return await j_(this, b, c, { callee: a });
          },
          decodeAsync: async function a(b, c) {
            return await j0(this, b, c, { callee: a });
          },
          safeEncode(a, b) {
            return j1(this, a, b);
          },
          safeDecode(a, b) {
            return j2(this, a, b);
          },
          async safeEncodeAsync(a, b) {
            return j3(this, a, b);
          },
          async safeDecodeAsync(a, b) {
            return j4(this, a, b);
          },
          toJSONSchema(a) {
            return iO(this, {})(a);
          },
          get description() {
            return gg.get(this)?.description;
          },
          get _def() {
            return this._zod.def;
          },
        },
      ),
      j7 = bP(
        '_ZodString',
        (a, b) => {
          (d$.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => i3(a, b, c, d)));
        },
        jP.derived(
          {
            format: (a) => i_(a).format ?? null,
            minLength: (a) => i_(a).minimum ?? null,
            maxLength: (a) => i_(a).maximum ?? null,
          },
          {
            regex(...a) {
              return this.check(hR(...a));
            },
            includes(...a) {
              return this.check(hU(...a));
            },
            startsWith(...a) {
              return this.check(hV(...a));
            },
            endsWith(...a) {
              return this.check(hW(...a));
            },
            min(...a) {
              return this.check(hP(...a));
            },
            max(...a) {
              return this.check(hO(...a));
            },
            length(...a) {
              return this.check(hQ(...a));
            },
            nonempty(...a) {
              return this.check(hP(1, ...a));
            },
            lowercase(a) {
              return this.check(hS(a));
            },
            uppercase(a) {
              return this.check(hT(a));
            },
            trim() {
              return this.check(h0());
            },
            normalize(...a) {
              return this.check(h_(...a));
            },
            toLowerCase() {
              return this.check(h1());
            },
            toUpperCase() {
              return this.check(h2());
            },
            slugify() {
              return this.check(h3());
            },
          },
        ),
      ),
      j8 = bP(
        'ZodString',
        (a, b) => {
          (d$.init(a, b), j7.init(a, b));
        },
        {
          email(a) {
            return this.check(gN(kf, a));
          },
          url(a) {
            return this.check(gT(ko, a));
          },
          jwt(a) {
            return this.check(g9(kZ, a));
          },
          emoji(a) {
            return this.check(gU(kr, a));
          },
          guid(a) {
            return this.check(gO(kh, a));
          },
          uuid(a) {
            return this.check(gP(kj, a));
          },
          uuidv4(a) {
            return this.check(gQ(kj, a));
          },
          uuidv6(a) {
            return this.check(gR(kj, a));
          },
          uuidv7(a) {
            return this.check(gS(kj, a));
          },
          nanoid(a) {
            return this.check(gV(kt, a));
          },
          cuid(a) {
            return this.check(gW(kv, a));
          },
          cuid2(a) {
            return this.check(gX(kx, a));
          },
          ulid(a) {
            return this.check(gY(kz, a));
          },
          base64(a) {
            return this.check(g4(kP, a));
          },
          base64url(a) {
            return this.check(g5(kR, a));
          },
          xid(a) {
            return this.check(gZ(kB, a));
          },
          ksuid(a) {
            return this.check(g$(kD, a));
          },
          ipv4(a) {
            return this.check(g_(kF, a));
          },
          ipv6(a) {
            return this.check(g0(kJ, a));
          },
          cidrv4(a) {
            return this.check(g2(kL, a));
          },
          cidrv6(a) {
            return this.check(g3(kN, a));
          },
          e164(a) {
            return this.check(g6(kT, a));
          },
          datetime(a) {
            return this.check(hb(kb, a));
          },
          date(a) {
            return this.check(hc(kc, a));
          },
          time(a) {
            return this.check(hd(kd, a));
          },
          duration(a) {
            return this.check(he(ke, a));
          },
        },
      );
    function j9(a) {
      return gL(j8, a);
    }
    let ka = bP('ZodStringFormat', (a, b) => {
        (d_.init(a, b), j7.init(a, b));
      }),
      kb = bP('ZodISODateTime', (a, b) => {
        (ei.init(a, b), ka.init(a, b));
      }),
      kc = bP('ZodISODate', (a, b) => {
        (ej.init(a, b), ka.init(a, b));
      }),
      kd = bP('ZodISOTime', (a, b) => {
        (ek.init(a, b), ka.init(a, b));
      }),
      ke = bP('ZodISODuration', (a, b) => {
        (el.init(a, b), ka.init(a, b));
      }),
      kf = bP('ZodEmail', (a, b) => {
        (d2.init(a, b), ka.init(a, b));
      });
    function kg(a) {
      return gN(kf, a);
    }
    let kh = bP('ZodGUID', (a, b) => {
      (d0.init(a, b), ka.init(a, b));
    });
    function ki(a) {
      return gO(kh, a);
    }
    let kj = bP('ZodUUID', (a, b) => {
      (d1.init(a, b), ka.init(a, b));
    });
    function kk(a) {
      return gP(kj, a);
    }
    function kl(a) {
      return gQ(kj, a);
    }
    function km(a) {
      return gR(kj, a);
    }
    function kn(a) {
      return gS(kj, a);
    }
    let ko = bP('ZodURL', (a, b) => {
      (ea.init(a, b), ka.init(a, b));
    });
    function kp(a) {
      return gT(ko, a);
    }
    function kq(a) {
      return gT(ko, { protocol: cX, hostname: cW, ...jP.normalizeParams(a) });
    }
    let kr = bP('ZodEmoji', (a, b) => {
      (eb.init(a, b), ka.init(a, b));
    });
    function ks(a) {
      return gU(kr, a);
    }
    let kt = bP('ZodNanoID', (a, b) => {
      (ec.init(a, b), ka.init(a, b));
    });
    function ku(a) {
      return gV(kt, a);
    }
    let kv = bP('ZodCUID', (a, b) => {
      (ed.init(a, b), ka.init(a, b));
    });
    function kw(a) {
      return gW(kv, a);
    }
    let kx = bP('ZodCUID2', (a, b) => {
      (ee.init(a, b), ka.init(a, b));
    });
    function ky(a) {
      return gX(kx, a);
    }
    let kz = bP('ZodULID', (a, b) => {
      (ef.init(a, b), ka.init(a, b));
    });
    function kA(a) {
      return gY(kz, a);
    }
    let kB = bP('ZodXID', (a, b) => {
      (eg.init(a, b), ka.init(a, b));
    });
    function kC(a) {
      return gZ(kB, a);
    }
    let kD = bP('ZodKSUID', (a, b) => {
      (eh.init(a, b), ka.init(a, b));
    });
    function kE(a) {
      return g$(kD, a);
    }
    let kF = bP('ZodIPv4', (a, b) => {
      (em.init(a, b), ka.init(a, b));
    });
    function kG(a) {
      return g_(kF, a);
    }
    let kH = bP('ZodMAC', (a, b) => {
      (eq.init(a, b), ka.init(a, b));
    });
    function kI(a) {
      return g1(kH, a);
    }
    let kJ = bP('ZodIPv6', (a, b) => {
      (ep.init(a, b), ka.init(a, b));
    });
    function kK(a) {
      return g0(kJ, a);
    }
    let kL = bP('ZodCIDRv4', (a, b) => {
      (er.init(a, b), ka.init(a, b));
    });
    function kM(a) {
      return g2(kL, a);
    }
    let kN = bP('ZodCIDRv6', (a, b) => {
      (et.init(a, b), ka.init(a, b));
    });
    function kO(a) {
      return g3(kN, a);
    }
    let kP = bP('ZodBase64', (a, b) => {
      (ew.init(a, b), ka.init(a, b));
    });
    function kQ(a) {
      return g4(kP, a);
    }
    let kR = bP('ZodBase64URL', (a, b) => {
      (ez.init(a, b), ka.init(a, b));
    });
    function kS(a) {
      return g5(kR, a);
    }
    let kT = bP('ZodE164', (a, b) => {
      (eA.init(a, b), ka.init(a, b));
    });
    function kU(a) {
      return g6(kT, a);
    }
    let kV = bP('ZodCreditCard', (a, b) => {
      (eD.init(a, b), ka.init(a, b));
    });
    function kW(a) {
      return g7(kV, a);
    }
    let kX = bP('ZodIBAN', (a, b) => {
      (eF.init(a, b), ka.init(a, b));
    });
    function kY(a) {
      return g8(kX, a);
    }
    let kZ = bP('ZodJWT', (a, b) => {
      (eH.init(a, b), ka.init(a, b));
    });
    function k$(a) {
      return g9(kZ, a);
    }
    let k_ = bP('ZodCustomStringFormat', (a, b) => {
      (eI.init(a, b), ka.init(a, b));
    });
    function k0(a, b, c = {}) {
      return iC(k_, a, b, c);
    }
    function k1(a) {
      return iC(k_, 'hostname', cV, a);
    }
    function k2(a) {
      return iC(k_, 'hex', df, a);
    }
    function k3(a) {
      return iC(k_, 'currency_code', c$, a);
    }
    function k4(a, b) {
      let c = b?.enc ?? 'hex',
        d = `${a}_${c}`,
        f = jO[d];
      if (!f) throw Error(`Unrecognized hash format: ${d}`);
      return iC(k_, d, f, b);
    }
    let k5 = bP(
      'ZodNumber',
      (a, b) => {
        (eJ.init(a, b),
          j6.init(a, b),
          (a._zod.processJSONSchema = (b, c, d) => i4(a, b, c, d)),
          (a.isFinite = !0));
      },
      jP.derived(
        {
          minValue: (a) => {
            let { minimum: b, exclusiveMinimum: c } = i_(a);
            return Math.max(b ?? -1 / 0, c ?? -1 / 0);
          },
          maxValue: (a) => {
            let { maximum: b, exclusiveMaximum: c } = i_(a);
            return Math.min(b ?? 1 / 0, c ?? 1 / 0);
          },
          isInt: (a) => {
            let { isInt: b, multipleOf: c } = i_(a);
            return !!b || !!c?.some(Number.isSafeInteger);
          },
          format: (a) => i_(a).format ?? null,
        },
        {
          gt(a, b) {
            return this.check(hE(a, b));
          },
          gte(a, b) {
            return this.check(hF(a, b));
          },
          min(a, b) {
            return this.check(hF(a, b));
          },
          lt(a, b) {
            return this.check(hC(a, b));
          },
          lte(a, b) {
            return this.check(hD(a, b));
          },
          max(a, b) {
            return this.check(hD(a, b));
          },
          int(a) {
            return this.check(k8(a));
          },
          safe(a) {
            return this.check(k8(a));
          },
          positive(a) {
            return this.check(hE(0, a));
          },
          nonnegative(a) {
            return this.check(hF(0, a));
          },
          negative(a) {
            return this.check(hC(0, a));
          },
          nonpositive(a) {
            return this.check(hD(0, a));
          },
          multipleOf(a, b) {
            return this.check(hK(a, b));
          },
          step(a, b) {
            return this.check(hK(a, b));
          },
          finite() {
            return this;
          },
        },
      ),
    );
    function k6(a) {
      return hf(k5, a);
    }
    let k7 = bP('ZodNumberFormat', (a, b) => {
      (eK.init(a, b), k5.init(a, b));
    });
    function k8(a) {
      return hh(k7, a);
    }
    function k9(a) {
      return hi(k7, a);
    }
    function la(a) {
      return hj(k7, a);
    }
    function lb(a) {
      return hk(k7, a);
    }
    function lc(a) {
      return hl(k7, a);
    }
    let ld = bP('ZodBoolean', (a, b) => {
      (eL.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => i5(a, b, c, d)));
    });
    function le(a) {
      return hm(ld, a);
    }
    let lf = bP(
      'ZodBigInt',
      (a, b) => {
        (eM.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => i6(a, b, c, d)));
      },
      jP.derived(
        {
          minValue: (a) => i_(a).minimum ?? null,
          maxValue: (a) => i_(a).maximum ?? null,
          format: (a) => i_(a).format ?? null,
        },
        {
          gte(a, b) {
            return this.check(hF(a, b));
          },
          min(a, b) {
            return this.check(hF(a, b));
          },
          gt(a, b) {
            return this.check(hE(a, b));
          },
          lt(a, b) {
            return this.check(hC(a, b));
          },
          lte(a, b) {
            return this.check(hD(a, b));
          },
          max(a, b) {
            return this.check(hD(a, b));
          },
          positive(a) {
            return this.check(hE(BigInt(0), a));
          },
          negative(a) {
            return this.check(hC(BigInt(0), a));
          },
          nonpositive(a) {
            return this.check(hD(BigInt(0), a));
          },
          nonnegative(a) {
            return this.check(hF(BigInt(0), a));
          },
          multipleOf(a, b) {
            return this.check(hK(a, b));
          },
        },
      ),
    );
    function lg(a) {
      return ho(lf, a);
    }
    let lh = bP('ZodBigIntFormat', (a, b) => {
      (eN.init(a, b), lf.init(a, b));
    });
    function li(a) {
      return hq(lh, a);
    }
    function lj(a) {
      return hr(lh, a);
    }
    let lk = bP('ZodSymbol', (a, b) => {
      (eO.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => i7(a, b, c, d)));
    });
    function ll(a) {
      return hs(lk, a);
    }
    let lm = bP('ZodUndefined', (a, b) => {
      (eP.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => i9(a, b, c, d)));
    });
    function ln(a) {
      return ht(lm, a);
    }
    let lo = bP('ZodNull', (a, b) => {
      (eQ.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => i8(a, b, c, d)));
    });
    function lp(a) {
      return hu(lo, a);
    }
    let lq = bP('ZodAny', (a, b) => {
      (eR.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => jc(a, b, c, d)));
    });
    function lr() {
      return hv(lq);
    }
    let ls = bP('ZodUnknown', (a, b) => {
      (eS.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => jd(a, b, c, d)));
    });
    function lt() {
      return hw(ls);
    }
    let lu = bP('ZodNever', (a, b) => {
      (eT.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => jb(a, b, c, d)));
    });
    function lv(a) {
      return hx(lu, a);
    }
    let lw = bP('ZodVoid', (a, b) => {
      (eU.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => ja(a, b, c, d)));
    });
    function lx(a) {
      return hy(lw, a);
    }
    let ly = bP(
      'ZodDate',
      (a, b) => {
        (eV.init(a, b),
          j6.init(a, b),
          (a._zod.processJSONSchema = (b, c, d) => je(a, b, c, d)),
          (a.min = (b, c) => a.check(hF(b, c))),
          (a.max = (b, c) => a.check(hD(b, c))));
      },
      jP.derived(
        {
          minDate: (a) => {
            let { minimum: b } = i_(a);
            return b ? new Date(b) : null;
          },
          maxDate: (a) => {
            let { maximum: b } = i_(a);
            return b ? new Date(b) : null;
          },
        },
        {},
      ),
    );
    function lz(a) {
      return hz(ly, a);
    }
    let lA = bP(
      'ZodArray',
      (a, b) => {
        (j5(),
          eX.init(a, b),
          j6.init(a, b),
          (a._zod.processJSONSchema = (b, c, d) => jq(a, b, c, d)),
          (a.element = b.element));
      },
      {
        min(a, b) {
          return this.check(hP(a, b));
        },
        nonempty(a) {
          return this.check(hP(1, a));
        },
        max(a, b) {
          return this.check(hO(a, b));
        },
        length(a, b) {
          return this.check(hQ(a, b));
        },
        unwrap() {
          return this.element;
        },
      },
    );
    function lB(a, b) {
      return h4(lA, a, b);
    }
    function lC(a) {
      return l$(Object.keys(a._zod.def.shape));
    }
    let lD = bP(
      'ZodObject',
      (a, b) => {
        (j5(),
          e1.init(a, b),
          j6.init(a, b),
          (a._zod.processJSONSchema = (b, c, d) => js(a, b, c, d)),
          jP.installLazyProp(a, 'shape', (a) => a._zod.def.shape, !1));
      },
      {
        keyof() {
          return l$(Object.keys(this._zod.def.shape));
        },
        catchall(a) {
          return this.clone(jP.mergeDefs(this._zod.def, { catchall: a }));
        },
        passthrough() {
          return this.clone(jP.mergeDefs(this._zod.def, { catchall: lt() }));
        },
        loose() {
          return this.clone(jP.mergeDefs(this._zod.def, { catchall: lt() }));
        },
        strict() {
          return this.clone(jP.mergeDefs(this._zod.def, { catchall: lv() }));
        },
        strip() {
          return this.clone(jP.mergeDefs(this._zod.def, { catchall: void 0 }));
        },
        extend(a) {
          return jP.extend(this, a);
        },
        safeExtend(a) {
          return jP.safeExtend(this, a);
        },
        merge(a) {
          return jP.merge(this, a);
        },
        pick(a) {
          return jP.pick(this, a);
        },
        omit(a) {
          return jP.omit(this, a);
        },
        partial(...a) {
          return jP.partial(l6, this, a[0]);
        },
        exactPartial(...a) {
          return jP.partial(l8, this, a[0], 'exactPartial');
        },
        required(...a) {
          return jP.required(mh, this, a[0]);
        },
      },
    );
    function lE(a, b) {
      return new lD({ type: 'object', shape: a ?? {}, ...jP.normalizeParams(b) });
    }
    function lF(a, b) {
      return new lD({ type: 'object', shape: a, catchall: lv(), ...jP.normalizeParams(b) });
    }
    function lG(a, b) {
      return new lD({ type: 'object', shape: a, catchall: lt(), ...jP.normalizeParams(b) });
    }
    let lH = bP('ZodUnion', (a, b) => {
      (e3.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jt(a, b, c, d)),
        (a.options = b.options));
    });
    function lI(a, b) {
      return new lH({ type: 'union', options: a, ...jP.normalizeParams(b) });
    }
    let lJ = bP('ZodXor', (a, b) => {
      (lH.init(a, b),
        e5.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jt(a, b, c, d)),
        (a.options = b.options));
    });
    function lK(a, b) {
      return new lJ({ type: 'union', options: a, inclusive: !1, ...jP.normalizeParams(b) });
    }
    let lL = bP('ZodDiscriminatedUnion', (a, b) => {
      (lH.init(a, b), e8.init(a, b));
    });
    function lM(a, b, c) {
      return new lL({ type: 'union', options: b, discriminator: a, ...jP.normalizeParams(c) });
    }
    let lN = bP('ZodIntersection', (a, b) => {
      (e9.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => ju(a, b, c, d)));
    });
    function lO(a, b) {
      return new lN({ type: 'intersection', left: a, right: b });
    }
    let lP = bP(
      'ZodTuple',
      (a, b) => {
        (j5(), fc.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => jv(a, b, c, d)));
      },
      {
        rest(a) {
          return this.clone({ ...this._zod.def, rest: a });
        },
        partial() {
          let a = this._zod.def;
          if (a.checks?.length)
            throw Error('.partial() cannot be used on tuple schemas containing refinements');
          return this.clone({ ...a, items: a.items.map((a) => new l6({ type: 'optional', innerType: a })) });
        },
      },
    );
    function lQ(a, b, c) {
      let d = b instanceof dW,
        f = d ? c : b;
      return new lP({ type: 'tuple', items: a, rest: d ? b : null, ...jP.normalizeParams(f) });
    }
    let lR = bP('ZodRecord', (a, b) => {
      (j5(),
        fg.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jx(a, b, c, d)),
        (a.keyType = b.keyType),
        (a.valueType = b.valueType));
    });
    function lS(a, b, c) {
      return new lR(
        b && b._zod
          ? { type: 'record', keyType: a, valueType: b, ...jP.normalizeParams(c) }
          : { type: 'record', keyType: j9(), valueType: a, ...jP.normalizeParams(b) },
      );
    }
    function lT(a, b, c) {
      return new lR({ type: 'record', keyType: a, valueType: b, ...jP.normalizeParams(c), partial: !0 });
    }
    function lU(a, b, c) {
      return new lR({ type: 'record', keyType: a, valueType: b, mode: 'loose', ...jP.normalizeParams(c) });
    }
    let lV = bP('ZodMap', (a, b) => {
      (j5(),
        fh.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jo(a, b, c, d)),
        (a.keyType = b.keyType),
        (a.valueType = b.valueType),
        (a.min = (...b) => a.check(hM(...b))),
        (a.nonempty = (b) => a.check(hM(1, b))),
        (a.max = (...b) => a.check(hL(...b))),
        (a.size = (...b) => a.check(hN(...b))));
    });
    function lW(a, b, c) {
      return new lV({ type: 'map', keyType: a, valueType: b, ...jP.normalizeParams(c) });
    }
    let lX = bP('ZodSet', (a, b) => {
      (j5(),
        fj.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jp(a, b, c, d)),
        (a.min = (...b) => a.check(hM(...b))),
        (a.nonempty = (b) => a.check(hM(1, b))),
        (a.max = (...b) => a.check(hL(...b))),
        (a.size = (...b) => a.check(hN(...b))));
    });
    function lY(a, b) {
      return new lX({ type: 'set', valueType: a, ...jP.normalizeParams(b) });
    }
    let lZ = bP('ZodEnum', (a, b) => {
      (fl.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jf(a, b, c, d)),
        (a.enum = b.entries),
        (a.options = [...a._zod.values]));
      let c = new Set(Object.keys(b.entries));
      ((a.extract = (a, d) => {
        let f = {};
        for (let d of a)
          if (c.has(d)) f[d] = b.entries[d];
          else throw Error(`Key ${d} not found in enum`);
        return new lZ({ ...b, checks: [], ...jP.normalizeParams(d), entries: f });
      }),
        (a.exclude = (a, d) => {
          let f = { ...b.entries };
          for (let b of a)
            if (c.has(b)) delete f[b];
            else throw Error(`Key ${b} not found in enum`);
          return new lZ({ ...b, checks: [], ...jP.normalizeParams(d), entries: f });
        }));
    });
    function l$(a, b) {
      return new lZ({
        type: 'enum',
        entries: Array.isArray(a) ? Object.fromEntries(a.map((a) => [a, a])) : a,
        ...jP.normalizeParams(b),
      });
    }
    function l_(a, b) {
      return new lZ({ type: 'enum', entries: a, ...jP.normalizeParams(b) });
    }
    let l0 = bP('ZodLiteral', (a, b) => {
      (fm.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jg(a, b, c, d)),
        (a.values = new Set(b.values)),
        Object.defineProperty(a, 'value', {
          get() {
            if (b.values.length > 1)
              throw Error('This schema contains multiple valid literal values. Use `.values` instead.');
            return b.values[0];
          },
        }));
    });
    function l1(a, b) {
      return new l0({ type: 'literal', values: Array.isArray(a) ? a : [a], ...jP.normalizeParams(b) });
    }
    let l2 = bP('ZodFile', (a, b) => {
      (fn.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jj(a, b, c, d)),
        (a.min = (b, c) => a.check(hM(b, c))),
        (a.max = (b, c) => a.check(hL(b, c))),
        (a.mime = (b, c) => a.check(hZ(Array.isArray(b) ? b : [b], c))));
    });
    function l3(a) {
      return ih(l2, a);
    }
    let l4 = bP('ZodTransform', (a, b) => {
      (j5(),
        fo.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jn(a, b, c, d)),
        (a._zod.parse = (c, d) => {
          if ('backward' === d.direction) throw new bS(a.constructor.name);
          c.addIssue = (d) => {
            'string' == typeof d
              ? c.issues.push(jP.issue(d, c.value, b))
              : (d.fatal && (d.continue = !1),
                d.code ?? (d.code = 'custom'),
                'input' in d || (d.input = c.value),
                d.inst ?? (d.inst = a),
                c.issues.push(jP.issue(d)));
          };
          let f = b.transform(c.value, c);
          return f instanceof Promise ? f.then((a) => ((c.value = a), c)) : ((c.value = f), c);
        }));
    });
    function l5(a) {
      return new l4({ type: 'transform', transform: a });
    }
    let l6 = bP('ZodOptional', (a, b) => {
      (fq.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jI(a, b, c, d)),
        (a.unwrap = () => a._zod.def.innerType));
    });
    function l7(a) {
      return new l6({ type: 'optional', innerType: a });
    }
    let l8 = bP('ZodExactOptional', (a, b) => {
      (fr.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jI(a, b, c, d)),
        (a.unwrap = () => a._zod.def.innerType));
    });
    function l9(a) {
      return new l8({ type: 'optional', innerType: a });
    }
    let ma = bP('ZodNullable', (a, b) => {
      (fs.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jy(a, b, c, d)),
        (a.unwrap = () => a._zod.def.innerType));
    });
    function mb(a) {
      return new ma({ type: 'nullable', innerType: a });
    }
    function mc(a) {
      return l7(mb(a));
    }
    let md = bP('ZodDefault', (a, b) => {
      (ft.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jC(a, b, c, d)),
        (a.unwrap = () => a._zod.def.innerType),
        (a.removeDefault = a.unwrap));
    });
    function me(a, b) {
      return new md({
        type: 'default',
        innerType: a,
        get defaultValue() {
          return 'function' == typeof b ? b() : jP.shallowClone(b);
        },
      });
    }
    let mf = bP('ZodPrefault', (a, b) => {
      (fv.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jD(a, b, c, d)),
        (a.unwrap = () => a._zod.def.innerType));
    });
    function mg(a, b) {
      return new mf({
        type: 'prefault',
        innerType: a,
        get defaultValue() {
          return 'function' == typeof b ? b() : jP.shallowClone(b);
        },
      });
    }
    let mh = bP('ZodNonOptional', (a, b) => {
      (fw.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jz(a, b, c, d)),
        (a.unwrap = () => a._zod.def.innerType));
    });
    function mi(a, b) {
      return new mh({ type: 'nonoptional', innerType: a, ...jP.normalizeParams(b) });
    }
    let mj = bP('ZodSuccess', (a, b) => {
      (fy.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jk(a, b, c, d)),
        (a.unwrap = () => a._zod.def.innerType));
    });
    function mk(a) {
      return new mj({ type: 'success', innerType: a });
    }
    let ml = bP('ZodCatch', (a, b) => {
      (fA.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jE(a, b, c, d)),
        (a.unwrap = () => a._zod.def.innerType),
        (a.removeCatch = a.unwrap));
    });
    function mm(a, b) {
      return new ml({
        type: 'catch',
        innerType: a,
        catchValue: 'function' == typeof b ? b : jP.constantCatch(b),
      });
    }
    let mn = bP('ZodNaN', (a, b) => {
      (fB.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => jh(a, b, c, d)));
    });
    function mo(a) {
      return hB(mn, a);
    }
    let mp = bP('ZodPipe', (a, b) => {
      (fC.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jF(a, b, c, d)),
        (a.in = b.in),
        (a.out = b.out));
    });
    function mq(a, b) {
      return new mp({ type: 'pipe', in: a, out: b });
    }
    let mr = bP('ZodCodec', (a, b) => {
      (mp.init(a, b), fE.init(a, b));
    });
    function ms(a, b, c) {
      return new mr({ type: 'pipe', in: a, out: b, transform: c.decode, reverseTransform: c.encode });
    }
    function mt(a) {
      let b = a._zod.def;
      return new mr({
        type: 'pipe',
        in: b.out,
        out: b.in,
        transform: b.reverseTransform,
        reverseTransform: b.transform,
      });
    }
    let mu = bP('ZodPreprocess', (a, b) => {
        (mp.init(a, b), fH.init(a, b));
      }),
      mv = bP('ZodReadonly', (a, b) => {
        (fI.init(a, b),
          j6.init(a, b),
          (a._zod.processJSONSchema = (b, c, d) => jG(a, b, c, d)),
          (a.unwrap = () => a._zod.def.innerType));
      });
    function mw(a) {
      return new mv({ type: 'readonly', innerType: a });
    }
    let mx = bP('ZodTemplateLiteral', (a, b) => {
      (fK.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => ji(a, b, c, d)));
    });
    function my(a, b) {
      return new mx({ type: 'template_literal', parts: a, ...jP.normalizeParams(b) });
    }
    let mz = bP('ZodLazy', (a, b) => {
      (fN.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jJ(a, b, c, d)),
        (a.unwrap = () => a._zod.def.getter()));
    });
    function mA(a) {
      return new mz({ type: 'lazy', getter: a });
    }
    let mB = bP('ZodPromise', (a, b) => {
      (fM.init(a, b),
        j6.init(a, b),
        (a._zod.processJSONSchema = (b, c, d) => jH(a, b, c, d)),
        (a.unwrap = () => a._zod.def.innerType));
    });
    function mC(a) {
      return new mB({ type: 'promise', innerType: a });
    }
    let mD = bP('ZodFunction', (a, b) => {
      (fL.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => jm(a, b, c, d)));
    });
    function mE(a) {
      return new mD({
        type: 'function',
        input: Array.isArray(a?.input) ? lQ(a?.input) : (a?.input ?? lB(lt())),
        output: a?.output ?? lt(),
      });
    }
    let mF = bP('ZodCustom', (a, b) => {
      (fO.init(a, b), j6.init(a, b), (a._zod.processJSONSchema = (b, c, d) => jl(a, b, c, d)));
    });
    function mG(a) {
      let b = new dt({ check: 'custom' });
      return ((b._zod.check = a), b);
    }
    function mH(a, b) {
      return iv(mF, a ?? (() => !0), b);
    }
    function mI(a, b = {}) {
      return iw(mF, a, b);
    }
    function mJ(a, b) {
      return ix(a, b);
    }
    let mK = bP(
      'ZodInstanceOf',
      (a, b) => {
        mF.init(a, b);
      },
      {
        properties(a, b) {
          return this.check(hY(a, b));
        },
      },
    );
    function mL(a, b = {}) {
      let c = new mK({
        type: 'custom',
        check: 'custom',
        fn: (b) => b instanceof a,
        abort: !0,
        ...jP.normalizeParams(b),
      });
      return (
        (c._zod.bag.Class = a),
        (c._zod.check = (b) => {
          b.value instanceof a ||
            b.issues.push({
              code: 'invalid_type',
              expected: a.name,
              input: b.value,
              inst: c,
              path: [...(c._zod.def.path ?? [])],
            });
        }),
        c
      );
    }
    let mM = (...a) => iB({ Codec: mr, Boolean: ld, String: j8 }, ...a);
    function mN(a) {
      let b = mA(() => lI([j9(a), k6(), le(), lp(), lB(b), lS(j9(), b)]));
      return b;
    }
    function mO(a, b) {
      return new mu({ type: 'pipe', in: l5(a), out: b });
    }
    a.s(
      [
        'ZodAny',
        0,
        lq,
        'ZodArray',
        0,
        lA,
        'ZodBase64',
        0,
        kP,
        'ZodBase64URL',
        0,
        kR,
        'ZodBigInt',
        0,
        lf,
        'ZodBigIntFormat',
        0,
        lh,
        'ZodBoolean',
        0,
        ld,
        'ZodCIDRv4',
        0,
        kL,
        'ZodCIDRv6',
        0,
        kN,
        'ZodCUID',
        0,
        kv,
        'ZodCUID2',
        0,
        kx,
        'ZodCatch',
        0,
        ml,
        'ZodCodec',
        0,
        mr,
        'ZodCreditCard',
        0,
        kV,
        'ZodCustom',
        0,
        mF,
        'ZodCustomStringFormat',
        0,
        k_,
        'ZodDate',
        0,
        ly,
        'ZodDefault',
        0,
        md,
        'ZodDiscriminatedUnion',
        0,
        lL,
        'ZodE164',
        0,
        kT,
        'ZodEmail',
        0,
        kf,
        'ZodEmoji',
        0,
        kr,
        'ZodEnum',
        0,
        lZ,
        'ZodExactOptional',
        0,
        l8,
        'ZodFile',
        0,
        l2,
        'ZodFunction',
        0,
        mD,
        'ZodGUID',
        0,
        kh,
        'ZodIBAN',
        0,
        kX,
        'ZodIPv4',
        0,
        kF,
        'ZodIPv6',
        0,
        kJ,
        'ZodISODate',
        0,
        kc,
        'ZodISODateTime',
        0,
        kb,
        'ZodISODuration',
        0,
        ke,
        'ZodISOTime',
        0,
        kd,
        'ZodInstanceOf',
        0,
        mK,
        'ZodIntersection',
        0,
        lN,
        'ZodJWT',
        0,
        kZ,
        'ZodKSUID',
        0,
        kD,
        'ZodLazy',
        0,
        mz,
        'ZodLiteral',
        0,
        l0,
        'ZodMAC',
        0,
        kH,
        'ZodMap',
        0,
        lV,
        'ZodNaN',
        0,
        mn,
        'ZodNanoID',
        0,
        kt,
        'ZodNever',
        0,
        lu,
        'ZodNonOptional',
        0,
        mh,
        'ZodNull',
        0,
        lo,
        'ZodNullable',
        0,
        ma,
        'ZodNumber',
        0,
        k5,
        'ZodNumberFormat',
        0,
        k7,
        'ZodObject',
        0,
        lD,
        'ZodOptional',
        0,
        l6,
        'ZodPipe',
        0,
        mp,
        'ZodPrefault',
        0,
        mf,
        'ZodPreprocess',
        0,
        mu,
        'ZodPromise',
        0,
        mB,
        'ZodReadonly',
        0,
        mv,
        'ZodRecord',
        0,
        lR,
        'ZodSet',
        0,
        lX,
        'ZodString',
        0,
        j8,
        'ZodStringFormat',
        0,
        ka,
        'ZodSuccess',
        0,
        mj,
        'ZodSymbol',
        0,
        lk,
        'ZodTemplateLiteral',
        0,
        mx,
        'ZodTransform',
        0,
        l4,
        'ZodTuple',
        0,
        lP,
        'ZodType',
        0,
        j6,
        'ZodULID',
        0,
        kz,
        'ZodURL',
        0,
        ko,
        'ZodUUID',
        0,
        kj,
        'ZodUndefined',
        0,
        lm,
        'ZodUnion',
        0,
        lH,
        'ZodUnknown',
        0,
        ls,
        'ZodVoid',
        0,
        lw,
        'ZodXID',
        0,
        kB,
        'ZodXor',
        0,
        lJ,
        '_ZodString',
        0,
        j7,
        '_default',
        0,
        me,
        '_function',
        0,
        mE,
        'any',
        0,
        lr,
        'array',
        0,
        lB,
        'base64',
        0,
        kQ,
        'base64url',
        0,
        kS,
        'bigint',
        0,
        lg,
        'boolean',
        0,
        le,
        'catch',
        0,
        mm,
        'check',
        0,
        mG,
        'cidrv4',
        0,
        kM,
        'cidrv6',
        0,
        kO,
        'codec',
        0,
        ms,
        'creditCard',
        0,
        kW,
        'cuid',
        0,
        kw,
        'cuid2',
        0,
        ky,
        'currencyCode',
        0,
        k3,
        'custom',
        0,
        mH,
        'date',
        0,
        lz,
        'describe',
        0,
        iz,
        'discriminatedUnion',
        0,
        lM,
        'e164',
        0,
        kU,
        'email',
        0,
        kg,
        'emoji',
        0,
        ks,
        'enum',
        0,
        l$,
        'exactOptional',
        0,
        l9,
        'file',
        0,
        l3,
        'float32',
        0,
        k9,
        'float64',
        0,
        la,
        'function',
        0,
        mE,
        'guid',
        0,
        ki,
        'hash',
        0,
        k4,
        'hex',
        0,
        k2,
        'hostname',
        0,
        k1,
        'httpUrl',
        0,
        kq,
        'iban',
        0,
        kY,
        'instanceof',
        0,
        mL,
        'int',
        0,
        k8,
        'int32',
        0,
        lb,
        'int64',
        0,
        li,
        'intersection',
        0,
        lO,
        'invertCodec',
        0,
        mt,
        'ipv4',
        0,
        kG,
        'ipv6',
        0,
        kK,
        'json',
        0,
        mN,
        'jwt',
        0,
        k$,
        'keyof',
        0,
        lC,
        'ksuid',
        0,
        kE,
        'lazy',
        0,
        mA,
        'literal',
        0,
        l1,
        'looseObject',
        0,
        lG,
        'looseRecord',
        0,
        lU,
        'mac',
        0,
        kI,
        'map',
        0,
        lW,
        'meta',
        0,
        iA,
        'nan',
        0,
        mo,
        'nanoid',
        0,
        ku,
        'nativeEnum',
        0,
        l_,
        'never',
        0,
        lv,
        'nonoptional',
        0,
        mi,
        'null',
        0,
        lp,
        'nullable',
        0,
        mb,
        'nullish',
        0,
        mc,
        'number',
        0,
        k6,
        'object',
        0,
        lE,
        'optional',
        0,
        l7,
        'partialRecord',
        0,
        lT,
        'pipe',
        0,
        mq,
        'prefault',
        0,
        mg,
        'preprocess',
        0,
        mO,
        'promise',
        0,
        mC,
        'readonly',
        0,
        mw,
        'record',
        0,
        lS,
        'refine',
        0,
        mI,
        'set',
        0,
        lY,
        'strictObject',
        0,
        lF,
        'string',
        0,
        j9,
        'stringFormat',
        0,
        k0,
        'stringbool',
        0,
        mM,
        'success',
        0,
        mk,
        'superRefine',
        0,
        mJ,
        'symbol',
        0,
        ll,
        'templateLiteral',
        0,
        my,
        'transform',
        0,
        l5,
        'tuple',
        0,
        lQ,
        'uint32',
        0,
        lc,
        'uint64',
        0,
        lj,
        'ulid',
        0,
        kA,
        'undefined',
        0,
        ln,
        'union',
        0,
        lI,
        'unknown',
        0,
        lt,
        'url',
        0,
        kp,
        'uuid',
        0,
        kk,
        'uuidv4',
        0,
        kl,
        'uuidv6',
        0,
        km,
        'uuidv7',
        0,
        kn,
        'void',
        0,
        lx,
        'xid',
        0,
        kC,
        'xor',
        0,
        lK,
      ],
      51615,
    );
    var mP = a.i(51615);
    (a.s([], 13821),
      a.i(13821),
      a.s(
        [
          'endsWith',
          0,
          hW,
          'gt',
          0,
          hE,
          'gte',
          0,
          hF,
          'includes',
          0,
          hU,
          'length',
          0,
          hQ,
          'lowercase',
          0,
          hS,
          'lt',
          0,
          hC,
          'lte',
          0,
          hD,
          'maxLength',
          0,
          hO,
          'maxSize',
          0,
          hL,
          'mime',
          0,
          hZ,
          'minLength',
          0,
          hP,
          'minSize',
          0,
          hM,
          'multipleOf',
          0,
          hK,
          'negative',
          0,
          hH,
          'nonnegative',
          0,
          hJ,
          'nonpositive',
          0,
          hI,
          'normalize',
          0,
          h_,
          'overwrite',
          0,
          h$,
          'positive',
          0,
          hG,
          'properties',
          0,
          hY,
          'property',
          0,
          hX,
          'regex',
          0,
          hR,
          'size',
          0,
          hN,
          'slugify',
          0,
          h3,
          'startsWith',
          0,
          hV,
          'toLowerCase',
          0,
          h1,
          'toUpperCase',
          0,
          h2,
          'trim',
          0,
          h0,
          'uppercase',
          0,
          hT,
        ],
        49975,
      ));
    var mQ = a.i(49975);
    (a.i(53741),
      a.i(57186),
      a.s(
        [
          'decode',
          0,
          j$,
          'decodeAsync',
          0,
          j0,
          'encode',
          0,
          jZ,
          'encodeAsync',
          0,
          j_,
          'parse',
          0,
          jV,
          'parseAsync',
          0,
          jW,
          'safeDecode',
          0,
          j2,
          'safeDecodeAsync',
          0,
          j4,
          'safeEncode',
          0,
          j1,
          'safeEncodeAsync',
          0,
          j3,
          'safeParse',
          0,
          jX,
          'safeParseAsync',
          0,
          jY,
          'validate',
          0,
          cg,
          'validateAsync',
          0,
          ch,
        ],
        67671,
      ),
      a.i(67671));
    let mR = {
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
    function mS(a) {
      bU({ customError: a });
    }
    function mT() {
      return bU().customError;
    }
    (i || (i = {}),
      a.s(
        ['ZodFirstPartyTypeKind', 0, i, 'ZodIssueCode', 0, mR, 'getErrorMap', 0, mT, 'setErrorMap', 0, mS],
        69613,
      ),
      a.i(69613),
      a.s(
        [
          '$brand',
          0,
          bQ,
          'ZodFirstPartyTypeKind',
          0,
          i,
          'ZodIssueCode',
          0,
          mR,
          'config',
          0,
          bU,
          'getErrorMap',
          0,
          mT,
          'setErrorMap',
          0,
          mS,
        ],
        53120,
      ),
      a.i(53120));
    var jO = f1,
      jP = f0;
    function mU(a) {
      return hb(kb, a);
    }
    function mV(a) {
      return hc(kc, a);
    }
    function mW(a) {
      return hd(kd, a);
    }
    function mX(a) {
      return he(ke, a);
    }
    (a.s(['date', 0, mV, 'datetime', 0, mU, 'duration', 0, mX, 'time', 0, mW], 74743),
      a.i(74743),
      a.s(
        [
          'ZodISODate',
          0,
          kc,
          'ZodISODateTime',
          0,
          kb,
          'ZodISODuration',
          0,
          ke,
          'ZodISOTime',
          0,
          kd,
          'date',
          0,
          mV,
          'datetime',
          0,
          mU,
          'duration',
          0,
          mX,
          'time',
          0,
          mW,
        ],
        23889,
      ));
    var mY = a.i(23889);
    let mZ = { ...mP, ...mQ, iso: mY },
      m$ = new Set([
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
    function m_(a, b) {
      return a.map((a, c) => (c < b ? a : a.optional()));
    }
    let m0 = new Set([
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
      m1 = new Set([
        'properties',
        'patternProperties',
        'dependentSchemas',
        'dependencies',
        '$defs',
        'definitions',
      ]);
    function m2(a) {
      return (
        'object' == typeof a &&
        null !== a &&
        (Array.isArray(a)
          ? a.some(m2)
          : 'string' == typeof a.$ref ||
            Object.entries(a).some(([a, b]) =>
              m0.has(a)
                ? m2(b)
                : !!m1.has(a) && 'object' == typeof b && null !== b && Object.values(b).some(m2),
            ))
      );
    }
    function m3(a) {
      return 1 === a ? 'element' : 'elements';
    }
    function m4(a, b) {
      if (!1 !== a) return void 0 === a || !0 === a ? mZ.any() : m6(a, b);
    }
    let m5 = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
    function m6(a, b) {
      if ('boolean' == typeof a) return a ? mZ.any() : mZ.never();
      let c = (function a(b, c) {
          var d, f, g, h;
          let i;
          if (void 0 !== b.not) {
            if ('object' == typeof b.not && 0 === Object.keys(b.not).length) return mZ.never();
            throw Error('not is not supported in Zod (except { not: {} } for never)');
          }
          if (void 0 !== b.unevaluatedItems) throw Error('unevaluatedItems is not supported');
          if (void 0 !== b.unevaluatedProperties) throw Error('unevaluatedProperties is not supported');
          if (void 0 !== b.if || void 0 !== b.then || void 0 !== b.else)
            throw Error('Conditional schemas (if/then/else) are not supported');
          if (void 0 !== b.dependentSchemas || void 0 !== b.dependentRequired)
            throw Error('dependentSchemas and dependentRequired are not supported');
          if (b.$ref) {
            let a = b.$ref;
            if (c.refs.has(a)) return c.refs.get(a);
            if (c.processing.has(a))
              return mZ.lazy(() => {
                if (!c.refs.has(a)) throw Error(`Circular reference not resolved: ${a}`);
                return c.refs.get(a);
              });
            c.processing.add(a);
            let d = m6(
              (function (a, b) {
                if (!a.startsWith('#'))
                  throw Error('External $ref is not supported, only local refs (#/...) are allowed');
                let c = a.slice(1).split('/').filter(Boolean);
                if (0 === c.length) return b.rootSchema;
                let d = 'draft-2020-12' === b.version ? '$defs' : 'definitions';
                if (c[0] === d) {
                  let d = void 0 === c[1] ? void 0 : c[1].replace(/~1/g, '/').replace(/~0/g, '~');
                  if (!d || !b.defs[d]) throw Error(`Reference not found: ${a}`);
                  return b.defs[d];
                }
                throw Error(`Reference not found: ${a}`);
              })(a, c),
              c,
            );
            return (c.refs.set(a, d), c.processing.delete(a), d);
          }
          if (void 0 !== b.enum) {
            let a = b.enum;
            if ('openapi-3.0' === c.version && !0 === b.nullable && 1 === a.length && null === a[0])
              return mZ.null();
            if (0 === a.length) return mZ.never();
            if (1 === a.length) return mZ.literal(a[0]);
            if (a.every((a) => 'string' == typeof a)) return mZ.enum(a);
            let d = a.map((a) => mZ.literal(a));
            return d.length < 2 ? d[0] : mZ.union([d[0], d[1], ...d.slice(2)]);
          }
          if (void 0 !== b.const) return mZ.literal(b.const);
          let j = b.type;
          if (Array.isArray(j)) {
            let d = j.map((d) => a({ ...b, type: d }, c));
            return 0 === d.length ? mZ.never() : 1 === d.length ? d[0] : mZ.union(d);
          }
          if (!j) return mZ.any();
          switch (j) {
            case 'string': {
              let a = mZ.string();
              if (b.format) {
                let c = b.format;
                'email' === c
                  ? (a = a.check(mZ.email()))
                  : 'uri' === c || 'uri-reference' === c
                    ? (a = a.check(mZ.url()))
                    : 'uuid' === c || 'guid' === c
                      ? (a = a.check(mZ.uuid()))
                      : 'date-time' === c
                        ? (a = a.check(mZ.iso.datetime({ offset: !0 })))
                        : 'date' === c
                          ? (a = a.check(mZ.iso.date()))
                          : 'time' === c
                            ? (a = a.check(mZ.regex(m5)))
                            : 'duration' === c
                              ? (a = a.check(mZ.iso.duration()))
                              : 'hostname' === c
                                ? (a = a.check(mZ.hostname()))
                                : 'ipv4' === c
                                  ? (a = a.check(mZ.ipv4()))
                                  : 'ipv6' === c
                                    ? (a = a.check(mZ.ipv6()))
                                    : 'mac' === c
                                      ? (a = a.check(mZ.mac()))
                                      : 'cidr' === c
                                        ? (a = a.check(mZ.cidrv4()))
                                        : 'cidr-v6' === c
                                          ? (a = a.check(mZ.cidrv6()))
                                          : 'base64' === c
                                            ? (a = a.check(mZ.base64()))
                                            : 'base64url' === c
                                              ? (a = a.check(mZ.base64url()))
                                              : 'e164' === c
                                                ? (a = a.check(mZ.e164()))
                                                : 'credit_card' === c
                                                  ? (a = a.check(mZ.creditCard()))
                                                  : 'iban' === c
                                                    ? (a = a.check(mZ.iban()))
                                                    : 'jwt' === c
                                                      ? (a = a.check(mZ.jwt()))
                                                      : 'emoji' === c
                                                        ? (a = a.check(mZ.emoji()))
                                                        : 'nanoid' === c
                                                          ? (a = a.check(mZ.nanoid()))
                                                          : 'cuid' === c
                                                            ? (a = a.check(mZ.cuid()))
                                                            : 'cuid2' === c
                                                              ? (a = a.check(mZ.cuid2()))
                                                              : 'ulid' === c
                                                                ? (a = a.check(mZ.ulid()))
                                                                : 'xid' === c
                                                                  ? (a = a.check(mZ.xid()))
                                                                  : 'ksuid' === c &&
                                                                    (a = a.check(mZ.ksuid()));
              }
              ('number' == typeof b.minLength && (a = a.min(b.minLength)),
                'number' == typeof b.maxLength && (a = a.max(b.maxLength)),
                b.pattern && (a = a.regex(new RegExp(b.pattern))),
                (i = a));
              break;
            }
            case 'number':
            case 'integer': {
              let a = 'integer' === j ? mZ.number().int() : mZ.number();
              ('number' == typeof b.minimum && !0 !== b.exclusiveMinimum && (a = a.min(b.minimum)),
                'number' == typeof b.maximum && !0 !== b.exclusiveMaximum && (a = a.max(b.maximum)),
                'number' == typeof b.exclusiveMinimum
                  ? (a = a.gt(b.exclusiveMinimum))
                  : !0 === b.exclusiveMinimum && 'number' == typeof b.minimum && (a = a.gt(b.minimum)),
                'number' == typeof b.exclusiveMaximum
                  ? (a = a.lt(b.exclusiveMaximum))
                  : !0 === b.exclusiveMaximum && 'number' == typeof b.maximum && (a = a.lt(b.maximum)),
                'number' == typeof b.multipleOf && (a = a.multipleOf(b.multipleOf)),
                (i = a));
              break;
            }
            case 'boolean':
              i = mZ.boolean();
              break;
            case 'null':
              i = mZ.null();
              break;
            case 'object': {
              let a = {},
                g = b.properties || {},
                h = new Set(b.required || []),
                j = 'object' == typeof b.additionalProperties ? m6(b.additionalProperties, c) : void 0;
              for (let [b, d] of Object.entries(g)) {
                let f = m6(d, c);
                aH(a, b, h.has(b) ? f : f.optional());
              }
              if (b.patternProperties) {
                let d = b.patternProperties,
                  f = Object.keys(d),
                  g = [];
                for (let a of f) {
                  let b = m6(d[a], c),
                    f = mZ.string().regex(new RegExp(a));
                  g.push(mZ.looseRecord(f, b));
                }
                let h = [];
                if (
                  (Object.keys(a).length > 0 && h.push(mZ.object(a).passthrough()),
                  h.push(...g),
                  0 === h.length)
                )
                  i = mZ.object({}).passthrough();
                else if (1 === h.length) i = h[0];
                else {
                  let a = mZ.intersection(h[0], h[1]);
                  for (let b = 2; b < h.length; b++) a = mZ.intersection(a, h[b]);
                  i = a;
                }
                if (!1 === b.additionalProperties) {
                  let b = Object.keys(a),
                    c = f.map((a) => new RegExp(a)),
                    d = i;
                  i = i.check((a) => {
                    if (!aX(a.value)) return;
                    let f = [];
                    for (let d of Object.keys(a.value))
                      !b.includes(d) && (c.some((a) => a.test(d)) || f.push(d));
                    f.length &&
                      a.issues.push({ code: 'unrecognized_keys', keys: f, input: a.value, inst: d });
                  });
                }
              } else {
                let c = mZ.object(a);
                i = !1 === b.additionalProperties ? c.strict() : j ? c.catchall(j) : c.passthrough();
              }
              let k = void 0 !== b.propertyNames && !0 !== b.propertyNames,
                l = 'number' == typeof b.minProperties ? b.minProperties : void 0,
                m = 'number' == typeof b.maxProperties ? b.maxProperties : void 0;
              if (k || void 0 !== l || void 0 !== m) {
                let a;
                (k &&
                  (a = m6(
                    'object' == typeof b.propertyNames && void 0 === b.propertyNames.type
                      ? { type: 'string', ...b.propertyNames }
                      : b.propertyNames,
                    c,
                  )),
                  (d = i),
                  (f = { keySchema: a, minProperties: l, maxProperties: m }),
                  (i = mZ
                    .transform((a) => a)
                    .check((a) => {
                      let b = a.value;
                      if ('object' != typeof b || null === b || Array.isArray(b)) return;
                      let c = Object.getOwnPropertyNames(b);
                      if (
                        (void 0 !== f.minProperties &&
                          c.length < f.minProperties &&
                          a.issues.push({
                            origin: 'object',
                            code: 'too_small',
                            minimum: f.minProperties,
                            inclusive: !0,
                            message: `Too small: expected object to have >=${f.minProperties} properties`,
                            input: b,
                            inst: d,
                            continue: !0,
                          }),
                        void 0 !== f.maxProperties &&
                          c.length > f.maxProperties &&
                          a.issues.push({
                            origin: 'object',
                            code: 'too_big',
                            maximum: f.maxProperties,
                            inclusive: !0,
                            message: `Too big: expected object to have <=${f.maxProperties} properties`,
                            input: b,
                            inst: d,
                            continue: !0,
                          }),
                        f.keySchema)
                      )
                        for (let b of c) {
                          let c = f.keySchema.safeParse(b);
                          c.success ||
                            a.issues.push({
                              code: 'invalid_key',
                              origin: 'record',
                              issues: c.error.issues,
                              input: b,
                              path: [b],
                              continue: !0,
                            });
                        }
                    })
                    .pipe(d)));
              }
              break;
            }
            case 'array': {
              let a = b.prefixItems,
                d = b.items;
              if (a && Array.isArray(a)) {
                let f = 'number' == typeof b.minItems ? b.minItems : 0,
                  g = m_(
                    a.map((a) => m6(a, c)),
                    f,
                  ),
                  h = Array.isArray(d) ? void 0 : m4(d, c),
                  j = mZ.tuple(g);
                ((i = h ? j.rest(h) : j),
                  'number' == typeof b.minItems && (i = i.check(mZ.minLength(b.minItems))),
                  'number' == typeof b.maxItems && (i = i.check(mZ.maxLength(b.maxItems))));
              } else if (Array.isArray(d)) {
                let a = 'number' == typeof b.minItems ? b.minItems : 0,
                  f = m_(
                    d.map((a) => m6(a, c)),
                    a,
                  ),
                  g = m4(b.additionalItems, c),
                  h = mZ.tuple(f);
                ((i = g ? h.rest(g) : h),
                  'number' == typeof b.minItems && (i = i.check(mZ.minLength(b.minItems))),
                  'number' == typeof b.maxItems && (i = i.check(mZ.maxLength(b.maxItems))));
              } else if (void 0 !== d) {
                let a = m6(d, c),
                  f = mZ.array(a);
                ('number' == typeof b.minItems && (f = f.min(b.minItems)),
                  'number' == typeof b.maxItems && (f = f.max(b.maxItems)),
                  (i = f));
              } else i = mZ.array(mZ.any());
              (!0 === b.uniqueItems || void 0 !== b.contains) &&
                ((g = i),
                (h = {
                  uniqueItems: !0 === b.uniqueItems,
                  containsSchema: void 0 !== b.contains ? m6(b.contains, c) : void 0,
                  minContains: 'number' == typeof b.minContains ? b.minContains : void 0,
                  maxContains: 'number' == typeof b.maxContains ? b.maxContains : void 0,
                }),
                (i = mZ
                  .transform((a) => a)
                  .check((a) => {
                    let b = a.value;
                    if (Array.isArray(b)) {
                      if (!0 === h.uniqueItems) {
                        let c = new Map();
                        for (let d = 0; d < b.length; d++) {
                          let f = (function a(b, c) {
                            if (null === b) return 'z';
                            let d = typeof b;
                            if ('object' !== d) {
                              if ('number' === d && Number.isNaN(b)) return null;
                              let a = String(b);
                              return `${d[0]}${a.length}:${a}`;
                            }
                            if (c.has(b)) return null;
                            c.add(b);
                            try {
                              if (Array.isArray(b)) {
                                let d = [];
                                for (let f of b) {
                                  let b = a(f, c);
                                  if (null === b) return null;
                                  d.push(b);
                                }
                                return `a${d.length}:[${d.join(',')}]`;
                              }
                              let d = Object.keys(b).sort(),
                                f = [];
                              for (let g of d) {
                                let d = a(b[g], c);
                                if (null === d) return null;
                                f.push(`${g.length}:${g}=${d}`);
                              }
                              return `o${f.length}:{${f.join(',')}}`;
                            } finally {
                              c.delete(b);
                            }
                          })(b[d], new Set());
                          if (null === f) continue;
                          let g = c.get(f);
                          if (void 0 === g) {
                            c.set(f, d);
                            continue;
                          }
                          a.issues.push({
                            code: 'custom',
                            message: `Array items must be unique: element at index ${d} duplicates the one at index ${g}`,
                            input: b,
                            path: [d],
                            continue: !0,
                          });
                        }
                      }
                      if (h.containsSchema) {
                        let c = h.minContains ?? 1,
                          d = void 0 !== h.maxContains ? h.maxContains + 1 : 1 / 0,
                          f = 0;
                        for (let a of b) if (h.containsSchema.safeParse(a).success && ++f >= d) break;
                        (f < c &&
                          a.issues.push({
                            code: 'custom',
                            message: `Array must contain at least ${c} matching ${m3(c)}; found ${f}`,
                            input: b,
                            continue: !0,
                          }),
                          void 0 !== h.maxContains &&
                            f > h.maxContains &&
                            a.issues.push({
                              code: 'custom',
                              message: `Array must contain at most ${h.maxContains} matching ${m3(h.maxContains)}`,
                              input: b,
                              continue: !0,
                            }));
                      }
                    }
                  })
                  .pipe(g)));
              break;
            }
            default:
              throw Error(`Unsupported type: ${j}`);
          }
          return i;
        })(a, b),
        d = a.type || void 0 !== a.enum || void 0 !== a.const;
      if (a.anyOf && Array.isArray(a.anyOf)) {
        let f = a.anyOf.map((a) => m6(a, b)),
          g = mZ.union(f);
        c = d ? mZ.intersection(c, g) : g;
      }
      if (a.oneOf && Array.isArray(a.oneOf)) {
        let f = a.oneOf.map((a) => m6(a, b)),
          g = mZ.xor(f);
        c = d ? mZ.intersection(c, g) : g;
      }
      if (a.allOf && Array.isArray(a.allOf))
        if (0 === a.allOf.length) c = d ? c : mZ.any();
        else {
          let f = d ? c : m6(a.allOf[0], b),
            g = +!d;
          for (let c = g; c < a.allOf.length; c++) f = mZ.intersection(f, m6(a.allOf[c], b));
          c = f;
        }
      (!0 === a.nullable && 'openapi-3.0' === b.version && (c = mZ.nullable(c)),
        !0 === a.readOnly && (c = mZ.readonly(c)),
        void 0 !== a.default && (c = c.default(a.default)));
      let f = {};
      for (let b of ['$id', 'id', '$comment', '$anchor', '$vocabulary', '$dynamicRef', '$dynamicAnchor'])
        b in a && (f[b] = a[b]);
      for (let b of ['contentEncoding', 'contentMediaType', 'contentSchema']) b in a && (f[b] = a[b]);
      if ('object' === a.type && void 0 === a.$ref)
        for (let b of (void 0 === a.propertyNames ||
          m2(a.propertyNames) ||
          (f.propertyNames = a.propertyNames),
        ['minProperties', 'maxProperties']))
          void 0 !== a[b] && (f[b] = a[b]);
      if ('array' === a.type && void 0 === a.$ref)
        for (let b of (void 0 === a.contains || m2(a.contains) || (f.contains = a.contains),
        ['uniqueItems', 'minContains', 'maxContains']))
          void 0 !== a[b] && (f[b] = a[b]);
      for (let b of Object.keys(a)) m$.has(b) || aH(f, b, a[b]);
      return (
        Object.keys(f).length > 0 && b.registry.add(c, f),
        a.description && (c = c.describe(a.description)),
        c
      );
    }
    let m7 = Symbol('z.visit/resolving');
    function m8(a, b) {
      let c =
          'function' == typeof b
            ? b
            : (a, c) => {
                let d = b[a._zod.def.type];
                return d ? d(a, c) : a;
              },
        d = new Map();
      return (function a(b) {
        let f = d.get(b);
        if (f === m7) return new fN({ type: 'lazy', getter: () => d.get(b) });
        if (void 0 !== f) return f;
        d.set(b, m7);
        let g = (function (b) {
            let c = b._zod.def;
            switch (c.type) {
              case 'object': {
                let d = c.shape,
                  f = Object.keys(d),
                  g = !1,
                  h = {};
                for (let b of f) {
                  let c = a(d[b]);
                  (c !== d[b] && (g = !0), (h[b] = c));
                }
                let i = c.catchall;
                return (
                  c.catchall && (i = a(c.catchall)) !== c.catchall && (g = !0),
                  g ? a2(b, { ...c, shape: h, catchall: i }) : b
                );
              }
              case 'array': {
                let d = a(c.element);
                return d === c.element ? b : a2(b, { ...c, element: d });
              }
              case 'tuple': {
                let d = c.items,
                  f = !1,
                  g = [];
                for (let b of d) {
                  let c = a(b);
                  (c !== b && (f = !0), g.push(c));
                }
                let h = c.rest;
                return (
                  c.rest && (h = a(c.rest)) !== c.rest && (f = !0),
                  f ? a2(b, { ...c, items: g, rest: h }) : b
                );
              }
              case 'record':
              case 'map': {
                let d = a(c.keyType),
                  f = a(c.valueType);
                return d === c.keyType && f === c.valueType ? b : a2(b, { ...c, keyType: d, valueType: f });
              }
              case 'set': {
                let d = a(c.valueType);
                return d === c.valueType ? b : a2(b, { ...c, valueType: d });
              }
              case 'union': {
                let d = c.options,
                  f = !1,
                  g = [];
                for (let b of d) {
                  let c = a(b);
                  (c !== b && (f = !0), g.push(c));
                }
                return f ? a2(b, { ...c, options: g }) : b;
              }
              case 'intersection': {
                let d = a(c.left),
                  f = a(c.right);
                return d === c.left && f === c.right ? b : a2(b, { ...c, left: d, right: f });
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
                let d = a(c.innerType);
                return d === c.innerType ? b : a2(b, { ...c, innerType: d });
              }
              case 'pipe': {
                let d = a(c.in),
                  f = a(c.out);
                return d === c.in && f === c.out ? b : a2(b, { ...c, in: d, out: f });
              }
              case 'function': {
                let d = a(c.input),
                  f = a(c.output);
                return d === c.input && f === c.output ? b : a2(b, { ...c, input: d, output: f });
              }
              case 'lazy': {
                let d = c.getter,
                  { _cachedInner: f, ...g } = c;
                return a2(b, { ...g, getter: () => a(d()) });
              }
              default:
                return b;
            }
          })(b),
          h = c(g, g !== b);
        return (d.set(b, h), h);
      })(a);
    }
    function m9(a) {
      return (function (a, b) {
        if (!b?.length) return a;
        let c = a._zod.def;
        return a2(a, aN(c, { checks: [...(c.checks ?? []), ...b] }), { parent: !0 });
      })(a.out, a.checks);
    }
    a.s(
      [
        'bigint',
        0,
        function (a) {
          return hp(lf, a);
        },
        'boolean',
        0,
        function (a) {
          return hn(ld, a);
        },
        'date',
        0,
        function (a) {
          return hA(ly, a);
        },
        'number',
        0,
        function (a) {
          return hg(k5, a);
        },
        'string',
        0,
        function (a) {
          return gM(j8, a);
        },
      ],
      43945,
    );
    var na = a.i(43945);
    a.s(
      [
        '$brand',
        0,
        bQ,
        '$input',
        0,
        gd,
        '$output',
        0,
        gc,
        'INVALID',
        0,
        gh,
        'NEVER',
        0,
        bM,
        'TimePrecision',
        0,
        ha,
        'ZodAny',
        0,
        lq,
        'ZodArray',
        0,
        lA,
        'ZodBase64',
        0,
        kP,
        'ZodBase64URL',
        0,
        kR,
        'ZodBigInt',
        0,
        lf,
        'ZodBigIntFormat',
        0,
        lh,
        'ZodBoolean',
        0,
        ld,
        'ZodCIDRv4',
        0,
        kL,
        'ZodCIDRv6',
        0,
        kN,
        'ZodCUID',
        0,
        kv,
        'ZodCUID2',
        0,
        kx,
        'ZodCatch',
        0,
        ml,
        'ZodCodec',
        0,
        mr,
        'ZodCompileAsyncError',
        0,
        gj,
        'ZodCompileUnsupportedError',
        0,
        gk,
        'ZodCreditCard',
        0,
        kV,
        'ZodCustom',
        0,
        mF,
        'ZodCustomStringFormat',
        0,
        k_,
        'ZodDate',
        0,
        ly,
        'ZodDefault',
        0,
        md,
        'ZodDiscriminatedUnion',
        0,
        lL,
        'ZodE164',
        0,
        kT,
        'ZodEmail',
        0,
        kf,
        'ZodEmoji',
        0,
        kr,
        'ZodEnum',
        0,
        lZ,
        'ZodError',
        0,
        jT,
        'ZodExactOptional',
        0,
        l8,
        'ZodFile',
        0,
        l2,
        'ZodFirstPartyTypeKind',
        0,
        i,
        'ZodFunction',
        0,
        mD,
        'ZodGUID',
        0,
        kh,
        'ZodIBAN',
        0,
        kX,
        'ZodIPv4',
        0,
        kF,
        'ZodIPv6',
        0,
        kJ,
        'ZodISODate',
        0,
        kc,
        'ZodISODateTime',
        0,
        kb,
        'ZodISODuration',
        0,
        ke,
        'ZodISOTime',
        0,
        kd,
        'ZodInstanceOf',
        0,
        mK,
        'ZodIntersection',
        0,
        lN,
        'ZodIssueCode',
        0,
        mR,
        'ZodJWT',
        0,
        kZ,
        'ZodKSUID',
        0,
        kD,
        'ZodLazy',
        0,
        mz,
        'ZodLiteral',
        0,
        l0,
        'ZodMAC',
        0,
        kH,
        'ZodMap',
        0,
        lV,
        'ZodNaN',
        0,
        mn,
        'ZodNanoID',
        0,
        kt,
        'ZodNever',
        0,
        lu,
        'ZodNonOptional',
        0,
        mh,
        'ZodNull',
        0,
        lo,
        'ZodNullable',
        0,
        ma,
        'ZodNumber',
        0,
        k5,
        'ZodNumberFormat',
        0,
        k7,
        'ZodObject',
        0,
        lD,
        'ZodOptional',
        0,
        l6,
        'ZodPipe',
        0,
        mp,
        'ZodPrefault',
        0,
        mf,
        'ZodPreprocess',
        0,
        mu,
        'ZodPromise',
        0,
        mB,
        'ZodReadonly',
        0,
        mv,
        'ZodRealError',
        0,
        jU,
        'ZodRecord',
        0,
        lR,
        'ZodSet',
        0,
        lX,
        'ZodString',
        0,
        j8,
        'ZodStringFormat',
        0,
        ka,
        'ZodSuccess',
        0,
        mj,
        'ZodSymbol',
        0,
        lk,
        'ZodTemplateLiteral',
        0,
        mx,
        'ZodTransform',
        0,
        l4,
        'ZodTuple',
        0,
        lP,
        'ZodType',
        0,
        j6,
        'ZodULID',
        0,
        kz,
        'ZodURL',
        0,
        ko,
        'ZodUUID',
        0,
        kj,
        'ZodUndefined',
        0,
        lm,
        'ZodUnion',
        0,
        lH,
        'ZodUnknown',
        0,
        ls,
        'ZodVoid',
        0,
        lw,
        'ZodXID',
        0,
        kB,
        'ZodXor',
        0,
        lJ,
        '_ZodString',
        0,
        j7,
        '_default',
        0,
        me,
        '_function',
        0,
        mE,
        'any',
        0,
        lr,
        'array',
        0,
        lB,
        'base64',
        0,
        kQ,
        'base64url',
        0,
        kS,
        'bigint',
        0,
        lg,
        'boolean',
        0,
        le,
        'catch',
        0,
        mm,
        'check',
        0,
        mG,
        'cidrv4',
        0,
        kM,
        'cidrv6',
        0,
        kO,
        'clone',
        0,
        a2,
        'codec',
        0,
        ms,
        'coerce',
        0,
        na,
        'compile',
        0,
        gl,
        'config',
        0,
        bU,
        'core',
        0,
        jN,
        'creditCard',
        0,
        kW,
        'cuid',
        0,
        kw,
        'cuid2',
        0,
        ky,
        'currencyCode',
        0,
        k3,
        'custom',
        0,
        mH,
        'date',
        0,
        lz,
        'decode',
        0,
        j$,
        'decodeAsync',
        0,
        j0,
        'deepPartial',
        0,
        function (a) {
          return m8(a, {
            object: (a) => a.partial(),
            union: (a) => {
              let b = a._zod.def;
              return void 0 === b.discriminator ? a : lI(b.options);
            },
          });
        },
        'describe',
        0,
        iz,
        'discriminatedUnion',
        0,
        lM,
        'e164',
        0,
        kU,
        'email',
        0,
        kg,
        'emoji',
        0,
        ks,
        'encode',
        0,
        jZ,
        'encodeAsync',
        0,
        j_,
        'endsWith',
        0,
        hW,
        'enum',
        0,
        l$,
        'exactOptional',
        0,
        l9,
        'file',
        0,
        l3,
        'flattenError',
        0,
        b_,
        'float32',
        0,
        k9,
        'float64',
        0,
        la,
        'formatError',
        0,
        b0,
        'fromJSONSchema',
        0,
        function (a, b) {
          var c, d;
          let f, g;
          if ('boolean' == typeof a) return a ? mZ.any() : mZ.never();
          try {
            f = JSON.parse(JSON.stringify(a));
          } catch {
            throw Error(
              'fromJSONSchema input is not valid JSON (possibly cyclic); use $defs/$ref for recursive schemas',
            );
          }
          let h = {
            version:
              ((c = f),
              (d = b?.defaultTarget),
              'https://json-schema.org/draft/2020-12/schema' === (g = c.$schema)
                ? 'draft-2020-12'
                : 'http://json-schema.org/draft-07/schema#' === g
                  ? 'draft-7'
                  : 'http://json-schema.org/draft-04/schema#' === g
                    ? 'draft-4'
                    : (d ?? 'draft-2020-12')),
            defs: f.$defs || f.definitions || {},
            refs: new Map(),
            processing: new Set(),
            rootSchema: f,
            registry: b?.registry ?? gg,
          };
          return m6(f, h);
        },
        'function',
        0,
        mE,
        'getDiscriminatedOption',
        0,
        e6,
        'getErrorMap',
        0,
        mT,
        'globalRegistry',
        0,
        gg,
        'gt',
        0,
        hE,
        'gte',
        0,
        hF,
        'guid',
        0,
        ki,
        'hash',
        0,
        k4,
        'hex',
        0,
        k2,
        'hostname',
        0,
        k1,
        'httpUrl',
        0,
        kq,
        'iban',
        0,
        kY,
        'includes',
        0,
        hU,
        'input',
        0,
        function (a) {
          return m8(a, {
            pipe: (a) => {
              var b;
              return (b = a._zod.def).in._zod.traits.has('$ZodTransform') ? m9(b) : b.in;
            },
            default: (a, b) => (b ? l7(a._zod.def.innerType) : a),
            catch: (a, b) => (b ? a._zod.def.innerType : a),
          });
        },
        'instanceof',
        0,
        mL,
        'int',
        0,
        k8,
        'int32',
        0,
        lb,
        'int64',
        0,
        li,
        'intersection',
        0,
        lO,
        'invertCodec',
        0,
        mt,
        'ipv4',
        0,
        kG,
        'ipv6',
        0,
        kK,
        'iso',
        0,
        mY,
        'json',
        0,
        mN,
        'jwt',
        0,
        k$,
        'keyof',
        0,
        lC,
        'ksuid',
        0,
        kE,
        'lazy',
        0,
        mA,
        'length',
        0,
        hQ,
        'literal',
        0,
        l1,
        'locales',
        0,
        gb,
        'looseObject',
        0,
        lG,
        'looseRecord',
        0,
        lU,
        'lowercase',
        0,
        hS,
        'lt',
        0,
        hC,
        'lte',
        0,
        hD,
        'mac',
        0,
        kI,
        'map',
        0,
        lW,
        'maxLength',
        0,
        hO,
        'maxSize',
        0,
        hL,
        'memoizer',
        0,
        f$,
        'meta',
        0,
        iA,
        'mime',
        0,
        hZ,
        'minLength',
        0,
        hP,
        'minSize',
        0,
        hM,
        'multipleOf',
        0,
        hK,
        'nan',
        0,
        mo,
        'nanoid',
        0,
        ku,
        'nativeEnum',
        0,
        l_,
        'negative',
        0,
        hH,
        'never',
        0,
        lv,
        'nonnegative',
        0,
        hJ,
        'nonoptional',
        0,
        mi,
        'nonpositive',
        0,
        hI,
        'normalize',
        0,
        h_,
        'null',
        0,
        lp,
        'nullable',
        0,
        mb,
        'nullish',
        0,
        mc,
        'number',
        0,
        k6,
        'object',
        0,
        lE,
        'optional',
        0,
        l7,
        'output',
        0,
        function (a) {
          return m8(a, { pipe: (a) => m9(a._zod.def), prefault: (a, b) => (b ? a._zod.def.innerType : a) });
        },
        'overwrite',
        0,
        h$,
        'parse',
        0,
        jV,
        'parseAsync',
        0,
        jW,
        'partialRecord',
        0,
        lT,
        'pipe',
        0,
        mq,
        'positive',
        0,
        hG,
        'prefault',
        0,
        mg,
        'preprocess',
        0,
        mO,
        'prettifyError',
        0,
        b3,
        'promise',
        0,
        mC,
        'properties',
        0,
        hY,
        'property',
        0,
        hX,
        'readonly',
        0,
        mw,
        'record',
        0,
        lS,
        'refine',
        0,
        mI,
        'regex',
        0,
        hR,
        'regexes',
        () => jO,
        'registry',
        0,
        gf,
        'safeDecode',
        0,
        j2,
        'safeDecodeAsync',
        0,
        j4,
        'safeEncode',
        0,
        j1,
        'safeEncodeAsync',
        0,
        j3,
        'safeParse',
        0,
        jX,
        'safeParseAsync',
        0,
        jY,
        'set',
        0,
        lY,
        'setErrorMap',
        0,
        mS,
        'size',
        0,
        hN,
        'slugify',
        0,
        h3,
        'startsWith',
        0,
        hV,
        'strictObject',
        0,
        lF,
        'string',
        0,
        j9,
        'stringFormat',
        0,
        k0,
        'stringbool',
        0,
        mM,
        'success',
        0,
        mk,
        'superRefine',
        0,
        mJ,
        'symbol',
        0,
        ll,
        'templateLiteral',
        0,
        my,
        'toJSONSchema',
        0,
        jL,
        'toLowerCase',
        0,
        h1,
        'toUpperCase',
        0,
        h2,
        'toZod',
        0,
        as,
        'transform',
        0,
        l5,
        'treeifyError',
        0,
        b1,
        'trim',
        0,
        h0,
        'tuple',
        0,
        lQ,
        'uint32',
        0,
        lc,
        'uint64',
        0,
        lj,
        'ulid',
        0,
        kA,
        'undefined',
        0,
        ln,
        'union',
        0,
        lI,
        'unknown',
        0,
        lt,
        'uppercase',
        0,
        hT,
        'url',
        0,
        kp,
        'util',
        () => jP,
        'uuid',
        0,
        kk,
        'uuidv4',
        0,
        kl,
        'uuidv6',
        0,
        km,
        'uuidv7',
        0,
        kn,
        'validate',
        0,
        cg,
        'validateAsync',
        0,
        ch,
        'void',
        0,
        lx,
        'withParser',
        0,
        gm,
        'xid',
        0,
        kC,
        'xor',
        0,
        lK,
      ],
      44955,
    );
    var nb = a.i(44955),
      nb = nb;
    let nc = nb.object({
        issuer: nb.url(),
        authorization_endpoint: nb.url(),
        token_endpoint: nb.url(),
        jwks_uri: nb.url(),
        end_session_endpoint: nb.url().optional(),
      }),
      nd = nb.object({
        access_token: nb.string().min(1),
        token_type: nb.string(),
        expires_in: nb.number().int().positive(),
        refresh_token: nb.string().min(1).optional(),
        id_token: nb.string().min(1).optional(),
        scope: nb.string().optional(),
      });
    class ne extends Error {
      code;
      constructor(a, b) {
        (super(b), (this.code = a), (this.name = 'OidcError'));
      }
    }
    class nf {
      issuer;
      clientId;
      fetchImpl;
      keySet;
      metadata = null;
      keys = null;
      constructor(a, b, c = (a, b) => fetch(a, b), d) {
        ((this.issuer = a), (this.clientId = b), (this.fetchImpl = c), (this.keySet = d));
      }
      discover() {
        return (
          (this.metadata ??= (async () => {
            let a = await this.fetchImpl(
              `${this.issuer.replace(/\/+$/, '')}/.well-known/openid-configuration`,
            );
            if (!a.ok) throw new ne('discovery_failed', `Discovery answered HTTP ${a.status}`);
            let b = nc.parse(await a.json());
            if (b.issuer !== this.issuer)
              throw new ne('issuer_mismatch', 'Discovery issuer differs from configuration');
            return b;
          })().catch((a) => {
            throw ((this.metadata = null), a);
          })),
          this.metadata
        );
      }
      async authorizationUrl(a) {
        let b = new URL((await this.discover()).authorization_endpoint);
        for (let c of ((b.search = new URLSearchParams({
          client_id: this.clientId,
          redirect_uri: a.redirectUri,
          response_type: 'code',
          scope: a.scope ?? 'openid email profile offline_access mail account',
          code_challenge: a.challenge,
          code_challenge_method: 'S256',
          state: a.state,
          nonce: a.nonce,
        }).toString()),
        a.resources))
          b.searchParams.append('resource', c);
        return b.toString();
      }
      async token(a) {
        let b = await this.discover(),
          c = await this.fetchImpl(b.token_endpoint, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ ...a, client_id: this.clientId }).toString(),
          }),
          d = await c.json().catch(() => ({}));
        if (!c.ok)
          throw new ne(
            'string' == typeof d.error ? d.error : 'token_error',
            `Token endpoint answered HTTP ${c.status}`,
          );
        return nd.parse(d);
      }
      exchangeCode(a, b, c, d) {
        return this.token({
          grant_type: 'authorization_code',
          code: a,
          code_verifier: b,
          redirect_uri: c,
          resource: d,
        });
      }
      refresh(a, b) {
        return this.token({ grant_type: 'refresh_token', refresh_token: a, resource: b });
      }
      async verifyIdToken(a, b) {
        let d = await this.discover();
        this.keys ??= (
          this.keySet ??
          ((a) =>
            (function (a) {
              if (!(a instanceof URL)) throw TypeError('url must be an instance of URL');
              let b = new URL(a.href).href,
                d = void 0 ?? {},
                f = d.timeoutDuration;
              if ('number' == typeof f && (!Number.isInteger(f) || f < 0))
                throw TypeError('"timeoutDuration" option must be a non-negative integer');
              let g = 'number' == typeof f ? f : 5e3,
                h = ac(d.cooldownDuration, 3e4, 'cooldownDuration'),
                i = ac(d.cacheMaxAge, 6e5, 'cacheMaxAge'),
                j = new Headers(d.headers);
              (c && !j.has('User-Agent') && j.set('User-Agent', c),
                j.has('accept') || j.set('accept', 'application/json, application/jwk-set+json'));
              let k = d[$],
                l = d[aa],
                m,
                n,
                o = 0,
                p = 0,
                q;
              if (l && 'object' == typeof l) {
                let { uat: a, jwks: b } = l;
                ab(a, i) && F(b) && ((m = a), (q = Z(b)));
              }
              let r = async () => {
                if (
                  (n &&
                    ('u' > typeof WebSocketPair ||
                      ('u' > typeof navigator && 'Cloudflare-Workers' === navigator.userAgent) ||
                      ('u' > typeof EdgeRuntime && 'vercel' === EdgeRuntime)) &&
                    (n = void 0),
                  !n)
                ) {
                  let a = ++o,
                    c = (n = _(b, j, AbortSignal.timeout(g), k)
                      .then((b) => {
                        let c = Z(b);
                        if (a <= p) return;
                        q = c;
                        let d = Date.now();
                        (l && ((l.uat = d), (l.jwks = b)), (m = d), (p = a));
                      })
                      .finally(() => {
                        n === c && (n = void 0);
                      }));
                }
                await n;
              };
              return Object.defineProperties(
                async (a, b) => {
                  (q && ab(m, i)) || (await r());
                  try {
                    return await q(a, b);
                  } catch (c) {
                    if (c instanceof u && !ab(m, h)) return (await r(), q(a, b));
                    throw c;
                  }
                },
                {
                  coolingDown: { get: () => ab(m, h), enumerable: !0 },
                  fresh: { get: () => ab(m, i), enumerable: !0 },
                  reload: { value: r, enumerable: !0 },
                  reloading: { get: () => !!n, enumerable: !0 },
                  jwks: { value: () => q?.jwks(), enumerable: !0 },
                },
              );
            })(new URL(a)))
        )(d.jwks_uri);
        let { payload: f } = await ap(a, this.keys, {
          issuer: d.issuer,
          audience: this.clientId,
          algorithms: ['ES256'],
        }).catch(() => {
          throw new ne('invalid_id_token', 'ID token verification failed');
        });
        if (f.nonce !== b) throw new ne('invalid_id_token', 'ID token nonce mismatch');
        return {
          sub: String(f.sub),
          email: 'string' == typeof f.email ? f.email : '',
          name: 'string' == typeof f.name ? f.name : '',
        };
      }
      async logoutUrl(a, b) {
        let c = await this.discover();
        if (!c.end_session_endpoint) return null;
        let d = new URL(c.end_session_endpoint);
        return (
          (d.search = new URLSearchParams({
            id_token_hint: a,
            post_logout_redirect_uri: b,
            client_id: this.clientId,
          }).toString()),
          d.toString()
        );
      }
    }
    class ng extends Error {
      constructor() {
        (super('The sign-in session has expired'), (this.name = 'SessionExpiredError'));
      }
    }
    class nh {
      kv;
      key;
      ttlSeconds;
      now;
      refreshing = new Map();
      constructor(a, b, c, d = () => Date.now()) {
        ((this.kv = a), (this.key = b), (this.ttlSeconds = c), (this.now = d));
      }
      get ttl() {
        return this.ttlSeconds;
      }
      async create(a) {
        let b = (function (a = 32) {
          return (0, k.randomBytes)(a).toString('base64url');
        })();
        return (await this.save(b, a), b);
      }
      async save(a, b) {
        var c, d;
        let f,
          g,
          h = l(a);
        await this.kv.set(
          h,
          ((c = this.key),
          (d = JSON.stringify(b)),
          (f = (0, k.randomBytes)(12)),
          (g = (0, k.createCipheriv)('aes-256-gcm', c, f)).setAAD(Buffer.from(h, 'utf8')),
          [f, Buffer.concat([g.update(d, 'utf8'), g.final()]), g.getAuthTag()]
            .map((a) => a.toString('base64url'))
            .join('.')),
          'EX',
          this.ttlSeconds,
        );
      }
      async get(a) {
        if (!a) return null;
        let b = l(a),
          c = await this.kv.get(b);
        if (!c) return null;
        try {
          return JSON.parse(
            (function (a, b, c) {
              let [d, f, g] = b.split('.');
              if (!d || !f || !g) throw Error('Malformed sealed value');
              let h = (0, k.createDecipheriv)('aes-256-gcm', a, Buffer.from(d, 'base64url'));
              return (
                h.setAAD(Buffer.from(c, 'utf8')),
                h.setAuthTag(Buffer.from(g, 'base64url')),
                Buffer.concat([h.update(Buffer.from(f, 'base64url')), h.final()]).toString('utf8')
              );
            })(this.key, c, b),
          );
        } catch {
          return (await this.kv.del(b), null);
        }
      }
      async destroy(a) {
        await this.kv.del(l(a));
      }
      static accessFrom(a, b) {
        return { token: a.access_token, expiresAt: b + 1e3 * a.expires_in };
      }
      async accessToken(a, b, c) {
        let d = await this.get(a);
        if (!d) throw new ng();
        let f = d.access[b];
        if (f && this.fresh(f)) return f.token;
        let g = (this.refreshing.get(a) ?? Promise.resolve())
            .catch(() => void 0)
            .then(async () => {
              let d = await this.get(a);
              if (!d) throw new ng();
              let f = d.access[b];
              return f && this.fresh(f) ? f : this.refresh(a, d, b, c);
            }),
          h = g.then(
            () => void 0,
            () => void 0,
          );
        return (
          this.refreshing.set(a, h),
          h.then(() => {
            this.refreshing.get(a) === h && this.refreshing.delete(a);
          }),
          (await g).token
        );
      }
      fresh(a) {
        return a.expiresAt - 3e4 > this.now();
      }
      async refresh(a, b, c, d) {
        let f;
        if (!b.refreshToken) throw (await this.destroy(a), new ng());
        try {
          f = await d.refresh(b.refreshToken, c);
        } catch {
          throw (await this.destroy(a), new ng());
        }
        let g = nh.accessFrom(f, this.now());
        return (
          await this.save(a, {
            ...b,
            refreshToken: f.refresh_token ?? b.refreshToken,
            access: { ...b.access, [c]: g },
          }),
          g
        );
      }
    }
    var ni = a.i(89115),
      nj = a.i(67385),
      nk = a.i(51015),
      nl = a.i(17664),
      nm = a.i(41612),
      nb = nb;
    let nn = nb.object({
        PUBLIC_URL: nb.url(),
        ACCOUNTS_ISSUER: nb.url(),
        OIDC_CLIENT_ID: nb.string().min(1).default('nexus-account-center'),
        SERVICE_CLIENT_ID: nb.string().min(1).default('nexus-account-center-service'),
        SERVICE_CLIENT_SECRET: nb.string().min(32),
        ACCOUNTS_URL: nb.url(),
        CONTROL_PLANE_URL: nb.url(),
        WEBMAIL_URL: nb.url(),
        MAIL_DOMAINS: nb
          .string()
          .min(3)
          .transform((a) =>
            a
              .split(',')
              .map((a) => a.trim().toLowerCase())
              .filter(Boolean),
          ),
        VALKEY_URL: nb.url(),
        SESSION_KEY: nb
          .string()
          .refine((a) => 32 === Buffer.from(a, 'base64').length, 'must be 32 bytes, base64 encoded'),
        SESSION_TTL_DAYS: nb.coerce.number().int().min(1).max(90).default(14),
      }),
      no = null,
      np = ['urn:nexus:control-plane', 'urn:nexus:accounts'],
      nq = null;
    async function nr() {
      let a = await (function () {
        var a;
        let b, c;
        if (nq) return nq;
        let d = (function (a = process.env) {
            return (no ??= nn.parse(a));
          })(),
          f = Buffer.from(d.SESSION_KEY, 'base64'),
          g = new nm.Redis(d.VALKEY_URL, { maxRetriesPerRequest: 3 }),
          h = new nh(g, f, 86400 * d.SESSION_TTL_DAYS),
          i = new nf(d.ACCOUNTS_ISSUER, d.OIDC_CLIENT_ID);
        return (nq = {
          auth: {
            oidc: i,
            sessions: h,
            key: f,
            publicUrl: d.PUBLIC_URL,
            resources: np,
            scope: 'openid email profile offline_access mailboxes account',
          },
          mailboxes: {
            sessions: h,
            oidc: i,
            controlPlaneUrl: d.CONTROL_PLANE_URL,
            accountsUrl: d.ACCOUNTS_URL,
            fetch: globalThis.fetch,
            serviceToken:
              ((a = {
                issuer: d.ACCOUNTS_ISSUER,
                clientId: d.SERVICE_CLIENT_ID,
                clientSecret: d.SERVICE_CLIENT_SECRET,
              }),
              (b = null),
              (c = a.now ?? Date.now),
              async () => {
                if (b && b.expiresAt - 3e4 > c()) return b.token;
                let d = Buffer.from(
                    `${encodeURIComponent(a.clientId)}:${encodeURIComponent(a.clientSecret)}`,
                  ).toString('base64'),
                  f = await (a.fetch ?? fetch)(`${a.issuer.replace(/\/+$/, '')}/token`, {
                    method: 'POST',
                    headers: {
                      authorization: `Basic ${d}`,
                      'content-type': 'application/x-www-form-urlencoded',
                    },
                    body: new URLSearchParams({
                      grant_type: 'client_credentials',
                      scope: 'accounts:admin',
                      resource: 'urn:nexus:accounts',
                    }).toString(),
                  });
                if (!f.ok) throw Error(`service token refused: HTTP ${f.status}`);
                let g = await f.json();
                if ('string' != typeof g.access_token)
                  throw Error('service token response has no access token');
                let h = 'number' == typeof g.expires_in ? g.expires_in : 300;
                return (b = { token: g.access_token, expiresAt: c() + 1e3 * h }).token;
              }),
          },
          publicOrigin: new URL(d.PUBLIC_URL).origin,
          webmailUrl: d.WEBMAIL_URL,
          domains: d.MAIL_DOMAINS,
          counters: g,
        });
      })().auth.sessions.get((await (0, ni.cookies)()).get('__Host-nm_session')?.value);
      a || (0, nj.redirect)('/auth/login');
      let b = (0, nl.localeFromLanguage)((await (0, ni.headers)()).get('accept-language'));
      return (0, j.jsx)(nk.MailboxManager, { name: a.name || a.email, locale: b });
    }
    a.s(['default', 0, nr, 'dynamic', 0, 'force-dynamic'], 2403);
  },
  59108,
  function (a) {
    a.n(a.i(2403));
  },
  35482,
  (a) => {
    'use strict';
    a.s(['MailboxManager', () => b]);
    let b = (0, a.i(43880).registerClientReference)(
      function () {
        throw Error(
          "Attempted to call MailboxManager() from the server but MailboxManager is on the client. It's not possible to invoke a client function from the server, it can only be rendered as a Component or passed to props of a Client Component.",
        );
      },
      '[project]/apps/account-center/src/components/mailbox-manager.tsx',
      'MailboxManager',
    );
  },
  51015,
  (a) => {
    'use strict';
    var b = a.i(35482);
    a.n(b);
  },
  25330,
  (a, b, c) => {
    'use strict';
    (Object.defineProperty(c, '__esModule', { value: !0 }),
      Object.defineProperty(c, 'isNextRouterError', {
        enumerable: !0,
        get: function () {
          return g;
        },
      }));
    let d = a.r(87715),
      f = a.r(55962);
    function g(a) {
      return (0, f.isRedirectError)(a) || (0, d.isHTTPAccessFallbackError)(a);
    }
    ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
      void 0 === c.default.__esModule &&
      (Object.defineProperty(c.default, '__esModule', { value: !0 }),
      Object.assign(c.default, c),
      (b.exports = c.default));
  },
  75423,
  (a, b, c) => {
    'use strict';
    (Object.defineProperty(c, '__esModule', { value: !0 }),
      Object.defineProperty(c, 'ReadonlyURLSearchParams', {
        enumerable: !0,
        get: function () {
          return f;
        },
      }));
    class d extends Error {
      constructor() {
        (super(
          'Method unavailable on `ReadonlyURLSearchParams`. Read more: https://nextjs.org/docs/app/api-reference/functions/use-search-params#updating-searchparams',
        ),
          Object.defineProperty(this, '__NEXT_ERROR_CODE', {
            value: 'E1174',
            enumerable: !1,
            configurable: !0,
          }));
      }
    }
    class f extends URLSearchParams {
      append() {
        throw new d();
      }
      delete() {
        throw new d();
      }
      set() {
        throw new d();
      }
      sort() {
        throw new d();
      }
    }
    ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
      void 0 === c.default.__esModule &&
      (Object.defineProperty(c.default, '__esModule', { value: !0 }),
      Object.assign(c.default, c),
      (b.exports = c.default));
  },
  38846,
  (a, b, c) => {
    'use strict';
    (Object.defineProperty(c, '__esModule', { value: !0 }),
      Object.defineProperty(c, 'RedirectStatusCode', {
        enumerable: !0,
        get: function () {
          return f;
        },
      }));
    var d,
      f =
        (((d = {})[(d.SeeOther = 303)] = 'SeeOther'),
        (d[(d.TemporaryRedirect = 307)] = 'TemporaryRedirect'),
        (d[(d.PermanentRedirect = 308)] = 'PermanentRedirect'),
        d);
    ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
      void 0 === c.default.__esModule &&
      (Object.defineProperty(c.default, '__esModule', { value: !0 }),
      Object.assign(c.default, c),
      (b.exports = c.default));
  },
  55962,
  (a, b, c) => {
    'use strict';
    Object.defineProperty(c, '__esModule', { value: !0 });
    var d = {
      REDIRECT_ERROR_CODE: function () {
        return h;
      },
      isRedirectError: function () {
        return i;
      },
    };
    for (var f in d) Object.defineProperty(c, f, { enumerable: !0, get: d[f] });
    let g = a.r(38846),
      h = 'NEXT_REDIRECT';
    function i(a) {
      if ('object' != typeof a || null === a || !('digest' in a) || 'string' != typeof a.digest) return !1;
      let b = a.digest.split(';'),
        [c, d] = b,
        f = b.slice(2, -2).join(';'),
        i = Number(b.at(-2));
      return (
        c === h &&
        ('replace' === d || 'push' === d) &&
        'string' == typeof f &&
        !isNaN(i) &&
        i in g.RedirectStatusCode
      );
    }
    ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
      void 0 === c.default.__esModule &&
      (Object.defineProperty(c.default, '__esModule', { value: !0 }),
      Object.assign(c.default, c),
      (b.exports = c.default));
  },
  30375,
  (a, b, c) => {
    'use strict';
    Object.defineProperty(c, '__esModule', { value: !0 });
    var d = {
      actionAsyncStorage: function () {
        return g.actionAsyncStorage;
      },
      workAsyncStorage: function () {
        return h.workAsyncStorage;
      },
      workUnitAsyncStorage: function () {
        return i.workUnitAsyncStorage;
      },
    };
    for (var f in d) Object.defineProperty(c, f, { enumerable: !0, get: d[f] });
    let g = a.r(20635),
      h = a.r(56704),
      i = a.r(32319);
    ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
      void 0 === c.default.__esModule &&
      (Object.defineProperty(c.default, '__esModule', { value: !0 }),
      Object.assign(c.default, c),
      (b.exports = c.default));
  },
  49700,
  (a, b, c) => {
    'use strict';
    Object.defineProperty(c, '__esModule', { value: !0 });
    var d = {
      getRedirectError: function () {
        return j;
      },
      getRedirectStatusCodeFromError: function () {
        return o;
      },
      getRedirectTypeFromError: function () {
        return n;
      },
      getURLFromRedirectError: function () {
        return m;
      },
      permanentRedirect: function () {
        return l;
      },
      redirect: function () {
        return k;
      },
    };
    for (var f in d) Object.defineProperty(c, f, { enumerable: !0, get: d[f] });
    let g = a.r(38846),
      h = a.r(55962),
      i = a.r(30375);
    function j(a, b, c = g.RedirectStatusCode.TemporaryRedirect) {
      let d = Object.defineProperty(Error(h.REDIRECT_ERROR_CODE), '__NEXT_ERROR_CODE', {
        value: 'E394',
        enumerable: !1,
        configurable: !0,
      });
      return ((d.digest = `${h.REDIRECT_ERROR_CODE};${b};${a};${c};`), d);
    }
    function k(a, b) {
      throw j(
        a,
        (b ??= i.actionAsyncStorage?.getStore()?.isAction ? 'push' : 'replace'),
        g.RedirectStatusCode.TemporaryRedirect,
      );
    }
    function l(a, b = 'replace') {
      throw j(a, b, g.RedirectStatusCode.PermanentRedirect);
    }
    function m(a) {
      return (0, h.isRedirectError)(a) ? a.digest.split(';').slice(2, -2).join(';') : null;
    }
    function n(a) {
      if (!(0, h.isRedirectError)(a))
        throw Object.defineProperty(Error('Not a redirect error'), '__NEXT_ERROR_CODE', {
          value: 'E260',
          enumerable: !1,
          configurable: !0,
        });
      return a.digest.split(';', 2)[1];
    }
    function o(a) {
      if (!(0, h.isRedirectError)(a))
        throw Object.defineProperty(Error('Not a redirect error'), '__NEXT_ERROR_CODE', {
          value: 'E260',
          enumerable: !1,
          configurable: !0,
        });
      return Number(a.digest.split(';').at(-2));
    }
    ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
      void 0 === c.default.__esModule &&
      (Object.defineProperty(c.default, '__esModule', { value: !0 }),
      Object.assign(c.default, c),
      (b.exports = c.default));
  },
  87715,
  (a, b, c) => {
    'use strict';
    Object.defineProperty(c, '__esModule', { value: !0 });
    var d = {
      HTTPAccessErrorStatus: function () {
        return g;
      },
      HTTP_ERROR_FALLBACK_ERROR_CODE: function () {
        return i;
      },
      getAccessFallbackErrorTypeByStatus: function () {
        return l;
      },
      getAccessFallbackHTTPStatus: function () {
        return k;
      },
      isHTTPAccessFallbackError: function () {
        return j;
      },
    };
    for (var f in d) Object.defineProperty(c, f, { enumerable: !0, get: d[f] });
    let g = { NOT_FOUND: 404, FORBIDDEN: 403, UNAUTHORIZED: 401 },
      h = new Set(Object.values(g)),
      i = 'NEXT_HTTP_ERROR_FALLBACK';
    function j(a) {
      if ('object' != typeof a || null === a || !('digest' in a) || 'string' != typeof a.digest) return !1;
      let [b, c] = a.digest.split(';');
      return b === i && h.has(Number(c));
    }
    function k(a) {
      return Number(a.digest.split(';')[1]);
    }
    function l(a) {
      switch (a) {
        case 401:
          return 'unauthorized';
        case 403:
          return 'forbidden';
        case 404:
          return 'not-found';
        default:
          return;
      }
    }
    ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
      void 0 === c.default.__esModule &&
      (Object.defineProperty(c.default, '__esModule', { value: !0 }),
      Object.assign(c.default, c),
      (b.exports = c.default));
  },
  69163,
  (a, b, c) => {
    'use strict';
    (Object.defineProperty(c, '__esModule', { value: !0 }),
      Object.defineProperty(c, 'notFound', {
        enumerable: !0,
        get: function () {
          return g;
        },
      }));
    let d = a.r(87715),
      f = `${d.HTTP_ERROR_FALLBACK_ERROR_CODE};404`;
    function g() {
      let a = Object.defineProperty(Error(f), '__NEXT_ERROR_CODE', {
        value: 'E1041',
        enumerable: !1,
        configurable: !0,
      });
      throw ((a.digest = f), a);
    }
    ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
      void 0 === c.default.__esModule &&
      (Object.defineProperty(c.default, '__esModule', { value: !0 }),
      Object.assign(c.default, c),
      (b.exports = c.default));
  },
  67519,
  (a, b, c) => {
    'use strict';
    function d() {
      throw Object.defineProperty(
        Error(
          '`forbidden()` is experimental and only allowed to be enabled when `experimental.authInterrupts` is enabled.',
        ),
        '__NEXT_ERROR_CODE',
        { value: 'E488', enumerable: !1, configurable: !0 },
      );
    }
    (Object.defineProperty(c, '__esModule', { value: !0 }),
      Object.defineProperty(c, 'forbidden', {
        enumerable: !0,
        get: function () {
          return d;
        },
      }),
      a.r(87715).HTTP_ERROR_FALLBACK_ERROR_CODE,
      ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
        void 0 === c.default.__esModule &&
        (Object.defineProperty(c.default, '__esModule', { value: !0 }),
        Object.assign(c.default, c),
        (b.exports = c.default)));
  },
  51747,
  (a, b, c) => {
    'use strict';
    function d() {
      throw Object.defineProperty(
        Error(
          '`unauthorized()` is experimental and only allowed to be used when `experimental.authInterrupts` is enabled.',
        ),
        '__NEXT_ERROR_CODE',
        { value: 'E411', enumerable: !1, configurable: !0 },
      );
    }
    (Object.defineProperty(c, '__esModule', { value: !0 }),
      Object.defineProperty(c, 'unauthorized', {
        enumerable: !0,
        get: function () {
          return d;
        },
      }),
      a.r(87715).HTTP_ERROR_FALLBACK_ERROR_CODE,
      ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
        void 0 === c.default.__esModule &&
        (Object.defineProperty(c.default, '__esModule', { value: !0 }),
        Object.assign(c.default, c),
        (b.exports = c.default)));
  },
  94240,
  (a, b, c) => {
    'use strict';
    (Object.defineProperty(c, '__esModule', { value: !0 }),
      Object.defineProperty(c, 'unstable_rethrow', {
        enumerable: !0,
        get: function () {
          return function a(b) {
            if (
              (0, h.isNextRouterError)(b) ||
              (0, g.isBailoutToCSRError)(b) ||
              (0, j.isDynamicServerError)(b) ||
              (0, i.isDynamicPostpone)(b) ||
              (0, f.isPostpone)(b) ||
              (0, d.isHangingPromiseRejectionError)(b) ||
              (0, i.isPrerenderInterruptedError)(b)
            )
              throw b;
            b instanceof Error && 'cause' in b && a(b.cause);
          };
        },
      }));
    let d = a.r(40828),
      f = a.r(54229),
      g = a.r(25560),
      h = a.r(25330),
      i = a.r(18921),
      j = a.r(3330);
    ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
      void 0 === c.default.__esModule &&
      (Object.defineProperty(c.default, '__esModule', { value: !0 }),
      Object.assign(c.default, c),
      (b.exports = c.default));
  },
  67385,
  (a, b, c) => {
    'use strict';
    Object.defineProperty(c, '__esModule', { value: !0 });
    var d = {
      ReadonlyURLSearchParams: function () {
        return g.ReadonlyURLSearchParams;
      },
      RedirectType: function () {
        return n;
      },
      forbidden: function () {
        return j.forbidden;
      },
      notFound: function () {
        return i.notFound;
      },
      permanentRedirect: function () {
        return h.permanentRedirect;
      },
      redirect: function () {
        return h.redirect;
      },
      unauthorized: function () {
        return k.unauthorized;
      },
      unstable_isUnrecognizedActionError: function () {
        return m;
      },
      unstable_rethrow: function () {
        return l.unstable_rethrow;
      },
    };
    for (var f in d) Object.defineProperty(c, f, { enumerable: !0, get: d[f] });
    let g = a.r(75423),
      h = a.r(49700),
      i = a.r(69163),
      j = a.r(67519),
      k = a.r(51747),
      l = a.r(94240);
    function m() {
      throw Object.defineProperty(
        Error('`unstable_isUnrecognizedActionError` can only be used on the client.'),
        '__NEXT_ERROR_CODE',
        { value: 'E776', enumerable: !1, configurable: !0 },
      );
    }
    let n = { push: 'push', replace: 'replace' };
    ('function' == typeof c.default || ('object' == typeof c.default && null !== c.default)) &&
      void 0 === c.default.__esModule &&
      (Object.defineProperty(c.default, '__esModule', { value: !0 }),
      Object.assign(c.default, c),
      (b.exports = c.default));
  },
  54229,
  (a, b, c) => {
    'use strict';
    (Object.defineProperty(c, '__esModule', { value: !0 }),
      Object.defineProperty(c, 'isPostpone', {
        enumerable: !0,
        get: function () {
          return f;
        },
      }));
    let d = Symbol.for('react.postpone');
    function f(a) {
      return 'object' == typeof a && null !== a && a.$$typeof === d;
    }
  },
];

//# sourceMappingURL=_1jeco1l._.js.map
