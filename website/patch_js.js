const fs = require('fs');
let js = fs.readFileSync('index.js', 'utf-8');

// 1. Replace renderDashboard
js = js.replace(/function renderDashboard\(\) \{[\s\S]*?updateSyncTime\(\);\n\}/, `let currentCalendarMonth = new Date();

function renderDashboard() {
  const filtered = filterOrders(state.orders, state.currentFilter);
  renderMetrics(filtered);
  renderBudget(filtered);
  renderCalendar(filtered);
  renderRecentOrders(filtered.slice(0, 10));
  renderSwiggyStatus();
  updateSyncTime();
}`);

// 2. Replace renderCharts through renderRecentOrders
const startStr = 'function renderCharts(orders) {';
const endStr = 'function renderAllOrdersTable(query) {';

const startIndex = js.indexOf(startStr);
const endIndex = js.indexOf(endStr);

if (startIndex !== -1 && endIndex !== -1) {
  const replacement = `function renderCalendar(orders) {
  const calGrid = document.getElementById('calendarDays');
  const monthYearLabel = document.getElementById('calMonthYear');
  if (!calGrid || !monthYearLabel) return;

  const year = currentCalendarMonth.getFullYear();
  const month = currentCalendarMonth.getMonth();

  monthYearLabel.textContent = currentCalendarMonth.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

  // Calculate days
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Aggregate spending by day
  const spendByDay = {};
  orders.forEach(o => {
    const d = new Date(o.date);
    if (d.getFullYear() === year && d.getMonth() === month) {
      spendByDay[d.getDate()] = (spendByDay[d.getDate()] || 0) + (o.amount || 0);
    }
  });

  calGrid.innerHTML = '';
  
  // Empty slots before first day
  for (let i = 0; i < firstDay; i++) {
    calGrid.innerHTML += '<div class="calendar-day empty"></div>';
  }

  // Days of month
  const today = new Date();
  for (let i = 1; i <= daysInMonth; i++) {
    const isToday = today.getDate() === i && today.getMonth() === month && today.getFullYear() === year;
    const spend = spendByDay[i] || 0;
    
    calGrid.innerHTML += \`<div class="calendar-day \${isToday ? 'today' : ''}">
      <span class="calendar-date">\${i}</span>
      <span class="calendar-spend \${spend === 0 ? 'zero' : ''}">\${spend > 0 ? '₹' + spend : '-'}</span>
    </div>\`;
  }
}

function renderRecentOrders(orders) {
  const tbody = document.getElementById('tbodyRecent');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!orders.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="td-empty">No orders yet. Connect Swiggy to see your data.</td></tr>';
    return;
  }

  orders.forEach(o => {
    const imgUrl = o.restaurant_image ? \`https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy,f_auto,q_auto,w_60,h_60,c_fill/\${o.restaurant_image}\` : '';
    const itemsText = (o.items && o.items.length > 0) ? esc(o.items.map(i => i.name).join(', ')) : 'Unknown items';
    
    const tr = document.createElement('tr');
    tr.innerHTML = \`
      <td class="restaurant-cell">
        <div class="restaurant-img-placeholder">
          \${imgUrl ? \`<img src="\${imgUrl}" class="restaurant-img" alt="Restaurant">\` : \`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path><line x1="6" y1="1" x2="6" y2="4"></line><line x1="10" y1="1" x2="10" y2="4"></line><line x1="14" y1="1" x2="14" y2="4"></line></svg>\`}
        </div>
        <span class="restaurant-name">\${esc(o.restaurant)}</span>
      </td>
      <td><div class="order-items" title="\${itemsText}">\${itemsText}</div></td>
      <td class="order-date">\${formatDate(o.date)}</td>
      <td class="order-amount">₹\${(o.amount || 0).toLocaleString('en-IN')}</td>
    \`;
    tr.addEventListener('click', () => openOrderDetails(o));
    tbody.appendChild(tr);
  });
}

`;
  js = js.substring(0, startIndex) + replacement + js.substring(endIndex);
}

// 3. Add calendar event listeners inside setupEventListeners
const setupEventsStart = 'function setupEventListeners() {';
const eventListenerCode = `
  const btnPrev = document.getElementById('calPrev');
  if (btnPrev) btnPrev.addEventListener('click', () => { currentCalendarMonth.setMonth(currentCalendarMonth.getMonth() - 1); renderDashboard(); });
  const btnNext = document.getElementById('calNext');
  if (btnNext) btnNext.addEventListener('click', () => { currentCalendarMonth.setMonth(currentCalendarMonth.getMonth() + 1); renderDashboard(); });
`;

if (js.includes('function setupEventListeners() {')) {
    js = js.replace('function setupEventListeners() {', 'function setupEventListeners() {' + eventListenerCode);
}

fs.writeFileSync('index.js', js);
console.log("Updated index.js successfully");
