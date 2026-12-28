/*
 * Phase 5.3C.1 — Batch 01 Shared Interactions & GSAP Motion Wiring
 * Consumes window.AdminMotion (GSAP Core 3.15.1 + Flip 3.15.1) from ../admin-concepts/motion/motion-utils.js.
 * Degrades cleanly to instant native behavior under prefers-reduced-motion or when JS/GSAP is absent.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var M = window.AdminMotion || null;
  var gsap = window.gsap || null;
  var T = M ? M.tokens : { shift: 12, shiftSm: 8, stagger: 0.05, ease: 'power2.out' };

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  /* 1. Coordinated Concept B Page Entrance */
  function entrance() {
    var enterEls = $$('[data-enter]');
    if (!M || !M.full() || !enterEls.length) {
      root.classList.remove('js-motion');
      return;
    }
    gsap.set(enterEls, { opacity: 0 });
    root.classList.remove('js-motion');

    var tl = gsap.timeline({ defaults: { ease: T.ease } });
    var rail = $('.b-rail');
    if (rail) {
      if (window.matchMedia('(min-width: 1024px)').matches) {
        tl.add(M.reveal(rail, { x: -T.shiftSm, duration: 0.4 }), 0);
      } else {
        gsap.set(rail, { clearProps: 'opacity' });
      }
    }

    var headerTargets = enterEls.filter(function (el) { return el !== rail && el.closest('.b-header, .c1-subnav'); });
    if (headerTargets.length) {
      tl.add(M.reveal(headerTargets, { y: T.shiftSm, duration: 0.38, stagger: 0.04 }), 0.04);
    }

    var rule = $('.b-metrics__rule');
    if (rule) {
      tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.45, clearProps: 'transform' }, 0.12);
    }

    var metricTargets = $$('.b-metrics [data-enter]');
    if (metricTargets.length) {
      tl.add(M.reveal(metricTargets, { y: T.shiftSm, duration: 0.36, stagger: 0.04 }), 0.14);
    }

    $$('.m-count').forEach(function (el) {
      var tw = M.countUp(el, { duration: 0.45 });
      if (tw) tl.add(tw, 0.18);
    });

    $$('.m-meter').forEach(function (el) {
      var m = M.meter(el, { duration: 0.45 });
      if (m) tl.add(m, 0.2);
    });

    var bodyTargets = enterEls.filter(function (el) {
      return el !== rail && !el.closest('.b-header, .c1-subnav, .b-metrics');
    });
    if (bodyTargets.length) {
      tl.add(M.reveal(bodyTargets, { y: T.shiftSm, duration: 0.36, stagger: 0.04 }), 0.2);
    }
  }

  /* 2. Sidebar Active-Indicator Flip */
  function hubs() {
    var list = $('#b-hubs');
    if (!list) return;
    var current = $('a[aria-current="page"]', list);
    if (!current) return;
    var indicator = document.createElement('span');
    indicator.className = 'b-hubs__indicator';
    indicator.setAttribute('aria-hidden', 'true');
    current.parentNode.insertBefore(indicator, current);
    list.classList.add('has-indicator');
    var flip = null;

    $$('a[data-hub-demo]', list).forEach(function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        if (link === current) return;
        current.removeAttribute('aria-current');
        link.setAttribute('aria-current', 'page');
        current = link;
        flip = M ? M.flipMove(indicator, link.parentNode, { previous: flip }) : null;
        if (!M) link.parentNode.insertBefore(indicator, link);
      });
    });
  }

  /* 3. Tablet / Mobile Modal Navigation Drawer */
  function drawer() {
    var toggle = $('[data-drawer-toggle]');
    var rail = $('#b-rail');
    var main = $('#main');
    if (!toggle || !rail || !main) return;
    var mq = window.matchMedia('(max-width: 1023px)');

    function setOpen(open, returnFocus) {
      toggle.setAttribute('aria-expanded', String(open));
      rail.classList.toggle('is-open', open);
      document.body.classList.toggle('nav-open', open);
      main.inert = open;
      if (open) {
        rail.setAttribute('role', 'dialog');
        rail.setAttribute('aria-modal', 'true');
        var first = $('.b-rail__close', rail) || $('a, button', rail);
        if (first) first.focus();
      } else {
        rail.removeAttribute('role');
        rail.removeAttribute('aria-modal');
        if (returnFocus) toggle.focus();
      }
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true', false);
    });
    $$('[data-drawer-close]').forEach(function (el) {
      el.addEventListener('click', function () { setOpen(false, true); });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && rail.classList.contains('is-open')) {
        setOpen(false, true);
      }
      if (event.key === 'Tab' && rail.classList.contains('is-open')) {
        var focusables = $$('a[href], button:not([disabled])', rail).filter(function (el) {
          return el.offsetParent !== null;
        });
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
    mq.addEventListener('change', function (e) { if (!e.matches) setOpen(false, false); });
  }

  /* 4. WAI-ARIA Tablists with GSAP Flip Active Underline + Panel Crossfade */
  function tablists() {
    $$('[data-c1-tablist]').forEach(function (list) {
      var tabs = $$('[role="tab"]', list);
      if (!tabs.length) return;
      var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
      var active = tabs.findIndex(function (t) { return t.getAttribute('aria-selected') === 'true'; });
      if (active < 0) active = 0;

      var indicator = document.createElement('span');
      indicator.className = 'c1-tabs__indicator';
      indicator.setAttribute('aria-hidden', 'true');
      tabs[active].appendChild(indicator);
      list.classList.add('has-indicator');

      var flip = null;
      var fade = null;

      function select(index, focus) {
        if (focus) tabs[index].focus();
        if (index === active) return;
        var prev = active;
        active = index;
        tabs.forEach(function (t, i) {
          t.setAttribute('aria-selected', String(i === index));
          t.tabIndex = i === index ? 0 : -1;
        });
        if (M && panels[prev] && panels[index]) {
          flip = M.flipMove(indicator, tabs[index], { previous: flip });
          if (fade) fade.kill();
          panels[prev].hidden = true;
          panels[index].hidden = false;
          fade = M.reveal(panels[index], { y: 6, duration: 0.26 });
        } else {
          tabs[index].appendChild(indicator);
          if (panels[prev]) panels[prev].hidden = true;
          if (panels[index]) panels[index].hidden = false;
        }
      }

      tabs.forEach(function (tab, i) {
        tab.addEventListener('click', function () { select(i, false); });
        tab.addEventListener('keydown', function (event) {
          var next = null;
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (i + 1) % tabs.length;
          if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (i - 1 + tabs.length) % tabs.length;
          if (event.key === 'Home') next = 0;
          if (event.key === 'End') next = tabs.length - 1;
          if (next !== null) {
            event.preventDefault();
            select(next, true);
          }
        });
      });
    });
  }

  /* 5. Native Modal & Slide-Over Dialogs */
  var dialogRegistry = {};
  function dialogs() {
    $$('dialog.m-dialog').forEach(function (d) {
      if (M) {
        dialogRegistry[d.id] = M.bindDialog(d);
      } else {
        dialogRegistry[d.id] = {
          open: function () { if (!d.open) d.showModal(); },
          close: function () { if (d.open) d.close(); },
          element: d
        };
        $$('[data-dialog-close]', d).forEach(function (b) {
          b.addEventListener('click', function () { d.close(); });
        });
      }
    });

    document.addEventListener('click', function (event) {
      var opener = event.target.closest('[data-dialog-open]');
      if (!opener) return;
      var targetId = opener.getAttribute('data-dialog-open');
      // Close parent <details> action menu cleanly before opening modal
      var parentMenu = opener.closest('details.c1-menu');
      if (parentMenu) parentMenu.open = false;
      var reg = dialogRegistry[targetId];
      if (reg) reg.open(opener);
    });
  }

  /* 6. ActionMenu (<details class="c1-menu">): outside-click & Escape dismissal */
  function menus() {
    document.addEventListener('click', function (event) {
      $$('details.c1-menu[open]').forEach(function (menu) {
        if (!menu.contains(event.target)) menu.open = false;
      });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        $$('details.c1-menu[open]').forEach(function (menu) {
          var summary = $('summary', menu);
          menu.open = false;
          if (summary && menu.contains(document.activeElement)) summary.focus();
        });
      }
    });
  }

  /* 7. Mobile Filter Disclosure & Dismissible Toasts */
  function filtersAndToasts() {
    $$('[data-filter-toggle]').forEach(function (btn) {
      var shell = btn.closest('.c1-filter-shell');
      if (!shell) return;
      btn.addEventListener('click', function () {
        var expanded = shell.classList.toggle('is-expanded');
        btn.setAttribute('aria-expanded', String(expanded));
      });
    });

    document.addEventListener('click', function (event) {
      var closeBtn = event.target.closest('[data-toast-close]');
      if (closeBtn) {
        var toast = closeBtn.closest('.c1-toast');
        if (toast) toast.hidden = true;
      }
      var errLink = event.target.closest('.c1-error-summary a[href^="#"]');
      if (errLink) {
        var field = document.getElementById(errLink.getAttribute('href').slice(1));
        if (field) {
          event.preventDefault();
          field.focus();
        }
      }
    });
  }

  /* 8. Screen-Level View Mode Switcher (Populated / Errors / MFA Required / Restricted / Empty-Unconfigured) */
  function viewModes() {
    var modeButtons = $$('[data-view-mode]');
    if (!modeButtons.length) return;

    function applyMode(mode, focusTarget) {
      modeButtons.forEach(function (btn) {
        var active = btn.getAttribute('data-view-mode') === mode;
        btn.setAttribute('aria-pressed', String(active));
      });
      $$('[data-when-mode]').forEach(function (block) {
        var allowed = block.getAttribute('data-when-mode').split(/\s+/);
        var show = allowed.indexOf(mode) !== -1;
        block.hidden = !show;
      });
      // Update rail MFA pill visual state when demonstrating aal1 vs aal2
      var aalBadge = $('#c1-rail-aal');
      if (aalBadge) {
        if (mode === 'mfa') {
          aalBadge.textContent = 'MFA pending (aal1)';
          aalBadge.classList.add('c1-aal-tag--aal1');
        } else {
          aalBadge.textContent = 'MFA verified (aal2)';
          aalBadge.classList.remove('c1-aal-tag--aal1');
        }
      }
      if (mode === 'errors') {
        var summary = $('[data-when-mode~="errors"].c1-error-summary, [data-when-mode~="errors"] .c1-error-summary');
        if (summary && focusTarget) summary.focus();
      }
      if (M && M.full()) {
        var visibleBlocks = $$('[data-when-mode]').filter(function (b) { return !b.hidden; });
        M.reveal(visibleBlocks, { y: 6, duration: 0.24 });
      }
    }

    modeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyMode(btn.getAttribute('data-view-mode'), true);
      });
    });

    // Support ?mode=... query string for deterministic Chromium verification screenshots
    var params = new URLSearchParams(window.location.search);
    var initialMode = params.get('mode');
    if (initialMode) applyMode(initialMode, false);
    var openDialog = params.get('dialog');
    if (openDialog && dialogRegistry[openDialog]) {
      window.setTimeout(function () { dialogRegistry[openDialog].open(); }, 60);
    }
  }

  /* 9. Dismissible Specimen Pill & Viewport Row Reveals */
  function pillAndRows() {
    if (M) M.revealOnView('[data-reveal]');
    var pill = $('.concept-pill');
    var hide = pill && $('[data-pill-hide]', pill);
    if (hide) hide.addEventListener('click', function () { pill.hidden = true; });
  }

  entrance();
  hubs();
  drawer();
  tablists();
  dialogs();
  menus();
  filtersAndToasts();
  viewModes();
  pillAndRows();

  window.Batch01 = {
    openDialog: function (id) { if (dialogRegistry[id]) dialogRegistry[id].open(); },
    closeDialog: function (id) { if (dialogRegistry[id]) dialogRegistry[id].close(); }
  };
  window.__batch01Ready = true;
})();
