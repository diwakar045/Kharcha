// website/index.js — Kharcha website state machine & dashboard logic
// Runs as a Chrome Extension page (chrome-extension:// URL) with full chrome.* access.
// When eventually hosted publicly, the website-bridge.js content script will
// provide the same data via CustomEvents instead.

'use strict';

// ─── Runtime detection ────────────────────────────────────────────────────────
// When running as a chrome-extension:// page, we have chrome.* APIs directly.
// When running as a public website, the bridge content script provides data.
const IS_EXTENSION_PAGE = !!(window.chrome && chrome.runtime && chrome.runtime.id);

// ─── State ────────────────────────────────────────────────────────────────────
let state = {
  orders: [],
  budget: { monthly: 5000, alert_threshold: 0.8 },
  lastSynced: null,
  isConnected: false,
  currentSection: 'overview',
  currentFilter: 'month',
  customMonth: new Date().getMonth(),
  customYear: new Date().getFullYear(),
  budgetChartMode: 'cumulative', // 'cumulative' or 'daywise'
  budgetChartFilter: 'month', // 'month', 'week', 'all', 'custom'
  charts: {}
};

// ─── Chart instances ──────────────────────────────────────────────────────────
let timelineChart = null;
let restaurantChart = null;
let budgetTrendChart = null;

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  await loadAndRoute();
  // Poll every 4 seconds to detect connection changes automatically
  setInterval(loadAndRoute, 4000);
});

async function loadAndRoute() {
  const data = await loadData();
  applyData(data);
  route(data);
}

// ─── Data loading ─────────────────────────────────────────────────────────────
async function loadData() {
  if (IS_EXTENSION_PAGE) {
    return new Promise(resolve => {
      chrome.storage.local.get(['orders', 'budget', 'last_synced.swiggy', 'swiggy_headers'], res => {
        resolve({
          orders: res.orders || [],
          budget: res.budget || { monthly: 5000, alert_threshold: 0.8 },
          lastSynced: res['last_synced.swiggy'] || null,
          isConnected: !!(res.orders && res.orders.length > 0)
        });
      });
    });
  }

  // Public website mode: data comes from bridge
  const isInstalled = window.__kharchaInstalled || document.documentElement.hasAttribute('data-kharcha-installed');
  if (!isInstalled) {
    return { orders: [], budget: { monthly: 5000, alert_threshold: 0.8 }, lastSynced: null, isConnected: false };
  }

  return new Promise(resolve => {
    const onReady = e => {
      resolve(e.detail);
    };
    
    // Listen for the bridge response
    window.addEventListener('KharchaDataReady', onReady, { once: true });
    
    // Request the bridge to send data
    window.dispatchEvent(new CustomEvent('KharchaRequestData'));
    
    // Timeout fallback just in case bridge doesn't respond
    setTimeout(() => {
      window.removeEventListener('KharchaDataReady', onReady);
      resolve({ orders: [], budget: { monthly: 5000, alert_threshold: 0.8 }, lastSynced: null, isConnected: false });
    }, 1000);
  });
}

function applyData(data) {
  state.orders = data.orders || [];
  state.budget = data.budget || state.budget;
  
  // Check if a sync happened while the modal is open
  if (data.lastSynced && window.syncModalOpenTime) {
    const newSyncTime = new Date(data.lastSynced).getTime();
    if (newSyncTime > window.syncModalOpenTime) {
      // Sync successful!
      const syncModal = document.getElementById('syncModal');
      const badge = document.querySelector('.sync-status-dot');
      const text = document.querySelector('.sync-status-text');
      
      if (syncModal && !syncModal.classList.contains('hidden')) {
        if (badge) {
          badge.style.animation = 'none';
          badge.style.background = '#10B981'; // Green
        }
        if (text) text.textContent = 'Sync Successful!';
        
        setTimeout(() => {
          syncModal.classList.add('hidden');
        }, 1500);
      }
      // Reset tracking variable so it only fires once per open
      window.syncModalOpenTime = null;
    }
  }
  
  state.lastSynced = data.lastSynced;
  state.isConnected = data.isConnected;
}

// ─── Routing ──────────────────────────────────────────────────────────────────
function route(data) {
  const isInstalled = IS_EXTENSION_PAGE || window.__kharchaInstalled || document.documentElement.hasAttribute('data-kharcha-installed');
  let targetState = 'connect';
  
  if (!isInstalled) {
    if (localStorage.getItem('kharcha_welcome_seen') !== 'true') {
      targetState = 'welcome';
    } else {
      targetState = 'install';
    }
  } else if (data.orders.length > 0) {
    targetState = 'dashboard';
  }

  const currentStateEl = document.querySelector('.state:not(.hidden)');
  const isCurrentlyConnect = currentStateEl && currentStateEl.id === 'state-connect';

  if (isCurrentlyConnect && targetState === 'dashboard') {
    if (!currentStateEl.dataset.animating) {
      currentStateEl.dataset.animating = 'true';
      updateModalStatus('connected');
      setTimeout(() => {
        showState('dashboard');
        delete currentStateEl.dataset.animating;
      }, 1000);
    }
    return;
  }

  const currentId = currentStateEl ? currentStateEl.id : '';
  if (currentId === `state-${targetState}`) {
    if (targetState === 'dashboard') {
      renderDashboard();
    }
    return;
  }

  showState(targetState);
}

function showState(name) {
  document.querySelectorAll('.state').forEach(el => el.classList.add('hidden'));
  document.getElementById(`state-${name}`).classList.remove('hidden');

  if (name === 'dashboard') {
    renderDashboard();
    switchSection(state.currentSection || 'overview');
  }
  if (name === 'connect') {
    renderConnectStatus();
    
    // Reset connection animation state
    const badge = document.getElementById('modalStatusBadge');
    const text = document.getElementById('modalStatusText');
    if (badge && text) {
      badge.classList.remove('connected');
      text.textContent = 'Waiting to connect...';
    }
  }
}

// ─── Event Listeners ──────────────────────────────────────────────────────────
function setupWelcomeAnimation() {
  const el = document.getElementById('welcomeAnimatedText');
  if (!el) return;
  const phrases = ['total spend?', 'total orders?', 'average order value?', 'monthly spent?'];
  let idx = 0;
  setInterval(() => {
    el.style.opacity = 0;
    setTimeout(() => {
      idx = (idx + 1) % phrases.length;
      el.textContent = phrases[idx];
      el.style.opacity = 1;
    }, 500); // Wait for fade out to complete before changing text and fading in
  }, 2500); // Change text every 2.5 seconds
}

