import { supabase } from './supabase';

// Get all classes for a school (from sessions)
export async function getClasses(schoolId) {
  const { data } = await supabase
    .from('sessions')
    .select('class')
    .eq('school_id', schoolId)
    .order('class');
  
  // Return unique classes
  const unique = [...new Map(data?.map(s => [s.class, s])).values()];
  return unique || [];
}

// Get sessions by class
export async function getSessionsByClass(schoolId, className) {
  const { data } = await supabase
    .from('sessions')
    .select('*')
    .eq('school_id', schoolId)
    .eq('class', className)
    .order('created_at', { ascending: false });
  return data || [];
}

// Get student by roll number
export async function getStudentByRoll(schoolId, sessionId, rollNumber) {
  const { data, error } = await supabase
    .from('students')
    .select('*, sessions(name, class)')
    .eq('school_id', schoolId)
    .eq('session_id', sessionId)
    .eq('roll_number', parseInt(rollNumber))
    .single();
  
  if (error) return null;
  return data;
}

// Get student fee ledger with balance
export async function getStudentFeeLedger(studentId) {
  const { data, error } = await supabase
    .from('fee_collection')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  
  if (error) {
    console.error('getStudentFeeLedger error:', error);
    return [];
  }
  return data || [];
}

// Get student's current balance
export async function getStudentCurrentBalance(studentId) {
  const { data } = await supabase
    .from('fee_collection')
    .select('balance')
    .eq('student_id', studentId)
    .order('date', { ascending: false })
    .limit(1);
  
  return (data && data.length > 0) ? data[0].balance : 0;
}

// Generate registration number
export function generateRegNumber() {
  const year = new Date().getFullYear().toString().slice(-2);
  const random = Math.floor(10000 + Math.random() * 90000);
  return `REG-${year}-${random}`;
}

// Get next roll number for a session
export async function getNextRollNumber(sessionId) {
  const { data } = await supabase
    .from('students')
    .select('roll_number')
    .eq('session_id', sessionId)
    .order('roll_number', { ascending: false })
    .limit(1);
  
  return data && data.length > 0 ? data[0].roll_number + 1 : 1;
}

// Get today's date in YYYY-MM-DD
export function getTodayDate() {
  return new Date().toISOString().split('T')[0];
}

// Check if date is today or past (can't mark future attendance)
export function canMarkAttendance(date) {
  const today = getTodayDate();
  return date <= today;
}