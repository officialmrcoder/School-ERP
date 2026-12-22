'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getSessionsByClass, getClasses } from '@/lib/schoolUtils';

export default function SearchPage() {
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
  const [error, setError] = useState('');
  
  const [searchType, setSearchType] = useState('roll');
  const [searchValue, setSearchValue] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (!stored) { router.replace('/login'); return; }
    const parsed = JSON.parse(stored);
    if (parsed.role !== 'principal') { router.replace('/login'); return; }
    setUser(parsed);
    loadClasses(parsed.school_id);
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
    
    if (className && user) {
      const sessionData = await getSessionsByClass(user.school_id, className);
      setSessions(sessionData);
    }
  };

  const handleRollSearch = async () => {
    if (!selectedSession) {
      setError('Please select Class and Session first.');
      return false;
    }
    if (!rollNumber) {
      setError('Please enter the roll number.');
      return false;
    }

    const { data, error } = await supabase
      .from('students')
      .select('*, sessions(name, class)')
      .eq('school_id', user.school_id)
      .eq('session_id', selectedSession)
      .eq('roll_number', parseInt(rollNumber))
      .single();

    if (error || !data) {
      setError('No student found with this roll number.');
      return false;
    }
    
    setStudent(data);
    return true;
  };

  const handleGeneralSearch = async () => {
    if (!searchValue.trim()) {
      setError('Please enter a search value.');
      return false;
    }

    let query = supabase
      .from('students')
      .select('*, sessions(name, class)')
      .eq('school_id', user.school_id);

    if (searchType === 'reg') {
      query = query.ilike('reg_number', `%${searchValue.trim()}%`);
    } else if (searchType === 'cnic') {
      query = query.ilike('cnic', `%${searchValue.trim()}%`);
    } else if (searchType === 'name') {
      query = query.ilike('full_name', `%${searchValue.trim()}%`);
    }

    const { data, error } = await query.limit(10);

    if (error || !data || data.length === 0) {
      setError('No student found.');
      return false;
    }

    if (data.length === 1) {
      setStudent(data[0]);
      return true;
    } else {
      setStudent(null);
      setError(`⚠️ ${data.length} students found. Please select one:`);
      setStudent({ multiple: true, list: data });
      return false;
    }
  };

  const fetchFeeHistory = async (studentId) => {
    const { data: fees, error: feeError } = await supabase
      .from('fee_collection')
      .select('*')
      .eq('student_id', studentId)
      .order('date', { ascending: false });

    if (feeError) {
      console.error('Fee fetch error:', feeError);
      return [];
    }
    
    console.log('Fee history fetched:', fees?.length || 0, 'records');
    return fees || [];
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    setError('');
    setStudent(null);
    setFeeHistory([]);
    setCurrentBalance(0);
    setLoading(true);

    let success = false;
    
    if (searchType === 'roll') {
      success = await handleRollSearch();
    } else {
      success = await handleGeneralSearch();
    }

    if (success && student && !student.multiple) {
      const fees = await fetchFeeHistory(student.id);
      setFeeHistory(fees);
      setCurrentBalance(fees.length > 0 ? fees[0].balance : 0);
      
      if (fees.length === 0) {
        setError('⚠️ No fee history found for this student. Please collect fee from the Fee module first.');
      }
    }
    
    setLoading(false);
  };

  const selectStudentFromList = async (selectedStudent) => {
    setStudent(selectedStudent);
    setError('');
    
    const fees = await fetchFeeHistory(selectedStudent.id);
    setFeeHistory(fees);
    setCurrentBalance(fees.length > 0 ? fees[0].balance : 0);
  };

  const totalPaid = feeHistory.reduce((sum, f) => sum + (f.amount_received || 0), 0);
  const totalMonthlyFeeSum = feeHistory.reduce((sum, f) => sum + (f.monthly_fee || 0), 0);
  const currentBalanceFromLedger = feeHistory.length > 0 ? feeHistory[0].balance : 0;

  if (!user) return null;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">Search Student</h2>
        <p className="text-slate-500 text-sm mt-0.5">
          Search student by Roll #, Reg #, CNIC, or Name - View Fee ledger and history
        </p>
      </div>

      {/* Search Type Tabs */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {[
          { key: 'roll', label: '🎯 Roll Number', desc: 'Class + Session + Roll#' },
          { key: 'reg', label: '📝 Reg Number', desc: 'REG-25-12345' },
          { key: 'cnic', label: '🆔 CNIC / B-Form', desc: '35202-1234567-1' },
          { key: 'name', label: '👤 Name / Father', desc: 'Student ya father ka naam' },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => {
              setSearchType(tab.key);
              setStudent(null);
              setError('');
              setSearchValue('');
              setRollNumber('');
              setSelectedClass('');
              setSelectedSession('');
              setFeeHistory([]);
              setCurrentBalance(0);
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-xl transition-all ${
              searchType === tab.key 
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20' 
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search Form */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6">
        {error && (
          <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl mb-4">
            ⚠️ {error}
            {student?.multiple && student.list && (
              <div className="mt-3 space-y-2">
                <div className="font-semibold text-slate-700">Matching students:</div>
                {student.list.map(s => (
                  <div key={s.id} className="flex items-center justify-between bg-white p-3 rounded-lg border">
                    <div>
                      <div className="font-semibold">{s.full_name}</div>
                      <div className="text-xs text-slate-500">
                        Class: {s.class} | Roll# {s.roll_number} | Reg: {s.reg_number}
                      </div>
                    </div>
                    <button
                      onClick={() => selectStudentFromList(s)}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded-lg"
                    >
                      Select
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSearch}>
          {searchType === 'roll' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Class *</label>
                <select 
                  value={selectedClass}
                  onChange={(e) => handleClassChange(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Select Class --</option>
                  {classes.map((c, i) => (
                    <option key={i} value={c.class}>{c.class}</option>
                  ))}
                </select>
              </div>

              {selectedClass && (
                <div>
                  <label className="block text-sm font-semibold text-slate-600 mb-1.5">Session *</label>
                  <select 
                    value={selectedSession}
                    onChange={(e) => setSelectedSession(e.target.value)}
                    required
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">-- Select Session --</option>
                    {sessions.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {selectedSession && (
                <div>
                  <label className="block text-sm font-semibold text-slate-600 mb-1.5">Roll Number *</label>
                  <div className="flex gap-3">
                    <input type="number" 
                      placeholder="e.g. 1, 2, 3..."
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      required
                      className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <button type="submit" disabled={loading}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-6 py-2.5 rounded-xl transition-all disabled:opacity-50">
                      {loading ? 'Searching...' : '🔍 Search'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">
                {searchType === 'reg' ? 'Registration Number' : 
                 searchType === 'cnic' ? 'CNIC / B-Form Number' : 
                 'Student Name or Father Name'}
              </label>
              <div className="flex gap-3">
                <input type="text" 
                  placeholder={searchType === 'reg' ? 'e.g. REG-25-12345' : 
                             searchType === 'cnic' ? 'e.g. 35202-1234567-1' : 
                             'e.g. Ahmad or Ali'}
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  required
                  className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <button type="submit" disabled={loading}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-6 py-2.5 rounded-xl transition-all disabled:opacity-50">
                  {loading ? 'Searching...' : '🔍 Search'}
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-2">
                💡 Tip: You can enter a partial name, e.g., &quot;Ahm&quot; will find &quot;Ahmad&quot;
              </p>
            </div>
          )}
        </form>
      </div>

      {/* Student Result with Ledger */}
      {student && !student.multiple && (
        <div className="space-y-6">
          {/* Student Info Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 text-white">
              <h3 className="font-bold text-lg">Student Information</h3>
              <p className="text-blue-100 text-sm">Complete profile and fee ledger</p>
            </div>
            
            <div className="p-6">
              <div className="flex flex-col md:flex-row gap-6">
                <div className="bg-blue-100 w-24 h-24 rounded-2xl flex items-center justify-center text-3xl font-bold text-blue-600">
                  {student.full_name?.charAt(0)}
                </div>
                
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs text-slate-400">Full Name</div>
                    <div className="font-semibold text-slate-800">{student.full_name}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Father Name</div>
                    <div className="font-semibold text-slate-800">{student.father_name || '-'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Roll Number</div>
                    <div className="font-semibold text-slate-800">{student.roll_number}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Registration Number</div>
                    <div className="font-semibold text-slate-800">{student.reg_number}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Class</div>
                    <div className="font-semibold text-slate-800">{student.class}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Session</div>
                    <div className="font-semibold text-slate-800">{student.sessions?.name || '-'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">CNIC / B-Form</div>
                    <div className="font-semibold text-slate-800">{student.cnic || '-'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Gender</div>
                    <div className="font-semibold text-slate-800">{student.gender}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Date of Birth</div>
                    <div className="font-semibold text-slate-800">{student.dob || '-'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Discipline</div>
                    <div className="font-semibold text-slate-800">{student.discipline || '-'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Monthly Fee</div>
                    <div className="font-semibold text-green-600">Rs. {student.monthly_fee?.toLocaleString() || '0'}</div>
                  </div>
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
              <div className="text-2xl mb-2">📊</div>
              <div className="text-2xl font-bold text-blue-600">Rs. {totalMonthlyFeeSum.toLocaleString()}</div>
              <div className="text-xs text-slate-500 mt-1">Total Fee Charged</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-red-100">
              <div className="text-2xl mb-2">⚖️</div>
              <div className={`text-2xl font-bold ${currentBalanceFromLedger > 0 ? 'text-red-500' : 'text-green-600'}`}>
                Rs. {currentBalanceFromLedger.toLocaleString()}
              </div>
              <div className="text-xs text-slate-500 mt-1">Current Balance</div>
            </div>
          </div>

          {/* Fee History Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-800">💰 Fee History / Ledger</h3>
              <p className="text-xs text-slate-500 mt-0.5">You can only view history here, not collect fees.</p>
            </div>
            
            {feeHistory.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <div className="text-4xl mb-3">📭</div>
                <p className="font-medium">No fee record exists</p>
                <p className="text-sm mt-1">Please collect fee from the Fee Collection module first.</p>
              </div>
            ) : (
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
            )}
          </div>

          {/* Action Buttons - ONLY VIEW, NO COLLECT */}
          <div className="flex gap-3 justify-end">
            <button 
              onClick={() => router.push(`/principal/attendance?studentId=${student.id}`)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-all">
              📅 View Attendance
            </button>
            <button 
              onClick={() => window.print()}
              className="bg-slate-600 hover:bg-slate-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-all">
              🖨️ Print Ledger
            </button>
          </div>
        </div>
      )}
    </div>
  );
}