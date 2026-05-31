const fs = require('fs');

let js = fs.readFileSync('index.js', 'utf-8');

js = js.replace(/setText\('mTotalSpend', '₹' \+ /g, "setText('mTotalSpend', ");
js = js.replace(/setText\('mAvgOrder', '₹' \+ /g, "setText('mAvgOrder', ");
js = js.replace(/setText\('bSpent', '₹' \+ /g, "setText('bSpent', ");
js = js.replace(/setText\('bLimit', '₹' \+ /g, "setText('bLimit', ");

fs.writeFileSync('index.js', js);
console.log('Fixed rupee prefixes in index.js');
