'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function PrincipalDashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({
    students: 0,
    sessions: 0,
    todayFee: 0,
    todayAttendance: 0,
  });

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (!stored) { router.replace('/login'); return; }
    const parsed = JSON.parse(stored);
    if (parsed.role !== 'principal') { router.replace('/login'); return; }
    setUser(parsed);
    fetchStats(parsed.school_id);
  }, [router]);

  const fetchStats = async (schoolId) => {
    const today = new Date().toISOString().split('T')[0];

    const { count: studentsCount } = await supabase
      .from('students').select('*', { count: 'exact', head: true })
      .eq('school_id', schoolId);

    const { count: sessionsCount } = await supabase
      .from('sessions').select('*', { count: 'exact', head: true })
      .eq('school_id', schoolId);

    const { data: feeData } = await supabase
      .from('fee_collection').select('amount_received')
      .eq('school_id', schoolId).eq('date', today);

    const todayFee = feeData?.reduce((sum, f) => sum + (f.amount_received || 0), 0) || 0;

    const { count: attendanceCount } = await supabase
      .from('attendance').select('*', { count: 'exact', head: true })
      .eq('school_id', schoolId).eq('date', today).eq('status', 'present');

    setStats({
      students: studentsCount || 0,
      sessions: sessionsCount || 0,
      todayFee,
      todayAttendance: attendanceCount || 0,
    });
  };

  if (!user) return null;

  const menuItems = [
    { label: 'Sessions', desc: 'Create & manage class sessions', icon: '📅', path: '/principal/sessions' },
    { label: 'Admissions', desc: 'Add new students', icon: '📝', path: '/principal/admissions' },
    { label: 'Transfer Student', desc: 'Move student to new class', icon: '🔄', path: '/principal/transfer' },
    { label: 'Student Left', desc: 'Remove student from ERP', icon: '🚶', path: '/principal/left' },
    { label: 'Search Student', desc: 'Find student by reg# or roll#', icon: '🔍', path: '/principal/search' },
    { label: 'Fee Collection', desc: 'Collect and track fees', icon: '💰', path: '/principal/fee' },
    { label: 'Attendance', desc: 'Mark daily attendance', icon: '✅', path: '/principal/attendance' },
    { label: 'Test Marks', desc: 'Enter test results', icon: '📊', path: '/principal/tests' },
    { label: 'DCR', desc: 'Daily campus report', icon: '📋', path: '/principal/dcr' },
  ];

  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-xl font-bold text-slate-800 mb-6">Principal Dashboard</h2>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Students', value: stats.students, icon: '🎓' },
          { label: 'Total Sessions', value: stats.sessions, icon: '📅' },
          { label: "Today's Fee", value: `Rs. ${stats.todayFee.toLocaleString()}`, icon: '💰' },
          { label: 'Present Today', value: stats.todayAttendance, icon: '✅' },
        ].map((s, i) => (
          <div key={i} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <div className="text-2xl mb-2">{s.icon}</div>
            <div className="text-2xl font-bold text-slate-800">{s.value}</div>
            <div className="text-slate-500 text-xs mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Menu */}
      <h3 className="text-lg font-bold text-slate-800 mb-4">Modules</h3>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {menuItems.map((item, i) => (
          <button key={i} onClick={() => router.push(item.path)}
            className="bg-white hover:bg-blue-50 border border-slate-100 rounded-2xl p-5 text-left transition-all shadow-sm">
            <div className="text-2xl mb-2">{item.icon}</div>
            <div className="font-semibold text-slate-800">{item.label}</div>
            <div className="text-slate-500 text-sm mt-1">{item.desc}</div>
          </button>
        ))}
      </div>
    </div>
  );
}