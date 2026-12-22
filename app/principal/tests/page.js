'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getSessionsByClass, getClasses } from '@/lib/schoolUtils';

export default function TestsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState('');
  const [disciplines, setDisciplines] = useState([]);
  const [selectedDiscipline, setSelectedDiscipline] = useState('');
  const [students, setStudents] = useState([]);
  const [tests, setTests] = useState([]);
  const [testMarks, setTestMarks] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  
  const [selectedSubject, setSelectedSubject] = useState('');
  const subjects = ['Math', 'Physics', 'Chemistry', 'Biology', 'English', 'Urdu', 'Computer', 'Islamiat', 'Pakistan Studies'];
  
  const [showNewTestForm, setShowNewTestForm] = useState(false);
  const [newTestType, setNewTestType] = useState('CT');
  const [newTestNumber, setNewTestNumber] = useState('T1');
  const [newConductDate, setNewConductDate] = useState(new Date().toISOString().split('T')[0]);
  const [newTotalMarks, setNewTotalMarks] = useState('');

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
    setSelectedSubject('');
    setStudents([]);
    setTests([]);
    setTestMarks({});
    setSessions([]);
    setDisciplines([]);
    
    if (className && user) {
      const sessionData = await getSessionsByClass(user.school_id, className);
      setSessions(sessionData);
    }
  };

  const handleSessionChange = async (sessionId) => {
    setSelectedSession(sessionId);
    setSelectedDiscipline('');
    setSelectedSubject('');
    setStudents([]);
    setTests([]);
    setTestMarks({});
    
    if (sessionId) {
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

  const loadData = async () => {
    if (!selectedSession) {
      setError('Please select a session first.');
      return;
    }
    if (!selectedSubject) {
      setError('Please select a subject.');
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

    const { data: testsData, error: testsError } = await supabase
      .from('tests')
      .select('*')
      .eq('school_id', user.school_id)
      .eq('session_id', selectedSession)
      .eq('subject', selectedSubject)
      .order('test_type', { ascending: true })
      .order('test_number', { ascending: true });

    if (!testsError && testsData) {
      setTests(testsData);
    }

    const studentIds = studentsData.map(s => s.id);
    const testIds = testsData?.map(t => t.id) || [];

    if (studentIds.length > 0 && testIds.length > 0) {
      const { data: marksData, error: marksError } = await supabase
        .from('test_marks')
        .select('*')
        .in('student_id', studentIds)
        .in('test_id', testIds);

      if (!marksError && marksData) {
        const marksMap = {};
        marksData.forEach(m => {
          const key = `${m.student_id}_${m.test_id}`;
          marksMap[key] = m.marks_obtained;
        });
        setTestMarks(marksMap);
      }
    }

    setLoading(false);
  };

  const getMarkForStudent = (studentId, testId) => {
    const key = `${studentId}_${testId}`;
    return testMarks[key] !== undefined ? testMarks[key] : '';
  };

  const handleMarkChange = (studentId, testId, value, totalMarks) => {
    if (!canEdit()) {
      setError('⚠️ Only Admin/Principal can edit marks.');
      return;
    }
    
    if (value === '') {
      const key = `${studentId}_${testId}`;
      const newMarks = { ...testMarks };
      delete newMarks[key];
      setTestMarks(newMarks);
      return;
    }
    
    let markValue = parseFloat(value);
    const maxMarks = parseFloat(totalMarks);
    
    if (isNaN(markValue)) {
      return;
    }
    
    if (markValue > maxMarks) {
      setError(`❌ Marks cannot exceed ${maxMarks}!`);
      return;
    }
    
    setError('');
    const key = `${studentId}_${testId}`;
    setTestMarks(prev => ({ ...prev, [key]: markValue }));
  };

  // 🔥 Check if test already exists
  const checkTestExists = async () => {
    const { data, error } = await supabase
      .from('tests')
      .select('id')
      .eq('school_id', user.school_id)
      .eq('session_id', selectedSession)
      .eq('subject', selectedSubject)
      .eq('test_type', newTestType)
      .eq('test_number', newTestNumber)
      .maybeSingle();

    if (error) {
      console.error('Check error:', error);
      return false;
    }
    return !!data;
  };

  const handleAddNewTest = async () => {
    if (!selectedSubject) {
      setError('Please select a subject.');
      return;
    }
    if (!newTotalMarks || parseFloat(newTotalMarks) <= 0) {
      setError('Please enter total marks.');
      return;
    }

    setSaving(true);
    setError('');

    // 🔥 Check for duplicate test
    const exists = await checkTestExists();
    if (exists) {
      setError(`⚠️ ${newTestType}-${newTestNumber} already exists for ${selectedSubject}!`);
      setSaving(false);
      return;
    }

    const { error: testError } = await supabase
      .from('tests')
      .insert([{
        school_id: user.school_id,
        session_id: selectedSession,
        class: selectedClass,
        subject: selectedSubject,
        test_type: newTestType,
        test_number: newTestNumber,
        conduct_date: newConductDate,
        total_marks: parseInt(newTotalMarks),
      }]);

    if (testError) {
      setError('Error adding test: ' + testError.message);
      setSaving(false);
      return;
    }

    setSaved(true);
    setShowNewTestForm(false);
    setNewTestType('CT');
    setNewTestNumber('T1');
    setNewTotalMarks('');
    
    await loadData();
    
    setSaving(false);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleSaveAllMarks = async () => {
    if (students.length === 0) {
      setError('Please load students first.');
      return;
    }

    if (!canEdit()) {
      setError('⚠️ Only Admin/Principal can save marks.');
      return;
    }

    setSaving(true);
    setError('');

    for (const test of tests) {
      const marksRecords = [];
      
      for (const student of students) {
        const key = `${student.id}_${test.id}`;
        const mark = testMarks[key];
        
        if (mark !== undefined && mark !== '' && mark !== null) {
          marksRecords.push({
            test_id: test.id,
            student_id: student.id,
            marks_obtained: parseFloat(mark) || 0,
          });
        }
      }

      if (marksRecords.length > 0) {
        await supabase.from('test_marks').delete().eq('test_id', test.id);
        
        const { error: marksError } = await supabase
          .from('test_marks')
          .insert(marksRecords);

        if (marksError) {
          setError('Error saving marks for test: ' + test.test_type + test.testNumber);
          setSaving(false);
          return;
        }
      }
    }

    setSaved(true);
    setSaving(false);
    setTimeout(() => setSaved(false), 3000);
  };

  const getTestLabel = (test) => {
    return `${test.test_type}-${test.test_number}`;
  };

  if (!user) return null;

  return (
    <div className="max-w-full overflow-x-auto">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">Test Marks Entry</h2>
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
            ✅ Test marks saved successfully!
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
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
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">Subject *</label>
            <select 
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Select Subject --</option>
              {subjects.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-3">
          <button 
            onClick={loadData} 
            disabled={loading || !selectedSession || !selectedSubject}
            className="bg-slate-700 hover:bg-slate-800 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-all disabled:opacity-50"
          >
            {loading ? 'Loading...' : '📖 Load Tests & Students'}
          </button>
          
          <button 
            onClick={() => setShowNewTestForm(!showNewTestForm)}
            disabled={!selectedSession || !selectedSubject}
            className="bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-all disabled:opacity-50"
          >
            + Add New Test
          </button>
        </div>
      </div>

      {/* Add New Test Form */}
      {showNewTestForm && selectedSession && selectedSubject && (
        <div className="bg-blue-50 rounded-2xl p-5 mb-5 border border-blue-200">
          <h3 className="font-bold text-slate-800 mb-4">Add New Test for {selectedSubject}</h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Test Type</label>
              <select 
                value={newTestType}
                onChange={(e) => setNewTestType(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="CT">CT</option>
                <option value="Monthly">Monthly</option>
                <option value="Mid">Mid</option>
                <option value="Final">Final</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Test Number</label>
              <select 
                value={newTestNumber}
                onChange={(e) => setNewTestNumber(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="T1">T1</option>
                <option value="T2">T2</option>
                <option value="T3">T3</option>
                <option value="T4">T4</option>
                <option value="T5">T5</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Total Marks</label>
              <input type="number" placeholder="e.g. 25"
                value={newTotalMarks}
                onChange={(e) => setNewTotalMarks(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Test Date</label>
              <input type="date"
                value={newConductDate}
                onChange={(e) => setNewConductDate(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex items-end gap-2">
              <button 
                onClick={handleAddNewTest}
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all"
              >
                Add Test
              </button>
              <button 
                onClick={() => setShowNewTestForm(false)}
                className="bg-gray-300 hover:bg-gray-400 text-slate-700 text-sm font-semibold px-4 py-2.5 rounded-xl transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Marks Table */}
      {students.length > 0 && tests.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50">
            <h3 className="font-bold text-slate-800">
              {selectedSubject} — Marks Roster
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Total Students: {students.length} | Tests: {tests.length}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px]">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">#</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Roll #</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Reg #</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Name</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Father</th>
                  {tests.map((test, idx) => (
                    <th key={idx} className="text-center px-3 py-3 text-xs font-semibold text-slate-500 uppercase">
                      {getTestLabel(test)}
                      <br/>
                      <span className="text-[9px] text-slate-300">/{test.total_marks}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {students.map((student, index) => (
                  <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-sm text-slate-500">{index + 1}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-slate-700">{student.roll_number}</td>
                    <td className="px-4 py-3 text-sm text-slate-600 font-mono text-xs">{student.reg_number}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-slate-800">{student.full_name}</td>
                    <td className="px-4 py-3 text-sm text-slate-500">{student.father_name || '-'}</td>
                    {tests.map((test, idx) => (
                      <td key={idx} className="px-3 py-3 text-center">
                        <input 
                          type="number" 
                          min="0" 
                          max={test.total_marks}
                          value={getMarkForStudent(student.id, test.id)}
                          onChange={(e) => handleMarkChange(student.id, test.id, e.target.value, test.total_marks)}
                          disabled={!canEdit()}
                          className={`w-16 border border-slate-200 rounded-lg px-2 py-1.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            !canEdit() ? 'bg-gray-100' : ''
                          }`}
                          placeholder="0"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 🔥 Save Button at the bottom */}
          <div className="px-6 py-4 border-t border-slate-100 flex justify-end bg-slate-50">
            <button 
              onClick={handleSaveAllMarks}
              disabled={saving || !canEdit()}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-6 py-2.5 rounded-xl transition-all disabled:opacity-50"
            >
              {saving ? 'Saving...' : '💾 Save All Marks'}
            </button>
          </div>
        </div>
      )}

      {/* No tests message */}
      {students.length > 0 && tests.length === 0 && !loading && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 text-center">
          <div className="text-4xl mb-3">📭</div>
          <p className="font-medium text-slate-800">No tests found for {selectedSubject}</p>
          <p className="text-sm text-slate-500 mt-1">Click &quot;+ Add New Test&quot; to create a test</p>
        </div>
      )}
    </div>
  );
}