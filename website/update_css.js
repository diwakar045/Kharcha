const fs = require('fs');
let css = fs.readFileSync('index.css', 'utf-8');

// Replace :root block
const newRoot = `:root {
  --bg: #F7F5F2;
  --surface: #FFFFFF;
  --surface-2: #F0EDE8;
  --border: #E5E0D8;
  --border-strong: #D1C9BE;

  --text: #1C1917;
  --text-2: #57534E;
  --text-3: #A8A29E;

  --accent: #FC8019;
  --accent-hover: #E8710A;
  --accent-light: rgba(252, 128, 25, 0.1);
  --accent-glow: linear-gradient(135deg, #FC8019, #FF5A5F);

  --success: #16A34A;
  --success-light: rgba(22, 163, 74, 0.1);
  --danger: #DC2626;
  --danger-light: rgba(220, 38, 38, 0.08);

  --orange: #FC8019;
  --pink: #FF5A5F;
  --purple: #7C3AED;
  --blue: #2563EB;

  --sidebar-w: 240px;
  --topbar-h: 72px;
  --radius: 12px;
  --radius-sm: 8px;
  --radius-lg: 16px;
  --shadow: 0 1px 3px rgba(0,0,0,0.06), 0 4px 12px rgba(0,0,0,0.04);
  --shadow-md: 0 4px 16px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04);
  --shadow-lg: 0 16px 48px rgba(0,0,0,0.14), 0 4px 16px rgba(0,0,0,0.06);

  --font: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --transition: 0.2s ease;

  /* NEW DASHBOARD TOKENS */
  --color-bg:             #FFFFFF;
  --color-white:          #FFFFFF;
  --color-border:         #E1E2E4;
  --color-text-primary:   #0B101E;
  --color-text-secondary: #4E5976;
  --color-text-tertiary:  #4E5976;
  --color-muted:          #6C7590;
  --color-blue:           #0050FF;
  --color-green:          #03875F;
  --color-orange:         #FF691A;
  --color-donut-1:        #2D62FE;
  --color-donut-2:        #FF6912;
  --color-donut-3:        #03874E;
  --color-donut-4:        #D9D9D9;
  --color-hover-bg:       #F5F6F7;
}`;

css = css.replace(/:root\s*\{[\s\S]*?--transition:\s*0\.2s\s*ease;\n\}/, newRoot);

// Remove the old STATE C DASHBOARD styles up to the NEW ONBOARDING CSS
css = css.replace(/\/\*\s*={50}\s*\n\s*STATE C — DASHBOARD\s*\n\s*={50}\s*\*\/[\s\S]*?(?=\/\*\s*={50}\s*\n\s*NEW ONBOARDING CSS)/, '/* STATE C DASHBOARD MOVED TO dashboard.css */\n\n');

fs.writeFileSync('index.css', css);
console.log("Updated index.css successfully");
