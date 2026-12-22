const fs = require('fs');
const path = require('path');

const replacements = [
  // Errors and Validations
  ['Student name zaroori hai.', 'Student name is required.'],
  [/CNIC \/ B-Form number zaroori hai\. Bina CNIC ke admission nahi hoga\./g, 'CNIC / B-Form number is required for admission.'],
  [/CNIC mein abhi (.*?) digits hain — poore 13 digits zaroori hain\. Format: XXXXX-XXXXXXX-X\. Jab tak CNIC sahi na ho admission nahi hoga\./g, 'CNIC must be exactly 13 digits (currently \). Format: XXXXX-XXXXXXX-X.'],
  [/Amount received daalna zaroori hai\. Kuch na kuch amount receive karna hoga admission ke waqt \(0 se zyada\)\./g, 'Amount received is required at admission (must be greater than 0).'],
  ['Phone number zaroori hai.', 'Phone number is required.'],
  [/Phone number mein poore 11 digits hone chahiye \(abhi (.*?) hain\)\./g, 'Phone number must be exactly 11 digits (currently \).'],
  ['Pehle class aur session select karo.', 'Please select Class and Session first.'],
  ['Pehle session select karo.', 'Please select a session first.'],
  ['Subject select karo.', 'Please select a subject.'],
  ['Total marks enter karo.', 'Please enter total marks.'],
  ['Pehle students load karo.', 'Please load students first.'],
  ['Student nahi mila. Roll number sahi hai?', 'Student not found. Please check the roll number.'],
  ['Roll number enter karo.', 'Please enter the roll number.'],
  ['Pehle student load karo.', 'Please load the student first.'],
  ['Amount received daalo (0 se zyada).', 'Please enter the amount received (must be greater than 0).'],
  ['Amount received daalo.', 'Please enter the amount received.'],
  ['Fee month select karo.', 'Please select the fee month.'],
  [/Future month ki fee abhi collect nahi ho sakti\. Jab wo month start ho tab collect karo\./g, 'Future month fees cannot be collected yet.'],
  [/Future date ki report nahi dekh sakte!/g, 'Cannot view reports for future dates!'],
  [/ki fee pehle se collect ho chuki hai\./g, 'fee has already been collected.'],
  ['Class, Session aur Roll Number sab zaroori hain.', 'Class, Session, and Roll Number are all required.'],
  ['Student nahi mila. Roll number, class aur session check karo.', 'Student not found. Please check roll number, class, and session.'],
  ['Roll number se student nahi mila.', 'No student found with this roll number.'],
  ['Search value enter karo.', 'Please enter a search value.'],
  ['Koi student nahi mila.', 'No student found.'],
  [/Is student ki koi fee history nahi mili\. Pehle fee module se fee collect karo\./g, 'No fee history found for this student. Please collect fee from the Fee module first.'],
  ['Is session/discipline mein koi student nahi mila.', 'No student found in this session/discipline.'],

  // UI Text
  ['Student ki info change karo', 'Modify student details'],
  ['Pehle class select karo, phir session', 'Please select Class and Session first.'],
  ['Pehle class select karo, phir session, phir roll number — student load hoga', 'Please select Class, Session, and Roll Number to load student.'],
  ['Pehle class select karo, phir session, phir roll number - student load hoga', 'Please select Class, Session, and Roll Number to load student.'],
  ['Student Load Karo', 'Load Student'],
  ['Edit Existing Student', 'Edit Existing Student'],
  ['Fee Collect Karo', 'Collect Fee'],
  ['Sirf is month ya pichle unpaid months ki fee collect ho sakti hai — future month nahi', 'Only current or previous unpaid months can be collected — no future months.'],
  ['Is Collection Ka Preview', 'Collection Preview'],
  ['Pichla Baqaya', 'Previous Arrears'],
  ['Is Month Ki Fee', 'Current Month Fee'],
  ['Total Due (Baqaya + Fee)', 'Total Due (Arrears + Fee)'],
  ['Payment Ke Baad Balance', 'Balance After Payment'],
  ['Koi Puraana Balance Nahi', 'No Previous Arrears'],
  ['Pichla Baqaya (Arrears)', 'Previous Arrears'],
  ['Yahan sirf history dekh sakte ho, fee collect nahi kar sakte', 'You can only view history here, not collect fees.'],
  ['Koi fee record nahi hai', 'No fee record exists'],
  ['Pehle Fee Collection module se fee collect karo', 'Please collect fee from the Fee Collection module first.'],
  ['Kisi student ko school se nikaalo aur uska poora record ERP se delete karo', 'Remove a student from the school and delete their complete record from the ERP.'],
  ['Yeh feature student ka <strong>sara record permanently delete</strong> kar deta hai - fee history, attendance, test marks sab kuch. Yeh action dobara undo nahi ho sakta.', 'This feature will <strong>permanently delete</strong> the student complete record including fee history, attendance, and test marks. This action cannot be undone.'],
  [/Are you sure you want to remove "(.*?)" from the ERP\?\\n\\nYeh action se:\\n- Student ka record delete ho jayega\\n- Fee history delete ho jayegi\\n- Attendance records delete ho jayengi\\n\\nYeh action UNDO nahi ho sakta!/g, 'WARNING!\n\nAre you sure you want to remove "\" from the ERP?\n\nThis will:\n- Delete student record\n- Delete fee history\n- Delete attendance records\n\nThis action CANNOT be undone!'],
  ['13 digits zaroori', '13 digits required'],
  ['11 digits zaroori', '11 digits required'],
  ['CNIC zaroori hai — bina CNIC ke admission nahi hoga', 'CNIC is required for admission'],
  ['aur digits chahiye', 'more digits needed'],
  ['Phone number zaroori hai', 'Phone number is required'],
  ['Amount received zaroori hai — 0 hoga to admission nahi hoga', 'Amount received is required — cannot be 0'],
  ['Amount 0 se zyada hona zaroori hai', 'Amount must be greater than 0'],
  ['Pehle class select karo', 'Please select class first'],
  ['Pehle session select karo', 'Please select session first'],
  ['Roll number enter karo', 'Please enter roll number'],
  ['Is mahine ki fee already collect ho chuki hai. Aap next month ki fee collect kar rahe hain.', 'This months fee has already been collected. You are collecting for the next month.']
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
