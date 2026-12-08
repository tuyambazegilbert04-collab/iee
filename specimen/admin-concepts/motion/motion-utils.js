/*
 * Master Administration Motion System v1.0 — reusable utilities.
 *
 * Engine: GSAP Core 3.15.1 (+ Flip for moving indicators only).
 * Rules:
 *   - transform + opacity only; no layout-affecting tweens.
 *   - every helper degrades to an instant state change when GSAP is missing,
 *     and to short opacity-only changes under prefers-reduced-motion.
 *   - helpers finish or kill the previous tween on the same element before
 *     starting a new one, so rapid repeated input never stacks animations.
 *
 * Exposed as window.AdminMotion.
 */
(function (global) {
  'use strict';

  var gsap = global.gsap || null;
  var Flip = global.Flip || null;
  if (gsap && Flip) gsap.registerPlugin(Flip);

  var tokens = {
    micro: 0.18,
    nav: 0.26,
    content: 0.32,
    contentOut: 0.2,
    reducedFade: 0.12,
    entrance: 0.6,
    stagger: 0.05,
    rowStagger: 0.04,
    shift: 12,
    shiftSm: 8,
    ease: 'power2.out',
    easeIn: 'power2.in',
    easeInOut: 'power1.inOut'
  };

  var reducedQuery = global.matchMedia('(prefers-reduced-motion: reduce)');
  var CLEAR = 'opacity,visibility,transform';

  function hasGsap() { return !!gsap; }
  function reduced() { return reducedQuery.matches; }
  /** Full motion: GSAP present and the user has not asked for reduced motion. */
  function full() { return !!gsap && !reducedQuery.matches; }

  function toArray(targets) {
    if (!targets) return [];
    if (typeof targets === 'string') return Array.prototype.slice.call(document.querySelectorAll(targets));
    if (targets.length !== undefined && !targets.nodeType) return Array.prototype.slice.call(targets);
    return [targets];
  }

  /** Fade + rise in. Returns a tween (or null when motion is off). */
  function reveal(targets, opts) {
    opts = opts || {};
    var els = toArray(targets);
    if (!els.length) return null;
    if (!full()) {
      if (gsap) gsap.set(els, { clearProps: CLEAR });
      return null;
    }
    var from = { opacity: 0 };
    if (opts.x) from.x = opts.x; else from.y = opts.y === undefined ? tokens.shift : opts.y;
    return gsap.fromTo(els, from, {
      opacity: 1, x: 0, y: 0,
      duration: opts.duration || tokens.content,
      ease: opts.ease || tokens.ease,
      stagger: opts.stagger || 0,
      clearProps: CLEAR
    });
  }

  /** Draw SVG hairlines that use pathLength="1". */
  function draw(targets, opts) {
    opts = opts || {};
    var els = toArray(targets);
    if (!els.length || !full()) return null;
    return gsap.fromTo(els, { strokeDashoffset: 1 }, {
      strokeDashoffset: 0,
      duration: opts.duration || 0.42,
      ease: opts.ease || tokens.ease,
      clearProps: 'strokeDashoffset'
    });
  }

  /** Grow a meter fill from 0 to its declared --fraction (scaleX, no layout). */
  function meter(el, opts) {
    opts = opts || {};
    var fill = el && el.querySelector('.m-meter__fill');
    if (!fill || !full()) return null;
    var fraction = parseFloat(getComputedStyle(el).getPropertyValue('--fraction')) || 0;
    return gsap.fromTo(fill, { scaleX: 0 }, {
      scaleX: fraction,
      duration: opts.duration || 0.45,
      ease: tokens.ease,
      clearProps: 'transform'
    });
  }

  /**
   * Count up a verified number already printed in the element.
   * The visible digits are aria-hidden; assistive tech reads a static copy.
   */
  function countUp(el, opts) {
    opts = opts || {};
    if (!el || !full()) return null;
    var target = parseInt(el.getAttribute('data-count'), 10);
    if (!isFinite(target) || target < (opts.minimum || 10)) return null;
    var state = { value: 0 };
    el.textContent = '0';
    return gsap.to(state, {
      value: target,
      duration: opts.duration || 0.45,
      ease: 'power1.out',
      onUpdate: function () { el.textContent = String(Math.round(state.value)); },
      onComplete: function () { el.textContent = String(target); },
      onInterrupt: function () { el.textContent = String(target); }
    });
  }

  /**
   * Crossfade between two sibling panels that share a grid cell.
   * Previous transition is completed instantly before the next starts.
   */
  function crossfade(outEl, inEl, opts) {
    opts = opts || {};
    if (opts.previous) opts.previous.progress(1);
    if (outEl === inEl) return null;
    if (!gsap) {
      if (outEl) outEl.hidden = true;
      inEl.hidden = false;
      return null;
    }
    var rm = reduced();
    inEl.hidden = false;
    var tl = gsap.timeline({
      onComplete: function () {
        if (outEl) {
          outEl.hidden = true;
          gsap.set(outEl, { clearProps: CLEAR });
        }
        gsap.set(inEl, { clearProps: CLEAR });
      }
    });
    if (outEl) {
      tl.to(outEl, { opacity: 0, duration: rm ? tokens.reducedFade : tokens.contentOut, ease: tokens.easeIn }, 0);
    }
    tl.fromTo(inEl,
      { opacity: 0, y: rm ? 0 : tokens.shiftSm },
      { opacity: 1, y: 0, duration: rm ? tokens.reducedFade : tokens.content, ease: tokens.ease },
      outEl ? (rm ? 0 : 0.08) : 0);
    return tl;
  }

  /**
   * Move a single indicator element into a new parent with GSAP Flip.
   * Justified use of Flip: the indicator lives in normal flow inside the
   * active item, so geometry stays correct on resize without JS measuring.
   */
  function flipMove(indicator, newParent, opts) {
    opts = opts || {};
    if (!indicator || !newParent || indicator.parentNode === newParent) return null;
    if (!gsap || !Flip || reduced()) {
      newParent.appendChild(indicator);
      return null;
    }
    var state = Flip.getState(indicator);
    if (opts.previous) opts.previous.kill();
    newParent.appendChild(indicator);
    return Flip.from(state, {
      duration: opts.duration || tokens.nav,
      ease: tokens.easeInOut,
      absolute: true
    });
  }

  /** Reveal children of containers once they enter the viewport. */
  function revealOnView(containers, opts) {
    opts = opts || {};
    var list = toArray(containers);
    if (!list.length) return;
    if (!full() || !('IntersectionObserver' in global)) {
      list.forEach(function (c) { if (gsap) gsap.set(c.children, { clearProps: CLEAR }); });
      return;
    }
    list.forEach(function (c) { gsap.set(c.children, { opacity: 0 }); });

    function run(container) {
      if (container.__revealed) return;
      container.__revealed = true;
      reveal(container.children, { y: 6, duration: 0.3, stagger: tokens.rowStagger });
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          run(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px' });

    list.forEach(function (c) {
      io.observe(c);
      // Keyboard or find-in-page landing inside a row reveals it immediately.
      c.addEventListener('focusin', function () { run(c); io.unobserve(c); });
    });
  }

  /** Accessible modal (native <dialog>) with entrance and exit motion. */
  function bindDialog(dialog) {
    var panel = dialog.querySelector('.m-dialog__panel') || dialog;
    var returnFocus = null;
    var closing = false;

    function open(trigger) {
      if (dialog.open && !closing) return;
      if (gsap) gsap.killTweensOf(panel);
      if (!dialog.open) {
        returnFocus = trigger || document.activeElement;
        dialog.showModal();
      }
      closing = false;
      // next frame so the backdrop transition runs from opacity 0
      requestAnimationFrame(function () { dialog.classList.add('is-visible'); });
      if (gsap) {
        var rm = reduced();
        gsap.fromTo(panel,
          { opacity: 0, y: rm ? 0 : tokens.shift, scale: rm ? 1 : 0.985 },
          { opacity: 1, y: 0, scale: 1, duration: rm ? tokens.reducedFade : tokens.content, ease: tokens.ease, clearProps: CLEAR });
      }
      var auto = dialog.querySelector('[autofocus]');
      if (auto) auto.focus();
    }

    function finish() {
      closing = false;
      dialog.close();
      if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
    }

    function close() {
      if (!dialog.open || closing) return;
      closing = true;
      dialog.classList.remove('is-visible');
      if (!gsap) { finish(); return; }
      gsap.killTweensOf(panel);
      var rm = reduced();
      var fallback = global.setTimeout(function () {
        if (closing) finish();
      }, rm ? 180 : 420);
      gsap.to(panel, {
        opacity: 0,
        y: rm ? 0 : tokens.shiftSm,
        duration: rm ? tokens.reducedFade : tokens.contentOut,
        ease: tokens.easeIn,
        onComplete: function () {
          global.clearTimeout(fallback);
          gsap.set(panel, { clearProps: CLEAR });
          finish();
        }
      });
    }

    dialog.addEventListener('cancel', function (event) { event.preventDefault(); close(); });
    dialog.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    });
    dialog.addEventListener('click', function (event) { if (event.target === dialog) close(); });
    dialog.querySelectorAll('[data-dialog-close]').forEach(function (btn) {
      btn.addEventListener('click', close);
    });

    return { open: open, close: close, element: dialog };
  }

  /** Switch interface state blocks ([data-state]) inside a .m-states container. */
  function stateSwitcher(container) {
    var current = container.querySelector('[data-state]:not([hidden])');
    var previous = null;
    return function show(name) {
      var next = container.querySelector('[data-state="' + name + '"]');
      if (!next || next === current) return;
      previous = crossfade(current, next, { previous: previous });
      current = next;
    };
  }

  /** Finish every running tween instantly (used when reduced motion is switched on). */
  function settleAll() {
    if (!gsap) return;
    gsap.globalTimeline.getChildren(true, true, false).forEach(function (t) { t.progress(1); });
  }

  /** Count of active GSAP animations (verification aid). */
  function activeCount() {
    if (!gsap) return 0;
    return gsap.globalTimeline.getChildren(true, true, true).filter(function (t) { return t.isActive(); }).length;
  }

  reducedQuery.addEventListener('change', function () { if (reduced()) settleAll(); });

  global.AdminMotion = {
    version: '1.0.0',
    tokens: tokens,
    hasGsap: hasGsap,
    reduced: reduced,
    full: full,
    reveal: reveal,
    draw: draw,
    meter: meter,
    countUp: countUp,
    crossfade: crossfade,
    flipMove: flipMove,
    revealOnView: revealOnView,
    bindDialog: bindDialog,
    stateSwitcher: stateSwitcher,
    settleAll: settleAll,
    activeCount: activeCount
  };
})(window);
