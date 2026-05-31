// website-bridge.js — Extension content script
// Runs on the public Kharcha website (kharcha.app or localhost).
// Acts as a bridge between the page's JavaScript and chrome.storage.local.
// This file is ONLY needed when the website is hosted publicly (not as an extension page).

'use strict';

// 1. Signal to the page that the Kharcha extension is installed
document.documentElement.setAttribute('data-kharcha-installed', 'true');
const installScript = document.createElement('script');
installScript.textContent = 'window.__kharchaInstalled = true;';
(document.head || document.documentElement).appendChild(installScript);
installScript.remove();

// 2. Read all data from extension storage and dispatch it to the page
function dispatchData() {
  chrome.storage.local.get(['orders', 'budget', 'last_synced.swiggy', 'swiggy_headers'], (res) => {
    const data = {
      orders: res.orders || [],
      budget: res.budget || { monthly: 5000, alert_threshold: 0.8 },
      lastSynced: res['last_synced.swiggy'] || null,
      isConnected: !!(res.orders && res.orders.length > 0),
    };
    window.dispatchEvent(new CustomEvent('KharchaDataReady', { detail: data }));
  });
}

// 3. Listen for requests from the website page
window.addEventListener('KharchaRequestData', dispatchData);

window.addEventListener('KharchaCommand', (e) => {
  const { command, payload } = e.detail;

  switch (command) {
    case 'REFRESH_DATA':
      dispatchData();
      break;

    case 'SAVE_BUDGET':
      chrome.storage.local.set({ budget: payload }, () => dispatchData());
      break;

    case 'CLEAR_DATA':
      chrome.storage.local.clear(() => dispatchData());
      break;

    case 'GENERATE_MOCK':
      chrome.runtime.sendMessage({ type: 'GENERATE_MOCK_DATA' }, () => {
        setTimeout(dispatchData, 500);
      });
      break;

    case 'TRIGGER_SYNC':
      chrome.runtime.sendMessage({ type: 'TRIGGER_SYNC' }, () => {
        setTimeout(dispatchData, 1000);
      });
      break;
  }
});

// 4. Poll every 4 seconds to detect new synced data (e.g. when Swiggy tab is open)
setInterval(dispatchData, 4000);
