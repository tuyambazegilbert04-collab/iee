/*
 * Phase 5.3C.1 — Batch 03 Shared Controller & GSAP Motion Wiring
 * Consumes window.AdminMotion (GSAP Core 3.15.1 + Flip 3.15.1).
 * Supports deterministic query-parameter deep links for QA:
 *   ?role=admin|approver|approver_unscoped|coordinator|editor|viewer
 *   ?aal=aal2|aal1
 *   ?state=populated|loading|empty|errors|denied|conflict
 *   ?tab=<tab-id>
 *   ?dialog=<dialog-id>
 *   ?validate=1
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var M = window.AdminMotion || null;
  var gsap = window.gsap || null;
  var T = M ? M.tokens : { shift: 12, shiftSm: 8, stagger: 0.05, ease: 'power2.out' };

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  /* Canonical email masker mirroring public.op_mask_email() */
  function maskEmail(email) {
    var clean = String(email || '').trim().toLowerCase();
    var at = clean.indexOf('@');
    if (at <= 0) return '•@synthetic.example';
    return clean.charAt(0) + '•••@' + clean.slice(at + 1);
  }

  /* 1. Coordinated Concept B Entrance */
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

    var headEls = enterEls.filter(function (el) {
      return el !== rail && el.closest('.b-header, .c1-subnav, .b3-context-bar, .b3-door-strip');
    });
    if (headEls.length) tl.add(M.reveal(headEls, { y: T.shiftSm, duration: 0.36, stagger: 0.035 }), 0.04);

    var rule = $('.b-metrics__rule');
    if (rule) tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.44, clearProps: 'transform' }, 0.12);

    var metricEls = $$('.b-metrics [data-enter]');
    if (metricEls.length) tl.add(M.reveal(metricEls, { y: T.shiftSm, duration: 0.35, stagger: 0.04 }), 0.14);

    $$('.m-count').forEach(function (el) {
      var tw = M.countUp(el, { duration: 0.44 });
      if (tw) tl.add(tw, 0.18);
    });

    var restEls = enterEls.filter(function (el) {
      return el !== rail && !el.closest('.b-header, .c1-subnav, .b3-context-bar, .b3-door-strip, .b-metrics');
    });
    if (restEls.length) tl.add(M.reveal(restEls, { y: T.shiftSm, duration: 0.34, stagger: 0.04 }), 0.2);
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

  /* 4. WAI-ARIA Tablists with GSAP Flip Active Underline */
  var tabControllers = {};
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
        if (index < 0 || index >= tabs.length) return;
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
          fade = M.reveal(panels[index], { y: 6, duration: 0.25 });
        } else {
          tabs[index].appendChild(indicator);
          if (panels[prev]) panels[prev].hidden = true;
          if (panels[index]) panels[index].hidden = false;
        }
      }

      tabs.forEach(function (tab, i) {
        tabControllers[tab.id] = function (focus) { select(i, focus); };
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

    document.addEventListener('click', function (event) {
      var jump = event.target.closest('[data-activate-tab]');
      if (!jump) return;
      var id = jump.getAttribute('data-activate-tab');
      if (tabControllers[id]) {
        event.preventDefault();
        tabControllers[id](true);
      }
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
      if (opener.disabled || opener.getAttribute('aria-disabled') === 'true' || opener.hidden) {
        event.preventDefault();
        return;
      }
      var targetId = opener.getAttribute('data-dialog-open');
      var parentMenu = opener.closest('details.c1-menu');
      if (parentMenu) parentMenu.open = false;
      var beforeOpen = opener.getAttribute('data-before-dialog');
      if (beforeOpen && typeof window[beforeOpen] === 'function') {
        if (window[beforeOpen](opener) === false) {
          event.preventDefault();
          return;
        }
      }
      var reg = dialogRegistry[targetId];
      if (reg) reg.open(opener);
    });
  }

  /* 6. ActionMenu (<details class="c1-menu">), Filter Disclosures, Toasts & Error Jump Links */
  function controls() {
    document.addEventListener('click', function (event) {
      $$('details.c1-menu[open]').forEach(function (menu) {
        if (!menu.contains(event.target)) menu.open = false;
      });
      var closeToast = event.target.closest('[data-toast-close]');
      if (closeToast) {
        var toast = closeToast.closest('.c1-toast');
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

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        $$('details.c1-menu[open]').forEach(function (menu) {
          var summary = $('summary', menu);
          menu.open = false;
          if (summary && menu.contains(document.activeElement)) summary.focus();
        });
      }
    });

    $$('[data-filter-toggle]').forEach(function (btn) {
      var shell = btn.closest('.c1-filter-shell');
      if (!shell) return;
      btn.addEventListener('click', function () {
        var expanded = shell.classList.toggle('is-expanded');
        btn.setAttribute('aria-expanded', String(expanded));
      });
    });
  }

  /* 7. Role, AAL, Scope & Resource State Simulation */
  var currentState = { role: 'admin', aal: 'aal2', state: 'populated' };
  var stateListeners = [];

  function applySimulation(next, focusSummary) {
    if (next.role) currentState.role = next.role.toLowerCase();
    if (next.aal) currentState.aal = next.aal.toLowerCase();
    if (next.state) currentState.state = next.state.toLowerCase();

    var screenId = document.body.getAttribute('data-screen-id') || '';
    // On ADMIN-006 Submissions, VIEWER lacks forms.manage (op_require_officer('forms.manage') refuses)
    var viewerDeniedOnSubmissions = (screenId === 'admin-006' && currentState.role === 'viewer');
    var effectiveMode = (viewerDeniedOnSubmissions || currentState.state === 'denied') ? 'denied' : currentState.state;

    // Update rail officer label & authenticator confirmation pill (plain officer wording)
    var roleLabel = $('#c1-rail-role');
    var aalBadge = $('#c1-rail-aal');
    var roleNames = {
      admin: 'Administrator · All events and forms',
      approver: 'Approver · Assigned events and forms',
      approver_unscoped: 'Approver · Not assigned to this event',
      coordinator: 'Coordinator · Assigned events and forms',
      editor: 'Editor · Assigned events and forms',
      viewer: 'Viewer · Summary counts only'
    };
    if (roleLabel) roleLabel.textContent = roleNames[currentState.role] || roleNames.admin;
    if (aalBadge) {
      if (currentState.aal === 'aal1') {
        aalBadge.textContent = 'Authenticator needed';
        aalBadge.classList.add('c1-aal-tag--aal1');
      } else {
        aalBadge.textContent = 'Authenticator confirmed';
        aalBadge.classList.remove('c1-aal-tag--aal1');
      }
    }

    // Role-aware rail navigation matching roleHubs in src/admin/auth/access.ts
    var baseRole = currentState.role === 'approver_unscoped' ? 'approver' : currentState.role;
    var websiteNav = $('[data-hub-website]');
    var commsNav = $('[data-hub-comms]');
    var peopleNav = $('[data-hub-people]');
    var systemNav = $('[data-hub-system]');
    if (websiteNav) websiteNav.hidden = (baseRole === 'coordinator');
    if (commsNav) commsNav.hidden = (baseRole === 'coordinator' || baseRole === 'viewer');
    if (peopleNav) peopleNav.hidden = (baseRole !== 'admin');
    if (systemNav) systemNav.hidden = (baseRole !== 'admin');

    // Sync specimen preset pill buttons
    $$('[data-sim-preset]').forEach(function (btn) {
      var p = btn.getAttribute('data-sim-preset');
      var match =
        (p === 'populated' && currentState.role === 'admin' && currentState.aal === 'aal2' && effectiveMode === 'populated') ||
        (p === 'coordinator' && currentState.role === 'coordinator' && effectiveMode === 'populated') ||
        (p === 'editor' && currentState.role === 'editor' && effectiveMode === 'populated') ||
        (p === 'viewer' && currentState.role === 'viewer' && (effectiveMode === 'populated' || viewerDeniedOnSubmissions)) ||
        (p === 'mfa' && currentState.aal === 'aal1' && effectiveMode === 'populated') ||
        (p === 'loading' && effectiveMode === 'loading') ||
        (p === 'empty' && effectiveMode === 'empty') ||
        (p === 'errors' && effectiveMode === 'errors') ||
        (p === 'conflict' && effectiveMode === 'conflict') ||
        (p === 'denied' && currentState.state === 'denied');
      btn.setAttribute('aria-pressed', String(match));
    });

    // Toggle [data-when-state] sections
    $$('[data-when-state]').forEach(function (el) {
      var allowed = el.getAttribute('data-when-state').trim().split(/\s+/);
      el.hidden = allowed.indexOf(effectiveMode) === -1;
    });

    stateListeners.forEach(function (fn) { fn(currentState, effectiveMode); });

    if (effectiveMode === 'errors' && focusSummary) {
      var summary = $('.c1-error-summary:not([hidden])');
      if (summary) summary.focus();
    }
    if (M && M.full()) {
      var vis = $$('[data-when-state]').filter(function (b) { return !b.hidden; });
      if (vis.length) M.reveal(vis, { y: 5, duration: 0.22 });
    }
  }

  function wirePresets() {
    $$('[data-sim-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.getAttribute('data-sim-preset');
        if (p === 'populated') applySimulation({ role: 'admin', aal: 'aal2', state: 'populated' }, false);
        else if (p === 'coordinator') applySimulation({ role: 'coordinator', aal: 'aal2', state: 'populated' }, false);
        else if (p === 'editor') applySimulation({ role: 'editor', aal: 'aal2', state: 'populated' }, false);
        else if (p === 'viewer') applySimulation({ role: 'viewer', aal: 'aal2', state: 'populated' }, false);
        else if (p === 'mfa') applySimulation({ role: 'admin', aal: 'aal1', state: 'populated' }, false);
        else if (p === 'loading') applySimulation({ role: 'admin', aal: 'aal2', state: 'loading' }, false);
        else if (p === 'empty') applySimulation({ role: 'admin', aal: 'aal2', state: 'empty' }, false);
        else if (p === 'errors') applySimulation({ role: 'admin', aal: 'aal2', state: 'errors' }, true);
        else if (p === 'conflict') applySimulation({ role: 'admin', aal: 'aal2', state: 'conflict' }, false);
        else if (p === 'denied') applySimulation({ role: 'coordinator', aal: 'aal2', state: 'denied' }, false);
      });
    });

    var pill = $('.concept-pill');
    var hide = pill && $('[data-pill-hide]', pill);
    if (hide) hide.addEventListener('click', function () { pill.hidden = true; });
  }

  function initFromQuery() {
    var params = new URLSearchParams(window.location.search);
    var next = {};
    if (params.get('role')) next.role = params.get('role');
    if (params.get('aal')) next.aal = params.get('aal');
    if (params.get('state')) next.state = params.get('state');
    applySimulation(next, false);

    var tabId = params.get('tab');
    if (tabId && tabControllers[tabId]) tabControllers[tabId](false);

    var dlgId = params.get('dialog');
    var runValidate = params.get('validate') === '1';
    var exportStateParam = params.get('exportState') || '';
    if (dlgId && dialogRegistry[dlgId]) {
      window.setTimeout(function () {
        var beforeHook = 'prepare_' + dlgId.replace(/-/g, '_');
        if (typeof window[beforeHook] === 'function') window[beforeHook](exportStateParam);
        dialogRegistry[dlgId].open();
        if (runValidate) {
          var valHook = 'validate_' + dlgId.replace(/-/g, '_');
          if (typeof window[valHook] === 'function') window[valHook]();
        }
      }, 60);
    }
  }

  entrance();
  hubs();
  drawer();
  tablists();
  dialogs();
  controls();
  wirePresets();

  window.Batch03 = {
    maskEmail: maskEmail,
    openDialog: function (id, opener) { if (dialogRegistry[id]) dialogRegistry[id].open(opener); },
    closeDialog: function (id) { if (dialogRegistry[id]) dialogRegistry[id].close(); },
    activateTab: function (id, focus) { if (tabControllers[id]) tabControllers[id](Boolean(focus)); },
    setSimulation: function (next, focus) { applySimulation(next || {}, Boolean(focus)); },
    onStateChange: function (fn) {
      stateListeners.push(fn);
      var screenId = document.body.getAttribute('data-screen-id') || '';
      var viewerDenied = (screenId === 'admin-006' && currentState.role === 'viewer');
      var eff = (viewerDenied || currentState.state === 'denied') ? 'denied' : currentState.state;
      fn(currentState, eff);
    },
    getState: function () {
      return { role: currentState.role, aal: currentState.aal, state: currentState.state };
    },
    notify: function (toastId, kind, title, detail) {
      var el = document.getElementById(toastId);
      if (!el) return;
      el.className = 'c1-toast' + (kind ? ' c1-toast--' + kind : '');
      var strong = el.querySelector('.c1-toast__title, strong');
      var span = el.querySelector('[data-toast-detail]');
      if (strong) strong.textContent = title;
      if (span) span.textContent = detail || '';
      el.hidden = false;
      if (M && M.full()) M.reveal(el, { y: -6, duration: 0.2 });
    }
  };

  window.addEventListener('DOMContentLoaded', initFromQuery);
})();
