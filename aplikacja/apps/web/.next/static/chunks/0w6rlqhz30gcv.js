(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([
  'object' == typeof document ? document.currentScript : void 0,
  63003,
  (e) => {
    'use strict';
    let t, n;
    var i,
      s = e.i(78029);
    let a = ['#6A45F5', '#B3261E', '#1B6E3E', '#8A4F00', '#33207F', '#5733D6', '#3F424D', '#4527AD'];
    function r({ name: e, email: t, size: n = 32 }) {
      let i, l, o;
      return (0, s.jsx)('span', {
        'aria-hidden': 'true',
        className: 'nm-avatar',
        style: {
          width: n,
          height: n,
          background: (function (e) {
            let t = 0;
            for (let n of e.toLowerCase()) t = (31 * t + (n.codePointAt(0) ?? 0)) >>> 0;
            return a[t % a.length] ?? a[0];
          })(t),
          fontSize: Math.round(0.42 * n),
        },
        children:
          ((l = (i = (e ?? '')
            .replace(/["'()]/g, '')
            .trim()
            .split(/\s+/)
            .filter(Boolean))[0]),
          (o = i.length > 1 ? i[i.length - 1] : void 0),
          l
            ? `${Array.from(l)[0] ?? ''}${o ? (Array.from(o)[0] ?? '') : ''}`.toUpperCase()
            : (Array.from(t)[0] ?? '?').toUpperCase()),
      });
    }
    var l = e.i(63555),
      o = e.i(96545);
    function c(e, t, n) {
      let i,
        s = n.initialDeps ?? [],
        a = !0;
      function r() {
        let r = e();
        return (
          (r.length !== s.length || r.some((e, t) => s[t] !== e)) &&
            ((s = r),
            (i = t(...r)),
            (null == n ? void 0 : n.onChange) && !(a && n.skipInitialOnChange) && n.onChange(i),
            (a = !1)),
          i
        );
      }
      return (
        (r.updateDeps = (e) => {
          s = e;
        }),
        r
      );
    }
    function u(e, t) {
      if (void 0 !== e) return e;
      throw Error(`Unexpected undefined${t ? `: ${t}` : ''}`);
    }
    let d = (e, t) => 1.01 > Math.abs(e - t),
      h = () => {
        if (void 0 !== t) return t;
        if ('u' < typeof navigator) return (t = !1);
        if (/iP(hone|od|ad)/.test(navigator.userAgent)) return (t = !0);
        let e = navigator.maxTouchPoints;
        return (t = 'MacIntel' === navigator.platform && void 0 !== e && e > 0);
      },
      m = (e) => {
        let { offsetWidth: t, offsetHeight: n } = e;
        return { width: t, height: n };
      },
      f = (e) => e,
      p = (e) => {
        let t = Math.max(e.startIndex - e.overscan, 0),
          n = Math.min(e.endIndex + e.overscan, e.count - 1) - t + 1,
          i = Array(n);
        for (let e = 0; e < n; e++) i[e] = t + e;
        return i;
      },
      g = (e, t) => {
        let n = e.scrollElement;
        if (!n) return;
        let i = e.targetWindow;
        if (!i) return;
        let s = (e) => {
          let { width: n, height: i } = e;
          t({ width: Math.round(n), height: Math.round(i) });
        };
        if ((s(m(n)), !i.ResizeObserver)) return () => {};
        let a = new i.ResizeObserver((t) => {
          let i = () => {
            let e = t[0];
            if (null == e ? void 0 : e.borderBoxSize) {
              let t = e.borderBoxSize[0];
              if (t) return void s({ width: t.inlineSize, height: t.blockSize });
            }
            s(m(n));
          };
          e.options.useAnimationFrameWithResizeObserver ? requestAnimationFrame(i) : i();
        });
        return (
          a.observe(n, { box: 'border-box' }),
          () => {
            a.unobserve(n);
          }
        );
      },
      y = { passive: !0 },
      b = 'u' < typeof window || 'onscrollend' in window,
      w = (e, t) =>
        ((e, t, n) => {
          var i, s;
          let a,
            r = e.scrollElement;
          if (!r) return;
          let l = e.targetWindow;
          if (!l) return;
          let o = e.options.useScrollendEvent && b,
            c = 0,
            u = o
              ? null
              : ((i = () => t(n(r), !1)),
                (s = e.options.isScrollingResetDelay),
                Object.assign(
                  function (...e) {
                    (l.clearTimeout(a), (a = l.setTimeout(() => i.apply(this, e), s)));
                  },
                  {
                    cancel: () => {
                      l.clearTimeout(a);
                    },
                  },
                )),
            d = (e) => () => {
              ((c = n(r)), null == u || u(), t(c, e));
            },
            h = d(!0),
            m = d(!1);
          return (
            r.addEventListener('scroll', h, y),
            o && r.addEventListener('scrollend', m, y),
            () => {
              (r.removeEventListener('scroll', h),
                o && r.removeEventListener('scrollend', m),
                null == u || u.cancel());
            }
          );
        })(e, t, (t) => {
          let { horizontal: n, isRtl: i } = e.options;
          return n ? t.scrollLeft * ((i && -1) || 1) : t.scrollTop;
        }),
      x = (e, t, n) => {
        if (n.options.useCachedMeasurements) {
          let t = n.indexFromElement(e),
            i = n.options.getItemKey(t);
          return n.itemSizeCache.get(i) ?? n.options.estimateSize(t);
        }
        if (null == t ? void 0 : t.borderBoxSize) {
          let e = t.borderBoxSize[0];
          if (e) return Math.round(e[n.options.horizontal ? 'inlineSize' : 'blockSize']);
        }
        if (!t) {
          let t = n.indexFromElement(e),
            i = n.options.getItemKey(t),
            s = n.itemSizeCache.get(i);
          if (void 0 !== s) return s;
        }
        return e[n.options.horizontal ? 'offsetWidth' : 'offsetHeight'];
      },
      v = (e, { adjustments: t = 0, behavior: n }, i) => {
        var s, a;
        null == (a = null == (s = i.scrollElement) ? void 0 : s.scrollTo) ||
          a.call(s, { [i.options.horizontal ? 'left' : 'top']: e + t, behavior: n });
      };
    class S {
      constructor(e) {
        ((this.unsubs = []),
          (this.scrollElement = null),
          (this.targetWindow = null),
          (this.isScrolling = !1),
          (this.scrollState = null),
          (this.measurementsCache = []),
          (this._singleLaneMeasurements = null),
          (this.itemSizeCache = new Map()),
          (this.itemSizeCacheVersion = 0),
          (this.laneAssignments = new Map()),
          (this.pendingMin = null),
          (this.prevLanes = void 0),
          (this.lanesChangedFlag = !1),
          (this.lanesSettling = !1),
          (this.pendingScrollAnchor = null),
          (this.scrollRect = null),
          (this.scrollOffset = null),
          (this.scrollDirection = null),
          (this.scrollAdjustments = 0),
          (this._iosDeferredAdjustment = 0),
          (this._iosTouching = !1),
          (this._iosJustTouchEnded = !1),
          (this._iosTouchEndTimerId = null),
          (this._intendedScrollOffset = null),
          (this._clampedAdjustment = null),
          (this.elementsCache = new Map()),
          (this.now = () => {
            var e, t, n;
            return (
              (null ==
              (n = null == (t = null == (e = this.targetWindow) ? void 0 : e.performance) ? void 0 : t.now)
                ? void 0
                : n.call(t)) ?? Date.now()
            );
          }),
          (this.observer = (() => {
            let e = null,
              t = () =>
                e ||
                (this.targetWindow && this.targetWindow.ResizeObserver
                  ? (e = new this.targetWindow.ResizeObserver((e) => {
                      e.forEach((e) => {
                        let t = () => {
                          let t = e.target,
                            n = this.indexFromElement(t);
                          if (!t.isConnected) {
                            for (let [e, n] of (this.observer.unobserve(t), this.elementsCache))
                              if (n === t) {
                                this.elementsCache.delete(e);
                                break;
                              }
                            return;
                          }
                          this.isIndexInRange(n) &&
                            this.shouldMeasureDuringScroll(n) &&
                            this.resizeItem(n, this.options.measureElement(t, e, this));
                        };
                        this.options.useAnimationFrameWithResizeObserver ? requestAnimationFrame(t) : t();
                      });
                    }))
                  : null);
            return {
              disconnect: () => {
                var n;
                (null == (n = t()) || n.disconnect(), (e = null));
              },
              observe: (e) => {
                var n;
                return null == (n = t()) ? void 0 : n.observe(e, { box: 'border-box' });
              },
              unobserve: (e) => {
                var n;
                return null == (n = t()) ? void 0 : n.unobserve(e);
              },
            };
          })()),
          (this.range = null),
          (this.setOptions = (e) => {
            var t;
            let n = {
              debug: !1,
              initialOffset: 0,
              overscan: 1,
              paddingStart: 0,
              paddingEnd: 0,
              scrollPaddingStart: 0,
              scrollPaddingEnd: 0,
              horizontal: !1,
              getItemKey: f,
              rangeExtractor: p,
              onChange: () => {},
              measureElement: x,
              initialRect: { width: 0, height: 0 },
              scrollMargin: 0,
              gap: 0,
              indexAttribute: 'data-index',
              initialMeasurementsCache: [],
              lanes: 1,
              anchorTo: 'start',
              followOnAppend: !1,
              scrollEndThreshold: 1,
              isScrollingResetDelay: 150,
              enabled: !0,
              isRtl: !1,
              useScrollendEvent: !1,
              useAnimationFrameWithResizeObserver: !1,
              laneAssignmentMode: 'estimate',
              useCachedMeasurements: !1,
            };
            for (let t in e) {
              let i = e[t];
              void 0 !== i && (n[t] = i);
            }
            let i = this.options,
              s = null,
              a = null,
              r = !1;
            if (
              void 0 !== i &&
              i.enabled &&
              n.enabled &&
              'end' === n.anchorTo &&
              null !== this.scrollElement
            ) {
              let e = i.count,
                l = n.count,
                o = this.getMeasurements(),
                c = (null == (t = this._singleLaneMeasurements) ? void 0 : t.items) ?? o,
                u = (e) => {
                  var t;
                  return 'object' == typeof (t = c[e]) ? t.key : t;
                },
                d = e > 0 ? u(0) : null,
                h = e > 0 ? u(e - 1) : null;
              if (l !== e || (e > 0 && l > 0 && (n.getItemKey(0) !== d || n.getItemKey(l - 1) !== h))) {
                r = !0;
                let t = e > 0 ? (this.getVirtualItemForOffset(this.getScrollOffset()) ?? o[0]) : null;
                t && (s = [t.key, this.getScrollOffset() - t.start]);
                let c = !0 === n.followOnAppend ? 'auto' : n.followOnAppend || null;
                c &&
                  l > 0 &&
                  this.isAtEnd(i.scrollEndThreshold) &&
                  (0 === e || n.getItemKey(l - 1) !== h) &&
                  (l > e ||
                    (function (e, t, n, i) {
                      if (0 === t) return !1;
                      let s = i(0),
                        a = new Set(),
                        r = 0;
                      for (; r < e;) {
                        let e = n(r);
                        if (e === s) break;
                        (a.add(e), r++);
                      }
                      let l = e - r;
                      if (0 === l || l >= t) return !1;
                      for (let e = 0; e < l; e++) if (i(e) !== n(r + e)) return !1;
                      for (let e = l; e < t; e++) if (a.has(i(e))) return !1;
                      return !0;
                    })(e, l, u, n.getItemKey)) &&
                  (a = c);
              }
            }
            ((this.options = n), r && ((this.pendingMin = 0), this.itemSizeCacheVersion++));
            let l = !1,
              o = 0;
            if (s && null !== this.scrollOffset) {
              let [e, t] = s,
                n = this.getMeasurements(),
                { count: i, getItemKey: r } = this.options,
                c = 0;
              for (; c < i && r(c) !== e;) c++;
              if (c < i) {
                let e = n[c];
                if (e) {
                  let n = Math.max(0, e.start + t);
                  a ||
                    n === this.scrollOffset ||
                    ((o = n - this.scrollOffset), (this.scrollOffset = n), (l = !0));
                }
              }
            }
            (l || a) && (this.pendingScrollAnchor = [l ? s[0] : null, l ? s[1] : 0, a, o]);
          }),
          (this.notify = (e) => {
            var t, n;
            null == (n = (t = this.options).onChange) || n.call(t, this, e);
          }),
          (this.maybeNotify = c(
            () => (
              this.calculateRange(),
              [
                this.isScrolling,
                this.range ? this.range.startIndex : null,
                this.range ? this.range.endIndex : null,
              ]
            ),
            (e) => {
              this.notify(e);
            },
            {
              key: !1,
              debug: () => this.options.debug,
              initialDeps: [
                this.isScrolling,
                this.range ? this.range.startIndex : null,
                this.range ? this.range.endIndex : null,
              ],
            },
          )),
          (this.cleanup = () => {
            (this.unsubs.filter(Boolean).forEach((e) => e()),
              (this.unsubs = []),
              this.observer.disconnect(),
              null != this.rafId &&
                this.targetWindow &&
                (this.targetWindow.cancelAnimationFrame(this.rafId), (this.rafId = null)),
              (this.scrollState = null),
              (this.isScrolling = !1),
              (this.scrollDirection = null),
              (this._iosDeferredAdjustment = 0),
              (this._iosTouching = !1),
              (this._iosJustTouchEnded = !1),
              (this._clampedAdjustment = null),
              (this.scrollElement = null),
              (this.targetWindow = null));
          }),
          (this._didMount = () => () => {
            this.cleanup();
          }),
          (this._willUpdate = () => {
            var e, t;
            let n = this.options.enabled ? this.options.getScrollElement() : null;
            if (this.scrollElement !== n) {
              if ((this.cleanup(), !n)) return void this.maybeNotify();
              if (
                ((this.scrollElement = n),
                this.scrollElement && 'ownerDocument' in this.scrollElement
                  ? (this.targetWindow = this.scrollElement.ownerDocument.defaultView)
                  : (this.targetWindow = (null == (e = this.scrollElement) ? void 0 : e.window) ?? null),
                this.elementsCache.forEach((e) => {
                  this.observer.observe(e);
                }),
                this.unsubs.push(
                  this.options.observeElementRect(this, (e) => {
                    ((this.scrollRect = e), this.maybeNotify());
                  }),
                ),
                this.unsubs.push(
                  this.options.observeElementOffset(this, (e, t) => {
                    if (t && null === this._intendedScrollOffset && e === this.scrollOffset) return;
                    (null !== this._intendedScrollOffset &&
                      1.5 > Math.abs(e - this._intendedScrollOffset) &&
                      (e = this._intendedScrollOffset),
                      (this._intendedScrollOffset = null),
                      null !== this._clampedAdjustment &&
                        Math.abs(e - this._clampedAdjustment.maxAtWrite) >= 1.5 &&
                        (this._clampedAdjustment = null),
                      (this.scrollAdjustments = 0));
                    let n = this.getScrollOffset();
                    ((this.scrollDirection = t
                      ? n === e
                        ? this.scrollDirection
                        : n < e
                          ? 'forward'
                          : 'backward'
                      : null),
                      (this.scrollOffset = e),
                      (this.isScrolling = t),
                      this._flushIosDeferredIfReady(),
                      this.scrollState && this.scheduleScrollReconcile(),
                      this.maybeNotify());
                  }),
                ),
                'addEventListener' in this.scrollElement)
              ) {
                let e = this.scrollElement,
                  t = () => {
                    ((this._iosTouching = !0),
                      (this._iosJustTouchEnded = !1),
                      null !== this._iosTouchEndTimerId &&
                        null != this.targetWindow &&
                        (this.targetWindow.clearTimeout(this._iosTouchEndTimerId),
                        (this._iosTouchEndTimerId = null)));
                  },
                  n = () => {
                    ((this._iosTouching = !1),
                      h() &&
                        null != this.targetWindow &&
                        ((this._iosJustTouchEnded = !0),
                        (this._iosTouchEndTimerId = this.targetWindow.setTimeout(() => {
                          ((this._iosJustTouchEnded = !1),
                            (this._iosTouchEndTimerId = null),
                            this._flushIosDeferredIfReady());
                        }, 150))));
                  };
                (e.addEventListener('touchstart', t, y),
                  e.addEventListener('touchend', n, y),
                  this.unsubs.push(() => {
                    (e.removeEventListener('touchstart', t),
                      e.removeEventListener('touchend', n),
                      null !== this._iosTouchEndTimerId &&
                        null != this.targetWindow &&
                        (this.targetWindow.clearTimeout(this._iosTouchEndTimerId),
                        (this._iosTouchEndTimerId = null)));
                  }));
              }
              this._scrollToOffset(this.getScrollOffset(), { adjustments: void 0, behavior: void 0 });
            }
            let i = this.pendingScrollAnchor;
            if (((this.pendingScrollAnchor = null), i && this.scrollElement && this.options.enabled)) {
              let [e, n, s, a] = i;
              (null !== e &&
                !s &&
                (h() && (this.isScrolling || this._iosTouching || this._iosJustTouchEnded)
                  ? 0 !== a && (this._iosDeferredAdjustment += a)
                  : ((null == (t = this.scrollState) ? void 0 : t.behavior) !== 'smooth' ||
                      d(this.getScrollOffset() - a, this.scrollState.lastTargetOffset)) &&
                    this._scrollToOffset(this.getScrollOffset(), { adjustments: void 0, behavior: void 0 })),
                s && this.scrollToEnd({ behavior: s }));
            }
            this._retryClampedAdjustment();
          }),
          (this._retryClampedAdjustment = () => {
            if (null === this._clampedAdjustment || !this.scrollElement || !this.options.enabled) return;
            let { target: e, maxAtWrite: t } = this._clampedAdjustment,
              n = this.getMaxScrollOffset();
            n > t + 0.5 &&
              ((this._clampedAdjustment = e > n + 0.5 ? { target: e, maxAtWrite: n } : null),
              this._scrollToOffset(e, { adjustments: void 0, behavior: void 0 }));
          }),
          (this._flushIosDeferredIfReady = () => {
            if (
              0 === this._iosDeferredAdjustment ||
              this.isScrolling ||
              this._iosTouching ||
              this._iosJustTouchEnded
            )
              return;
            let e = this.getScrollOffset(),
              t = this.getMaxScrollOffset();
            if (e < 0 || e > t) return;
            if (this._iosDeferredAdjustment < 0 && e >= t - 1) {
              this._iosDeferredAdjustment = 0;
              return;
            }
            let n = this._iosDeferredAdjustment;
            ((this._iosDeferredAdjustment = 0),
              this._scrollToOffset(e, { adjustments: (this.scrollAdjustments += n), behavior: void 0 }));
          }),
          (this.rafId = null),
          (this.getSize = () =>
            this.options.enabled
              ? ((this.scrollRect = this.scrollRect ?? this.options.initialRect),
                this.scrollRect[this.options.horizontal ? 'width' : 'height'])
              : ((this.scrollRect = null), 0)),
          (this.getScrollOffset = () =>
            this.options.enabled
              ? ((this.scrollOffset =
                  this.scrollOffset ??
                  ('function' == typeof this.options.initialOffset
                    ? this.options.initialOffset()
                    : this.options.initialOffset)),
                this.scrollOffset)
              : ((this.scrollOffset = null), 0)),
          (this.getMeasurementOptions = c(
            () => [
              this.options.count,
              this.options.paddingStart,
              this.options.scrollMargin,
              this.options.getItemKey,
              this.options.enabled,
              this.options.lanes,
              this.options.laneAssignmentMode,
              this.options.gap,
            ],
            (e, t, n, i, s, a, r, l) => (
              void 0 !== this.prevLanes && this.prevLanes !== a && (this.lanesChangedFlag = !0),
              (this.prevLanes = a),
              (this.pendingMin = null),
              {
                count: e,
                paddingStart: t,
                scrollMargin: n,
                getItemKey: i,
                enabled: s,
                lanes: a,
                laneAssignmentMode: r,
                gap: l,
              }
            ),
            { key: !1 },
          )),
          (this.isIndexInRange = (e) => e >= 0 && e < this.options.count),
          (this.getMeasurements = c(
            () => [this.getMeasurementOptions(), this.itemSizeCacheVersion],
            (
              {
                count: e,
                paddingStart: t,
                scrollMargin: n,
                getItemKey: i,
                enabled: s,
                lanes: a,
                laneAssignmentMode: r,
                gap: l,
              },
              o,
            ) => {
              var c, u;
              let d = this.itemSizeCache;
              if (!s)
                return (
                  (this.measurementsCache = []),
                  (this._singleLaneMeasurements = null),
                  this.itemSizeCache.clear(),
                  this.laneAssignments.clear(),
                  []
                );
              if (this.laneAssignments.size > e)
                for (let t of this.laneAssignments.keys()) t >= e && this.laneAssignments.delete(t);
              (this.lanesChangedFlag &&
                ((this.lanesChangedFlag = !1),
                (this.lanesSettling = !0),
                (this.measurementsCache = []),
                (this._singleLaneMeasurements = null),
                this.itemSizeCache.clear(),
                this.laneAssignments.clear(),
                (this.pendingMin = null)),
                0 !== this.measurementsCache.length ||
                  this.lanesSettling ||
                  ((this.measurementsCache = this.options.initialMeasurementsCache),
                  this.measurementsCache.forEach((e) => {
                    this.itemSizeCache.set(e.key, e.size);
                  })));
              let h = this.lanesSettling ? 0 : (this.pendingMin ?? 0);
              if (
                ((this.pendingMin = null),
                this.lanesSettling && this.measurementsCache.length === e && (this.lanesSettling = !1),
                1 === a)
              ) {
                let s,
                  a,
                  r = 2 * e,
                  o = null == (c = this._singleLaneMeasurements) ? void 0 : c.flat;
                if (!o || o.length < r) {
                  let e = new Float64Array(r);
                  (o && h > 0 && e.set(o.subarray(0, 2 * h)), (o = e));
                }
                let m = 0 === h ? Array(e) : this._singleLaneMeasurements.items.slice();
                if (0 === h) s = t + n;
                else {
                  let e = h - 1;
                  s = o[2 * e] + o[2 * e + 1] + l;
                }
                for (let t = h; t < e; t++) {
                  let e = i(t);
                  m[t] = e;
                  let n = d.get(e),
                    a = 'number' == typeof n ? n : this.options.estimateSize(t);
                  ((o[2 * t] = s), (o[2 * t + 1] = a), (s += a + l));
                }
                this._singleLaneMeasurements = { flat: o, items: m };
                let f =
                  ((u = o),
                  (a = m.length),
                  new Proxy(m, {
                    get(e, t, n) {
                      if ('string' == typeof t) {
                        let n = t.charCodeAt(0);
                        if (n >= 48 && n <= 57) {
                          let n = +t;
                          if (Number.isInteger(n) && n >= 0 && n < a) {
                            let t = e[n];
                            if ('object' != typeof t) {
                              let i = u[2 * n];
                              t = e[n] = {
                                index: n,
                                key: t,
                                start: i,
                                size: u[2 * n + 1],
                                end: i + u[2 * n + 1],
                                lane: 0,
                              };
                            }
                            return t;
                          }
                        }
                        if ('length' === t) return a;
                      }
                      return Reflect.get(e, t, n);
                    },
                  }));
                return ((this.measurementsCache = f), f);
              }
              let m = this.measurementsCache.slice(0, h),
                f = Array(a).fill(void 0),
                p = new Float64Array(a),
                g = 0;
              for (let e = 0; e < h; e++) {
                let t = m[e];
                t && (void 0 === f[t.lane] && g++, (f[t.lane] = e), (p[t.lane] = t.end));
              }
              for (let s = h; s < e; s++) {
                let e,
                  o,
                  c = i(s),
                  u = this.laneAssignments.get(s),
                  h = 'estimate' === r || d.has(c);
                if (void 0 !== u && this.options.lanes > 1) {
                  let i = f[(e = u)],
                    s = void 0 !== i ? m[i] : void 0;
                  o = s ? s.end + l : t + n;
                } else if (g === a) {
                  let t = 0,
                    n = p[0],
                    i = f[0];
                  for (let e = 1; e < a; e++) {
                    let s = p[e];
                    (s < n || (s === n && f[e] < i)) && ((t = e), (n = s), (i = f[e]));
                  }
                  ((e = t), (o = n + l), h && this.laneAssignments.set(s, e));
                } else ((e = s % this.options.lanes), (o = t + n), h && this.laneAssignments.set(s, e));
                let y = d.get(c),
                  b = 'number' == typeof y ? y : this.options.estimateSize(s),
                  w = o + b;
                ((m[s] = { index: s, start: o, size: b, end: w, key: c, lane: e }),
                  void 0 === f[e] && g++,
                  (f[e] = s),
                  (p[e] = w));
              }
              return ((this.measurementsCache = m), m);
            },
            { key: !1, debug: () => this.options.debug },
          )),
          (this.calculateRange = c(
            () => [this.getMeasurements(), this.getSize(), this.getScrollOffset(), this.options.lanes],
            (e, t, n, i) =>
              0 === e.length || 0 === t
                ? ((this.range = null), null)
                : ((this.range = (function (e, t, n, i, s) {
                    let a = e.length - 1;
                    if (e.length <= i) return { startIndex: 0, endIndex: a };
                    if (1 === i && null !== s) {
                      let e = (function (e, t, n) {
                          let i = 0;
                          for (; i <= t;) {
                            let s = ((i + t) / 2) | 0,
                              a = e[2 * s];
                            if (a < n) i = s + 1;
                            else {
                              if (!(a > n)) return s;
                              t = s - 1;
                            }
                          }
                          return i > 0 ? i - 1 : 0;
                        })(s, a, n),
                        i = e,
                        r = n + t;
                      for (; i < a && s[2 * i] + s[2 * i + 1] < r;) i++;
                      return { startIndex: e, endIndex: i };
                    }
                    let r = E(0, a, (t) => e[t].start, n),
                      l = r;
                    if (1 === i) for (; l < a && e[l].end < n + t;) l++;
                    else if (i > 1) {
                      let s = Array(i).fill(0);
                      for (; l < a && s.some((e) => e < n + t);) {
                        let t = e[l];
                        ((s[t.lane] = t.end), l++);
                      }
                      let o = Array(i).fill(n + t);
                      for (; r >= 0 && o.some((e) => e >= n);) {
                        let t = e[r];
                        ((o[t.lane] = t.start), r--);
                      }
                      ((r = Math.max(0, r - (r % i))), (l = Math.min(a, l + (i - 1 - (l % i)))));
                    }
                    return { startIndex: r, endIndex: l };
                  })(
                    e,
                    t,
                    n,
                    i,
                    1 === i && null !== this._singleLaneMeasurements
                      ? this._singleLaneMeasurements.flat
                      : null,
                  )),
                  this.range),
            { key: !1, debug: () => this.options.debug },
          )),
          (this.getVirtualIndexes = c(
            () => {
              let e = null,
                t = null,
                n = this.calculateRange();
              return (
                n && ((e = n.startIndex), (t = n.endIndex)),
                this.maybeNotify.updateDeps([this.isScrolling, e, t]),
                [this.options.rangeExtractor, this.options.overscan, this.options.count, e, t]
              );
            },
            (e, t, n, i, s) =>
              null === i || null === s ? [] : e({ startIndex: i, endIndex: s, overscan: t, count: n }),
            { key: !1, debug: () => this.options.debug },
          )),
          (this.indexFromElement = (e) => {
            let t = this.options.indexAttribute,
              n = e.getAttribute(t);
            return n
              ? parseInt(n, 10)
              : (console.warn(`Missing attribute name '${t}={index}' on measured element.`), -1);
          }),
          (this.shouldMeasureDuringScroll = (e) => {
            var t;
            if (!this.scrollState || 'smooth' !== this.scrollState.behavior) return !0;
            let n =
              this.scrollState.index ??
              (null == (t = this.getVirtualItemForOffset(this.scrollState.lastTargetOffset))
                ? void 0
                : t.index);
            if (void 0 !== n && this.range) {
              let t = Math.max(
                  this.options.overscan,
                  Math.ceil((this.range.endIndex - this.range.startIndex) / 2),
                ),
                i = Math.max(0, n - t),
                s = Math.min(this.options.count - 1, n + t);
              return e >= i && e <= s;
            }
            return !0;
          }),
          (this.measureElement = (e) => {
            if (!e)
              return void this.elementsCache.forEach((e, t) => {
                e.isConnected || (this.observer.unobserve(e), this.elementsCache.delete(t));
              });
            let t = this.indexFromElement(e);
            if (!this.isIndexInRange(t)) return;
            let n = this.options.getItemKey(t),
              i = this.elementsCache.get(n);
            (i !== e &&
              (i && this.observer.unobserve(i), this.observer.observe(e), this.elementsCache.set(n, e)),
              (!this.isScrolling || this.scrollState) &&
                this.shouldMeasureDuringScroll(t) &&
                this.resizeItem(t, this.options.measureElement(e, void 0, this)));
          }),
          (this.resizeItem = (e, t) => {
            var n, i, s;
            let a, r, l;
            if (!this.isIndexInRange(e)) return;
            let o = null == (n = this._singleLaneMeasurements) ? void 0 : n.flat;
            if (1 === this.options.lanes && null != o)
              ((l = this.options.getItemKey(e)), (r = o[2 * e]), (a = o[2 * e + 1]));
            else {
              let t = this.measurementsCache[e];
              if (!t) return;
              ((l = t.key), (r = t.start), (a = t.size));
            }
            let c = this.itemSizeCache.get(l) ?? a,
              u = t - c;
            if (0 !== u) {
              let n =
                  'end' === this.options.anchorTo &&
                  (null == (i = this.scrollState) ? void 0 : i.behavior) !== 'smooth' &&
                  this.getVirtualDistanceFromEnd() <= this.options.scrollEndThreshold,
                o = n ? this.getTotalSize() : 0,
                d = this.getScrollOffset() + this.scrollAdjustments,
                h = this.itemSizeCache.has(l) ? r + c <= d && 'backward' !== this.scrollDirection : r < d,
                m =
                  (null == (s = this.scrollState) ? void 0 : s.behavior) !== 'smooth' &&
                  (void 0 !== this.shouldAdjustScrollPositionOnItemSizeChange
                    ? this.shouldAdjustScrollPositionOnItemSizeChange(
                        this.measurementsCache[e] ?? {
                          index: e,
                          key: l,
                          start: r,
                          size: a,
                          end: r + a,
                          lane: 0,
                        },
                        u,
                        this,
                      )
                    : h);
              ((null === this.pendingMin || e < this.pendingMin) && (this.pendingMin = e),
                this.itemSizeCache.set(l, t),
                this.itemSizeCacheVersion++);
              let f = !1;
              (n
                ? (f = this.applyScrollAdjustment(this.getTotalSize() - o))
                : m && (f = this.applyScrollAdjustment(u)),
                this.notify(f),
                this._retryClampedAdjustment());
            }
          }),
          (this.getVirtualItems = c(
            () => [this.getVirtualIndexes(), this.getMeasurements()],
            (e, t) => {
              let n = [];
              for (let i = 0, s = e.length; i < s; i++) {
                let s = t[e[i]];
                n.push(s);
              }
              return n;
            },
            { key: !1, debug: () => this.options.debug },
          )),
          (this.getVirtualItemForOffset = (e) => {
            var t;
            let n = this.getMeasurements();
            if (0 === n.length) return;
            let i = null == (t = this._singleLaneMeasurements) ? void 0 : t.flat,
              s = 1 === this.options.lanes && null != i,
              a = E(0, n.length - 1, s ? (e) => i[2 * e] : (e) => u(n[e]).start, e);
            return u(n[a]);
          }),
          (this.getMaxScrollOffset = () => {
            if (!this.scrollElement) return 0;
            if ('scrollHeight' in this.scrollElement)
              return this.options.horizontal
                ? this.scrollElement.scrollWidth - this.scrollElement.clientWidth
                : this.scrollElement.scrollHeight - this.scrollElement.clientHeight;
            {
              let e = this.scrollElement.document.documentElement;
              return this.options.horizontal
                ? e.scrollWidth - this.scrollElement.innerWidth
                : e.scrollHeight - this.scrollElement.innerHeight;
            }
          }),
          (this.getVirtualDistanceFromEnd = () =>
            Math.max(this.getTotalSize() - this.getSize() - this.getScrollOffset(), 0)),
          (this.getDistanceFromEnd = () => Math.max(this.getMaxScrollOffset() - this.getScrollOffset(), 0)),
          (this.isAtEnd = (e = this.options.scrollEndThreshold) => this.getDistanceFromEnd() <= e),
          (this.getOffsetForAlignment = (e, t, n = 0) => {
            if (!this.scrollElement) return 0;
            let i = this.getSize(),
              s = this.getScrollOffset();
            return (
              'auto' === t && (t = e >= s + i ? 'end' : 'start'),
              'center' === t ? (e += (n - i) / 2) : 'end' === t && (e -= i),
              Math.max(Math.min(this.getMaxScrollOffset(), e), 0)
            );
          }),
          (this.getOffsetForIndex = (e, t = 'auto') => {
            e = Math.max(0, Math.min(e, this.options.count - 1));
            let n = this.getSize(),
              i = this.getScrollOffset(),
              s = this.measurementsCache[e];
            if (!s) return;
            if ('auto' === t)
              if (s.end >= i + n - this.options.scrollPaddingEnd) t = 'end';
              else {
                if (!(s.start <= i + this.options.scrollPaddingStart)) return [i, t];
                t = 'start';
              }
            if ('end' === t && e === this.options.count - 1) return [this.getMaxScrollOffset(), t];
            let a =
              'end' === t ? s.end + this.options.scrollPaddingEnd : s.start - this.options.scrollPaddingStart;
            return [this.getOffsetForAlignment(a, t, s.size), t];
          }),
          (this.scrollToOffset = (e, { align: t = 'start', behavior: n = 'auto' } = {}) => {
            this._iosDeferredAdjustment = 0;
            let i = this.getOffsetForAlignment(e, t),
              s = this.now();
            ((this.scrollState = {
              index: null,
              align: t,
              behavior: n,
              startedAt: s,
              lastTargetOffset: i,
              stableFrames: 0,
            }),
              this._scrollToOffset(i, { adjustments: void 0, behavior: n }),
              this.scheduleScrollReconcile());
          }),
          (this.scrollToIndex = (e, { align: t = 'auto', behavior: n = 'auto' } = {}) => {
            ((this._iosDeferredAdjustment = 0), (e = Math.max(0, Math.min(e, this.options.count - 1))));
            let i = this.getOffsetForIndex(e, t);
            if (!i) return;
            let [s, a] = i,
              r = this.now();
            ((this.scrollState = {
              index: e,
              align: a,
              behavior: n,
              startedAt: r,
              lastTargetOffset: s,
              stableFrames: 0,
            }),
              this._scrollToOffset(s, { adjustments: void 0, behavior: n }),
              this.scheduleScrollReconcile());
          }),
          (this.scrollBy = (e, { behavior: t = 'auto' } = {}) => {
            let n = this.getScrollOffset() + e,
              i = this.now();
            ((this.scrollState = {
              index: null,
              align: 'start',
              behavior: t,
              startedAt: i,
              lastTargetOffset: n,
              stableFrames: 0,
            }),
              this._scrollToOffset(n, { adjustments: void 0, behavior: t }),
              this.scheduleScrollReconcile());
          }),
          (this.scrollToEnd = ({ behavior: e = 'auto' } = {}) => {
            this.options.count > 0
              ? this.scrollToIndex(this.options.count - 1, { align: 'end', behavior: e })
              : this.scrollToOffset(Math.max(this.getTotalSize() - this.getSize(), 0), { behavior: e });
          }),
          (this.getTotalSize = () => {
            var e, t;
            let n,
              i = this.getMeasurements();
            if (0 === i.length) n = this.options.paddingStart;
            else if (1 === this.options.lanes) {
              let s = i.length - 1,
                a = null == (e = this._singleLaneMeasurements) ? void 0 : e.flat;
              n = null != a ? a[2 * s] + a[2 * s + 1] : ((null == (t = i[s]) ? void 0 : t.end) ?? 0);
            } else {
              let e = Array(this.options.lanes).fill(null),
                t = i.length - 1;
              for (; t >= 0 && e.some((e) => null === e);) {
                let n = i[t];
                (null === e[n.lane] && (e[n.lane] = n.end), t--);
              }
              n = Math.max(...e.filter((e) => null !== e));
            }
            return Math.max(n - this.options.scrollMargin + this.options.paddingEnd, 0);
          }),
          (this.takeSnapshot = () => {
            let e = [];
            if (0 === this.itemSizeCache.size) return e;
            for (let t of this.getMeasurements())
              t &&
                this.itemSizeCache.has(t.key) &&
                e.push({
                  index: t.index,
                  key: t.key,
                  start: t.start,
                  size: t.size,
                  end: t.end,
                  lane: t.lane,
                });
            return e;
          }),
          (this._scrollToOffset = (e, { adjustments: t, behavior: n }) => {
            ((this._intendedScrollOffset = e + (t ?? 0)),
              this.options.scrollToFn(e, { behavior: n, adjustments: t }, this));
          }),
          (this.measure = () => {
            ((this.pendingMin = null),
              this.itemSizeCache.clear(),
              this.laneAssignments.clear(),
              this.itemSizeCacheVersion++,
              this.notify(!1));
          }),
          this.setOptions(e));
      }
      applyScrollAdjustment(e, t) {
        if (0 === e) return !1;
        if (h() && (this.isScrolling || this._iosTouching || this._iosJustTouchEnded))
          return ((this._iosDeferredAdjustment += e), !1);
        {
          let n = this.getScrollOffset() + this.scrollAdjustments + e,
            i = this.scrollElement,
            s = null !== i && ('scrollHeight' in i || 'document' in i) ? this.getMaxScrollOffset() : null;
          return (
            (this._clampedAdjustment = null !== s && n > s + 0.5 ? { target: n, maxAtWrite: s } : null),
            this._scrollToOffset(this.getScrollOffset(), {
              adjustments: (this.scrollAdjustments += e),
              behavior: t,
            }),
            null !== this.scrollOffset &&
              ((this.scrollOffset += this.scrollAdjustments),
              this.scrollOffset < 0 && (this.scrollOffset = 0),
              (this.scrollAdjustments = 0)),
            !0
          );
        }
      }
      scheduleScrollReconcile() {
        if (!this.targetWindow) {
          this.scrollState = null;
          return;
        }
        null == this.rafId &&
          (this.rafId = this.targetWindow.requestAnimationFrame(() => {
            ((this.rafId = null), this.reconcileScroll());
          }));
      }
      reconcileScroll() {
        if (!this.scrollState || !this.scrollElement) return;
        if (this.now() - this.scrollState.startedAt > 5e3) {
          this.scrollState = null;
          return;
        }
        let e =
            null != this.scrollState.index
              ? this.getOffsetForIndex(this.scrollState.index, this.scrollState.align)
              : void 0,
          t = e ? e[0] : this.scrollState.lastTargetOffset,
          n = t !== this.scrollState.lastTargetOffset;
        if (!n && d(t, this.getScrollOffset())) {
          if ((this.scrollState.stableFrames++, this.scrollState.stableFrames >= 1)) {
            (this.getScrollOffset() !== t &&
              this._scrollToOffset(t, { adjustments: void 0, behavior: 'auto' }),
              (this.scrollState = null));
            return;
          }
        } else if (((this.scrollState.stableFrames = 0), n)) {
          let e = this.getSize() || 600,
            n = Math.abs(t - this.getScrollOffset()),
            i = 'smooth' === this.scrollState.behavior && n > e;
          ((this.scrollState.lastTargetOffset = t),
            i || (this.scrollState.behavior = 'auto'),
            this._scrollToOffset(t, { adjustments: void 0, behavior: i ? 'smooth' : 'auto' }));
        }
        this.scheduleScrollReconcile();
      }
    }
    let E = (e, t, n, i) => {
        for (; e <= t;) {
          let s = ((e + t) / 2) | 0,
            a = n(s);
          if (a < i) e = s + 1;
          else {
            if (!(a > i)) return s;
            t = s - 1;
          }
        }
        return e > 0 ? e - 1 : 0;
      },
      T = 'u' > typeof document ? l.useLayoutEffect : l.useEffect;
    function I(e, t, n) {
      let i = e.indexOf(n),
        s = null === t ? i : e.indexOf(t);
      if (s < 0 || i < 0) return new Set([n]);
      let [a, r] = s <= i ? [s, i] : [i, s];
      return new Set(e.slice(a, r + 1));
    }
    function j(e) {
      let { messages: t, selected: n, active: i, labels: a, onOpen: c, onSelectionChange: u } = e,
        d = (0, l.useRef)(null),
        h = (0, l.useRef)(null),
        m = e.rowHeight ?? 72,
        f = (function ({
          useFlushSync: e = !0,
          directDomUpdates: t = !1,
          directDomUpdatesMode: n = 'transform',
          ...i
        }) {
          let s = l.useReducer((e) => e + 1, 0)[1],
            a = l.useRef({
              enabled: t,
              mode: n,
              container: null,
              lastSize: null,
              lastPositions: new WeakMap(),
              prevRange: null,
            });
          ((a.current.enabled = t), (a.current.mode = n));
          let r = l.useRef(!1),
            c = (e) => {
              let t = a.current;
              if (!t.enabled || !t.container) return;
              let n = e.getTotalSize();
              if (n !== t.lastSize) {
                t.lastSize = n;
                let i = e.options.horizontal ? 'width' : 'height';
                t.container.style[i] = `${n}px`;
              }
            },
            u = (e) => {
              let t = a.current;
              if (!t.enabled || !t.container) return;
              c(e);
              let n = !!e.options.horizontal,
                i = 'transform' === t.mode,
                s = n ? 'left' : 'top',
                r = e.options.scrollMargin;
              for (let a of e.getVirtualItems()) {
                let l = a.start - r,
                  o = e.elementsCache.get(a.key);
                o &&
                  t.lastPositions.get(o) !== l &&
                  (t.lastPositions.set(o, l),
                  i
                    ? (o.style.transform = n ? `translate3d(${l}px, 0, 0)` : `translate3d(0, ${l}px, 0)`)
                    : (o.style[s] = `${l}px`));
              }
            },
            d = {
              ...i,
              onChange: (t, n) => {
                var l;
                let c = a.current,
                  d = !0;
                if (c.enabled) {
                  u(t);
                  let e = t.range,
                    n = c.prevRange;
                  (d =
                    !n ||
                    n.isScrolling !== t.isScrolling ||
                    n.startIndex !== (null == e ? void 0 : e.startIndex) ||
                    n.endIndex !== (null == e ? void 0 : e.endIndex)) &&
                    (c.prevRange = e
                      ? { startIndex: e.startIndex, endIndex: e.endIndex, isScrolling: t.isScrolling }
                      : null);
                }
                (d && (e && n && !r.current ? (0, o.flushSync)(s) : s()),
                  null == (l = i.onChange) || l.call(i, t, n));
              },
            },
            [h] = l.useState(() => {
              let e = new S(d),
                t = e.measureElement;
              return (
                (e.measureElement = (e) => {
                  r.current = !0;
                  try {
                    t(e);
                  } finally {
                    r.current = !1;
                  }
                }),
                Object.assign(e, {
                  containerRef: (t) => {
                    let n = a.current;
                    if (((n.container = t), (n.lastSize = null), t && n.enabled)) {
                      let i = e.getTotalSize();
                      n.lastSize = i;
                      let s = e.options.horizontal ? 'width' : 'height';
                      t.style[s] = `${i}px`;
                    }
                  },
                })
              );
            });
          return (
            h.setOptions(d),
            T(() => h._didMount(), []),
            T(() => (c(h), h._willUpdate())),
            T(() => {
              u(h);
            }),
            h
          );
        })({
          observeElementRect: g,
          observeElementOffset: w,
          scrollToFn: v,
          ...{
            count: t.length,
            getScrollElement: () => d.current,
            estimateSize: () => m,
            overscan: 8,
            initialRect: { width: 480, height: 800 },
          },
        }),
        p = t.map((e) => e.id),
        y = f.getVirtualItems(),
        b = y[y.length - 1];
      b && e.onEndReached && b.index >= t.length - 10 && e.onEndReached();
      let x = (0, l.useCallback)(
        (e, t) => {
          if (t.shiftKey) return void u(I(p, h.current, e));
          if (((h.current = e), t.ctrlKey || t.metaKey)) {
            let t = new Set(n);
            (t.has(e) ? t.delete(e) : t.add(e), u(t));
            return;
          }
          (u(new Set([e])), c(e));
        },
        [c, u, p, n],
      );
      return 0 === t.length
        ? (0, s.jsx)('div', { className: 'nm-list nm-list-empty', role: 'status', children: a.empty })
        : (0, s.jsx)('div', {
            ref: d,
            className: 'nm-list',
            role: 'listbox',
            'aria-label': a.list,
            'aria-multiselectable': 'true',
            'aria-activedescendant': i ? `message-${i}` : void 0,
            tabIndex: 0,
            onKeyDown: (e) => {
              let t = null === i ? -1 : p.indexOf(i),
                s = (t) => {
                  let n = p[Math.max(0, Math.min(p.length - 1, t))];
                  void 0 !== n &&
                    (e.preventDefault(),
                    (h.current = n),
                    f.scrollToIndex(p.indexOf(n)),
                    e.shiftKey ? u(I(p, i, n)) : u(new Set([n])),
                    c(n));
                };
              switch (e.key) {
                case 'ArrowDown':
                case 'j':
                  s(t + 1);
                  break;
                case 'ArrowUp':
                case 'k':
                  s(t - 1);
                  break;
                case 'Home':
                  s(0);
                  break;
                case 'End':
                  s(p.length - 1);
                  break;
                case 'x':
                  if (null !== i) {
                    e.preventDefault();
                    let t = new Set(n);
                    (t.has(i) ? t.delete(i) : t.add(i), u(t));
                  }
              }
            },
            children: (0, s.jsx)('div', {
              style: { height: f.getTotalSize(), position: 'relative' },
              children: y.map((l) => {
                let o = t[l.index];
                if (!o) return null;
                let c = !o.keywords.$seen,
                  u = !!o.keywords.$flagged,
                  d = o.from?.[0];
                return (0, s.jsxs)(
                  'div',
                  {
                    id: `message-${o.id}`,
                    role: 'option',
                    'aria-selected': n.has(o.id),
                    'data-unread': c || void 0,
                    'data-active': o.id === i || void 0,
                    className: 'nm-row',
                    draggable: !!e.onDragStart,
                    onDragStart: (t) => {
                      let i = n.has(o.id) ? [...n] : [o.id];
                      e.onDragStart?.(i, t);
                    },
                    onClick: (e) => {
                      x(o.id, e);
                    },
                    style: {
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: l.size,
                      transform: `translateY(${l.start}px)`,
                    },
                    children: [
                      (0, s.jsx)(r, { name: d?.name ?? null, email: d?.email ?? '?', size: 36 }),
                      (0, s.jsxs)('div', {
                        className: 'nm-row-body',
                        children: [
                          (0, s.jsxs)('div', {
                            className: 'nm-row-line',
                            children: [
                              (0, s.jsx)('span', {
                                className: 'nm-row-sender',
                                children: d ? d.name?.trim() || d.email : '',
                              }),
                              o.threadSize && o.threadSize > 1
                                ? (0, s.jsx)('span', { className: 'nm-row-count', children: o.threadSize })
                                : null,
                              (0, s.jsx)('time', {
                                className: 'nm-row-date',
                                dateTime: o.receivedAt,
                                children: (function (e, t, n) {
                                  let i = 'string' == typeof e ? new Date(e) : e,
                                    s = {},
                                    a = (e) =>
                                      new Intl.DateTimeFormat('en-CA', {
                                        ...s,
                                        year: 'numeric',
                                        month: '2-digit',
                                        day: '2-digit',
                                      }).format(e);
                                  if (a(i) === a(t))
                                    return new Intl.DateTimeFormat(n, {
                                      ...s,
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    }).format(i);
                                  let r = t.getTime() - i.getTime();
                                  if (r > 0 && r < 5184e5)
                                    return new Intl.DateTimeFormat(n, { ...s, weekday: 'short' }).format(i);
                                  let l =
                                    new Intl.DateTimeFormat('en-CA', { ...s, year: 'numeric' }).format(i) ===
                                    new Intl.DateTimeFormat('en-CA', { ...s, year: 'numeric' }).format(t);
                                  return new Intl.DateTimeFormat(
                                    n,
                                    l
                                      ? { ...s, day: 'numeric', month: 'short' }
                                      : { ...s, dateStyle: 'short' },
                                  ).format(i);
                                })(o.receivedAt, e.now, e.locale),
                              }),
                            ],
                          }),
                          (0, s.jsxs)('div', {
                            className: 'nm-row-line',
                            children: [
                              (0, s.jsx)('span', {
                                className: 'nm-row-subject',
                                children: o.subject?.trim() || a.noSubject,
                              }),
                              o.hasAttachment
                                ? (0, s.jsx)('span', {
                                    className: 'nm-icon',
                                    role: 'img',
                                    'aria-label': a.attachment,
                                    children: '📎',
                                  })
                                : null,
                              u
                                ? (0, s.jsx)('span', {
                                    className: 'nm-icon nm-flag',
                                    role: 'img',
                                    'aria-label': a.flagged,
                                    children: '⚑',
                                  })
                                : null,
                              c ? (0, s.jsx)('span', { className: 'nm-sr-only', children: a.unread }) : null,
                            ],
                          }),
                          (0, s.jsx)('div', { className: 'nm-row-preview', children: o.preview }),
                        ],
                      }),
                    ],
                  },
                  o.id,
                );
              }),
            }),
          });
    }
    class A extends Error {
      status;
      type;
      detail;
      constructor(e, t, n = null) {
        (super(n ? `${t}: ${n}` : t),
          (this.status = e),
          (this.type = t),
          (this.detail = n),
          (this.name = 'JmapRequestError'));
      }
      get isUnauthorized() {
        return 401 === this.status;
      }
    }
    class O extends Error {
      method;
      type;
      description;
      constructor(e, t, n = null) {
        (super(`${e} failed: ${t}${n ? ` (${n})` : ''}`),
          (this.method = e),
          (this.type = t),
          (this.description = n),
          (this.name = 'JmapMethodError'));
      }
      get requiresResync() {
        return 'cannotCalculateChanges' === this.type;
      }
    }
    class C extends Error {
      cause;
      constructor(e) {
        (super(`JMAP server unreachable: ${e instanceof Error ? e.message : String(e)}`),
          (this.cause = e),
          (this.name = 'JmapNetworkError'));
      }
    }
    let k = 'urn:ietf:params:jmap:mail',
      N = 'urn:ietf:params:jmap:vacationresponse';
    class M {
      name;
      callId;
      response;
      constructor(e, t) {
        ((this.name = e), (this.callId = t));
      }
      ref(e) {
        return { resultOf: this.callId, name: this.name, path: e };
      }
      settle(e) {
        this.response = e;
      }
      result() {
        let e = this.response;
        if (!e) throw new O(this.name, 'noResponse', 'the server did not answer this call');
        let [t, n] = e;
        if ('error' === t)
          throw new O(
            this.name,
            'string' == typeof n.type ? n.type : 'serverFail',
            'string' == typeof n.description ? n.description : null,
          );
        return n;
      }
    }
    class _ {
      client;
      calls = [];
      using = new Set(['urn:ietf:params:jmap:core']);
      constructor(e) {
        this.client = e;
      }
      call(e, t, n = [k]) {
        for (let e of n) this.using.add(e);
        let i = `c${this.calls.length}`,
          s = new M(e, i);
        return (this.calls.push({ invocation: [e, t, i], call: s }), s);
      }
      async send() {
        let e = await this.client.post({
            using: [...this.using],
            methodCalls: this.calls.map((e) => e.invocation),
          }),
          t = new Map();
        for (let n of e.methodResponses) t.has(n[2]) || t.set(n[2], n);
        for (let e of this.calls) e.call.settle(t.get(e.call.callId));
        return e.createdIds ?? {};
      }
    }
    function z(e, t) {
      return e.replace(/\{([a-zA-Z]+)\}/g, (e, n) => (n in t ? encodeURIComponent(t[n] ?? '') : e));
    }
    class D {
      options;
      fetchImpl;
      timeoutMs;
      session = null;
      constructor(e) {
        ((this.options = e),
          (this.fetchImpl = e.fetch ?? ((e, t) => fetch(e, t))),
          (this.timeoutMs = e.timeoutMs ?? 3e4));
      }
      async authorizedFetch(e, t = {}, n = !1) {
        let i,
          s = this.options.authorization,
          a = s ? { authorization: await s(n) } : {};
        try {
          i = await this.fetchImpl(e, {
            ...t,
            headers: { ...this.options.headers, ...t.headers, ...a },
            signal: t.signal ?? AbortSignal.timeout(this.timeoutMs),
          });
        } catch (e) {
          throw new C(e);
        }
        return 401 === i.status && s && !n ? this.authorizedFetch(e, t, !0) : i;
      }
      static async failure(e) {
        let t = await e.text().catch(() => ''),
          n = {};
        try {
          n = JSON.parse(t);
        } catch {
          n = {};
        }
        return new A(
          e.status,
          'string' == typeof n.type ? n.type : `http${e.status}`,
          'string' == typeof n.detail ? n.detail : null,
        );
      }
      rebase(e) {
        if (!this.options.sameOrigin) return e;
        let t = new URL(this.options.sessionUrl).origin;
        return e.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, t);
      }
      async connect(e = !1) {
        if (this.session && !e) return this.session;
        let t = await this.authorizedFetch(this.options.sessionUrl, { method: 'GET' });
        if (!t.ok) throw await D.failure(t);
        let n = await t.json();
        return (
          (this.session = {
            ...n,
            apiUrl: this.rebase(n.apiUrl),
            uploadUrl: this.rebase(n.uploadUrl),
            downloadUrl: this.rebase(n.downloadUrl),
            eventSourceUrl: this.rebase(n.eventSourceUrl),
          }),
          this.session
        );
      }
      async accountId(e = k) {
        let t = (await this.connect()).primaryAccounts[e];
        if (!t) throw new A(403, 'accountNotFound', `no account supports ${e}`);
        return t;
      }
      async post(e) {
        let t = await this.connect(),
          n = await this.authorizedFetch(t.apiUrl, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(e),
          });
        if (!n.ok) throw await D.failure(n);
        let i = await n.json();
        return (i.sessionState !== t.state && (this.session = null), i);
      }
      batch() {
        return new _(this);
      }
      async call(e, t, n) {
        let i = this.batch(),
          s = i.call(e, t, n);
        return (await i.send(), s.result());
      }
      async upload(e, t, n) {
        let i = await this.connect(),
          s = await this.authorizedFetch(z(i.uploadUrl, { accountId: e }), {
            method: 'POST',
            headers: { 'content-type': n },
            body: t,
          });
        if (!s.ok) throw await D.failure(s);
        return await s.json();
      }
      async downloadUrl(e, t, n, i) {
        return z((await this.connect()).downloadUrl, { accountId: e, blobId: t, name: n, type: i });
      }
      async download(e, t, n, i) {
        let s = await this.authorizedFetch(await this.downloadUrl(e, t, n, i));
        if (!s.ok) throw await D.failure(s);
        return s;
      }
    }
    let R = [
        'id',
        'threadId',
        'mailboxIds',
        'keywords',
        'size',
        'receivedAt',
        'from',
        'to',
        'subject',
        'preview',
        'hasAttachment',
      ],
      L = [
        ...R,
        'blobId',
        'messageId',
        'inReplyTo',
        'references',
        'sender',
        'cc',
        'bcc',
        'replyTo',
        'sentAt',
        'bodyValues',
        'textBody',
        'htmlBody',
        'attachments',
      ],
      F = [k, 'urn:ietf:params:jmap:submission'];
    class $ {
      client;
      accountId;
      constructor(e, t) {
        ((this.client = e), (this.accountId = t));
      }
      static async open(e) {
        return new $(e, await e.accountId(k));
      }
      async mailboxes() {
        return this.client.call('Mailbox/get', { accountId: this.accountId, ids: null });
      }
      async mailboxChanges(e) {
        return this.client.call('Mailbox/changes', { accountId: this.accountId, sinceState: e });
      }
      async setMailboxes(e) {
        return this.client.call('Mailbox/set', { accountId: this.accountId, ...e });
      }
      async page(e) {
        let t = this.client.batch(),
          n = t.call('Email/query', {
            accountId: this.accountId,
            filter: e.filter ?? null,
            sort: e.sort ?? [{ property: 'receivedAt', isAscending: !1 }],
            position: e.position ?? 0,
            limit: e.limit,
            collapseThreads: e.collapseThreads ?? !1,
            calculateTotal: !0,
          }),
          i = t.call('Email/get', { accountId: this.accountId, '#ids': n.ref('/ids'), properties: R });
        return (await t.send(), { query: n.result(), emails: i.result() });
      }
      async emails(e, t = L) {
        return this.client.call('Email/get', {
          accountId: this.accountId,
          ids: e,
          properties: t,
          fetchHTMLBodyValues: !0,
          fetchTextBodyValues: !0,
          maxBodyValueBytes: 1048576,
        });
      }
      async emailChanges(e, t = 500) {
        return this.client.call('Email/changes', { accountId: this.accountId, sinceState: e, maxChanges: t });
      }
      async threads(e) {
        return this.client.call('Thread/get', { accountId: this.accountId, ids: e });
      }
      async updateEmails(e) {
        return this.client.call('Email/set', { accountId: this.accountId, update: e });
      }
      async destroyEmails(e) {
        return this.client.call('Email/set', { accountId: this.accountId, destroy: e });
      }
      async identities() {
        return this.client.call('Identity/get', { accountId: this.accountId, ids: null }, F);
      }
      static draftObject(e, t) {
        let n = (e) => ({ name: e.name ?? null, email: e.email }),
          i = { text: { value: e.textBody } };
        return (
          void 0 !== e.htmlBody && (i.html = { value: e.htmlBody }),
          {
            mailboxIds: { [t]: !0 },
            keywords: { $draft: !0, $seen: !0 },
            from: [n(e.identity)],
            to: e.to.map(n),
            cc: (e.cc ?? []).map(n),
            bcc: (e.bcc ?? []).map(n),
            subject: e.subject,
            ...(e.inReplyTo ? { inReplyTo: e.inReplyTo } : {}),
            ...(e.references ? { references: e.references } : {}),
            bodyValues: i,
            textBody: [{ partId: 'text', type: 'text/plain' }],
            ...(void 0 !== e.htmlBody ? { htmlBody: [{ partId: 'html', type: 'text/html' }] } : {}),
            attachments: (e.attachments ?? []).map((e) => ({
              blobId: e.blobId,
              type: e.type,
              name: e.name,
              size: e.size,
              disposition: 'attachment',
            })),
          }
        );
      }
      async saveDraft(e, t, n) {
        let i = await this.client.call('Email/set', {
            accountId: this.accountId,
            create: { draft: $.draftObject(e, t) },
            ...(n ? { destroy: [n] } : {}),
          }),
          s = i.created?.draft;
        if (!s) throw Error(`Draft not saved: ${i.notCreated?.draft?.type ?? 'unknown'}`);
        return s.id;
      }
      async submit(e) {
        let t = { identityId: e.identityId, emailId: e.emailId };
        e.sendAt &&
          (t.envelope = {
            mailFrom: { email: e.sendAt.from, parameters: { HOLDUNTIL: e.sendAt.at.toISOString() } },
            rcptTo: e.sendAt.recipients.map((e) => ({ email: e, parameters: null })),
          });
        let n = await this.client.call(
            'EmailSubmission/set',
            {
              accountId: this.accountId,
              create: { submission: t },
              onSuccessUpdateEmail: {
                '#submission': {
                  [`mailboxIds/${e.draftsMailboxId}`]: null,
                  [`mailboxIds/${e.sentMailboxId}`]: !0,
                  'keywords/$draft': null,
                },
              },
            },
            F,
          ),
          i = n.created?.submission;
        if (!i) throw Error(`Message not submitted: ${n.notCreated?.submission?.type ?? 'unknown'}`);
        return i.id;
      }
      async cancelSubmission(e) {
        let t = await this.client.call(
          'EmailSubmission/set',
          { accountId: this.accountId, update: { [e]: { undoStatus: 'canceled' } } },
          F,
        );
        return !!(t.updated && e in t.updated);
      }
      async vacation() {
        return (
          await this.client.call('VacationResponse/get', { accountId: this.accountId, ids: ['singleton'] }, [
            k,
            N,
          ])
        ).list[0];
      }
      async setVacation(e) {
        let t = await this.client.call(
            'VacationResponse/set',
            { accountId: this.accountId, update: { singleton: e } },
            [k, N],
          ),
          n = t.notUpdated?.singleton;
        if (n) throw Error(`Vacation response not saved: ${n.type}`);
      }
    }
    class U {
      buffer = '';
      event = '';
      data = [];
      id = null;
      feed(e) {
        this.buffer += e;
        let t = [],
          n = /\r\n|\r|\n/.exec(this.buffer);
        for (; n && ('\r' !== n[0] || n.index !== this.buffer.length - 1);) {
          let e = this.buffer.slice(0, n.index);
          this.buffer = this.buffer.slice(n.index + n[0].length);
          let i = this.line(e);
          (i && t.push(i), (n = /\r\n|\r|\n/.exec(this.buffer)));
        }
        return t;
      }
      line(e) {
        if ('' === e) {
          if (0 === this.data.length) return ((this.event = ''), null);
          let e = { event: this.event || 'message', data: this.data.join('\n'), id: this.id };
          return ((this.event = ''), (this.data = []), e);
        }
        if (e.startsWith(':')) return null;
        let t = e.indexOf(':'),
          n = t < 0 ? e : e.slice(0, t),
          i = t < 0 ? '' : e.slice(t + 1);
        return (
          i.startsWith(' ') && (i = i.slice(1)),
          'event' === n
            ? (this.event = i)
            : 'data' === n
              ? this.data.push(i)
              : 'id' !== n || i.includes('\0') || (this.id = i),
          null
        );
      }
    }
    async function P(e, t) {
      let n = await e.connect(),
        i = new AbortController(),
        s = z(n.eventSourceUrl, {
          types: '*' === t.types ? '*' : t.types.join(','),
          closeafter: 'no',
          ping: String(t.pingSeconds ?? 60),
        }),
        a = await e.authorizedFetch(s, { headers: { accept: 'text/event-stream' }, signal: i.signal });
      if (!a.ok || !a.body) throw Error(`Event source refused: HTTP ${a.status}`);
      let r = a.body.pipeThrough(new TextDecoderStream()).getReader(),
        l = new U();
      return (
        (async () => {
          let e = null;
          try {
            for (;;) {
              let { done: e, value: n } = await r.read();
              if (e) break;
              for (let e of l.feed(n)) {
                if ('state' !== e.event) continue;
                let n = JSON.parse(e.data);
                'StateChange' === n['@type'] && t.onStateChange(n);
              }
            }
          } catch (t) {
            e = i.signal.aborted ? null : t;
          }
          t.onClose?.(e);
        })(),
        () => {
          i.abort();
        }
      );
    }
    let W = 'objects',
      B = 'states',
      H = 'queue';
    function q(e) {
      return new Promise((t, n) => {
        ((e.onsuccess = () => {
          t(e.result);
        }),
          (e.onerror = () => {
            n(Error('IndexedDB request failed', { cause: e.error }));
          }));
      });
    }
    function K(e) {
      return new Promise((t, n) => {
        ((e.oncomplete = () => {
          t();
        }),
          (e.onabort = () => {
            n(Error('IndexedDB transaction aborted', { cause: e.error }));
          }));
      });
    }
    class V {
      db;
      constructor(e) {
        this.db = e;
      }
      static databaseName(e) {
        return `nexus-mail:${e}`;
      }
      static async open(e, t) {
        let n = e.open(V.databaseName(t), 1);
        return (
          (n.onupgradeneeded = () => {
            let e = n.result;
            (e.createObjectStore(W, { keyPath: ['type', 'object.id'] }).createIndex('type', 'type'),
              e.createObjectStore(B, { keyPath: 'type' }),
              e.createObjectStore(H, { keyPath: 'id' }));
          }),
          new V(await q(n))
        );
      }
      close() {
        this.db.close();
      }
      async state(e) {
        let t = await q(this.db.transaction(B).objectStore(B).get(e));
        return t?.state ?? null;
      }
      async setState(e, t) {
        let n = this.db.transaction(B, 'readwrite');
        (n.objectStore(B).put({ type: e, state: t }), await K(n));
      }
      async get(e, t) {
        let n = await q(this.db.transaction(W).objectStore(W).get([e, t]));
        return n?.object;
      }
      async all(e) {
        return (await q(this.db.transaction(W).objectStore(W).index('type').getAll(e))).map((e) => e.object);
      }
      async put(e, t) {
        let n = this.db.transaction(W, 'readwrite'),
          i = n.objectStore(W);
        for (let n of t) i.put({ type: e, object: n });
        await K(n);
      }
      async remove(e, t) {
        let n = this.db.transaction(W, 'readwrite'),
          i = n.objectStore(W);
        for (let n of t) i.delete([e, n]);
        await K(n);
      }
      async clear(e) {
        let t = this.db.transaction([W, B], 'readwrite');
        for (let n of await q(t.objectStore(W).index('type').getAllKeys(e))) t.objectStore(W).delete(n);
        (t.objectStore(B).put({ type: e, state: null }), await K(t));
      }
      async enqueue(e) {
        let t = this.db.transaction(H, 'readwrite');
        (t.objectStore(H).put(e), await K(t));
      }
      async pending() {
        return (await q(this.db.transaction(H).objectStore(H).getAll())).sort(
          (e, t) => e.createdAt - t.createdAt || e.id.localeCompare(t.id),
        );
      }
      async complete(e) {
        let t = this.db.transaction(H, 'readwrite');
        (t.objectStore(H).delete(e), await K(t));
      }
      async retry(e) {
        let t = this.db.transaction(H, 'readwrite'),
          n = t.objectStore(H),
          i = await q(n.get(e));
        (i && n.put({ ...i, attempts: i.attempts + 1 }), await K(t));
      }
    }
    function Y(e, t) {
      let n = structuredClone(e);
      for (let [e, i] of Object.entries(t)) {
        let t = e.split('/').map((e) => e.replace(/~1/g, '/').replace(/~0/g, '~')),
          s = n;
        for (let e of t.slice(0, -1)) {
          let t = s[e];
          (('object' != typeof t || null === t) && (s[e] = {}), (s = s[e]));
        }
        let a = t[t.length - 1] ?? '';
        null === i ? Reflect.deleteProperty(s, a) : (s[a] = structuredClone(i));
      }
      return n;
    }
    function G(e, t) {
      let n = {};
      for (let [i, s] of Object.entries(e))
        Object.keys(t).some((e) => i === e || i.startsWith(`${e}/`)) || (n[i] = s);
      return { ...n, ...t };
    }
    class J {
      api;
      store;
      now;
      newId;
      maxAttempts;
      sequence = 0;
      constructor(e, t, n = {}) {
        ((this.api = e),
          (this.store = t),
          (this.now = n.now ?? (() => Date.now())),
          (this.newId = n.newId ?? (() => `op-${this.now()}-${(this.sequence += 1)}`)),
          (this.maxAttempts = n.maxAttempts ?? 5));
      }
      async localPatch(e) {
        let t = {},
          n = !1;
        for (let i of await this.store.pending())
          i.objectId === e && (i.destroy ? (n = !0) : i.patch && (t = G(t, i.patch)));
        return { patch: t, destroyed: n };
      }
      async putWithLocalChanges(e, t) {
        let n = [];
        for (let e of t) {
          let t = await this.localPatch(e.id);
          t.destroyed || n.push(Object.keys(t.patch).length > 0 ? Y(e, t.patch) : e);
        }
        await this.store.put(e, n);
      }
      async syncMailboxes() {
        let e = await this.store.state('Mailbox');
        if (null !== e)
          try {
            for (;;) {
              let t = await this.api.mailboxChanges(e);
              await this.store.remove('Mailbox', t.destroyed);
              let n = [...t.created, ...t.updated];
              if (n.length > 0) {
                let e = await this.api.mailboxes();
                await this.store.put(
                  'Mailbox',
                  e.list.filter((e) => n.includes(e.id)),
                );
              }
              if (((e = t.newState), await this.store.setState('Mailbox', e), !t.hasMoreChanges)) return;
            }
          } catch (e) {
            if (!(e instanceof O && e.requiresResync)) throw e;
          }
        let t = await this.api.mailboxes();
        (await this.store.clear('Mailbox'),
          await this.store.put('Mailbox', t.list),
          await this.store.setState('Mailbox', t.state));
      }
      async loadPage(e) {
        let t = await this.api.page(e);
        return (
          await this.putWithLocalChanges('Email', t.emails.list),
          (await this.store.state('Email')) === null && (await this.store.setState('Email', t.emails.state)),
          t.query
        );
      }
      async syncEmails() {
        let e = await this.store.state('Email');
        if (null === e) {
          let e = await this.api.emails([], R);
          await this.store.setState('Email', e.state);
          return;
        }
        try {
          for (;;) {
            let t = await this.api.emailChanges(e);
            await this.store.remove('Email', t.destroyed);
            let n = [...t.created, ...t.updated];
            if (n.length > 0) {
              let e = await this.api.emails(n, R);
              await this.putWithLocalChanges('Email', e.list);
            }
            if (((e = t.newState), await this.store.setState('Email', e), !t.hasMoreChanges)) return;
          }
        } catch (t) {
          if (!(t instanceof O && t.requiresResync)) throw t;
          await this.store.clear('Email');
          let e = await this.api.emails([], R);
          await this.store.setState('Email', e.state);
        }
      }
      async onStateChange(e) {
        let t = e.changed[this.api.accountId];
        t &&
          (t.Mailbox && t.Mailbox !== (await this.store.state('Mailbox')) && (await this.syncMailboxes()),
          t.Email && t.Email !== (await this.store.state('Email')) && (await this.syncEmails()));
      }
      async updateEmail(e, t) {
        let n = await this.store.get('Email', e);
        (n && (await this.store.put('Email', [Y(n, t)])), await this.store.enqueue(this.operation(e, t, !1)));
      }
      async destroyEmail(e) {
        (await this.store.remove('Email', [e]), await this.store.enqueue(this.operation(e, null, !0)));
      }
      operation(e, t, n) {
        return {
          id: this.newId(),
          type: 'Email',
          objectId: e,
          patch: t,
          destroy: n,
          createdAt: this.now(),
          attempts: 0,
        };
      }
      async flush() {
        let e = await this.store.pending();
        if (0 === e.length) return { sent: 0, dropped: 0, offline: !1 };
        let t = new Map();
        for (let n of e) t.set(n.objectId, [...(t.get(n.objectId) ?? []), n]);
        let n = {},
          i = [];
        for (let [e, s] of t)
          s.some((e) => e.destroy) ? i.push(e) : (n[e] = s.reduce((e, t) => G(e, t.patch ?? {}), {}));
        let s = null,
          a = null;
        try {
          (Object.keys(n).length > 0 && (s = await this.api.updateEmails(n)),
            i.length > 0 && (a = await this.api.destroyEmails(i)));
        } catch (e) {
          if (e instanceof C) return { sent: 0, dropped: 0, offline: !0 };
          throw e;
        }
        let r = { ...(s?.notUpdated ?? {}), ...(a?.notDestroyed ?? {}) },
          l = 0,
          o = 0,
          c = [];
        for (let [e, n] of t) {
          let t = r[e];
          if (!t) {
            for (let e of n) await this.store.complete(e.id);
            l += 1;
            continue;
          }
          let i = 'notFound' === t.type || n.some((e) => e.attempts + 1 >= this.maxAttempts);
          for (let e of n) i ? await this.store.complete(e.id) : await this.store.retry(e.id);
          i && ((o += 1), 'notFound' === t.type ? await this.store.remove('Email', [e]) : c.push(e));
        }
        if (c.length > 0) {
          let e = await this.api.emails(c, R);
          await this.store.put('Email', e.list);
        }
        return { sent: l, dropped: o, offline: !1 };
      }
    }
    function X(e, t) {
      ((this.v = e), (this.k = t));
    }
    function Z(e, t) {
      (null == t || t > e.length) && (t = e.length);
      for (var n = 0, i = Array(t); n < t; n++) i[n] = e[n];
      return i;
    }
    function Q(e) {
      var t, n;
      function i(t, n) {
        try {
          var a = e[t](n),
            r = a.value,
            l = r instanceof X;
          Promise.resolve(l ? r.v : r).then(
            function (n) {
              if (l) {
                var o = 'return' === t && r.k ? t : 'next';
                if (!r.k || n.done) return i(o, n);
                n = e[o](n).value;
              }
              s(!!a.done, n);
            },
            function (e) {
              i('throw', e);
            },
          );
        } catch (e) {
          s(2, e);
        }
      }
      function s(e, s) {
        (2 === e ? t.reject(s) : t.resolve({ value: s, done: e }),
          (t = t.next) ? i(t.key, t.arg) : (n = null));
      }
      ((this._invoke = function (e, s) {
        return new Promise(function (a, r) {
          var l = { key: e, arg: s, resolve: a, reject: r, next: null };
          n ? (n = n.next = l) : ((t = n = l), i(e, s));
        });
      }),
        'function' != typeof e.return && (this.return = void 0));
    }
    ((Q.prototype[('function' == typeof Symbol && Symbol.asyncIterator) || '@@asyncIterator'] = function () {
      return this;
    }),
      (Q.prototype.next = function (e) {
        return this._invoke('next', e);
      }),
      (Q.prototype.throw = function (e) {
        return this._invoke('throw', e);
      }),
      (Q.prototype.return = function (e) {
        return this._invoke('return', e);
      }));
    let ee = Object.entries,
      et = Object.setPrototypeOf,
      en = Object.isFrozen,
      ei = Object.getPrototypeOf,
      es = Object.getOwnPropertyDescriptor,
      ea = Object.freeze,
      er = Object.seal,
      el = Object.create,
      eo = 'u' > typeof Reflect && Reflect,
      ec = eo.apply,
      eu = eo.construct;
    (ea ||
      (ea = function (e) {
        return e;
      }),
      er ||
        (er = function (e) {
          return e;
        }),
      ec ||
        (ec = function (e, t) {
          for (var n = arguments.length, i = Array(n > 2 ? n - 2 : 0), s = 2; s < n; s++)
            i[s - 2] = arguments[s];
          return e.apply(t, i);
        }),
      eu ||
        (eu = function (e) {
          for (var t = arguments.length, n = Array(t > 1 ? t - 1 : 0), i = 1; i < t; i++)
            n[i - 1] = arguments[i];
          return new e(...n);
        }));
    let ed = eN(Array.prototype.forEach);
    Array.prototype.indexOf;
    let eh = eN(Array.prototype.lastIndexOf),
      em = eN(Array.prototype.pop),
      ef = eN(Array.prototype.push);
    Array.prototype.slice;
    let ep = eN(Array.prototype.splice),
      eg = Array.isArray,
      ey = eN(String.prototype.toLowerCase),
      eb = eN(String.prototype.toString),
      ew = eN(String.prototype.match),
      ex = eN(String.prototype.replace),
      ev = eN(String.prototype.indexOf),
      eS = eN(String.prototype.trim),
      eE = eN(Number.prototype.toString),
      eT = eN(Boolean.prototype.toString),
      eI = 'u' < typeof BigInt ? null : eN(BigInt.prototype.toString),
      ej = 'u' < typeof Symbol ? null : eN(Symbol.prototype.toString),
      eA = eN(Object.prototype.hasOwnProperty),
      eO = eN(Object.prototype.toString),
      eC = eN(RegExp.prototype.test),
      ek =
        ((i = TypeError),
        function () {
          for (var e = arguments.length, t = Array(e), n = 0; n < e; n++) t[n] = arguments[n];
          return eu(i, t);
        });
    function eN(e) {
      return function (t) {
        t instanceof RegExp && (t.lastIndex = 0);
        for (var n = arguments.length, i = Array(n > 1 ? n - 1 : 0), s = 1; s < n; s++)
          i[s - 1] = arguments[s];
        return ec(e, t, i);
      };
    }
    function eM(e, t) {
      let n = arguments.length > 2 && void 0 !== arguments[2] ? arguments[2] : ey;
      if ((et && et(e, null), !eg(t))) return e;
      let i = t.length;
      for (; i--;) {
        let s = t[i];
        if ('string' == typeof s) {
          let e = n(s);
          e !== s && (en(t) || (t[i] = e), (s = e));
        }
        e[s] = !0;
      }
      return e;
    }
    function e_(e) {
      let t = el(null);
      for (let i of ee(e)) {
        var n =
          (function (e) {
            if (Array.isArray(e)) return e;
          })(i) ||
          (function (e) {
            var t = null == e ? null : ('u' > typeof Symbol && e[Symbol.iterator]) || e['@@iterator'];
            if (null != t) {
              var n,
                i,
                s,
                a,
                r = [],
                l = !0,
                o = !1;
              try {
                ((s = (t = t.call(e)).next), !1);
                for (; !(l = (n = s.call(t)).done) && (r.push(n.value), 2 !== r.length); l = !0);
              } catch (e) {
                ((o = !0), (i = e));
              } finally {
                try {
                  if (!l && null != t.return && ((a = t.return()), Object(a) !== a)) return;
                } finally {
                  if (o) throw i;
                }
              }
              return r;
            }
          })(i) ||
          (function (e) {
            if (e) {
              if ('string' == typeof e) return Z(e, 2);
              var t = {}.toString.call(e).slice(8, -1);
              return (
                'Object' === t && e.constructor && (t = e.constructor.name),
                'Map' === t || 'Set' === t
                  ? Array.from(e)
                  : 'Arguments' === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)
                    ? Z(e, 2)
                    : void 0
              );
            }
          })(i) ||
          (function () {
            throw TypeError(
              'Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.',
            );
          })();
        let s = n[0],
          a = n[1];
        eA(e, s) &&
          (eg(a)
            ? (t[s] = (function (e) {
                for (let t = 0; t < e.length; t++) eA(e, t) || (e[t] = null);
                return e;
              })(a))
            : a && 'object' == typeof a && a.constructor === Object
              ? (t[s] = e_(a))
              : (t[s] = a));
      }
      return t;
    }
    function ez(e, t) {
      for (; null !== e;) {
        let n = es(e, t);
        if (n) {
          if (n.get) return eN(n.get);
          if ('function' == typeof n.value) return eN(n.value);
        }
        e = ei(e);
      }
      return function () {
        return null;
      };
    }
    let eD = ea([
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
      eR = ea([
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
      eL = ea([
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
      eF = ea([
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
      e$ = ea([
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
      eU = ea([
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
      eP = ea(['#text']),
      eW = ea([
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
      eB = ea([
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
      eH = ea([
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
      eq = ea(['xlink:href', 'xml:id', 'xlink:title', 'xml:space', 'xmlns:xlink']),
      eK = er(/{{[\w\W]*|^[\w\W]*}}/g),
      eV = er(/<%[\w\W]*|^[\w\W]*%>/g),
      eY = er(/\${[\w\W]*/g),
      eG = er(/^data-[\-\w.\u00B7-\uFFFF]+$/),
      eJ = er(/^aria-[\-\w]+$/),
      eX = er(
        /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
      ),
      eZ = er(/^(?:\w+script|data):/i),
      eQ = er(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),
      e0 = er(/^html$/i),
      e1 = er(/^[a-z][.\w]*(-[.\w]+)+$/i),
      e2 = er(/<[/\w!]/g),
      e3 = er(/<[/\w]/g),
      e5 = er(/<\/no(script|embed|frames)/i),
      e4 = er(/\/>/i),
      e6 = ['style', 'script', 'xmp', 'iframe', 'noembed', 'noframes', 'plaintext', 'noscript'],
      e8 = ea(eM({}, e6)),
      e7 =
        ((n = {}),
        ed(e6, (e) => {
          n[e] = er(RegExp('</' + e + '(?=[\\t\\n\\f\\r />])', 'i'));
        }),
        ea(n)),
      e9 = function (e, t) {
        if ('object' != typeof e || 'function' != typeof e.createPolicy) return null;
        let n = null,
          i = 'data-tt-policy-suffix';
        t && t.hasAttribute(i) && (n = t.getAttribute(i));
        let s = 'dompurify' + (n ? '#' + n : '');
        try {
          return e.createPolicy(s, { createHTML: (e) => e, createScriptURL: (e) => e });
        } catch (e) {
          return (console.warn('TrustedTypes policy ' + s + ' could not be created.'), null);
        }
      },
      te = function () {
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
      tt = function (e, t, n, i) {
        return eA(e, t) && eg(e[t]) ? eM(i.base ? e_(i.base) : {}, e[t], i.transform) : n;
      },
      tn = function (e, t, n) {
        let i = eA(e, t) ? e[t] : void 0;
        return i && 'object' == typeof i ? e_(i) : n();
      };
    !(function e() {
      let t,
        n,
        i =
          arguments.length > 0 && void 0 !== arguments[0]
            ? arguments[0]
            : 'u' < typeof window
              ? null
              : window,
        s = (t) => e(t);
      if (
        ((s.version = '3.4.16'),
        (s.removed = []),
        !i || !i.document || 9 !== i.document.nodeType || !i.Element)
      )
        return ((s.isSupported = !1), s);
      let a = i.document,
        r = a,
        l = r.currentScript;
      i.DocumentFragment;
      let o = i.HTMLTemplateElement,
        c = i.Node,
        u = i.Element,
        d = i.NodeFilter;
      (void 0 === i.NamedNodeMap && (i.NamedNodeMap || i.MozNamedAttrMap), i.HTMLFormElement);
      let h = i.DOMParser,
        m = i.trustedTypes,
        f = u.prototype,
        p = ez(f, 'cloneNode'),
        g = ez(f, 'remove'),
        y = ez(f, 'removeAttributeNode'),
        b = ez(f, 'nextSibling'),
        w = ez(f, 'childNodes'),
        x = ez(f, 'parentNode'),
        v = ez(f, 'shadowRoot'),
        S = ez(f, 'attributes'),
        E = c && c.prototype ? ez(c.prototype, 'nodeType') : null,
        T = c && c.prototype ? ez(c.prototype, 'nodeName') : null,
        I = c && c.prototype ? ez(c.prototype, 'ownerDocument') : null,
        j = function (e) {
          return E ? E(e) : e.nodeType;
        },
        A = function (e) {
          return T ? T(e) : e.nodeName;
        };
      if ('function' == typeof o) {
        let e = a.createElement('template');
        e.content && e.content.ownerDocument && (a = e.content.ownerDocument);
      }
      let O = '',
        C = !1,
        k = 0,
        N = function () {
          if (k > 0)
            throw ek(
              'A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the "DOMPurify and Trusted Types" section of the README.',
            );
        },
        M = function (e) {
          (N(), k++);
          try {
            return t.createHTML(e);
          } finally {
            k--;
          }
        },
        _ = function (e) {
          (N(), k++);
          try {
            return t.createScriptURL(e);
          } finally {
            k--;
          }
        },
        z = a,
        D = z.implementation,
        R = z.createNodeIterator,
        L = z.createDocumentFragment,
        F = z.getElementsByTagName,
        $ = r.importNode,
        U = te();
      s.isSupported =
        'function' == typeof ee && 'function' == typeof x && D && void 0 !== D.createHTMLDocument;
      let P = eX,
        W = null,
        B = eM({}, [...eD, ...eR, ...eL, ...e$, ...eP]),
        H = null,
        q = eM({}, [...eW, ...eB, ...eH, ...eq]),
        K = Object.seal(
          el(null, {
            tagNameCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
            attributeNameCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
            allowCustomizedBuiltInElements: { writable: !0, configurable: !1, enumerable: !0, value: !1 },
          }),
        ),
        V = null,
        Y = null,
        G = Object.seal(
          el(null, {
            tagCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
            attributeCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
          }),
        ),
        J = !0,
        X = !0,
        Z = !1,
        Q = !0,
        et = !1,
        en = !0,
        ei = !1,
        es = !1,
        eo = null,
        ec = null,
        eu = !1,
        eN = !1,
        e6 = !1,
        ti = !1,
        ts = !0,
        ta = !1,
        tr = 'user-content-',
        tl = !0,
        to = !1,
        tc = {},
        tu = null,
        td = eM({}, [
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
        th = null,
        tm = eM({}, ['audio', 'video', 'img', 'source', 'image', 'track']),
        tf = null,
        tp = eM({}, [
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
        tg = 'http://www.w3.org/1998/Math/MathML',
        ty = 'http://www.w3.org/2000/svg',
        tb = 'http://www.w3.org/1999/xhtml',
        tw = tb,
        tx = !1,
        tv = null,
        tS = eM({}, [tg, ty, tb], eb),
        tE = ea(['mi', 'mo', 'mn', 'ms', 'mtext']),
        tT = eM({}, tE),
        tI = ea(['annotation-xml']),
        tj = eM({}, tI),
        tA = eM({}, ['title', 'style', 'font', 'a', 'script']),
        tO = null,
        tC = ['application/xhtml+xml', 'text/html'],
        tk = null,
        tN = null,
        tM = a.createElement('form'),
        t_ = function (e) {
          return e instanceof RegExp || e instanceof Function;
        },
        tz = function () {
          let e = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : {};
          if (tN && tN === e) return;
          ((e && 'object' == typeof e) || (e = {}),
            (e = e_(e)),
            (tk =
              'application/xhtml+xml' ===
              (tO = -1 === tC.indexOf(e.PARSER_MEDIA_TYPE) ? 'text/html' : e.PARSER_MEDIA_TYPE)
                ? eb
                : ey),
            (W = tt(e, 'ALLOWED_TAGS', B, { transform: tk })),
            (H = tt(e, 'ALLOWED_ATTR', q, { transform: tk })),
            (tv = tt(e, 'ALLOWED_NAMESPACES', tS, { transform: eb })),
            (tf = tt(e, 'ADD_URI_SAFE_ATTR', tp, { transform: tk, base: tp })),
            (th = tt(e, 'ADD_DATA_URI_TAGS', tm, { transform: tk, base: tm })),
            (tu = tt(e, 'FORBID_CONTENTS', td, { transform: tk })),
            (V = tt(e, 'FORBID_TAGS', e_({}), { transform: tk })),
            (Y = tt(e, 'FORBID_ATTR', e_({}), { transform: tk })),
            (tc =
              !!eA(e, 'USE_PROFILES') &&
              (e.USE_PROFILES && 'object' == typeof e.USE_PROFILES ? e_(e.USE_PROFILES) : e.USE_PROFILES)),
            (J = !1 !== e.ALLOW_ARIA_ATTR),
            (X = !1 !== e.ALLOW_DATA_ATTR),
            (Z = e.ALLOW_UNKNOWN_PROTOCOLS || !1),
            (Q = !1 !== e.ALLOW_SELF_CLOSE_IN_ATTR),
            (et = e.SAFE_FOR_TEMPLATES || !1),
            (en = !1 !== e.SAFE_FOR_XML),
            (ei = e.WHOLE_DOCUMENT || !1),
            (eN = e.RETURN_DOM || !1),
            (e6 = e.RETURN_DOM_FRAGMENT || !1),
            (ti = e.RETURN_TRUSTED_TYPE || !1),
            (eu = e.FORCE_BODY || !1),
            (ts = !1 !== e.SANITIZE_DOM),
            (ta = e.SANITIZE_NAMED_PROPS || !1),
            (tl = !1 !== e.KEEP_CONTENT),
            (to = e.IN_PLACE || !1),
            (P = !(function (e) {
              try {
                return (eC(e, ''), !0);
              } catch (e) {
                return !1;
              }
            })(e.ALLOWED_URI_REGEXP)
              ? eX
              : e.ALLOWED_URI_REGEXP),
            (tw = 'string' == typeof e.NAMESPACE ? e.NAMESPACE : tb),
            (tT = tn(e, 'MATHML_TEXT_INTEGRATION_POINTS', () => eM({}, tE))),
            (tj = tn(e, 'HTML_INTEGRATION_POINTS', () => eM({}, tI))));
          let i = tn(e, 'CUSTOM_ELEMENT_HANDLING', () => el(null));
          if (
            ((K = el(null)),
            eA(i, 'tagNameCheck') && t_(i.tagNameCheck) && (K.tagNameCheck = i.tagNameCheck),
            eA(i, 'attributeNameCheck') &&
              t_(i.attributeNameCheck) &&
              (K.attributeNameCheck = i.attributeNameCheck),
            eA(i, 'allowCustomizedBuiltInElements') &&
              'boolean' == typeof i.allowCustomizedBuiltInElements &&
              (K.allowCustomizedBuiltInElements = i.allowCustomizedBuiltInElements),
            er(K),
            et && (X = !1),
            e6 && (eN = !0),
            tc &&
              ((W = eM({}, eP)),
              (H = el(null)),
              !0 === tc.html && (eM(W, eD), eM(H, eW)),
              !0 === tc.svg && (eM(W, eR), eM(H, eB), eM(H, eq)),
              !0 === tc.svgFilters && (eM(W, eL), eM(H, eB), eM(H, eq)),
              !0 === tc.mathMl && (eM(W, e$), eM(H, eH), eM(H, eq))),
            (G.tagCheck = null),
            (G.attributeCheck = null),
            eA(e, 'ADD_TAGS') &&
              ('function' == typeof e.ADD_TAGS
                ? (G.tagCheck = e.ADD_TAGS)
                : eg(e.ADD_TAGS) && (W === B && (W = e_(W)), eM(W, e.ADD_TAGS, tk))),
            eA(e, 'ADD_ATTR') &&
              ('function' == typeof e.ADD_ATTR
                ? (G.attributeCheck = e.ADD_ATTR)
                : eg(e.ADD_ATTR) && (H === q && (H = e_(H)), eM(H, e.ADD_ATTR, tk))),
            eA(e, 'ADD_FORBID_CONTENTS') &&
              eg(e.ADD_FORBID_CONTENTS) &&
              (tu === td && (tu = e_(tu)), eM(tu, e.ADD_FORBID_CONTENTS, tk)),
            tl && (W['#text'] = !0),
            ei && eM(W, ['html', 'head', 'body']),
            W.table && (eM(W, ['tbody']), delete V.tbody),
            e.TRUSTED_TYPES_POLICY)
          ) {
            if ('function' != typeof e.TRUSTED_TYPES_POLICY.createHTML)
              throw ek('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');
            if ('function' != typeof e.TRUSTED_TYPES_POLICY.createScriptURL)
              throw ek('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');
            let n = t;
            t = e.TRUSTED_TYPES_POLICY;
            try {
              O = M('');
            } catch (e) {
              throw ((t = n), e);
            }
          } else
            null === e.TRUSTED_TYPES_POLICY
              ? ((t = void 0), (O = ''))
              : (void 0 === t && (C || ((n = e9(m, l)), (C = !0)), (t = n)),
                t && 'string' == typeof O && (O = M('')));
          (ea && ea(e), (tN = e));
        },
        tD = eM({}, [...eR, ...eL, ...eF]),
        tR = eM({}, [...e$, ...eU]),
        tL = function (e) {
          var t, n, i;
          let s = x(e);
          (s && s.tagName) || (s = { namespaceURI: tw, tagName: 'template' });
          let a = ey(e.tagName),
            r = ey(s.tagName);
          return (
            !!tv[e.namespaceURI] &&
            (e.namespaceURI === ty
              ? (t = s).namespaceURI === tb
                ? 'svg' === a
                : t.namespaceURI === tg
                  ? 'svg' === a && ('annotation-xml' === r || tT[r])
                  : !!tD[a]
              : e.namespaceURI === tg
                ? (n = s).namespaceURI === tb
                  ? 'math' === a
                  : n.namespaceURI === ty
                    ? 'math' === a && tj[r]
                    : !!tR[a]
                : e.namespaceURI === tb
                  ? ((i = s).namespaceURI !== ty || !!tj[r]) &&
                    (i.namespaceURI !== tg || !!tT[r]) &&
                    !tR[a] &&
                    (tA[a] || !tD[a])
                  : 'application/xhtml+xml' === tO && !!tv[e.namespaceURI])
          );
        },
        tF = function (e) {
          ef(s.removed, { element: e });
          try {
            x(e).removeChild(e);
          } catch (t) {
            if ((g(e), !x(e)))
              throw ek(
                'a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place',
              );
          }
        },
        t$ = function (e, t, n) {
          try {
            y(e, t);
          } catch (t) {
            try {
              e.removeAttribute(n);
            } catch (e) {}
          }
        },
        tU = function (e) {
          tB(e);
          let t = w(e);
          if (t) {
            let e = [];
            (ed(t, (t) => {
              ef(e, t);
            }),
              ed(e, (e) => {
                try {
                  g(e);
                } catch (e) {}
              }));
          }
          let n = S(e);
          if (n)
            for (let t = n.length - 1; t >= 0; --t) {
              let i = n[t],
                s = i && i.name;
              'string' == typeof s && t$(e, i, s);
            }
        },
        tP = function (e, t, n) {
          if (!n)
            try {
              n = t.getAttributeNode(e);
            } catch (e) {
              n = null;
            }
          ef(s.removed, { attribute: n || null, from: t });
          try {
            n ? y(t, n) : t.removeAttribute(e);
          } catch (n) {
            try {
              t.removeAttribute(e);
            } catch (e) {}
          }
          if ('is' === e)
            if (eN || e6)
              try {
                tF(t);
              } catch (e) {}
            else
              try {
                t.setAttribute(e, '');
              } catch (e) {}
        },
        tW = function (e) {
          let t = S(e);
          if (t)
            for (let n = t.length - 1; n >= 0; --n) {
              let i = t[n],
                s = i && i.name;
              'string' != typeof s || H[tk(s)] || t$(e, i, s);
            }
        },
        tB = function (e) {
          let t = [e];
          for (; t.length > 0;) {
            let e = t.pop();
            1 === j(e) && tW(e);
            let n = w(e);
            if (n) for (let e = n.length - 1; e >= 0; --e) t.push(n[e]);
          }
        },
        tH = function (e, t) {
          return !!en && ('patchsrc' === e || ('for' === e && 'label' !== t && 'output' !== t));
        },
        tq = function (e) {
          if (!en) return;
          let t = [e];
          for (; t.length > 0;) {
            let e = t.pop(),
              n = j(e);
            if (7 === n || (8 === n && eC(e3, e.data))) {
              try {
                g(e);
              } catch (e) {}
              continue;
            }
            if (1 === n) {
              let t = tk(A(e));
              try {
                (e.hasAttribute && e.hasAttribute('patchsrc') && e.removeAttribute('patchsrc'),
                  e.hasAttribute && e.hasAttribute('for') && tH('for', t) && e.removeAttribute('for'));
              } catch (e) {}
            }
            let i = w(e);
            if (i) for (let e = i.length - 1; e >= 0; --e) t.push(i[e]);
          }
        },
        tK = function (e) {
          let n = null,
            i = null;
          if (eu) e = '<remove></remove>' + e;
          else {
            let t = ew(e, /^[\r\n\t ]+/);
            i = t && t[0];
          }
          'application/xhtml+xml' === tO &&
            tw === tb &&
            (e = '<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' + e + '</body></html>');
          let s = t ? M(e) : e;
          if (tw === tb)
            try {
              n = new h().parseFromString(s, tO);
            } catch (e) {}
          if (!n || !n.documentElement) {
            n = D.createDocument(tw, 'template', null);
            try {
              n.documentElement.innerHTML = tx ? O : s;
            } catch (e) {}
          }
          let r = n.body || n.documentElement;
          return (e && i && r.insertBefore(a.createTextNode(i), r.childNodes[0] || null), tw === tb)
            ? F.call(n, ei ? 'html' : 'body')[0]
            : ei
              ? n.documentElement
              : r;
        },
        tV = function (e) {
          let t = I ? I(e) : e.ownerDocument;
          return R.call(
            t || e,
            e,
            d.SHOW_ELEMENT |
              d.SHOW_COMMENT |
              d.SHOW_TEXT |
              d.SHOW_PROCESSING_INSTRUCTION |
              d.SHOW_CDATA_SECTION,
            null,
          );
        },
        tY = function (e) {
          return ((e = ex(e, eK, ' ')), (e = ex(e, eV, ' ')), (e = ex(e, eY, ' ')));
        },
        tG = function (e) {
          var t;
          e.normalize();
          let n = I ? I(e) : e.ownerDocument,
            i = R.call(
              n || e,
              e,
              d.SHOW_TEXT | d.SHOW_COMMENT | d.SHOW_CDATA_SECTION | d.SHOW_PROCESSING_INSTRUCTION,
              null,
            ),
            s = i.nextNode();
          for (; s;) ((s.data = tY(s.data)), (s = i.nextNode()));
          let a = null == (t = e.querySelectorAll) ? void 0 : t.call(e, 'template');
          a &&
            ed(a, (e) => {
              tX(e.content) && tG(e.content);
            });
        },
        tJ = function (e) {
          let t = T ? T(e) : null;
          return (
            'string' == typeof t &&
            'form' === tk(t) &&
            ('string' != typeof e.nodeName ||
              'string' != typeof e.textContent ||
              'function' != typeof e.removeChild ||
              e.attributes !== S(e) ||
              'function' != typeof e.removeAttribute ||
              'function' != typeof e.removeAttributeNode ||
              'function' != typeof e.getAttributeNode ||
              'function' != typeof e.setAttribute ||
              'string' != typeof e.namespaceURI ||
              'function' != typeof e.insertBefore ||
              'function' != typeof e.hasChildNodes ||
              e.nodeType !== E(e) ||
              e.childNodes !== w(e))
          );
        },
        tX = function (e) {
          if (!E || 'object' != typeof e || null === e) return !1;
          try {
            return 11 === E(e);
          } catch (e) {
            return !1;
          }
        },
        tZ = function (e) {
          if (!E || 'object' != typeof e || null === e) return !1;
          try {
            return 'number' == typeof E(e);
          } catch (e) {
            return !1;
          }
        };
      function tQ(e, t, n) {
        0 !== e.length &&
          ed(e, (e) => {
            e.call(s, t, n, tN);
          });
      }
      let t0 = function (e, t) {
          if (e instanceof RegExp) return eC(e, t);
          if (e instanceof Function) {
            for (var n = arguments.length, i = Array(n > 2 ? n - 2 : 0), s = 2; s < n; s++)
              i[s - 2] = arguments[s];
            return !!e(t, ...i);
          }
          return !1;
        },
        t1 = function (e, t, n) {
          if (!V[t] && t8(t) && t0(K.tagNameCheck, t)) return !1;
          if (tl && !tu[t]) {
            let t = x(e),
              i = w(e);
            if (i && t) {
              let s = i.length;
              for (let a = s - 1; a >= 0; --a) {
                let s = e === n ? p(i[a], !0) : i[a];
                t.insertBefore(s, b(e));
              }
            }
          }
          return (tF(e), !0);
        },
        t2 = function (e, t, n, i) {
          return 0 === e.length ? t : t === n || t === i ? e_(t) : t;
        },
        t3 = function (e, t) {
          return e !== t && null === x(e) && (to && tB(e), !0);
        },
        t5 = function (e, t) {
          if ((tQ(U.beforeSanitizeElements, e, null), t3(e, t))) return !0;
          if (tJ(e)) return (tF(e), !0);
          let n = tk(A(e));
          if (
            ((W = t2(U.uponSanitizeElement, W, B, eo)),
            tQ(U.uponSanitizeElement, e, { tagName: n, allowedTags: W }),
            t3(e, t))
          )
            return !0;
          if (
            (en &&
              e.hasChildNodes() &&
              !tZ(e.firstElementChild) &&
              eC(e2, e.textContent) &&
              eC(e2, e.innerHTML)) ||
            (en &&
              e.namespaceURI === tb &&
              e8[n] &&
              (tZ(e.firstElementChild) || ('string' == typeof e.textContent && eC(e7[n], e.textContent)))) ||
            7 === e.nodeType ||
            (en && 8 === e.nodeType && eC(e3, e.data))
          )
            return (tF(e), !0);
          if (V[n] || (!(G.tagCheck instanceof Function && G.tagCheck(n)) && !W[n])) {
            let i = t1(e, n, t);
            return !!(!1 === i && (tQ(U.afterSanitizeElements, e, null), t3(e, t))) || i;
          }
          if (
            (1 === j(e) && !tL(e)) ||
            (('noscript' === n || 'noembed' === n || 'noframes' === n) && eC(e5, e.innerHTML))
          )
            return (tF(e), !0);
          if (et && 3 === e.nodeType) {
            let t = tY(e.textContent);
            e.textContent !== t && (ef(s.removed, { element: e.cloneNode() }), (e.textContent = t));
          }
          return (tQ(U.afterSanitizeElements, e, null), t3(e, t));
        },
        t4 = function (e, t, n) {
          if (Y[t] || tH(t, e) || (ts && ('id' === t || 'name' === t) && (n in a || n in tM))) return !1;
          let i = H[t] || (G.attributeCheck instanceof Function && G.attributeCheck(t, e));
          return (
            !!((X && eC(eG, t)) || (J && eC(eJ, t))) ||
            (i
              ? !(
                  !(tf[t] || eC(P, ex(n, eQ, ''))) &&
                  (('src' !== t && 'xlink:href' !== t && 'href' !== t) ||
                    'script' === e ||
                    0 !== ev(n, 'data:') ||
                    !th[e]) &&
                  (!Z || eC(eZ, ex(n, eQ, '')))
                ) || !n
              : (t8(e) && t0(K.tagNameCheck, e) && t0(K.attributeNameCheck, t, e)) ||
                ('is' === t && K.allowCustomizedBuiltInElements && t0(K.tagNameCheck, n)))
          );
        },
        t6 = eM({}, [
          'annotation-xml',
          'color-profile',
          'font-face',
          'font-face-format',
          'font-face-name',
          'font-face-src',
          'font-face-uri',
          'missing-glyph',
        ]),
        t8 = function (e) {
          return !t6[ey(e)] && eC(e1, e);
        },
        t7 = function (e, n, i, s) {
          if (t && 'object' == typeof m && 'function' == typeof m.getAttributeType && !i)
            switch (m.getAttributeType(e, n)) {
              case 'TrustedHTML':
                return M(s);
              case 'TrustedScriptURL':
                return _(s);
            }
          return s;
        },
        t9 = function (e, t, n, i) {
          try {
            if ((n ? e.setAttributeNS(n, t, i) : e.setAttribute(t, i), tJ(e))) return (tF(e), !1);
            return !0;
          } catch (n) {
            return (tP(t, e), !1);
          }
        },
        ne = function (e, t) {
          if ((tQ(U.beforeSanitizeAttributes, e, null), t3(e, t))) return;
          let n = e.attributes;
          if (!n || tJ(e)) return;
          let i = {
              attrName: '',
              attrValue: '',
              keepAttr: !0,
              allowedAttributes: (H = t2(U.uponSanitizeAttribute, H, q, ec)),
              forceKeepAttr: void 0,
            },
            a = n.length,
            r = tk(e.nodeName);
          for (; a--;) {
            let t = n[a],
              l = t.name,
              o = t.namespaceURI,
              c = t.value,
              u = tk(l),
              d = 'value' === l ? c : eS(c),
              h = !1;
            if (
              ((i.attrName = u),
              (i.attrValue = d),
              (i.keepAttr = !0),
              (i.forceKeepAttr = void 0),
              tQ(U.uponSanitizeAttribute, e, i),
              (d = i.attrValue),
              ta && ('id' === u || 'name' === u) && 0 !== ev(d, tr) && (tP(l, e, t), (d = tr + d), (h = !0)),
              (en &&
                eC(
                  /((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i,
                  d,
                )) ||
                ('attributename' === u && ew(d, 'href')))
            ) {
              tP(l, e, t);
              continue;
            }
            if (!i.forceKeepAttr) {
              if (!i.keepAttr || (!Q && eC(e4, d)) || (et && (d = tY(d)), !t4(r, u, d))) {
                tP(l, e, t);
                continue;
              }
              (d = t7(r, u, o, d)) !== c && t9(e, l, o, d) && h && em(s.removed);
            }
          }
          (tQ(U.afterSanitizeAttributes, e, null), t3(e, t));
        },
        nt = function (e) {
          let t = null,
            n = tV(e);
          for (tQ(U.beforeSanitizeShadowDOM, e, null); (t = n.nextNode());)
            if (
              (tQ(U.uponSanitizeShadowNode, t, null),
              t5(t, e),
              ne(t, e),
              tX(t.content) && nt(t.content),
              1 === j(t))
            ) {
              let e = v(t);
              tX(e) && (nn(e), nt(e));
            }
          tQ(U.afterSanitizeShadowDOM, e, null);
        },
        nn = function (e) {
          let t = [{ node: e, shadow: null }];
          for (; t.length > 0;) {
            let e = t.pop();
            if (e.shadow) {
              nt(e.shadow);
              continue;
            }
            let n = e.node,
              i = 1 === j(n),
              s = w(n);
            if (s) for (let e = s.length - 1; e >= 0; --e) t.push({ node: s[e], shadow: null });
            if (i) {
              let e = T ? T(n) : null;
              if ('string' == typeof e && 'template' === tk(e)) {
                let e = n.content;
                tX(e) && t.push({ node: e, shadow: null });
              }
            }
            if (i) {
              let e = v(n);
              tX(e) && t.push({ node: null, shadow: e }, { node: e, shadow: null });
            }
          }
        };
      return (
        (s.sanitize = function (e) {
          let n = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : {},
            i = null,
            a = null,
            l = null,
            o = null;
          if (
            ((tx = !e) && (e = '<!-->'),
            'string' != typeof e &&
              !tZ(e) &&
              'string' !=
                typeof (e = (function (e) {
                  switch (typeof e) {
                    case 'string':
                      return e;
                    case 'number':
                      return eE(e);
                    case 'boolean':
                      return eT(e);
                    case 'bigint':
                      return eI ? eI(e) : '0';
                    case 'symbol':
                      return ej ? ej(e) : 'Symbol()';
                    case 'undefined':
                    default:
                      return eO(e);
                    case 'function':
                    case 'object': {
                      if (null === e) return eO(e);
                      let t = ez(e, 'toString');
                      if ('function' == typeof t) {
                        let n = t(e);
                        return 'string' == typeof n ? n : eO(n);
                      }
                      return eO(e);
                    }
                  }
                })(e)))
          )
            throw ek('dirty is not a string, aborting');
          if (!s.isSupported) return e;
          (es ? ((W = eo), (H = ec)) : tz(n),
            (U.uponSanitizeElement.length > 0 || U.uponSanitizeAttribute.length > 0) && (W = e_(W)),
            U.uponSanitizeAttribute.length > 0 && (H = e_(H)),
            (s.removed = []));
          let c = to && 'string' != typeof e && tZ(e);
          if (c) {
            tq(e);
            let t = A(e);
            if ('string' == typeof t) {
              let n = tk(t);
              if (!W[n] || V[n]) throw (tU(e), ek('root node is forbidden and cannot be sanitized in-place'));
            }
            if (tJ(e)) throw (tU(e), ek('root node is clobbered and cannot be sanitized in-place'));
            try {
              nn(e);
            } catch (t) {
              throw (tU(e), t);
            }
          } else if (tZ(e))
            ((1 === (a = (i = tK('<!---->')).ownerDocument.importNode(e, !0)).nodeType &&
              'BODY' === a.nodeName) ||
            'HTML' === a.nodeName
              ? (i = a)
              : i.appendChild(a),
              nn(i));
          else {
            if (!eN && !et && !ei && -1 === e.indexOf('<')) return t && ti ? M(e) : e;
            if (!(i = tK(e))) return eN ? null : ti ? O : '';
          }
          i && eu && tF(i.firstChild);
          let u = c ? e : i;
          try {
            let e = tV(u);
            for (; (l = e.nextNode());) (t5(l, u), ne(l, u), tX(l.content) && nt(l.content));
          } catch (t) {
            throw (
              c &&
                (tU(e),
                ed(s.removed, (e) => {
                  e.element && tB(e.element);
                })),
              t
            );
          }
          if (c) {
            let t = !1;
            if (
              (ed(s.removed, (n) => {
                n.element && (n.element === e && (t = !0), tB(n.element));
              }),
              t)
            )
              throw ek(
                'a node selected for removal could not be safely returned; refusing to sanitize in place',
              );
            return (et && tG(e), e);
          }
          if (eN) {
            if ((et && tG(i), e6))
              for (o = L.call(i.ownerDocument); i.firstChild;) o.appendChild(i.firstChild);
            else o = i;
            return ((H.shadowroot || H.shadowrootmode) && (o = $.call(r, o, !0)), o);
          }
          let d = ei ? i.outerHTML : i.innerHTML;
          return (
            ei &&
              W['!doctype'] &&
              i.ownerDocument &&
              i.ownerDocument.doctype &&
              i.ownerDocument.doctype.name &&
              eC(e0, i.ownerDocument.doctype.name) &&
              (d = '<!DOCTYPE ' + i.ownerDocument.doctype.name + '>\n' + d),
            et && (d = tY(d)),
            t && ti ? M(d) : d
          );
        }),
        (s.setConfig = function () {
          let e = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : {};
          (tz(e), (es = !0), (eo = W), (ec = H));
        }),
        (s.clearConfig = function () {
          ((tN = null), (es = !1), (eo = null), (ec = null), (t = n), (O = ''));
        }),
        (s.isValidAttribute = function (e, t, n) {
          return (tN || tz({}), t4(tk(e), tk(t), n));
        }),
        (s.addHook = function (e, t) {
          'function' != typeof t || (eA(U, e) && ef(U[e], t));
        }),
        (s.removeHook = function (e, t) {
          if (eA(U, e)) {
            if (void 0 !== t) {
              let n = eh(U[e], t);
              return -1 === n ? void 0 : ep(U[e], n, 1)[0];
            }
            return em(U[e]);
          }
        }),
        (s.removeHooks = function (e) {
          eA(U, e) && (U[e] = []);
        }),
        (s.removeAllHooks = function () {
          U = te();
        }),
        s
      );
    })();
    let ti = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;
    function ts(e) {
      let t = [],
        n = [],
        i = new Set();
      for (let s of (function (e) {
        let t = [],
          n = '',
          i = !1,
          s = !1;
        for (let a of e)
          ('"' === a ? (i = !i) : '<' !== a || i ? '>' !== a || i || (s = !1) : (s = !0),
            (',' !== a && ';' !== a) || i || s ? (n += a) : (t.push(n), (n = '')));
        return (t.push(n), t.map((e) => e.trim()).filter(Boolean));
      })(e)) {
        let e = /^(.*?)<([^>]+)>$/.exec(s),
          a = (e ? e[2] : s)?.trim() ?? '',
          r =
            e?.[1]
              ?.trim()
              .replace(/^"(.*)"$/, '$1')
              .trim() || null;
        if (!ti.test(a)) {
          n.push(s);
          continue;
        }
        let l = a.toLowerCase();
        i.has(l) || (i.add(l), t.push({ name: r, email: a }));
      }
      return { valid: t, invalid: n };
    }
    function ta(e) {
      return e.name
        ? /[",;<>@]/.test(e.name)
          ? `"${e.name.replace(/"/g, '')}" <${e.email}>`
          : `${e.name} <${e.email}>`
        : e.email;
    }
    function tr(e, t) {
      let n = (e ?? '').replace(/^\s*((re|odp|aw|fwd?|pd|przekaż|wg|tr)\s*(\[\d+\])?\s*:\s*)+/i, '').trim();
      return `${t}: ${n}`;
    }
    function tl(e, t) {
      let n = t.find((t) => t.id === e.identityId);
      if (!n) return { problem: 'no-identity', invalid: [], draft: null };
      let i = ts(e.to),
        s = ts(e.cc),
        a = ts(e.bcc),
        r = [...i.invalid, ...s.invalid, ...a.invalid];
      return r.length > 0
        ? { problem: 'invalid-recipients', invalid: r, draft: null }
        : i.valid.length + s.valid.length + a.valid.length === 0
          ? { problem: 'no-recipients', invalid: [], draft: null }
          : {
              problem: null,
              invalid: [],
              draft: {
                identity: { name: n.name, email: n.email },
                to: i.valid,
                cc: s.valid,
                bcc: a.valid,
                subject: e.subject,
                textBody: e.text,
                ...(void 0 !== e.html ? { htmlBody: e.html } : {}),
                ...(e.inReplyTo ? { inReplyTo: e.inReplyTo } : {}),
                ...(e.references ? { references: e.references } : {}),
                ...(e.attachments ? { attachments: e.attachments } : {}),
              },
            };
    }
    class to {
      api;
      folders;
      now;
      draftId;
      submitted;
      constructor(e, t, n = () => new Date()) {
        ((this.api = e),
          (this.folders = t),
          (this.now = n),
          (this.draftId = null),
          (this.submitted = new Map()));
      }
      get savedDraft() {
        return this.draftId;
      }
      async saveDraft(e) {
        return (
          (this.draftId = await this.api.saveDraft(e, this.folders.drafts, this.draftId ?? void 0)),
          this.draftId
        );
      }
      async send(e, t, n) {
        let i = await this.saveDraft(e),
          s = n ?? new Date(this.now().getTime() + 1e4),
          a = [...e.to, ...(e.cc ?? []), ...(e.bcc ?? [])].map((e) => e.email),
          r = await this.api.submit({
            emailId: i,
            identityId: t,
            draftsMailboxId: this.folders.drafts,
            sentMailboxId: this.folders.sent,
            sendAt: { at: s, from: e.identity.email, recipients: a },
          });
        return (this.submitted.set(r, i), (this.draftId = null), { submissionId: r, releaseAt: s });
      }
      async undo(e) {
        if (!(await this.api.cancelSubmission(e))) return !1;
        let t = this.submitted.get(e);
        return (
          t &&
            (await this.api.updateEmails({
              [t]: {
                [`mailboxIds/${this.folders.sent}`]: null,
                [`mailboxIds/${this.folders.drafts}`]: !0,
                'keywords/$draft': !0,
              },
            }),
            (this.draftId = t)),
          !0
        );
      }
    }
    let tc = /(-?)(?:([a-z_]+):)?(?:"([^"]*)"|(\S+))/gi,
      tu = { k: 1024, m: 1048576, g: 0x40000000 },
      td = {
        mailboxes: [],
        mailboxId: null,
        query: '',
        ids: [],
        total: 0,
        emails: {},
        active: null,
        selected: new Set(),
        loading: !1,
        error: null,
        online: !0,
      };
    function th(e, t) {
      return e.find((e) => e.role === t);
    }
    function tm(e, t, n) {
      if (null === n || !t.has(n)) return n;
      let i = e.indexOf(n);
      for (let n = 1; n < e.length; n += 1) {
        let s = e[i + n];
        if (void 0 !== s && !t.has(s)) return s;
        let a = e[i - n];
        if (void 0 !== a && !t.has(a)) return a;
      }
      return null;
    }
    class tf {
      api;
      sync;
      now;
      state;
      listeners;
      queryToken;
      constructor(e, t, n = () => new Date()) {
        ((this.api = e),
          (this.sync = t),
          (this.now = n),
          (this.state = td),
          (this.listeners = new Set()),
          (this.queryToken = 0),
          (this.subscribe = (e) => (this.listeners.add(e), () => this.listeners.delete(e))),
          (this.snapshot = () => this.state));
      }
      subscribe;
      snapshot;
      update(e) {
        for (let t of ((this.state = { ...this.state, ...e }), this.listeners)) t();
      }
      fail(e) {
        e instanceof C
          ? this.update({ online: !1, loading: !1 })
          : this.update({ error: e instanceof Error ? e.message : String(e), loading: !1 });
      }
      async start() {
        this.update({ loading: !0 });
        try {
          await this.sync.syncMailboxes();
          let e = (await this.api.mailboxes()).list,
            t = th(e, 'inbox') ?? e[0];
          (this.update({ mailboxes: e, online: !0 }), await this.openMailbox(t?.id ?? null));
        } catch (e) {
          this.fail(e);
        }
      }
      async load(e) {
        let t = (this.queryToken += 1),
          { mailboxId: n, query: i, ids: s } = this.state,
          a = i
            ? (function (e, t) {
                let n = [[]];
                for (let i of (function (e) {
                  let t = [];
                  for (let n of e.matchAll(tc)) {
                    let e = n[3] ?? n[4] ?? '',
                      i = n[2]?.toLowerCase() ?? null;
                    ('' !== e || null !== i) && t.push({ negated: '-' === n[1], key: i, value: e });
                  }
                  return t;
                })(e)) {
                  if (null === i.key && !i.negated && 'OR' === i.value) {
                    n.push([]);
                    continue;
                  }
                  let e = (function (e, t) {
                    let { key: n, value: i } = e;
                    switch (n) {
                      case 'from':
                      case 'to':
                      case 'cc':
                      case 'bcc':
                      case 'subject':
                      case 'body':
                        return { [n]: i };
                      case 'has':
                        return 'attachment' === i.toLowerCase() ? { hasAttachment: !0 } : null;
                      case 'is': {
                        let e = i.toLowerCase();
                        if ('unread' === e) return { notKeyword: '$seen' };
                        if ('read' === e) return { hasKeyword: '$seen' };
                        if ('flagged' === e || 'starred' === e) return { hasKeyword: '$flagged' };
                        if ('draft' === e) return { hasKeyword: '$draft' };
                        if ('answered' === e) return { hasKeyword: '$answered' };
                        return null;
                      }
                      case 'in': {
                        let e = t.mailboxId(i);
                        return e ? { inMailbox: e } : null;
                      }
                      case 'before':
                      case 'after': {
                        let e = (function (e) {
                          let t = /^(\d{4})[-/](\d{2})[-/](\d{2})$/.exec(e);
                          if (!t) return null;
                          let n = new Date(Date.UTC(Number(t[1]), Number(t[2]) - 1, Number(t[3])));
                          return Number.isNaN(n.getTime()) || n.getUTCDate() !== Number(t[3]) ? null : n;
                        })(i);
                        return e ? { [n]: e.toISOString() } : null;
                      }
                      case 'older_than':
                      case 'newer_than': {
                        let e = (function (e, t) {
                          let n = /^(\d+)([dwmy])$/i.exec(e);
                          if (!n?.[1] || !n[2]) return null;
                          let i = { d: 1, w: 7, m: 30, y: 365 }[n[2].toLowerCase()];
                          return new Date(t.getTime() - Number(n[1]) * i * 864e5);
                        })(i, t.now);
                        if (!e) return null;
                        return 'older_than' === n ? { before: e.toISOString() } : { after: e.toISOString() };
                      }
                      case 'larger':
                      case 'smaller': {
                        let e = (function (e) {
                          let t = /^(\d+(?:\.\d+)?)([kmg]?)b?$/i.exec(e);
                          if (!t?.[1]) return null;
                          let n = tu[(t[2] ?? '').toLowerCase()] ?? 1;
                          return Math.round(Number(t[1]) * n);
                        })(i);
                        if (null === e) return null;
                        return 'larger' === n ? { minSize: e } : { maxSize: e };
                      }
                      case null:
                        return { text: i };
                      default:
                        return null;
                    }
                  })(i, t) ?? { text: null === i.key ? i.value : `${i.key}:${i.value}` };
                  (n[n.length - 1] ?? []).push(i.negated ? { operator: 'NOT', conditions: [e] } : e);
                }
                let i = n
                    .filter((e) => e.length > 0)
                    .map((e) => {
                      let [t, ...n] = e;
                      return t && 0 === n.length ? t : { operator: 'AND', conditions: e };
                    }),
                  [s, ...a] = i;
                return s ? (0 === a.length ? s : { operator: 'OR', conditions: i }) : null;
              })(i, {
                now: this.now(),
                mailboxId: (e) =>
                  this.state.mailboxes.find(
                    (t) => t.role === e.toLowerCase() || t.name.toLowerCase() === e.toLowerCase(),
                  )?.id,
              })
            : null;
        this.update({ loading: !0, error: null });
        try {
          let i = a || (n ? { inMailbox: n } : void 0),
            r = await this.api.page({ ...(i ? { filter: i } : {}), position: e ? s.length : 0, limit: 100 });
          if (t !== this.queryToken) return;
          let l = { ...this.state.emails };
          for (let e of r.emails.list) l[e.id] = e;
          this.update({
            ids: e ? [...s, ...r.query.ids] : r.query.ids,
            total: r.query.total ?? r.query.ids.length,
            emails: l,
            loading: !1,
            online: !0,
          });
        } catch (e) {
          t === this.queryToken && this.fail(e);
        }
      }
      async openMailbox(e) {
        (this.update({ mailboxId: e, query: '', ids: [], active: null, selected: new Set() }),
          await this.load(!1));
      }
      async search(e) {
        (this.update({ query: e.trim(), ids: [], active: null, selected: new Set() }), await this.load(!1));
      }
      async loadMore() {
        this.state.loading || this.state.ids.length >= this.state.total || (await this.load(!0));
      }
      select(e) {
        this.update({ selected: e });
      }
      async open(e) {
        this.update({ active: e });
        let t = this.state.emails[e];
        t && !t.keywords.$seen && (await this.setKeyword([e], '$seen', !0));
      }
      targets(e) {
        return e
          ? [...e]
          : this.state.selected.size > 0
            ? [...this.state.selected]
            : this.state.active
              ? [this.state.active]
              : [];
      }
      patchLocal(e, t) {
        let n = { ...this.state.emails };
        for (let i of e) {
          let e = n[i];
          e && (n[i] = t(e));
        }
        this.update({ emails: n });
      }
      async setKeyword(e, t, n) {
        let i = this.targets(e);
        for (let e of (this.patchLocal(i, (e) => {
          let i = Object.fromEntries(Object.entries(e.keywords).filter(([e]) => e !== t));
          return { ...e, keywords: n ? { ...i, [t]: !0 } : i };
        }),
        i))
          await this.sync.updateEmail(e, { [`keywords/${t}`]: !!n || null });
        await this.flush();
      }
      async toggleFlag(e) {
        let t = this.targets(e),
          n = t.every((e) => this.state.emails[e]?.keywords.$flagged);
        await this.setKeyword(t, '$flagged', !n);
      }
      async move(e, t) {
        let n = new Set(this.targets(t).filter((t) => !this.state.emails[t]?.mailboxIds[e]));
        for (let t of n) {
          let n = this.state.emails[t];
          n &&
            (await this.sync.updateEmail(
              t,
              (function (e, t) {
                let n = { [`mailboxIds/${t}`]: !0 };
                for (let i of Object.keys(e.mailboxIds)) i !== t && (n[`mailboxIds/${i}`] = null);
                return n;
              })(n, e),
            ));
        }
        (this.update({
          active: tm(this.state.ids, n, this.state.active),
          ids: this.state.ids.filter((e) => !n.has(e)),
          total: this.state.total - n.size,
          selected: new Set(),
        }),
          await this.flush());
      }
      async moveToRole(e, t) {
        let n = th(this.state.mailboxes, e);
        if (!n) return;
        let i = this.targets(t);
        if ('trash' === e && this.state.mailboxId === n.id) {
          let e = new Set(i);
          for (let e of i) await this.sync.destroyEmail(e);
          (this.update({
            active: tm(this.state.ids, e, this.state.active),
            ids: this.state.ids.filter((t) => !e.has(t)),
            total: this.state.total - e.size,
            selected: new Set(),
          }),
            await this.flush());
          return;
        }
        await this.move(n.id, i);
      }
      async flush() {
        try {
          let e = await this.sync.flush();
          this.update({ online: !e.offline });
        } catch (e) {
          this.fail(e);
        }
      }
      async onStateChange(e) {
        try {
          await this.sync.onStateChange(e);
          let t = e.changed[this.api.accountId];
          (t?.Mailbox && this.update({ mailboxes: (await this.api.mailboxes()).list }),
            t?.Email && (await this.load(!1)));
        } catch (e) {
          this.fail(e);
        }
      }
      async identities() {
        return (await this.api.identities()).list;
      }
      mailbox(e) {
        return th(this.state.mailboxes, e);
      }
    }
    let tp = {
        appName: 'Nexus Mail',
        compose: 'Nowa wiadomość',
        folders: 'Foldery',
        search: 'Szukaj w poczcie',
        searchHint: 'np. from:anna has:attachment is:unread',
        list: 'Lista wiadomości',
        noSubject: '(bez tematu)',
        unread: 'nieprzeczytana',
        flagged: 'oznaczona flagą',
        attachment: 'ma załącznik',
        empty: 'Brak wiadomości',
        loading: 'Wczytywanie…',
        offline: 'Brak połączenia — zmiany zostaną wysłane po jego odzyskaniu.',
        reply: 'Odpowiedz',
        replyAll: 'Odpowiedz wszystkim',
        forward: 'Przekaż dalej',
        archive: 'Archiwizuj',
        delete: 'Usuń',
        spam: 'Oznacz jako spam',
        flag: 'Flaga',
        markUnread: 'Oznacz jako nieprzeczytaną',
        loadImages: 'Obrazy zdalne zostały zablokowane, aby chronić Twoją prywatność.',
        showImages: 'Pokaż obrazy',
        from: 'Od',
        to: 'Do',
        cc: 'DW',
        bcc: 'UDW',
        subject: 'Temat',
        send: 'Wyślij',
        sendLater: 'Wyślij później',
        schedule: 'Zaplanuj wysyłkę',
        discard: 'Odrzuć',
        sent: 'Wiadomość wysłana.',
        undo: 'Cofnij',
        undone: 'Wysyłanie anulowane — wiadomość wróciła do szkiców.',
        draftSaved: 'Szkic zapisany',
        attach: 'Dołącz plik',
        signOut: 'Wyloguj',
        theme: 'Motyw',
        themeLight: 'Jasny',
        themeDark: 'Ciemny',
        themeAmoled: 'AMOLED',
        themeMidnight: 'Midnight',
        noMessageSelected: 'Wybierz wiadomość, aby ją przeczytać.',
        recipientsInvalid: 'Popraw adresy odbiorców.',
        sendFailed: 'Nie udało się wysłać wiadomości.',
        error: 'Wystąpił błąd',
      },
      tg = {
        appName: 'Nexus Mail',
        compose: 'New message',
        folders: 'Folders',
        search: 'Search mail',
        searchHint: 'e.g. from:anna has:attachment is:unread',
        list: 'Message list',
        noSubject: '(no subject)',
        unread: 'unread',
        flagged: 'flagged',
        attachment: 'has attachment',
        empty: 'No messages',
        loading: 'Loading…',
        offline: 'Offline — changes will be sent when the connection returns.',
        reply: 'Reply',
        replyAll: 'Reply all',
        forward: 'Forward',
        archive: 'Archive',
        delete: 'Delete',
        spam: 'Report spam',
        flag: 'Flag',
        markUnread: 'Mark as unread',
        loadImages: 'Remote images were blocked to protect your privacy.',
        showImages: 'Show images',
        from: 'From',
        to: 'To',
        cc: 'Cc',
        bcc: 'Bcc',
        subject: 'Subject',
        send: 'Send',
        sendLater: 'Send later',
        schedule: 'Schedule send',
        discard: 'Discard',
        sent: 'Message sent.',
        undo: 'Undo',
        undone: 'Sending cancelled — the message is back in drafts.',
        draftSaved: 'Draft saved',
        attach: 'Attach file',
        signOut: 'Sign out',
        theme: 'Theme',
        themeLight: 'Light',
        themeDark: 'Dark',
        themeAmoled: 'AMOLED',
        themeMidnight: 'Midnight',
        noMessageSelected: 'Select a message to read it.',
        recipientsInvalid: 'Check the recipient addresses.',
        sendFailed: 'The message could not be sent.',
        error: 'An error occurred',
      };
    function ty(e) {
      return (
        e.textBody
          .map((t) => (t.partId ? e.bodyValues[t.partId]?.value : void 0))
          .filter((e) => void 0 !== e)
          .join('\n') || e.preview
      );
    }
    function tb({
      t: e,
      email: t,
      api: n,
      onArchive: i,
      onDelete: a,
      onSpam: r,
      onFlag: o,
      onUnread: c,
      onReply: u,
      onForward: d,
    }) {
      let h,
        [m, f] = (0, l.useState)(null),
        [p, g] = (0, l.useState)(!1),
        [y, b] = (0, l.useState)(0),
        w = `/api/render?account=${encodeURIComponent(n.accountId)}&email=${encodeURIComponent(t.id)}&theme=${'dark' === (h = document.documentElement.dataset.theme) || 'amoled' === h || 'midnight' === h ? 'dark' : 'light'}${p ? '&remote=1' : ''}`;
      ((0, l.useEffect)(() => {
        let e = !1;
        return (
          f(null),
          g(!1),
          n.emails([t.id]).then((t) => {
            e || f(t.list[0] ?? null);
          }),
          () => {
            e = !0;
          }
        );
      }, [n, t.id]),
        (0, l.useEffect)(() => {
          let e = !1;
          return (
            b(0),
            fetch(w, { method: 'HEAD' }).then((t) => {
              e || b(Number(t.headers.get('x-nexus-blocked-remote') ?? '0'));
            }),
            () => {
              e = !0;
            }
          );
        }, [w]));
      let x = 'rounded-lg px-3 py-1.5 hover:bg-hover disabled:opacity-50';
      return (0, s.jsxs)('article', {
        className: 'flex min-h-0 flex-1 flex-col bg-surface',
        'aria-labelledby': 'nm-reader-subject',
        children: [
          (0, s.jsxs)('div', {
            className: 'flex flex-wrap gap-1 border-b border-line px-4 py-2',
            role: 'toolbar',
            'aria-label': e.list,
            children: [
              (0, s.jsx)('button', {
                type: 'button',
                className: x,
                disabled: !m,
                onClick: () => {
                  m && u(m, !1);
                },
                children: e.reply,
              }),
              (0, s.jsx)('button', {
                type: 'button',
                className: x,
                disabled: !m,
                onClick: () => {
                  m && u(m, !0);
                },
                children: e.replyAll,
              }),
              (0, s.jsx)('button', {
                type: 'button',
                className: x,
                disabled: !m,
                onClick: () => {
                  m && d(m);
                },
                children: e.forward,
              }),
              (0, s.jsx)('button', { type: 'button', className: x, onClick: i, children: e.archive }),
              (0, s.jsx)('button', { type: 'button', className: x, onClick: r, children: e.spam }),
              (0, s.jsx)('button', { type: 'button', className: x, onClick: a, children: e.delete }),
              (0, s.jsx)('button', {
                type: 'button',
                className: x,
                'aria-pressed': !!t.keywords.$flagged,
                onClick: o,
                children: e.flag,
              }),
              (0, s.jsx)('button', { type: 'button', className: x, onClick: c, children: e.markUnread }),
            ],
          }),
          (0, s.jsxs)('header', {
            className: 'flex flex-col gap-1 px-6 pt-5 pb-3',
            children: [
              (0, s.jsx)('h1', {
                id: 'nm-reader-subject',
                className: 'text-xl font-semibold',
                children: t.subject || e.noSubject,
              }),
              (0, s.jsxs)('p', {
                children: [
                  (0, s.jsxs)('span', { className: 'text-muted', children: [e.from, ': '] }),
                  (t.from ?? []).map(ta).join(', '),
                ],
              }),
              (0, s.jsxs)('p', {
                className: 'text-muted',
                children: [
                  e.to,
                  ': ',
                  (t.to ?? []).map(ta).join(', '),
                  t.cc?.length ? ` \xb7 ${e.cc}: ${t.cc.map(ta).join(', ')}` : '',
                ],
              }),
            ],
          }),
          y > 0 && !p
            ? (0, s.jsxs)('p', {
                role: 'status',
                className: 'mx-6 mb-2 flex items-center justify-between gap-3 rounded-lg bg-subtle px-3 py-2',
                children: [
                  (0, s.jsx)('span', { children: e.loadImages }),
                  (0, s.jsx)('button', {
                    type: 'button',
                    className: 'font-semibold text-accent',
                    onClick: () => {
                      g(!0);
                    },
                    children: e.showImages,
                  }),
                ],
              })
            : null,
          (0, s.jsx)('iframe', {
            title: t.subject || e.noSubject,
            src: w,
            sandbox: 'allow-popups allow-popups-to-escape-sandbox',
            className: 'min-h-0 w-full flex-1 border-0 bg-surface',
          }),
          m?.attachments.length
            ? (0, s.jsx)('ul', {
                className: 'flex flex-wrap gap-2 border-t border-line px-6 py-3',
                'aria-label': e.attachment,
                children: m.attachments.map((e) =>
                  (0, s.jsx)(
                    'li',
                    {
                      className: 'rounded-lg border border-line px-3 py-1.5',
                      children: (0, s.jsx)('a', {
                        href: `/jmap/download/${encodeURIComponent(n.accountId)}/${encodeURIComponent(e.blobId ?? '')}/${encodeURIComponent(e.name ?? 'attachment')}?accept=${encodeURIComponent(e.type)}`,
                        download: e.name ?? !0,
                        children: e.name ?? e.type,
                      }),
                    },
                    e.blobId ?? e.partId,
                  ),
                ),
              })
            : null,
        ],
      });
    }
    function tw({ t: e, seed: t, composer: n, identities: i, onClose: a, onSent: r, onUndone: o }) {
      let [c, u] = (0, l.useState)([]),
        [d, h] = (0, l.useState)(() =>
          (function (e) {
            var t, n, i, s, a, r, l, o;
            let c = { identityId: '', to: '', cc: '', bcc: '', subject: '', text: '' };
            if (e.replyTo) {
              let r,
                l,
                o,
                u,
                d,
                h,
                m,
                f =
                  ((t = e.replyTo),
                  (n = e.own ?? []),
                  (i = e.all ?? !1),
                  (s = ty(e.replyTo)),
                  (a = (e, t) => `${t}, ${e}:`),
                  (r = new Set(n.map((e) => e.toLowerCase()))),
                  (l = t.replyTo?.length ? t.replyTo : (t.from ?? [])),
                  0 ===
                    (u = (o = (e, t) => {
                      let n = [],
                        i = new Set(t);
                      for (let t of e) {
                        let e = t.email.toLowerCase();
                        i.has(e) || r.has(e) || (i.add(e), n.push(t));
                      }
                      return n;
                    })(l, new Set())).length && (u = o(t.to ?? [], new Set())),
                  (d = i
                    ? o([...(t.to ?? []), ...(t.cc ?? [])], new Set(u.map((e) => e.email.toLowerCase())))
                    : []),
                  (h = t.messageId ?? []),
                  (m = t.from?.[0]),
                  {
                    to: u,
                    cc: d,
                    subject: tr(t.subject, 'Re'),
                    inReplyTo: h,
                    references: [...(t.references ?? []), ...h],
                    quotedText: `

${a(m ? ta(m) : '', t.sentAt ?? t.receivedAt)}
${s
  .split('\n')
  .map((e) => (e.startsWith('>') ? `>${e}` : `> ${e}`))
  .join('\n')}`,
                  });
              return {
                ...c,
                to: f.to.map(ta).join(', '),
                cc: f.cc.map(ta).join(', '),
                subject: f.subject,
                text: f.quotedText,
                inReplyTo: f.inReplyTo,
                references: f.references,
              };
            }
            if (e.forward) {
              let t =
                ((r = e.forward),
                (l = ty(e.forward)),
                (o = (e) => `---------- Forwarded message ----------
From: ${e.from}
Date: ${e.date}
Subject: ${e.subject}
To: ${e.to}`),
                {
                  subject: tr(r.subject, 'Fwd'),
                  text: `

${o({ from: (r.from ?? []).map(ta).join(', '), to: (r.to ?? []).map(ta).join(', '), date: r.sentAt ?? r.receivedAt, subject: r.subject ?? '' })}

${l}`,
                });
              return { ...c, subject: t.subject, text: t.text };
            }
            return c;
          })(t),
        ),
        [m, f] = (0, l.useState)(null),
        [p, g] = (0, l.useState)(!1),
        [y, b] = (0, l.useState)(!1),
        [w, x] = (0, l.useState)(''),
        v = (0, l.useRef)(!1);
      ((0, l.useEffect)(() => {
        i().then((e) => {
          (u(e), h((t) => (t.identityId ? t : { ...t, identityId: e[0]?.id ?? '' })));
        });
      }, [i]),
        (0, l.useEffect)(() => {
          if (!v.current) return;
          let e = setTimeout(() => {
            let e = tl(d, c);
            e.draft &&
              n.saveDraft(e.draft).then(() => {
                g(!0);
              });
          }, 2e3);
          return () => {
            clearTimeout(e);
          };
        }, [d, c, n]));
      let S = (e) => (t) => {
        ((v.current = !0), g(!1), h({ ...d, [e]: t.target.value }));
      };
      async function E() {
        let t = w ? new Date(w) : void 0,
          i = tl(d, c);
        if (!i.draft)
          return void f(
            'invalid-recipients' === i.problem
              ? `${e.recipientsInvalid} ${i.invalid.join(', ')}`
              : e.recipientsInvalid,
          );
        b(!0);
        try {
          let { submissionId: e } = await n.send(i.draft, d.identityId, t);
          ((v.current = !1),
            a(),
            r(() => {
              n.undo(e).then((e) => {
                e && o();
              });
            }));
        } catch {
          f(e.sendFailed);
        } finally {
          b(!1);
        }
      }
      let T = 'w-full rounded-lg border border-line bg-canvas px-3 py-2';
      return (0, s.jsxs)('section', {
        role: 'dialog',
        'aria-modal': 'false',
        'aria-labelledby': 'nm-compose-title',
        className:
          'nm-enter fixed right-6 bottom-0 flex w-[min(640px,calc(100vw-2rem))] flex-col gap-2 rounded-t-2xl border border-line bg-raised p-4 shadow-xl',
        onKeyDown: (e) => {
          ('Enter' === e.key && (e.ctrlKey || e.metaKey) && E(), 'Escape' === e.key && a());
        },
        children: [
          (0, s.jsx)('h2', {
            id: 'nm-compose-title',
            className: 'font-semibold',
            children: d.subject || e.compose,
          }),
          (0, s.jsxs)('form', {
            className: 'flex flex-col gap-2',
            onSubmit: (e) => {
              (e.preventDefault(), E());
            },
            children: [
              (0, s.jsxs)('label', {
                className: 'flex items-center gap-2',
                children: [
                  (0, s.jsx)('span', { className: 'w-12 text-muted', children: e.from }),
                  (0, s.jsx)('select', {
                    className: T,
                    value: d.identityId,
                    onChange: S('identityId'),
                    children: c.map((e) => (0, s.jsx)('option', { value: e.id, children: ta(e) }, e.id)),
                  }),
                ],
              }),
              ['to', 'cc', 'bcc'].map((t) =>
                (0, s.jsxs)(
                  'label',
                  {
                    className: 'flex items-center gap-2',
                    children: [
                      (0, s.jsx)('span', { className: 'w-12 text-muted', children: e[t] }),
                      (0, s.jsx)('input', {
                        className: T,
                        value: d[t],
                        onChange: S(t),
                        autoComplete: 'email',
                      }),
                    ],
                  },
                  t,
                ),
              ),
              (0, s.jsxs)('label', {
                className: 'flex items-center gap-2',
                children: [
                  (0, s.jsx)('span', { className: 'w-12 text-muted', children: e.subject }),
                  (0, s.jsx)('input', { className: T, value: d.subject, onChange: S('subject') }),
                ],
              }),
              (0, s.jsx)('textarea', {
                'aria-label': e.compose,
                className: `${T} min-h-60`,
                value: d.text,
                onChange: S('text'),
              }),
              m ? (0, s.jsx)('p', { role: 'alert', className: 'text-danger', children: m }) : null,
              (0, s.jsxs)('div', {
                className: 'flex items-center gap-2',
                children: [
                  (0, s.jsx)('button', {
                    type: 'submit',
                    disabled: y,
                    className:
                      'rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50',
                    children: w ? e.schedule : e.send,
                  }),
                  (0, s.jsxs)('label', {
                    className: 'flex items-center gap-2',
                    children: [
                      (0, s.jsx)('span', { className: 'text-muted', children: e.sendLater }),
                      (0, s.jsx)('input', {
                        type: 'datetime-local',
                        value: w,
                        className: 'rounded-lg border border-line bg-canvas px-2 py-1',
                        onChange: (e) => {
                          x(e.target.value);
                        },
                      }),
                    ],
                  }),
                  (0, s.jsx)('span', {
                    className: 'ml-auto text-muted',
                    role: 'status',
                    children: p ? e.draftSaved : '',
                  }),
                  (0, s.jsx)('button', {
                    type: 'button',
                    className: 'rounded-lg px-3 py-2 hover:bg-hover',
                    onClick: a,
                    children: e.discard,
                  }),
                ],
              }),
            ],
          }),
        ],
      });
    }
    let tx = ['inbox', 'drafts', 'sent', 'archive', 'junk', 'trash'];
    function tv(e) {
      let t = e.role ? tx.indexOf(e.role) : -1;
      return -1 === t ? tx.length : t;
    }
    function tS({ t: e, mailboxes: t, current: n, onOpen: i, onCompose: a, onDrop: r }) {
      let l = [...t].sort(
        (e, t) => tv(e) - tv(t) || e.sortOrder - t.sortOrder || e.name.localeCompare(t.name),
      );
      return (0, s.jsxs)('nav', {
        className: 'flex min-h-0 flex-col gap-2 p-3 max-lg:hidden',
        'aria-label': e.folders,
        children: [
          (0, s.jsx)('button', {
            type: 'button',
            onClick: a,
            className: 'mb-2 rounded-xl bg-accent px-4 py-3 font-semibold text-on-accent',
            children: e.compose,
          }),
          (0, s.jsx)('ul', {
            className: 'flex flex-col gap-0.5 overflow-y-auto',
            children: l.map((e) =>
              (0, s.jsx)(
                'li',
                {
                  children: (0, s.jsxs)('button', {
                    type: 'button',
                    'aria-current': e.id === n ? 'page' : void 0,
                    className: `flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-hover ${e.id === n ? 'bg-selected font-semibold' : ''}`,
                    onClick: () => {
                      i(e.id);
                    },
                    onDragOver: (e) => {
                      e.dataTransfer.types.includes('application/x-nexus-emails') && e.preventDefault();
                    },
                    onDrop: (t) => {
                      t.preventDefault();
                      let n = JSON.parse(t.dataTransfer.getData('application/x-nexus-emails') || '[]');
                      Array.isArray(n) &&
                        r(
                          n.filter((e) => 'string' == typeof e),
                          e.id,
                        );
                    },
                    children: [
                      (0, s.jsx)('span', { className: 'truncate', children: e.name }),
                      e.unreadEmails > 0
                        ? (0, s.jsx)('span', { className: 'text-muted', children: e.unreadEmails })
                        : null,
                    ],
                  }),
                },
                e.id,
              ),
            ),
          }),
        ],
      });
    }
    let tE = ['light', 'dark', 'amoled', 'midnight'],
      tT = { light: 'themeLight', dark: 'themeDark', amoled: 'themeAmoled', midnight: 'themeMidnight' };
    function tI({ t: e }) {
      let [t, n] = (0, l.useState)('light');
      return (
        (0, l.useEffect)(() => {
          let e = document.documentElement.dataset.theme;
          tE.includes(e) && n(e);
        }, []),
        (0, s.jsxs)('label', {
          className: 'flex items-center gap-2',
          children: [
            (0, s.jsx)('span', { className: 'text-muted', children: e.theme }),
            (0, s.jsx)('select', {
              value: t,
              className: 'rounded-lg border border-line bg-surface px-2 py-1',
              onChange: (e) => {
                let t = e.target.value;
                n(t);
                document.documentElement.dataset.theme = t;
                try {
                  localStorage.setItem('nm-theme', t);
                } catch {}
              },
              children: tE.map((t) => (0, s.jsx)('option', { value: t, children: e[tT[t]] }, t)),
            }),
          ],
        })
      );
    }
    async function tj() {
      let e = new D({
          sessionUrl: `${window.location.origin}/.well-known/jmap`,
          sameOrigin: !0,
          headers: { 'x-requested-with': 'nexus' },
        }),
        t = await $.open(e),
        n = await V.open(indexedDB, t.accountId),
        i = new tf(t, new J(t, n));
      await i.start();
      let s = P(e, {
        types: ['Email', 'Mailbox', 'EmailSubmission'],
        onStateChange: (e) => {
          i.onStateChange(e);
        },
      }).catch(() => null);
      return {
        controller: i,
        api: t,
        stop: () => {
          s.then((e) => {
            e?.();
          });
        },
      };
    }
    let tA = () => () => void 0;
    e.s(
      [
        'MailApp',
        0,
        function ({ email: e, name: t, locale: n }) {
          let i = 'en' === n ? tg : tp,
            [a, r] = (0, l.useState)(null),
            [o, c] = (0, l.useState)(null),
            [u, d] = (0, l.useState)(null),
            [h, m] = (0, l.useState)(null);
          (0, l.useEffect)(() => {
            let e = null,
              t = !1;
            return (
              tj()
                .then((n) => {
                  t ? n.stop() : ((e = n), r(n));
                })
                .catch((e) => {
                  401 === e.status
                    ? window.location.assign('/auth/login')
                    : c(e instanceof Error ? e.message : String(e));
                }),
              () => {
                ((t = !0), e?.stop());
              }
            );
          }, []);
          let f = a?.controller,
            p = (0, l.useSyncExternalStore)(f?.subscribe ?? tA, f?.snapshot ?? (() => td), () => td),
            g = (0, l.useMemo)(() => new Date(), [p.ids]),
            y = (0, l.useMemo)(
              () => p.ids.map((e) => p.emails[e]).filter((e) => void 0 !== e),
              [p.ids, p.emails],
            ),
            b = (0, l.useMemo)(() => {
              let e = f?.mailbox('drafts'),
                t = f?.mailbox('sent');
              return a && e && t ? new to(a.api, { drafts: e.id, sent: t.id }) : null;
            }, [a, f, p.mailboxes]),
            w = (0, l.useCallback)(() => (f ? f.identities() : Promise.resolve([])), [f]),
            x = (0, l.useCallback)(
              (e) => {
                !f ||
                  e.target instanceof HTMLInputElement ||
                  e.target instanceof HTMLTextAreaElement ||
                  ('c' === e.key
                    ? d({})
                    : 'e' === e.key
                      ? f.moveToRole('archive')
                      : '#' === e.key || 'Delete' === e.key
                        ? f.moveToRole('trash')
                        : 's' === e.key
                          ? f.toggleFlag()
                          : '/' === e.key &&
                            (e.preventDefault(), document.getElementById('nm-search')?.focus()));
              },
              [f],
            );
          if (
            ((0, l.useEffect)(
              () => (
                window.addEventListener('keydown', x),
                () => {
                  window.removeEventListener('keydown', x);
                }
              ),
              [x],
            ),
            o)
          )
            return (0, s.jsx)('main', {
              className: 'grid h-full place-items-center p-8 text-center',
              children: (0, s.jsxs)('p', { role: 'alert', children: [i.error, ': ', o] }),
            });
          let v = p.active ? p.emails[p.active] : void 0;
          return (0, s.jsxs)('div', {
            className:
              'grid h-full grid-cols-[260px_minmax(320px,420px)_1fr] bg-canvas max-lg:grid-cols-[1fr]',
            children: [
              (0, s.jsx)(tS, {
                t: i,
                mailboxes: p.mailboxes,
                current: p.mailboxId,
                onOpen: (e) => void f?.openMailbox(e),
                onCompose: () => {
                  d({});
                },
                onDrop: (e, t) => void f?.move(t, e),
              }),
              (0, s.jsxs)('section', {
                className: 'flex min-h-0 flex-col border-x border-line bg-surface',
                'aria-label': i.list,
                children: [
                  (0, s.jsxs)('form', {
                    role: 'search',
                    className: 'flex items-center gap-2 border-b border-line p-3',
                    onSubmit: (e) => {
                      e.preventDefault();
                      let t = new FormData(e.currentTarget).get('q');
                      f?.search('string' == typeof t ? t : '');
                    },
                    children: [
                      (0, s.jsx)('label', {
                        className: 'nm-sr-only',
                        htmlFor: 'nm-search',
                        children: i.search,
                      }),
                      (0, s.jsx)('input', {
                        id: 'nm-search',
                        name: 'q',
                        type: 'search',
                        placeholder: i.search,
                        title: i.searchHint,
                        className: 'w-full rounded-lg border border-line bg-canvas px-3 py-2 text-ink',
                      }),
                    ],
                  }),
                  p.online
                    ? null
                    : (0, s.jsx)('p', {
                        role: 'status',
                        className: 'bg-subtle px-3 py-2 text-muted',
                        children: i.offline,
                      }),
                  p.error
                    ? (0, s.jsxs)('p', {
                        role: 'alert',
                        className: 'px-3 py-2 text-danger',
                        children: [i.error, ': ', p.error],
                      })
                    : null,
                  (0, s.jsx)('div', {
                    className: 'min-h-0 flex-1',
                    children: (0, s.jsx)(j, {
                      messages: y,
                      selected: p.selected,
                      active: p.active,
                      now: g,
                      locale: 'en' === n ? 'en-US' : 'pl-PL',
                      labels: {
                        list: i.list,
                        noSubject: i.noSubject,
                        unread: i.unread,
                        flagged: i.flagged,
                        attachment: i.attachment,
                        empty: p.loading ? i.loading : i.empty,
                      },
                      onOpen: (e) => void f?.open(e),
                      onSelectionChange: (e) => f?.select(e),
                      onEndReached: () => void f?.loadMore(),
                      onDragStart: (e, t) => {
                        (t.dataTransfer.setData('application/x-nexus-emails', JSON.stringify(e)),
                          (t.dataTransfer.effectAllowed = 'move'));
                      },
                    }),
                  }),
                ],
              }),
              (0, s.jsxs)('main', {
                className: 'flex min-h-0 flex-col max-lg:hidden',
                children: [
                  (0, s.jsxs)('header', {
                    className:
                      'flex items-center justify-end gap-3 border-b border-line bg-surface px-4 py-2',
                    children: [
                      (0, s.jsx)('span', { className: 'text-muted', children: t || e }),
                      (0, s.jsx)(tI, { t: i }),
                      (0, s.jsx)('form', {
                        action: '/auth/logout',
                        method: 'post',
                        onSubmit: (e) => {
                          (e.preventDefault(),
                            fetch('/auth/logout', {
                              method: 'POST',
                              headers: { 'x-requested-with': 'nexus' },
                            })
                              .then((e) => e.json())
                              .then((e) => {
                                window.location.assign(e.location);
                              }));
                        },
                        children: (0, s.jsx)('button', {
                          type: 'submit',
                          className: 'rounded-lg px-3 py-1 text-accent hover:bg-hover',
                          children: i.signOut,
                        }),
                      }),
                    ],
                  }),
                  v && a
                    ? (0, s.jsx)(tb, {
                        t: i,
                        email: v,
                        api: a.api,
                        onArchive: () => void f?.moveToRole('archive', [v.id]),
                        onDelete: () => void f?.moveToRole('trash', [v.id]),
                        onSpam: () => void f?.moveToRole('junk', [v.id]),
                        onFlag: () => void f?.toggleFlag([v.id]),
                        onUnread: () => void f?.setKeyword([v.id], '$seen', !1),
                        onReply: (t, n) => {
                          d({ replyTo: t, all: n, own: [e] });
                        },
                        onForward: (e) => {
                          d({ forward: e });
                        },
                      })
                    : (0, s.jsx)('p', {
                        className: 'grid flex-1 place-items-center text-muted',
                        children: i.noMessageSelected,
                      }),
                ],
              }),
              u && b && f
                ? (0, s.jsx)(tw, {
                    t: i,
                    seed: u,
                    composer: b,
                    identities: w,
                    onClose: () => {
                      d(null);
                    },
                    onSent: (e) => {
                      m({ text: i.sent, undo: e });
                    },
                    onUndone: () => {
                      m({ text: i.undone });
                    },
                  })
                : null,
              h
                ? (0, s.jsxs)('div', {
                    role: 'status',
                    className:
                      'nm-enter fixed bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-4 rounded-xl bg-raised px-5 py-3 shadow-lg',
                    children: [
                      (0, s.jsx)('span', { children: h.text }),
                      h.undo
                        ? (0, s.jsx)('button', {
                            type: 'button',
                            className: 'font-semibold text-accent',
                            onClick: h.undo,
                            children: i.undo,
                          })
                        : null,
                      (0, s.jsx)('button', {
                        type: 'button',
                        'aria-label': '×',
                        onClick: () => {
                          m(null);
                        },
                        children: '×',
                      }),
                    ],
                  })
                : null,
            ],
          });
        },
      ],
      63003,
    );
  },
]);