function setupEventListeners() {
  setupWelcomeAnimation();
  setupChartListeners();
  
  const btnWelcomeIn = document.getElementById('btnWelcomeIn');
  if (btnWelcomeIn) {
    btnWelcomeIn.addEventListener('click', () => {
      localStorage.setItem('kharcha_welcome_seen', 'true');
      route(state);
    });
  }

  const MONTHS_CAL = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  function updateCalPickerLabels() {
    const ml = document.getElementById('calMonthLabel');
    const yl = document.getElementById('calYearLabel');
    if (ml) ml.textContent = MONTHS_CAL[currentCalendarMonth.getMonth()];
    if (yl) yl.textContent = currentCalendarMonth.getFullYear();
    // Sync selected state in cal panel items
    document.querySelectorAll('#calMonthPanel .dropdown-item').forEach(item => {
      item.classList.toggle('selected', parseInt(item.dataset.calmonth) === currentCalendarMonth.getMonth());
    });
    document.querySelectorAll('#calYearPanel .dropdown-item').forEach(item => {
      item.classList.toggle('selected', parseInt(item.dataset.calyear) === currentCalendarMonth.getFullYear());
    });
  }

  const btnPrev = document.getElementById('calPrev');
  if (btnPrev) btnPrev.addEventListener('click', (e) => {
    e.stopPropagation();
    currentCalendarMonth.setMonth(currentCalendarMonth.getMonth() - 1);
    updateCalPickerLabels();
    renderCalendar();
  });
  const btnNext = document.getElementById('calNext');
  if (btnNext) btnNext.addEventListener('click', (e) => {
    e.stopPropagation();
    currentCalendarMonth.setMonth(currentCalendarMonth.getMonth() + 1);
    updateCalPickerLabels();
    renderCalendar();
  });

  const btnToday = document.getElementById('calTodayBtn');
  if (btnToday) btnToday.addEventListener('click', (e) => {
    e.stopPropagation();
    currentCalendarMonth = new Date();
    updateCalPickerLabels();
    renderCalendar();
  });

  // Calendar header month picker
  const calMonthTrigger = document.getElementById('calMonthTrigger');
  const calMonthPanel = document.getElementById('calMonthPanel');
  if (calMonthTrigger && calMonthPanel) {
    calMonthTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = calMonthPanel.classList.contains('open');
      ['calMonthPanel','calYearPanel'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('open'); });
      ['calMonthTrigger','calYearTrigger'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('open'); });
      if (!isOpen) { calMonthPanel.classList.add('open'); calMonthTrigger.classList.add('open'); }
    });
    calMonthPanel.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        currentCalendarMonth.setMonth(parseInt(item.dataset.calmonth));
        calMonthPanel.classList.remove('open');
        calMonthTrigger.classList.remove('open');
        updateCalPickerLabels();
        renderCalendar(state.orders);
      });
    });
  }

  // Calendar header year picker
  const calYearTrigger = document.getElementById('calYearTrigger');
  const calYearPanel = document.getElementById('calYearPanel');
  if (calYearTrigger && calYearPanel) {
    calYearTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = calYearPanel.classList.contains('open');
      ['calMonthPanel','calYearPanel'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('open'); });
      ['calMonthTrigger','calYearTrigger'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('open'); });
      if (!isOpen) { calYearPanel.classList.add('open'); calYearTrigger.classList.add('open'); }
    });
    calYearPanel.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        currentCalendarMonth.setFullYear(parseInt(item.dataset.calyear));
        calYearPanel.classList.remove('open');
        calYearTrigger.classList.remove('open');
        updateCalPickerLabels();
        renderCalendar(state.orders);
      });
    });
  }

  // STATE A — INSTALL
  const btnInstall = document.getElementById('btnInstallExt');
  if (btnInstall) {
    btnInstall.addEventListener('click', () => {
      // Transition to "refresh" sub-step
      document.getElementById('sub-step-1').classList.add('hidden');
      document.getElementById('sub-step-2').classList.remove('hidden');
    });
  }

  const btnRefresh = document.getElementById('btnRefreshPage');
  if (btnRefresh) {
    btnRefresh.addEventListener('click', () => window.location.reload());
  }

  // STATE B — CONNECT SWIGGY
  const btnOpenModal = document.getElementById('btnOpenModal');
  if (btnOpenModal) btnOpenModal.addEventListener('click', openConnectModal);

  const btnConnectHeader = document.getElementById('btnConnectHeader');
  if (btnConnectHeader) btnConnectHeader.addEventListener('click', openConnectModal);

  const btnCloseModal = document.getElementById('btnCloseModal');
  if (btnCloseModal) btnCloseModal.addEventListener('click', closeConnectModal);

  const btnOpenSwiggy = document.getElementById('btnOpenSwiggy');
  if (btnOpenSwiggy) {
    btnOpenSwiggy.addEventListener('click', () => {
      window.open('https://www.swiggy.com/my-account', '_blank');
    });
  }

  // Close modal on overlay click
  const overlay = document.getElementById('connectModal');
  if (overlay) {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeConnectModal();
    });
  }

  // Order Details Modal
  const btnCloseOrderModal = document.getElementById('btnCloseOrderModal');
  if (btnCloseOrderModal) btnCloseOrderModal.addEventListener('click', closeOrderDetails);
  
  const orderOverlay = document.getElementById('orderDetailsModal');
  if (orderOverlay) {
    orderOverlay.addEventListener('click', e => {
      if (e.target === orderOverlay) closeOrderDetails();
    });
  }

  // STATE C — DASHBOARD
  // Sidebar nav
  window.addEventListener('KharchaNavChange', e => {
    switchSection(e.detail.section);
  });

  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      switchSection(item.dataset.section);
    });
  });

  const budgetHeader = document.querySelector('.budget-header');
  if (budgetHeader) {
    budgetHeader.style.cursor = 'pointer';
    budgetHeader.addEventListener('click', () => {
      switchSection('settings');
    });
  }

  // ── Main filter dropdown ──────────────────────────────────────────────────────
  const ddTrigger = document.getElementById('trigger');
  const ddPanel = document.getElementById('ddPanel');
  const ddTriggerLabel = document.getElementById('trigger-label');
  const customPicker = document.getElementById('customPicker');
  const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  function closeMainDropdown() {
    ddTrigger.classList.remove('open');
    ddPanel.classList.remove('open');
    ddTrigger.setAttribute('aria-expanded', 'false');
  }

  if (ddTrigger && ddPanel) {
    ddTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = ddPanel.classList.contains('open');
      ddTrigger.classList.toggle('open', !isOpen);
      ddPanel.classList.toggle('open', !isOpen);
      ddTrigger.setAttribute('aria-expanded', String(!isOpen));
    });

    ddPanel.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', () => {
        ddPanel.querySelectorAll('.dropdown-item').forEach(i => { i.classList.remove('selected'); i.removeAttribute('aria-selected'); });
        item.classList.add('selected');
        item.setAttribute('aria-selected', 'true');
        closeMainDropdown();

        const filter = item.dataset.filter || 'month';
        state.currentFilter = filter;

        if (filter === 'custom') {
          // Show the custom pickers, hide the main dd
          const ddWrapper = document.getElementById('dd');
          if (ddWrapper) ddWrapper.style.display = 'none';
          if (customPicker) {
            customPicker.style.display = 'flex';
            initCustomPickerLabels();
          }
        } else {
          if (ddTriggerLabel) ddTriggerLabel.textContent = item.dataset.value;
          renderDashboard();
        }
      });
    });
  }

  // ── Custom month/year pickers ─────────────────────────────────────────────────
  function initCustomPickerLabels() {
    const monthLabel = document.getElementById('monthPickerLabel');
    const yearLabel = document.getElementById('yearPickerLabel');
    if (monthLabel) monthLabel.textContent = MONTHS_SHORT[state.customMonth];
    if (yearLabel) yearLabel.textContent = state.customYear;

    // Sync calendar to custom month/year
    currentCalendarMonth = new Date(state.customYear, state.customMonth, 1);
    renderCalendar();

    // Mark selected states in year panel
    document.querySelectorAll('#yearPickerPanel .dropdown-item').forEach(item => {
      item.classList.toggle('selected', parseInt(item.dataset.year) === state.customYear);
    });
    document.querySelectorAll('#monthPickerPanel .dropdown-item').forEach(item => {
      item.classList.toggle('selected', parseInt(item.dataset.month) === state.customMonth);
    });

    // Wire year picker items (once, guarded)
    const yearPanel = document.getElementById('yearPickerPanel');
    if (yearPanel && !yearPanel.dataset.wired) {
      yearPanel.dataset.wired = '1';
      yearPanel.querySelectorAll('.dropdown-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          state.customYear = parseInt(item.dataset.year);
          const yl = document.getElementById('yearPickerLabel');
          if (yl) yl.textContent = state.customYear;
          yearPanel.querySelectorAll('.dropdown-item').forEach(i => i.classList.remove('selected'));
          item.classList.add('selected');
          const yp = document.getElementById('yearPickerPanel');
          const yt = document.getElementById('yearPickerTrigger');
          if (yp) yp.classList.remove('open');
          if (yt) yt.classList.remove('open');
          currentCalendarMonth = new Date(state.customYear, state.customMonth, 1);
          renderCalendar();
          renderDashboard();
        });
      });
    }

    // Wire month picker items (once, guarded)
    const monthPanel = document.getElementById('monthPickerPanel');
    if (monthPanel && !monthPanel.dataset.wired) {
      monthPanel.dataset.wired = '1';
      monthPanel.querySelectorAll('.dropdown-item').forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          state.customMonth = parseInt(item.dataset.month);
          const ml = document.getElementById('monthPickerLabel');
          if (ml) ml.textContent = MONTHS_SHORT[state.customMonth];
          monthPanel.querySelectorAll('.dropdown-item').forEach(i => i.classList.remove('selected'));
          item.classList.add('selected');
          const mp = document.getElementById('monthPickerPanel');
          const mt = document.getElementById('monthPickerTrigger');
          if (mp) mp.classList.remove('open');
          if (mt) mt.classList.remove('open');
          currentCalendarMonth = new Date(state.customYear, state.customMonth, 1);
          renderCalendar();
          renderDashboard();
        });
      });
    }
  }

  // setupMiniDropdown is now global
  setupMiniDropdown('monthPickerTrigger', 'monthPickerPanel');
  setupMiniDropdown('yearPickerTrigger', 'yearPickerPanel');
  setupMiniDropdown('thresholdDropdownTrigger', 'thresholdDropdownPanel');

  const thresholdPanel = document.getElementById('thresholdDropdownPanel');
  if (thresholdPanel) {
    thresholdPanel.addEventListener('click', (e) => {
      const item = e.target.closest('.dropdown-item');
      if (!item) return;
      thresholdPanel.querySelectorAll('.dropdown-item').forEach(i => i.classList.remove('selected'));
      item.classList.add('selected');
      document.getElementById('inputThreshold').value = item.dataset.val;
      document.getElementById('thresholdDropdownLabel').textContent = item.querySelector('.item-label').textContent;
      thresholdPanel.classList.remove('open');
      const trigger = document.getElementById('thresholdDropdownTrigger');
      if (trigger) trigger.classList.remove('open');
    });
  }

  // Global click closes all panels
  document.addEventListener('click', (e) => {
    const allWrappers = ['dd', 'customPicker', 'chartFilterTrigger', 'chartCustomPicker', 'thresholdDropdownTrigger'];
    const clickedInsideAny = allWrappers.some(id => {
      const el = document.getElementById(id);
      return el && el.contains(e.target);
    });
    if (!clickedInsideAny) {
      closeMainDropdown();
      ['monthPickerPanel','yearPickerPanel','chartFilterPanel','chartMonthPickerPanel','chartYearPickerPanel','thresholdDropdownPanel'].forEach(id => {
        const el = document.getElementById(id);
        const trigger = document.getElementById(id.replace('Panel', 'Trigger'));
        if (el) el.classList.remove('open');
        if (trigger) trigger.classList.remove('open');
      });
      ['monthPickerTrigger','yearPickerTrigger'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('open');
      });
    }
  });

  // Custom reset (×) button
  const btnCustomReset = document.getElementById('customPickerReset');
  if (btnCustomReset) {
    btnCustomReset.addEventListener('click', () => {
      const ddWrapper = document.getElementById('dd');
      const cp = document.getElementById('customPicker');
      if (ddWrapper) ddWrapper.style.display = 'inline-block';
      if (cp) cp.style.display = 'none';
      // Reset to This Month
      state.currentFilter = 'month';
      const ddTrigLabel = document.getElementById('trigger-label');
      if (ddTrigLabel) ddTrigLabel.textContent = 'This Month';
      const ddPanelEl = document.getElementById('ddPanel');
      if (ddPanelEl) {
        ddPanelEl.querySelectorAll('.dropdown-item').forEach(i => { i.classList.remove('selected'); i.removeAttribute('aria-selected'); });
        const monthItem = ddPanelEl.querySelector('[data-filter="month"]');
        if (monthItem) { monthItem.classList.add('selected'); monthItem.setAttribute('aria-selected','true'); }
      }
      renderDashboard();
    });
  }
  const btnViewAll = document.getElementById('btnViewAll');
  if (btnViewAll) {
    btnViewAll.addEventListener('click', () => switchSection('orders'));
  }

  // Sync now Modal logic
  const btnSync = document.getElementById('btnSidebarSync');
  const syncModal = document.getElementById('syncModal');
  const btnCloseSyncModal = document.getElementById('btnCloseSyncModal');
  const btnModalOpenSwiggy = document.getElementById('btnModalOpenSwiggy');
  const syncModalSubtitle = document.getElementById('syncModalSubtitle');
  
  if (btnSync && syncModal) {
    btnSync.addEventListener('click', () => {
      // Set the last sync date text
      const dateStr = state.lastSynced ? new Date(state.lastSynced).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'never';
      if (syncModalSubtitle) {
        syncModalSubtitle.textContent = `Last sync on ${dateStr}. Connect to swiggy to sync new orders`;
      }
      window.syncModalOpenTime = Date.now();
      
      // Reset status UI
      const badge = document.querySelector('.sync-status-dot');
      const text = document.querySelector('.sync-status-text');
      if (badge) {
        badge.style.animation = '';
        badge.style.background = '';
      }
      if (text) text.textContent = 'Waiting to connect...';
      
      syncModal.classList.remove('hidden');
    });
    
    // Close modal handlers
    if (btnCloseSyncModal) {
      btnCloseSyncModal.addEventListener('click', () => syncModal.classList.add('hidden'));
    }
    syncModal.addEventListener('click', e => {
      if (e.target === syncModal) syncModal.classList.add('hidden');
    });
    
    // Open Swiggy handler
    if (btnModalOpenSwiggy) {
      btnModalOpenSwiggy.addEventListener('click', () => {
        window.open('https://www.swiggy.com/my-account', '_blank');
      });
    }
  }

  // Demo data
  const btnDemo = document.getElementById('btnLoadDemo');
  if (btnDemo) {
    btnDemo.addEventListener('click', async () => {
      btnDemo.textContent = 'Loading...';
      await sendCmdAsync('GENERATE_MOCK');
      const data = await loadData();
      applyData(data);
      renderDashboard();
      btnDemo.textContent = 'Load Demo Data';
    });
  }

  // Clear all
  const btnClear = document.getElementById('btnClearAll');
  if (btnClear) {
    btnClear.addEventListener('click', async () => {
      if (!confirm('Delete all orders and settings? This cannot be undone.')) return;
      await sendCmdAsync('CLEAR_DATA');
      const data = await loadData();
      applyData(data);
      route(data);
    });
  }

  // Budget form
  const budgetForm = document.getElementById('budgetForm');
  if (budgetForm) {
    budgetForm.addEventListener('submit', async e => {
      e.preventDefault();
      const monthly = parseInt(document.getElementById('inputBudget').value, 10);
      const alert_threshold = parseFloat(document.getElementById('inputThreshold').value);
      const newBudget = { monthly, alert_threshold };
      state.budget = newBudget;
      await sendCmdAsync('SAVE_BUDGET', newBudget);
      
      const inp = document.getElementById('inputBudget');
      if (inp) inp.dataset.dirty = '';
      
      renderDashboard();
      
      const saveBtn = document.getElementById('saveBudgetBtn');
      if (saveBtn) {
        const originalContent = saveBtn.innerHTML;
        const originalStyle = saveBtn.getAttribute('style') || '';
        
        saveBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Saved`;
        saveBtn.style.background = '#1F222D';
        saveBtn.style.color = '#10B981';
        
        setTimeout(() => {
          saveBtn.innerHTML = originalContent;
          saveBtn.setAttribute('style', originalStyle);
        }, 2000);
      }

      switchSection('settings');
    });
  }

  // Export
  const btnExport = document.getElementById('btnExport');
  if (btnExport) {
    btnExport.addEventListener('click', () => exportData());
  }

  // Import
  const fileImport = document.getElementById('fileImport');
  if (fileImport) {
    fileImport.addEventListener('change', e => importData(e.target.files[0]));
  }

  // Wipe
  const btnWipe = document.getElementById('btnWipe');
  if (btnWipe) {
    btnWipe.addEventListener('click', async () => {
      if (!confirm('Delete EVERYTHING permanently? This cannot be undone.')) return;
      await sendCmdAsync('CLEAR_DATA');
      const data = await loadData();
      applyData(data);
      route(data);
    });
  }

  // Orders search
  const orderSearch = document.getElementById('orderSearch');
  if (orderSearch) {
    orderSearch.addEventListener('input', () => renderAllOrdersTable(orderSearch.value.trim().toLowerCase()));
  }
}

// ─── Command helpers ──────────────────────────────────────────────────────────
function sendCmd(cmd, payload) {
  if (IS_EXTENSION_PAGE) {
    chrome.runtime.sendMessage({ type: cmd === 'GENERATE_MOCK' ? 'GENERATE_MOCK_DATA' : cmd === 'CLEAR_DATA' ? 'CLEAR_DATA' : 'TRIGGER_SYNC', payload });
  } else {
    window.dispatchEvent(new CustomEvent('KharchaCommand', { detail: { command: cmd, payload } }));
  }
}

function sendCmdAsync(cmd, payload) {
  return new Promise(resolve => {
    if (IS_EXTENSION_PAGE) {
      const msgType = cmd === 'GENERATE_MOCK' ? 'GENERATE_MOCK_DATA'
        : cmd === 'CLEAR_DATA' ? 'CLEAR_DATA'
        : cmd === 'SAVE_BUDGET' ? null
        : 'TRIGGER_SYNC';

      if (cmd === 'SAVE_BUDGET') {
        chrome.storage.local.set({ budget: payload }, () => resolve());
      } else if (cmd === 'CLEAR_DATA') {
        chrome.storage.local.clear(() => resolve());
      } else {
        chrome.runtime.sendMessage({ type: msgType }, () => resolve());
      }
    } else {
      window.dispatchEvent(new CustomEvent('KharchaCommand', { detail: { command: cmd, payload } }));
      setTimeout(resolve, 1000);
    }
  });
}

// ─── Connect Modal ────────────────────────────────────────────────────────────
let connectPollTimer = null;

function openConnectModal() {
  showState('connect');
  startConnectionPolling();
}

function closeConnectModal() {
  showState('dashboard');
  stopConnectionPolling();
}

function startConnectionPolling() {
  stopConnectionPolling();
  connectPollTimer = setInterval(async () => {
    const data = await loadData();
    if (data.orders.length > 0) {
      stopConnectionPolling();
      updateModalStatus('connected');
      setTimeout(() => {
        applyData(data);
        showState('dashboard');
      }, 1000);
    }
  }, 3000);
}

function stopConnectionPolling() {
  if (connectPollTimer) clearInterval(connectPollTimer);
  connectPollTimer = null;
}

function updateModalStatus(status) {
  const badge = document.getElementById('modalStatusBadge');
  const text = document.getElementById('modalStatusText');
  if (status === 'connected') {
    badge.classList.add('connected');
    text.textContent = 'Connected!';
  }
}

function renderConnectStatus() {
  const btn = document.getElementById('btnConnectHeader');
  if (state.isConnected && btn) {
    btn.textContent = '✓ Connected';
    btn.disabled = true;
    btn.style.opacity = '0.6';
    btn.style.cursor = 'default';
  }
}

// ─── Navigation ───────────────────────────────────────────────────────────────
const SECTION_META = {
  overview: { title: 'Dashboard', sub: 'Your food spending at a glance' },
  orders: { title: 'All Orders', sub: 'Complete history of your food deliveries' },
  settings: { title: 'Budget', sub: 'Budget, notifications, and data management' },
};

function switchSection(name) {
  state.currentSection = name;

  // Trigger state change so sidebar can react
  window.dispatchEvent(new CustomEvent('KharchaStateChange', { detail: { currentSection: name } }));

  // Nav item and label active state
  document.querySelectorAll('.nav-item').forEach(item => {
    const isActive = item.dataset.section === name;
    item.classList.toggle('active', isActive);
    item.classList.toggle('inactive', !isActive);
    
    const label = item.querySelector('.nav-label');
    if (label) {
      label.classList.toggle('active', isActive);
      label.classList.toggle('inactive', !isActive);
    }
  });

  // Panel visibility — #panel-overview is the main .content div, others are .panel-section
  // Hide all panel-sections first
  document.querySelectorAll('.panel-section').forEach(panel => panel.classList.add('hidden'));
  // Always hide/show the overview content div too
  const overviewPanel = document.getElementById('panel-overview');
  if (name === 'overview') {
    if (overviewPanel) overviewPanel.classList.remove('hidden');
  } else {
    if (overviewPanel) overviewPanel.classList.add('hidden');
    const target = document.getElementById(`panel-${name}`);
    if (target) target.classList.remove('hidden');
  }

  // Page title
  const titleEl = document.getElementById('pageTitle');
  if (titleEl) titleEl.textContent = SECTION_META[name].title;

  // Dropdown visibility
  const dd = document.getElementById('dd');
  const customPicker = document.getElementById('customPicker');
  if (name === 'overview') {
    if (state.currentFilter === 'custom') {
      if (dd) dd.style.display = 'none';
      if (customPicker) customPicker.style.display = 'flex';
    } else {
      if (dd) dd.style.display = 'inline-block';
      if (customPicker) customPicker.style.display = 'none';
    }
  } else {
    if (dd) dd.style.display = 'none';
    if (customPicker) customPicker.style.display = 'none';
  }

  if (name === 'orders') renderAllOrdersTable('');
  if (name === 'settings') loadSettingsForm();
  
  if (name === 'budget') {
    if (typeof window.renderBudgetChart === 'function') {
      setTimeout(() => {
        window.renderBudgetChart();
      }, 50);
    }
  }
}

// ─── Dashboard rendering ──────────────────────────────────────────────────────
let currentCalendarMonth = new Date();

function renderDashboard() {
  const filtered = filterOrders(state.orders, state.currentFilter);
  renderMetrics(filtered);
  renderBudget(filtered);
  renderBudgetChart();
  renderCalendar();
  renderDonut(filtered);
  renderRecentOrders(filtered.slice(0, 10));
  renderSwiggyStatus();
  updateSyncTime();
  
  // Past Orders Banner Logic
  const banner = document.getElementById('pastOrdersBanner');
  const closeBannerBtn = document.getElementById('closePastOrdersBanner');
  if (banner) {
    if (state.currentFilter === 'all' && localStorage.getItem('hidePastOrdersBanner') !== 'true') {
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
    
    // Attach close listener only once
    if (closeBannerBtn && !closeBannerBtn.dataset.listenerAdded) {
      closeBannerBtn.addEventListener('click', () => {
        localStorage.setItem('hidePastOrdersBanner', 'true');
        banner.classList.add('hidden');
      });
      closeBannerBtn.dataset.listenerAdded = 'true';
    }
  }
}

function filterOrders(orders, period) {
  if (period === 'all') return orders;
  if (period === 'custom') {
    return orders.filter(o => {
      const d = new Date(o.date);
      return d.getFullYear() === state.customYear && d.getMonth() === state.customMonth;
    });
  }
  const now = new Date();
  if (period === 'week') {
    const cutoff = new Date(now);
    cutoff.setDate(now.getDate() - 7);
    return orders.filter(o => new Date(o.date) >= cutoff);
  }
  if (period === 'month') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return orders.filter(o => new Date(o.date) >= startOfMonth);
  }
  return orders;
}

function getFilterLabel() {
  const f = state.currentFilter;
  if (f === 'week') return 'This Week';
  if (f === 'month') return 'This Month';
  if (f === 'all') return 'All Time';
  if (f === 'custom') {
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return `${months[state.customMonth]} ${state.customYear}`;
  }
  return 'This Month';
}

function getPreviousPeriodOrders(orders, period) {
  if (period === 'all') return [];
  const now = new Date();

  if (period === 'week') {
    const cutoff = new Date(now);
    cutoff.setDate(now.getDate() - 7);
    const prevCutoff = new Date(now);
    prevCutoff.setDate(now.getDate() - 14);
    return orders.filter(o => {
      const d = new Date(o.date);
      return d >= prevCutoff && d < cutoff;
    });
  }
  if (period === 'month') {
    const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return orders.filter(o => {
      const d = new Date(o.date);
      return d >= startOfPrevMonth && d < startOfCurrentMonth;
    });
  }
  if (period === 'custom') {
    let prevM = state.customMonth - 1;
    let prevY = state.customYear;
    if (prevM < 0) {
      prevM = 11;
      prevY -= 1;
    }
    return orders.filter(o => {
      const d = new Date(o.date);
      return d.getFullYear() === prevY && d.getMonth() === prevM;
    });
  }
  return [];
}

function renderMetrics(orders) {
  const total = orders.reduce((s, o) => s + (o.amount || 0), 0);
  const count = orders.length;
  const avg = count ? Math.round(total / count) : 0;

  const label = getFilterLabel();
  document.querySelectorAll('.stat-sublabel').forEach(el => el.textContent = label);

  setText('mTotalSpend', total.toLocaleString('en-IN'));
  setText('mOrderCount', count.toString());
  setText('mAvgOrder', avg.toLocaleString('en-IN'));

  // Calculate previous period insights
  const prevOrders = getPreviousPeriodOrders(state.orders, state.currentFilter);
  const prevTotal = prevOrders.reduce((s, o) => s + (o.amount || 0), 0);
  const prevCount = prevOrders.length;
  const prevAvg = prevCount ? Math.round(prevTotal / prevCount) : 0;

  renderInsight('mTotalSpendBottom', total, prevTotal, '₹');
  renderInsight('mOrderCountBottom', count, prevCount, '');
  renderInsight('mAvgOrderBottom', avg, prevAvg, '₹');
}

function renderInsight(elementId, current, prev, prefix) {
  const el = document.getElementById(elementId);
  if (!el) return;
  if (state.currentFilter === 'all') {
    el.innerHTML = '';
    return;
  }
  if (prev === 0) {
    el.innerHTML = `<div class="stat-vs" style="color: var(--color-text-tertiary);">No orders for last month</div>`;
    return;
  }
  
  const diff = current - prev;
  const pct = Math.round(Math.abs(diff) / prev * 100);
  const isUp = diff > 0;
  
  // Icon: Top-right if up, Bottom-right if down
  const iconSvg = isUp 
    ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>`
    : `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="7" x2="17" y2="17"></line><polyline points="17 7 17 17 7 17"></polyline></svg>`;
    
  const colorClass = isUp ? 'delta-up' : 'delta-down';
  
  el.innerHTML = `
    <div class="stat-delta ${colorClass}">
      ${iconSvg}
      <span>${pct}% (${prefix}${Math.abs(diff).toLocaleString('en-IN')})</span>
    </div>
    <div class="stat-vs">vs last month</div>
  `;
}

function renderBudget(orders) {
  const budget = state.budget || {};
  const monthly = budget.monthly || 5000;
  const alert_threshold = budget.alert_threshold || 0.8;
  const now = new Date();
  const thisMonth = orders.filter(o => {
    const d = new Date(o.date);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
  const spent = thisMonth.reduce((s, o) => s + (o.amount || 0), 0);
  const pct = monthly > 0 ? Math.min(100, Math.round((spent / monthly) * 100)) : 0;
  const remaining = Math.max(0, monthly - spent);

  setText('bSpent', spent.toLocaleString('en-IN'));
  setText('bLimit', monthly.toLocaleString('en-IN'));
  setText('bRemaining', '₹' + remaining.toLocaleString('en-IN') + ' left');
  
  // Also update the budget settings page Overview panel
  setText('settingsSpent', spent.toLocaleString('en-IN'));
  setText('settingsLimit', monthly.toLocaleString('en-IN'));
  setText('settingsRemaining', '₹' + remaining.toLocaleString('en-IN') + ' left');

  const fill = document.getElementById('progressFill');
  if (fill) fill.style.width = pct + '%';
  const settingsFill = document.getElementById('settingsProgressFill');
  if (settingsFill) settingsFill.style.width = pct + '%';
  const settingsLabel = document.getElementById('settingsProgressLabel');
  if (settingsLabel) settingsLabel.textContent = `${pct}% used`;

  const card = document.getElementById('budgetCard');
  if (card) {
    card.classList.remove('warning', 'danger');
    if (pct >= 100) card.classList.add('danger');
    else if (pct >= alert_threshold * 100) card.classList.add('warning');
  }

  const msg = document.getElementById('budgetMsg');
  if (msg) {
    if (pct >= 100) msg.textContent = '⚠️ You\'ve exceeded your monthly budget!';
    else if (pct >= alert_threshold * 100) msg.textContent = `⚠️ You've used ${pct}% of your budget this month.`;
    else msg.textContent = `${pct}% used`;
  }

  // ── Smart budget insight ──────────────────────────────────────────────────
  const insightEl = document.getElementById('budgetInsight');
  if (insightEl) {
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const dayOfMonth = now.getDate();
    const daysLeft = daysInMonth - dayOfMonth;

    let insightText = '';
    
    if (spent === 0) {
      insightText = "No orders till now!";
    } else if (spent > monthly) {
      const over = Math.round(spent - monthly);
      insightText = `₹${over.toLocaleString('en-IN')} over budget. Happens. Reset next month.`;
    } else if (spent === monthly) {
      insightText = "Budget done for the month. Next order is on future you.";
    } else if (daysLeft === 0) {
      insightText = `Last day of the month. ₹${remaining.toLocaleString('en-IN')} still left; treat yourself.`;
    } else if (pct >= 80) {
      if (daysLeft > 7) {
        insightText = `₹${remaining.toLocaleString('en-IN')} left and ${daysLeft} days to go. Order mindfully.`;
      } else {
        insightText = `Almost there. ₹${remaining.toLocaleString('en-IN')} left for ${daysLeft} days; you've got this.`;
      }
    } else {
      const dailyRate = spent / dayOfMonth;
      const projected = dailyRate * daysInMonth;
      
      if (projected > monthly) {
        const hitDay = Math.floor(monthly / dailyRate);
        const getOrdinalNum = (n) => n + (n > 0 ? ['th', 'st', 'nd', 'rd'][(n > 3 && n < 21) || n % 10 > 3 ? 0 : n % 10] : '');
        const nth = getOrdinalNum(hitDay);
        insightText = `Heads up, at this rate you'll hit your budget by the ${nth}!`;
      } else if (pct < 30) {
        const weeksLeft = Math.max(1, Math.round(daysLeft / 7));
        const weeklyAllowance = Math.floor(remaining / weeksLeft);
        insightText = `You can spend ₹${weeklyAllowance.toLocaleString('en-IN')}/week for the next ${weeksLeft} weeks.`;
      } else {
        insightText = `Right on track. ₹${remaining.toLocaleString('en-IN')} left for the rest of the month.`;
      }
    }
    
    insightEl.textContent = insightText;
  }
}

function renderCalendar() {
  const calGrid = document.getElementById('calendarDays');
  if (!calGrid) return;

  const year = currentCalendarMonth.getFullYear();
  const month = currentCalendarMonth.getMonth();

  // Update the picker labels in the calendar header
  const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const ml = document.getElementById('calMonthLabel');
  const yl = document.getElementById('calYearLabel');
  if (ml) ml.textContent = MONTHS_SHORT[month];
  if (yl) yl.textContent = year;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Trailing cells to fill last row
  const totalCells = Math.ceil(daysInMonth / 7) * 7;

  // Aggregate spending by day for the displayed calendar month
  const spendByDay = {};
  state.orders.forEach(o => {
    const d = new Date(o.date);
    if (d.getFullYear() === year && d.getMonth() === month) {
      spendByDay[d.getDate()] = (spendByDay[d.getDate()] || 0) + (o.amount || 0);
    }
  });

  calGrid.innerHTML = '';

  // Day cells — no leading offset, start from top-left
  const today = new Date();
  for (let i = 1; i <= daysInMonth; i++) {
    const spend = spendByDay[i] || 0;
    const isOrdered = spend > 0;
    const isToday = today.getDate() === i && today.getMonth() === month && today.getFullYear() === year;
    calGrid.innerHTML += `<div class="cal-day${isOrdered ? ' ordered' : ''}${isToday ? ' today' : ''}">
      <span class="cal-day-num">${i}</span>
      ${isOrdered ? `<span class="cal-day-amount">₹${spend.toLocaleString('en-IN')}</span>` : ''}
    </div>`;
  }

  // Trailing empty slots to complete the last row
  const trailing = totalCells - daysInMonth;
  for (let i = 0; i < trailing; i++) {
    calGrid.innerHTML += '<div class="cal-day" style="background:transparent;border-color:transparent;"></div>';
  }
}


function renderDonut(orders) {
  const chartWrap = document.getElementById('donutChartWrap');
  const legendWrap = document.getElementById('donutLegendWrap');
  
  const topRestaurantsLabel = document.getElementById('topRestaurantsLabel');
  if (topRestaurantsLabel) {
    topRestaurantsLabel.textContent = getFilterLabel();
  }
  
  if (!chartWrap || !legendWrap) return;

  const byRest = {};
  orders.forEach(o => {
    if (o.restaurant) byRest[o.restaurant] = (byRest[o.restaurant] || 0) + (o.amount || 0);
  });

  const sorted = Object.entries(byRest).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((sum, e) => sum + e[1], 0) || 1;

  // ── Empty state: no orders → greyed ring ─────────────────────────────────
  if (sorted.length === 0) {
    chartWrap.innerHTML = `
      <svg class="donut-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <circle cx="100" cy="100" r="70" fill="none" stroke="#E4E5E8" stroke-width="28"/>
        <circle cx="100" cy="100" r="56" fill="white"/>
      </svg>`;
    legendWrap.innerHTML = `<div style="font-size:12px;color:#9CA3AF;text-align:center;">0 orders</div>`;
    return;
  }

  // Group top 3, rest into 'Others'
  const top3 = sorted.slice(0, 3);
  let othersAmt = sorted.slice(3).reduce((sum, e) => sum + e[1], 0);
  
  const groups = top3.map(e => ({ name: e[0], amount: e[1] }));
  if (othersAmt > 0 || groups.length === 0) {
    groups.push({ name: 'Others', amount: othersAmt });
  }

  const COLORS = ['#2D62FE', '#FF6912', '#03874E', '#D9D9D9'];
  const CIRCUMFERENCE = 440; // 2 * PI * 70
  
  let chartHTML = `<svg class="donut-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">`;
  let legendHTML = '';
  
  let currentOffset = 0;

  groups.forEach((g, i) => {
    const pct = g.amount / total;
    const dashLength = pct * CIRCUMFERENCE;
    const color = COLORS[i % COLORS.length];
    const pctDisplay = Math.round(pct * 100);
    
    // Store pctDisplay in data attribute for tooltip
    chartHTML += `<circle cx="100" cy="100" r="70" fill="none" stroke="${color}" stroke-width="28" stroke-dasharray="${dashLength} 440" stroke-dashoffset="-${currentOffset}" data-name="${esc(g.name)}" data-amount="${g.amount}" data-pct="${pctDisplay}" style="cursor: pointer;"/>`;
    currentOffset += dashLength;
    
    // Legend shows ₹ amount (not percentage)
    legendHTML += `
      <div class="legend-row">
        <div class="legend-dot" style="background:${color};"></div>
        <span class="legend-name">${esc(g.name)}</span>
        <span class="legend-pct">₹${Math.round(g.amount).toLocaleString('en-IN')}</span>
      </div>`;
  });
  
  chartHTML += `<circle cx="100" cy="100" r="56" fill="white"/></svg>`;

  chartWrap.innerHTML = chartHTML;
  legendWrap.innerHTML = legendHTML;

  const tooltip = document.getElementById('donutTooltip');
  if (tooltip) {
    chartWrap.querySelectorAll('circle[data-name]').forEach(circle => {
      circle.addEventListener('mouseenter', () => {
        // Tooltip shows percentage (swapped from legend)
        tooltip.textContent = `${circle.dataset.pct}%`;
        tooltip.style.opacity = '1';
      });
      circle.addEventListener('mousemove', (e) => {
        tooltip.style.left = (e.pageX + 10) + 'px';
        tooltip.style.top = (e.pageY + 10) + 'px';
      });
      circle.addEventListener('mouseleave', () => {
        tooltip.style.opacity = '0';
      });
    });
  }
}

function renderRecentOrders(orders) {
  const tbody = document.getElementById('tbodyRecent');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!orders.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="td-empty">No orders yet. Connect Swiggy to see your data.</td></tr>';
    return;
  }

  orders.forEach(o => {
    tbody.appendChild(createOrderRowHTML(o));
  });
}

function renderAllOrdersTable(query) {
  const tbody = document.getElementById('tbodyAllOrders');
  const countEl = document.getElementById('ordersCountText');
  if (!tbody) return;

  const filtered = query
    ? state.orders.filter(o => (o.restaurant || '').toLowerCase().includes(query))
    : state.orders;

  if (countEl) countEl.textContent = `${filtered.length} order${filtered.length !== 1 ? 's' : ''}`;

  tbody.innerHTML = '';

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="td-empty">No orders found.</td></tr>';
    return;
  }

  filtered.forEach(o => {
    tbody.appendChild(createOrderRowHTML(o));
  });
}

function createOrderRowHTML(o) {
  const imgUrl = o.restaurant_image ? `https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy,f_auto,q_auto,w_60,h_60,c_fill/${o.restaurant_image}` : '';
  const initial = o.restaurant ? o.restaurant.charAt(0).toUpperCase() : '?';
  const COLORS = ['#2D62FE', '#FF6912', '#03874E', '#D9D9D9'];
  const bgColor = COLORS[(initial.charCodeAt(0) || 0) % COLORS.length];

  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td colspan="3">
      <div class="restaurant-cell">
        <div class="rest-avatar" style="background:${bgColor};">
          ${imgUrl ? `<img src="${imgUrl}" alt="">` : initial}
        </div>
        <div class="rest-name">${esc(o.restaurant)}</div>
      </div>
    </td>
    <td style="text-align:right;">
      <div class="amount-cell" style="justify-content:flex-end;">
        <span class="symbol">₹</span><span>${(o.amount || 0).toLocaleString('en-IN')}</span>
      </div>
    </td>
    <td class="date-cell" style="text-align:right;padding-right:12px;">${formatDate(o.date)}</td>
  `;
  tr.addEventListener('click', () => openOrderDetails(o));
  return tr;
}

function renderSwiggyStatus() {
  // Sync button is now static in the topbar — nothing to inject
}

function updateSyncTime() {
  const el = document.getElementById('sidebarSyncTime');
  if (!el) return;
  if (state.lastSynced) {
    const diff = Math.round((Date.now() - state.lastSynced) / 60000);
    el.textContent = diff < 1 ? 'Synced just now' : `Synced ${diff}m ago`;
  } else {
    el.textContent = 'Never synced';
  }
}

// ─── Settings ─────────────────────────────────────────────────────────────────
function loadSettingsForm() {
  const inp = document.getElementById('inputBudget');
  const sel = document.getElementById('inputThreshold');
  
  // Track if user has modified the input to avoid clobbering
  if (inp) {
    if (!inp.dataset.listenerAdded) {
      inp.addEventListener('input', () => inp.dataset.dirty = 'true');
      inp.dataset.listenerAdded = 'true';
    }
    // Only apply state value if the user hasn't edited it, or if it's currently empty
    if (!inp.dataset.dirty) {
      inp.value = state.budget.monthly;
    }
  }
  
  if (sel) sel.value = state.budget.alert_threshold;
}

// ─── Export / Import ──────────────────────────────────────────────────────────
function exportData() {
  const payload = {
    exportedAt: new Date().toISOString(),
    orders: state.orders,
    budget: state.budget
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kharcha-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importData(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async e => {
    try {
      const json = JSON.parse(e.target.result);
      const orders = json.orders || json;
      const budget = json.budget || state.budget;
      if (!Array.isArray(orders)) { alert('Invalid backup file format.'); return; }

      if (IS_EXTENSION_PAGE) {
        chrome.storage.local.get(['orders'], res => {
          const existing = res.orders || [];
          const merged = mergeOrders(existing, orders);
          chrome.storage.local.set({ orders: merged, budget }, async () => {
            const data = await loadData();
            applyData(data);
            renderDashboard();
          });
        });
      }
    } catch {
      alert('Could not read file. Make sure it is a valid Kharcha JSON backup.');
    }
  };
  reader.readAsText(file);
}

function mergeOrders(existing, incoming) {
  const map = {};
  [...existing, ...incoming].forEach(o => { if (o.id) map[o.id] = o; });
  return Object.values(map).sort((a, b) => new Date(b.date) - new Date(a.date));
}

// ─── Utilities ────────────────────────────────────────────────────────────────
function setupMiniDropdown(triggerId, panelId) {
  const t = document.getElementById(triggerId);
  const p = document.getElementById(panelId);
  if (t && p) {
    t.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = p.classList.contains('open');
      // close all other panels
      ['monthPickerPanel','yearPickerPanel','chartMonthPickerPanel','chartYearPickerPanel','thresholdDropdownPanel'].forEach(id => {
        const el = document.getElementById(id);
        const btn = document.getElementById(id.replace('Panel','Trigger'));
        if (el) el.classList.remove('open');
        if (btn) btn.classList.remove('open');
      });
      t.classList.toggle('open', !isOpen);
      p.classList.toggle('open', !isOpen);
    });
  }
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function esc(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return dateStr; }
}

// ─── Order Details Modal ──────────────────────────────────────────────────────
function openOrderDetails(order) {
  document.getElementById('orderModalTitle').textContent = order.restaurant || 'Unknown Restaurant';
  document.getElementById('orderModalDate').textContent = formatDate(order.date);
  document.getElementById('orderModalPrice').textContent = '₹' + (order.amount || 0).toLocaleString('en-IN');
  
  const img = document.getElementById('orderModalImg');
  if (order.restaurant_image) {
    img.src = `https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy,f_auto,q_auto,w_200,h_200,c_fit/${order.restaurant_image}`;
    img.style.display = 'block';
  } else {
    img.style.display = 'none';
  }
  
  const list = document.getElementById('orderModalItems');
  list.innerHTML = '';
  
  if (order.items && order.items.length > 0) {
    const itemsText = order.items.map(i => `${esc(i.name)} x ${i.quantity}`).join(', ');
    const li = document.createElement('li');
    li.className = 'order-modal-item';
    li.innerHTML = `<span class="order-modal-item-qty">${itemsText}</span>`;
    list.appendChild(li);
  } else {
    list.innerHTML = '<li class="order-modal-item" style="color:var(--text-3);font-style:italic">Item details not available. Sync again to fetch details.</li>';
  }
  
  document.getElementById('orderDetailsModal').classList.remove('hidden');
}

function closeOrderDetails() {
  document.getElementById('orderDetailsModal').classList.add('hidden');
}

// ─── Budget Trend Chart ───────────────────────────────────────────────────────
function filterChartOrders(orders, period) {
  if (period === 'all') return orders;
  if (period === 'custom') {
    return orders.filter(o => {
      const d = new Date(o.date);
      // fallback to main custom month if chart specific isn't set
      const cYear = state.budgetCustomYear !== undefined ? state.budgetCustomYear : state.customYear;
      const cMonth = state.budgetCustomMonth !== undefined ? state.budgetCustomMonth : state.customMonth;
      return d.getFullYear() === cYear && d.getMonth() === cMonth;
    });
  }
  const now = new Date();
  if (period === 'month') {
    return orders.filter(o => {
      const d = new Date(o.date);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
  }
  
  const cutoff = new Date(now);
  if (period === 'week') cutoff.setDate(now.getDate() - 7);
  return orders.filter(o => new Date(o.date) >= cutoff);
}

function renderBudgetChart() {
  const canvas = document.getElementById('budgetTrendChart');
  if (!canvas || typeof Chart === 'undefined') return;
  const ctx = canvas.getContext('2d');
  
  const period = state.budgetChartFilter || 'month';
  const mode = state.budgetChartMode || 'cumulative';
  const filtered = filterChartOrders(state.orders, period);

  // Group by date (YYYY-MM-DD)
  const dailyTotals = {};

  // Anchor the chart to the true start of the period
  if (period === 'month' || period === 'custom') {
    const now = new Date();
    let targetYear = now.getFullYear();
    let targetMonth = now.getMonth();
    if (period === 'custom') {
      targetYear = state.budgetCustomYear !== undefined ? state.budgetCustomYear : state.customYear;
      targetMonth = state.budgetCustomMonth !== undefined ? state.budgetCustomMonth : state.customMonth;
    }
    const dateStr = targetYear + '-' + String(targetMonth + 1).padStart(2, '0') + '-01';
    dailyTotals[dateStr] = 0;
  } else if (period === 'week') {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    const dateStr = cutoff.getFullYear() + '-' + String(cutoff.getMonth() + 1).padStart(2, '0') + '-' + String(cutoff.getDate()).padStart(2, '0');
    dailyTotals[dateStr] = 0;
  }

  filtered.forEach(o => {
    const d = new Date(o.date);
    const dateStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    dailyTotals[dateStr] = (dailyTotals[dateStr] || 0) + (o.amount || 0);
  });

  const sortedDates = Object.keys(dailyTotals).sort();
  let labels = [];
  let dataPoints = [];
  
  if (sortedDates.length === 0) {
     labels = ['No Data'];
     dataPoints = [0];
  } else {
     let cumulativeSum = 0;
     for (const date of sortedDates) {
       const val = dailyTotals[date];
       cumulativeSum += val;
       
       const d = new Date(date);
       const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
       labels.push(label);
       
       dataPoints.push(mode === 'cumulative' ? cumulativeSum : val);
     }
  }

  // Y-axis max: mode-aware so the range is always meaningful
  const budgetFallback = (state.budget && state.budget.monthly) || 5000;
  const cumulativeTotal = Object.values(dailyTotals).reduce((sum, v) => sum + v, 0);
  const singleDayMax = dataPoints.length > 0 ? Math.max(...dataPoints) : 0;
  let yAxisMax;
  if (mode === 'cumulative') {
    yAxisMax = cumulativeTotal > 0 ? cumulativeTotal : budgetFallback;
  } else {
    // Day-wise: ceiling is the biggest single-day spend; if 0, fall back to budget limit
    yAxisMax = singleDayMax > 0 ? singleDayMax : budgetFallback;
  }

  const datasets = [{
    label: mode === 'cumulative' ? 'Cumulative Spend' : 'Daily Spend',
    data: dataPoints,
    borderColor: '#0050FF',
    backgroundColor: 'rgba(0, 80, 255, 0.1)',
    borderWidth: 2,
    fill: false,
    tension: 0,
    pointBackgroundColor: '#0050FF',
    pointRadius: 3,
    pointHoverRadius: 5,
    clip: false // Prevents the dot from being cut in half when sitting exactly on the y=0 axis
  }];

  // Add Budget limit line if viewing 'month' or 'custom' AND in cumulative mode
  if (mode === 'cumulative' && (period === 'month' || period === 'custom')) {
    const budgetLimit = (state.budget && state.budget.monthly) || 5000;
    datasets.push({
      label: 'Monthly Budget',
      data: labels.map(() => budgetLimit),
      borderColor: '#A8A29E',
      borderDash: [5, 5],
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 0,
      fill: false,
      tension: 0
    });
  }

  if (typeof window.budgetTrendChartInstance !== 'undefined') {
    window.budgetTrendChartInstance.data.labels = labels;
    window.budgetTrendChartInstance.data.datasets = datasets;
    
    // Sync Y-axis max so day-wise and cumulative share the same scale
    window.budgetTrendChartInstance.options.scales.y.max = yAxisMax;

    // Update config options that might change
    if (window.budgetTrendChartInstance.options.plugins.tooltip.callbacks) {
      window.budgetTrendChartInstance.options.plugins.tooltip.callbacks.label = function(context) {
        let label = context.dataset.label || '';
        if (label) label += ': ';
        if (context.parsed.y !== null) {
          label += '₹' + context.parsed.y.toLocaleString('en-IN');
        }
        return label;
      };
    }
    
    // Update without animation to prevent any flashing
    window.budgetTrendChartInstance.update('none');
  } else {
    window.budgetTrendChartInstance = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false, // Disable initial animation as well to prevent flashing
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#080C17',
            titleFont: { family: 'Inter', size: 13 },
            bodyFont: { family: 'Inter', size: 13 },
            callbacks: {
              label: function(context) {
                let label = context.dataset.label || '';
                if (label) label += ': ';
                if (context.parsed.y !== null) {
                  label += '₹' + context.parsed.y.toLocaleString('en-IN');
                }
                return label;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#6C768F', font: { family: 'Inter' } }
          },
          y: {
            beginAtZero: true,
            min: 0,
            max: yAxisMax,
            border: { display: false },
            grid: { color: '#E1E2E4', drawTicks: false },
            ticks: {
              color: '#6C768F',
              font: { family: 'Inter' },
              callback: function(value) {
                return '₹' + value;
              }
            }
          }
        }
      }
    });
  }
}

function setupChartListeners() {
  const pills = document.querySelectorAll('.chart-toggle-pills .pill-btn');
  pills.forEach(pill => {
    pill.addEventListener('click', (e) => {
      pills.forEach(p => p.classList.remove('active'));
      e.target.classList.add('active');
      state.budgetChartMode = e.target.dataset.mode;
      renderBudgetChart();
    });
  });

  const chartFilterTrigger = document.getElementById('chartFilterTrigger');
  const chartFilterPanel = document.getElementById('chartFilterPanel');
  const chartFilterLabel = document.getElementById('chartFilterLabel');
  const chartCustomPicker = document.getElementById('chartCustomPicker');

  if (chartFilterTrigger) {
    chartFilterTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      chartFilterPanel.classList.toggle('open');
    });
  }

  if (chartFilterPanel) {
    chartFilterPanel.addEventListener('click', (e) => {
      const item = e.target.closest('.dropdown-item');
      if (!item) return;
      
      chartFilterPanel.querySelectorAll('.dropdown-item').forEach(i => i.classList.remove('selected'));
      item.classList.add('selected');
      
      const filter = item.dataset.filter;
      state.budgetChartFilter = filter;
      
      if (filter === 'custom') {
        chartFilterTrigger.style.display = 'none';
        chartCustomPicker.style.display = 'flex';
      } else {
        chartFilterLabel.textContent = item.querySelector('.item-label').textContent;
        chartFilterTrigger.style.display = 'flex';
        chartCustomPicker.style.display = 'none';
      }
      
      chartFilterPanel.classList.remove('open');
      renderBudgetChart();
    });
  }

  // Setup mini dropdowns for chart custom pickers
  setupMiniDropdown('chartMonthPickerTrigger', 'chartMonthPickerPanel');
  setupMiniDropdown('chartYearPickerTrigger', 'chartYearPickerPanel');

  const chartMonthPanel = document.getElementById('chartMonthPickerPanel');
  if (chartMonthPanel) {
    chartMonthPanel.addEventListener('click', (e) => {
      const item = e.target.closest('.dropdown-item');
      if (!item) return;
      
      chartMonthPanel.querySelectorAll('.dropdown-item').forEach(i => i.classList.remove('selected'));
      item.classList.add('selected');
      
      state.budgetCustomMonth = parseInt(item.dataset.month);
      const label = document.getElementById('chartMonthPickerLabel');
      if (label) label.textContent = item.querySelector('.item-label').textContent.substring(0, 3);
      
      chartMonthPanel.classList.remove('open');
      document.getElementById('chartMonthPickerTrigger')?.classList.remove('open');
      renderBudgetChart();
    });
  }

  const chartYearPanel = document.getElementById('chartYearPickerPanel');
  if (chartYearPanel) {
    chartYearPanel.addEventListener('click', (e) => {
      const item = e.target.closest('.dropdown-item');
      if (!item) return;
      
      chartYearPanel.querySelectorAll('.dropdown-item').forEach(i => i.classList.remove('selected'));
      item.classList.add('selected');
      
      state.budgetCustomYear = parseInt(item.dataset.year);
      const label = document.getElementById('chartYearPickerLabel');
      if (label) label.textContent = state.budgetCustomYear;
      
      chartYearPanel.classList.remove('open');
      document.getElementById('chartYearPickerTrigger')?.classList.remove('open');
      renderBudgetChart();
    });
  }

  const chartReset = document.getElementById('chartCustomPickerReset');
  if (chartReset) {
    chartReset.addEventListener('click', (e) => {
      e.stopPropagation();
      state.budgetChartFilter = 'month';
      
      // Update filter panel UI to 'month'
      if (chartFilterPanel) {
        chartFilterPanel.querySelectorAll('.dropdown-item').forEach(i => {
          i.classList.toggle('selected', i.dataset.filter === 'month');
        });
      }
      
      if (chartFilterLabel) chartFilterLabel.textContent = 'This Month';
      if (chartFilterTrigger) chartFilterTrigger.style.display = 'flex';
      if (chartCustomPicker) chartCustomPicker.style.display = 'none';
      
      renderBudgetChart();
    });
  }
}
