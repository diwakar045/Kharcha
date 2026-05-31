// background.js - Swiggy fetcher, data merger, and budget monitoring service worker

// Listener for runtime messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("[Kharcha] Service worker received message type:", message.type);
  
  // PRIMARY SYNC PATH: Direct order data from content script
  // The content script intercepts Swiggy's API responses and sends the raw JSON here.
  // This is the most reliable approach as it doesn't require re-authentication.
  if (message.type === 'ORDER_DATA_RECEIVED') {
    processRawOrderData(message.data, message.url).then(() => {
      sendResponse({ status: 'completed' });
    }).catch(err => {
      console.error("[Kharcha] Failed to process order data:", err);
      sendResponse({ status: 'failed', error: err.message });
    });
    return true;
  
  // LEGACY PATH: Try fetching from service worker using captured headers
  } else if (message.type === 'HEADERS_CAPTURED') {
    syncAllOrders().then(() => {
      sendResponse({ status: 'completed' });
    }).catch(err => {
      console.error("[Kharcha] Sync failed:", err);
      sendResponse({ status: 'failed', error: err.message });
    });
    return true;
  
  } else if (message.type === 'TRIGGER_SYNC') {
    syncAllOrders().then(() => {
      sendResponse({ status: 'completed' });
    }).catch(err => {
      console.error("[Kharcha] Sync failed:", err);
      sendResponse({ status: 'failed', error: err.message });
    });
    return true;
  } else if (message.type === 'GENERATE_MOCK_DATA') {
    generateMockData().then(() => {
      sendResponse({ status: 'completed' });
    }).catch(err => {
      sendResponse({ status: 'failed', error: err.message });
    });
    return true;
  } else if (message.type === 'CLEAR_DATA') {
    chrome.storage.local.clear().then(() => {
      sendResponse({ status: 'completed' });
    });
    return true;
  }
});

// Process raw order data received directly from the page (content script approach)
async function processRawOrderData(rawData, url) {
  console.log("[Kharcha] Processing raw order data from URL:", url);
  
  // Swiggy response can have different shapes. Try to extract orders array.
  let rawOrders = [];
  
  if (Array.isArray(rawData)) {
    rawOrders = rawData;
  } else if (rawData && typeof rawData === 'object') {
    // Try all known Swiggy response shapes
    rawOrders = rawData.data?.orders 
      || rawData.orders 
      || rawData.data 
      || rawData.statusMessage?.orders
      || [];
    
    // If data is still an object (not array), check nested
    if (!Array.isArray(rawOrders)) {
      if (rawData.data && Array.isArray(rawData.data)) {
        rawOrders = rawData.data;
      } else {
        console.warn("[Kharcha] Could not extract orders array. Data shape:", Object.keys(rawData));
        rawOrders = [];
      }
    }
  }
  
  if (rawOrders.length === 0) {
    console.log("[Kharcha] No orders found in this response.");
    return;
  }
  
  console.log(`[Kharcha] Found ${rawOrders.length} orders in response.`);
  
  const parsedOrders = rawOrders.map(parseSwiggyOrder).filter(Boolean);
  
  // Merge with existing orders in storage
  const { orders: existingOrders = [] } = await chrome.storage.local.get(['orders']);
  const merged = mergeOrders(existingOrders, parsedOrders);
  
  await chrome.storage.local.set({
    orders: merged,
    'last_synced.swiggy': Date.now()
  });
  
  console.log(`[Kharcha] Saved ${merged.length} total orders. (${parsedOrders.length} new from this response)`);
  
  // Check budget and fire notifications
  const newCount = merged.length - existingOrders.length;
  await checkBudgetAndNotify(merged, Math.max(0, newCount));
}

// Fetch Swiggy orders from API using captured headers
async function fetchSwiggyOrders(headers, lastOrderId = null) {
  let url = 'https://www.swiggy.com/mapi/order/all';
  if (lastOrderId) {
    url += `?order_id=${lastOrderId}`;
  }
  
  console.log(`[Kharcha] Fetching URL: ${url}`);
  
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      ...headers,
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1'
    }
  });
  
  if (!response.ok) {
    throw new Error(`Swiggy API responded with status ${response.status}`);
  }
  
  const data = await response.json();
  return data;
}

