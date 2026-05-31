// onboarding.js - Script for the onboarding screen

document.addEventListener('DOMContentLoaded', () => {
  const openSwiggyBtn = document.getElementById('openSwiggyBtn');
  const openDashboardBtn = document.getElementById('openDashboardBtn');
  const mockDataBtn = document.getElementById('mockDataBtn');
  const syncStatusLabel = document.getElementById('syncStatusLabel');
  const syncStatusContainer = document.querySelector('.sync-status');

  // Check current sync status
  const checkStatus = () => {
    chrome.storage.local.get(['swiggy_headers', 'orders'], (res) => {
      if (res.orders && res.orders.length > 0) {
        // Data is synced
        syncStatusContainer.classList.add('connected');
        syncStatusLabel.textContent = `Sync Complete! (${res.orders.length} orders saved)`;
        openDashboardBtn.removeAttribute('disabled');
      } else if (res.swiggy_headers) {
        // Headers captured but fetching orders
        syncStatusLabel.textContent = "Headers captured! Fetching orders from Swiggy...";
      } else {
        // Waiting for connection
        syncStatusContainer.classList.remove('connected');
        syncStatusLabel.textContent = "Waiting for Swiggy connection...";
        openDashboardBtn.setAttribute('disabled', 'true');
      }
    });
  };

  // Run initial status check
  checkStatus();

  // Polling to detect changes while user interacts with Swiggy
  const pollInterval = setInterval(checkStatus, 2000);

  // Clean up interval if page is unloaded
  window.addEventListener('unload', () => {
    clearInterval(pollInterval);
  });

  // Open Swiggy button click handler
  openSwiggyBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://www.swiggy.com' });
  });

  // Open Dashboard button click handler
  openDashboardBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
    // Also close the onboarding page since we are navigating to the dashboard
    window.close();
  });

  // Mock data generator button click handler
  mockDataBtn.addEventListener('click', () => {
    mockDataBtn.setAttribute('disabled', 'true');
    mockDataBtn.textContent = "Generating...";
    
    chrome.runtime.sendMessage({ type: 'GENERATE_MOCK_DATA' }, (response) => {
      mockDataBtn.removeAttribute('disabled');
      mockDataBtn.textContent = "Generate Mock Dataset";
      
      if (response && response.status === 'completed') {
        checkStatus();
        // Redirect to dashboard immediately after mock data generation for convenience
        setTimeout(() => {
          chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
        }, 1000);
      } else {
        alert("Failed to generate mock data. Please try again.");
      }
    });
  });
});
