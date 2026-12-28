/*
 * Phase 5.3 — ADMIN-001 concepts: minimal behaviour only.
 *  1. Navigation drawer (tablet/mobile): open/close, Escape, focus return.
 *  2. WAI-ARIA tablist (Concept B priorities panel).
 *  3. Dismissible specimen comparison pill.
 */
(function () {
  'use strict';

  // 1. Drawer navigation
  document.querySelectorAll('[data-nav-toggle]').forEach(function (toggle) {
    var target = document.getElementById(toggle.getAttribute('aria-controls'));
    if (!target) return;
    var closers = document.querySelectorAll('[data-nav-close]');

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      target.classList.toggle('is-open', open);
      document.body.classList.toggle('nav-open', open);
      if (open) {
        var first = target.querySelector('a, button');
        if (first) first.focus();
      }
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    closers.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setOpen(false);
        toggle.focus();
      });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
  });

  // 2. Tablist
  document.querySelectorAll('[role="tablist"]').forEach(function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));

    function select(tab, focus) {
      tabs.forEach(function (t) {
        var selected = t === tab;
        t.setAttribute('aria-selected', String(selected));
        t.tabIndex = selected ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      });
      if (focus) tab.focus();
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (event) {
        var next = null;
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
        if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
        if (event.key === 'Home') next = tabs[0];
        if (event.key === 'End') next = tabs[tabs.length - 1];
        if (next) {
          event.preventDefault();
          select(next, true);
        }
      });
    });
  });

  // 3. Specimen pill
  var pill = document.querySelector('.concept-pill');
  if (pill) {
    var hide = pill.querySelector('[data-pill-hide]');
    if (hide) {
      hide.addEventListener('click', function () { pill.hidden = true; });
    }
  }
})();
