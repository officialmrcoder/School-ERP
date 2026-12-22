const fs = require('fs');
const path = require('path');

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
  
  content = content.replace(/Please select Class and Session first., phir roll number.*?student load hoga/g, "Please select Class, Session, and Roll Number to load the student.");
  content = content.replace(/Sirf is month ya pichle unpaid months ki fee collect ho sakti hai.*?future month nahi/g, "Only current or previous unpaid months can be collected (no future months).");
  content = content.replace(/Yeh feature student ka <strong>sara record permanently delete<\/strong> kar deta hai.*?fee history, attendance, test marks sab kuch\. Yeh action dobara undo nahi ho sakta\./g, "This feature will <strong>permanently delete</strong> the student's complete record including fee history, attendance, and test marks. This action cannot be undone.");
  content = content.replace(/<strong>Yeh student ka sara record delete ho jayega:<\/strong> Fee history, attendance, test marks, aur student profile\. Yeh permanently remove ho jayega\./g, "<strong>The student's complete record will be deleted:</strong> Fee history, attendance, test marks, and profile. This will be permanently removed.");
  content = content.replace(/Agar already saved hai aur user edit nahi kar sakta to block karo/g, "If already saved and user cannot edit, then block it");
  content = content.replace(/Future date ki attendance nahi daal sakte!/g, "Cannot mark attendance for a future date!");
  content = content.replace(/Future date select ki hai!/g, "Future date selected!");
  
  if (content !== originalContent) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated:', file);
    totalReplaced++;
  }
}

console.log('Total files updated:', totalReplaced);
