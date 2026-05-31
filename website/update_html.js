const fs = require('fs');
let html = fs.readFileSync('index.html', 'utf-8');

// 1. Insert dashboard.css link if not present
if (!html.includes('href="dashboard.css"')) {
    html = html.replace('</title>', '</title>\n  <link rel="stylesheet" href="dashboard.css" />');
}

// 2. Replace everything inside <section class="state hidden" id="state-dashboard"> ... </section>
const newDashboardHTML = `<section class="state hidden" id="state-dashboard">
    <div class="app-layout">
      <!-- Web Component Sidebar -->
      <kharcha-sidebar id="appSidebar"></kharcha-sidebar>

      <main class="content">
        <div class="header">
          <div class="header-left">
            <h1 id="pageTitle">Overview</h1>
            <p id="pageSub">Your food spending at a glance</p>
          </div>
          <div class="header-right" id="topbarRight">
            <div class="filter-group" id="timeFilter">
              <button class="filter-btn" data-filter="week">Week</button>
              <button class="filter-btn active" data-filter="month">Month</button>
              <button class="filter-btn" data-filter="all">All Time</button>
            </div>
            <!-- Swiggy CTA can be appended here if needed -->
            <div class="swiggy-header-cta" id="swiggyHeaderCta"></div>
          </div>
        </div>

        <div class="dashboard" id="panel-overview">
          
          <!-- Top Row (Stats + Calendar) -->
          <div class="top-row">
            
            <!-- Stats Column -->
            <div class="stats-col">
              <div class="stats-row">
                <div class="stat-card">
                  <div class="stat-icon icon-blue">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
                  </div>
                  <div class="stat-info">
                    <span class="stat-label">Total Spend</span>
                    <span class="stat-value" id="mTotalSpend">₹0</span>
                  </div>
                </div>
                <div class="stat-card">
                  <div class="stat-icon icon-green">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
                  </div>
                  <div class="stat-info">
                    <span class="stat-label">Total Orders</span>
                    <span class="stat-value" id="mOrderCount">0</span>
                  </div>
                </div>
              </div>

              <!-- Monthly Budget Card -->
              <div class="budget-card" id="budgetCard">
                <div class="budget-header">
                  <span class="budget-title">Monthly Budget</span>
                  <span class="budget-remaining" id="bRemaining">₹5,000 left</span>
                </div>
                <div class="budget-bar-container">
                  <div class="budget-bar-fill" id="progressFill" style="width: 0%;"></div>
                </div>
                <div class="budget-details">
                  <span id="bSpent">₹0</span>
                  <span id="bLimit">₹5,000</span>
                </div>
              </div>
            </div>

            <!-- Calendar Card -->
            <div class="calendar-card">
              <div class="calendar-header">
                <span class="calendar-title">Calendar</span>
                <div class="calendar-nav">
                  <button class="calendar-nav-btn" id="calPrev">&lt;</button>
                  <span class="calendar-month-year" id="calMonthYear">May 2026</span>
                  <button class="calendar-nav-btn" id="calNext">&gt;</button>
                </div>
              </div>
              <div class="calendar-grid">
                <!-- Days of week -->
                <div class="calendar-day-header">Sun</div>
                <div class="calendar-day-header">Mon</div>
                <div class="calendar-day-header">Tue</div>
                <div class="calendar-day-header">Wed</div>
                <div class="calendar-day-header">Thu</div>
                <div class="calendar-day-header">Fri</div>
                <div class="calendar-day-header">Sat</div>
                <!-- calendar days injected by JS -->
              </div>
              <div class="calendar-grid" id="calendarDays"></div>
            </div>

          </div>

          <!-- Bottom Row (Recent Orders) -->
          <div class="bottom-row">
            <div class="recent-orders-card">
              <div class="orders-header">
                <span class="orders-title">Recent Orders</span>
                <a href="#" class="view-all-link" id="btnViewAll">View All</a>
              </div>
              <div class="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Restaurant</th>
                      <th>Order Items</th>
                      <th>Date</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody id="tbodyRecent">
                    <!-- Dynamic Rows -->
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  </section>`;

// Replace old state-dashboard with new Dashboard HTML
const dashboardRegex = /<section class="state hidden" id="state-dashboard">[\s\S]*?<\/section>/;
html = html.replace(dashboardRegex, newDashboardHTML);

// Ensure sidebar.js is imported
if (!html.includes('sidebar.js')) {
    html = html.replace('<script src="index.js"></script>', '<script type="module" src="components/sidebar.js"></script>\n  <script src="index.js"></script>');
}

fs.writeFileSync('index.html', html);
console.log("Updated index.html successfully");
