/*
 * IEEE University of Rwanda — Master Administration Visual Specimen Interactive Controller
 * Static UI Specimen Only — Zero live backend calls, zero persisted PII, zero external mutations.
 */
(function () {
  const SCREENS = {
    'ADMIN-001': { hub: 'hub-1', hubTitle: '1. Overview', title: 'Master Dashboard Overview', minRole: 'VIEWER' },
    'ADMIN-002': { hub: 'hub-2', hubTitle: '2. Public Website', title: 'Public Website Content Management', minRole: 'VIEWER' },
    'ADMIN-003': { hub: 'hub-3', hubTitle: '3. Events, Attendance & Gallery', title: 'Events Management', minRole: 'VIEWER' },
    'ADMIN-004': { hub: 'hub-3', hubTitle: '3. Events, Attendance & Gallery', title: 'Native Attendance & QR Check-In', minRole: 'VIEWER' },
    'ADMIN-009': { hub: 'hub-3', hubTitle: '3. Events, Attendance & Gallery', title: 'Unified Media Library (ImageKit + Flickr)', minRole: 'VIEWER' },
    'ADMIN-010': { hub: 'hub-3', hubTitle: '3. Events, Attendance & Gallery', title: 'Media Storage, Recycle Bin & Cleanup', minRole: 'ADMIN' },
    'ADMIN-005': { hub: 'hub-4', hubTitle: '4. Forms & Submissions', title: 'Unified Form Creation Center', minRole: 'COORDINATOR' },
    'ADMIN-006': { hub: 'hub-4', hubTitle: '4. Forms & Submissions', title: 'Form Submissions & Contact Triage', minRole: 'COORDINATOR' },
    'ADMIN-007': { hub: 'hub-5', hubTitle: '5. Communications', title: 'Communication Creation Center (CCC)', minRole: 'COORDINATOR' },
    'ADMIN-008': { hub: 'hub-5', hubTitle: '5. Communications', title: 'Email Template Editor & Preview', minRole: 'EDITOR' },
    'ADMIN-011': { hub: 'hub-6', hubTitle: '6. People & Access', title: 'People, Teams & Access Management', minRole: 'COORDINATOR' },
    'ADMIN-012': { hub: 'hub-7', hubTitle: '7. Analytics, Audit & Settings', title: 'Platform Analytics & Audit Activity', minRole: 'VIEWER' },
    'ADMIN-013': { hub: 'hub-7', hubTitle: '7. Analytics, Audit & Settings', title: 'System Settings & Recovery Custody', minRole: 'ADMIN' }
  };

  const HUB_DEFAULT_SCREEN = {
    'hub-1': 'ADMIN-001',
    'hub-2': 'ADMIN-002',
    'hub-3': 'ADMIN-003',
    'hub-4': 'ADMIN-005',
    'hub-5': 'ADMIN-007',
    'hub-6': 'ADMIN-011',
    'hub-7': 'ADMIN-012'
  };

  const ROLE_RANK = { VIEWER: 1, COORDINATOR: 2, EDITOR: 3, APPROVER: 4, ADMIN: 5 };

  let currentScreen = 'ADMIN-001';
  let currentRole = 'ADMIN';
  let currentState = 'populated';

  const screenSelect = document.getElementById('specimen-screen-select');
  const roleSelect = document.getElementById('specimen-role-select');
  const stateSelect = document.getElementById('specimen-state-select');
  const bcHub = document.getElementById('bc-hub');
  const bcScreen = document.getElementById('bc-screen');
  const userRoleChip = document.getElementById('active-role-badge');
  const roleNotice = document.getElementById('role-restriction-banner');
  const sidebar = document.getElementById('admin-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const menuBtn = document.getElementById('mobile-menu-btn');
  const closeSidebarBtn = document.getElementById('sidebar-close-btn');

  function closeMobileDrawer() {
    if (!sidebar || !backdrop || !menuBtn) return;
    sidebar.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }

  function openMobileDrawer() {
    if (!sidebar || !backdrop || !menuBtn) return;
    sidebar.classList.add('is-open');
    backdrop.classList.add('is-open');
    menuBtn.setAttribute('aria-expanded', 'true');
    const firstBtn = sidebar.querySelector('button');
    if (firstBtn) firstBtn.focus();
  }

  function applyRoleSimulation() {
    const rank = ROLE_RANK[currentRole] || 5;
    const roleLabels = {
      ADMIN: 'ADMIN · MFA (aal2)',
      APPROVER: 'APPROVER · MFA (aal2)',
      EDITOR: 'EDITOR (Content & Media)',
      COORDINATOR: 'COORDINATOR (Scoped Events)',
      VIEWER: 'VIEWER (Read-Only)'
    };
    if (userRoleChip) userRoleChip.textContent = roleLabels[currentRole] || currentRole;

    // Gate navigation hubs & sub-items visually based on role
    document.querySelectorAll('[data-min-role]').forEach((el) => {
      const req = el.getAttribute('data-min-role') || 'VIEWER';
      const allowed = rank >= (ROLE_RANK[req] || 1);
      if (el.classList.contains('admin-hub-btn') || el.classList.contains('admin-subnav-btn')) {
        el.setAttribute('data-role-locked', allowed ? 'false' : 'true');
      } else if (el.tagName === 'BUTTON') {
        el.disabled = !allowed;
        el.title = allowed ? '' : 'Requires ' + req + ' role (enforced in PostgreSQL RLS)';
      }
    });

    const meta = SCREENS[currentScreen];
    const screenAllowed = rank >= (ROLE_RANK[meta.minRole] || 1);
    if (roleNotice) {
      if (!screenAllowed) {
        roleNotice.hidden = false;
        roleNotice.textContent =
          'Role-Aware Access Preview: Active role (' +
          currentRole +
          ') lacks "' +
          meta.minRole +
          '" permission for ' +
          currentScreen +
          '. In production, navigation hides unauthorized destinations and PostgreSQL RLS / Edge gates deny access (HTTP 403).';
      } else if (currentRole === 'COORDINATOR') {
        roleNotice.hidden = false;
        roleNotice.textContent =
          'Scoped Coordinator View: Showing only events, sessions, and submissions assigned via staff_resource_assignments. Publishing, Recycle-Bin purge, and Confidential Contact PII require APPROVER/ADMIN + MFA (aal2).';
      } else if (currentRole === 'VIEWER') {
        roleNotice.hidden = false;
        roleNotice.textContent =
          'Read-Only Viewer Mode: Create, edit, publish, export, and destructive controls are disabled.';
      } else {
        roleNotice.hidden = true;
      }
    }
  }

  function applyRuntimeState() {
    const populatedContainer = document.getElementById('populated-screens-wrap');
    document.querySelectorAll('.state-override').forEach((panel) => {
      panel.hidden = panel.getAttribute('data-state-panel') !== currentState;
    });
    if (populatedContainer) {
      populatedContainer.hidden = currentState !== 'populated';
    }
  }

  function activateScreen(screenId, moveFocus) {
    if (!SCREENS[screenId]) return;
    currentScreen = screenId;
    const meta = SCREENS[screenId];

    // If user clicked a screen while previewing loading/empty/error, restore populated view
    if (currentState !== 'populated' && moveFocus) {
      currentState = 'populated';
      if (stateSelect) stateSelect.value = 'populated';
      applyRuntimeState();
    }

    document.querySelectorAll('.admin-screen').forEach((sec) => {
      sec.hidden = sec.id !== screenId;
    });

    document.querySelectorAll('.admin-hub-btn').forEach((btn) => {
      const isHub = btn.getAttribute('data-hub') === meta.hub;
      btn.classList.toggle('is-active', isHub);
      btn.setAttribute('aria-current', isHub ? 'true' : 'false');
    });

    document.querySelectorAll('.admin-subnav').forEach((list) => {
      list.hidden = list.getAttribute('data-parent-hub') !== meta.hub;
    });

    document.querySelectorAll('.admin-subnav-btn').forEach((btn) => {
      const isCurrent = btn.getAttribute('data-target-screen') === screenId;
      if (isCurrent) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    if (bcHub) bcHub.textContent = meta.hubTitle;
    if (bcScreen) bcScreen.textContent = screenId + ' · ' + meta.title;
    if (screenSelect && screenSelect.value !== screenId) screenSelect.value = screenId;

    try {
      if (window.location.hash !== '#' + screenId) {
        history.replaceState(null, '', '#' + screenId);
      }
    } catch (_) {}

    applyRoleSimulation();
    closeMobileDrawer();

    if (moveFocus) {
      const mainEl = document.getElementById('main-workspace');
      if (mainEl) mainEl.focus({ preventScroll: false });
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  // Bind Hub & Screen Navigation Buttons
  document.querySelectorAll('.admin-hub-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hub = btn.getAttribute('data-hub');
      if (hub && HUB_DEFAULT_SCREEN[hub]) activateScreen(HUB_DEFAULT_SCREEN[hub], true);
    });
  });

  document.querySelectorAll('[data-target-screen]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const target = btn.getAttribute('data-target-screen');
      if (target) activateScreen(target, true);
    });
  });

  if (screenSelect) {
    screenSelect.addEventListener('change', () => activateScreen(screenSelect.value, true));
  }

  if (roleSelect) {
    roleSelect.addEventListener('change', () => {
      currentRole = roleSelect.value;
      applyRoleSimulation();
    });
  }

  if (stateSelect) {
    stateSelect.addEventListener('change', () => {
      currentState = stateSelect.value;
      applyRuntimeState();
    });
  }

  // Mobile Drawer Controls
  if (menuBtn) menuBtn.addEventListener('click', openMobileDrawer);
  if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', closeMobileDrawer);
  if (backdrop) backdrop.addEventListener('click', closeMobileDrawer);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar && sidebar.classList.contains('is-open')) {
      closeMobileDrawer();
      if (menuBtn) menuBtn.focus();
    }
  });

  // Sub-Tab Switchers inside Individual Screens
  document.querySelectorAll('[role="tablist"]').forEach((tablist) => {
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => {
        const panelGroup = tablist.getAttribute('data-tab-group');
        const targetPanel = tab.getAttribute('aria-controls');
        tabs.forEach((t) => {
          const selected = t === tab;
          t.setAttribute('aria-selected', selected ? 'true' : 'false');
          t.classList.toggle('is-active', selected);
        });
        if (panelGroup) {
          document.querySelectorAll('[data-tab-panel-group="' + panelGroup + '"]').forEach((p) => {
            p.hidden = p.id !== targetPanel;
          });
        }
      });
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
        tabs[nextIdx].focus();
        tabs[nextIdx].click();
      });
    });
  });

  // Live Table Keyword & Select Filtering
  document.querySelectorAll('[data-filter-input]').forEach((input) => {
    const tableId = input.getAttribute('data-filter-input');
    const applyFilter = () => {
      const table = document.getElementById(tableId);
      if (!table) return;
      const termInput = document.querySelector('[data-filter-input="' + tableId + '"][data-filter-kind="text"]');
      const catInput = document.querySelector('[data-filter-input="' + tableId + '"][data-filter-kind="select"]');
      const term = termInput ? termInput.value.trim().toLowerCase() : '';
      const cat = catInput ? catInput.value.trim().toLowerCase() : '';
      let visible = 0;
      table.querySelectorAll('tbody tr[data-filter-row]').forEach((row) => {
        const text = (row.textContent || '').toLowerCase();
        const rowCat = (row.getAttribute('data-category') || '').toLowerCase();
        const match = (!term || text.includes(term)) && (!cat || rowCat.includes(cat));
        row.hidden = !match;
        if (match) visible += 1;
      });
      const counter = document.querySelector('[data-filter-count="' + tableId + '"]');
      if (counter) counter.textContent = visible + ' matching record(s)';
    };
    input.addEventListener('input', applyFilter);
    input.addEventListener('change', applyFilter);
  });

  // Email Desktop (600px) / Mobile (375px) Preview Toggle in ADMIN-008
  document.querySelectorAll('[data-email-viewport]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-email-viewport');
      const canvas = document.getElementById('ccc-email-canvas');
      document.querySelectorAll('[data-email-viewport]').forEach((b) => {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      if (canvas) {
        canvas.classList.toggle('is-mobile-preview', mode === 'mobile');
      }
    });
  });

  // Native <dialog> Open & Cancel Triggers for Destructive Operations
  document.querySelectorAll('[data-open-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlgId = btn.getAttribute('data-open-dialog');
      const dlg = dlgId ? document.getElementById(dlgId) : null;
      if (dlg && typeof dlg.showModal === 'function') {
        dlg.showModal();
      }
    });
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = btn.closest('dialog');
      if (dlg) dlg.close();
    });
  });

  // Initial Hash Routing Support (#ADMIN-001 .. #ADMIN-013)
  const initialHash = (window.location.hash || '').replace('#', '').toUpperCase();
  activateScreen(SCREENS[initialHash] ? initialHash : 'ADMIN-001', false);
  applyRuntimeState();
})();
