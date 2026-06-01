// popup.js — Opens the Kharcha website dashboard in a new tab
'use strict';

// Running locally for testing
const WEBSITE_URL = 'https://kharccha.netlify.app/';

document.getElementById('btnOpenDashboard').addEventListener('click', () => {
  // Try to find if the website is already open
  chrome.tabs.query({ url: 'https://kharccha.netlify.app/*' }, (existing) => {
    if (existing && existing.length > 0) {
      chrome.tabs.update(existing[0].id, { active: true });
      chrome.windows.update(existing[0].windowId, { focused: true });
    } else {
      chrome.tabs.create({ url: WEBSITE_URL });
    }
    window.close();
  });
});
