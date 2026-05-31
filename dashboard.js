// dashboard.js - Core controller for the Kharcha Web Dashboard

let timelineChartInstance = null;
let restaurantChartInstance = null;
let activeFilter = 'month'; // 'week' | 'month' | 'all'
let allOrders = [];
let budgetSettings = { monthly: 5000, alert_threshold: 0.8 };

document.addEventListener('DOMContentLoaded', () => {
  // Navigation Links
  const navOverview = document.getElementById('navOverview');
  const navOrders = document.getElementById('navOrders');
  const navSettings = document.getElementById('navSettings');
  const linkViewAllOrders = document.getElementById('linkViewAllOrders');
  
  // Sections
  const sectionOverview = document.getElementById('sectionOverview');
  const sectionOrders = document.getElementById('sectionOrders');
  const sectionSettings = document.getElementById('sectionSettings');
  const pageTitle = document.getElementById('pageTitle');
  const pageSubtitle = document.getElementById('pageSubtitle');
  
  // Dashboard Action buttons
  const syncBtn = document.getElementById('syncBtn');
  const btnConnectSwiggy = document.getElementById('btnConnectSwiggy');
  const btnGenMock = document.getElementById('btnGenMock');
  const btnClearData = document.getElementById('btnClearData');
  
  // Time Filters
  const timeFilters = document.getElementById('timeFilters');
  
  // Orders List Table controls
  const orderSearchInput = document.getElementById('orderSearchInput');
  
  // Settings Form
  const budgetForm = document.getElementById('budgetForm');
  const monthlyBudgetInput = document.getElementById('monthlyBudgetInput');
  const alertThresholdInput = document.getElementById('alertThresholdInput');
  
  // Data actions
  const btnExportData = document.getElementById('btnExportData');
  const importFileInput = document.getElementById('importFileInput');
  const btnWipeData = document.getElementById('btnWipeData');

  // --- SECTION NAVIGATION LOGIC ---
  const showSection = (sectionId) => {
    // Hide all
    sectionOverview.classList.add('hidden');
    sectionOrders.classList.add('hidden');
    sectionSettings.classList.add('hidden');
    
    // Deactivate nav items
    navOverview.classList.remove('active');
    navOrders.classList.remove('active');
    navSettings.classList.remove('active');
    
    if (sectionId === 'overview') {
      sectionOverview.classList.remove('hidden');
      navOverview.classList.add('active');
      pageTitle.textContent = "Dashboard Overview";
      pageSubtitle.textContent = "A visual breakdown of your food expenditures.";
      document.querySelector('.header-actions').style.display = 'flex';
    } else if (sectionId === 'orders') {
      sectionOrders.classList.remove('hidden');
      navOrders.classList.add('active');
      pageTitle.textContent = "Order History";
      pageSubtitle.textContent = "Search, filter, and review all captured food deliveries.";
      document.querySelector('.header-actions').style.display = 'none';
      renderAllOrdersList();
    } else if (sectionId === 'settings') {
      sectionSettings.classList.remove('hidden');
      navSettings.classList.add('active');
      pageTitle.textContent = "System Settings";
      pageSubtitle.textContent = "Configure your budgets, export data, and manage storage.";
      document.querySelector('.header-actions').style.display = 'none';
      populateSettingsForm();
    }
  };

  // Nav Item Click Listeners
  navOverview.addEventListener('click', (e) => { e.preventDefault(); showSection('overview'); });
  navOrders.addEventListener('click', (e) => { e.preventDefault(); showSection('orders'); });
  navSettings.addEventListener('click', (e) => { e.preventDefault(); showSection('settings'); });
  linkViewAllOrders.addEventListener('click', (e) => { e.preventDefault(); showSection('orders'); });

  // --- TIME FILTER SELECTION LOGIC ---
  timeFilters.addEventListener('click', (e) => {
    if (e.target.classList.contains('filter-tab')) {
      // Deactivate siblings
      Array.from(timeFilters.children).forEach(tab => tab.classList.remove('active'));
      e.target.classList.add('active');
      
      activeFilter = e.target.getAttribute('data-filter');
      updateDashboardData();
    }
  });

  // --- SYNC / INITIAL LOAD DATA ---
  const loadDatabase = () => {
    chrome.storage.local.get(['orders', 'budget', 'last_synced.swiggy'], (res) => {
      allOrders = res.orders || [];
      budgetSettings = res.budget || { monthly: 5000, alert_threshold: 0.8 };
      
      // Update Sync Time
      const lastSynced = res['last_synced.swiggy'];
      const lastSyncedTimeEl = document.getElementById('lastSyncedTime');
      if (lastSynced) {
        const date = new Date(lastSynced);
        lastSyncedTimeEl.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + date.toLocaleDateString();
      } else {
        lastSyncedTimeEl.textContent = 'Never synced';
      }
      
      updateDashboardData();
    });
  };

  // Sync button handler
  syncBtn.addEventListener('click', () => {
    syncBtn.classList.add('syncing');
    syncBtn.setAttribute('disabled', 'true');
    
    chrome.runtime.sendMessage({ type: 'TRIGGER_SYNC' }, (response) => {
      syncBtn.classList.remove('syncing');
      syncBtn.removeAttribute('disabled');
      loadDatabase();
    });
  });

  // Connect Swiggy button (opens onboarding)
  btnConnectSwiggy.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('onboarding.html') });
  });

  // Demo Mock Data generation
  btnGenMock.addEventListener('click', () => {
    btnGenMock.setAttribute('disabled', 'true');
    chrome.runtime.sendMessage({ type: 'GENERATE_MOCK_DATA' }, () => {
      btnGenMock.removeAttribute('disabled');
      loadDatabase();
    });
  });

  // Clear local DB (developer test button)
  btnClearData.addEventListener('click', () => {
    if (confirm("Are you sure you want to clear your local orders database?")) {
      chrome.runtime.sendMessage({ type: 'CLEAR_DATA' }, () => {
        loadDatabase();
      });
    }
  });

  // --- CORE ANALYTICS COMPUTATION ---
  const updateDashboardData = () => {
    const filteredOrders = filterOrdersByTimeframe(allOrders, activeFilter);
    
    // 1. Calculate Metrics
    const totalSpend = filteredOrders.reduce((sum, o) => sum + o.amount, 0);
    const orderCount = filteredOrders.length;
    const avgBill = orderCount > 0 ? Math.round(totalSpend / orderCount) : 0;
    
    // Find top restaurant
    const restaurantCounts = {};
    filteredOrders.forEach(o => {
      restaurantCounts[o.restaurant] = (restaurantCounts[o.restaurant] || 0) + 1;
    });
    
    let topRestaurant = "N/A";
    let maxOrders = 0;
    for (let r in restaurantCounts) {
      if (restaurantCounts[r] > maxOrders) {
        maxOrders = restaurantCounts[r];
        topRestaurant = r;
      }
    }
    const topRestaurantDisplay = topRestaurant !== "N/A" ? `${topRestaurant} (${maxOrders} orders)` : "N/A";

    // Set metric text fields
    document.getElementById('valTotalSpend').textContent = `₹${totalSpend.toLocaleString('en-IN')}`;
    document.getElementById('valOrderCount').textContent = orderCount;
    document.getElementById('valAverageBill').textContent = `₹${avgBill.toLocaleString('en-IN')}`;
    document.getElementById('valTopRestaurant').textContent = topRestaurant;
    document.getElementById('valTopRestaurant').title = topRestaurantDisplay;

    // 2. Budget progress bar calculation (Always calculated based on current calendar month spend)
    const currentMonthSpend = calculateCurrentMonthSpend(allOrders);
    const budgetLimit = budgetSettings.monthly;
    const budgetPct = Math.min(100, Math.round((currentMonthSpend / budgetLimit) * 100));
    
    const budgetProgressBar = document.getElementById('budgetProgressBar');
    const budgetPanel = document.querySelector('.budget-panel');
    const budgetSpent = document.getElementById('budgetSpent');
    const budgetLimitText = document.getElementById('budgetLimitText');
    const budgetRemainingText = document.getElementById('budgetRemainingText');
    const budgetMsg = document.getElementById('budgetMsg');

    budgetSpent.textContent = `Spent: ₹${currentMonthSpend.toLocaleString('en-IN')}`;
    budgetLimitText.textContent = `Limit: ₹${budgetLimit.toLocaleString('en-IN')}`;
    budgetProgressBar.style.width = `${budgetPct}%`;

    const remaining = budgetLimit - currentMonthSpend;
    
    // Status text & colors
    budgetPanel.classList.remove('warning', 'danger');
    if (remaining < 0) {
      budgetPanel.classList.add('danger');
      budgetRemainingText.textContent = `₹${Math.abs(remaining).toLocaleString('en-IN')} over budget`;
      budgetRemainingText.style.color = 'var(--accent-pink)';
      budgetMsg.textContent = "🚨 Oh no! You have exceeded your monthly food delivery budget. Time to start cooking!";
    } else {
      budgetRemainingText.textContent = `₹${remaining.toLocaleString('en-IN')} left`;
      
      const ratio = currentMonthSpend / budgetLimit;
      if (ratio >= budgetSettings.alert_threshold) {
        budgetPanel.classList.add('warning');
        budgetRemainingText.style.color = 'var(--accent-orange)';
        budgetMsg.textContent = `⚠️ Warning: You've used ${budgetPct}% of your monthly food budget. Watch your spending!`;
      } else {
        budgetRemainingText.style.color = 'var(--accent-green)';
        budgetMsg.textContent = `✅ Great job! You are well within your monthly budget. Spend wisely.`;
      }
    }

    // 3. Render charts
    renderTimelineChart(filteredOrders);
    renderRestaurantChart(filteredOrders);

    // 4. Render short recent orders table
    renderRecentOrders(filteredOrders.slice(0, 5));
  };

  // Filter orders helper
  const filterOrdersByTimeframe = (orders, filter) => {
    const now = new Date();
    
    if (filter === 'week') {
      const oneWeekAgo = now.getTime() - (7 * 24 * 60 * 60 * 1000);
      return orders.filter(o => o.timestamp >= oneWeekAgo);
    } else if (filter === 'month') {
      // Filter current calendar month
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth();
      return orders.filter(o => {
        const d = new Date(o.timestamp);
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
      });
    }
    return orders; // 'all'
  };

  const calculateCurrentMonthSpend = (orders) => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    return orders
      .filter(o => {
        const d = new Date(o.timestamp);
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
      })
      .reduce((sum, o) => sum + o.amount, 0);
  };

  // --- RENDERING CHARTS (CHART.JS) ---
  const renderTimelineChart = (orders) => {
    if (timelineChartInstance) {
      timelineChartInstance.destroy();
    }

    // Aggregate spends by date
    const dateSpends = {};
    orders.forEach(o => {
      dateSpends[o.date] = (dateSpends[o.date] || 0) + o.amount;
    });

    // Generate dates based on active filter if dataset is empty
    let dates = Object.keys(dateSpends).sort();
    if (dates.length === 0) {
      dates = [new Date().toISOString().split('T')[0]];
      dateSpends[dates[0]] = 0;
    }

    // Format dates to friendly strings (e.g. "23 May")
    const labels = dates.map(d => {
      const dateObj = new Date(d);
      return dateObj.toLocaleDateString([], { day: 'numeric', month: 'short' });
    });
    
    const data = dates.map(d => dateSpends[d]);

    const ctx = document.getElementById('timelineChart').getContext('2d');
    
    // Create gradients for timeline
    const gradient = ctx.createLinearGradient(0, 0, 0, 250);
    gradient.addColorStop(0, 'rgba(255, 90, 95, 0.4)');
    gradient.addColorStop(1, 'rgba(255, 90, 95, 0.0)');

    timelineChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Daily Spend (₹)',
          data: data,
          borderColor: '#FF5A5F',
          borderWidth: 3,
          backgroundColor: gradient,
          fill: true,
          tension: 0.35,
          pointBackgroundColor: '#FC8019',
          pointBorderColor: '#FFF',
          pointHoverRadius: 6,
          pointRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: {
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            ticks: { color: '#9CA3AF', font: { size: 10 } }
          },
          y: {
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            ticks: { color: '#9CA3AF', font: { size: 10 } },
            beginAtZero: true
          }
        }
      }
    });
  };

  const renderRestaurantChart = (orders) => {
    if (restaurantChartInstance) {
      restaurantChartInstance.destroy();
    }

    // Aggregate spend by restaurant
    const restSpends = {};
    orders.forEach(o => {
      restSpends[o.restaurant] = (restSpends[o.restaurant] || 0) + o.amount;
    });

    const sortedRest = Object.keys(restSpends).sort((a, b) => restSpends[b] - restSpends[a]);
    
    let labels = [];
    let data = [];
    
    if (sortedRest.length === 0) {
      labels = ["No Data"];
      data = [1];
    } else if (sortedRest.length <= 4) {
      labels = sortedRest;
      data = sortedRest.map(r => restSpends[r]);
    } else {
      // Group top 4 and others
      labels = sortedRest.slice(0, 4);
      data = labels.map(r => restSpends[r]);
      
      const otherSpends = sortedRest.slice(4).reduce((sum, r) => sum + restSpends[r], 0);
      labels.push("Others");
      data.push(otherSpends);
    }

    const ctx = document.getElementById('restaurantChart').getContext('2d');
    
    // Curated neon colors for pie chart segments
    const colors = [
      '#FC8019', // Orange
      '#FF5A5F', // Pink
      '#8B5CF6', // Purple
      '#3B82F6', // Blue
      '#10B981', // Green
    ];

    restaurantChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: '#0E121E',
          hoverOffset: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: '#9CA3AF',
              padding: 15,
              font: { size: 11 }
            }
          }
        },
        cutout: '70%'
      }
    });
  };

  // --- RECENT ORDERS TABLE ---
  const renderRecentOrders = (orders) => {
    const tbody = document.getElementById('recentOrdersTableBody');
    tbody.innerHTML = '';
    
    if (orders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No orders synced yet. Please connect Swiggy or load demo data.</td></tr>';
      return;
    }
    
    orders.forEach(o => {
      const dateStr = new Date(o.timestamp).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${dateStr}</td>
        <td><strong>${o.restaurant}</strong></td>
        <td><span class="badge-swiggy">${o.platform}</span></td>
        <td class="amount-cell">₹${o.amount}</td>
        <td><code>${o.id}</code></td>
      `;
      tbody.appendChild(row);
    });
  };

  // --- ALL ORDERS TAB VIEW LOGIC ---
  const renderAllOrdersList = () => {
    const tbody = document.getElementById('allOrdersTableBody');
    const totalOrdersLabel = document.getElementById('totalOrdersLabel');
    const searchQuery = orderSearchInput.value.toLowerCase().trim();
    
    tbody.innerHTML = '';
    
    const filtered = allOrders.filter(o => 
      o.restaurant.toLowerCase().includes(searchQuery)
    );
    
    totalOrdersLabel.textContent = `Showing ${filtered.length} orders`;
    
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No matching orders found.</td></tr>';
      return;
    }
    
    filtered.forEach(o => {
      const dateStr = new Date(o.timestamp).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${dateStr}</td>
        <td><strong>${o.restaurant}</strong></td>
        <td><span class="badge-swiggy">${o.platform}</span></td>
        <td class="amount-cell">₹${o.amount}</td>
        <td><code>${o.id}</code></td>
      `;
      tbody.appendChild(row);
    });
  };

  // Bind order search box keyup
  orderSearchInput.addEventListener('keyup', renderAllOrdersList);

  // --- SETTINGS FORM LOGIC ---
  const populateSettingsForm = () => {
    monthlyBudgetInput.value = budgetSettings.monthly;
    alertThresholdInput.value = budgetSettings.alert_threshold;
  };

  // Form submit handler
  budgetForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const limit = parseInt(monthlyBudgetInput.value) || 5000;
    const threshold = parseFloat(alertThresholdInput.value) || 0.8;
    
    chrome.storage.local.set({
      budget: { monthly: limit, alert_threshold: threshold }
    }, () => {
      budgetSettings = { monthly: limit, alert_threshold: threshold };
      alert("Budget configuration saved successfully!");
      showSection('overview');
      loadDatabase();
    });
  });

  // Export database as JSON file
  btnExportData.addEventListener('click', () => {
    if (allOrders.length === 0) {
      alert("No data available to export.");
      return;
    }
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(allOrders, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", `kharcha_backup_${new Date().toISOString().split('T')[0]}.json`);
    dlAnchorElem.click();
  });

  // Import JSON backup file
  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const importedOrders = JSON.parse(event.target.result);
        if (!Array.isArray(importedOrders)) {
          alert("Invalid backup file. Content must be a JSON array of orders.");
          return;
        }
        
        // Merge and save
        chrome.storage.local.get(['orders'], (res) => {
          const existing = res.orders || [];
          // Simple merging logic
          const map = new Map();
          existing.forEach(o => map.set(o.id, o));
          importedOrders.forEach(o => {
            if (o.id && o.restaurant && o.amount !== undefined) {
              map.set(o.id, o);
            }
          });
          const merged = Array.from(map.values()).sort((a, b) => b.timestamp - a.timestamp);
          
          chrome.storage.local.set({ orders: merged }, () => {
            alert(`Imported ${importedOrders.length} orders. Successfully merged database.`);
            loadDatabase();
            showSection('overview');
          });
        });
      } catch (err) {
        alert("Failed to parse the JSON file. " + err.message);
      }
    };
    reader.readAsText(file);
  });

  // Wipe data in settings
  btnWipeData.addEventListener('click', () => {
    if (confirm("🚨 WARNING: This will permanently delete all your order records, configurations, and login session keys. There is no undo. Proceed?")) {
      chrome.runtime.sendMessage({ type: 'CLEAR_DATA' }, () => {
        alert("Database successfully wiped.");
        loadDatabase();
        showSection('overview');
      });
    }
  });

  // Run initial loading
  loadDatabase();
});
