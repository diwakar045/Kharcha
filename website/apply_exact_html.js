const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf-8');

const dashboardRegex = /<section id="state-dashboard" class="state hidden">[\s\S]*?<\/section>/;

const newDashboardHtml = `<section id="state-dashboard" class="state hidden">
<div class="layout">

  <!-- ╔══════════════════════════════╗
       ║  SIDENAV                     ║
       ╚══════════════════════════════╝ -->
  <nav class="sidenav">
    <div class="logo-area">
      <div class="logo-lockup">
        <svg class="logo-icon" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M6.51685 19.1837C6.51685 19.6345 6.15137 20 5.70053 20H0.816327C0.365483 20 0 19.6345 0 19.1837V13.9346C0 13.4838 0.365482 13.1183 0.816326 13.1183H6.51685V19.1837Z" fill="#0050FF"/>
          <path d="M20 2.36559L19.9991 2.4979C19.9815 3.8649 19.6918 5.21659 19.1448 6.48038C18.5801 7.78496 17.7524 8.97044 16.7091 9.96892C16.0829 10.5682 15.3863 11.0929 14.6346 11.5336C14.183 11.7984 14.038 12.4028 14.3604 12.8154L18.8731 18.5889C19.2926 19.1256 18.909 19.9097 18.2278 19.9079L12.2873 19.8928C12.0389 19.8922 11.8044 19.7786 11.65 19.5841L6.51685 13.1183V6.88172H8.76331C9.38444 6.8831 9.99807 6.76633 10.5706 6.5394C11.1433 6.31237 11.6638 5.9796 12.1021 5.5601C12.5405 5.14061 12.8882 4.64252 13.1254 4.09442C13.3626 3.54656 13.4846 2.95935 13.4847 2.36636C13.4839 2.36559 13.4831 2.36482V0.816326C13.4831 0.365482 13.8486 0 14.2995 0H19.1837C19.6345 0 20 0.365482 20 0.816326V2.36559Z" fill="#0050FF"/>
          <path d="M6.51685 6.88172H0.816327C0.365483 6.88172 0 6.51624 0 6.06539V0.816327C0 0.365483 0.365482 0 0.816326 0H5.70053C6.15137 0 6.51685 0.365482 6.51685 0.816326V6.88172Z" fill="#0050FF"/>
        </svg>
        <svg class="logo-wordmark" viewBox="28 0 103 20" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M39.724 19.6793L31.9806 9.71574L39.4804 0.564445H44.7329L36.2855 10.5009V8.76812L45.0036 19.6793H39.724ZM28.1631 19.6793V0.564445H32.4138V19.6793H28.1631Z" fill="#0050FF"/>
          <path d="M55.2942 19.6793V12.1795C55.2942 11.4936 55.0776 10.9431 54.6444 10.528C54.2292 10.0948 53.6968 9.87819 53.047 9.87819C52.5957 9.87819 52.1986 9.97746 51.8557 10.176C51.5127 10.3565 51.242 10.6273 51.0434 10.9883C50.8449 11.3312 50.7456 11.7283 50.7456 12.1795L49.1482 11.3944C49.1482 10.3655 49.3648 9.46304 49.798 8.68689C50.2312 7.91075 50.8359 7.3151 51.612 6.89995C52.3881 6.46676 53.2816 6.25016 54.2924 6.25016C55.3213 6.25016 56.2237 6.46676 56.9999 6.89995C57.776 7.3151 58.3717 7.90172 58.7868 8.65982C59.22 9.39986 59.4366 10.2663 59.4366 11.259V19.6793H55.2942ZM46.6032 19.6793V0.0229492H50.7456V19.6793H46.6032Z" fill="#0050FF"/>
          <path d="M67.3226 19.95C66.1132 19.95 65.0303 19.6522 64.0736 19.0566C63.135 18.4609 62.3859 17.6487 61.8264 16.6198C61.2849 15.591 61.0142 14.4177 61.0142 13.1001C61.0142 11.7824 61.2849 10.6092 61.8264 9.58036C62.3859 8.55152 63.135 7.73927 64.0736 7.14363C65.0303 6.54798 66.1132 6.25016 67.3226 6.25016C68.207 6.25016 69.0012 6.42163 69.7052 6.76458C70.4272 7.10753 71.0138 7.58585 71.465 8.19955C71.9163 8.79519 72.169 9.48109 72.2231 10.2572V15.9429C72.169 16.7191 71.9163 17.414 71.465 18.0277C71.0318 18.6234 70.4542 19.0927 69.7323 19.4356C69.0103 19.7785 68.207 19.95 67.3226 19.95ZM68.1619 16.2137C69.0464 16.2137 69.7593 15.9249 70.3008 15.3473C70.8423 14.7517 71.1131 14.0026 71.1131 13.1001C71.1131 12.4864 70.9867 11.9449 70.734 11.4756C70.4994 11.0063 70.1564 10.6453 69.7052 10.3926C69.272 10.1219 68.7666 9.98649 68.189 9.98649C67.6114 9.98649 67.097 10.1219 66.6457 10.3926C66.2125 10.6453 65.8606 11.0063 65.5898 11.4756C65.3371 11.9449 65.2108 12.4864 65.2108 13.1001C65.2108 13.6957 65.3371 14.2282 65.5898 14.6975C65.8425 15.1668 66.1945 15.5368 66.6457 15.8076C67.097 16.0783 67.6024 16.2137 68.1619 16.2137ZM70.9506 19.6793V16.1325L71.5733 12.9376L70.9506 9.74281V6.52091H75.0118V19.6793H70.9506Z" fill="#0050FF"/>
          <path d="M77.6578 19.6793V6.52091H81.8002V19.6793H77.6578ZM81.8002 12.4503L80.0674 11.0966C80.4104 9.56231 80.988 8.37102 81.8002 7.52268C82.6125 6.67433 83.7406 6.25016 85.1846 6.25016C85.8163 6.25016 86.3668 6.34943 86.8361 6.54798C87.3235 6.72848 87.7477 7.01728 88.1087 7.41438L85.6448 10.528C85.4643 10.3294 85.2387 10.176 84.968 10.0677C84.6972 9.95941 84.3904 9.90526 84.0474 9.90526C83.3615 9.90526 82.811 10.1219 82.3959 10.5551C81.9988 10.9702 81.8002 11.6019 81.8002 12.4503Z" fill="#0050FF"/>
          <path d="M94.9338 19.9771C93.5801 19.9771 92.3527 19.6793 91.2517 19.0836C90.1506 18.488 89.2842 17.6667 88.6525 16.6198C88.0207 15.5729 87.7049 14.3997 87.7049 13.1001C87.7049 11.7824 88.0207 10.6092 88.6525 9.58036C89.3023 8.53347 90.1777 7.7122 91.2787 7.11655C92.3798 6.52091 93.6162 6.22308 94.988 6.22308C96.0168 6.22308 96.9554 6.40358 97.8038 6.76458C98.6702 7.10753 99.4373 7.63097 100.105 8.33492L97.4518 10.9883C97.145 10.6453 96.784 10.3926 96.3688 10.2302C95.9717 10.0677 95.5114 9.98649 94.988 9.98649C94.3923 9.98649 93.8599 10.1219 93.3906 10.3926C92.9393 10.6453 92.5783 11.0063 92.3076 11.4756C92.0549 11.9268 91.9285 12.4593 91.9285 13.073C91.9285 13.6867 92.0549 14.2282 92.3076 14.6975C92.5783 15.1668 92.9483 15.5368 93.4176 15.8076C93.8869 16.0783 94.4104 16.2137 94.988 16.2137C95.5295 16.2137 96.0078 16.1234 96.423 15.9429C96.8562 15.7444 97.2262 15.4736 97.533 15.1307L100.159 17.784C99.4734 18.506 98.6972 19.0566 97.8308 19.4356C96.9645 19.7966 95.9988 19.9771 94.9338 19.9771Z" fill="#0050FF"/>
          <path d="M110.423 19.6793V12.1795C110.423 11.4936 110.207 10.9431 109.773 10.528C109.358 10.0948 108.826 9.87819 108.176 9.87819C107.725 9.87819 107.328 9.97746 106.985 10.176C106.642 10.3565 106.371 10.6273 106.172 10.9883C105.974 11.3312 105.875 11.7283 105.875 12.1795L104.277 11.3944C104.277 10.3655 104.494 9.46304 104.927 8.68689C105.36 7.91075 105.965 7.3151 106.741 6.89995C107.517 6.46676 108.411 6.25016 109.421 6.25016C110.45 6.25016 111.353 6.46676 112.129 6.89995C112.905 7.3151 113.501 7.90172 113.916 8.65982C114.349 9.39986 114.566 10.2663 114.566 11.259V19.6793H110.423ZM101.732 19.6793V0.0229492H105.875V19.6793H101.732Z" fill="#0050FF"/>
          <path d="M122.452 19.95C121.242 19.95 120.159 19.6522 119.203 19.0566C118.264 18.4609 117.515 17.6487 116.955 16.6198C116.414 15.591 116.143 14.4177 116.143 13.1001C116.143 11.7824 116.414 10.6092 116.955 9.58036C117.515 8.55152 118.264 7.73927 119.203 7.14363C120.159 6.54798 121.242 6.25016 122.452 6.25016C123.336 6.25016 124.13 6.42163 124.834 6.76458C125.556 7.10753 126.143 7.58585 126.594 8.19955C127.045 8.79519 127.298 9.48109 127.352 10.2572V15.9429C127.298 16.7191 127.045 17.414 126.594 18.0277C126.161 18.6234 125.583 19.0927 124.861 19.4356C124.139 19.7785 123.336 19.95 122.452 19.95ZM123.291 16.2137C124.175 16.2137 124.888 15.9249 125.43 15.3473C125.971 14.7517 126.242 14.0026 126.242 13.1001C126.242 12.4864 126.116 11.9449 125.863 11.4756C125.628 11.0063 125.285 10.6453 124.834 10.3926C124.401 10.1219 123.896 9.98649 123.318 9.98649C122.74 9.98649 122.226 10.1219 121.775 10.3926C121.342 10.6453 120.99 11.0063 120.719 11.4756C120.466 11.9449 120.34 12.4864 120.34 13.1001C120.34 13.6957 120.466 14.2282 120.719 14.6975C120.972 15.1668 121.323 15.5368 121.775 15.8076C122.226 16.0783 122.731 16.2137 123.291 16.2137ZM126.08 19.6793V16.1325L126.702 12.9376L126.08 9.74281V6.52091H130.141V19.6793H126.08Z" fill="#0050FF"/>
        </svg>
      </div>
    </div>
    
    <div class="content-area">
      <div class="nav-group">
        <div class="nav-item" data-section="overview" id="navOverview">
          <div class="nav-icon">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M7.13067 11.2501H3.9015C3.47367 11.2525 3.06418 11.4242 2.7625 11.7276C2.46083 12.0309 2.2915 12.4414 2.2915 12.8692V16.0984C2.29129 16.3099 2.33278 16.5194 2.41361 16.7148C2.49444 16.9102 2.61303 17.0878 2.76257 17.2373C2.91212 17.3869 3.08969 17.5055 3.28513 17.5863C3.48056 17.6671 3.69002 17.7086 3.9015 17.7084H7.13067C7.55857 17.7089 7.9692 17.5396 8.27255 17.2379C8.57591 16.9361 8.74724 16.5263 8.749 16.0984V12.8692C8.74922 12.6567 8.70751 12.4461 8.62626 12.2497C8.54501 12.0532 8.42581 11.8747 8.27549 11.7244C8.12517 11.5741 7.94668 11.4549 7.75024 11.3737C7.5538 11.2924 7.34326 11.2507 7.13067 11.2509M7.13067 2.29175H3.9015C3.69002 2.29153 3.48056 2.33302 3.28513 2.41386C3.08969 2.49469 2.91212 2.61327 2.76257 2.76282C2.61303 2.91236 2.49444 3.08994 2.41361 3.28537C2.33278 3.4808 2.29129 3.69026 2.2915 3.90175V7.13092C2.29106 7.55882 2.46028 7.96944 2.76207 8.2728C3.06386 8.57615 3.47361 8.74748 3.9015 8.74925H7.13067C7.34326 8.74947 7.5538 8.70776 7.75024 8.62651C7.94668 8.54526 8.12517 8.42606 8.27549 8.27574C8.42581 8.12542 8.54501 7.94693 8.62626 7.75048C8.70751 7.55404 8.74922 7.3435 8.749 7.13092V3.90175C8.74724 3.47385 8.57591 3.0641 8.27255 2.76231C7.9692 2.46052 7.55857 2.2913 7.13067 2.29175ZM16.0982 2.29175H12.869C12.4411 2.2913 12.0305 2.46052 11.7271 2.76231C11.4238 3.0641 11.2524 3.47385 11.2507 3.90175V7.13092C11.2509 7.56006 11.4215 7.97156 11.7249 8.27501C12.0284 8.57845 12.4399 8.74903 12.869 8.74925H16.0982C16.5261 8.74748 16.9358 8.57615 17.2376 8.2728C17.5394 7.96944 17.7086 7.55882 17.7082 7.13092V3.90175C17.7084 3.69026 17.6669 3.4808 17.5861 3.28537C17.5052 3.08994 17.3866 2.91236 17.2371 2.76282C17.0876 2.61327 16.91 2.49469 16.7146 2.41386C16.5191 2.33302 16.3097 2.29153 16.0982 2.29175ZM14.479 11.2501C13.6226 11.2501 12.8012 11.5903 12.1956 12.1959C11.5901 12.8015 11.2498 13.6228 11.2498 14.4792C11.2498 15.3357 11.5901 16.157 12.1956 16.7626C12.8012 17.3682 13.6226 17.7084 14.479 17.7084C15.3354 17.7084 16.1568 17.3682 16.7624 16.7626C17.368 16.157 17.7082 15.3357 17.7082 14.4792C17.7082 13.6228 17.368 12.8015 16.7624 12.1959C16.1568 11.5903 15.3354 11.2501 14.479 11.2501Z" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
          <span class="nav-label active">Dashboard</span>
        </div>
        <div class="nav-item" data-section="orders" id="navOrders">
          <div class="nav-icon">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M2.5 6.25H17.5L16.6667 17.5H3.33333L2.5 6.25Z" stroke="#6C768F" stroke-width="1.5" stroke-linejoin="round"/>
              <path d="M6.6665 7.91667V2.5H13.3332V7.91667" stroke="#6C768F" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M6.6665 14.1667H13.3332" stroke="#6C768F" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </div>
          <span class="nav-label inactive">Orders</span>
        </div>
        <div class="nav-item" data-section="settings" id="navSettings">
          <div class="nav-icon">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M18 10C18 11.0506 17.7931 12.0909 17.391 13.0615C16.989 14.0321 16.3997 14.914 15.6569 15.6569C14.914 16.3997 14.0321 16.989 13.0615 17.391C12.0909 17.7931 11.0506 18 10 18C8.94943 18 7.90914 17.7931 6.93853 17.391C5.96793 16.989 5.08601 16.3997 4.34315 15.6569C3.60028 14.914 3.011 14.0321 2.60896 13.0615C2.20693 12.0909 2 11.0506 2 10C2 7.87827 2.84285 5.84344 4.34315 4.34315C5.84344 2.84285 7.87827 2 10 2C12.1217 2 14.1566 2.84285 15.6569 4.34315C17.1571 5.84344 18 7.87827 18 10Z" stroke="#6C768F" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M7.3335 6H12.6668M7.3335 8.46933H12.6668M11.1113 14.8889L7.3335 10.9387H8.66683C11.6304 10.9387 11.6304 6 8.66683 6" stroke="#6C768F" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
          <span class="nav-label inactive">Budget Settings</span>
        </div>
      </div>

      <div class="budget-panel">
        <div class="budget-header">
          <span class="budget-title">Monthly Budget</span>
          <svg class="arrow-icon" width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M3.3332 10.8332V9.16657H13.3332L8.74987 4.58324L9.9332 3.3999L16.5332 9.9999L9.9332 16.5999L8.74987 15.4166L13.3332 10.8332H3.3332Z" fill="#4E5976"/>
          </svg>
        </div>
        <div class="budget-body">
          <div class="amount-row">
            <div class="amount-main">
              <span class="rupee-large">₹</span>
              <span class="amount-value" id="bSpent">0</span>
            </div>
            <div class="amount-total">
              <span class="slash">/</span>
              <div class="total-wrap">
                <span class="rupee-small">₹</span>
                <span class="total-value" id="bLimit">0</span>
              </div>
            </div>
          </div>
          <div class="progress-section">
            <div class="progress-track">
              <div class="progress-fill" id="progressFill" style="width:0%"></div>
            </div>
            <span class="progress-label" id="budgetMsg">0% used</span>
          </div>
        </div>
      </div>
    </div>
  </nav>

  <!-- ╔══════════════════════╗
       ║  MAIN CONTENT AREA   ║
       ╚══════════════════════╝ -->
  <main class="main" id="panel-overview">

    <!-- Top bar -->
    <header class="topbar">
      <h1 class="topbar-title" id="pageTitle">Dashboard</h1>
      <div class="topbar-actions">
        
        <!-- Filter Dropdown (From Source 3) -->
        <div class="dropdown-wrapper" id="dd" style="display:none;">
          <button class="dropdown-trigger" id="trigger" aria-haspopup="listbox" aria-expanded="false">
            <span id="trigger-label">This Month</span>
            <svg class="trigger-chevron" width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M2.5 4.5L6 8L9.5 4.5" stroke="#4e5976" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          <div class="dropdown-panel" id="panel" role="listbox" aria-label="Time range">
            <div class="dropdown-item selected" role="option" data-value="This Month" tabindex="0" aria-selected="true">
              <span class="item-label">This Month</span>
              <svg class="item-check" width="12" height="11" viewBox="0 0 12 11" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M1.5 5.5L4.5 8.5L10.5 2.5" stroke="#0b101e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
          </div>
        </div>

        <!-- Sync CTA -->
        <button class="btn-primary" id="btnSidebarSync">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
             <path d="M12.5 4.5v-3m0 3h-3m3 0A6.5 6.5 0 0 0 3.5 8m1 3.5v3m0-3h3m-3 0A6.5 6.5 0 0 0 12.5 8" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          Sync now
        </button>
      </div>
    </header>

    <!-- Scrollable content -->
    <div class="content">

      <!-- ── STAT CARDS ── -->
      <div class="stats-row">
        <!-- Total Spend -->
        <div class="stat-card">
          <div>
            <div class="stat-label">Total Spend</div>
            <div class="stat-sublabel">This Month</div>
          </div>
          <div>
            <div class="stat-value-row">
              <span class="stat-currency">₹</span>
              <span class="stat-rupee" id="mTotalSpend">0</span>
            </div>
          </div>
        </div>

        <!-- Orders -->
        <div class="stat-card">
          <div>
            <div class="stat-label">Orders</div>
            <div class="stat-sublabel">This Month</div>
          </div>
          <div>
            <div class="stat-value-row">
              <span class="stat-rupee" id="mOrderCount">0</span>
            </div>
          </div>
        </div>

        <!-- Average Order Value -->
        <div class="stat-card">
          <div>
            <div class="stat-label">Average Order Value</div>
            <div class="stat-sublabel">This Month</div>
          </div>
          <div>
            <div class="stat-value-row">
              <span class="stat-currency">₹</span>
              <span class="stat-rupee" id="mAvgOrder">0</span>
            </div>
          </div>
        </div>
      </div><!-- /stats-row -->

      <!-- ── MIDDLE ROW: Calendar + Donut ── -->
      <div class="middle-row">

        <!-- Calendar card -->
        <div class="calendar-card">
          <div class="calendar-header">
            <div class="calendar-nav">
              <button class="cal-arrow" id="calPrev">
                <svg width="7" height="11" viewBox="0 0 7 11" fill="none"><path d="M6 1L1 5.5 6 10" stroke="#6C7590" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
              <span class="cal-month" id="calMonthYear">Month</span>
              <button class="cal-arrow" id="calNext">
                <svg width="7" height="11" viewBox="0 0 7 11" fill="none"><path d="M1 1l5 4.5L1 10" stroke="#E1E2E4" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
            </div>
            <div class="cal-view-btns">
              <button class="cal-view-btn active">Monthly</button>
            </div>
          </div>

          <!-- Calendar Grid -->
          <div class="calendar-grid" id="calendarDays">
            <!-- Dynamically populated -->
          </div>
        </div>

        <!-- Donut card -->
        <div class="donut-card">
          <div>
            <div class="donut-title">Top Restaurants</div>
            <div class="donut-sublabel">This Month</div>
          </div>

          <!-- SVG Donut chart  240×240 -->
          <div class="donut-chart-wrap" id="donutChartWrap">
            <svg class="donut-svg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
              <circle cx="100" cy="100" r="70" fill="none" stroke="#2D62FE" stroke-width="28" stroke-dasharray="0 440" stroke-dashoffset="0"/>
              <circle cx="100" cy="100" r="56" fill="white"/>
            </svg>
          </div>

          <!-- Legend -->
          <div class="donut-legend" id="donutLegendWrap">
            <!-- Dynamically populated -->
          </div>
        </div>

      </div><!-- /middle-row -->

      <!-- ── RECENT ORDERS TABLE ── -->
      <div class="orders-card">
        <div class="orders-header">
          <span class="orders-title">Recent orders</span>
          <button class="view-all" id="btnViewAll">View all</button>
        </div>

        <table class="orders-table">
          <thead>
            <tr>
              <th style="padding-left:12px;">RESTAURANT</th>
              <th></th>
              <th></th>
              <th style="text-align:right;">AMOUNT</th>
              <th style="text-align:right;padding-right:12px;">DATE</th>
            </tr>
          </thead>
          <tbody id="tbodyRecent">
            <!-- Dynamically populated -->
          </tbody>
        </table>
      </div><!-- /orders-card -->

    </div><!-- /content -->
  </main>
  
  <main class="main hidden panel-section" id="panel-orders">
    <div class="content">
      <div class="card" style="margin-top:20px;">
        <table class="orders-table">
          <thead>
            <tr>
              <th style="padding-left:12px;">RESTAURANT</th>
              <th></th>
              <th></th>
              <th style="text-align:right;">AMOUNT</th>
              <th style="text-align:right;padding-right:12px;">DATE</th>
            </tr>
          </thead>
          <tbody id="tbodyAllOrders">
          </tbody>
        </table>
      </div>
    </div>
  </main>

  <main class="main hidden panel-section" id="panel-settings">
    <div class="content">
      <div class="card" style="margin-top:20px;">
        <h3>Budget Settings</h3>
        <form id="budgetForm" style="display:flex;flex-direction:column;gap:16px;max-width:300px;margin-top:16px;">
          <div>
            <label style="display:block;margin-bottom:4px;">Monthly Budget (₹)</label>
            <input type="number" id="inputBudget" class="input" />
          </div>
          <div>
            <label style="display:block;margin-bottom:4px;">Alert Threshold</label>
            <select id="inputThreshold" class="input">
              <option value="0.5">50%</option>
              <option value="0.8">80%</option>
              <option value="0.9">90%</option>
              <option value="1.0">100%</option>
            </select>
          </div>
          <button type="submit" class="btn btn-primary">Save Settings</button>
        </form>
      </div>
    </div>
  </main>
</div><!-- /layout -->
</section>`;

html = html.replace(dashboardRegex, newDashboardHtml);

fs.writeFileSync('index.html', html);
console.log('index.html updated successfully.');
