'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getClasses, getSessionsByClass, getStudentByRoll, getNextRollNumber } from '@/lib/schoolUtils';

export default function TransferStudentPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  
  const [classes, setClasses] = useState([]);
  const [currentClass, setCurrentClass] = useState('');
  const [currentSessions, setCurrentSessions] = useState([]);
  const [currentSession, setCurrentSession] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  const [newClass, setNewClass] = useState('');
  const [newSessions, setNewSessions] = useState([]);
  const [newSession, setNewSession] = useState('');
  const [transferring, setTransferring] = useState(false);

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

  const handleCurrentClassChange = async (className) => {
    setCurrentClass(className);
    setCurrentSession('');
    setCurrentSessions([]);
    setStudent(null);
    if (className && user) {
      const sessionData = await getSessionsByClass(user.school_id, className);
      setCurrentSessions(sessionData);
    }
  };

  const handleNewClassChange = async (className) => {
    setNewClass(className);
    setNewSession('');
    setNewSessions([]);
    if (className && user) {
      const sessionData = await getSessionsByClass(user.school_id, className);
      setNewSessions(sessionData);
    }
  };

  const handleLoadStudent = async () => {
    if (!currentSession || !rollNumber) {
      setError('Please select current class, session and enter roll number.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    
    const data = await getStudentByRoll(user.school_id, currentSession, rollNumber);
    if (!data) {
      setError('Student not found!');
      setStudent(null);
    } else {
      // Fetch session name to display
      const { data: sData } = await supabase.from('sessions').select('name').eq('id', currentSession).single();
      setStudent({ ...data, sessionName: sData?.name || '' });
    }
    setLoading(false);
  };

  const handleTransfer = async () => {
    if (!student || !newClass || !newSession) {
      setError('Please select new class and new session.');
      return;
    }
    if (newSession === currentSession) {
      setError('Student is already in this session.');
      return;
    }
    
    if (!confirm('Are you sure you want to transfer this student? Their class, session, and roll number will change.')) {
      return;
    }

    setTransferring(true);
    setError('');
    
    // Generate new roll number
    const newRollNumber = await getNextRollNumber(newSession);
    
    // Update student
    const { error: updateError } = await supabase
      .from('students')
      .update({
        class: newClass,
        session_id: newSession,
        roll_number: newRollNumber
      })
      .eq('id', student.id);
      
    if (updateError) {
      setError('Error transferring student: ' + updateError.message);
      setTransferring(false);
      return;
    }
    
    setSuccess(`✅ Successfully transferred! ${student.full_name} is now in Class ${newClass} with New Roll Number: ${newRollNumber}`);
    
    // Reset form
    setStudent(null);
    setRollNumber('');
    setCurrentClass('');
    setCurrentSession('');
    setNewClass('');
    setNewSession('');
    setTransferring(false);
  };

  if (!user) return null;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">Transfer Student</h2>
        <p className="text-slate-500 text-sm mt-0.5">Move a student to a new class and session</p>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl mb-4">⚠️ {error}</div>}
      {success && <div className="bg-green-50 text-green-600 text-sm px-4 py-3 rounded-xl mb-4">✅ {success}</div>}

      {/* Load Student Section */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6">
        <h3 className="font-semibold text-slate-700 mb-4">1. Find Student</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Current Class</label>
            <select 
              value={currentClass}
              onChange={(e) => handleCurrentClassChange(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select Class</option>
              {classes.map((c, i) => <option key={i} value={c.class}>{c.class}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Current Session</label>
            <select 
              value={currentSession}
              onChange={(e) => setCurrentSession(e.target.value)}
              disabled={!currentClass}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
            >
              <option value="">Select Session</option>
              {currentSessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Roll Number</label>
            <input 
              type="number" 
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
              {loading ? 'Searching...' : '🔍 Load Student'}
            </button>
          </div>
        </div>
      </div>

      {student && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <div className="bg-blue-50 rounded-xl p-4 mb-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <div className="text-xs text-slate-500">Student Name</div>
                <div className="font-bold text-slate-800">{student.full_name}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Father Name</div>
                <div className="font-bold text-slate-800">{student.father_name || '-'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Current Class</div>
                <div className="font-bold text-slate-800">{student.class}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Current Session</div>
                <div className="font-bold text-slate-800">{student.sessionName}</div>
              </div>
            </div>
          </div>

          <h3 className="font-semibold text-slate-700 mb-4">2. Transfer To</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">New Class</label>
              <select 
                value={newClass}
                onChange={(e) => handleNewClassChange(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select New Class</option>
                {classes.map((c, i) => <option key={i} value={c.class}>{c.class}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">New Session</label>
              <select 
                value={newSession}
                onChange={(e) => setNewSession(e.target.value)}
                disabled={!newClass}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
              >
                <option value="">Select New Session</option>
                {newSessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleTransfer}
              disabled={transferring}
              className="bg-green-600 hover:bg-green-700 text-white font-bold px-6 py-3 rounded-xl transition-all disabled:opacity-50"
            >
              {transferring ? 'Transferring...' : '🚀 Transfer Student'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