// Parse a single raw Swiggy order object into Kharcha schema
function parseSwiggyOrder(raw) {
  const id = raw.order_id || raw.id;
  if (!id) return null;
  
  // Extract restaurant name
  let restaurant = "Unknown Restaurant";
  if (raw.restaurant_name) {
    restaurant = raw.restaurant_name;
  } else if (raw.restaurant && raw.restaurant.name) {
    restaurant = raw.restaurant.name;
  }
  
  // Extract total amount
  let amount = 0;
  let rawAmount = raw.order_total || raw.total_amount || raw.net_amount || raw.bill || raw.amount;
  if (rawAmount !== undefined && rawAmount !== null) {
    if (typeof rawAmount === 'string') {
      rawAmount = rawAmount.replace(/[^\d.]/g, '');
    }
    amount = parseFloat(rawAmount) || 0;
  }
  
  // Extract order date and timestamp
  let timestamp = Date.now();
  let dateStr = "";
  let rawTime = raw.order_time || raw.created_at || raw.date;
  if (rawTime) {
    timestamp = new Date(rawTime).getTime() || Date.now();
    const d = new Date(timestamp);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    dateStr = `${d.getFullYear()}-${month}-${day}`;
  } else {
    const d = new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    dateStr = `${d.getFullYear()}-${month}-${day}`;
  }
  
  return {
    id: String(id),
    platform: "swiggy",
    restaurant: restaurant,
    restaurant_image: raw.restaurant_cover_image || null,
    amount: Math.round(amount),
    date: dateStr,
    timestamp: timestamp,
    items: (raw.order_items || []).map(i => ({ name: i.name, quantity: i.quantity }))
  };
}

// Merge new orders with existing, deduplicating by ID
function mergeOrders(existing, fetched) {
  const map = new Map();
  existing.forEach(o => map.set(o.id, o));
  fetched.forEach(o => map.set(o.id, o));
  return Array.from(map.values()).sort((a, b) => b.timestamp - a.timestamp);
}

// Sync all Swiggy orders using saved headers
async function syncAllOrders() {
  const { swiggy_headers } = await chrome.storage.local.get(['swiggy_headers']);
  if (!swiggy_headers) {
    console.warn("[Kharcha] Sync aborted: Swiggy auth headers are missing.");
    return;
  }
  
  let allFetchedOrders = [];
  let lastOrderId = null;
  let pageCount = 0;
  const maxPages = 8; // Cap at 8 pages to avoid hitting limits
  
  const { orders: existingOrders = [] } = await chrome.storage.local.get(['orders']);
  const existingOrderIds = new Set(existingOrders.map(o => o.id));
  
  console.log("[Kharcha] Starting paginated sync...");
  
  while (pageCount < maxPages) {
    try {
      const data = await fetchSwiggyOrders(swiggy_headers, lastOrderId);
      
      // Swiggy response can contain nested order arrays
      const rawOrders = data.data?.orders || data.orders || [];
      
      if (rawOrders.length === 0) {
        console.log("[Kharcha] No orders found on this page.");
        break;
      }
      
      let duplicateHit = false;
      const parsedPageOrders = [];
      
      for (const raw of rawOrders) {
        const parsed = parseSwiggyOrder(raw);
        if (parsed) {
          if (existingOrderIds.has(parsed.id)) {
            duplicateHit = true;
          }
          parsedPageOrders.push(parsed);
        }
      }
      
      allFetchedOrders = allFetchedOrders.concat(parsedPageOrders);
      
      if (duplicateHit) {
        console.log("[Kharcha] Found order already saved. Stopping sync pagination.");
        break;
      }
      
      const lastOrder = rawOrders[rawOrders.length - 1];
      lastOrderId = lastOrder.order_id || lastOrder.id;
      pageCount++;
      
      // Delay to be gentle on the Swiggy server
      await new Promise(resolve => setTimeout(resolve, 800));
    } catch (err) {
      console.error(`[Kharcha] Sync page ${pageCount} error:`, err);
      break;
    }
  }
  
  if (allFetchedOrders.length > 0) {
    const merged = mergeOrders(existingOrders, allFetchedOrders);
    await chrome.storage.local.set({ 
      orders: merged,
      'last_synced.swiggy': Date.now()
    });
    
    // Check budget thresholds and fire notification
    await checkBudgetAndNotify(merged, allFetchedOrders.length);
  } else {
    // Fire a success notification even if 0 new orders were found (keeps user updated)
    await checkBudgetAndNotify(existingOrders, 0);
  }
}

