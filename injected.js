// injected.js - Runs in the PAGE context (not extension context)
// Injected via src attribute to bypass Swiggy's CSP inline-script restriction

(function() {
  if (window.__kharchaInjected) return;
  window.__kharchaInjected = true;

  console.log("[Kharcha] Page-context proxy installed.");

  const ORDER_URL_PATTERNS = [
    '/mapi/order/all',   // Swiggy mobile API (phone view) ← THE REAL ONE
    '/dapi/order/all',   // Swiggy desktop API (fallback)
    '/api/v1/order',
    '/order/history',
    '/v4/orders',
    '/api/orders',
    '/api/v2/orders',
  ];

  const isOrderUrl = (url) => {
    if (!url) return false;
    return ORDER_URL_PATTERNS.some(p => url.includes(p));
  };

  // ----- Intercept window.fetch responses -----
  const originalFetch = window.fetch;
  window.fetch = async function(resource, options) {
    const url = typeof resource === 'string'
      ? resource
      : (resource instanceof Request ? resource.url : String(resource));

    const result = await originalFetch.apply(this, arguments);

    if (isOrderUrl(url)) {
      console.log("[Kharcha] Caught order API fetch:", url);
      try {
        const cloned = result.clone();
        cloned.json().then(data => {
          window.dispatchEvent(new CustomEvent('KharchaOrderData', {
            detail: { data, url }
          }));
        }).catch(() => {});
      } catch (e) {}
    }

    return result;
  };

  // ----- Intercept XMLHttpRequest responses -----
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function(method, url) {
    this._kharchaUrl = url;
    return originalOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function() {
    if (isOrderUrl(this._kharchaUrl)) {
      const url = this._kharchaUrl;
      console.log("[Kharcha] Caught order API XHR:", url);
      this.addEventListener('load', function() {
        try {
          const data = JSON.parse(this.responseText);
          window.dispatchEvent(new CustomEvent('KharchaOrderData', {
            detail: { data, url }
          }));
        } catch (e) {}
      });
    }
    return originalSend.apply(this, arguments);
  };
})();
