module.exports = [
  79620,
  (a) => {
    'use strict';
    let b, c;
    var d,
      e = a.i(82235);
    let f = ['#6A45F5', '#B3261E', '#1B6E3E', '#8A4F00', '#33207F', '#5733D6', '#3F424D', '#4527AD'];
    function g({ name: a, email: b, size: c = 32 }) {
      let d, h, i;
      return (0, e.jsx)('span', {
        'aria-hidden': 'true',
        className: 'nm-avatar',
        style: {
          width: c,
          height: c,
          background: (function (a) {
            let b = 0;
            for (let c of a.toLowerCase()) b = (31 * b + (c.codePointAt(0) ?? 0)) >>> 0;
            return f[b % f.length] ?? f[0];
          })(b),
          fontSize: Math.round(0.42 * c),
        },
        children:
          ((h = (d = (a ?? '')
            .replace(/["'()]/g, '')
            .trim()
            .split(/\s+/)
            .filter(Boolean))[0]),
          (i = d.length > 1 ? d[d.length - 1] : void 0),
          h
            ? `${Array.from(h)[0] ?? ''}${i ? (Array.from(i)[0] ?? '') : ''}`.toUpperCase()
            : (Array.from(b)[0] ?? '?').toUpperCase()),
      });
    }
    var h = a.i(47229),
      i = a.i(96731);
    function j(a, b, c) {
      let d,
        e = c.initialDeps ?? [],
        f = !0;
      function g() {
        let g = a();
        return (
          (g.length !== e.length || g.some((a, b) => e[b] !== a)) &&
            ((e = g),
            (d = b(...g)),
            (null == c ? void 0 : c.onChange) && !(f && c.skipInitialOnChange) && c.onChange(d),
            (f = !1)),
          d
        );
      }
      return (
        (g.updateDeps = (a) => {
          e = a;
        }),
        g
      );
    }
    function k(a, b) {
      if (void 0 !== a) return a;
      throw Error(`Unexpected undefined${b ? `: ${b}` : ''}`);
    }
    let l = (a, b) => 1.01 > Math.abs(a - b),
      m = () => {
        if (void 0 !== b) return b;
        if ('u' < typeof navigator) return (b = !1);
        if (/iP(hone|od|ad)/.test(navigator.userAgent)) return (b = !0);
        let a = navigator.maxTouchPoints;
        return (b = 'MacIntel' === navigator.platform && void 0 !== a && a > 0);
      },
      n = (a) => {
        let { offsetWidth: b, offsetHeight: c } = a;
        return { width: b, height: c };
      },
      o = (a) => a,
      p = (a) => {
        let b = Math.max(a.startIndex - a.overscan, 0),
          c = Math.min(a.endIndex + a.overscan, a.count - 1) - b + 1,
          d = Array(c);
        for (let a = 0; a < c; a++) d[a] = b + a;
        return d;
      },
      q = (a, b) => {
        let c = a.scrollElement;
        if (!c) return;
        let d = a.targetWindow;
        if (!d) return;
        let e = (a) => {
          let { width: c, height: d } = a;
          b({ width: Math.round(c), height: Math.round(d) });
        };
        if ((e(n(c)), !d.ResizeObserver)) return () => {};
        let f = new d.ResizeObserver((b) => {
          let d = () => {
            let a = b[0];
            if (null == a ? void 0 : a.borderBoxSize) {
              let b = a.borderBoxSize[0];
              if (b) return void e({ width: b.inlineSize, height: b.blockSize });
            }
            e(n(c));
          };
          a.options.useAnimationFrameWithResizeObserver ? requestAnimationFrame(d) : d();
        });
        return (
          f.observe(c, { box: 'border-box' }),
          () => {
            f.unobserve(c);
          }
        );
      },
      r = { passive: !0 },
      s = (a, b) =>
        ((a, b, c) => {
          var d, e;
          let f,
            g = a.scrollElement;
          if (!g) return;
          let h = a.targetWindow;
          if (!h) return;
          let i = a.options.useScrollendEvent && !0,
            j = 0,
            k = i
              ? null
              : ((d = () => b(c(g), !1)),
                (e = a.options.isScrollingResetDelay),
                Object.assign(
                  function (...a) {
                    (h.clearTimeout(f), (f = h.setTimeout(() => d.apply(this, a), e)));
                  },
                  {
                    cancel: () => {
                      h.clearTimeout(f);
                    },
                  },
                )),
            l = (a) => () => {
              ((j = c(g)), null == k || k(), b(j, a));
            },
            m = l(!0),
            n = l(!1);
          return (
            g.addEventListener('scroll', m, r),
            i && g.addEventListener('scrollend', n, r),
            () => {
              (g.removeEventListener('scroll', m),
                i && g.removeEventListener('scrollend', n),
                null == k || k.cancel());
            }
          );
        })(a, b, (b) => {
          let { horizontal: c, isRtl: d } = a.options;
          return c ? b.scrollLeft * ((d && -1) || 1) : b.scrollTop;
        }),
      t = (a, b, c) => {
        if (c.options.useCachedMeasurements) {
          let b = c.indexFromElement(a),
            d = c.options.getItemKey(b);
          return c.itemSizeCache.get(d) ?? c.options.estimateSize(b);
        }
        if (null == b ? void 0 : b.borderBoxSize) {
          let a = b.borderBoxSize[0];
          if (a) return Math.round(a[c.options.horizontal ? 'inlineSize' : 'blockSize']);
        }
        if (!b) {
          let b = c.indexFromElement(a),
            d = c.options.getItemKey(b),
            e = c.itemSizeCache.get(d);
          if (void 0 !== e) return e;
        }
        return a[c.options.horizontal ? 'offsetWidth' : 'offsetHeight'];
      },
      u = (a, { adjustments: b = 0, behavior: c }, d) => {
        var e, f;
        null == (f = null == (e = d.scrollElement) ? void 0 : e.scrollTo) ||
          f.call(e, { [d.options.horizontal ? 'left' : 'top']: a + b, behavior: c });
      };
    class v {
      constructor(a) {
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
            var a, b, c;
            return (
              (null ==
              (c = null == (b = null == (a = this.targetWindow) ? void 0 : a.performance) ? void 0 : b.now)
                ? void 0
                : c.call(b)) ?? Date.now()
            );
          }),
          (this.observer = (() => {
            let a = null,
              b = () =>
                a ||
                (this.targetWindow && this.targetWindow.ResizeObserver
                  ? (a = new this.targetWindow.ResizeObserver((a) => {
                      a.forEach((a) => {
                        let b = () => {
                          let b = a.target,
                            c = this.indexFromElement(b);
                          if (!b.isConnected) {
                            for (let [a, c] of (this.observer.unobserve(b), this.elementsCache))
                              if (c === b) {
                                this.elementsCache.delete(a);
                                break;
                              }
                            return;
                          }
                          this.isIndexInRange(c) &&
                            this.shouldMeasureDuringScroll(c) &&
                            this.resizeItem(c, this.options.measureElement(b, a, this));
                        };
                        this.options.useAnimationFrameWithResizeObserver ? requestAnimationFrame(b) : b();
                      });
                    }))
                  : null);
            return {
              disconnect: () => {
                var c;
                (null == (c = b()) || c.disconnect(), (a = null));
              },
              observe: (a) => {
                var c;
                return null == (c = b()) ? void 0 : c.observe(a, { box: 'border-box' });
              },
              unobserve: (a) => {
                var c;
                return null == (c = b()) ? void 0 : c.unobserve(a);
              },
            };
          })()),
          (this.range = null),
          (this.setOptions = (a) => {
            var b;
            let c = {
              debug: !1,
              initialOffset: 0,
              overscan: 1,
              paddingStart: 0,
              paddingEnd: 0,
              scrollPaddingStart: 0,
              scrollPaddingEnd: 0,
              horizontal: !1,
              getItemKey: o,
              rangeExtractor: p,
              onChange: () => {},
              measureElement: t,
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
            for (let b in a) {
              let d = a[b];
              void 0 !== d && (c[b] = d);
            }
            let d = this.options,
              e = null,
              f = null,
              g = !1;
            if (
              void 0 !== d &&
              d.enabled &&
              c.enabled &&
              'end' === c.anchorTo &&
              null !== this.scrollElement
            ) {
              let a = d.count,
                h = c.count,
                i = this.getMeasurements(),
                j = (null == (b = this._singleLaneMeasurements) ? void 0 : b.items) ?? i,
                k = (a) => {
                  var b;
                  return 'object' == typeof (b = j[a]) ? b.key : b;
                },
                l = a > 0 ? k(0) : null,
                m = a > 0 ? k(a - 1) : null;
              if (h !== a || (a > 0 && h > 0 && (c.getItemKey(0) !== l || c.getItemKey(h - 1) !== m))) {
                g = !0;
                let b = a > 0 ? (this.getVirtualItemForOffset(this.getScrollOffset()) ?? i[0]) : null;
                b && (e = [b.key, this.getScrollOffset() - b.start]);
                let j = !0 === c.followOnAppend ? 'auto' : c.followOnAppend || null;
                j &&
                  h > 0 &&
                  this.isAtEnd(d.scrollEndThreshold) &&
                  (0 === a || c.getItemKey(h - 1) !== m) &&
                  (h > a ||
                    (function (a, b, c, d) {
                      if (0 === b) return !1;
                      let e = d(0),
                        f = new Set(),
                        g = 0;
                      for (; g < a;) {
                        let a = c(g);
                        if (a === e) break;
                        (f.add(a), g++);
                      }
                      let h = a - g;
                      if (0 === h || h >= b) return !1;
                      for (let a = 0; a < h; a++) if (d(a) !== c(g + a)) return !1;
                      for (let a = h; a < b; a++) if (f.has(d(a))) return !1;
                      return !0;
                    })(a, h, k, c.getItemKey)) &&
                  (f = j);
              }
            }
            ((this.options = c), g && ((this.pendingMin = 0), this.itemSizeCacheVersion++));
            let h = !1,
              i = 0;
            if (e && null !== this.scrollOffset) {
              let [a, b] = e,
                c = this.getMeasurements(),
                { count: d, getItemKey: g } = this.options,
                j = 0;
              for (; j < d && g(j) !== a;) j++;
              if (j < d) {
                let a = c[j];
                if (a) {
                  let c = Math.max(0, a.start + b);
                  f ||
                    c === this.scrollOffset ||
                    ((i = c - this.scrollOffset), (this.scrollOffset = c), (h = !0));
                }
              }
            }
            (h || f) && (this.pendingScrollAnchor = [h ? e[0] : null, h ? e[1] : 0, f, i]);
          }),
          (this.notify = (a) => {
            var b, c;
            null == (c = (b = this.options).onChange) || c.call(b, this, a);
          }),
          (this.maybeNotify = j(
            () => (
              this.calculateRange(),
              [
                this.isScrolling,
                this.range ? this.range.startIndex : null,
                this.range ? this.range.endIndex : null,
              ]
            ),
            (a) => {
              this.notify(a);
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
            (this.unsubs.filter(Boolean).forEach((a) => a()),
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
            var a, b;
            let c = this.options.enabled ? this.options.getScrollElement() : null;
            if (this.scrollElement !== c) {
              if ((this.cleanup(), !c)) return void this.maybeNotify();
              if (
                ((this.scrollElement = c),
                this.scrollElement && 'ownerDocument' in this.scrollElement
                  ? (this.targetWindow = this.scrollElement.ownerDocument.defaultView)
                  : (this.targetWindow = (null == (a = this.scrollElement) ? void 0 : a.window) ?? null),
                this.elementsCache.forEach((a) => {
                  this.observer.observe(a);
                }),
                this.unsubs.push(
                  this.options.observeElementRect(this, (a) => {
                    ((this.scrollRect = a), this.maybeNotify());
                  }),
                ),
                this.unsubs.push(
                  this.options.observeElementOffset(this, (a, b) => {
                    if (b && null === this._intendedScrollOffset && a === this.scrollOffset) return;
                    (null !== this._intendedScrollOffset &&
                      1.5 > Math.abs(a - this._intendedScrollOffset) &&
                      (a = this._intendedScrollOffset),
                      (this._intendedScrollOffset = null),
                      null !== this._clampedAdjustment &&
                        Math.abs(a - this._clampedAdjustment.maxAtWrite) >= 1.5 &&
                        (this._clampedAdjustment = null),
                      (this.scrollAdjustments = 0));
                    let c = this.getScrollOffset();
                    ((this.scrollDirection = b
                      ? c === a
                        ? this.scrollDirection
                        : c < a
                          ? 'forward'
                          : 'backward'
                      : null),
                      (this.scrollOffset = a),
                      (this.isScrolling = b),
                      this._flushIosDeferredIfReady(),
                      this.scrollState && this.scheduleScrollReconcile(),
                      this.maybeNotify());
                  }),
                ),
                'addEventListener' in this.scrollElement)
              ) {
                let a = this.scrollElement,
                  b = () => {
                    ((this._iosTouching = !0),
                      (this._iosJustTouchEnded = !1),
                      null !== this._iosTouchEndTimerId &&
                        null != this.targetWindow &&
                        (this.targetWindow.clearTimeout(this._iosTouchEndTimerId),
                        (this._iosTouchEndTimerId = null)));
                  },
                  c = () => {
                    ((this._iosTouching = !1),
                      m() &&
                        null != this.targetWindow &&
                        ((this._iosJustTouchEnded = !0),
                        (this._iosTouchEndTimerId = this.targetWindow.setTimeout(() => {
                          ((this._iosJustTouchEnded = !1),
                            (this._iosTouchEndTimerId = null),
                            this._flushIosDeferredIfReady());
                        }, 150))));
                  };
                (a.addEventListener('touchstart', b, r),
                  a.addEventListener('touchend', c, r),
                  this.unsubs.push(() => {
                    (a.removeEventListener('touchstart', b),
                      a.removeEventListener('touchend', c),
                      null !== this._iosTouchEndTimerId &&
                        null != this.targetWindow &&
                        (this.targetWindow.clearTimeout(this._iosTouchEndTimerId),
                        (this._iosTouchEndTimerId = null)));
                  }));
              }
              this._scrollToOffset(this.getScrollOffset(), { adjustments: void 0, behavior: void 0 });
            }
            let d = this.pendingScrollAnchor;
            if (((this.pendingScrollAnchor = null), d && this.scrollElement && this.options.enabled)) {
              let [a, c, e, f] = d;
              (null !== a &&
                !e &&
                (m() && (this.isScrolling || this._iosTouching || this._iosJustTouchEnded)
                  ? 0 !== f && (this._iosDeferredAdjustment += f)
                  : ((null == (b = this.scrollState) ? void 0 : b.behavior) !== 'smooth' ||
                      l(this.getScrollOffset() - f, this.scrollState.lastTargetOffset)) &&
                    this._scrollToOffset(this.getScrollOffset(), { adjustments: void 0, behavior: void 0 })),
                e && this.scrollToEnd({ behavior: e }));
            }
            this._retryClampedAdjustment();
          }),
          (this._retryClampedAdjustment = () => {
            if (null === this._clampedAdjustment || !this.scrollElement || !this.options.enabled) return;
            let { target: a, maxAtWrite: b } = this._clampedAdjustment,
              c = this.getMaxScrollOffset();
            c > b + 0.5 &&
              ((this._clampedAdjustment = a > c + 0.5 ? { target: a, maxAtWrite: c } : null),
              this._scrollToOffset(a, { adjustments: void 0, behavior: void 0 }));
          }),
          (this._flushIosDeferredIfReady = () => {
            if (
              0 === this._iosDeferredAdjustment ||
              this.isScrolling ||
              this._iosTouching ||
              this._iosJustTouchEnded
            )
              return;
            let a = this.getScrollOffset(),
              b = this.getMaxScrollOffset();
            if (a < 0 || a > b) return;
            if (this._iosDeferredAdjustment < 0 && a >= b - 1) {
              this._iosDeferredAdjustment = 0;
              return;
            }
            let c = this._iosDeferredAdjustment;
            ((this._iosDeferredAdjustment = 0),
              this._scrollToOffset(a, { adjustments: (this.scrollAdjustments += c), behavior: void 0 }));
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
          (this.getMeasurementOptions = j(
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
            (a, b, c, d, e, f, g, h) => (
              void 0 !== this.prevLanes && this.prevLanes !== f && (this.lanesChangedFlag = !0),
              (this.prevLanes = f),
              (this.pendingMin = null),
              {
                count: a,
                paddingStart: b,
                scrollMargin: c,
                getItemKey: d,
                enabled: e,
                lanes: f,
                laneAssignmentMode: g,
                gap: h,
              }
            ),
            { key: !1 },
          )),
          (this.isIndexInRange = (a) => a >= 0 && a < this.options.count),
          (this.getMeasurements = j(
            () => [this.getMeasurementOptions(), this.itemSizeCacheVersion],
            (
              {
                count: a,
                paddingStart: b,
                scrollMargin: c,
                getItemKey: d,
                enabled: e,
                lanes: f,
                laneAssignmentMode: g,
                gap: h,
              },
              i,
            ) => {
              var j, k;
              let l = this.itemSizeCache;
              if (!e)
                return (
                  (this.measurementsCache = []),
                  (this._singleLaneMeasurements = null),
                  this.itemSizeCache.clear(),
                  this.laneAssignments.clear(),
                  []
                );
              if (this.laneAssignments.size > a)
                for (let b of this.laneAssignments.keys()) b >= a && this.laneAssignments.delete(b);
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
                  this.measurementsCache.forEach((a) => {
                    this.itemSizeCache.set(a.key, a.size);
                  })));
              let m = this.lanesSettling ? 0 : (this.pendingMin ?? 0);
              if (
                ((this.pendingMin = null),
                this.lanesSettling && this.measurementsCache.length === a && (this.lanesSettling = !1),
                1 === f)
              ) {
                let e,
                  f,
                  g = 2 * a,
                  i = null == (j = this._singleLaneMeasurements) ? void 0 : j.flat;
                if (!i || i.length < g) {
                  let a = new Float64Array(g);
                  (i && m > 0 && a.set(i.subarray(0, 2 * m)), (i = a));
                }
                let n = 0 === m ? Array(a) : this._singleLaneMeasurements.items.slice();
                if (0 === m) e = b + c;
                else {
                  let a = m - 1;
                  e = i[2 * a] + i[2 * a + 1] + h;
                }
                for (let b = m; b < a; b++) {
                  let a = d(b);
                  n[b] = a;
                  let c = l.get(a),
                    f = 'number' == typeof c ? c : this.options.estimateSize(b);
                  ((i[2 * b] = e), (i[2 * b + 1] = f), (e += f + h));
                }
                this._singleLaneMeasurements = { flat: i, items: n };
                let o =
                  ((k = i),
                  (f = n.length),
                  new Proxy(n, {
                    get(a, b, c) {
                      if ('string' == typeof b) {
                        let c = b.charCodeAt(0);
                        if (c >= 48 && c <= 57) {
                          let c = +b;
                          if (Number.isInteger(c) && c >= 0 && c < f) {
                            let b = a[c];
                            if ('object' != typeof b) {
                              let d = k[2 * c];
                              b = a[c] = {
                                index: c,
                                key: b,
                                start: d,
                                size: k[2 * c + 1],
                                end: d + k[2 * c + 1],
                                lane: 0,
                              };
                            }
                            return b;
                          }
                        }
                        if ('length' === b) return f;
                      }
                      return Reflect.get(a, b, c);
                    },
                  }));
                return ((this.measurementsCache = o), o);
              }
              let n = this.measurementsCache.slice(0, m),
                o = Array(f).fill(void 0),
                p = new Float64Array(f),
                q = 0;
              for (let a = 0; a < m; a++) {
                let b = n[a];
                b && (void 0 === o[b.lane] && q++, (o[b.lane] = a), (p[b.lane] = b.end));
              }
              for (let e = m; e < a; e++) {
                let a,
                  i,
                  j = d(e),
                  k = this.laneAssignments.get(e),
                  m = 'estimate' === g || l.has(j);
                if (void 0 !== k && this.options.lanes > 1) {
                  let d = o[(a = k)],
                    e = void 0 !== d ? n[d] : void 0;
                  i = e ? e.end + h : b + c;
                } else if (q === f) {
                  let b = 0,
                    c = p[0],
                    d = o[0];
                  for (let a = 1; a < f; a++) {
                    let e = p[a];
                    (e < c || (e === c && o[a] < d)) && ((b = a), (c = e), (d = o[a]));
                  }
                  ((a = b), (i = c + h), m && this.laneAssignments.set(e, a));
                } else ((a = e % this.options.lanes), (i = b + c), m && this.laneAssignments.set(e, a));
                let r = l.get(j),
                  s = 'number' == typeof r ? r : this.options.estimateSize(e),
                  t = i + s;
                ((n[e] = { index: e, start: i, size: s, end: t, key: j, lane: a }),
                  void 0 === o[a] && q++,
                  (o[a] = e),
                  (p[a] = t));
              }
              return ((this.measurementsCache = n), n);
            },
            { key: !1, debug: () => this.options.debug },
          )),
          (this.calculateRange = j(
            () => [this.getMeasurements(), this.getSize(), this.getScrollOffset(), this.options.lanes],
            (a, b, c, d) =>
              0 === a.length || 0 === b
                ? ((this.range = null), null)
                : ((this.range = (function (a, b, c, d, e) {
                    let f = a.length - 1;
                    if (a.length <= d) return { startIndex: 0, endIndex: f };
                    if (1 === d && null !== e) {
                      let a = (function (a, b, c) {
                          let d = 0;
                          for (; d <= b;) {
                            let e = ((d + b) / 2) | 0,
                              f = a[2 * e];
                            if (f < c) d = e + 1;
                            else {
                              if (!(f > c)) return e;
                              b = e - 1;
                            }
                          }
                          return d > 0 ? d - 1 : 0;
                        })(e, f, c),
                        d = a,
                        g = c + b;
                      for (; d < f && e[2 * d] + e[2 * d + 1] < g;) d++;
                      return { startIndex: a, endIndex: d };
                    }
                    let g = w(0, f, (b) => a[b].start, c),
                      h = g;
                    if (1 === d) for (; h < f && a[h].end < c + b;) h++;
                    else if (d > 1) {
                      let e = Array(d).fill(0);
                      for (; h < f && e.some((a) => a < c + b);) {
                        let b = a[h];
                        ((e[b.lane] = b.end), h++);
                      }
                      let i = Array(d).fill(c + b);
                      for (; g >= 0 && i.some((a) => a >= c);) {
                        let b = a[g];
                        ((i[b.lane] = b.start), g--);
                      }
                      ((g = Math.max(0, g - (g % d))), (h = Math.min(f, h + (d - 1 - (h % d)))));
                    }
                    return { startIndex: g, endIndex: h };
                  })(
                    a,
                    b,
                    c,
                    d,
                    1 === d && null !== this._singleLaneMeasurements
                      ? this._singleLaneMeasurements.flat
                      : null,
                  )),
                  this.range),
            { key: !1, debug: () => this.options.debug },
          )),
          (this.getVirtualIndexes = j(
            () => {
              let a = null,
                b = null,
                c = this.calculateRange();
              return (
                c && ((a = c.startIndex), (b = c.endIndex)),
                this.maybeNotify.updateDeps([this.isScrolling, a, b]),
                [this.options.rangeExtractor, this.options.overscan, this.options.count, a, b]
              );
            },
            (a, b, c, d, e) =>
              null === d || null === e ? [] : a({ startIndex: d, endIndex: e, overscan: b, count: c }),
            { key: !1, debug: () => this.options.debug },
          )),
          (this.indexFromElement = (a) => {
            let b = this.options.indexAttribute,
              c = a.getAttribute(b);
            return c
              ? parseInt(c, 10)
              : (console.warn(`Missing attribute name '${b}={index}' on measured element.`), -1);
          }),
          (this.shouldMeasureDuringScroll = (a) => {
            var b;
            if (!this.scrollState || 'smooth' !== this.scrollState.behavior) return !0;
            let c =
              this.scrollState.index ??
              (null == (b = this.getVirtualItemForOffset(this.scrollState.lastTargetOffset))
                ? void 0
                : b.index);
            if (void 0 !== c && this.range) {
              let b = Math.max(
                  this.options.overscan,
                  Math.ceil((this.range.endIndex - this.range.startIndex) / 2),
                ),
                d = Math.max(0, c - b),
                e = Math.min(this.options.count - 1, c + b);
              return a >= d && a <= e;
            }
            return !0;
          }),
          (this.measureElement = (a) => {
            if (!a)
              return void this.elementsCache.forEach((a, b) => {
                a.isConnected || (this.observer.unobserve(a), this.elementsCache.delete(b));
              });
            let b = this.indexFromElement(a);
            if (!this.isIndexInRange(b)) return;
            let c = this.options.getItemKey(b),
              d = this.elementsCache.get(c);
            (d !== a &&
              (d && this.observer.unobserve(d), this.observer.observe(a), this.elementsCache.set(c, a)),
              (!this.isScrolling || this.scrollState) &&
                this.shouldMeasureDuringScroll(b) &&
                this.resizeItem(b, this.options.measureElement(a, void 0, this)));
          }),
          (this.resizeItem = (a, b) => {
            var c, d, e;
            let f, g, h;
            if (!this.isIndexInRange(a)) return;
            let i = null == (c = this._singleLaneMeasurements) ? void 0 : c.flat;
            if (1 === this.options.lanes && null != i)
              ((h = this.options.getItemKey(a)), (g = i[2 * a]), (f = i[2 * a + 1]));
            else {
              let b = this.measurementsCache[a];
              if (!b) return;
              ((h = b.key), (g = b.start), (f = b.size));
            }
            let j = this.itemSizeCache.get(h) ?? f,
              k = b - j;
            if (0 !== k) {
              let c =
                  'end' === this.options.anchorTo &&
                  (null == (d = this.scrollState) ? void 0 : d.behavior) !== 'smooth' &&
                  this.getVirtualDistanceFromEnd() <= this.options.scrollEndThreshold,
                i = c ? this.getTotalSize() : 0,
                l = this.getScrollOffset() + this.scrollAdjustments,
                m = this.itemSizeCache.has(h) ? g + j <= l && 'backward' !== this.scrollDirection : g < l,
                n =
                  (null == (e = this.scrollState) ? void 0 : e.behavior) !== 'smooth' &&
                  (void 0 !== this.shouldAdjustScrollPositionOnItemSizeChange
                    ? this.shouldAdjustScrollPositionOnItemSizeChange(
                        this.measurementsCache[a] ?? {
                          index: a,
                          key: h,
                          start: g,
                          size: f,
                          end: g + f,
                          lane: 0,
                        },
                        k,
                        this,
                      )
                    : m);
              ((null === this.pendingMin || a < this.pendingMin) && (this.pendingMin = a),
                this.itemSizeCache.set(h, b),
                this.itemSizeCacheVersion++);
              let o = !1;
              (c
                ? (o = this.applyScrollAdjustment(this.getTotalSize() - i))
                : n && (o = this.applyScrollAdjustment(k)),
                this.notify(o),
                this._retryClampedAdjustment());
            }
          }),
          (this.getVirtualItems = j(
            () => [this.getVirtualIndexes(), this.getMeasurements()],
            (a, b) => {
              let c = [];
              for (let d = 0, e = a.length; d < e; d++) {
                let e = b[a[d]];
                c.push(e);
              }
              return c;
            },
            { key: !1, debug: () => this.options.debug },
          )),
          (this.getVirtualItemForOffset = (a) => {
            var b;
            let c = this.getMeasurements();
            if (0 === c.length) return;
            let d = null == (b = this._singleLaneMeasurements) ? void 0 : b.flat,
              e = 1 === this.options.lanes && null != d,
              f = w(0, c.length - 1, e ? (a) => d[2 * a] : (a) => k(c[a]).start, a);
            return k(c[f]);
          }),
          (this.getMaxScrollOffset = () => {
            if (!this.scrollElement) return 0;
            if ('scrollHeight' in this.scrollElement)
              return this.options.horizontal
                ? this.scrollElement.scrollWidth - this.scrollElement.clientWidth
                : this.scrollElement.scrollHeight - this.scrollElement.clientHeight;
            {
              let a = this.scrollElement.document.documentElement;
              return this.options.horizontal
                ? a.scrollWidth - this.scrollElement.innerWidth
                : a.scrollHeight - this.scrollElement.innerHeight;
            }
          }),
          (this.getVirtualDistanceFromEnd = () =>
            Math.max(this.getTotalSize() - this.getSize() - this.getScrollOffset(), 0)),
          (this.getDistanceFromEnd = () => Math.max(this.getMaxScrollOffset() - this.getScrollOffset(), 0)),
          (this.isAtEnd = (a = this.options.scrollEndThreshold) => this.getDistanceFromEnd() <= a),
          (this.getOffsetForAlignment = (a, b, c = 0) => {
            if (!this.scrollElement) return 0;
            let d = this.getSize(),
              e = this.getScrollOffset();
            return (
              'auto' === b && (b = a >= e + d ? 'end' : 'start'),
              'center' === b ? (a += (c - d) / 2) : 'end' === b && (a -= d),
              Math.max(Math.min(this.getMaxScrollOffset(), a), 0)
            );
          }),
          (this.getOffsetForIndex = (a, b = 'auto') => {
            a = Math.max(0, Math.min(a, this.options.count - 1));
            let c = this.getSize(),
              d = this.getScrollOffset(),
              e = this.measurementsCache[a];
            if (!e) return;
            if ('auto' === b)
              if (e.end >= d + c - this.options.scrollPaddingEnd) b = 'end';
              else {
                if (!(e.start <= d + this.options.scrollPaddingStart)) return [d, b];
                b = 'start';
              }
            if ('end' === b && a === this.options.count - 1) return [this.getMaxScrollOffset(), b];
            let f =
              'end' === b ? e.end + this.options.scrollPaddingEnd : e.start - this.options.scrollPaddingStart;
            return [this.getOffsetForAlignment(f, b, e.size), b];
          }),
          (this.scrollToOffset = (a, { align: b = 'start', behavior: c = 'auto' } = {}) => {
            this._iosDeferredAdjustment = 0;
            let d = this.getOffsetForAlignment(a, b),
              e = this.now();
            ((this.scrollState = {
              index: null,
              align: b,
              behavior: c,
              startedAt: e,
              lastTargetOffset: d,
              stableFrames: 0,
            }),
              this._scrollToOffset(d, { adjustments: void 0, behavior: c }),
              this.scheduleScrollReconcile());
          }),
          (this.scrollToIndex = (a, { align: b = 'auto', behavior: c = 'auto' } = {}) => {
            ((this._iosDeferredAdjustment = 0), (a = Math.max(0, Math.min(a, this.options.count - 1))));
            let d = this.getOffsetForIndex(a, b);
            if (!d) return;
            let [e, f] = d,
              g = this.now();
            ((this.scrollState = {
              index: a,
              align: f,
              behavior: c,
              startedAt: g,
              lastTargetOffset: e,
              stableFrames: 0,
            }),
              this._scrollToOffset(e, { adjustments: void 0, behavior: c }),
              this.scheduleScrollReconcile());
          }),
          (this.scrollBy = (a, { behavior: b = 'auto' } = {}) => {
            let c = this.getScrollOffset() + a,
              d = this.now();
            ((this.scrollState = {
              index: null,
              align: 'start',
              behavior: b,
              startedAt: d,
              lastTargetOffset: c,
              stableFrames: 0,
            }),
              this._scrollToOffset(c, { adjustments: void 0, behavior: b }),
              this.scheduleScrollReconcile());
          }),
          (this.scrollToEnd = ({ behavior: a = 'auto' } = {}) => {
            this.options.count > 0
              ? this.scrollToIndex(this.options.count - 1, { align: 'end', behavior: a })
              : this.scrollToOffset(Math.max(this.getTotalSize() - this.getSize(), 0), { behavior: a });
          }),
          (this.getTotalSize = () => {
            var a, b;
            let c,
              d = this.getMeasurements();
            if (0 === d.length) c = this.options.paddingStart;
            else if (1 === this.options.lanes) {
              let e = d.length - 1,
                f = null == (a = this._singleLaneMeasurements) ? void 0 : a.flat;
              c = null != f ? f[2 * e] + f[2 * e + 1] : ((null == (b = d[e]) ? void 0 : b.end) ?? 0);
            } else {
              let a = Array(this.options.lanes).fill(null),
                b = d.length - 1;
              for (; b >= 0 && a.some((a) => null === a);) {
                let c = d[b];
                (null === a[c.lane] && (a[c.lane] = c.end), b--);
              }
              c = Math.max(...a.filter((a) => null !== a));
            }
            return Math.max(c - this.options.scrollMargin + this.options.paddingEnd, 0);
          }),
          (this.takeSnapshot = () => {
            let a = [];
            if (0 === this.itemSizeCache.size) return a;
            for (let b of this.getMeasurements())
              b &&
                this.itemSizeCache.has(b.key) &&
                a.push({
                  index: b.index,
                  key: b.key,
                  start: b.start,
                  size: b.size,
                  end: b.end,
                  lane: b.lane,
                });
            return a;
          }),
          (this._scrollToOffset = (a, { adjustments: b, behavior: c }) => {
            ((this._intendedScrollOffset = a + (b ?? 0)),
              this.options.scrollToFn(a, { behavior: c, adjustments: b }, this));
          }),
          (this.measure = () => {
            ((this.pendingMin = null),
              this.itemSizeCache.clear(),
              this.laneAssignments.clear(),
              this.itemSizeCacheVersion++,
              this.notify(!1));
          }),
          this.setOptions(a));
      }
      applyScrollAdjustment(a, b) {
        if (0 === a) return !1;
        if (m() && (this.isScrolling || this._iosTouching || this._iosJustTouchEnded))
          return ((this._iosDeferredAdjustment += a), !1);
        {
          let c = this.getScrollOffset() + this.scrollAdjustments + a,
            d = this.scrollElement,
            e = null !== d && ('scrollHeight' in d || 'document' in d) ? this.getMaxScrollOffset() : null;
          return (
            (this._clampedAdjustment = null !== e && c > e + 0.5 ? { target: c, maxAtWrite: e } : null),
            this._scrollToOffset(this.getScrollOffset(), {
              adjustments: (this.scrollAdjustments += a),
              behavior: b,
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
        let a =
            null != this.scrollState.index
              ? this.getOffsetForIndex(this.scrollState.index, this.scrollState.align)
              : void 0,
          b = a ? a[0] : this.scrollState.lastTargetOffset,
          c = b !== this.scrollState.lastTargetOffset;
        if (!c && l(b, this.getScrollOffset())) {
          if ((this.scrollState.stableFrames++, this.scrollState.stableFrames >= 1)) {
            (this.getScrollOffset() !== b &&
              this._scrollToOffset(b, { adjustments: void 0, behavior: 'auto' }),
              (this.scrollState = null));
            return;
          }
        } else if (((this.scrollState.stableFrames = 0), c)) {
          let a = this.getSize() || 600,
            c = Math.abs(b - this.getScrollOffset()),
            d = 'smooth' === this.scrollState.behavior && c > a;
          ((this.scrollState.lastTargetOffset = b),
            d || (this.scrollState.behavior = 'auto'),
            this._scrollToOffset(b, { adjustments: void 0, behavior: d ? 'smooth' : 'auto' }));
        }
        this.scheduleScrollReconcile();
      }
    }
    let w = (a, b, c, d) => {
        for (; a <= b;) {
          let e = ((a + b) / 2) | 0,
            f = c(e);
          if (f < d) a = e + 1;
          else {
            if (!(f > d)) return e;
            b = e - 1;
          }
        }
        return a > 0 ? a - 1 : 0;
      },
      x = 'u' > typeof document ? h.useLayoutEffect : h.useEffect;
    function y(a, b, c) {
      let d = a.indexOf(c),
        e = null === b ? d : a.indexOf(b);
      if (e < 0 || d < 0) return new Set([c]);
      let [f, g] = e <= d ? [e, d] : [d, e];
      return new Set(a.slice(f, g + 1));
    }
    function z(a) {
      let { messages: b, selected: c, active: d, labels: f, onOpen: j, onSelectionChange: k } = a,
        l = (0, h.useRef)(null),
        m = (0, h.useRef)(null),
        n = a.rowHeight ?? 72,
        o = (function ({
          useFlushSync: a = !0,
          directDomUpdates: b = !1,
          directDomUpdatesMode: c = 'transform',
          ...d
        }) {
          let e = h.useReducer((a) => a + 1, 0)[1],
            f = h.useRef({
              enabled: b,
              mode: c,
              container: null,
              lastSize: null,
              lastPositions: new WeakMap(),
              prevRange: null,
            });
          ((f.current.enabled = b), (f.current.mode = c));
          let g = h.useRef(!1),
            j = (a) => {
              let b = f.current;
              if (!b.enabled || !b.container) return;
              let c = a.getTotalSize();
              if (c !== b.lastSize) {
                b.lastSize = c;
                let d = a.options.horizontal ? 'width' : 'height';
                b.container.style[d] = `${c}px`;
              }
            },
            k = (a) => {
              let b = f.current;
              if (!b.enabled || !b.container) return;
              j(a);
              let c = !!a.options.horizontal,
                d = 'transform' === b.mode,
                e = c ? 'left' : 'top',
                g = a.options.scrollMargin;
              for (let f of a.getVirtualItems()) {
                let h = f.start - g,
                  i = a.elementsCache.get(f.key);
                i &&
                  b.lastPositions.get(i) !== h &&
                  (b.lastPositions.set(i, h),
                  d
                    ? (i.style.transform = c ? `translate3d(${h}px, 0, 0)` : `translate3d(0, ${h}px, 0)`)
                    : (i.style[e] = `${h}px`));
              }
            },
            l = {
              ...d,
              onChange: (b, c) => {
                var h;
                let j = f.current,
                  l = !0;
                if (j.enabled) {
                  k(b);
                  let a = b.range,
                    c = j.prevRange;
                  (l =
                    !c ||
                    c.isScrolling !== b.isScrolling ||
                    c.startIndex !== (null == a ? void 0 : a.startIndex) ||
                    c.endIndex !== (null == a ? void 0 : a.endIndex)) &&
                    (j.prevRange = a
                      ? { startIndex: a.startIndex, endIndex: a.endIndex, isScrolling: b.isScrolling }
                      : null);
                }
                (l && (a && c && !g.current ? (0, i.flushSync)(e) : e()),
                  null == (h = d.onChange) || h.call(d, b, c));
              },
            },
            [m] = h.useState(() => {
              let a = new v(l),
                b = a.measureElement;
              return (
                (a.measureElement = (a) => {
                  g.current = !0;
                  try {
                    b(a);
                  } finally {
                    g.current = !1;
                  }
                }),
                Object.assign(a, {
                  containerRef: (b) => {
                    let c = f.current;
                    if (((c.container = b), (c.lastSize = null), b && c.enabled)) {
                      let d = a.getTotalSize();
                      c.lastSize = d;
                      let e = a.options.horizontal ? 'width' : 'height';
                      b.style[e] = `${d}px`;
                    }
                  },
                })
              );
            });
          return (
            m.setOptions(l),
            x(() => m._didMount(), []),
            x(() => (j(m), m._willUpdate())),
            x(() => {
              k(m);
            }),
            m
          );
        })({
          observeElementRect: q,
          observeElementOffset: s,
          scrollToFn: u,
          ...{
            count: b.length,
            getScrollElement: () => l.current,
            estimateSize: () => n,
            overscan: 8,
            initialRect: { width: 480, height: 800 },
          },
        }),
        p = b.map((a) => a.id),
        r = o.getVirtualItems(),
        t = r[r.length - 1];
      t && a.onEndReached && t.index >= b.length - 10 && a.onEndReached();
      let w = (0, h.useCallback)(
        (a, b) => {
          if (b.shiftKey) return void k(y(p, m.current, a));
          if (((m.current = a), b.ctrlKey || b.metaKey)) {
            let b = new Set(c);
            (b.has(a) ? b.delete(a) : b.add(a), k(b));
            return;
          }
          (k(new Set([a])), j(a));
        },
        [j, k, p, c],
      );
      return 0 === b.length
        ? (0, e.jsx)('div', { className: 'nm-list nm-list-empty', role: 'status', children: f.empty })
        : (0, e.jsx)('div', {
            ref: l,
            className: 'nm-list',
            role: 'listbox',
            'aria-label': f.list,
            'aria-multiselectable': 'true',
            'aria-activedescendant': d ? `message-${d}` : void 0,
            tabIndex: 0,
            onKeyDown: (a) => {
              let b = null === d ? -1 : p.indexOf(d),
                e = (b) => {
                  let c = p[Math.max(0, Math.min(p.length - 1, b))];
                  void 0 !== c &&
                    (a.preventDefault(),
                    (m.current = c),
                    o.scrollToIndex(p.indexOf(c)),
                    a.shiftKey ? k(y(p, d, c)) : k(new Set([c])),
                    j(c));
                };
              switch (a.key) {
                case 'ArrowDown':
                case 'j':
                  e(b + 1);
                  break;
                case 'ArrowUp':
                case 'k':
                  e(b - 1);
                  break;
                case 'Home':
                  e(0);
                  break;
                case 'End':
                  e(p.length - 1);
                  break;
                case 'x':
                  if (null !== d) {
                    a.preventDefault();
                    let b = new Set(c);
                    (b.has(d) ? b.delete(d) : b.add(d), k(b));
                  }
              }
            },
            children: (0, e.jsx)('div', {
              style: { height: o.getTotalSize(), position: 'relative' },
              children: r.map((h) => {
                let i = b[h.index];
                if (!i) return null;
                let j = !i.keywords.$seen,
                  k = !!i.keywords.$flagged,
                  l = i.from?.[0];
                return (0, e.jsxs)(
                  'div',
                  {
                    id: `message-${i.id}`,
                    role: 'option',
                    'aria-selected': c.has(i.id),
                    'data-unread': j || void 0,
                    'data-active': i.id === d || void 0,
                    className: 'nm-row',
                    draggable: !!a.onDragStart,
                    onDragStart: (b) => {
                      let d = c.has(i.id) ? [...c] : [i.id];
                      a.onDragStart?.(d, b);
                    },
                    onClick: (a) => {
                      w(i.id, a);
                    },
                    style: {
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: h.size,
                      transform: `translateY(${h.start}px)`,
                    },
                    children: [
                      (0, e.jsx)(g, { name: l?.name ?? null, email: l?.email ?? '?', size: 36 }),
                      (0, e.jsxs)('div', {
                        className: 'nm-row-body',
                        children: [
                          (0, e.jsxs)('div', {
                            className: 'nm-row-line',
                            children: [
                              (0, e.jsx)('span', {
                                className: 'nm-row-sender',
                                children: l ? l.name?.trim() || l.email : '',
                              }),
                              i.threadSize && i.threadSize > 1
                                ? (0, e.jsx)('span', { className: 'nm-row-count', children: i.threadSize })
                                : null,
                              (0, e.jsx)('time', {
                                className: 'nm-row-date',
                                dateTime: i.receivedAt,
                                children: (function (a, b, c) {
                                  let d = 'string' == typeof a ? new Date(a) : a,
                                    e = {},
                                    f = (a) =>
                                      new Intl.DateTimeFormat('en-CA', {
                                        ...e,
                                        year: 'numeric',
                                        month: '2-digit',
                                        day: '2-digit',
                                      }).format(a);
                                  if (f(d) === f(b))
                                    return new Intl.DateTimeFormat(c, {
                                      ...e,
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    }).format(d);
                                  let g = b.getTime() - d.getTime();
                                  if (g > 0 && g < 5184e5)
                                    return new Intl.DateTimeFormat(c, { ...e, weekday: 'short' }).format(d);
                                  let h =
                                    new Intl.DateTimeFormat('en-CA', { ...e, year: 'numeric' }).format(d) ===
                                    new Intl.DateTimeFormat('en-CA', { ...e, year: 'numeric' }).format(b);
                                  return new Intl.DateTimeFormat(
                                    c,
                                    h
                                      ? { ...e, day: 'numeric', month: 'short' }
                                      : { ...e, dateStyle: 'short' },
                                  ).format(d);
                                })(i.receivedAt, a.now, a.locale),
                              }),
                            ],
                          }),
                          (0, e.jsxs)('div', {
                            className: 'nm-row-line',
                            children: [
                              (0, e.jsx)('span', {
                                className: 'nm-row-subject',
                                children: i.subject?.trim() || f.noSubject,
                              }),
                              i.hasAttachment
                                ? (0, e.jsx)('span', {
                                    className: 'nm-icon',
                                    role: 'img',
                                    'aria-label': f.attachment,
                                    children: '📎',
                                  })
                                : null,
                              k
                                ? (0, e.jsx)('span', {
                                    className: 'nm-icon nm-flag',
                                    role: 'img',
                                    'aria-label': f.flagged,
                                    children: '⚑',
                                  })
                                : null,
                              j ? (0, e.jsx)('span', { className: 'nm-sr-only', children: f.unread }) : null,
                            ],
                          }),
                          (0, e.jsx)('div', { className: 'nm-row-preview', children: i.preview }),
                        ],
                      }),
                    ],
                  },
                  i.id,
                );
              }),
            }),
          });
    }
    class A extends Error {
      status;
      type;
      detail;
      constructor(a, b, c = null) {
        (super(c ? `${b}: ${c}` : b),
          (this.status = a),
          (this.type = b),
          (this.detail = c),
          (this.name = 'JmapRequestError'));
      }
      get isUnauthorized() {
        return 401 === this.status;
      }
    }
    class B extends Error {
      method;
      type;
      description;
      constructor(a, b, c = null) {
        (super(`${a} failed: ${b}${c ? ` (${c})` : ''}`),
          (this.method = a),
          (this.type = b),
          (this.description = c),
          (this.name = 'JmapMethodError'));
      }
      get requiresResync() {
        return 'cannotCalculateChanges' === this.type;
      }
    }
    class C extends Error {
      cause;
      constructor(a) {
        (super(`JMAP server unreachable: ${a instanceof Error ? a.message : String(a)}`),
          (this.cause = a),
          (this.name = 'JmapNetworkError'));
      }
    }
    let D = 'urn:ietf:params:jmap:mail',
      E = 'urn:ietf:params:jmap:vacationresponse',
      F = 'urn:ietf:params:jmap:sieve';
    class G {
      name;
      callId;
      response;
      constructor(a, b) {
        ((this.name = a), (this.callId = b));
      }
      ref(a) {
        return { resultOf: this.callId, name: this.name, path: a };
      }
      settle(a) {
        this.response = a;
      }
      result() {
        let a = this.response;
        if (!a) throw new B(this.name, 'noResponse', 'the server did not answer this call');
        let [b, c] = a;
        if ('error' === b)
          throw new B(
            this.name,
            'string' == typeof c.type ? c.type : 'serverFail',
            'string' == typeof c.description ? c.description : null,
          );
        return c;
      }
    }
    class H {
      client;
      calls = [];
      using = new Set(['urn:ietf:params:jmap:core']);
      constructor(a) {
        this.client = a;
      }
      call(a, b, c = [D]) {
        for (let a of c) this.using.add(a);
        let d = `c${this.calls.length}`,
          e = new G(a, d);
        return (this.calls.push({ invocation: [a, b, d], call: e }), e);
      }
      async send() {
        let a = await this.client.post({
            using: [...this.using],
            methodCalls: this.calls.map((a) => a.invocation),
          }),
          b = new Map();
        for (let c of a.methodResponses) b.has(c[2]) || b.set(c[2], c);
        for (let a of this.calls) a.call.settle(b.get(a.call.callId));
        return a.createdIds ?? {};
      }
    }
    function I(a, b) {
      return a.replace(/\{([a-zA-Z]+)\}/g, (a, c) => (c in b ? encodeURIComponent(b[c] ?? '') : a));
    }
    class J {
      options;
      fetchImpl;
      timeoutMs;
      session = null;
      constructor(a) {
        ((this.options = a),
          (this.fetchImpl = a.fetch ?? ((a, b) => fetch(a, b))),
          (this.timeoutMs = a.timeoutMs ?? 3e4));
      }
      async authorizedFetch(a, b = {}, c = !1) {
        let d,
          e = this.options.authorization,
          f = e ? { authorization: await e(c) } : {};
        try {
          d = await this.fetchImpl(a, {
            ...b,
            headers: { ...this.options.headers, ...b.headers, ...f },
            signal: b.signal ?? AbortSignal.timeout(this.timeoutMs),
          });
        } catch (a) {
          throw new C(a);
        }
        return 401 === d.status && e && !c ? this.authorizedFetch(a, b, !0) : d;
      }
      static async failure(a) {
        let b = await a.text().catch(() => ''),
          c = {};
        try {
          c = JSON.parse(b);
        } catch {
          c = {};
        }
        return new A(
          a.status,
          'string' == typeof c.type ? c.type : `http${a.status}`,
          'string' == typeof c.detail ? c.detail : null,
        );
      }
      rebase(a) {
        if (!this.options.sameOrigin) return a;
        let b = new URL(this.options.sessionUrl).origin;
        return a.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, b);
      }
      async connect(a = !1) {
        if (this.session && !a) return this.session;
        let b = await this.authorizedFetch(this.options.sessionUrl, { method: 'GET' });
        if (!b.ok) throw await J.failure(b);
        let c = await b.json();
        return (
          (this.session = {
            ...c,
            apiUrl: this.rebase(c.apiUrl),
            uploadUrl: this.rebase(c.uploadUrl),
            downloadUrl: this.rebase(c.downloadUrl),
            eventSourceUrl: this.rebase(c.eventSourceUrl),
          }),
          this.session
        );
      }
      async accountId(a = D) {
        let b = (await this.connect()).primaryAccounts[a];
        if (!b) throw new A(403, 'accountNotFound', `no account supports ${a}`);
        return b;
      }
      async post(a) {
        let b = await this.connect(),
          c = await this.authorizedFetch(b.apiUrl, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(a),
          });
        if (!c.ok) throw await J.failure(c);
        let d = await c.json();
        return (d.sessionState !== b.state && (this.session = null), d);
      }
      batch() {
        return new H(this);
      }
      async call(a, b, c) {
        let d = this.batch(),
          e = d.call(a, b, c);
        return (await d.send(), e.result());
      }
      async upload(a, b, c) {
        let d = await this.connect(),
          e = await this.authorizedFetch(I(d.uploadUrl, { accountId: a }), {
            method: 'POST',
            headers: { 'content-type': c },
            body: b,
          });
        if (!e.ok) throw await J.failure(e);
        return await e.json();
      }
      async downloadUrl(a, b, c, d) {
        return I((await this.connect()).downloadUrl, { accountId: a, blobId: b, name: c, type: d });
      }
      async download(a, b, c, d) {
        let e = await this.authorizedFetch(await this.downloadUrl(a, b, c, d));
        if (!e.ok) throw await J.failure(e);
        return e;
      }
    }
    let K = [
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
        ...K,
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
      M = [D, 'urn:ietf:params:jmap:submission'];
    class N {
      client;
      accountId;
      constructor(a, b) {
        ((this.client = a), (this.accountId = b));
      }
      static async open(a) {
        return new N(a, await a.accountId(D));
      }
      async mailboxes() {
        return this.client.call('Mailbox/get', { accountId: this.accountId, ids: null });
      }
      async mailboxChanges(a) {
        return this.client.call('Mailbox/changes', { accountId: this.accountId, sinceState: a });
      }
      async setMailboxes(a) {
        return this.client.call('Mailbox/set', { accountId: this.accountId, ...a });
      }
      async page(a) {
        let b = this.client.batch(),
          c = b.call('Email/query', {
            accountId: this.accountId,
            filter: a.filter ?? null,
            sort: a.sort ?? [{ property: 'receivedAt', isAscending: !1 }],
            position: a.position ?? 0,
            limit: a.limit,
            collapseThreads: a.collapseThreads ?? !1,
            calculateTotal: !0,
          }),
          d = b.call('Email/get', { accountId: this.accountId, '#ids': c.ref('/ids'), properties: K });
        return (await b.send(), { query: c.result(), emails: d.result() });
      }
      async emails(a, b = L) {
        return this.client.call('Email/get', {
          accountId: this.accountId,
          ids: a,
          properties: b,
          fetchHTMLBodyValues: !0,
          fetchTextBodyValues: !0,
          maxBodyValueBytes: 1048576,
        });
      }
      async emailChanges(a, b = 500) {
        return this.client.call('Email/changes', { accountId: this.accountId, sinceState: a, maxChanges: b });
      }
      async threads(a) {
        return this.client.call('Thread/get', { accountId: this.accountId, ids: a });
      }
      async updateEmails(a) {
        return this.client.call('Email/set', { accountId: this.accountId, update: a });
      }
      async destroyEmails(a) {
        return this.client.call('Email/set', { accountId: this.accountId, destroy: a });
      }
      async identities() {
        return this.client.call('Identity/get', { accountId: this.accountId, ids: null }, M);
      }
      static draftObject(a, b) {
        let c = (a) => ({ name: a.name ?? null, email: a.email }),
          d = { text: { value: a.textBody } };
        return (
          void 0 !== a.htmlBody && (d.html = { value: a.htmlBody }),
          {
            mailboxIds: { [b]: !0 },
            keywords: { $draft: !0, $seen: !0 },
            from: [c(a.identity)],
            to: a.to.map(c),
            cc: (a.cc ?? []).map(c),
            bcc: (a.bcc ?? []).map(c),
            subject: a.subject,
            ...(a.inReplyTo ? { inReplyTo: a.inReplyTo } : {}),
            ...(a.references ? { references: a.references } : {}),
            bodyValues: d,
            textBody: [{ partId: 'text', type: 'text/plain' }],
            ...(void 0 !== a.htmlBody ? { htmlBody: [{ partId: 'html', type: 'text/html' }] } : {}),
            attachments: (a.attachments ?? []).map((a) => ({
              blobId: a.blobId,
              type: a.type,
              name: a.name,
              size: a.size,
              disposition: 'attachment',
            })),
          }
        );
      }
      async saveDraft(a, b, c) {
        let d = await this.client.call('Email/set', {
            accountId: this.accountId,
            create: { draft: N.draftObject(a, b) },
            ...(c ? { destroy: [c] } : {}),
          }),
          e = d.created?.draft;
        if (!e) throw Error(`Draft not saved: ${d.notCreated?.draft?.type ?? 'unknown'}`);
        return e.id;
      }
      async submit(a) {
        let b = { identityId: a.identityId, emailId: a.emailId };
        a.sendAt &&
          (b.envelope = {
            mailFrom: { email: a.sendAt.from, parameters: { HOLDUNTIL: a.sendAt.at.toISOString() } },
            rcptTo: a.sendAt.recipients.map((a) => ({ email: a, parameters: null })),
          });
        let c = await this.client.call(
            'EmailSubmission/set',
            {
              accountId: this.accountId,
              create: { submission: b },
              onSuccessUpdateEmail: {
                '#submission': {
                  [`mailboxIds/${a.draftsMailboxId}`]: null,
                  [`mailboxIds/${a.sentMailboxId}`]: !0,
                  'keywords/$draft': null,
                },
              },
            },
            M,
          ),
          d = c.created?.submission;
        if (!d) throw Error(`Message not submitted: ${c.notCreated?.submission?.type ?? 'unknown'}`);
        return d.id;
      }
      async cancelSubmission(a) {
        let b = await this.client.call(
          'EmailSubmission/set',
          { accountId: this.accountId, update: { [a]: { undoStatus: 'canceled' } } },
          M,
        );
        return !!(b.updated && a in b.updated);
      }
      async vacation() {
        return (
          await this.client.call('VacationResponse/get', { accountId: this.accountId, ids: ['singleton'] }, [
            D,
            E,
          ])
        ).list[0];
      }
      async sieveScript(a) {
        let b = (
          await this.client.call('SieveScript/get', { accountId: this.accountId, ids: null }, [F])
        ).list.find((b) => b.name === a);
        if (!b) return null;
        let c = await this.client.download(this.accountId, b.blobId, `${a}.siv`, 'application/sieve');
        return { id: b.id, content: await c.text() };
      }
      async saveSieveScript(a, b) {
        let { blobId: c } = await this.client.upload(
            this.accountId,
            new TextEncoder().encode(b),
            'application/sieve',
          ),
          d = (
            await this.client.call(
              'SieveScript/get',
              { accountId: this.accountId, ids: null, properties: ['name'] },
              [F],
            )
          ).list.find((b) => b.name === a),
          e = await this.client.call(
            'SieveScript/set',
            {
              accountId: this.accountId,
              ...(d
                ? { update: { [d.id]: { blobId: c } }, onSuccessActivateScript: d.id }
                : { create: { rules: { name: a, blobId: c } }, onSuccessActivateScript: '#rules' }),
            },
            [F],
          ),
          f = d ? e.notUpdated?.[d.id] : e.notCreated?.rules;
        if (f) throw Error(`Sieve script not saved: ${f.type}${f.description ? ` (${f.description})` : ''}`);
      }
      async setVacation(a) {
        let b = await this.client.call(
            'VacationResponse/set',
            { accountId: this.accountId, update: { singleton: a } },
            [D, E],
          ),
          c = b.notUpdated?.singleton;
        if (c) throw Error(`Vacation response not saved: ${c.type}`);
      }
    }
    class O {
      buffer = '';
      event = '';
      data = [];
      id = null;
      feed(a) {
        this.buffer += a;
        let b = [],
          c = /\r\n|\r|\n/.exec(this.buffer);
        for (; c && ('\r' !== c[0] || c.index !== this.buffer.length - 1);) {
          let a = this.buffer.slice(0, c.index);
          this.buffer = this.buffer.slice(c.index + c[0].length);
          let d = this.line(a);
          (d && b.push(d), (c = /\r\n|\r|\n/.exec(this.buffer)));
        }
        return b;
      }
      line(a) {
        if ('' === a) {
          if (0 === this.data.length) return ((this.event = ''), null);
          let a = { event: this.event || 'message', data: this.data.join('\n'), id: this.id };
          return ((this.event = ''), (this.data = []), a);
        }
        if (a.startsWith(':')) return null;
        let b = a.indexOf(':'),
          c = b < 0 ? a : a.slice(0, b),
          d = b < 0 ? '' : a.slice(b + 1);
        return (
          d.startsWith(' ') && (d = d.slice(1)),
          'event' === c
            ? (this.event = d)
            : 'data' === c
              ? this.data.push(d)
              : 'id' !== c || d.includes('\0') || (this.id = d),
          null
        );
      }
    }
    async function P(a, b) {
      let c = await a.connect(),
        d = new AbortController(),
        e = I(c.eventSourceUrl, {
          types: '*' === b.types ? '*' : b.types.join(','),
          closeafter: 'no',
          ping: String(b.pingSeconds ?? 60),
        }),
        f = await a.authorizedFetch(e, { headers: { accept: 'text/event-stream' }, signal: d.signal });
      if (!f.ok || !f.body) throw Error(`Event source refused: HTTP ${f.status}`);
      let g = f.body.pipeThrough(new TextDecoderStream()).getReader(),
        h = new O();
      return (
        (async () => {
          let a = null;
          try {
            for (;;) {
              let { done: a, value: c } = await g.read();
              if (a) break;
              for (let a of h.feed(c)) {
                if ('state' !== a.event) continue;
                let c = JSON.parse(a.data);
                'StateChange' === c['@type'] && b.onStateChange(c);
              }
            }
          } catch (b) {
            a = d.signal.aborted ? null : b;
          }
          b.onClose?.(a);
        })(),
        () => {
          d.abort();
        }
      );
    }
    let Q = 'objects',
      R = 'states',
      S = 'queue';
    function T(a) {
      return new Promise((b, c) => {
        ((a.onsuccess = () => {
          b(a.result);
        }),
          (a.onerror = () => {
            c(Error('IndexedDB request failed', { cause: a.error }));
          }));
      });
    }
    function U(a) {
      return new Promise((b, c) => {
        ((a.oncomplete = () => {
          b();
        }),
          (a.onabort = () => {
            c(Error('IndexedDB transaction aborted', { cause: a.error }));
          }));
      });
    }
    class V {
      db;
      constructor(a) {
        this.db = a;
      }
      static databaseName(a) {
        return `nexus-mail:${a}`;
      }
      static async open(a, b) {
        let c = a.open(V.databaseName(b), 1);
        return (
          (c.onupgradeneeded = () => {
            let a = c.result;
            (a.createObjectStore(Q, { keyPath: ['type', 'object.id'] }).createIndex('type', 'type'),
              a.createObjectStore(R, { keyPath: 'type' }),
              a.createObjectStore(S, { keyPath: 'id' }));
          }),
          new V(await T(c))
        );
      }
      close() {
        this.db.close();
      }
      async state(a) {
        let b = await T(this.db.transaction(R).objectStore(R).get(a));
        return b?.state ?? null;
      }
      async setState(a, b) {
        let c = this.db.transaction(R, 'readwrite');
        (c.objectStore(R).put({ type: a, state: b }), await U(c));
      }
      async get(a, b) {
        let c = await T(this.db.transaction(Q).objectStore(Q).get([a, b]));
        return c?.object;
      }
      async all(a) {
        return (await T(this.db.transaction(Q).objectStore(Q).index('type').getAll(a))).map((a) => a.object);
      }
      async put(a, b) {
        let c = this.db.transaction(Q, 'readwrite'),
          d = c.objectStore(Q);
        for (let c of b) d.put({ type: a, object: c });
        await U(c);
      }
      async remove(a, b) {
        let c = this.db.transaction(Q, 'readwrite'),
          d = c.objectStore(Q);
        for (let c of b) d.delete([a, c]);
        await U(c);
      }
      async clear(a) {
        let b = this.db.transaction([Q, R], 'readwrite');
        for (let c of await T(b.objectStore(Q).index('type').getAllKeys(a))) b.objectStore(Q).delete(c);
        (b.objectStore(R).put({ type: a, state: null }), await U(b));
      }
      async enqueue(a) {
        let b = this.db.transaction(S, 'readwrite');
        (b.objectStore(S).put(a), await U(b));
      }
      async pending() {
        return (await T(this.db.transaction(S).objectStore(S).getAll())).sort(
          (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
        );
      }
      async complete(a) {
        let b = this.db.transaction(S, 'readwrite');
        (b.objectStore(S).delete(a), await U(b));
      }
      async retry(a) {
        let b = this.db.transaction(S, 'readwrite'),
          c = b.objectStore(S),
          d = await T(c.get(a));
        (d && c.put({ ...d, attempts: d.attempts + 1 }), await U(b));
      }
    }
    function W(a, b) {
      let c = structuredClone(a);
      for (let [a, d] of Object.entries(b)) {
        let b = a.split('/').map((a) => a.replace(/~1/g, '/').replace(/~0/g, '~')),
          e = c;
        for (let a of b.slice(0, -1)) {
          let b = e[a];
          (('object' != typeof b || null === b) && (e[a] = {}), (e = e[a]));
        }
        let f = b[b.length - 1] ?? '';
        null === d ? Reflect.deleteProperty(e, f) : (e[f] = structuredClone(d));
      }
      return c;
    }
    function X(a, b) {
      let c = {};
      for (let [d, e] of Object.entries(a))
        Object.keys(b).some((a) => d === a || d.startsWith(`${a}/`)) || (c[d] = e);
      return { ...c, ...b };
    }
    class Y {
      api;
      store;
      now;
      newId;
      maxAttempts;
      sequence = 0;
      constructor(a, b, c = {}) {
        ((this.api = a),
          (this.store = b),
          (this.now = c.now ?? (() => Date.now())),
          (this.newId = c.newId ?? (() => `op-${this.now()}-${(this.sequence += 1)}`)),
          (this.maxAttempts = c.maxAttempts ?? 5));
      }
      async localPatch(a) {
        let b = {},
          c = !1;
        for (let d of await this.store.pending())
          d.objectId === a && (d.destroy ? (c = !0) : d.patch && (b = X(b, d.patch)));
        return { patch: b, destroyed: c };
      }
      async putWithLocalChanges(a, b) {
        let c = [];
        for (let a of b) {
          let b = await this.localPatch(a.id);
          b.destroyed || c.push(Object.keys(b.patch).length > 0 ? W(a, b.patch) : a);
        }
        await this.store.put(a, c);
      }
      async syncMailboxes() {
        let a = await this.store.state('Mailbox');
        if (null !== a)
          try {
            for (;;) {
              let b = await this.api.mailboxChanges(a);
              await this.store.remove('Mailbox', b.destroyed);
              let c = [...b.created, ...b.updated];
              if (c.length > 0) {
                let a = await this.api.mailboxes();
                await this.store.put(
                  'Mailbox',
                  a.list.filter((a) => c.includes(a.id)),
                );
              }
              if (((a = b.newState), await this.store.setState('Mailbox', a), !b.hasMoreChanges)) return;
            }
          } catch (a) {
            if (!(a instanceof B && a.requiresResync)) throw a;
          }
        let b = await this.api.mailboxes();
        (await this.store.clear('Mailbox'),
          await this.store.put('Mailbox', b.list),
          await this.store.setState('Mailbox', b.state));
      }
      async loadPage(a) {
        let b = await this.api.page(a);
        return (
          await this.putWithLocalChanges('Email', b.emails.list),
          (await this.store.state('Email')) === null && (await this.store.setState('Email', b.emails.state)),
          b.query
        );
      }
      async syncEmails() {
        let a = await this.store.state('Email');
        if (null === a) {
          let a = await this.api.emails([], K);
          await this.store.setState('Email', a.state);
          return;
        }
        try {
          for (;;) {
            let b = await this.api.emailChanges(a);
            await this.store.remove('Email', b.destroyed);
            let c = [...b.created, ...b.updated];
            if (c.length > 0) {
              let a = await this.api.emails(c, K);
              await this.putWithLocalChanges('Email', a.list);
            }
            if (((a = b.newState), await this.store.setState('Email', a), !b.hasMoreChanges)) return;
          }
        } catch (b) {
          if (!(b instanceof B && b.requiresResync)) throw b;
          await this.store.clear('Email');
          let a = await this.api.emails([], K);
          await this.store.setState('Email', a.state);
        }
      }
      async onStateChange(a) {
        let b = a.changed[this.api.accountId];
        b &&
          (b.Mailbox && b.Mailbox !== (await this.store.state('Mailbox')) && (await this.syncMailboxes()),
          b.Email && b.Email !== (await this.store.state('Email')) && (await this.syncEmails()));
      }
      async updateEmail(a, b) {
        let c = await this.store.get('Email', a);
        (c && (await this.store.put('Email', [W(c, b)])), await this.store.enqueue(this.operation(a, b, !1)));
      }
      async destroyEmail(a) {
        (await this.store.remove('Email', [a]), await this.store.enqueue(this.operation(a, null, !0)));
      }
      operation(a, b, c) {
        return {
          id: this.newId(),
          type: 'Email',
          objectId: a,
          patch: b,
          destroy: c,
          createdAt: this.now(),
          attempts: 0,
        };
      }
      async flush() {
        let a = await this.store.pending();
        if (0 === a.length) return { sent: 0, dropped: 0, offline: !1 };
        let b = new Map();
        for (let c of a) b.set(c.objectId, [...(b.get(c.objectId) ?? []), c]);
        let c = {},
          d = [];
        for (let [a, e] of b)
          e.some((a) => a.destroy) ? d.push(a) : (c[a] = e.reduce((a, b) => X(a, b.patch ?? {}), {}));
        let e = null,
          f = null;
        try {
          (Object.keys(c).length > 0 && (e = await this.api.updateEmails(c)),
            d.length > 0 && (f = await this.api.destroyEmails(d)));
        } catch (a) {
          if (a instanceof C) return { sent: 0, dropped: 0, offline: !0 };
          throw a;
        }
        let g = { ...(e?.notUpdated ?? {}), ...(f?.notDestroyed ?? {}) },
          h = 0,
          i = 0,
          j = [];
        for (let [a, c] of b) {
          let b = g[a];
          if (!b) {
            for (let a of c) await this.store.complete(a.id);
            h += 1;
            continue;
          }
          let d = 'notFound' === b.type || c.some((a) => a.attempts + 1 >= this.maxAttempts);
          for (let a of c) d ? await this.store.complete(a.id) : await this.store.retry(a.id);
          d && ((i += 1), 'notFound' === b.type ? await this.store.remove('Email', [a]) : j.push(a));
        }
        if (j.length > 0) {
          let a = await this.api.emails(j, K);
          await this.store.put('Email', a.list);
        }
        return { sent: h, dropped: i, offline: !1 };
      }
    }
    function Z(a, b) {
      ((this.v = a), (this.k = b));
    }
    function $(a, b) {
      (null == b || b > a.length) && (b = a.length);
      for (var c = 0, d = Array(b); c < b; c++) d[c] = a[c];
      return d;
    }
    function _(a) {
      var b, c;
      function d(b, c) {
        try {
          var f = a[b](c),
            g = f.value,
            h = g instanceof Z;
          Promise.resolve(h ? g.v : g).then(
            function (c) {
              if (h) {
                var i = 'return' === b && g.k ? b : 'next';
                if (!g.k || c.done) return d(i, c);
                c = a[i](c).value;
              }
              e(!!f.done, c);
            },
            function (a) {
              d('throw', a);
            },
          );
        } catch (a) {
          e(2, a);
        }
      }
      function e(a, e) {
        (2 === a ? b.reject(e) : b.resolve({ value: e, done: a }),
          (b = b.next) ? d(b.key, b.arg) : (c = null));
      }
      ((this._invoke = function (a, e) {
        return new Promise(function (f, g) {
          var h = { key: a, arg: e, resolve: f, reject: g, next: null };
          c ? (c = c.next = h) : ((b = c = h), d(a, e));
        });
      }),
        'function' != typeof a.return && (this.return = void 0));
    }
    ((_.prototype[('function' == typeof Symbol && Symbol.asyncIterator) || '@@asyncIterator'] = function () {
      return this;
    }),
      (_.prototype.next = function (a) {
        return this._invoke('next', a);
      }),
      (_.prototype.throw = function (a) {
        return this._invoke('throw', a);
      }),
      (_.prototype.return = function (a) {
        return this._invoke('return', a);
      }));
    let aa = Object.entries,
      ab = Object.setPrototypeOf,
      ac = Object.isFrozen,
      ad = Object.getPrototypeOf,
      ae = Object.getOwnPropertyDescriptor,
      af = Object.freeze,
      ag = Object.seal,
      ah = Object.create,
      ai = 'u' > typeof Reflect && Reflect,
      aj = ai.apply,
      ak = ai.construct;
    (af ||
      (af = function (a) {
        return a;
      }),
      ag ||
        (ag = function (a) {
          return a;
        }),
      aj ||
        (aj = function (a, b) {
          for (var c = arguments.length, d = Array(c > 2 ? c - 2 : 0), e = 2; e < c; e++)
            d[e - 2] = arguments[e];
          return a.apply(b, d);
        }),
      ak ||
        (ak = function (a) {
          for (var b = arguments.length, c = Array(b > 1 ? b - 1 : 0), d = 1; d < b; d++)
            c[d - 1] = arguments[d];
          return new a(...c);
        }));
    let al = aF(Array.prototype.forEach);
    Array.prototype.indexOf;
    let am = aF(Array.prototype.lastIndexOf),
      an = aF(Array.prototype.pop),
      ao = aF(Array.prototype.push);
    Array.prototype.slice;
    let ap = aF(Array.prototype.splice),
      aq = Array.isArray,
      ar = aF(String.prototype.toLowerCase),
      as = aF(String.prototype.toString),
      at = aF(String.prototype.match),
      au = aF(String.prototype.replace),
      av = aF(String.prototype.indexOf),
      aw = aF(String.prototype.trim),
      ax = aF(Number.prototype.toString),
      ay = aF(Boolean.prototype.toString),
      az = 'u' < typeof BigInt ? null : aF(BigInt.prototype.toString),
      aA = 'u' < typeof Symbol ? null : aF(Symbol.prototype.toString),
      aB = aF(Object.prototype.hasOwnProperty),
      aC = aF(Object.prototype.toString),
      aD = aF(RegExp.prototype.test),
      aE =
        ((d = TypeError),
        function () {
          for (var a = arguments.length, b = Array(a), c = 0; c < a; c++) b[c] = arguments[c];
          return ak(d, b);
        });
    function aF(a) {
      return function (b) {
        b instanceof RegExp && (b.lastIndex = 0);
        for (var c = arguments.length, d = Array(c > 1 ? c - 1 : 0), e = 1; e < c; e++)
          d[e - 1] = arguments[e];
        return aj(a, b, d);
      };
    }
    function aG(a, b) {
      let c = arguments.length > 2 && void 0 !== arguments[2] ? arguments[2] : ar;
      if ((ab && ab(a, null), !aq(b))) return a;
      let d = b.length;
      for (; d--;) {
        let e = b[d];
        if ('string' == typeof e) {
          let a = c(e);
          a !== e && (ac(b) || (b[d] = a), (e = a));
        }
        a[e] = !0;
      }
      return a;
    }
    function aH(a) {
      let b = ah(null);
      for (let d of aa(a)) {
        var c =
          (function (a) {
            if (Array.isArray(a)) return a;
          })(d) ||
          (function (a) {
            var b = null == a ? null : ('u' > typeof Symbol && a[Symbol.iterator]) || a['@@iterator'];
            if (null != b) {
              var c,
                d,
                e,
                f,
                g = [],
                h = !0,
                i = !1;
              try {
                ((e = (b = b.call(a)).next), !1);
                for (; !(h = (c = e.call(b)).done) && (g.push(c.value), 2 !== g.length); h = !0);
              } catch (a) {
                ((i = !0), (d = a));
              } finally {
                try {
                  if (!h && null != b.return && ((f = b.return()), Object(f) !== f)) return;
                } finally {
                  if (i) throw d;
                }
              }
              return g;
            }
          })(d) ||
          (function (a) {
            if (a) {
              if ('string' == typeof a) return $(a, 2);
              var b = {}.toString.call(a).slice(8, -1);
              return (
                'Object' === b && a.constructor && (b = a.constructor.name),
                'Map' === b || 'Set' === b
                  ? Array.from(a)
                  : 'Arguments' === b || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(b)
                    ? $(a, 2)
                    : void 0
              );
            }
          })(d) ||
          (function () {
            throw TypeError(
              'Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.',
            );
          })();
        let e = c[0],
          f = c[1];
        aB(a, e) &&
          (aq(f)
            ? (b[e] = (function (a) {
                for (let b = 0; b < a.length; b++) aB(a, b) || (a[b] = null);
                return a;
              })(f))
            : f && 'object' == typeof f && f.constructor === Object
              ? (b[e] = aH(f))
              : (b[e] = f));
      }
      return b;
    }
    function aI(a, b) {
      for (; null !== a;) {
        let c = ae(a, b);
        if (c) {
          if (c.get) return aF(c.get);
          if ('function' == typeof c.value) return aF(c.value);
        }
        a = ad(a);
      }
      return function () {
        return null;
      };
    }
    let aJ = af([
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
      aK = af([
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
      aL = af([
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
      aM = af([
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
      aN = af([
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
      aO = af([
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
      aP = af(['#text']),
      aQ = af([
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
      aR = af([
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
      aS = af([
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
      aT = af(['xlink:href', 'xml:id', 'xlink:title', 'xml:space', 'xmlns:xlink']),
      aU = ag(/{{[\w\W]*|^[\w\W]*}}/g),
      aV = ag(/<%[\w\W]*|^[\w\W]*%>/g),
      aW = ag(/\${[\w\W]*/g),
      aX = ag(/^data-[\-\w.\u00B7-\uFFFF]+$/),
      aY = ag(/^aria-[\-\w]+$/),
      aZ = ag(
        /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
      ),
      a$ = ag(/^(?:\w+script|data):/i),
      a_ = ag(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),
      a0 = ag(/^html$/i),
      a1 = ag(/^[a-z][.\w]*(-[.\w]+)+$/i),
      a2 = ag(/<[/\w!]/g),
      a3 = ag(/<[/\w]/g),
      a4 = ag(/<\/no(script|embed|frames)/i),
      a5 = ag(/\/>/i),
      a6 = ['style', 'script', 'xmp', 'iframe', 'noembed', 'noframes', 'plaintext', 'noscript'],
      a7 = af(aG({}, a6)),
      a8 =
        ((c = {}),
        al(a6, (a) => {
          c[a] = ag(RegExp('</' + a + '(?=[\\t\\n\\f\\r />])', 'i'));
        }),
        af(c)),
      a9 = function (a, b) {
        if ('object' != typeof a || 'function' != typeof a.createPolicy) return null;
        let c = null,
          d = 'data-tt-policy-suffix';
        b && b.hasAttribute(d) && (c = b.getAttribute(d));
        let e = 'dompurify' + (c ? '#' + c : '');
        try {
          return a.createPolicy(e, { createHTML: (a) => a, createScriptURL: (a) => a });
        } catch (a) {
          return (console.warn('TrustedTypes policy ' + e + ' could not be created.'), null);
        }
      },
      ba = function () {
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
      bb = function (a, b, c, d) {
        return aB(a, b) && aq(a[b]) ? aG(d.base ? aH(d.base) : {}, a[b], d.transform) : c;
      },
      bc = function (a, b, c) {
        let d = aB(a, b) ? a[b] : void 0;
        return d && 'object' == typeof d ? aH(d) : c();
      };
    !(function a() {
      let b,
        c,
        d = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : null,
        e = (b) => a(b);
      if (
        ((e.version = '3.4.16'),
        (e.removed = []),
        !d || !d.document || 9 !== d.document.nodeType || !d.Element)
      )
        return ((e.isSupported = !1), e);
      let f = d.document,
        g = f,
        h = g.currentScript;
      d.DocumentFragment;
      let i = d.HTMLTemplateElement,
        j = d.Node,
        k = d.Element,
        l = d.NodeFilter;
      (void 0 === d.NamedNodeMap && (d.NamedNodeMap || d.MozNamedAttrMap), d.HTMLFormElement);
      let m = d.DOMParser,
        n = d.trustedTypes,
        o = k.prototype,
        p = aI(o, 'cloneNode'),
        q = aI(o, 'remove'),
        r = aI(o, 'removeAttributeNode'),
        s = aI(o, 'nextSibling'),
        t = aI(o, 'childNodes'),
        u = aI(o, 'parentNode'),
        v = aI(o, 'shadowRoot'),
        w = aI(o, 'attributes'),
        x = j && j.prototype ? aI(j.prototype, 'nodeType') : null,
        y = j && j.prototype ? aI(j.prototype, 'nodeName') : null,
        z = j && j.prototype ? aI(j.prototype, 'ownerDocument') : null,
        A = function (a) {
          return x ? x(a) : a.nodeType;
        },
        B = function (a) {
          return y ? y(a) : a.nodeName;
        };
      if ('function' == typeof i) {
        let a = f.createElement('template');
        a.content && a.content.ownerDocument && (f = a.content.ownerDocument);
      }
      let C = '',
        D = !1,
        E = 0,
        F = function () {
          if (E > 0)
            throw aE(
              'A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the "DOMPurify and Trusted Types" section of the README.',
            );
        },
        G = function (a) {
          (F(), E++);
          try {
            return b.createHTML(a);
          } finally {
            E--;
          }
        },
        H = function (a) {
          (F(), E++);
          try {
            return b.createScriptURL(a);
          } finally {
            E--;
          }
        },
        I = f,
        J = I.implementation,
        K = I.createNodeIterator,
        L = I.createDocumentFragment,
        M = I.getElementsByTagName,
        N = g.importNode,
        O = ba();
      e.isSupported =
        'function' == typeof aa && 'function' == typeof u && J && void 0 !== J.createHTMLDocument;
      let P = aZ,
        Q = null,
        R = aG({}, [...aJ, ...aK, ...aL, ...aN, ...aP]),
        S = null,
        T = aG({}, [...aQ, ...aR, ...aS, ...aT]),
        U = Object.seal(
          ah(null, {
            tagNameCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
            attributeNameCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
            allowCustomizedBuiltInElements: { writable: !0, configurable: !1, enumerable: !0, value: !1 },
          }),
        ),
        V = null,
        W = null,
        X = Object.seal(
          ah(null, {
            tagCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
            attributeCheck: { writable: !0, configurable: !1, enumerable: !0, value: null },
          }),
        ),
        Y = !0,
        Z = !0,
        $ = !1,
        _ = !0,
        ab = !1,
        ac = !0,
        ad = !1,
        ae = !1,
        ai = null,
        aj = null,
        ak = !1,
        aF = !1,
        a6 = !1,
        bd = !1,
        be = !0,
        bf = !1,
        bg = 'user-content-',
        bh = !0,
        bi = !1,
        bj = {},
        bk = null,
        bl = aG({}, [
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
        bm = null,
        bn = aG({}, ['audio', 'video', 'img', 'source', 'image', 'track']),
        bo = null,
        bp = aG({}, [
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
        bq = 'http://www.w3.org/1998/Math/MathML',
        br = 'http://www.w3.org/2000/svg',
        bs = 'http://www.w3.org/1999/xhtml',
        bt = bs,
        bu = !1,
        bv = null,
        bw = aG({}, [bq, br, bs], as),
        bx = af(['mi', 'mo', 'mn', 'ms', 'mtext']),
        by = aG({}, bx),
        bz = af(['annotation-xml']),
        bA = aG({}, bz),
        bB = aG({}, ['title', 'style', 'font', 'a', 'script']),
        bC = null,
        bD = ['application/xhtml+xml', 'text/html'],
        bE = null,
        bF = null,
        bG = f.createElement('form'),
        bH = function (a) {
          return a instanceof RegExp || a instanceof Function;
        },
        bI = function () {
          let a = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : {};
          if (bF && bF === a) return;
          ((a && 'object' == typeof a) || (a = {}),
            (a = aH(a)),
            (bE =
              'application/xhtml+xml' ===
              (bC = -1 === bD.indexOf(a.PARSER_MEDIA_TYPE) ? 'text/html' : a.PARSER_MEDIA_TYPE)
                ? as
                : ar),
            (Q = bb(a, 'ALLOWED_TAGS', R, { transform: bE })),
            (S = bb(a, 'ALLOWED_ATTR', T, { transform: bE })),
            (bv = bb(a, 'ALLOWED_NAMESPACES', bw, { transform: as })),
            (bo = bb(a, 'ADD_URI_SAFE_ATTR', bp, { transform: bE, base: bp })),
            (bm = bb(a, 'ADD_DATA_URI_TAGS', bn, { transform: bE, base: bn })),
            (bk = bb(a, 'FORBID_CONTENTS', bl, { transform: bE })),
            (V = bb(a, 'FORBID_TAGS', aH({}), { transform: bE })),
            (W = bb(a, 'FORBID_ATTR', aH({}), { transform: bE })),
            (bj =
              !!aB(a, 'USE_PROFILES') &&
              (a.USE_PROFILES && 'object' == typeof a.USE_PROFILES ? aH(a.USE_PROFILES) : a.USE_PROFILES)),
            (Y = !1 !== a.ALLOW_ARIA_ATTR),
            (Z = !1 !== a.ALLOW_DATA_ATTR),
            ($ = a.ALLOW_UNKNOWN_PROTOCOLS || !1),
            (_ = !1 !== a.ALLOW_SELF_CLOSE_IN_ATTR),
            (ab = a.SAFE_FOR_TEMPLATES || !1),
            (ac = !1 !== a.SAFE_FOR_XML),
            (ad = a.WHOLE_DOCUMENT || !1),
            (aF = a.RETURN_DOM || !1),
            (a6 = a.RETURN_DOM_FRAGMENT || !1),
            (bd = a.RETURN_TRUSTED_TYPE || !1),
            (ak = a.FORCE_BODY || !1),
            (be = !1 !== a.SANITIZE_DOM),
            (bf = a.SANITIZE_NAMED_PROPS || !1),
            (bh = !1 !== a.KEEP_CONTENT),
            (bi = a.IN_PLACE || !1),
            (P = !(function (a) {
              try {
                return (aD(a, ''), !0);
              } catch (a) {
                return !1;
              }
            })(a.ALLOWED_URI_REGEXP)
              ? aZ
              : a.ALLOWED_URI_REGEXP),
            (bt = 'string' == typeof a.NAMESPACE ? a.NAMESPACE : bs),
            (by = bc(a, 'MATHML_TEXT_INTEGRATION_POINTS', () => aG({}, bx))),
            (bA = bc(a, 'HTML_INTEGRATION_POINTS', () => aG({}, bz))));
          let d = bc(a, 'CUSTOM_ELEMENT_HANDLING', () => ah(null));
          if (
            ((U = ah(null)),
            aB(d, 'tagNameCheck') && bH(d.tagNameCheck) && (U.tagNameCheck = d.tagNameCheck),
            aB(d, 'attributeNameCheck') &&
              bH(d.attributeNameCheck) &&
              (U.attributeNameCheck = d.attributeNameCheck),
            aB(d, 'allowCustomizedBuiltInElements') &&
              'boolean' == typeof d.allowCustomizedBuiltInElements &&
              (U.allowCustomizedBuiltInElements = d.allowCustomizedBuiltInElements),
            ag(U),
            ab && (Z = !1),
            a6 && (aF = !0),
            bj &&
              ((Q = aG({}, aP)),
              (S = ah(null)),
              !0 === bj.html && (aG(Q, aJ), aG(S, aQ)),
              !0 === bj.svg && (aG(Q, aK), aG(S, aR), aG(S, aT)),
              !0 === bj.svgFilters && (aG(Q, aL), aG(S, aR), aG(S, aT)),
              !0 === bj.mathMl && (aG(Q, aN), aG(S, aS), aG(S, aT))),
            (X.tagCheck = null),
            (X.attributeCheck = null),
            aB(a, 'ADD_TAGS') &&
              ('function' == typeof a.ADD_TAGS
                ? (X.tagCheck = a.ADD_TAGS)
                : aq(a.ADD_TAGS) && (Q === R && (Q = aH(Q)), aG(Q, a.ADD_TAGS, bE))),
            aB(a, 'ADD_ATTR') &&
              ('function' == typeof a.ADD_ATTR
                ? (X.attributeCheck = a.ADD_ATTR)
                : aq(a.ADD_ATTR) && (S === T && (S = aH(S)), aG(S, a.ADD_ATTR, bE))),
            aB(a, 'ADD_FORBID_CONTENTS') &&
              aq(a.ADD_FORBID_CONTENTS) &&
              (bk === bl && (bk = aH(bk)), aG(bk, a.ADD_FORBID_CONTENTS, bE)),
            bh && (Q['#text'] = !0),
            ad && aG(Q, ['html', 'head', 'body']),
            Q.table && (aG(Q, ['tbody']), delete V.tbody),
            a.TRUSTED_TYPES_POLICY)
          ) {
            if ('function' != typeof a.TRUSTED_TYPES_POLICY.createHTML)
              throw aE('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');
            if ('function' != typeof a.TRUSTED_TYPES_POLICY.createScriptURL)
              throw aE('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');
            let c = b;
            b = a.TRUSTED_TYPES_POLICY;
            try {
              C = G('');
            } catch (a) {
              throw ((b = c), a);
            }
          } else
            null === a.TRUSTED_TYPES_POLICY
              ? ((b = void 0), (C = ''))
              : (void 0 === b && (D || ((c = a9(n, h)), (D = !0)), (b = c)),
                b && 'string' == typeof C && (C = G('')));
          (af && af(a), (bF = a));
        },
        bJ = aG({}, [...aK, ...aL, ...aM]),
        bK = aG({}, [...aN, ...aO]),
        bL = function (a) {
          var b, c, d;
          let e = u(a);
          (e && e.tagName) || (e = { namespaceURI: bt, tagName: 'template' });
          let f = ar(a.tagName),
            g = ar(e.tagName);
          return (
            !!bv[a.namespaceURI] &&
            (a.namespaceURI === br
              ? (b = e).namespaceURI === bs
                ? 'svg' === f
                : b.namespaceURI === bq
                  ? 'svg' === f && ('annotation-xml' === g || by[g])
                  : !!bJ[f]
              : a.namespaceURI === bq
                ? (c = e).namespaceURI === bs
                  ? 'math' === f
                  : c.namespaceURI === br
                    ? 'math' === f && bA[g]
                    : !!bK[f]
                : a.namespaceURI === bs
                  ? ((d = e).namespaceURI !== br || !!bA[g]) &&
                    (d.namespaceURI !== bq || !!by[g]) &&
                    !bK[f] &&
                    (bB[f] || !bJ[f])
                  : 'application/xhtml+xml' === bC && !!bv[a.namespaceURI])
          );
        },
        bM = function (a) {
          ao(e.removed, { element: a });
          try {
            u(a).removeChild(a);
          } catch (b) {
            if ((q(a), !u(a)))
              throw aE(
                'a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place',
              );
          }
        },
        bN = function (a, b, c) {
          try {
            r(a, b);
          } catch (b) {
            try {
              a.removeAttribute(c);
            } catch (a) {}
          }
        },
        bO = function (a) {
          bR(a);
          let b = t(a);
          if (b) {
            let a = [];
            (al(b, (b) => {
              ao(a, b);
            }),
              al(a, (a) => {
                try {
                  q(a);
                } catch (a) {}
              }));
          }
          let c = w(a);
          if (c)
            for (let b = c.length - 1; b >= 0; --b) {
              let d = c[b],
                e = d && d.name;
              'string' == typeof e && bN(a, d, e);
            }
        },
        bP = function (a, b, c) {
          if (!c)
            try {
              c = b.getAttributeNode(a);
            } catch (a) {
              c = null;
            }
          ao(e.removed, { attribute: c || null, from: b });
          try {
            c ? r(b, c) : b.removeAttribute(a);
          } catch (c) {
            try {
              b.removeAttribute(a);
            } catch (a) {}
          }
          if ('is' === a)
            if (aF || a6)
              try {
                bM(b);
              } catch (a) {}
            else
              try {
                b.setAttribute(a, '');
              } catch (a) {}
        },
        bQ = function (a) {
          let b = w(a);
          if (b)
            for (let c = b.length - 1; c >= 0; --c) {
              let d = b[c],
                e = d && d.name;
              'string' != typeof e || S[bE(e)] || bN(a, d, e);
            }
        },
        bR = function (a) {
          let b = [a];
          for (; b.length > 0;) {
            let a = b.pop();
            1 === A(a) && bQ(a);
            let c = t(a);
            if (c) for (let a = c.length - 1; a >= 0; --a) b.push(c[a]);
          }
        },
        bS = function (a, b) {
          return !!ac && ('patchsrc' === a || ('for' === a && 'label' !== b && 'output' !== b));
        },
        bT = function (a) {
          if (!ac) return;
          let b = [a];
          for (; b.length > 0;) {
            let a = b.pop(),
              c = A(a);
            if (7 === c || (8 === c && aD(a3, a.data))) {
              try {
                q(a);
              } catch (a) {}
              continue;
            }
            if (1 === c) {
              let b = bE(B(a));
              try {
                (a.hasAttribute && a.hasAttribute('patchsrc') && a.removeAttribute('patchsrc'),
                  a.hasAttribute && a.hasAttribute('for') && bS('for', b) && a.removeAttribute('for'));
              } catch (a) {}
            }
            let d = t(a);
            if (d) for (let a = d.length - 1; a >= 0; --a) b.push(d[a]);
          }
        },
        bU = function (a) {
          let c = null,
            d = null;
          if (ak) a = '<remove></remove>' + a;
          else {
            let b = at(a, /^[\r\n\t ]+/);
            d = b && b[0];
          }
          'application/xhtml+xml' === bC &&
            bt === bs &&
            (a = '<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' + a + '</body></html>');
          let e = b ? G(a) : a;
          if (bt === bs)
            try {
              c = new m().parseFromString(e, bC);
            } catch (a) {}
          if (!c || !c.documentElement) {
            c = J.createDocument(bt, 'template', null);
            try {
              c.documentElement.innerHTML = bu ? C : e;
            } catch (a) {}
          }
          let g = c.body || c.documentElement;
          return (a && d && g.insertBefore(f.createTextNode(d), g.childNodes[0] || null), bt === bs)
            ? M.call(c, ad ? 'html' : 'body')[0]
            : ad
              ? c.documentElement
              : g;
        },
        bV = function (a) {
          let b = z ? z(a) : a.ownerDocument;
          return K.call(
            b || a,
            a,
            l.SHOW_ELEMENT |
              l.SHOW_COMMENT |
              l.SHOW_TEXT |
              l.SHOW_PROCESSING_INSTRUCTION |
              l.SHOW_CDATA_SECTION,
            null,
          );
        },
        bW = function (a) {
          return ((a = au(a, aU, ' ')), (a = au(a, aV, ' ')), (a = au(a, aW, ' ')));
        },
        bX = function (a) {
          var b;
          a.normalize();
          let c = z ? z(a) : a.ownerDocument,
            d = K.call(
              c || a,
              a,
              l.SHOW_TEXT | l.SHOW_COMMENT | l.SHOW_CDATA_SECTION | l.SHOW_PROCESSING_INSTRUCTION,
              null,
            ),
            e = d.nextNode();
          for (; e;) ((e.data = bW(e.data)), (e = d.nextNode()));
          let f = null == (b = a.querySelectorAll) ? void 0 : b.call(a, 'template');
          f &&
            al(f, (a) => {
              bZ(a.content) && bX(a.content);
            });
        },
        bY = function (a) {
          let b = y ? y(a) : null;
          return (
            'string' == typeof b &&
            'form' === bE(b) &&
            ('string' != typeof a.nodeName ||
              'string' != typeof a.textContent ||
              'function' != typeof a.removeChild ||
              a.attributes !== w(a) ||
              'function' != typeof a.removeAttribute ||
              'function' != typeof a.removeAttributeNode ||
              'function' != typeof a.getAttributeNode ||
              'function' != typeof a.setAttribute ||
              'string' != typeof a.namespaceURI ||
              'function' != typeof a.insertBefore ||
              'function' != typeof a.hasChildNodes ||
              a.nodeType !== x(a) ||
              a.childNodes !== t(a))
          );
        },
        bZ = function (a) {
          if (!x || 'object' != typeof a || null === a) return !1;
          try {
            return 11 === x(a);
          } catch (a) {
            return !1;
          }
        },
        b$ = function (a) {
          if (!x || 'object' != typeof a || null === a) return !1;
          try {
            return 'number' == typeof x(a);
          } catch (a) {
            return !1;
          }
        };
      function b_(a, b, c) {
        0 !== a.length &&
          al(a, (a) => {
            a.call(e, b, c, bF);
          });
      }
      let b0 = function (a, b) {
          if (a instanceof RegExp) return aD(a, b);
          if (a instanceof Function) {
            for (var c = arguments.length, d = Array(c > 2 ? c - 2 : 0), e = 2; e < c; e++)
              d[e - 2] = arguments[e];
            return !!a(b, ...d);
          }
          return !1;
        },
        b1 = function (a, b, c) {
          if (!V[b] && b7(b) && b0(U.tagNameCheck, b)) return !1;
          if (bh && !bk[b]) {
            let b = u(a),
              d = t(a);
            if (d && b) {
              let e = d.length;
              for (let f = e - 1; f >= 0; --f) {
                let e = a === c ? p(d[f], !0) : d[f];
                b.insertBefore(e, s(a));
              }
            }
          }
          return (bM(a), !0);
        },
        b2 = function (a, b, c, d) {
          return 0 === a.length ? b : b === c || b === d ? aH(b) : b;
        },
        b3 = function (a, b) {
          return a !== b && null === u(a) && (bi && bR(a), !0);
        },
        b4 = function (a, b) {
          if ((b_(O.beforeSanitizeElements, a, null), b3(a, b))) return !0;
          if (bY(a)) return (bM(a), !0);
          let c = bE(B(a));
          if (
            ((Q = b2(O.uponSanitizeElement, Q, R, ai)),
            b_(O.uponSanitizeElement, a, { tagName: c, allowedTags: Q }),
            b3(a, b))
          )
            return !0;
          if (
            (ac &&
              a.hasChildNodes() &&
              !b$(a.firstElementChild) &&
              aD(a2, a.textContent) &&
              aD(a2, a.innerHTML)) ||
            (ac &&
              a.namespaceURI === bs &&
              a7[c] &&
              (b$(a.firstElementChild) || ('string' == typeof a.textContent && aD(a8[c], a.textContent)))) ||
            7 === a.nodeType ||
            (ac && 8 === a.nodeType && aD(a3, a.data))
          )
            return (bM(a), !0);
          if (V[c] || (!(X.tagCheck instanceof Function && X.tagCheck(c)) && !Q[c])) {
            let d = b1(a, c, b);
            return !!(!1 === d && (b_(O.afterSanitizeElements, a, null), b3(a, b))) || d;
          }
          if (
            (1 === A(a) && !bL(a)) ||
            (('noscript' === c || 'noembed' === c || 'noframes' === c) && aD(a4, a.innerHTML))
          )
            return (bM(a), !0);
          if (ab && 3 === a.nodeType) {
            let b = bW(a.textContent);
            a.textContent !== b && (ao(e.removed, { element: a.cloneNode() }), (a.textContent = b));
          }
          return (b_(O.afterSanitizeElements, a, null), b3(a, b));
        },
        b5 = function (a, b, c) {
          if (W[b] || bS(b, a) || (be && ('id' === b || 'name' === b) && (c in f || c in bG))) return !1;
          let d = S[b] || (X.attributeCheck instanceof Function && X.attributeCheck(b, a));
          return (
            !!((Z && aD(aX, b)) || (Y && aD(aY, b))) ||
            (d
              ? !(
                  !(bo[b] || aD(P, au(c, a_, ''))) &&
                  (('src' !== b && 'xlink:href' !== b && 'href' !== b) ||
                    'script' === a ||
                    0 !== av(c, 'data:') ||
                    !bm[a]) &&
                  (!$ || aD(a$, au(c, a_, '')))
                ) || !c
              : (b7(a) && b0(U.tagNameCheck, a) && b0(U.attributeNameCheck, b, a)) ||
                ('is' === b && U.allowCustomizedBuiltInElements && b0(U.tagNameCheck, c)))
          );
        },
        b6 = aG({}, [
          'annotation-xml',
          'color-profile',
          'font-face',
          'font-face-format',
          'font-face-name',
          'font-face-src',
          'font-face-uri',
          'missing-glyph',
        ]),
        b7 = function (a) {
          return !b6[ar(a)] && aD(a1, a);
        },
        b8 = function (a, c, d, e) {
          if (b && 'object' == typeof n && 'function' == typeof n.getAttributeType && !d)
            switch (n.getAttributeType(a, c)) {
              case 'TrustedHTML':
                return G(e);
              case 'TrustedScriptURL':
                return H(e);
            }
          return e;
        },
        b9 = function (a, b, c, d) {
          try {
            if ((c ? a.setAttributeNS(c, b, d) : a.setAttribute(b, d), bY(a))) return (bM(a), !1);
            return !0;
          } catch (c) {
            return (bP(b, a), !1);
          }
        },
        ca = function (a, b) {
          if ((b_(O.beforeSanitizeAttributes, a, null), b3(a, b))) return;
          let c = a.attributes;
          if (!c || bY(a)) return;
          let d = {
              attrName: '',
              attrValue: '',
              keepAttr: !0,
              allowedAttributes: (S = b2(O.uponSanitizeAttribute, S, T, aj)),
              forceKeepAttr: void 0,
            },
            f = c.length,
            g = bE(a.nodeName);
          for (; f--;) {
            let b = c[f],
              h = b.name,
              i = b.namespaceURI,
              j = b.value,
              k = bE(h),
              l = 'value' === h ? j : aw(j),
              m = !1;
            if (
              ((d.attrName = k),
              (d.attrValue = l),
              (d.keepAttr = !0),
              (d.forceKeepAttr = void 0),
              b_(O.uponSanitizeAttribute, a, d),
              (l = d.attrValue),
              bf && ('id' === k || 'name' === k) && 0 !== av(l, bg) && (bP(h, a, b), (l = bg + l), (m = !0)),
              (ac &&
                aD(
                  /((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i,
                  l,
                )) ||
                ('attributename' === k && at(l, 'href')))
            ) {
              bP(h, a, b);
              continue;
            }
            if (!d.forceKeepAttr) {
              if (!d.keepAttr || (!_ && aD(a5, l)) || (ab && (l = bW(l)), !b5(g, k, l))) {
                bP(h, a, b);
                continue;
              }
              (l = b8(g, k, i, l)) !== j && b9(a, h, i, l) && m && an(e.removed);
            }
          }
          (b_(O.afterSanitizeAttributes, a, null), b3(a, b));
        },
        cb = function (a) {
          let b = null,
            c = bV(a);
          for (b_(O.beforeSanitizeShadowDOM, a, null); (b = c.nextNode());)
            if (
              (b_(O.uponSanitizeShadowNode, b, null),
              b4(b, a),
              ca(b, a),
              bZ(b.content) && cb(b.content),
              1 === A(b))
            ) {
              let a = v(b);
              bZ(a) && (cc(a), cb(a));
            }
          b_(O.afterSanitizeShadowDOM, a, null);
        },
        cc = function (a) {
          let b = [{ node: a, shadow: null }];
          for (; b.length > 0;) {
            let a = b.pop();
            if (a.shadow) {
              cb(a.shadow);
              continue;
            }
            let c = a.node,
              d = 1 === A(c),
              e = t(c);
            if (e) for (let a = e.length - 1; a >= 0; --a) b.push({ node: e[a], shadow: null });
            if (d) {
              let a = y ? y(c) : null;
              if ('string' == typeof a && 'template' === bE(a)) {
                let a = c.content;
                bZ(a) && b.push({ node: a, shadow: null });
              }
            }
            if (d) {
              let a = v(c);
              bZ(a) && b.push({ node: null, shadow: a }, { node: a, shadow: null });
            }
          }
        };
      return (
        (e.sanitize = function (a) {
          let c = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : {},
            d = null,
            f = null,
            h = null,
            i = null;
          if (
            ((bu = !a) && (a = '<!-->'),
            'string' != typeof a &&
              !b$(a) &&
              'string' !=
                typeof (a = (function (a) {
                  switch (typeof a) {
                    case 'string':
                      return a;
                    case 'number':
                      return ax(a);
                    case 'boolean':
                      return ay(a);
                    case 'bigint':
                      return az ? az(a) : '0';
                    case 'symbol':
                      return aA ? aA(a) : 'Symbol()';
                    case 'undefined':
                    default:
                      return aC(a);
                    case 'function':
                    case 'object': {
                      if (null === a) return aC(a);
                      let b = aI(a, 'toString');
                      if ('function' == typeof b) {
                        let c = b(a);
                        return 'string' == typeof c ? c : aC(c);
                      }
                      return aC(a);
                    }
                  }
                })(a)))
          )
            throw aE('dirty is not a string, aborting');
          if (!e.isSupported) return a;
          (ae ? ((Q = ai), (S = aj)) : bI(c),
            (O.uponSanitizeElement.length > 0 || O.uponSanitizeAttribute.length > 0) && (Q = aH(Q)),
            O.uponSanitizeAttribute.length > 0 && (S = aH(S)),
            (e.removed = []));
          let j = bi && 'string' != typeof a && b$(a);
          if (j) {
            bT(a);
            let b = B(a);
            if ('string' == typeof b) {
              let c = bE(b);
              if (!Q[c] || V[c]) throw (bO(a), aE('root node is forbidden and cannot be sanitized in-place'));
            }
            if (bY(a)) throw (bO(a), aE('root node is clobbered and cannot be sanitized in-place'));
            try {
              cc(a);
            } catch (b) {
              throw (bO(a), b);
            }
          } else if (b$(a))
            ((1 === (f = (d = bU('<!---->')).ownerDocument.importNode(a, !0)).nodeType &&
              'BODY' === f.nodeName) ||
            'HTML' === f.nodeName
              ? (d = f)
              : d.appendChild(f),
              cc(d));
          else {
            if (!aF && !ab && !ad && -1 === a.indexOf('<')) return b && bd ? G(a) : a;
            if (!(d = bU(a))) return aF ? null : bd ? C : '';
          }
          d && ak && bM(d.firstChild);
          let k = j ? a : d;
          try {
            let a = bV(k);
            for (; (h = a.nextNode());) (b4(h, k), ca(h, k), bZ(h.content) && cb(h.content));
          } catch (b) {
            throw (
              j &&
                (bO(a),
                al(e.removed, (a) => {
                  a.element && bR(a.element);
                })),
              b
            );
          }
          if (j) {
            let b = !1;
            if (
              (al(e.removed, (c) => {
                c.element && (c.element === a && (b = !0), bR(c.element));
              }),
              b)
            )
              throw aE(
                'a node selected for removal could not be safely returned; refusing to sanitize in place',
              );
            return (ab && bX(a), a);
          }
          if (aF) {
            if ((ab && bX(d), a6))
              for (i = L.call(d.ownerDocument); d.firstChild;) i.appendChild(d.firstChild);
            else i = d;
            return ((S.shadowroot || S.shadowrootmode) && (i = N.call(g, i, !0)), i);
          }
          let l = ad ? d.outerHTML : d.innerHTML;
          return (
            ad &&
              Q['!doctype'] &&
              d.ownerDocument &&
              d.ownerDocument.doctype &&
              d.ownerDocument.doctype.name &&
              aD(a0, d.ownerDocument.doctype.name) &&
              (l = '<!DOCTYPE ' + d.ownerDocument.doctype.name + '>\n' + l),
            ab && (l = bW(l)),
            b && bd ? G(l) : l
          );
        }),
        (e.setConfig = function () {
          let a = arguments.length > 0 && void 0 !== arguments[0] ? arguments[0] : {};
          (bI(a), (ae = !0), (ai = Q), (aj = S));
        }),
        (e.clearConfig = function () {
          ((bF = null), (ae = !1), (ai = null), (aj = null), (b = c), (C = ''));
        }),
        (e.isValidAttribute = function (a, b, c) {
          return (bF || bI({}), b5(bE(a), bE(b), c));
        }),
        (e.addHook = function (a, b) {
          'function' != typeof b || (aB(O, a) && ao(O[a], b));
        }),
        (e.removeHook = function (a, b) {
          if (aB(O, a)) {
            if (void 0 !== b) {
              let c = am(O[a], b);
              return -1 === c ? void 0 : ap(O[a], c, 1)[0];
            }
            return an(O[a]);
          }
        }),
        (e.removeHooks = function (a) {
          aB(O, a) && (O[a] = []);
        }),
        (e.removeAllHooks = function () {
          O = ba();
        }),
        e
      );
    })();
    let bd = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;
    function be(a) {
      let b = [],
        c = [],
        d = new Set();
      for (let e of (function (a) {
        let b = [],
          c = '',
          d = !1,
          e = !1;
        for (let f of a)
          ('"' === f ? (d = !d) : '<' !== f || d ? '>' !== f || d || (e = !1) : (e = !0),
            (',' !== f && ';' !== f) || d || e ? (c += f) : (b.push(c), (c = '')));
        return (b.push(c), b.map((a) => a.trim()).filter(Boolean));
      })(a)) {
        let a = /^(.*?)<([^>]+)>$/.exec(e),
          f = (a ? a[2] : e)?.trim() ?? '',
          g =
            a?.[1]
              ?.trim()
              .replace(/^"(.*)"$/, '$1')
              .trim() || null;
        if (!bd.test(f)) {
          c.push(e);
          continue;
        }
        let h = f.toLowerCase();
        d.has(h) || (d.add(h), b.push({ name: g, email: f }));
      }
      return { valid: b, invalid: c };
    }
    function bf(a) {
      return a.name
        ? /[",;<>@]/.test(a.name)
          ? `"${a.name.replace(/"/g, '')}" <${a.email}>`
          : `${a.name} <${a.email}>`
        : a.email;
    }
    function bg(a, b) {
      let c = (a ?? '').replace(/^\s*((re|odp|aw|fwd?|pd|przekaż|wg|tr)\s*(\[\d+\])?\s*:\s*)+/i, '').trim();
      return `${b}: ${c}`;
    }
    function bh(a, b) {
      let c = b.find((b) => b.id === a.identityId);
      if (!c) return { problem: 'no-identity', invalid: [], draft: null };
      let d = be(a.to),
        e = be(a.cc),
        f = be(a.bcc),
        g = [...d.invalid, ...e.invalid, ...f.invalid];
      return g.length > 0
        ? { problem: 'invalid-recipients', invalid: g, draft: null }
        : d.valid.length + e.valid.length + f.valid.length === 0
          ? { problem: 'no-recipients', invalid: [], draft: null }
          : {
              problem: null,
              invalid: [],
              draft: {
                identity: { name: c.name, email: c.email },
                to: d.valid,
                cc: e.valid,
                bcc: f.valid,
                subject: a.subject,
                textBody: a.text,
                ...(void 0 !== a.html ? { htmlBody: a.html } : {}),
                ...(a.inReplyTo ? { inReplyTo: a.inReplyTo } : {}),
                ...(a.references ? { references: a.references } : {}),
                ...(a.attachments ? { attachments: a.attachments } : {}),
              },
            };
    }
    class bi {
      api;
      folders;
      now;
      draftId;
      submitted;
      constructor(a, b, c = () => new Date()) {
        ((this.api = a),
          (this.folders = b),
          (this.now = c),
          (this.draftId = null),
          (this.submitted = new Map()));
      }
      get savedDraft() {
        return this.draftId;
      }
      async saveDraft(a) {
        return (
          (this.draftId = await this.api.saveDraft(a, this.folders.drafts, this.draftId ?? void 0)),
          this.draftId
        );
      }
      async send(a, b, c) {
        let d = await this.saveDraft(a),
          e = c ?? new Date(this.now().getTime() + 1e4),
          f = [...a.to, ...(a.cc ?? []), ...(a.bcc ?? [])].map((a) => a.email),
          g = await this.api.submit({
            emailId: d,
            identityId: b,
            draftsMailboxId: this.folders.drafts,
            sentMailboxId: this.folders.sent,
            sendAt: { at: e, from: a.identity.email, recipients: f },
          });
        return (this.submitted.set(g, d), (this.draftId = null), { submissionId: g, releaseAt: e });
      }
      async undo(a) {
        if (!(await this.api.cancelSubmission(a))) return !1;
        let b = this.submitted.get(a);
        return (
          b &&
            (await this.api.updateEmails({
              [b]: {
                [`mailboxIds/${this.folders.sent}`]: null,
                [`mailboxIds/${this.folders.drafts}`]: !0,
                'keywords/$draft': !0,
              },
            }),
            (this.draftId = b)),
          !0
        );
      }
    }
    let bj = /(-?)(?:([a-z_]+):)?(?:"([^"]*)"|(\S+))/gi,
      bk = { k: 1024, m: 1048576, g: 0x40000000 },
      bl = {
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
    function bm(a, b) {
      return a.find((a) => a.role === b);
    }
    function bn(a, b, c) {
      if (null === c || !b.has(c)) return c;
      let d = a.indexOf(c);
      for (let c = 1; c < a.length; c += 1) {
        let e = a[d + c];
        if (void 0 !== e && !b.has(e)) return e;
        let f = a[d - c];
        if (void 0 !== f && !b.has(f)) return f;
      }
      return null;
    }
    class bo {
      api;
      sync;
      now;
      state;
      listeners;
      queryToken;
      constructor(a, b, c = () => new Date()) {
        ((this.api = a),
          (this.sync = b),
          (this.now = c),
          (this.state = bl),
          (this.listeners = new Set()),
          (this.queryToken = 0),
          (this.subscribe = (a) => (this.listeners.add(a), () => this.listeners.delete(a))),
          (this.snapshot = () => this.state));
      }
      subscribe;
      snapshot;
      update(a) {
        for (let b of ((this.state = { ...this.state, ...a }), this.listeners)) b();
      }
      fail(a) {
        a instanceof C
          ? this.update({ online: !1, loading: !1 })
          : this.update({ error: a instanceof Error ? a.message : String(a), loading: !1 });
      }
      async start() {
        this.update({ loading: !0 });
        try {
          await this.sync.syncMailboxes();
          let a = (await this.api.mailboxes()).list,
            b = bm(a, 'inbox') ?? a[0];
          (this.update({ mailboxes: a, online: !0 }), await this.openMailbox(b?.id ?? null));
        } catch (a) {
          this.fail(a);
        }
      }
      async load(a) {
        let b = (this.queryToken += 1),
          { mailboxId: c, query: d, ids: e } = this.state,
          f = d
            ? (function (a, b) {
                let c = [[]];
                for (let d of (function (a) {
                  let b = [];
                  for (let c of a.matchAll(bj)) {
                    let a = c[3] ?? c[4] ?? '',
                      d = c[2]?.toLowerCase() ?? null;
                    ('' !== a || null !== d) && b.push({ negated: '-' === c[1], key: d, value: a });
                  }
                  return b;
                })(a)) {
                  if (null === d.key && !d.negated && 'OR' === d.value) {
                    c.push([]);
                    continue;
                  }
                  let a = (function (a, b) {
                    let { key: c, value: d } = a;
                    switch (c) {
                      case 'from':
                      case 'to':
                      case 'cc':
                      case 'bcc':
                      case 'subject':
                      case 'body':
                        return { [c]: d };
                      case 'has':
                        return 'attachment' === d.toLowerCase() ? { hasAttachment: !0 } : null;
                      case 'is': {
                        let a = d.toLowerCase();
                        if ('unread' === a) return { notKeyword: '$seen' };
                        if ('read' === a) return { hasKeyword: '$seen' };
                        if ('flagged' === a || 'starred' === a) return { hasKeyword: '$flagged' };
                        if ('draft' === a) return { hasKeyword: '$draft' };
                        if ('answered' === a) return { hasKeyword: '$answered' };
                        return null;
                      }
                      case 'in': {
                        let a = b.mailboxId(d);
                        return a ? { inMailbox: a } : null;
                      }
                      case 'before':
                      case 'after': {
                        let a = (function (a) {
                          let b = /^(\d{4})[-/](\d{2})[-/](\d{2})$/.exec(a);
                          if (!b) return null;
                          let c = new Date(Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3])));
                          return Number.isNaN(c.getTime()) || c.getUTCDate() !== Number(b[3]) ? null : c;
                        })(d);
                        return a ? { [c]: a.toISOString() } : null;
                      }
                      case 'older_than':
                      case 'newer_than': {
                        let a = (function (a, b) {
                          let c = /^(\d+)([dwmy])$/i.exec(a);
                          if (!c?.[1] || !c[2]) return null;
                          let d = { d: 1, w: 7, m: 30, y: 365 }[c[2].toLowerCase()];
                          return new Date(b.getTime() - Number(c[1]) * d * 864e5);
                        })(d, b.now);
                        if (!a) return null;
                        return 'older_than' === c ? { before: a.toISOString() } : { after: a.toISOString() };
                      }
                      case 'larger':
                      case 'smaller': {
                        let a = (function (a) {
                          let b = /^(\d+(?:\.\d+)?)([kmg]?)b?$/i.exec(a);
                          if (!b?.[1]) return null;
                          let c = bk[(b[2] ?? '').toLowerCase()] ?? 1;
                          return Math.round(Number(b[1]) * c);
                        })(d);
                        if (null === a) return null;
                        return 'larger' === c ? { minSize: a } : { maxSize: a };
                      }
                      case null:
                        return { text: d };
                      default:
                        return null;
                    }
                  })(d, b) ?? { text: null === d.key ? d.value : `${d.key}:${d.value}` };
                  (c[c.length - 1] ?? []).push(d.negated ? { operator: 'NOT', conditions: [a] } : a);
                }
                let d = c
                    .filter((a) => a.length > 0)
                    .map((a) => {
                      let [b, ...c] = a;
                      return b && 0 === c.length ? b : { operator: 'AND', conditions: a };
                    }),
                  [e, ...f] = d;
                return e ? (0 === f.length ? e : { operator: 'OR', conditions: d }) : null;
              })(d, {
                now: this.now(),
                mailboxId: (a) =>
                  this.state.mailboxes.find(
                    (b) => b.role === a.toLowerCase() || b.name.toLowerCase() === a.toLowerCase(),
                  )?.id,
              })
            : null;
        this.update({ loading: !0, error: null });
        try {
          let d = f || (c ? { inMailbox: c } : void 0),
            g = await this.api.page({ ...(d ? { filter: d } : {}), position: a ? e.length : 0, limit: 100 });
          if (b !== this.queryToken) return;
          let h = { ...this.state.emails };
          for (let a of g.emails.list) h[a.id] = a;
          this.update({
            ids: a ? [...e, ...g.query.ids] : g.query.ids,
            total: g.query.total ?? g.query.ids.length,
            emails: h,
            loading: !1,
            online: !0,
          });
        } catch (a) {
          b === this.queryToken && this.fail(a);
        }
      }
      async openMailbox(a) {
        (this.update({ mailboxId: a, query: '', ids: [], active: null, selected: new Set() }),
          await this.load(!1));
      }
      async search(a) {
        (this.update({ query: a.trim(), ids: [], active: null, selected: new Set() }), await this.load(!1));
      }
      async loadMore() {
        this.state.loading || this.state.ids.length >= this.state.total || (await this.load(!0));
      }
      select(a) {
        this.update({ selected: a });
      }
      async open(a) {
        this.update({ active: a });
        let b = this.state.emails[a];
        b && !b.keywords.$seen && (await this.setKeyword([a], '$seen', !0));
      }
      targets(a) {
        return a
          ? [...a]
          : this.state.selected.size > 0
            ? [...this.state.selected]
            : this.state.active
              ? [this.state.active]
              : [];
      }
      patchLocal(a, b) {
        let c = { ...this.state.emails };
        for (let d of a) {
          let a = c[d];
          a && (c[d] = b(a));
        }
        this.update({ emails: c });
      }
      async setKeyword(a, b, c) {
        let d = this.targets(a);
        for (let a of (this.patchLocal(d, (a) => {
          let d = Object.fromEntries(Object.entries(a.keywords).filter(([a]) => a !== b));
          return { ...a, keywords: c ? { ...d, [b]: !0 } : d };
        }),
        d))
          await this.sync.updateEmail(a, { [`keywords/${b}`]: !!c || null });
        await this.flush();
      }
      async toggleFlag(a) {
        let b = this.targets(a),
          c = b.every((a) => this.state.emails[a]?.keywords.$flagged);
        await this.setKeyword(b, '$flagged', !c);
      }
      async move(a, b) {
        let c = new Set(this.targets(b).filter((b) => !this.state.emails[b]?.mailboxIds[a]));
        for (let b of c) {
          let c = this.state.emails[b];
          c &&
            (await this.sync.updateEmail(
              b,
              (function (a, b) {
                let c = { [`mailboxIds/${b}`]: !0 };
                for (let d of Object.keys(a.mailboxIds)) d !== b && (c[`mailboxIds/${d}`] = null);
                return c;
              })(c, a),
            ));
        }
        (this.update({
          active: bn(this.state.ids, c, this.state.active),
          ids: this.state.ids.filter((a) => !c.has(a)),
          total: this.state.total - c.size,
          selected: new Set(),
        }),
          await this.flush());
      }
      async moveToRole(a, b) {
        let c = bm(this.state.mailboxes, a);
        if (!c) return;
        let d = this.targets(b);
        if ('trash' === a && this.state.mailboxId === c.id) {
          let a = new Set(d);
          for (let a of d) await this.sync.destroyEmail(a);
          (this.update({
            active: bn(this.state.ids, a, this.state.active),
            ids: this.state.ids.filter((b) => !a.has(b)),
            total: this.state.total - a.size,
            selected: new Set(),
          }),
            await this.flush());
          return;
        }
        await this.move(c.id, d);
      }
      async flush() {
        try {
          let a = await this.sync.flush();
          this.update({ online: !a.offline });
        } catch (a) {
          this.fail(a);
        }
      }
      async onStateChange(a) {
        try {
          await this.sync.onStateChange(a);
          let b = a.changed[this.api.accountId];
          (b?.Mailbox && this.update({ mailboxes: (await this.api.mailboxes()).list }),
            b?.Email && (await this.load(!1)));
        } catch (a) {
          this.fail(a);
        }
      }
      async identities() {
        return (await this.api.identities()).list;
      }
      mailbox(a) {
        return bm(this.state.mailboxes, a);
      }
    }
    let bp = {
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
        vacation: 'Odpowiedź automatyczna',
        vacationOn: 'Odpowiadaj automatycznie',
        vacationFrom: 'Od',
        vacationTo: 'Do',
        vacationText: 'Treść odpowiedzi',
        save: 'Zapisz',
        saved: 'Zapisano.',
        saveFailed: 'Nie udało się zapisać.',
        close: 'Zamknij',
        rules: 'Reguły wiadomości',
        noRules: 'Nie masz jeszcze reguł.',
        addRule: 'Dodaj regułę',
        ruleName: 'Nazwa reguły',
        ruleField: 'Pole',
        ruleMatch: 'Porównanie',
        ruleValue: 'Wartość',
        ruleAction: 'Akcja',
        contains: 'zawiera',
        equals: 'jest równe',
        moveTo: 'Przenieś do',
        markRead: 'Oznacz jako przeczytaną',
        stopRules: 'Zatrzymaj kolejne reguły',
        ruleInvalid: 'Uzupełnij regułę nr',
      },
      bq = {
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
        vacation: 'Automatic reply',
        vacationOn: 'Reply automatically',
        vacationFrom: 'From',
        vacationTo: 'Until',
        vacationText: 'Reply text',
        save: 'Save',
        saved: 'Saved.',
        saveFailed: 'Could not save.',
        close: 'Close',
        rules: 'Message rules',
        noRules: 'You have no rules yet.',
        addRule: 'Add rule',
        ruleName: 'Rule name',
        ruleField: 'Field',
        ruleMatch: 'Comparison',
        ruleValue: 'Value',
        ruleAction: 'Action',
        contains: 'contains',
        equals: 'is',
        moveTo: 'Move to',
        markRead: 'Mark as read',
        stopRules: 'Stop further rules',
        ruleInvalid: 'Complete rule no.',
      };
    function br(a) {
      return (
        a.textBody
          .map((b) => (b.partId ? a.bodyValues[b.partId]?.value : void 0))
          .filter((a) => void 0 !== a)
          .join('\n') || a.preview
      );
    }
    function bs({
      t: a,
      email: b,
      api: c,
      onArchive: d,
      onDelete: f,
      onSpam: g,
      onFlag: i,
      onUnread: j,
      onReply: k,
      onForward: l,
    }) {
      let m,
        [n, o] = (0, h.useState)(null),
        [p, q] = (0, h.useState)(!1),
        [r, s] = (0, h.useState)(0),
        t = `/api/render?account=${encodeURIComponent(c.accountId)}&email=${encodeURIComponent(b.id)}&theme=${'dark' === (m = document.documentElement.dataset.theme) || 'amoled' === m || 'midnight' === m ? 'dark' : 'light'}${p ? '&remote=1' : ''}`;
      ((0, h.useEffect)(() => {
        let a = !1;
        return (
          o(null),
          q(!1),
          c.emails([b.id]).then((b) => {
            a || o(b.list[0] ?? null);
          }),
          () => {
            a = !0;
          }
        );
      }, [c, b.id]),
        (0, h.useEffect)(() => {
          let a = !1;
          return (
            s(0),
            fetch(t, { method: 'HEAD' }).then((b) => {
              a || s(Number(b.headers.get('x-nexus-blocked-remote') ?? '0'));
            }),
            () => {
              a = !0;
            }
          );
        }, [t]));
      let u = 'rounded-lg px-3 py-1.5 hover:bg-hover disabled:opacity-50';
      return (0, e.jsxs)('article', {
        className: 'flex min-h-0 flex-1 flex-col bg-surface',
        'aria-labelledby': 'nm-reader-subject',
        children: [
          (0, e.jsxs)('div', {
            className: 'flex flex-wrap gap-1 border-b border-line px-4 py-2',
            role: 'toolbar',
            'aria-label': a.list,
            children: [
              (0, e.jsx)('button', {
                type: 'button',
                className: u,
                disabled: !n,
                onClick: () => {
                  n && k(n, !1);
                },
                children: a.reply,
              }),
              (0, e.jsx)('button', {
                type: 'button',
                className: u,
                disabled: !n,
                onClick: () => {
                  n && k(n, !0);
                },
                children: a.replyAll,
              }),
              (0, e.jsx)('button', {
                type: 'button',
                className: u,
                disabled: !n,
                onClick: () => {
                  n && l(n);
                },
                children: a.forward,
              }),
              (0, e.jsx)('button', { type: 'button', className: u, onClick: d, children: a.archive }),
              (0, e.jsx)('button', { type: 'button', className: u, onClick: g, children: a.spam }),
              (0, e.jsx)('button', { type: 'button', className: u, onClick: f, children: a.delete }),
              (0, e.jsx)('button', {
                type: 'button',
                className: u,
                'aria-pressed': !!b.keywords.$flagged,
                onClick: i,
                children: a.flag,
              }),
              (0, e.jsx)('button', { type: 'button', className: u, onClick: j, children: a.markUnread }),
            ],
          }),
          (0, e.jsxs)('header', {
            className: 'flex flex-col gap-1 px-6 pt-5 pb-3',
            children: [
              (0, e.jsx)('h1', {
                id: 'nm-reader-subject',
                className: 'text-xl font-semibold',
                children: b.subject || a.noSubject,
              }),
              (0, e.jsxs)('p', {
                children: [
                  (0, e.jsxs)('span', { className: 'text-muted', children: [a.from, ': '] }),
                  (b.from ?? []).map(bf).join(', '),
                ],
              }),
              (0, e.jsxs)('p', {
                className: 'text-muted',
                children: [
                  a.to,
                  ': ',
                  (b.to ?? []).map(bf).join(', '),
                  b.cc?.length ? ` \xb7 ${a.cc}: ${b.cc.map(bf).join(', ')}` : '',
                ],
              }),
            ],
          }),
          r > 0 && !p
            ? (0, e.jsxs)('p', {
                role: 'status',
                className: 'mx-6 mb-2 flex items-center justify-between gap-3 rounded-lg bg-subtle px-3 py-2',
                children: [
                  (0, e.jsx)('span', { children: a.loadImages }),
                  (0, e.jsx)('button', {
                    type: 'button',
                    className: 'font-semibold text-accent',
                    onClick: () => {
                      q(!0);
                    },
                    children: a.showImages,
                  }),
                ],
              })
            : null,
          (0, e.jsx)('iframe', {
            title: b.subject || a.noSubject,
            src: t,
            sandbox: 'allow-popups allow-popups-to-escape-sandbox',
            className: 'min-h-0 w-full flex-1 border-0 bg-surface',
          }),
          n?.attachments.length
            ? (0, e.jsx)('ul', {
                className: 'flex flex-wrap gap-2 border-t border-line px-6 py-3',
                'aria-label': a.attachment,
                children: n.attachments.map((a) =>
                  (0, e.jsx)(
                    'li',
                    {
                      className: 'rounded-lg border border-line px-3 py-1.5',
                      children: (0, e.jsx)('a', {
                        href: `/jmap/download/${encodeURIComponent(c.accountId)}/${encodeURIComponent(a.blobId ?? '')}/${encodeURIComponent(a.name ?? 'attachment')}?accept=${encodeURIComponent(a.type)}`,
                        download: a.name ?? !0,
                        children: a.name ?? a.type,
                      }),
                    },
                    a.blobId ?? a.partId,
                  ),
                ),
              })
            : null,
        ],
      });
    }
    function bt({ t: a, seed: b, composer: c, identities: d, onClose: f, onSent: g, onUndone: i }) {
      let [j, k] = (0, h.useState)([]),
        [l, m] = (0, h.useState)(() =>
          (function (a) {
            var b, c, d, e, f, g, h, i;
            let j = { identityId: '', to: '', cc: '', bcc: '', subject: '', text: '' };
            if (a.replyTo) {
              let g,
                h,
                i,
                k,
                l,
                m,
                n,
                o =
                  ((b = a.replyTo),
                  (c = a.own ?? []),
                  (d = a.all ?? !1),
                  (e = br(a.replyTo)),
                  (f = (a, b) => `${b}, ${a}:`),
                  (g = new Set(c.map((a) => a.toLowerCase()))),
                  (h = b.replyTo?.length ? b.replyTo : (b.from ?? [])),
                  0 ===
                    (k = (i = (a, b) => {
                      let c = [],
                        d = new Set(b);
                      for (let b of a) {
                        let a = b.email.toLowerCase();
                        d.has(a) || g.has(a) || (d.add(a), c.push(b));
                      }
                      return c;
                    })(h, new Set())).length && (k = i(b.to ?? [], new Set())),
                  (l = d
                    ? i([...(b.to ?? []), ...(b.cc ?? [])], new Set(k.map((a) => a.email.toLowerCase())))
                    : []),
                  (m = b.messageId ?? []),
                  (n = b.from?.[0]),
                  {
                    to: k,
                    cc: l,
                    subject: bg(b.subject, 'Re'),
                    inReplyTo: m,
                    references: [...(b.references ?? []), ...m],
                    quotedText: `

${f(n ? bf(n) : '', b.sentAt ?? b.receivedAt)}
${e
  .split('\n')
  .map((a) => (a.startsWith('>') ? `>${a}` : `> ${a}`))
  .join('\n')}`,
                  });
              return {
                ...j,
                to: o.to.map(bf).join(', '),
                cc: o.cc.map(bf).join(', '),
                subject: o.subject,
                text: o.quotedText,
                inReplyTo: o.inReplyTo,
                references: o.references,
              };
            }
            if (a.forward) {
              let b =
                ((g = a.forward),
                (h = br(a.forward)),
                (i = (a) => `---------- Forwarded message ----------
From: ${a.from}
Date: ${a.date}
Subject: ${a.subject}
To: ${a.to}`),
                {
                  subject: bg(g.subject, 'Fwd'),
                  text: `

${i({ from: (g.from ?? []).map(bf).join(', '), to: (g.to ?? []).map(bf).join(', '), date: g.sentAt ?? g.receivedAt, subject: g.subject ?? '' })}

${h}`,
                });
              return { ...j, subject: b.subject, text: b.text };
            }
            return j;
          })(b),
        ),
        [n, o] = (0, h.useState)(null),
        [p, q] = (0, h.useState)(!1),
        [r, s] = (0, h.useState)(!1),
        [t, u] = (0, h.useState)(''),
        v = (0, h.useRef)(!1);
      ((0, h.useEffect)(() => {
        d().then((a) => {
          (k(a),
            m((b) => {
              var c, d;
              if (b.identityId) return b;
              let e = a[0];
              return {
                ...b,
                identityId: e?.id ?? '',
                text:
                  ((c = b.text),
                  (d = e?.textSignature ?? '').trim()
                    ? `

-- 
${d.trim()}${c}`
                    : c),
              };
            }));
        });
      }, [d]),
        (0, h.useEffect)(() => {
          if (!v.current) return;
          let a = setTimeout(() => {
            let a = bh(l, j);
            a.draft &&
              c.saveDraft(a.draft).then(() => {
                q(!0);
              });
          }, 2e3);
          return () => {
            clearTimeout(a);
          };
        }, [l, j, c]));
      let w = (a) => (b) => {
        ((v.current = !0), q(!1), m({ ...l, [a]: b.target.value }));
      };
      async function x() {
        let b = t ? new Date(t) : void 0,
          d = bh(l, j);
        if (!d.draft)
          return void o(
            'invalid-recipients' === d.problem
              ? `${a.recipientsInvalid} ${d.invalid.join(', ')}`
              : a.recipientsInvalid,
          );
        s(!0);
        try {
          let { submissionId: a } = await c.send(d.draft, l.identityId, b);
          ((v.current = !1),
            f(),
            g(() => {
              c.undo(a).then((a) => {
                a && i();
              });
            }));
        } catch {
          o(a.sendFailed);
        } finally {
          s(!1);
        }
      }
      let y = 'w-full rounded-lg border border-line bg-canvas px-3 py-2';
      return (0, e.jsxs)('section', {
        role: 'dialog',
        'aria-modal': 'false',
        'aria-labelledby': 'nm-compose-title',
        className:
          'nm-enter fixed right-6 bottom-0 flex w-[min(640px,calc(100vw-2rem))] flex-col gap-2 rounded-t-2xl border border-line bg-raised p-4 shadow-xl',
        onKeyDown: (a) => {
          ('Enter' === a.key && (a.ctrlKey || a.metaKey) && x(), 'Escape' === a.key && f());
        },
        children: [
          (0, e.jsx)('h2', {
            id: 'nm-compose-title',
            className: 'font-semibold',
            children: l.subject || a.compose,
          }),
          (0, e.jsxs)('form', {
            className: 'flex flex-col gap-2',
            onSubmit: (a) => {
              (a.preventDefault(), x());
            },
            children: [
              (0, e.jsxs)('label', {
                className: 'flex items-center gap-2',
                children: [
                  (0, e.jsx)('span', { className: 'w-12 text-muted', children: a.from }),
                  (0, e.jsx)('select', {
                    className: y,
                    value: l.identityId,
                    onChange: w('identityId'),
                    children: j.map((a) => (0, e.jsx)('option', { value: a.id, children: bf(a) }, a.id)),
                  }),
                ],
              }),
              ['to', 'cc', 'bcc'].map((b) =>
                (0, e.jsxs)(
                  'label',
                  {
                    className: 'flex items-center gap-2',
                    children: [
                      (0, e.jsx)('span', { className: 'w-12 text-muted', children: a[b] }),
                      (0, e.jsx)('input', {
                        className: y,
                        value: l[b],
                        onChange: w(b),
                        autoComplete: 'email',
                      }),
                    ],
                  },
                  b,
                ),
              ),
              (0, e.jsxs)('label', {
                className: 'flex items-center gap-2',
                children: [
                  (0, e.jsx)('span', { className: 'w-12 text-muted', children: a.subject }),
                  (0, e.jsx)('input', { className: y, value: l.subject, onChange: w('subject') }),
                ],
              }),
              (0, e.jsx)('textarea', {
                'aria-label': a.compose,
                className: `${y} min-h-60`,
                value: l.text,
                onChange: w('text'),
              }),
              n ? (0, e.jsx)('p', { role: 'alert', className: 'text-danger', children: n }) : null,
              (0, e.jsxs)('div', {
                className: 'flex items-center gap-2',
                children: [
                  (0, e.jsx)('button', {
                    type: 'submit',
                    disabled: r,
                    className:
                      'rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50',
                    children: t ? a.schedule : a.send,
                  }),
                  (0, e.jsxs)('label', {
                    className: 'flex items-center gap-2',
                    children: [
                      (0, e.jsx)('span', { className: 'text-muted', children: a.sendLater }),
                      (0, e.jsx)('input', {
                        type: 'datetime-local',
                        value: t,
                        className: 'rounded-lg border border-line bg-canvas px-2 py-1',
                        onChange: (a) => {
                          u(a.target.value);
                        },
                      }),
                    ],
                  }),
                  (0, e.jsx)('span', {
                    className: 'ml-auto text-muted',
                    role: 'status',
                    children: p ? a.draftSaved : '',
                  }),
                  (0, e.jsx)('button', {
                    type: 'button',
                    className: 'rounded-lg px-3 py-2 hover:bg-hover',
                    onClick: f,
                    children: a.discard,
                  }),
                ],
              }),
            ],
          }),
        ],
      });
    }
    function bu(a) {
      return `"${a.replace(/[\\"]/g, (a) => `\\${a}`)}"`;
    }
    let bv = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/,
      bw = '# nexus-rules ',
      bx = 'nexus-rules';
    function by(a, b, c) {
      return {
        ...a,
        actions: [
          'move' === b
            ? { type: 'move', folder: c }
            : 'forward' === b
              ? { type: 'forward', address: c }
              : { type: b },
        ],
      };
    }
    function bz(a) {
      return a?.type === 'move' ? a.folder : a?.type === 'forward' ? a.address : '';
    }
    function bA({ t: a, api: b, folders: c, onClose: d }) {
      let [f, g] = (0, h.useState)(null),
        [i, j] = (0, h.useState)(null),
        k = c[0]?.name ?? '';
      if (
        ((0, h.useEffect)(() => {
          b.sieveScript(bx).then((a) => {
            g(
              (function (a) {
                let b = a?.split('\n', 1)[0] ?? '';
                if (!b.startsWith(bw)) return [];
                try {
                  let a = JSON.parse(b.slice(bw.length));
                  return Array.isArray(a) ? a : [];
                } catch {
                  return [];
                }
              })(a?.content),
            );
          });
        }, [b]),
        !f)
      )
        return null;
      let l = (a, b) => {
        (g(f.map((c, d) => (d === a ? b : c))), j(null));
      };
      async function m(c) {
        let d = c.findIndex(
          (a) =>
            (function (a) {
              let b = [];
              for (let c of (a.value.trim() || b.push('empty-value'),
              0 === a.actions.length && b.push('no-actions'),
              a.actions))
                ('forward' !== c.type || bv.test(c.address.trim()) || b.push('invalid-forward'),
                  'move' !== c.type || c.folder.trim() || b.push('empty-folder'));
              return b;
            })(a).length > 0,
        );
        if (d >= 0) return void j(`${a.ruleInvalid} ${d + 1}`);
        try {
          (await b.saveSieveScript(
            bx,
            `${bw}${JSON.stringify(c)}
${(function (a) {
  let b = new Set(['fileinto', 'imap4flags']);
  a.some((a) => a.actions.some((a) => 'forward' === a.type)) && b.add('copy');
  let c = [`require [${[...b].sort().map(bu).join(', ')}];`];
  for (let b of a) {
    for (let a of (c.push(
      '',
      `# ${b.name.replace(/[\r\n]+/g, ' ')}`,
      `if ${(function (a) {
        let b = 'is' === a.match ? ':is' : ':contains';
        return 'subject' === a.field
          ? `header ${b} "subject" ${bu(a.value)}`
          : `address ${b} ${bu(a.field)} ${bu(a.value)}`;
      })(b)} {`,
    ),
    b.actions))
      c.push(
        `  ${(function (a) {
          switch (a.type) {
            case 'move':
              return `fileinto ${bu(a.folder)};`;
            case 'flag':
              return 'addflag "\\\\Flagged";';
            case 'read':
              return 'addflag "\\\\Seen";';
            case 'forward':
              return `redirect :copy ${bu(a.address)};`;
            case 'discard':
              return 'discard;';
          }
        })(a)}`,
      );
    (b.stop && c.push('  stop;'), c.push('}'));
  }
  return `${c.join('\n')}
`;
})(c)}`,
          ),
            j(a.saved));
        } catch (b) {
          j(`${a.saveFailed} ${b instanceof Error ? b.message : ''}`.trim());
        }
      }
      let n = 'rounded-lg border border-line bg-canvas px-2 py-1';
      return (0, e.jsxs)('section', {
        role: 'dialog',
        'aria-labelledby': 'nm-rules-title',
        className:
          'nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(720px,calc(100vw-2rem))] flex-col gap-3 overflow-y-auto rounded-2xl border border-line bg-raised p-5 shadow-xl',
        children: [
          (0, e.jsx)('h2', { id: 'nm-rules-title', className: 'text-lg font-semibold', children: a.rules }),
          0 === f.length ? (0, e.jsx)('p', { className: 'text-muted', children: a.noRules }) : null,
          (0, e.jsx)('ol', {
            className: 'flex flex-col gap-3',
            children: f.map((b, d) => {
              let h = b.actions[0],
                i = h?.type ?? 'move';
              return (0, e.jsxs)(
                'li',
                {
                  className: 'flex flex-wrap items-center gap-2 rounded-xl bg-surface p-3',
                  children: [
                    (0, e.jsx)('input', {
                      'aria-label': a.ruleName,
                      className: n,
                      placeholder: a.ruleName,
                      value: b.name,
                      onChange: (a) => {
                        l(d, { ...b, name: a.target.value });
                      },
                    }),
                    (0, e.jsxs)('select', {
                      'aria-label': a.ruleField,
                      className: n,
                      value: b.field,
                      onChange: (a) => {
                        l(d, { ...b, field: a.target.value });
                      },
                      children: [
                        (0, e.jsx)('option', { value: 'from', children: a.from }),
                        (0, e.jsx)('option', { value: 'to', children: a.to }),
                        (0, e.jsx)('option', { value: 'subject', children: a.subject }),
                      ],
                    }),
                    (0, e.jsxs)('select', {
                      'aria-label': a.ruleMatch,
                      className: n,
                      value: b.match,
                      onChange: (a) => {
                        l(d, { ...b, match: a.target.value });
                      },
                      children: [
                        (0, e.jsx)('option', { value: 'contains', children: a.contains }),
                        (0, e.jsx)('option', { value: 'is', children: a.equals }),
                      ],
                    }),
                    (0, e.jsx)('input', {
                      'aria-label': a.ruleValue,
                      className: n,
                      value: b.value,
                      onChange: (a) => {
                        l(d, { ...b, value: a.target.value });
                      },
                    }),
                    (0, e.jsxs)('select', {
                      'aria-label': a.ruleAction,
                      className: n,
                      value: i,
                      onChange: (a) => {
                        let c = a.target.value;
                        l(d, by(b, c, 'move' === c ? k : ''));
                      },
                      children: [
                        (0, e.jsx)('option', { value: 'move', children: a.moveTo }),
                        (0, e.jsx)('option', { value: 'flag', children: a.flag }),
                        (0, e.jsx)('option', { value: 'read', children: a.markRead }),
                        (0, e.jsx)('option', { value: 'forward', children: a.forward }),
                        (0, e.jsx)('option', { value: 'discard', children: a.delete }),
                      ],
                    }),
                    'move' === i
                      ? (0, e.jsx)('select', {
                          'aria-label': a.folders,
                          className: n,
                          value: bz(h),
                          onChange: (a) => {
                            l(d, by(b, 'move', a.target.value));
                          },
                          children: c.map((a) =>
                            (0, e.jsx)('option', { value: a.name, children: a.name }, a.id),
                          ),
                        })
                      : null,
                    'forward' === i
                      ? (0, e.jsx)('input', {
                          'aria-label': a.to,
                          className: n,
                          value: bz(h),
                          onChange: (a) => {
                            l(d, by(b, 'forward', a.target.value));
                          },
                        })
                      : null,
                    (0, e.jsxs)('label', {
                      className: 'flex items-center gap-1',
                      children: [
                        (0, e.jsx)('input', {
                          type: 'checkbox',
                          checked: b.stop,
                          onChange: (a) => {
                            l(d, { ...b, stop: a.target.checked });
                          },
                        }),
                        (0, e.jsx)('span', { children: a.stopRules }),
                      ],
                    }),
                    (0, e.jsx)('button', {
                      type: 'button',
                      className: 'text-danger',
                      onClick: () => {
                        g(f.filter((a, b) => b !== d));
                      },
                      children: a.delete,
                    }),
                  ],
                },
                d,
              );
            }),
          }),
          (0, e.jsx)('p', { role: 'status', className: 'text-muted', children: i }),
          (0, e.jsxs)('div', {
            className: 'flex gap-2',
            children: [
              (0, e.jsx)('button', {
                type: 'button',
                className: 'rounded-lg px-3 py-2 hover:bg-hover',
                onClick: () => {
                  g([
                    ...f,
                    {
                      name: '',
                      field: 'from',
                      match: 'contains',
                      value: '',
                      actions: [{ type: 'move', folder: k }],
                      stop: !1,
                    },
                  ]);
                },
                children: a.addRule,
              }),
              (0, e.jsx)('button', {
                type: 'button',
                className: 'rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent',
                onClick: () => void m(f),
                children: a.save,
              }),
              (0, e.jsx)('button', {
                type: 'button',
                className: 'rounded-lg px-3 py-2 hover:bg-hover',
                onClick: d,
                children: a.close,
              }),
            ],
          }),
        ],
      });
    }
    let bB = ['inbox', 'drafts', 'sent', 'archive', 'junk', 'trash'];
    function bC(a) {
      let b = a.role ? bB.indexOf(a.role) : -1;
      return -1 === b ? bB.length : b;
    }
    function bD({ t: a, mailboxes: b, current: c, onOpen: d, onCompose: f, onDrop: g }) {
      let h = [...b].sort(
        (a, b) => bC(a) - bC(b) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
      );
      return (0, e.jsxs)('nav', {
        className: 'flex min-h-0 flex-col gap-2 p-3 max-lg:hidden',
        'aria-label': a.folders,
        children: [
          (0, e.jsx)('button', {
            type: 'button',
            onClick: f,
            className: 'mb-2 rounded-xl bg-accent px-4 py-3 font-semibold text-on-accent',
            children: a.compose,
          }),
          (0, e.jsx)('ul', {
            className: 'flex flex-col gap-0.5 overflow-y-auto',
            children: h.map((a) =>
              (0, e.jsx)(
                'li',
                {
                  children: (0, e.jsxs)('button', {
                    type: 'button',
                    'aria-current': a.id === c ? 'page' : void 0,
                    className: `flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-hover ${a.id === c ? 'bg-selected font-semibold' : ''}`,
                    onClick: () => {
                      d(a.id);
                    },
                    onDragOver: (a) => {
                      a.dataTransfer.types.includes('application/x-nexus-emails') && a.preventDefault();
                    },
                    onDrop: (b) => {
                      b.preventDefault();
                      let c = JSON.parse(b.dataTransfer.getData('application/x-nexus-emails') || '[]');
                      Array.isArray(c) &&
                        g(
                          c.filter((a) => 'string' == typeof a),
                          a.id,
                        );
                    },
                    children: [
                      (0, e.jsx)('span', { className: 'truncate', children: a.name }),
                      a.unreadEmails > 0
                        ? (0, e.jsx)('span', { className: 'text-muted', children: a.unreadEmails })
                        : null,
                    ],
                  }),
                },
                a.id,
              ),
            ),
          }),
        ],
      });
    }
    let bE = ['light', 'dark', 'amoled', 'midnight'],
      bF = { light: 'themeLight', dark: 'themeDark', amoled: 'themeAmoled', midnight: 'themeMidnight' };
    function bG({ t: a }) {
      let [b, c] = (0, h.useState)('light');
      return (
        (0, h.useEffect)(() => {
          let a = document.documentElement.dataset.theme;
          bE.includes(a) && c(a);
        }, []),
        (0, e.jsxs)('label', {
          className: 'flex items-center gap-2',
          children: [
            (0, e.jsx)('span', { className: 'text-muted', children: a.theme }),
            (0, e.jsx)('select', {
              value: b,
              className: 'rounded-lg border border-line bg-surface px-2 py-1',
              onChange: (a) => {
                let b = a.target.value;
                c(b);
                document.documentElement.dataset.theme = b;
                try {
                  localStorage.setItem('nm-theme', b);
                } catch {}
              },
              children: bE.map((b) => (0, e.jsx)('option', { value: b, children: a[bF[b]] }, b)),
            }),
          ],
        })
      );
    }
    function bH(a) {
      if (!a) return '';
      let b = new Date(a),
        c = 6e4 * b.getTimezoneOffset();
      return new Date(b.getTime() - c).toISOString().slice(0, 16);
    }
    function bI(a) {
      return a ? new Date(a).toISOString().replace(/\.\d{3}Z$/, 'Z') : null;
    }
    function bJ({ t: a, api: b, onClose: c }) {
      let [d, f] = (0, h.useState)(null),
        [g, i] = (0, h.useState)(null);
      if (
        ((0, h.useEffect)(() => {
          b.vacation().then((a) => {
            f(
              a ?? {
                id: 'singleton',
                isEnabled: !1,
                fromDate: null,
                toDate: null,
                subject: null,
                textBody: null,
                htmlBody: null,
              },
            );
          });
        }, [b]),
        !d)
      )
        return null;
      let j = (a) => {
          (f({ ...d, ...a }), i(null));
        },
        k = 'w-full rounded-lg border border-line bg-canvas px-3 py-2';
      return (0, e.jsxs)('section', {
        role: 'dialog',
        'aria-labelledby': 'nm-vacation-title',
        className:
          'nm-enter fixed top-16 right-6 flex w-[min(480px,calc(100vw-2rem))] flex-col gap-3 rounded-2xl border border-line bg-raised p-5 shadow-xl',
        children: [
          (0, e.jsx)('h2', {
            id: 'nm-vacation-title',
            className: 'text-lg font-semibold',
            children: a.vacation,
          }),
          (0, e.jsxs)('label', {
            className: 'flex items-center gap-2',
            children: [
              (0, e.jsx)('input', {
                type: 'checkbox',
                checked: d.isEnabled,
                onChange: (a) => {
                  j({ isEnabled: a.target.checked });
                },
              }),
              (0, e.jsx)('span', { children: a.vacationOn }),
            ],
          }),
          (0, e.jsxs)('div', {
            className: 'flex gap-2',
            children: [
              (0, e.jsxs)('label', {
                className: 'flex flex-1 flex-col gap-1',
                children: [
                  (0, e.jsx)('span', { className: 'text-muted', children: a.vacationFrom }),
                  (0, e.jsx)('input', {
                    type: 'datetime-local',
                    className: k,
                    value: bH(d.fromDate),
                    onChange: (a) => {
                      j({ fromDate: bI(a.target.value) });
                    },
                  }),
                ],
              }),
              (0, e.jsxs)('label', {
                className: 'flex flex-1 flex-col gap-1',
                children: [
                  (0, e.jsx)('span', { className: 'text-muted', children: a.vacationTo }),
                  (0, e.jsx)('input', {
                    type: 'datetime-local',
                    className: k,
                    value: bH(d.toDate),
                    onChange: (a) => {
                      j({ toDate: bI(a.target.value) });
                    },
                  }),
                ],
              }),
            ],
          }),
          (0, e.jsxs)('label', {
            className: 'flex flex-col gap-1',
            children: [
              (0, e.jsx)('span', { className: 'text-muted', children: a.subject }),
              (0, e.jsx)('input', {
                className: k,
                value: d.subject ?? '',
                onChange: (a) => {
                  j({ subject: a.target.value || null });
                },
              }),
            ],
          }),
          (0, e.jsxs)('label', {
            className: 'flex flex-col gap-1',
            children: [
              (0, e.jsx)('span', { className: 'text-muted', children: a.vacationText }),
              (0, e.jsx)('textarea', {
                className: `${k} min-h-32`,
                value: d.textBody ?? '',
                onChange: (a) => {
                  j({ textBody: a.target.value || null });
                },
              }),
            ],
          }),
          (0, e.jsx)('p', { role: 'status', className: 'text-muted', children: g }),
          (0, e.jsxs)('div', {
            className: 'flex gap-2',
            children: [
              (0, e.jsx)('button', {
                type: 'button',
                className: 'rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent',
                onClick: () => {
                  b.setVacation({
                    isEnabled: d.isEnabled,
                    fromDate: d.fromDate,
                    toDate: d.toDate,
                    subject: d.subject,
                    textBody: d.textBody,
                    htmlBody: d.htmlBody,
                  })
                    .then(() => {
                      i(a.saved);
                    })
                    .catch(() => {
                      i(a.saveFailed);
                    });
                },
                children: a.save,
              }),
              (0, e.jsx)('button', {
                type: 'button',
                className: 'rounded-lg px-3 py-2 hover:bg-hover',
                onClick: c,
                children: a.close,
              }),
            ],
          }),
        ],
      });
    }
    async function bK() {
      let a = new J({
          sessionUrl: `${window.location.origin}/.well-known/jmap`,
          sameOrigin: !0,
          headers: { 'x-requested-with': 'nexus' },
        }),
        b = await N.open(a),
        c = await V.open(indexedDB, b.accountId),
        d = new bo(b, new Y(b, c));
      await d.start();
      let e = P(a, {
        types: ['Email', 'Mailbox', 'EmailSubmission'],
        onStateChange: (a) => {
          d.onStateChange(a);
        },
      }).catch(() => null);
      return {
        controller: d,
        api: b,
        stop: () => {
          e.then((a) => {
            a?.();
          });
        },
      };
    }
    let bL = () => () => void 0;
    a.s(
      [
        'MailApp',
        0,
        function ({ email: a, name: b, locale: c }) {
          let d = 'en' === c ? bq : bp,
            [f, g] = (0, h.useState)(null),
            [i, j] = (0, h.useState)(null),
            [k, l] = (0, h.useState)(null),
            [m, n] = (0, h.useState)(null),
            [o, p] = (0, h.useState)(!1),
            [q, r] = (0, h.useState)(!1);
          (0, h.useEffect)(() => {
            let a = null,
              b = !1;
            return (
              bK()
                .then((c) => {
                  b ? c.stop() : ((a = c), g(c));
                })
                .catch((a) => {
                  401 === a.status
                    ? window.location.assign('/auth/login')
                    : j(a instanceof Error ? a.message : String(a));
                }),
              () => {
                ((b = !0), a?.stop());
              }
            );
          }, []);
          let s = f?.controller,
            t = (0, h.useSyncExternalStore)(s?.subscribe ?? bL, s?.snapshot ?? (() => bl), () => bl),
            u = (0, h.useMemo)(() => new Date(), [t.ids]),
            v = (0, h.useMemo)(
              () => t.ids.map((a) => t.emails[a]).filter((a) => void 0 !== a),
              [t.ids, t.emails],
            ),
            w = (0, h.useMemo)(() => {
              let a = s?.mailbox('drafts'),
                b = s?.mailbox('sent');
              return f && a && b ? new bi(f.api, { drafts: a.id, sent: b.id }) : null;
            }, [f, s, t.mailboxes]),
            x = (0, h.useCallback)(() => (s ? s.identities() : Promise.resolve([])), [s]),
            y = (0, h.useCallback)(
              (a) => {
                !s ||
                  a.target instanceof HTMLInputElement ||
                  a.target instanceof HTMLTextAreaElement ||
                  ('c' === a.key
                    ? l({})
                    : 'e' === a.key
                      ? s.moveToRole('archive')
                      : '#' === a.key || 'Delete' === a.key
                        ? s.moveToRole('trash')
                        : 's' === a.key
                          ? s.toggleFlag()
                          : '/' === a.key &&
                            (a.preventDefault(), document.getElementById('nm-search')?.focus()));
              },
              [s],
            );
          if (
            ((0, h.useEffect)(
              () => (
                window.addEventListener('keydown', y),
                () => {
                  window.removeEventListener('keydown', y);
                }
              ),
              [y],
            ),
            i)
          )
            return (0, e.jsx)('main', {
              className: 'grid h-full place-items-center p-8 text-center',
              children: (0, e.jsxs)('p', { role: 'alert', children: [d.error, ': ', i] }),
            });
          let A = t.active ? t.emails[t.active] : void 0;
          return (0, e.jsxs)('div', {
            className:
              'grid h-full grid-cols-[260px_minmax(320px,420px)_1fr] bg-canvas max-lg:grid-cols-[1fr]',
            children: [
              (0, e.jsx)(bD, {
                t: d,
                mailboxes: t.mailboxes,
                current: t.mailboxId,
                onOpen: (a) => void s?.openMailbox(a),
                onCompose: () => {
                  l({});
                },
                onDrop: (a, b) => void s?.move(b, a),
              }),
              (0, e.jsxs)('section', {
                className: 'flex min-h-0 flex-col border-x border-line bg-surface',
                'aria-label': d.list,
                children: [
                  (0, e.jsxs)('form', {
                    role: 'search',
                    className: 'flex items-center gap-2 border-b border-line p-3',
                    onSubmit: (a) => {
                      a.preventDefault();
                      let b = new FormData(a.currentTarget).get('q');
                      s?.search('string' == typeof b ? b : '');
                    },
                    children: [
                      (0, e.jsx)('label', {
                        className: 'nm-sr-only',
                        htmlFor: 'nm-search',
                        children: d.search,
                      }),
                      (0, e.jsx)('input', {
                        id: 'nm-search',
                        name: 'q',
                        type: 'search',
                        placeholder: d.search,
                        title: d.searchHint,
                        className: 'w-full rounded-lg border border-line bg-canvas px-3 py-2 text-ink',
                      }),
                    ],
                  }),
                  t.online
                    ? null
                    : (0, e.jsx)('p', {
                        role: 'status',
                        className: 'bg-subtle px-3 py-2 text-muted',
                        children: d.offline,
                      }),
                  t.error
                    ? (0, e.jsxs)('p', {
                        role: 'alert',
                        className: 'px-3 py-2 text-danger',
                        children: [d.error, ': ', t.error],
                      })
                    : null,
                  (0, e.jsx)('div', {
                    className: 'min-h-0 flex-1',
                    children: (0, e.jsx)(z, {
                      messages: v,
                      selected: t.selected,
                      active: t.active,
                      now: u,
                      locale: 'en' === c ? 'en-US' : 'pl-PL',
                      labels: {
                        list: d.list,
                        noSubject: d.noSubject,
                        unread: d.unread,
                        flagged: d.flagged,
                        attachment: d.attachment,
                        empty: t.loading ? d.loading : d.empty,
                      },
                      onOpen: (a) => void s?.open(a),
                      onSelectionChange: (a) => s?.select(a),
                      onEndReached: () => void s?.loadMore(),
                      onDragStart: (a, b) => {
                        (b.dataTransfer.setData('application/x-nexus-emails', JSON.stringify(a)),
                          (b.dataTransfer.effectAllowed = 'move'));
                      },
                    }),
                  }),
                ],
              }),
              (0, e.jsxs)('main', {
                className: 'flex min-h-0 flex-col max-lg:hidden',
                children: [
                  (0, e.jsxs)('header', {
                    className:
                      'flex items-center justify-end gap-3 border-b border-line bg-surface px-4 py-2',
                    children: [
                      (0, e.jsx)('span', { className: 'text-muted', children: b || a }),
                      (0, e.jsx)('button', {
                        type: 'button',
                        className: 'rounded-lg px-3 py-1 hover:bg-hover',
                        onClick: () => {
                          r(!0);
                        },
                        children: d.rules,
                      }),
                      (0, e.jsx)('button', {
                        type: 'button',
                        className: 'rounded-lg px-3 py-1 hover:bg-hover',
                        onClick: () => {
                          p(!0);
                        },
                        children: d.vacation,
                      }),
                      (0, e.jsx)(bG, { t: d }),
                      (0, e.jsx)('form', {
                        action: '/auth/logout',
                        method: 'post',
                        onSubmit: (a) => {
                          (a.preventDefault(),
                            fetch('/auth/logout', {
                              method: 'POST',
                              headers: { 'x-requested-with': 'nexus' },
                            })
                              .then((a) => a.json())
                              .then((a) => {
                                window.location.assign(a.location);
                              }));
                        },
                        children: (0, e.jsx)('button', {
                          type: 'submit',
                          className: 'rounded-lg px-3 py-1 text-accent hover:bg-hover',
                          children: d.signOut,
                        }),
                      }),
                    ],
                  }),
                  A && f
                    ? (0, e.jsx)(bs, {
                        t: d,
                        email: A,
                        api: f.api,
                        onArchive: () => void s?.moveToRole('archive', [A.id]),
                        onDelete: () => void s?.moveToRole('trash', [A.id]),
                        onSpam: () => void s?.moveToRole('junk', [A.id]),
                        onFlag: () => void s?.toggleFlag([A.id]),
                        onUnread: () => void s?.setKeyword([A.id], '$seen', !1),
                        onReply: (b, c) => {
                          l({ replyTo: b, all: c, own: [a] });
                        },
                        onForward: (a) => {
                          l({ forward: a });
                        },
                      })
                    : (0, e.jsx)('p', {
                        className: 'grid flex-1 place-items-center text-muted',
                        children: d.noMessageSelected,
                      }),
                ],
              }),
              k && w && s
                ? (0, e.jsx)(bt, {
                    t: d,
                    seed: k,
                    composer: w,
                    identities: x,
                    onClose: () => {
                      l(null);
                    },
                    onSent: (a) => {
                      n({ text: d.sent, undo: a });
                    },
                    onUndone: () => {
                      n({ text: d.undone });
                    },
                  })
                : null,
              q && f
                ? (0, e.jsx)(bA, {
                    t: d,
                    api: f.api,
                    folders: t.mailboxes,
                    onClose: () => {
                      r(!1);
                    },
                  })
                : null,
              o && f
                ? (0, e.jsx)(bJ, {
                    t: d,
                    api: f.api,
                    onClose: () => {
                      p(!1);
                    },
                  })
                : null,
              m
                ? (0, e.jsxs)('div', {
                    role: 'status',
                    className:
                      'nm-enter fixed bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-4 rounded-xl bg-raised px-5 py-3 shadow-lg',
                    children: [
                      (0, e.jsx)('span', { children: m.text }),
                      m.undo
                        ? (0, e.jsx)('button', {
                            type: 'button',
                            className: 'font-semibold text-accent',
                            onClick: m.undo,
                            children: d.undo,
                          })
                        : null,
                      (0, e.jsx)('button', {
                        type: 'button',
                        'aria-label': '×',
                        onClick: () => {
                          n(null);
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
      79620,
    );
  },
];

//# sourceMappingURL=apps_web_src_components_mail-app_tsx_14-n618._.js.map
