// popup.js — Opens the Kharcha website dashboard in a new tab
'use strict';

document.getElementById('btnOpenDashboard').addEventListener('click', () => {
  chrome.tabs.create({ url: 'https://kharccha.netlify.app/' });
  window.close();
});
