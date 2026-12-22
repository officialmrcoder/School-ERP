'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { 
  getSessionsByClass, 
  getNextRollNumber, 
  generateRegNumber,
  getClasses 
} from '@/lib/schoolUtils';

// CNIC Validation: Must be exactly 13 digits — REQUIRED field
function isValidCNIC(cnic) {
  if (!cnic || cnic.trim() === '') return false; // CNIC is REQUIRED — empty not allowed
  const digitsOnly = cnic.replace(/[^0-9]/g, '');
  return digitsOnly.length === 13;
}

// Auto-format CNIC as XXXXX-XXXXXXX-X
function formatCNIC(value) {
  const digits = value.replace(/[^0-9]/g, '').slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

// Phone Validation: Must be exactly 11 digits — REQUIRED field
function isValidPhone(phone) {
  if (!phone || phone.trim() === '') return false;
  const digitsOnly = phone.replace(/[^0-9]/g, '');
  return digitsOnly.length === 11;
}

// Auto-format Phone as 0300-1234567
function formatPhone(value) {
  const digits = value.replace(/[^0-9]/g, '').slice(0, 11);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

export default function AdmissionsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [editStudentId, setEditStudentId] = useState('');
  
  // Edit search fields
  const [editClass, setEditClass] = useState('');
  const [editSession, setEditSession] = useState('');
  const [editRollNo, setEditRollNo] = useState('');
  const [editSessionsList, setEditSessionsList] = useState([]);
  
  const [formData, setFormData] = useState({
    full_name: '',
    father_name: '',
    cnic: '',
    phone: '',
    gender: 'male',
    dob: '',
    discipline: '',
    base_fee: '',
    tuition_fee: '',
    admission_charges: '0',
    ac_charges: '0',
    discount_percent: '0',
    other_discount: '0',
    remarks: '',
    bal_due_date: '',
    amount_received: '0',
  });

  const [calculations, setCalculations] = useState({
    totalFee: 0,
    discountAmount: 0,
    totalDiscount: 0,
    payableAmount: 0,
    balanceAmount: 0,
  });

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (!stored) { router.replace('/login'); return; }
    const parsed = JSON.parse(stored);
    if (parsed.role !== 'principal') { router.replace('/login'); return; }
    setUser(parsed);
    loadClasses(parsed.school_id);
    
    const defaultDueDate = new Date();
    defaultDueDate.setMonth(defaultDueDate.getMonth() + 1);
    setFormData(prev => ({
      ...prev,
      bal_due_date: defaultDueDate.toISOString().split('T')[0]
    }));
  }, [router]);

  const loadClasses = async (schoolId) => {
    const data = await getClasses(schoolId);
    setClasses(data);
  };

  const handleClassChange = async (className) => {
    setSelectedClass(className);
    setSelectedSession('');
    setSessions([]);
    
    if (className && user) {
      const sessionData = await getSessionsByClass(user.school_id, className);
      setSessions(sessionData);
    }
  };

  // Handle edit class change
  const handleEditClassChange = async (className) => {
    setEditClass(className);
    setEditSession('');
    setEditRollNo('');
    setEditStudentId('');
    setEditSessionsList([]);
    
    if (className && user) {
      const sessionData = await getSessionsByClass(user.school_id, className);
      setEditSessionsList(sessionData);
    }
  };

  // Search student for edit
  const handleSearchStudentForEdit = async () => {
    if (!editClass) {
      setError('Please select class first');
      return;
    }
    if (!editSession) {
      setError('Please select session first');
      return;
    }
    if (!editRollNo) {
      setError('Please enter roll number');
      return;
    }

    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('school_id', user.school_id)
      .eq('class', editClass)
      .eq('session_id', editSession)
      .eq('roll_number', parseInt(editRollNo))
      .single();

    if (error || !data) {
      setError('Student not found. Please check Class, Session, and Roll Number.');
      setEditStudentId('');
      return;
    }

    setEditStudentId(data.id);
    setSelectedClass(data.class);
    setSelectedSession(data.session_id);
    
    // Load sessions for this class
    const sessionData = await getSessionsByClass(user.school_id, data.class);
    setSessions(sessionData);
    
    // Populate form with student data
    setFormData({
      full_name: data.full_name || '',
      father_name: data.father_name || '',
      cnic: data.cnic || '',
      phone: data.phone || '',
      gender: data.gender || 'male',
      dob: data.dob || '',
      discipline: data.discipline || '',
      base_fee: data.base_fee || '',
      tuition_fee: data.tuition_fee || '',
      admission_charges: data.admission_charges || '0',
      ac_charges: data.ac_charges || '0',
      discount_percent: data.discount_percent || '0',
      other_discount: data.other_discount || '0',
      remarks: data.remarks || '',
      bal_due_date: data.bal_due_date || '',
      amount_received: data.amount_received || '0',
    });
    
    setEditMode(true);
    setError('');
    setSuccess(`Student found: ${data.full_name}`);
  };

  // Calculate totals - Simplified Fees
  const calculateTotals = () => {
    const tuitionFee = parseFloat(formData.tuition_fee) || 0;
    const admissionCharges = parseFloat(formData.admission_charges) || 0;
    const acCharges = parseFloat(formData.ac_charges) || 0; // mapped to Other Expenses
    
    const totalFee = tuitionFee + admissionCharges + acCharges;
    const totalDiscount = 0;
    
    const payableAmount = totalFee - totalDiscount;
    const amountReceived = parseFloat(formData.amount_received) || 0;
    const balanceAmount = payableAmount - amountReceived;
    
    setCalculations({
      totalFee,
      discountAmount: 0,
      totalDiscount,
      payableAmount: payableAmount > 0 ? payableAmount : 0,
      balanceAmount: balanceAmount > 0 ? balanceAmount : 0,
    });
  };

  useEffect(() => {
    calculateTotals();
  }, [formData.base_fee, formData.tuition_fee, formData.admission_charges, 
      formData.ac_charges, formData.discount_percent, formData.other_discount, 
      formData.amount_received]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    if (!selectedSession) {
        setError('Please select Class and Session first.');
        return;
    }
    
    if (!formData.full_name.trim()) {
        setError('Student name is required.');
        return;
    }
    
    // ─── CNIC REQUIRED Validation ────────────────────────────────────────
    if (!formData.cnic || formData.cnic.trim() === '') {
        setError('❌ CNIC / B-Form number is required for admission.');
        return;
    }
    const cnicDigits = formData.cnic.replace(/[^0-9]/g, '').length;
    if (cnicDigits !== 13) {
        setError(`❌ CNIC currently has ${cnicDigits} digits. Exactly 13 digits are required. Format: XXXXX-XXXXXXX-X.`);
        return;
    }
    
    // ─── Phone Validation ────────────────────────────────────────────────
    if (!formData.phone || formData.phone.trim() === '') {
        setError('❌ Phone number is required.');
        return;
    }
    const phoneDigits = formData.phone.replace(/[^0-9]/g, '').length;
    if (phoneDigits !== 11) {
        setError(`❌ Phone number must be exactly 11 digits (currently ).`);
        return;
    }
    
    // ─── Amount Received Validation ──────────────────────────────────────
    if (!editMode) {
        const receivedAmt = parseFloat(formData.amount_received) || 0;
        if (receivedAmt <= 0) {
            setError('❌ Amount received is required at admission (must be greater than 0).');
            return;
        }
    }
    
    setSaving(true);
    
    const admissionPayableAmount = calculations.payableAmount; // Total bill at admission (Tuition + Admission + Other)
    const amountReceivedAtAdmission = parseFloat(formData.amount_received) || 0;
    
    // Recurring monthly fee should NOT include admission charges
    const recurringMonthlyFee = (parseFloat(formData.tuition_fee) || 0) + (parseFloat(formData.ac_charges) || 0);
    
    // Calculate balance after admission payment
    const balanceAfterAdmission = admissionPayableAmount - amountReceivedAtAdmission;
    
    const studentData = {
        school_id: user.school_id,
        session_id: selectedSession,
        class: selectedClass,
        full_name: formData.full_name.trim(),
        father_name: formData.father_name.trim(),
        cnic: formData.cnic.trim(),
        phone: formData.phone.trim(),
        gender: formData.gender.toLowerCase(),
        dob: formData.dob || null,
        discipline: formData.discipline.trim(),
        base_fee: parseFloat(formData.base_fee) || 0,
        tuition_fee: parseFloat(formData.tuition_fee) || 0,
        admission_charges: parseFloat(formData.admission_charges) || 0,
        ac_charges: parseFloat(formData.ac_charges) || 0,
        discount_percent: parseFloat(formData.discount_percent) || 0,
        discount_amount: calculations.discountAmount,
        other_discount: parseFloat(formData.other_discount) || 0,
        monthly_fee: recurringMonthlyFee,
        remarks: formData.remarks,
        bal_due_date: formData.bal_due_date,
    };

    let result;
    let newStudentId;
    
    if (editMode && editStudentId) {
        result = await supabase
            .from('students')
            .update(studentData)
            .eq('id', editStudentId);
        newStudentId = editStudentId;
    } else {
        const roll_number = await getNextRollNumber(selectedSession);
        const reg_number = generateRegNumber();
        
        const { data, error } = await supabase.from('students').insert([{
            ...studentData,
            reg_number,
            roll_number,
        }]).select().single();
        
        result = { error };
        newStudentId = data?.id;
        
        if (!result.error && newStudentId) { // ALWAYS insert fee record to establish balance and track who admitted
            // 🔥 IMPORTANT: Add fee record for admission payment
            // Balance = admission bill minus what was paid (arrears from admission only)
            // Monthly fee will be charged separately when collecting monthly fee
            const { error: feeError } = await supabase.from('fee_collection').insert([{
                school_id: user.school_id,
                student_id: newStudentId,
                collected_by: user.id,
                monthly_fee: 0, // Admission record - monthly fee will be charged in fee collection
                amount_received: amountReceivedAtAdmission,
                previous_balance: 0,
                balance: balanceAfterAdmission > 0 ? balanceAfterAdmission : 0,
                fee_month: new Date().toISOString().slice(0, 7), // Current month YYYY-MM
                remarks: `Admission fee payment - Total Bill: Rs.${admissionPayableAmount} - ${formData.remarks || ''}`,
                date: new Date().toISOString().split('T')[0],
            }]);
            
            if (feeError) {
                console.error('Fee record error:', feeError);
            }
        }
        
        if (!result.error) {
            setSuccess(`✅ Student admitted! Roll# ${roll_number} | Paid: Rs. ${amountReceivedAtAdmission} | Balance: Rs. ${balanceAfterAdmission}`);
        }
    }
    
    if (result.error) {
        console.error('Save error:', result.error);
        setError('Error saving student: ' + result.error.message);
        setSaving(false);
        return;
    }
    
    if (editMode) {
        setSuccess('✅ Student updated successfully!');
    }
    
    if (!editMode) {
        // Reset form
        setFormData({
            full_name: '',
            father_name: '',
            cnic: '',
            phone: '',
            gender: 'male',
            dob: '',
            discipline: '',
            base_fee: '',
            tuition_fee: '',
            admission_charges: '0',
            ac_charges: '0',
            discount_percent: '0',
            other_discount: '0',
            remarks: '',
            bal_due_date: formData.bal_due_date,
            amount_received: '0',
        });
        setSelectedClass('');
        setSelectedSession('');
        setSessions([]);
    }
    
    setSaving(false);
  };

  const resetEditMode = () => {
    setEditMode(false);
    setEditStudentId('');
    setEditClass('');
    setEditSession('');
    setEditRollNo('');
    setEditSessionsList([]);
    setSelectedClass('');
    setSelectedSession('');
    setFormData({
      full_name: '',
      father_name: '',
      cnic: '',
      phone: '',
      gender: 'male',
      dob: '',
      discipline: '',
      base_fee: '',
      tuition_fee: '',
      admission_charges: '0',
      ac_charges: '0',
      discount_percent: '0',
      other_discount: '0',
      remarks: '',
      bal_due_date: formData.bal_due_date,
      amount_received: '0',
    });
    setError('');
    setSuccess('');
  };

  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">
          {editMode ? 'Edit Student' : 'New Admission'}
        </h2>
        <p className="text-slate-500 text-sm mt-0.5">
          {editMode ? 'Modify student details' : 'Please select Class and Session first.'}
        </p>
      </div>

      {/* Edit Student Search Section */}
      {!editMode && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 mb-5">
          <h3 className="font-semibold text-slate-700 mb-3">✏️ Edit Existing Student</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Class *</label>
              <select 
                value={editClass}
                onChange={(e) => handleEditClassChange(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Select Class --</option>
                {classes.map((c, i) => (
                  <option key={i} value={c.class}>{c.class}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Session *</label>
              <select 
                value={editSession}
                onChange={(e) => setEditSession(e.target.value)}
                disabled={!editClass}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
              >
                <option value="">-- Select Session --</option>
                {editSessionsList.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Roll Number *</label>
              <div className="flex gap-2">
                <input type="number" 
                  placeholder="Roll number"
                  value={editRollNo}
                  onChange={(e) => setEditRollNo(e.target.value)}
                  className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={handleSearchStudentForEdit}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm whitespace-nowrap"
                >
                  Search
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {error && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl mb-4">⚠️ {error}</div>}
      {success && <div className="bg-green-50 text-green-600 text-sm px-4 py-3 rounded-xl mb-4">✅ {success}</div>}

      {/* Main Form */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
        <form onSubmit={handleSave} className="space-y-5">
          
          {/* Class & Session Selection (for new admission or edit) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Class *</label>
              <select 
                value={selectedClass}
                onChange={(e) => handleClassChange(e.target.value)}
                required
                disabled={editMode}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
              >
                <option value="">-- Select Class --</option>
                {classes.map((c, i) => (
                  <option key={i} value={c.class}>{c.class}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Session *</label>
              <select 
                value={selectedSession}
                onChange={(e) => setSelectedSession(e.target.value)}
                required
                disabled={!selectedClass || editMode}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
              >
                <option value="">-- Select Session --</option>
                {sessions.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Student Personal Info */}
          <div className="border-t pt-4 mt-2">
            <h3 className="font-semibold text-slate-700 mb-4">Student Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Student Name *</label>
                <input type="text" placeholder="Full name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  required
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Father Name</label>
                <input type="text" placeholder="Father full name"
                  value={formData.father_name}
                  onChange={(e) => setFormData({ ...formData, father_name: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">
                  CNIC / B-Form <span className="text-red-500">*</span>
                  <span className="text-xs font-normal text-slate-400 ml-1">(13 digits required)</span>
                </label>
                <input type="text" placeholder="35202-1234567-1"
                  value={formData.cnic}
                  onChange={(e) => setFormData({ ...formData, cnic: formatCNIC(e.target.value) })}
                  maxLength={15}
                  className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                    !formData.cnic || formData.cnic.trim() === ''
                      ? 'border-orange-300 focus:ring-orange-400'
                      : !isValidCNIC(formData.cnic) 
                        ? 'border-red-400 focus:ring-red-500 bg-red-50' 
                        : 'border-green-400 focus:ring-green-500 bg-green-50'
                  }`} />
                <div className={`text-xs mt-1 ${
                  !formData.cnic || formData.cnic.trim() === ''
                    ? 'text-orange-500'
                    : isValidCNIC(formData.cnic) ? 'text-green-600' : 'text-red-500'
                }`}>
                  {!formData.cnic || formData.cnic.trim() === ''
                    ? '⚠️ CNIC is required for admission'
                    : isValidCNIC(formData.cnic)
                      ? `✅ CNIC Valid — ${formData.cnic.replace(/[^0-9]/g, '').length}/13 digits`
                      : `❌ ${formData.cnic.replace(/[^0-9]/g, '').length}/13 digits — ${13 - formData.cnic.replace(/[^0-9]/g, '').length} more digits needed`
                  }
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">
                  Phone Number <span className="text-red-500">*</span>
                  <span className="text-xs font-normal text-slate-400 ml-1">(11 digits)</span>
                </label>
                <input type="text" placeholder="0300-1234567"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: formatPhone(e.target.value) })}
                  maxLength={12}
                  className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                    !formData.phone || formData.phone.trim() === ''
                      ? 'border-orange-300 focus:ring-orange-400'
                      : !isValidPhone(formData.phone) 
                        ? 'border-red-400 focus:ring-red-500 bg-red-50' 
                        : 'border-green-400 focus:ring-green-500 bg-green-50'
                  }`} />
                <div className={`text-xs mt-1 ${
                  !formData.phone || formData.phone.trim() === ''
                    ? 'text-orange-500'
                    : isValidPhone(formData.phone) ? 'text-green-600' : 'text-red-500'
                }`}>
                  {!formData.phone || formData.phone.trim() === ''
                    ? '⚠️ Phone number is required'
                    : isValidPhone(formData.phone)
                      ? `✅ Valid Phone`
                      : `❌ ${formData.phone.replace(/[^0-9]/g, '').length}/11 digits`
                  }
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Gender</label>
                <select value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Date of Birth</label>
                <input type="date"
                  value={formData.dob}
                  onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Discipline / Group</label>
                <input type="text" placeholder="e.g. Biology, Computer"
                  value={formData.discipline}
                  onChange={(e) => setFormData({ ...formData, discipline: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
          </div>

          {/* Fee Structure */}
          <div className="border-t pt-4 mt-2">
            <h3 className="font-semibold text-slate-700 mb-4">Fee Structure</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Tuition Fee *</label>
                <input type="number" placeholder="0"
                  value={formData.tuition_fee}
                  onChange={(e) => setFormData({ ...formData, tuition_fee: e.target.value })}
                  required
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Admission Charges</label>
                <input type="number" placeholder="0"
                  value={formData.admission_charges}
                  onChange={(e) => setFormData({ ...formData, admission_charges: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">Other Expenses</label>
                <input type="number" placeholder="0"
                  value={formData.ac_charges}
                  onChange={(e) => setFormData({ ...formData, ac_charges: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
          </div>

          {/* Payment Section */}
          <div className="border-t pt-4 mt-2 bg-blue-50 p-4 rounded-xl">
            <h3 className="font-semibold text-slate-700 mb-1">💰 Payment at Admission</h3>
            <p className="text-xs text-red-500 mb-3">⚠️ Amount received is required (cannot be 0)</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-600 mb-1.5">
                  Amount Received <span className="text-red-500">*</span>
                </label>
                <input type="number" placeholder="Enter amount (0 se zyada)"
                  value={formData.amount_received}
                  onChange={(e) => setFormData({ ...formData, amount_received: e.target.value })}
                  min="1"
                  className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                    !editMode && (parseFloat(formData.amount_received) || 0) <= 0
                      ? 'border-red-400 focus:ring-red-500'
                      : 'border-slate-200 focus:ring-blue-500'
                  }`} />
                {!editMode && (parseFloat(formData.amount_received) || 0) <= 0 && (
                  <div className="text-xs text-red-500 mt-1">❌ Amount must be greater than 0</div>
                )}
              </div>
            </div>
          </div>

          {/* Calculated Summary */}
          <div className="bg-slate-100 p-4 rounded-xl mb-4">
            <h3 className="font-semibold text-slate-700 mb-3">📊 Fee Summary</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <div className="text-xs text-slate-500">Total Fee / Payable Amount</div>
                <div className="text-xl font-bold text-slate-800">Rs. {calculations.payableAmount.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Amount Paid</div>
                <div className="text-xl font-bold text-blue-600">Rs. {(parseFloat(formData.amount_received) || 0).toLocaleString()}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Balance Due</div>
                <div className={`text-xl font-bold ${calculations.balanceAmount > 0 ? 'text-red-500' : 'text-green-600'}`}>
                  Rs. {calculations.balanceAmount.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Remarks & Due Date */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Remarks</label>
              <input type="text" placeholder="Enter your remarks here"
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1.5">Balance Due Date</label>
              <input type="date"
                value={formData.bal_due_date}
                onChange={(e) => setFormData({ ...formData, bal_due_date: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            {editMode && (
              <button type="button"
                onClick={resetEditMode}
                className="px-5 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">
                Cancel Edit
              </button>
            )}
            <button type="submit" disabled={saving}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all disabled:opacity-50">
              {saving ? 'Saving...' : (editMode ? 'Update Student' : 'Save Admission')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}