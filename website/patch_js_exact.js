const fs = require('fs');

let js = fs.readFileSync('index.js', 'utf-8');

// 1. Update renderDashboard to call renderDonut instead of just ignoring it
if (js.includes('renderCalendar(filtered);')) {
  js = js.replace('renderCalendar(filtered);', 'renderCalendar(filtered);\n  renderDonut(filtered);');
}

// 2. We need to add the renderDonut function, and replace the old renderRecentOrders and renderAllOrdersTable
const replaceFuncs = `
function renderDonut(orders) {
  const chartWrap = document.getElementById('donutChartWrap');
  const legendWrap = document.getElementById('donutLegendWrap');
  if (!chartWrap || !legendWrap) return;

  const byRest = {};
  orders.forEach(o => {
    if (o.restaurant) byRest[o.restaurant] = (byRest[o.restaurant] || 0) + (o.amount || 0);
  });

  const sorted = Object.entries(byRest).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((sum, e) => sum + e[1], 0) || 1;

  // Group top 3, rest into 'Others'
  const top3 = sorted.slice(0, 3);
  let othersAmt = sorted.slice(3).reduce((sum, e) => sum + e[1], 0);
  
  const groups = top3.map(e => ({ name: e[0], amount: e[1] }));
  if (othersAmt > 0 || groups.length === 0) {
    groups.push({ name: 'Others', amount: othersAmt });
  }

  const COLORS = ['#2D62FE', '#FF6912', '#03874E', '#D9D9D9'];
  const CIRCUMFERENCE = 440; // 2 * PI * 70
  
  let chartHTML = \`<svg class="donut-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">\`;
  let legendHTML = '';
  
  let currentOffset = 0;

  groups.forEach((g, i) => {
    const pct = g.amount / total;
    const dashLength = pct * CIRCUMFERENCE;
    const color = COLORS[i % COLORS.length];
    
    chartHTML += \`<circle cx="100" cy="100" r="70" fill="none" stroke="\${color}" stroke-width="28" stroke-dasharray="\${dashLength} 440" stroke-dashoffset="-\${currentOffset}"/>\`;
    currentOffset += dashLength;
    
    legendHTML += \`
      <div class="legend-row">
        <div class="legend-dot" style="background:\${color};"></div>
        <span class="legend-name">\${esc(g.name)}</span>
        <span class="legend-pct">\${Math.round(pct * 100)}%</span>
      </div>\`;
  });
  
  chartHTML += \`<circle cx="100" cy="100" r="56" fill="white"/></svg>\`;

  chartWrap.innerHTML = chartHTML;
  legendWrap.innerHTML = legendHTML;
}

function renderRecentOrders(orders) {
  const tbody = document.getElementById('tbodyRecent');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!orders.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="td-empty">No orders yet. Connect Swiggy to see your data.</td></tr>';
    return;
  }

  orders.forEach(o => {
    tbody.appendChild(createOrderRowHTML(o));
  });
}

function renderAllOrdersTable(query) {
  const tbody = document.getElementById('tbodyAllOrders');
  const countEl = document.getElementById('ordersCountText');
  if (!tbody) return;

  const filtered = query
    ? state.orders.filter(o => (o.restaurant || '').toLowerCase().includes(query))
    : state.orders;

  if (countEl) countEl.textContent = \`\${filtered.length} order\${filtered.length !== 1 ? 's' : ''}\`;

  tbody.innerHTML = '';

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="td-empty">No orders found.</td></tr>';
    return;
  }

  filtered.forEach(o => {
    tbody.appendChild(createOrderRowHTML(o));
  });
}

function createOrderRowHTML(o) {
  const imgUrl = o.restaurant_image ? \`https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy,f_auto,q_auto,w_60,h_60,c_fill/\${o.restaurant_image}\` : '';
  const initial = o.restaurant ? o.restaurant.charAt(0).toUpperCase() : '?';
  const COLORS = ['#2D62FE', '#FF6912', '#03874E', '#D9D9D9'];
  const bgColor = COLORS[(initial.charCodeAt(0) || 0) % COLORS.length];

  const tr = document.createElement('tr');
  tr.innerHTML = \`
    <td colspan="3">
      <div class="restaurant-cell">
        <div class="rest-avatar" style="background:\${bgColor};">
          \${imgUrl ? \`<img src="\${imgUrl}" alt="">\` : initial}
        </div>
        <div class="rest-name">\${esc(o.restaurant)}</div>
      </div>
    </td>
    <td style="text-align:right;">
      <div class="amount-cell" style="justify-content:flex-end;">
        <span class="symbol">₹</span><span>\${(o.amount || 0).toLocaleString('en-IN')}</span>
      </div>
    </td>
    <td class="date-cell" style="text-align:right;padding-right:12px;">\${formatDate(o.date)}</td>
  \`;
  tr.addEventListener('click', () => openOrderDetails(o));
  return tr;
}
`;

// Replace renderRecentOrders and renderAllOrdersTable entirely
const startIdx = js.indexOf('function renderRecentOrders');
const endIdx = js.indexOf('function renderSwiggyStatus');

if (startIdx !== -1 && endIdx !== -1) {
  js = js.substring(0, startIdx) + replaceFuncs + '\n' + js.substring(endIdx);
}

fs.writeFileSync('index.js', js);
console.log('index.js patched successfully');
