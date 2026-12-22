'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getSessionsByClass, getClasses } from '@/lib/schoolUtils';

export default function AttendancePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState('');
  const [disciplines, setDisciplines] = useState([]);
  const [selectedDiscipline, setSelectedDiscipline] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [isAlreadySaved, setIsAlreadySaved] = useState(false);
  const [error, setError] = useState('');
  
  const [presentCount, setPresentCount] = useState(0);
  const [absentCount, setAbsentCount] = useState(0);
  const [leaveCount, setLeaveCount] = useState(0);

  const isFutureDate = (dateStr) => {
    const today = new Date().toISOString().split('T')[0];
    return dateStr > today;
  };

  // Check if user can edit (only admin or principal can edit after save)
  const canEdit = () => {
    return user?.role === 'admin' || user?.role === 'principal';
  };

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
    setSelectedDiscipline('');
    setStudents([]);
    setAttendance({});
    setSessions([]);
    setDisciplines([]);
    setIsAlreadySaved(false);
    
    if (className && user) {
      const sessionData = await getSessionsByClass(user.school_id, className);
      setSessions(sessionData);
    }
  };

  const handleSessionChange = async (sessionId) => {
    setSelectedSession(sessionId);
    setSelectedDiscipline('');
    setStudents([]);
    setAttendance({});
    setIsAlreadySaved(false);
    
    if (sessionId) {
      // Get unique disciplines from students in this session
      const { data: studentsData } = await supabase
        .from('students')
        .select('discipline')
        .eq('school_id', user.school_id)
        .eq('session_id', sessionId)
        .not('discipline', 'is', null);
      
      const uniqueDisciplines = [...new Set(studentsData?.map(s => s.discipline).filter(Boolean))];
      setDisciplines(uniqueDisciplines);
    }
  };

  const loadStudents = async () => {
    if (!selectedSession) {
      setError('Please select a session first.');
      return;
    }

    setLoading(true);
    setError('');
    setSaved(false);

    let query = supabase
      .from('students')
      .select('*')
      .eq('school_id', user.school_id)
      .eq('session_id', selectedSession)
      .order('roll_number');

    if (selectedDiscipline) {
      query = query.eq('discipline', selectedDiscipline);
    }

    const { data: studentsData, error: studentsError } = await query;

    if (studentsError || !studentsData || studentsData.length === 0) {
      setError('No student found in this session/discipline.');
      setLoading(false);
      return;
    }

    setStudents(studentsData);

    // Check if attendance already exists for this date
    const { data: existingAttendance, error: attError } = await supabase
      .from('attendance')
      .select('*')
      .eq('school_id', user.school_id)
      .eq('session_id', selectedSession)
      .eq('date', date);

    if (attError) {
      console.error('Error fetching attendance:', attError);
    }

    // 🔥 FIX: Properly check if attendance exists
    const hasAttendance = existingAttendance && existingAttendance.length > 0;
    
    if (hasAttendance) {
      // Attendance already exists
      setIsAlreadySaved(true);
      const attMap = {};
      existingAttendance.forEach(a => {
        attMap[a.student_id] = a.status;
      });
      setAttendance(attMap);
      updateCounts(attMap);
      
      if (!canEdit()) {
        setError('⚠️ Attendance already saved for this date. Only Admin/Principal can edit.');
      }
    } else {
      // New attendance - all present by default
      setIsAlreadySaved(false);
      const attMap = {};
      studentsData.forEach(s => {
        attMap[s.id] = 'present';
      });
      setAttendance(attMap);
      updateCounts(attMap);
    }
    
    setLoading(false);
  };

  const updateCounts = (attMap) => {
    const values = Object.values(attMap);
    const present = values.filter(v => v === 'present').length;
    const absent = values.filter(v => v === 'absent').length;
    const leave = values.filter(v => v === 'leave').length;
    
    setPresentCount(present);
    setAbsentCount(absent);
    setLeaveCount(leave);
  };

  const handleStatusChange = (studentId, newStatus) => {
    // 🔥 FIX: If already saved and user cannot edit, then block it.
    if (isAlreadySaved && !canEdit()) {
      setError('⚠️ Attendance already saved! Only Admin/Principal can edit.');
      return;
    }
    
    const newAttendance = {
      ...attendance,
      [studentId]: newStatus
    };
    setAttendance(newAttendance);
    updateCounts(newAttendance);
  };

  const handleSave = async () => {
    if (students.length === 0) {
      setError('Please load students first.');
      return;
    }

    if (isFutureDate(date)) {
      setError('❌ Cannot mark attendance for a future date!');
      return;
    }

    // 🔥 FIX: If already saved and user cannot edit, then block it.
    if (isAlreadySaved && !canEdit()) {
      setError('⚠️ Attendance already saved! Only Admin/Principal can edit.');
      return;
    }

    setSaving(true);
    setError('');

    // Delete existing attendance for this date + session
    await supabase
      .from('attendance')
      .delete()
      .eq('school_id', user.school_id)
      .eq('session_id', selectedSession)
      .eq('date', date);

    // Insert new attendance records
    const records = students.map(s => ({
      school_id: user.school_id,
      session_id: selectedSession,
      student_id: s.id,
      class: selectedClass,
      date: date,
      status: attendance[s.id] || 'present',
    }));

    const { error: insertError } = await supabase
      .from('attendance')
      .insert(records);

    if (insertError) {
      console.error('Save error:', insertError);
      setError('Error saving attendance: ' + insertError.message);
      setSaving(false);
      return;
    }

    setSaved(true);
    setIsAlreadySaved(true);
    setSaving(false);
    
    setTimeout(() => setSaved(false), 3000);
  };

  const handleDateChange = (newDate) => {
    setDate(newDate);
    setStudents([]);
    setAttendance({});
    setSaved(false);
    setIsAlreadySaved(false);
    setError('');
  };

  const getStatusIcon = (studentId, statusValue) => {
    const currentStatus = attendance[studentId];
    const isActive = currentStatus === statusValue;
    
    // 🔥 FIX: Disable buttons if already saved and user cannot edit
    const isDisabled = isAlreadySaved && !canEdit();
    
    let bgClass = 'bg-gray-100 text-gray-500 hover:bg-gray-200';
    if (isActive) {
      if (statusValue === 'present') bgClass = 'bg-green-600 text-white';
      else if (statusValue === 'absent') bgClass = 'bg-red-600 text-white';
      else if (statusValue === 'leave') bgClass = 'bg-yellow-600 text-white';
    }
    
    let label = '';
    if (statusValue === 'present') label = 'P';
    else if (statusValue === 'absent') label = 'A';
    else label = 'L';
    
    let fullLabel = '';
    if (statusValue === 'present') fullLabel = 'PRE';
    else if (statusValue === 'absent') fullLabel = 'ABS';
    else fullLabel = 'LEA';
    
    return (
      <button
        onClick={() => handleStatusChange(studentId, statusValue)}
        disabled={isDisabled}
        className={`w-10 h-10 rounded-lg text-sm font-bold transition-all ${bgClass} ${
          isActive ? 'ring-2 ring-offset-1 ring-blue-500' : ''
        } disabled:opacity-50 disabled:cursor-not-allowed`}
        title={fullLabel}
      >
        {label}
      </button>
    );
  };

  if (!user) return null;

  return (
    <div className="max-w-full overflow-x-auto">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">Attendance Roster</h2>
        <p className="text-slate-500 text-sm mt-0.5">
          Campus: {user?.school_name || 'School'} | Program: MATRIC
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 mb-5">
        {error && (
          <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl mb-4">
            ⚠️ {error}
          </div>
        )}
        {saved && (
          <div className="bg-green-50 text-green-600 text-sm px-4 py-3 rounded-xl mb-4">
            ✅ Attendance saved successfully!
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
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
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Session & Section *</label>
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
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Discipline</label>
            <select 
              value={selectedDiscipline}
              onChange={(e) => setSelectedDiscipline(e.target.value)}
              disabled={!selectedSession}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
            >
              <option value="">-- All Disciplines --</option>
              {disciplines.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Date *</label>
            <input 
              type="date" 
              value={date}
              onChange={(e) => handleDateChange(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {isFutureDate(date) && (
              <p className="text-red-500 text-xs mt-1">❌ Future date selected!</p>
            )}
          </div>

          <div className="flex items-end">
            <button 
              onClick={loadStudents} 
              disabled={loading || !selectedSession}
              className="w-full bg-slate-700 hover:bg-slate-800 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all disabled:opacity-50"
            >
              {loading ? 'Loading...' : '📖 Load Roster'}
            </button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      {students.length > 0 && (
        <div className="grid grid-cols-4 gap-4 mb-5">
          <div className="bg-white rounded-xl p-4 border border-slate-100 text-center">
            <div className="text-2xl font-bold text-slate-800">{students.length}</div>
            <div className="text-xs text-slate-500 mt-1">Total Students</div>
          </div>
          <div className="bg-green-50 rounded-xl p-4 border border-green-100 text-center">
            <div className="text-2xl font-bold text-green-600">{presentCount}</div>
            <div className="text-xs text-slate-500 mt-1">PRE (Present)</div>
          </div>
          <div className="bg-red-50 rounded-xl p-4 border border-red-100 text-center">
            <div className="text-2xl font-bold text-red-600">{absentCount}</div>
            <div className="text-xs text-slate-500 mt-1">ABS (Absent)</div>
          </div>
          <div className="bg-yellow-50 rounded-xl p-4 border border-yellow-100 text-center">
            <div className="text-2xl font-bold text-yellow-600">{leaveCount}</div>
            <div className="text-xs text-slate-500 mt-1">LEA (Leave)</div>
          </div>
        </div>
      )}

      {/* Attendance Table - Roster Style */}
      {students.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-3 bg-slate-50">
            <div>
              <h3 className="font-bold text-slate-800">
                Attendance Roster — {date}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Click on P (Present), A (Absent), or L (Leave) to mark attendance
                {isAlreadySaved && !canEdit() && ' — 🔒 Already saved, cannot edit'}
                {isAlreadySaved && canEdit() && ' — ✏️ Edit mode (Admin/Principal)'}
                {!isAlreadySaved && ' — ✨ New attendance (can edit)'}
              </p>
            </div>
            <button 
              onClick={handleSave} 
              disabled={saving || isFutureDate(date)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2 rounded-xl transition-all disabled:opacity-50"
            >
              {saving ? 'Saving...' : '💾 Save Attendance'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px]">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">#</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Roll #</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Registration #</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Name</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Father</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Class</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Discipline</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase">ABS</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase">LEA</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase">PRE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {students.map((s, index) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-sm text-slate-500">{index + 1}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-slate-700">{s.roll_number}</td>
                    <td className="px-4 py-3 text-sm text-slate-600 font-mono text-xs">{s.reg_number}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-slate-800">{s.full_name}</td>
                    <td className="px-4 py-3 text-sm text-slate-500">{s.father_name || '-'}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{s.class}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{s.discipline || '-'}</td>
                    <td className="px-4 py-3 text-center">
                      {getStatusIcon(s.id, 'absent')}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {getStatusIcon(s.id, 'leave')}
                     </td>
                    <td className="px-4 py-3 text-center">
                      {getStatusIcon(s.id, 'present')}
                     </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}