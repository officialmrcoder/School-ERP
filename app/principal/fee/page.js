'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getSessionsByClass, getStudentByRoll, getStudentFeeLedger, getClasses } from '@/lib/schoolUtils';

export default function FeeCollectionPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [student, setStudent] = useState(null);
  const [feeHistory, setFeeHistory] = useState([]);
  const [currentBalance, setCurrentBalance] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Fee collection form
  const [feeMonth, setFeeMonth] = useState('');
  const [amountReceived, setAmountReceived] = useState('');
  const [remarks, setRemarks] = useState('');
  const [discountApplied, setDiscountApplied] = useState(0);
  const [currentMonthPaid, setCurrentMonthPaid] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (!stored) { router.replace('/login'); return; }
    const parsed = JSON.parse(stored);
    if (parsed.role !== 'principal') { router.replace('/login'); return; }
    setUser(parsed);
    loadClasses(parsed.school_id);
    
    // Default fee month = current month
    const now = new Date();
    setFeeMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  }, [router]);

  const loadClasses = async (schoolId) => {
    const data = await getClasses(schoolId);
    setClasses(data);
  };

  const handleClassChange = async (className) => {
    setSelectedClass(className);
    setSelectedSession('');
    setStudent(null);
    setSessions([]);
    setRollNumber('');
    
    if (className && user) {
      const sessionData = await getSessionsByClass(user.school_id, className);
      setSessions(sessionData);
    }
  };

  const handleSessionChange = (sessionId) => {
    setSelectedSession(sessionId);
    setStudent(null);
    setRollNumber('');
  };

  const handleLoadStudent = async () => {
    if (!selectedSession) {
      setError('Please select Class and Session first.');
      return;
    }
    if (!rollNumber) {
      setError('Please enter the roll number.');
      return;
    }
    
    setLoading(true);
    setError('');
    setStudent(null);
    
    const studentData = await getStudentByRoll(user.school_id, selectedSession, rollNumber);
    
    if (!studentData) {
      setError('Student not found. Please check the roll number.');
      setLoading(false);
      return;
    }
    
    setStudent(studentData);
    
    // Get fee history and current balance
    const fees = await getStudentFeeLedger(studentData.id);
    setFeeHistory(fees);
    
    const latestBalance = fees.length > 0 ? fees[0].balance : 0;
    setCurrentBalance(latestBalance);
    
    // Check if current calendar month's fee is already collected
    const todayMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    const isCurrentMonthPaid = fees.some(f => f.fee_month === todayMonth);
    setCurrentMonthPaid(isCurrentMonthPaid);
    // Block future months by defaulting to current month always
    setFeeMonth(todayMonth);
    
    // Get discount from student record (if any)
    const studentDiscount = studentData.discount_amount || 0;
    setDiscountApplied(studentDiscount);
    
    setLoading(false);
  };

  const handleSaveFee = async (e) => {
    e.preventDefault();
    
    if (!student) {
        setError('Please load the student first.');
        return;
    }
    
    if (!amountReceived || parseFloat(amountReceived) <= 0) {
        setError('Please enter the amount received (must be greater than 0).');
        return;
    }
    
    if (!feeMonth) {
        setError('Please select the fee month.');
        return;
    }
    
    // Block future month collection
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (feeMonth > currentMonth) {
      setError('⚠️ Future month fees cannot be collected yet.');
      return;
    }
    
    setSaving(true);
    setError('');
    
    const isAlreadyCharged = feeHistory.some(f => f.fee_month === feeMonth);
    const monthlyFeeAmount = isAlreadyCharged ? 0 : (student.monthly_fee || 0);
    const receivedAmount = parseFloat(amountReceived);
    const previousBalance = currentBalance;
    
    // CORRECT LOGIC:
    const totalDue = previousBalance + monthlyFeeAmount;
    const newBalance = totalDue - receivedAmount;
    
    // Insert fee record
    const { error: insertError } = await supabase.from('fee_collection').insert([{
        school_id: user.school_id,
        student_id: student.id,
        collected_by: user.id,
        monthly_fee: monthlyFeeAmount,
        amount_received: receivedAmount,
        previous_balance: previousBalance,
        balance: newBalance < 0 ? 0 : newBalance,
        fee_month: feeMonth,
        remarks: remarks.trim() || null,
        date: new Date().toISOString().split('T')[0],
    }]);
    
    if (insertError) {
        console.error('Insert error:', insertError);
        setError('Error saving fee: ' + insertError.message);
        setSaving(false);
        return;
    }
    
    setSuccess(`✅ Fee collected for ${feeMonth}! Amount: Rs. ${receivedAmount.toLocaleString()} | Remaining Balance: Rs. ${newBalance < 0 ? 0 : newBalance.toLocaleString()}`);
    
    // Reset form
    setAmountReceived('');
    setRemarks('');
    
    // Update current balance
    setCurrentBalance(newBalance < 0 ? 0 : newBalance);
    
    // Refresh fee history
    const updatedFees = await getStudentFeeLedger(student.id);
    setFeeHistory(updatedFees);
    
    // Mark current month as paid and auto-advance to next month
    const todayMonth = new Date().toISOString().slice(0, 7);
    setCurrentMonthPaid(feeMonth === todayMonth ? true : currentMonthPaid);
    
    // Advance to next month
    // Keep fee month as current month (don't jump to future)
    setFeeMonth(todayMonth);
    
    setSaving(false);
};

  const totalPaid = feeHistory.reduce((sum, f) => sum + (f.amount_received || 0), 0);
  const totalReceivable = student ? (student.monthly_fee || 0) * feeHistory.length : 0;

  // ─── Dynamic Calculations ───
  const isMonthAlreadyCharged = feeHistory.some(f => f.fee_month === feeMonth);
  const monthlyFeeToCharge = isMonthAlreadyCharged ? 0 : (student ? (student.monthly_fee || 0) : 0);
  const previewTotalDue = currentBalance + monthlyFeeToCharge;
  const previewAfterPayment = Math.max(0, previewTotalDue - (parseFloat(amountReceived) || 0));

  // Top Card Display Balance (Automatically adds current month fee if not paid yet)
  const todayMonthStr = new Date().toISOString().slice(0, 7);
  const isCurrentCalendarMonthPaid = feeHistory.some(f => f.fee_month === todayMonthStr);
  const displayTotalBalance = currentBalance + (isCurrentCalendarMonthPaid ? 0 : (student ? (student.monthly_fee || 0) : 0));

  if (!user) return null;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">Fee Collection</h2>
        <p className="text-slate-500 text-sm mt-0.5">
          Please select Class, Session, and Roll Number to load the student.
        </p>
      </div>

      {/* Load Student Section */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6">
        <h3 className="font-semibold text-slate-700 mb-4">🔍 Load Student</h3>
        
        {error && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl mb-4">⚠️ {error}</div>}
        {success && <div className="bg-green-50 text-green-600 text-sm px-4 py-3 rounded-xl mb-4">✅ {success}</div>}
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Class *</label>
            <select 
              value={selectedClass}
              onChange={(e) => handleClassChange(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Select Class --</option>
              {classes.map((c, i) => (
                <option key={i} value={c.class}>{c.class}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Session *</label>
            <select 
              value={selectedSession}
              onChange={(e) => handleSessionChange(e.target.value)}
              disabled={!selectedClass}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
            >
              <option value="">-- Select Session --</option>
              {sessions.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Roll Number *</label>
            <input 
              type="number" 
              placeholder="e.g. 1, 2, 3..."
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div className="flex items-end">
            <button
              onClick={handleLoadStudent}
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all disabled:opacity-50"
            >
              {loading ? 'Loading...' : '📖 Load Student'}
            </button>
          </div>
        </div>
      </div>

      {/* Student Info & Fee Collection */}
      {student && (
        <div className="space-y-6">
          {/* Student Info Card */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-5 border border-blue-100">
            <div className="flex flex-col md:flex-row gap-5">
              <div className="bg-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center text-white text-xl font-bold">
                {student.full_name?.charAt(0)}
              </div>
              <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="text-xs text-slate-500">Student Name</div>
                  <div className="font-bold text-slate-800">{student.full_name}</div>
                  <div className="text-sm text-slate-600">Father: {student.father_name || '-'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Roll Number</div>
                  <div className="font-bold text-slate-800">{student.roll_number}</div>
                  <div className="text-sm text-slate-600">Reg: {student.reg_number}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Monthly Fee</div>
                  <div className="font-bold text-green-600 text-xl">Rs. {student.monthly_fee?.toLocaleString() || '0'}</div>
                  {discountApplied > 0 && (
                    <div className="text-sm text-green-500">Discount: Rs. {discountApplied.toLocaleString()}</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Fee Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl p-4 border border-slate-100">
              <div className="text-2xl mb-2">📋</div>
              <div className="text-2xl font-bold text-slate-800">{feeHistory.length}</div>
              <div className="text-xs text-slate-500 mt-1">Total Transactions</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-green-100">
              <div className="text-2xl mb-2">💰</div>
              <div className="text-2xl font-bold text-green-600">Rs. {totalPaid.toLocaleString()}</div>
              <div className="text-xs text-slate-500 mt-1">Total Paid</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-blue-100">
              <div className="text-2xl mb-2">🎓</div>
              <div className="text-2xl font-bold text-blue-600">Rs. {student.monthly_fee?.toLocaleString() || '0'}</div>
              <div className="text-xs text-slate-500 mt-1">Monthly Fee</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-red-100">
              <div className="text-2xl mb-2">⚖️</div>
              <div className={`text-2xl font-bold ${displayTotalBalance > 0 ? 'text-red-500' : 'text-green-600'}`}>
                Rs. {displayTotalBalance.toLocaleString()}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {isCurrentCalendarMonthPaid && currentBalance === 0 ? '✅ All Clear' : 'Total Due Balance'}
              </div>
            </div>
          </div>

          {/* Fee Collection Form */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
            <h3 className="font-bold text-slate-800 mb-4">💰 Collect Fee</h3>
            
            <form onSubmit={handleSaveFee} className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Fee Month *</label>
                <input 
                  type="month" 
                  value={feeMonth}
                  onChange={(e) => setFeeMonth(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Amount Received *</label>
                <input 
                  type="number" 
                  placeholder="Enter amount"
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Remarks</label>
                <input 
                  type="text" 
                  placeholder="Optional remarks (e.g., Partial payment, Discount adjustment, etc.)"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              {/* Preview Calculation Box */}
              <div className="md:col-span-2 bg-blue-50 border border-blue-100 p-4 rounded-xl">
                <div className="text-xs font-semibold text-blue-700 mb-3 uppercase tracking-wide">📊 Collection Preview</div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                  <div className="bg-white rounded-lg p-3">
                    <div className="text-xs text-slate-500 mb-1">Previous Arrears</div>
                    <div className="font-bold text-red-500">Rs. {currentBalance.toLocaleString()}</div>
                  </div>
                  <div className="bg-white rounded-lg p-3">
                    <div className="text-xs text-slate-500 mb-1">Current Month Fee</div>
                    <div className="font-bold text-slate-800">
                      Rs. {monthlyFeeToCharge.toLocaleString()}
                      {isMonthAlreadyCharged && <span className="block text-[10px] text-green-600">Already Charged</span>}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-3">
                    <div className="text-xs text-slate-500 mb-1">Total Due (Arrears + Fee)</div>
                    <div className="font-bold text-orange-600">Rs. {previewTotalDue.toLocaleString()}</div>
                  </div>
                  <div className="bg-white rounded-lg p-3">
                    <div className="text-xs text-slate-500 mb-1">Balance After Payment</div>
                    <div className={`font-bold ${previewAfterPayment > 0 ? 'text-red-500' : 'text-green-600'}`}>
                      Rs. {previewAfterPayment.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="md:col-span-2 flex justify-end gap-3">
                <button 
                  type="button"
                  onClick={() => {
                    setAmountReceived('');
                    setRemarks('');
                  }}
                  className="px-5 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
                >
                  Clear
                </button>
                <button 
                  type="submit" 
                  disabled={saving}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-green-600 hover:bg-green-700 rounded-xl transition-all disabled:opacity-50"
                >
                  {saving ? 'Saving...' : '💰 Save Fee'}
                </button>
              </div>
            </form>
          </div>

          {/* Fee History Table */}
          {feeHistory.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50">
                <h3 className="font-bold text-slate-800">Fee History / Ledger</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Date</th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Fee Month</th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Monthly Fee</th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Received</th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Previous Balance</th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">New Balance</th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {feeHistory.map((fee, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-6 py-3 text-sm text-slate-600">{fee.date}</td>
                        <td className="px-6 py-3 text-sm font-semibold text-slate-700">{fee.fee_month}</td>
                        <td className="px-6 py-3 text-sm text-slate-600">Rs. {fee.monthly_fee?.toLocaleString() || '0'}</td>
                        <td className="px-6 py-3 text-sm font-semibold text-green-600">Rs. {fee.amount_received?.toLocaleString()}</td>
                        <td className="px-6 py-3 text-sm text-red-500">Rs. {fee.previous_balance?.toLocaleString() || '0'}</td>
                        <td className="px-6 py-3 text-sm font-semibold text-slate-800">Rs. {fee.balance?.toLocaleString() || '0'}</td>
                        <td className="px-6 py-3 text-sm text-slate-500">{fee.remarks || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}