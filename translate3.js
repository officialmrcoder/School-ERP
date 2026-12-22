const fs = require('fs');
const path = require('path');

const replacements = [
  [/CNIC mein abhi (.*?) digits hain - poore 13 digits required hain\. Format: XXXXX-XXXXXXX-X\. Jab tak CNIC sahi na ho admission nahi hoga\./g, 'CNIC currently has \ digits. Exactly 13 digits are required. Format: XXXXX-XXXXXXX-X.'],
  ['CNIC zaroori hai - bina CNIC ke admission nahi hoga', 'CNIC is required for admission'],
  ['Amount received zaroori hai - 0 hoga to admission nahi hoga', 'Amount received is required (cannot be 0)'],
  ['Please select Class and Session first., phir roll number - student load hoga', 'Please select Class, Session, and Roll Number to load student.'],
  ['Sirf is month ya pichle unpaid months ki fee collect ho sakti hai - future month nahi', 'Only current or previous unpaid months can be collected (no future months).'],
  ['Yeh feature student ka <strong>sara record permanently delete</strong> kar deta hai - fee history, attendance, test marks sab kuch. Yeh action dobara undo nahi ho sakta.', 'This feature will <strong>permanently delete</strong> the student complete record including fee history, attendance, and test marks. This action cannot be undone.']
];

function walkDir(dir) {
  let files = [];
  const items = fs.readdirSync(dir);
  for (const item of items) {
    if (item === 'node_modules' || item === '.next') continue;
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      files = files.concat(walkDir(fullPath));
    } else if (fullPath.endsWith('.js') || fullPath.endsWith('.jsx')) {
      files.push(fullPath);
    }
  }
  return files;
}

const allFiles = walkDir('./app');

let totalReplaced = 0;

for (const file of allFiles) {
  let content = fs.readFileSync(file, 'utf8');
  let originalContent = content;
  
  for (const [search, replace] of replacements) {
    if (search instanceof RegExp) {
      content = content.replace(search, replace);
    } else {
      content = content.split(search).join(replace);
    }
  }
  
  // also check for literal match with different quotes or hyphens
  content = content.replace(/CNIC zaroori hai [—\-] bina CNIC ke admission nahi hoga/g, 'CNIC is required for admission');
  content = content.replace(/Amount received zaroori hai [—\-] 0 hoga to admission nahi hoga/g, 'Amount received is required (cannot be 0)');
  content = content.replace(/Sirf is month ya pichle unpaid months ki fee collect ho sakti hai [—\-] future month nahi/g, 'Only current or previous unpaid months can be collected (no future months).');
  content = content.replace(/CNIC mein abhi \$\{cnicDigits\} digits hain [—\-] poore 13 digits required hain\. Format: XXXXX-XXXXXXX-X\. Jab tak CNIC sahi na ho admission nahi hoga\./g, 'CNIC currently has \ digits. Exactly 13 digits are required. Format: XXXXX-XXXXXXX-X.');

  if (content !== originalContent) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated:', file);
    totalReplaced++;
  }
}

console.log('Total files updated:', totalReplaced);
