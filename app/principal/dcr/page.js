'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function DCRPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [allReports, setAllReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [grandTotal, setGrandTotal] = useState({
    totalStudents: 0,
    presentCount: 0,
    absentCount: 0,
    leaveCount: 0,
    totalFeeCollected: 0,
    infoFeeCollected: 0,
    newAdmissions: 0,
    infoAdmissionsCount: 0,
  });

  const classes = ['6th', '7th', '8th', '9th', '10th', '11th', '12th'];

  const isFutureDate = (dateStr) => {
    const today = new Date().toISOString().split('T')[0];
    return dateStr > today;
  };

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (!stored) { router.replace('/login'); return; }
    const parsed = JSON.parse(stored);
    if (parsed.role !== 'principal') { router.replace('/login'); return; }
    setUser(parsed);
  }, [router]);

  const getSessionsByClass = async (schoolId, className) => {
    const { data } = await supabase
      .from('sessions')
      .select('*')
      .eq('school_id', schoolId)
      .eq('class', className)
      .order('created_at', { ascending: false });
    return data || [];
  };

  const getClassReport = async (className, infoUserIds) => {
    const sessions = await getSessionsByClass(user.school_id, className);
    
    if (sessions.length === 0) {
      return null;
    }

    let classTotal = {
      className,
      sessions: [],
      totalStudents: 0,
      presentCount: 0,
      absentCount: 0,
      leaveCount: 0,
      totalFeeCollected: 0,
      infoFeeCollected: 0,
      newAdmissions: 0,
      infoAdmissionsCount: 0,
    };

    for (const session of sessions) {
      // Get students
      const { data: studentsData } = await supabase
        .from('students')
        .select('*')
        .eq('school_id', user.school_id)
        .eq('session_id', session.id)
        .eq('class', className);

      const totalStudents = studentsData?.length || 0;

      // Get attendance
      const { data: attendanceData } = await supabase
        .from('attendance')
        .select('*')
        .eq('school_id', user.school_id)
        .eq('session_id', session.id)
        .eq('class', className)
        .eq('date', date);

      const presentCount = attendanceData?.filter(a => a.status === 'present').length || 0;
      const absentCount = attendanceData?.filter(a => a.status === 'absent').length || 0;
      const leaveCount = attendanceData?.filter(a => a.status === 'leave').length || 0;

      // Get fee collection
      const { data: feeData } = await supabase
        .from('fee_collection')
        .select('amount_received, collected_by, remarks')
        .eq('school_id', user.school_id)
        .eq('date', date);

      const totalFeeCollected = feeData?.reduce((sum, f) => sum + (f.amount_received || 0), 0) || 0;
      const infoFeeCollected = feeData?.filter(f => (infoUserIds || []).includes(f.collected_by)).reduce((sum, f) => sum + (f.amount_received || 0), 0) || 0;

      // Get new admissions
      const { data: admissionsData } = await supabase
        .from('students')
        .select('*')
        .eq('school_id', user.school_id)
        .eq('class', className)
        .gte('created_at', `${date}T00:00:00`)
        .lte('created_at', `${date}T23:59:59`);

      const newAdmissions = admissionsData?.length || 0;
      
      const infoAdmissionsCount = feeData?.filter(f => 
          (infoUserIds || []).includes(f.collected_by) && 
          f.remarks && f.remarks.startsWith('Admission fee payment')
      ).length || 0;

      const sessionReport = {
        sessionName: session.name,
        totalStudents,
        presentCount,
        absentCount,
        leaveCount,
        attendancePercentage: totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0,
        totalFeeCollected,
        infoFeeCollected,
        newAdmissions,
        infoAdmissionsCount,
      };

      classTotal.sessions.push(sessionReport);
      classTotal.totalStudents += totalStudents;
      classTotal.presentCount += presentCount;
      classTotal.absentCount += absentCount;
      classTotal.leaveCount += leaveCount;
      classTotal.totalFeeCollected += totalFeeCollected;
      classTotal.infoFeeCollected += infoFeeCollected;
      classTotal.newAdmissions += newAdmissions;
      classTotal.infoAdmissionsCount += infoAdmissionsCount;
    }

    classTotal.attendancePercentage = classTotal.totalStudents > 0 
      ? Math.round((classTotal.presentCount / classTotal.totalStudents) * 100) 
      : 0;

    return classTotal;
  };

  const generateFullReport = async () => {
    if (isFutureDate(date)) {
      setError('❌ Cannot view reports for future dates!');
      return;
    }

    setLoading(true);
    setError('');
    setAllReports([]);
    setGrandTotal({
      totalStudents: 0,
      presentCount: 0,
      absentCount: 0,
      leaveCount: 0,
      totalFeeCollected: 0,
      infoFeeCollected: 0,
      newAdmissions: 0,
      infoAdmissionsCount: 0,
    });

    const { data: infoUsers } = await supabase
      .from('users')
      .select('id')
      .eq('school_id', user.school_id)
      .eq('role', 'info');
    const infoUserIds = infoUsers ? infoUsers.map(u => u.id) : [];

    const reports = [];
    const grand = {
      totalStudents: 0,
      presentCount: 0,
      absentCount: 0,
      leaveCount: 0,
      totalFeeCollected: 0,
      infoFeeCollected: 0,
      newAdmissions: 0,
      infoAdmissionsCount: 0,
    };

    for (const className of classes) {
      const report = await getClassReport(className, infoUserIds);
      if (report && report.sessions.length > 0) {
        reports.push(report);
        grand.totalStudents += report.totalStudents;
        grand.presentCount += report.presentCount;
        grand.absentCount += report.absentCount;
        grand.leaveCount += report.leaveCount;
        grand.totalFeeCollected += report.totalFeeCollected;
        grand.infoFeeCollected += report.infoFeeCollected;
        grand.newAdmissions += report.newAdmissions;
        grand.infoAdmissionsCount += report.infoAdmissionsCount;
      }
    }

    setAllReports(reports);
    setGrandTotal(grand);
    setLoading(false);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!user) return null;

  return (
    <div className="max-w-full overflow-x-auto">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">Daily Campus Report (DCR)</h2>
        <p className="text-slate-500 text-sm mt-0.5">
          Complete report for all classes — {date}
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 mb-5 print:hidden">
        {error && (
          <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl mb-4">
            ⚠️ {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Date *</label>
            <input 
              type="date" 
              value={date}
              onChange={(e) => setDate(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {isFutureDate(date) && (
              <p className="text-red-500 text-xs mt-1">❌ Cannot view reports for future dates!</p>
            )}
          </div>

          <div className="flex items-end">
            <button 
              onClick={generateFullReport} 
              disabled={loading || isFutureDate(date)}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all disabled:opacity-50"
            >
              {loading ? 'Loading...' : '📊 Generate Complete Report'}
            </button>
          </div>

          <div className="flex items-end">
            <button 
              onClick={handlePrint}
              className="w-full bg-slate-600 hover:bg-slate-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all"
            >
              🖨️ Print Report
            </button>
          </div>
        </div>
      </div>

      {/* Report Content */}
      {allReports.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 text-white print:bg-blue-800">
            <div className="text-center">
              <h1 className="text-2xl font-bold">Daily Campus Report</h1>
              <p className="text-blue-100 mt-1">
                {user?.school_name || 'School ERP System'} | Date: {date}
              </p>
            </div>
          </div>

          {/* Class-wise Reports */}
          {allReports.map((classReport, idx) => (
            <div key={idx} className="border-b border-slate-200">
              {/* Class Heading */}
              <div className="bg-slate-100 px-6 py-3">
                <h2 className="text-xl font-bold text-slate-800">
                  📚 Class {classReport.className}
                </h2>
                <p className="text-sm text-slate-500">
                  Total Sessions: {classReport.sessions.length} | Total Students: {classReport.totalStudents}
                </p>
              </div>

              {/* Class Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 p-6">
                <div className="bg-blue-50 rounded-xl p-3 text-center">
                  <div className="text-2xl font-bold text-blue-600">{classReport.totalStudents}</div>
                  <div className="text-xs text-slate-500">Total Students</div>
                </div>
                <div className="bg-green-50 rounded-xl p-3 text-center">
                  <div className="text-2xl font-bold text-green-600">{classReport.presentCount}</div>
                  <div className="text-xs text-slate-500">Present</div>
                </div>
                <div className="bg-red-50 rounded-xl p-3 text-center">
                  <div className="text-2xl font-bold text-red-600">{classReport.absentCount}</div>
                  <div className="text-xs text-slate-500">Absent</div>
                </div>
                <div className="bg-yellow-50 rounded-xl p-3 text-center">
                  <div className="text-2xl font-bold text-yellow-600">{classReport.leaveCount}</div>
                  <div className="text-xs text-slate-500">Leave</div>
                </div>
                <div className="bg-purple-50 rounded-xl p-3 text-center">
                  <div className="text-2xl font-bold text-purple-600">{classReport.attendancePercentage}%</div>
                  <div className="text-xs text-slate-500">Attendance</div>
                </div>
              </div>

              {/* Session-wise Table */}
              <div className="px-6 pb-6">
                <h3 className="font-bold text-slate-700 mb-3">Session-wise Breakdown</h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="text-left px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Session</th>
                        <th className="text-center px-4 py-2 text-xs font-semibold text-slate-500 uppercase">Students</th>
                        <th className="text-center px-4 py-2 text-xs font-semibold text-green-600 uppercase">Present</th>
                        <th className="text-center px-4 py-2 text-xs font-semibold text-red-600 uppercase">Absent</th>
                        <th className="text-center px-4 py-2 text-xs font-semibold text-yellow-600 uppercase">Leave</th>
                        <th className="text-center px-4 py-2 text-xs font-semibold text-blue-600 uppercase">%</th>
                        <th className="text-right px-4 py-2 text-xs font-semibold text-green-600 uppercase">Fee Collected</th>
                        <th className="text-right px-4 py-2 text-xs font-semibold text-blue-600 uppercase">Info Fee</th>
                        <th className="text-center px-4 py-2 text-xs font-semibold text-purple-600 uppercase">New Admissions</th>
                        <th className="text-center px-4 py-2 text-xs font-semibold text-blue-600 uppercase">Info Admissions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {classReport.sessions.map((session, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-4 py-2 text-sm font-medium text-slate-700">{session.sessionName}</td>
                          <td className="px-4 py-2 text-sm text-center text-slate-600">{session.totalStudents}</td>
                          <td className="px-4 py-2 text-sm text-center text-green-600">{session.presentCount}</td>
                          <td className="px-4 py-2 text-sm text-center text-red-600">{session.absentCount}</td>
                          <td className="px-4 py-2 text-sm text-center text-yellow-600">{session.leaveCount}</td>
                          <td className="px-4 py-2 text-sm text-center text-blue-600">{session.attendancePercentage}%</td>
                          <td className="px-4 py-2 text-sm text-right text-green-600">Rs. {session.totalFeeCollected.toLocaleString()}</td>
                          <td className="px-4 py-2 text-sm text-right text-blue-600">Rs. {session.infoFeeCollected.toLocaleString()}</td>
                          <td className="px-4 py-2 text-sm text-center text-purple-600">{session.newAdmissions}</td>
                          <td className="px-4 py-2 text-sm text-center text-blue-600">{session.infoAdmissionsCount}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100">
                      <tr>
                        <td className="px-4 py-2 text-sm font-bold text-slate-800">Class Total</td>
                        <td className="px-4 py-2 text-sm text-center font-bold text-slate-800">{classReport.totalStudents}</td>
                        <td className="px-4 py-2 text-sm text-center font-bold text-green-700">{classReport.presentCount}</td>
                        <td className="px-4 py-2 text-sm text-center font-bold text-red-700">{classReport.absentCount}</td>
                        <td className="px-4 py-2 text-sm text-center font-bold text-yellow-700">{classReport.leaveCount}</td>
                        <td className="px-4 py-2 text-sm text-center font-bold text-blue-700">{classReport.attendancePercentage}%</td>
                        <td className="px-4 py-2 text-sm text-right font-bold text-green-700">Rs. {classReport.totalFeeCollected.toLocaleString()}</td>
                        <td className="px-4 py-2 text-sm text-right font-bold text-blue-700">Rs. {classReport.infoFeeCollected.toLocaleString()}</td>
                        <td className="px-4 py-2 text-sm text-center font-bold text-purple-700">{classReport.newAdmissions}</td>
                        <td className="px-4 py-2 text-sm text-center font-bold text-blue-700">{classReport.infoAdmissionsCount}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          ))}

          {/* GRAND TOTAL SECTION */}
          <div className="bg-blue-50 px-6 py-4 border-t-2 border-blue-300">
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
              <div className="text-center">
                <div className="text-xs text-slate-500">📊 GRAND TOTAL</div>
                <div className="text-2xl font-bold text-slate-800">{grandTotal.totalStudents}</div>
                <div className="text-xs text-slate-500">Total Students</div>
              </div>
              <div className="text-center">
                <div className="text-xs text-slate-500">✅ TOTAL PRESENT</div>
                <div className="text-2xl font-bold text-green-600">{grandTotal.presentCount}</div>
                <div className="text-xs text-slate-500">Across All Classes</div>
              </div>
              <div className="text-center">
                <div className="text-xs text-slate-500">❌ TOTAL ABSENT</div>
                <div className="text-2xl font-bold text-red-600">{grandTotal.absentCount}</div>
                <div className="text-xs text-slate-500">Across All Classes</div>
              </div>
              <div className="text-center">
                <div className="text-xs text-slate-500">🌴 TOTAL LEAVE</div>
                <div className="text-2xl font-bold text-yellow-600">{grandTotal.leaveCount}</div>
                <div className="text-xs text-slate-500">Across All Classes</div>
              </div>
              <div className="text-center border-r border-blue-200 pr-2">
                <div className="text-xs text-slate-500">💰 TOTAL FEE</div>
                <div className="text-2xl font-bold text-purple-600">Rs. {grandTotal.totalFeeCollected.toLocaleString()}</div>
                <div className="text-xs text-slate-500">Collected Today</div>
              </div>
              <div className="text-center">
                <div className="text-xs text-slate-500">🧑‍💻 INFO TRANSACTIONS</div>
                <div className="text-2xl font-bold text-blue-600">Rs. {grandTotal.infoFeeCollected.toLocaleString()}</div>
                <div className="text-xs text-slate-500">Fee by Info User</div>
              </div>
              <div className="text-center border-r border-blue-200 pr-2">
                <div className="text-xs text-slate-500">📝 NEW ADMISSIONS</div>
                <div className="text-2xl font-bold text-blue-600">{grandTotal.newAdmissions}</div>
                <div className="text-xs text-slate-500">Today</div>
              </div>
              <div className="text-center">
                <div className="text-xs text-slate-500">🧑‍💻 INFO ADMISSIONS</div>
                <div className="text-2xl font-bold text-blue-600">{grandTotal.infoAdmissionsCount}</div>
                <div className="text-xs text-slate-500">By Info User Today</div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 text-center text-xs text-slate-400">
            <p>Generated on: {new Date().toLocaleString()} | School ERP System</p>
          </div>
        </div>
      )}

      {/* No Report Message */}
      {allReports.length === 0 && !loading && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 text-center">
          <div className="text-4xl mb-3">📊</div>
          <p className="font-medium text-slate-800">No report generated yet</p>
          <p className="text-sm text-slate-500 mt-1">Select date and click &quot;Generate Complete Report&quot;</p>
        </div>
      )}
    </div>
  );
}