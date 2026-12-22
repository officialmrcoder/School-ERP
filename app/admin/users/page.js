'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function UsersPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    full_name: '',
    cnic: '',
    password: '',
    role: 'principal',
    school_id: '',
    phone: '',
  });

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (!stored) { router.replace('/login'); return; }
    const parsed = JSON.parse(stored);
    if (parsed.role !== 'admin') { router.replace('/login'); return; }
    setUser(parsed);
    fetchData();
  }, [router]);

  const fetchData = async () => {
    const { data: usersData } = await supabase
      .from('users')
      .select('*, schools(name)')
      .in('role', ['principal', 'info'])
      .order('created_at', { ascending: false });

    const { data: schoolsData } = await supabase
      .from('schools')
      .select('*')
      .order('name');

    setUsers(usersData || []);
    setSchools(schoolsData || []);
    setLoading(false);
  };

  const validateForm = () => {
    const cnicClean = formData.cnic.replace(/-/g, '');
    if (cnicClean.length !== 13 || isNaN(cnicClean)) {
      setError('CNIC must be 13 digits. Example: 3520212345678');
      return false;
    }
    if (formData.phone && (formData.phone.length !== 11 || isNaN(formData.phone))) {
      setError('Phone number must be 11 digits. Example: 03001234567');
      return false;
    }
    if (formData.full_name.trim().length < 3) {
      setError('Full name must be at least 3 characters.');
      return false;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return false;
    }
    return true;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    if (!validateForm()) return;
    setSaving(true);
    const { error } = await supabase.from('users').insert([formData]);
    if (error) {
      setError('Error saving user. CNIC may already exist.');
      setSaving(false);
      return;
    }
    setFormData({ full_name: '', cnic: '', password: '', role: 'principal', school_id: '', phone: '' });
    setShowForm(false);
    setSaving(false);
    fetchData();
  };

  const handleToggleActive = async (id, current) => {
    await supabase.from('users').update({ is_active: !current }).eq('id', id);
    fetchData();
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this user?')) return;
    await supabase.from('users').delete().eq('id', id);
    fetchData();
  };

  if (!user) return null;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Manage Users</h2>
          <p className="text-slate-500 text-sm mt-0.5">Add principals and info staff</p>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-all shadow-md shadow-blue-600/20">
          {showForm ? 'Cancel' : '+ Add User'}
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6">
          <h3 className="font-bold text-slate-800 mb-4">New User</h3>
          {error && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl mb-4">⚠️ {error}</div>}
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Full Name *</label>
              <input type="text" placeholder="Enter full name"
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                required
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">CNIC *</label>
              <input type="text" placeholder="3520212345678"
                value={formData.cnic}
                onChange={(e) => setFormData({ ...formData, cnic: e.target.value })}
                required
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Password *</label>
              <input type="text" placeholder="Minimum 6 characters"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Phone</label>
              <input type="text" placeholder="03001234567"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Role *</label>
              <select value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="principal">Principal</option>
                <option value="info">Info Staff</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">School *</label>
              <select value={formData.school_id}
                onChange={(e) => setFormData({ ...formData, school_id: e.target.value })}
                required
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Select School</option>
                {schools.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2 flex justify-end gap-3">
              <button type="button" onClick={() => setShowForm(false)}
                className="px-5 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
                Cancel
              </button>
              <button type="submit" disabled={saving}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all disabled:opacity-50">
                {saving ? 'Saving...' : 'Save User'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-bold text-slate-800">All Users ({users.length})</h3>
        </div>
        {loading ? (
          <div className="p-8 text-center text-slate-400">Loading...</div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-slate-400">
            <div className="text-4xl mb-3">👥</div>
            <p className="font-medium">No users added yet</p>
            <p className="text-sm mt-1">Click &quot;Add User&quot; to get started</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">#</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Name</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">CNIC</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Role</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">School</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Status</th>
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {users.map((u, index) => (
                <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 text-sm text-slate-500">{index + 1}</td>
                  <td className="px-6 py-4 text-sm font-semibold text-slate-800">{u.full_name}</td>
                  <td className="px-6 py-4 text-sm text-slate-500">{u.cnic}</td>
                  <td className="px-6 py-4">
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${u.role === 'principal' ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'}`}>
                      {u.role === 'principal' ? 'Principal' : 'Info Staff'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-500">{u.schools?.name || '-'}</td>
                  <td className="px-6 py-4">
                    <button onClick={() => handleToggleActive(u.id, u.is_active)}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full transition-all ${u.is_active ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' : 'bg-red-50 text-red-500 hover:bg-red-100'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="px-6 py-4">
                    <button onClick={() => handleDelete(u.id)}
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