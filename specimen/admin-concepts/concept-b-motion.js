/*
 * Concept B · Motion v1.0 — page wiring.
 * Behaviour works without GSAP (instant changes). Motion is layered via AdminMotion.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var M = window.AdminMotion;
  var gsap = window.gsap || null;
  var T = M ? M.tokens : null;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  /* ------------------------------------------------------------------
     1. Coordinated entrance (≈600ms total) + 5/6 staggered statistics,
        count-up, meters, connector drawing
     ------------------------------------------------------------------ */
  function entrance() {
    var enterEls = $$('[data-enter]');
    if (!M || !M.full()) {
      root.classList.remove('js-motion');
      return;
    }
    // Hold inline start state, then lift the CSS gate (no flash, no layout shift).
    gsap.set(enterEls, { opacity: 0 });
    root.classList.remove('js-motion');

    var tl = gsap.timeline({ defaults: { ease: T.ease } });
    var rail = $('.b-rail');
    // The rail only joins the entrance when it is a persistent column; as an
    // off-canvas drawer its own transform must not be touched.
    if (window.matchMedia('(min-width: 1024px)').matches) {
      tl.add(M.reveal(rail, { x: -T.shiftSm, duration: 0.4 }), 0);
    } else {
      gsap.set(rail, { clearProps: 'opacity' });
    }
    tl.add(M.reveal(['.b-crumbs', '.b-title', '.b-lede', '.b-search'].map(function (s) { return $(s); }),
      { duration: 0.42, stagger: T.stagger }), 0.04);
    tl.add(M.reveal($$('.b-tasks [data-enter]'), { y: T.shiftSm, duration: 0.36, stagger: 0.04 }), 0.1);

    var rule = $('.b-metrics__rule');
    tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.45, clearProps: 'transform' }, 0.12);
    tl.add(M.reveal($$('.b-metrics [data-enter]'), { y: T.shiftSm, duration: 0.38, stagger: 0.04 }), 0.14);
    $$('.m-count').forEach(function (el) {
      var tw = M.countUp(el, { duration: 0.45 });
      if (tw) tl.add(tw, 0.18);
    });
    var metricMeter = M.meter($('.b-metrics .m-meter'));
    if (metricMeter) tl.add(metricMeter, 0.2);

    tl.add(M.reveal($('.b-paths__prompt'), { y: T.shiftSm, duration: 0.36 }), 0.2);
    tl.add(M.reveal($('.b-paths__tabs'), { y: T.shiftSm, duration: 0.36 }), 0.24);
    var run = M.draw('.b-connector__run line', { duration: 0.34 });
    if (run) tl.add(run, 0.22);
    var rise = M.draw('.b-connector__rise line', { duration: 0.12 });
    if (rise) tl.add(rise, 0.52);
    tl.add(M.reveal($('.b-paths__panels'), { y: T.shiftSm, duration: 0.38 }), 0.26);
  }

  /* ------------------------------------------------------------------
     2/3. Sidebar active indicator (Flip) + hover (CSS)
     ------------------------------------------------------------------ */
  function hubs() {
    var list = $('#b-hubs');
    if (!list) return;
    var indicator = document.createElement('span');
    indicator.className = 'b-hubs__indicator';
    indicator.setAttribute('aria-hidden', 'true');
    var current = $('a[aria-current="page"]', list);
    current.parentNode.insertBefore(indicator, current);
    list.classList.add('has-indicator');
    var flip = null;

    $$('a', list).forEach(function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault(); // specimen: hubs are not routed yet
        if (link === current) return;
        current.removeAttribute('aria-current');
        link.setAttribute('aria-current', 'page');
        current = link;
        flip = M ? M.flipMove(indicator, link.parentNode, { previous: flip }) : null;
        if (!M) link.parentNode.insertBefore(indicator, link);
      });
    });
  }

  /* ------------------------------------------------------------------
     9/10/8. Attention selector: tablist, sliding selection, panel
             crossfade, connector re-draw
     ------------------------------------------------------------------ */
  function attention() {
    var list = $('.b-paths__tabs');
    var wrap = $('.b-paths__panels');
    if (!list || !wrap) return;
    var tabs = $$('[role="tab"]', list);
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
    var active = tabs.findIndex(function (t) { return t.getAttribute('aria-selected') === 'true'; });
    panels.forEach(function (p, i) { p.hidden = i !== active; });
    wrap.classList.add('is-ready');

    var indicator = document.createElement('span');
    indicator.className = 'b-tabs__indicator';
    indicator.setAttribute('aria-hidden', 'true');
    tabs[active].appendChild(indicator);
    list.classList.add('has-indicator');

    var fade = null;
    var flip = null;
    var redraw = null;

    function select(index, focus) {
      if (focus) tabs[index].focus();
      if (index === active) return;
      var prev = active;
      active = index;
      tabs.forEach(function (t, i) {
        t.setAttribute('aria-selected', String(i === index));
        t.tabIndex = i === index ? 0 : -1;
      });
      if (M) {
        flip = M.flipMove(indicator, tabs[index], { previous: flip });
        fade = M.crossfade(panels[prev], panels[index], { previous: fade });
        if (redraw) redraw.progress(1);
        redraw = M.draw('.b-connector__rise line', { duration: 0.18 });
        if (panels[index].querySelector('.m-meter')) M.meter(panels[index].querySelector('.m-meter'), { duration: 0.4 });
      } else {
        tabs[index].appendChild(indicator);
        panels[prev].hidden = true;
        panels[index].hidden = false;
      }
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(i, false); });
      tab.addEventListener('keydown', function (event) {
        var next = null;
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (i + 1) % tabs.length;
        if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        if (next !== null) { event.preventDefault(); select(next, true); }
      });
    });
  }

  /* ------------------------------------------------------------------
     12. Mobile / tablet drawer (CSS transitions, focus management, inert)
     ------------------------------------------------------------------ */
  function drawer() {
    var toggle = $('[data-drawer-toggle]');
    var rail = $('#b-rail');
    var main = $('#main');
    if (!toggle || !rail) return;
    var mq = window.matchMedia('(max-width: 1023px)');

    function setOpen(open, returnFocus) {
      toggle.setAttribute('aria-expanded', String(open));
      rail.classList.toggle('is-open', open);
      document.body.classList.toggle('nav-open', open);
      main.inert = open;
      if (open) {
        rail.setAttribute('role', 'dialog');
        rail.setAttribute('aria-modal', 'true');
        var first = $('.b-rail__close', rail);
        if (first) first.focus();
      } else {
        rail.removeAttribute('role');
        rail.removeAttribute('aria-modal');
        if (returnFocus) toggle.focus();
      }
    }

    toggle.addEventListener('click', function () { setOpen(toggle.getAttribute('aria-expanded') !== 'true', false); });
    $$('[data-drawer-close]').forEach(function (el) {
      el.addEventListener('click', function () { setOpen(false, true); });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && rail.classList.contains('is-open')) setOpen(false, true);
      // Keep Tab focus inside the open drawer
      if (event.key === 'Tab' && rail.classList.contains('is-open')) {
        var focusables = $$('a[href], button:not([disabled])', rail).filter(function (el) { return el.offsetParent !== null; });
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    mq.addEventListener('change', function (e) { if (!e.matches) setOpen(false, false); });
  }

  /* ------------------------------------------------------------------
     13/15. Dialogs + interface state transitions
     ------------------------------------------------------------------ */
  function dialogs() {
    if (!M) {
      // Minimal fallback without the motion utilities: native modal behaviour.
      $$('[data-dialog-open]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var d = document.getElementById(btn.getAttribute('data-dialog-open'));
          if (d && !d.open) d.showModal();
        });
      });
      $$('[data-dialog-close]').forEach(function (btn) {
        btn.addEventListener('click', function () { btn.closest('dialog').close(); });
      });
      return;
    }
    var registry = {};
    $$('dialog.m-dialog').forEach(function (d) { registry[d.id] = M.bindDialog(d); });
    $$('[data-dialog-open]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var d = registry[btn.getAttribute('data-dialog-open')];
        if (d) d.open(btn);
      });
    });

    var stage = $('#m-state-stage');
    if (stage) {
      var show = M.stateSwitcher(stage);
      var pressers = $$('.m-segmented [data-show-state]');
      $$('[data-show-state]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var name = btn.getAttribute('data-show-state');
          show(name);
          pressers.forEach(function (p) { p.setAttribute('aria-pressed', String(p.getAttribute('data-show-state') === name)); });
        });
      });
    }
  }

  /* 11. Table and activity rows */
  function rows() {
    if (M) M.revealOnView('[data-reveal]');
    else root.classList.remove('js-motion');
  }

  function pill() {
    var p = $('.concept-pill');
    var hide = p && $('[data-pill-hide]', p);
    if (hide) hide.addEventListener('click', function () { p.hidden = true; });
  }

  entrance();
  rows();
  hubs();
  attention();
  drawer();
  dialogs();
  pill();
  window.__adminMotionStarted = true;
})();
