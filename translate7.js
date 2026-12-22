const fs = require('fs');

function update(file) {
  let content = fs.readFileSync(file, 'utf8');
  content = content.replace(/Roll #, Reg #, CNIC, ya Name se student dhundho .*? Fee ledger aur history dekho \(Sirf View\)/g, "Search student by Roll #, Reg #, CNIC, or Name - View Fee ledger and history");
  fs.writeFileSync(file, content, 'utf8');
}

update('./app/info/search/page.js');
update('./app/principal/search/page.js');
console.log('Done');
