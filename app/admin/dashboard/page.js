'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function AdminDashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({
    schools: 0,
    principals: 0,
    infoStaff: 0,
  });

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (!stored) { router.replace('/login'); return; }
    const parsed = JSON.parse(stored);
    if (parsed.role !== 'admin') { router.replace('/login'); return; }
    setUser(parsed);
    fetchStats();
  }, [router]);

  const fetchStats = async () => {
    const { count: schoolsCount } = await supabase
      .from('schools')
      .select('*', { count: 'exact', head: true });

    const { count: principalsCount } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'principal');

    const { count: infoCount } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'info');

    setStats({
      schools: schoolsCount || 0,
      principals: principalsCount || 0,
      infoStaff: infoCount || 0,
    });
  };

  if (!user) return null;

  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-xl font-bold text-slate-800 mb-6">Admin Dashboard</h2>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <div className="text-3xl mb-2">🏫</div>
          <div className="text-3xl font-bold text-slate-800">{stats.schools}</div>
          <div className="text-slate-500 text-sm mt-1">Total Schools</div>
        </div>
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <div className="text-3xl mb-2">👨‍💼</div>
          <div className="text-3xl font-bold text-slate-800">{stats.principals}</div>
          <div className="text-slate-500 text-sm mt-1">Total Principals</div>
        </div>
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <div className="text-3xl mb-2">👤</div>
          <div className="text-3xl font-bold text-slate-800">{stats.infoStaff}</div>
          <div className="text-slate-500 text-sm mt-1">Total Info Staff</div>
        </div>
      </div>

      {/* Quick Actions */}
      <h3 className="text-lg font-bold text-slate-800 mb-4">Quick Actions</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button onClick={() => router.push('/admin/schools')}
          className="bg-white hover:bg-blue-50 border border-slate-100 rounded-2xl p-5 text-left transition-all shadow-sm">
          <div className="text-2xl mb-2">🏫</div>
          <div className="font-semibold text-slate-800">Manage Schools</div>
          <div className="text-slate-500 text-sm mt-1">Add or manage schools</div>
        </button>
        <button onClick={() => router.push('/admin/users')}
          className="bg-white hover:bg-blue-50 border border-slate-100 rounded-2xl p-5 text-left transition-all shadow-sm">
          <div className="text-2xl mb-2">👥</div>
          <div className="font-semibold text-slate-800">Manage Users</div>
          <div className="text-slate-500 text-sm mt-1">Add principals and info staff</div>
        </button>
      </div>
    </div>
  );
}