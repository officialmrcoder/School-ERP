'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function SessionsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    class: '',
    name: '',
    start_date: '',
  });

  const classes = ['6th', '7th', '8th', '9th', '10th', '11th', '12th'];

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (!stored) { router.replace('/login'); return; }
    const parsed = JSON.parse(stored);
    if (parsed.role !== 'principal') { router.replace('/login'); return; }
    setUser(parsed);
    fetchSessions(parsed.school_id);
  }, [router]);

  const fetchSessions = async (schoolId) => {
    const { data } = await supabase
      .from('sessions')
      .select('*')
      .eq('school_id', schoolId)
      .order('created_at', { ascending: false });
    setSessions(data || []);
    setLoading(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    if (!formData.class || !formData.name) {
      setError('Class and Session name must be provided.');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('sessions').insert([{
      ...formData,
      school_id: user.school_id,
    }]);
    if (error) {
      setError('Error saving session. Try again.');
      setSaving(false);
      return;
    }
    setFormData({ class: '', name: '', start_date: '' });
    setShowForm(false);
    setSaving(false);
    fetchSessions(user.school_id);
  };

  const handleDelete = async (id) => {
    if (!confirm('Are You Sure, Delete Session? Note: This will also delete any attendance or test records tied to this session.')) return;
    
    // First check if there are students
    const { count, error: countErr } = await supabase.from('students').select('*', { count: 'exact', head: true }).eq('school_id', user.school_id).eq('session_id', id);
    if (count > 0) {
      alert(`Cannot delete! There are still ${count} student(s) in this session. Transfer them first.`);
      return;
    }
    
    // Delete in correct order to avoid foreign key constraints
    // test_marks references tests, so delete test_marks FIRST, then tests
    await supabase.from('attendance').delete().eq('school_id', user.school_id).eq('session_id', id);
    await supabase.from('test_marks').delete().eq('session_id', id);
    await supabase.from('tests').delete().eq('school_id', user.school_id).eq('session_id', id);
    
    // Finally delete session
    const { error } = await supabase.from('sessions').delete().eq('school_id', user.school_id).eq('id', id);
    
    if (error) {
      alert('Delete failed! ' + error.message);
      console.error('Delete error:', error);
    } else {
      alert('Session successfully deleted.');
    }
    fetchSessions(user.school_id);
  };

  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Sessions</h2>
          <p className="text-slate-500 text-sm mt-0.5">Create and Manage Class & Sessions</p>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-all shadow-md shadow-blue-600/20">
          {showForm ? 'Cancel' : '+ New Session'}
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6">
          <h3 className="font-bold text-slate-800 mb-4">New Session</h3>
          {error && (
            <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl mb-4">⚠️ {error}</div>
          )}
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Class *</label>
              <select value={formData.class}
                onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                required
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Select Class</option>
                {classes.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Session Name *</label>
              <input type="text" placeholder="e.g. Jan-2025, Annual 2025"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Start Date</label>
              <input type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="md:col-span-3 flex justify-end gap-3">
              <button type="button" onClick={() => setShowForm(false)}
                className="px-5 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
                Cancel
              </button>
              <button type="submit" disabled={saving}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all disabled:opacity-50">
                {saving ? 'Saving...' : 'Save Session'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Sessions List */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-bold text-slate-800">All Sessions ({sessions.length})</h3>
        </div>
        {loading ? (
          <div className="p-8 text-center text-slate-400">Loading...</div>
        ) : sessions.length === 0 ? (
          <div className="p-8 text-center text-slate-400">
            <div className="text-4xl mb-3">📅</div>
            <p className="font-medium">No Session</p>
            <p className="text-sm mt-1">&quot;New Session&quot; click to create session</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">#</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Class</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Session Name</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Start Date</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Students</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {sessions.map((s, index) => (
                <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 text-sm text-slate-500">{index + 1}</td>
                  <td className="px-6 py-4">
                    <span className="bg-blue-50 text-blue-600 text-xs font-semibold px-2.5 py-1 rounded-full">
                      {s.class}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm font-semibold text-slate-800">{s.name}</td>
                  <td className="px-6 py-4 text-sm text-slate-500">{s.start_date || '-'}</td>
                  <td className="px-6 py-4 text-sm text-slate-500">
                    <StudentCount sessionId={s.id} />
                  </td>
                  <td className="px-6 py-4">
                    <button onClick={() => handleDelete(s.id)}
                      className="text-red-500 hover:text-red-700 text-sm font-medium transition-colors">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// Student count per session
function StudentCount({ sessionId }) {
  const [count, setCount] = useState('-');
  useEffect(() => {
    supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('session_id', sessionId)
      .then(({ count }) => setCount(count || 0));
  }, [sessionId]);
  return <span>{count}</span>;
}