'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getClasses, getSessionsByClass } from '@/lib/schoolUtils';

export default function StudentLeftPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);

  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState('');
  const [rollNumber, setRollNumber] = useState('');

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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
    setSessions([]);
    setStudent(null);
    setError('');
    setSuccess('');
    if (className && user) {
      const data = await getSessionsByClass(user.school_id, className);
      setSessions(data);
    }
  };

  const handleLoadStudent = async () => {
    if (!selectedSession || !rollNumber) {
      setError('Class, Session, and Roll Number are all required.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    setStudent(null);

    const { data, error: err } = await supabase
      .from('students')
      .select('*, sessions(name)')
      .eq('school_id', user.school_id)
      .eq('session_id', selectedSession)
      .eq('roll_number', parseInt(rollNumber))
      .single();

    if (err || !data) {
      setError('Student not found. Please check roll number, class, and session.');
    } else {
      setStudent(data);
    }
    setLoading(false);
  };

  const handleMarkLeft = async () => {
    if (!student) return;

    const confirmed = confirm(
      `⚠️ WARNING!\n\nWARNING!

Are you sure you want to remove "" from the ERP?

This will:
- Delete student record
- Delete fee history
- Delete attendance records

This action CANNOT be undone!`
    );
    if (!confirmed) return;

    setDeleting(true);
    setError('');

    try {
      // 1. Delete attendance records
      await supabase.from('attendance')
        .delete()
        .eq('school_id', user.school_id)
        .eq('student_id', student.id);

      // 2. Delete test_marks records
      await supabase.from('test_marks')
        .delete()
        .eq('student_id', student.id);

      // 3. Delete fee collection records
      await supabase.from('fee_collection')
        .delete()
        .eq('school_id', user.school_id)
        .eq('student_id', student.id);

      // 4. Finally delete student
      const { error: delErr } = await supabase
        .from('students')
        .delete()
        .eq('id', student.id)
        .eq('school_id', user.school_id);

      if (delErr) {
        setError('Error: ' + delErr.message);
      } else {
        setSuccess(`✅ "${student.full_name}" has been removed from the ERP. All records deleted.`);
        setStudent(null);
        setRollNumber('');
        setSelectedClass('');
        setSelectedSession('');
        setSessions([]);
      }
    } catch (e) {
      setError('Unexpected error: ' + e.message);
    }

    setDeleting(false);
  };

  if (!user) return null;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">🚪 Student Left</h2>
        <p className="text-slate-500 text-sm mt-0.5">Remove a student from the school and delete their complete record from the ERP.</p>
      </div>

      {/* Warning Banner */}
      <div className="bg-red-50 border border-red-200 rounded-2xl p-4 mb-6">
        <div className="flex items-start gap-3">
          <span className="text-2xl">⚠️</span>
          <div>
            <p className="font-semibold text-red-700">Important Notice</p>
            <p className="text-sm text-red-600 mt-1">
              This feature will <strong>permanently delete</strong> the student&apos;s complete record including fee history, attendance, and test marks. This action cannot be undone.
            </p>
          </div>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl mb-4">⚠️ {error}</div>}
      {success && <div className="bg-green-50 text-green-700 text-sm px-4 py-3 rounded-xl mb-4">{success}</div>}

      {/* Find Student */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6">
        <h3 className="font-semibold text-slate-700 mb-4">🔍 Student Dhoondo</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Class</label>
            <select
              value={selectedClass}
              onChange={(e) => handleClassChange(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
            >
              <option value="">-- Select Class --</option>
              {classes.map((c, i) => <option key={i} value={c.class}>{c.class}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Session</label>
            <select
              value={selectedSession}
              onChange={(e) => setSelectedSession(e.target.value)}
              disabled={!selectedClass}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 disabled:bg-slate-100"
            >
              <option value="">-- Select Session --</option>
              {sessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Roll Number</label>
            <input
              type="number"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder="e.g. 1"
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={handleLoadStudent}
              disabled={loading}
              className="w-full bg-slate-700 hover:bg-slate-800 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all disabled:opacity-50"
            >
              {loading ? 'Searching...' : '🔍 Load Student'}
            </button>
          </div>
        </div>
      </div>

      {/* Student Card */}
      {student && (
        <div className="bg-white rounded-2xl shadow-sm border border-red-100 p-6">
          <h3 className="font-semibold text-slate-700 mb-4">👤 Student Details</h3>

          <div className="bg-red-50 rounded-xl p-5 mb-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <div className="text-xs text-slate-500 mb-1">Student Name</div>
                <div className="font-bold text-slate-800 text-sm">{student.full_name}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1">Father Name</div>
                <div className="font-bold text-slate-800 text-sm">{student.father_name || '-'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1">Class</div>
                <div className="font-bold text-slate-800 text-sm">{student.class}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1">Session</div>
                <div className="font-bold text-slate-800 text-sm">{student.sessions?.name || '-'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1">Roll Number</div>
                <div className="font-bold text-slate-800 text-sm">{student.roll_number}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1">Reg Number</div>
                <div className="font-bold text-slate-800 text-sm">{student.reg_number || '-'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1">Gender</div>
                <div className="font-bold text-slate-800 text-sm capitalize">{student.gender}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1">Monthly Fee</div>
                <div className="font-bold text-red-600 text-sm">Rs. {student.monthly_fee?.toLocaleString() || '0'}</div>
              </div>
            </div>
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6">
            <p className="text-sm text-yellow-800">
              ⚠️ <strong>The student complete record will be deleted:</strong> Fee history, attendance, test marks, and profile. This will be permanently removed.
            </p>
          </div>

          <div className="flex justify-end gap-3">
            <button
              onClick={() => { setStudent(null); setRollNumber(''); }}
              className="px-5 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleMarkLeft}
              disabled={deleting}
              className="px-6 py-2.5 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-all disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : '🚪 Mark as Left & Delete Record'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
