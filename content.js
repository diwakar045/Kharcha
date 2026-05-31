// content.js - Runs in the extension's isolated world on swiggy.com
// Injects injected.js into the PAGE context via <script src> to bypass CSP restrictions

console.log("[Kharcha] Content script loaded on:", window.location.href);

let injected = false;

const injectPageScript = () => {
  if (injected) return;
  injected = true;

  // Use chrome.runtime.getURL to get the absolute URL of injected.js
  // This bypasses Swiggy's CSP because the src is an extension resource, not inline code
  const scriptUrl = chrome.runtime.getURL('injected.js');
  const script = document.createElement('script');
  script.src = scriptUrl;

  // Inject as early as possible so we override fetch before Swiggy's app code runs
  const target = document.head || document.documentElement;
  target.insertBefore(script, target.firstChild);

  script.onload = () => {
    console.log("[Kharcha] injected.js loaded into page context.");
    script.remove();
  };

  script.onerror = (err) => {
    console.error("[Kharcha] Failed to load injected.js:", err);
  };
};

// Listen for the custom event dispatched by injected.js running in the page context
window.addEventListener('KharchaOrderData', (e) => {
  const { data, url } = e.detail;
  console.log("[Kharcha] Received order data from page, forwarding to background...");

  // Send the raw API response to the background service worker for parsing + storage
  chrome.runtime.sendMessage(
    {
      type: 'ORDER_DATA_RECEIVED',
      platform: 'swiggy',
      url: url,
      data: data
    },
    (response) => {
      if (chrome.runtime.lastError) {
        console.warn("[Kharcha] Background message error:", chrome.runtime.lastError.message);
      } else {
        console.log("[Kharcha] Background responded:", response);
      }
    }
  );
});

// Kick off injection
injectPageScript();