// Calculate monthly spending and issue Chrome notifications
async function checkBudgetAndNotify(orders, newOrdersCount) {
  const { budget = { monthly: 5000, alert_threshold: 0.8 } } = await chrome.storage.local.get(['budget']);
  
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  
  const currentMonthSpend = orders
    .filter(o => {
      const d = new Date(o.timestamp);
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    })
    .reduce((sum, o) => sum + o.amount, 0);
    
  console.log(`[Kharcha] Total spent this month: ₹${currentMonthSpend}`);
  
  // 1. Send sync status notification
  if (newOrdersCount > 0) {
    chrome.notifications.create('sync_success', {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'Kharcha Synced',
      message: `Successfully loaded ${newOrdersCount} new orders. Monthly spend is now ₹${currentMonthSpend}.`,
      priority: 1
    });
  } else if (newOrdersCount === 0 && orders.length > 0) {
    chrome.notifications.create('sync_neutral', {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'Kharcha Synced',
      message: `Your food dashboard is up to date! Spend this month: ₹${currentMonthSpend}.`,
      priority: 0
    });
  }
  
  // 2. Budget threshold checks (max once per day)
  const ratio = currentMonthSpend / budget.monthly;
  const threshold = budget.alert_threshold || 0.8;
  const todayStr = now.toISOString().split('T')[0];
  const { notif_sent_date } = await chrome.storage.local.get(['notif_sent_date']);
  
  if (notif_sent_date !== todayStr && orders.length > 0) {
    if (ratio >= 1.0) {
      chrome.notifications.create('budget_exceeded', {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: '🚨 Budget Exceeded!',
        message: `You have spent ₹${currentMonthSpend} on food delivery this month. This exceeds your limit of ₹${budget.monthly}!`,
        priority: 2
      });
      await chrome.storage.local.set({ notif_sent_date: todayStr });
    } else if (ratio >= threshold) {
      chrome.notifications.create('budget_warning', {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: '⚠️ Budget Alert',
        message: `You've used ${Math.round(ratio * 100)}% of your monthly limit. Spent: ₹${currentMonthSpend}. Remaining: ₹${budget.monthly - currentMonthSpend}.`,
        priority: 2
      });
      await chrome.storage.local.set({ notif_sent_date: todayStr });
    }
  }
}

// Generate rich mock data for development & testing
async function generateMockData() {
  const restaurants = [
    { name: "Behrouz Biryani", img: "1a8dfa8b2a73ddf7c6193465ab24c898" },
    { name: "Domino's Pizza", img: "j3qytq9k9h9kpx9nnhnh" },
    { name: "KFC", img: "56c9ab92bd79745fd152a30fa2525426" },
    { name: "Burger King", img: "e33e1d3ba7d6b2bb0d45e1001b731fcf" },
    { name: "Pizza Hut", img: "2b4f62d606d1b2bfba9ba9e5386fabb7" },
    { name: "Starbucks", img: "4df3497f1460dfd1ecd8125222f6d362" },
    { name: "McDonald's", img: "bb7ae131544c7d37e10fc5faf76f09d6" },
    { name: "Third Wave Coffee", img: "d96267738c19ec62acb5390e52faba41" }
  ];
  
  const orders = [];
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  
  // Generate 45 orders across the last 45 days
  for (let i = 0; i < 45; i++) {
    // Bias random dates: more orders in the last 15 days
    const daysAgo = i + Math.floor(Math.random() * 5) - 2;
    if (daysAgo < 0) continue;
    
    const timestamp = now - (daysAgo * dayMs) - (Math.random() * 8 * 60 * 60 * 1000);
    const dateObj = new Date(timestamp);
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const dateStr = `${dateObj.getFullYear()}-${month}-${day}`;
    
    const rest = restaurants[Math.floor(Math.random() * restaurants.length)];
    
    orders.push({
      id: "mock_" + Math.random().toString(36).substr(2, 9),
      platform: "swiggy",
      restaurant: rest.name,
      restaurant_image: rest.img,
      amount: Math.floor(Math.random() * 450) + 120, // ₹120 to ₹570
      date: dateStr,
      timestamp: timestamp,
      items: [
        { name: "Mock Item 1", quantity: 1 },
        { name: "Mock Item 2", quantity: 2 }
      ]
    });
  }
  
  orders.sort((a, b) => b.timestamp - a.timestamp);
  
  await chrome.storage.local.set({
    orders: orders,
    budget: { monthly: 8000, alert_threshold: 0.8 },
    'last_synced.swiggy': now,
    swiggy_headers: {
      "Authorization": "Bearer mock_token",
      "tid": "mock_tid",
      "rid": "mock_rid"
    }
  });
  
  console.log("[Kharcha] Generated mock dataset of 45 orders.");
}
