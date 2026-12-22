const fs = require('fs');
const path = require('path');

const replacements = [
  // fee
  ['Please select Class and Session first., phir roll number - student load hoga', 'Please select Class, Session, and Roll Number to load the student.'],
  ['Sirf is month ya pichle unpaid months ki fee collect ho sakti hai - future month nahi', 'Only current or previous unpaid months can be collected (no future months).'],
  
  // attendance
  ['Agar already saved hai aur user edit nahi kar sakta to block karo', 'If already saved and user cannot edit, then block it.'],
  ['Future date ki attendance nahi daal sakte!', 'Cannot mark attendance for a future date!'],
  ['Future date select ki hai!', 'Future date selected!']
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
  
  if (content !== originalContent) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated:', file);
    totalReplaced++;
  }
}

console.log('Total files updated:', totalReplaced);
