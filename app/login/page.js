'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [cnic, setCnic] = useState('');
  const [password, setPassword] = useState('');
  const [captchaNum1, setCaptchaNum1] = useState(0);
  const [captchaNum2, setCaptchaNum2] = useState(0);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    generateNewCaptcha();
  }, []);

  const generateNewCaptcha = () => {
    const num1 = Math.floor(Math.random() * 9) + 1;
    const num2 = Math.floor(Math.random() * 9) + 1;
    setCaptchaNum1(num1);
    setCaptchaNum2(num2);
    setCaptchaAnswer('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    if (parseInt(captchaAnswer) !== captchaNum1 + captchaNum2) {
      setError('Incorrect captcha answer. Please try again.');
      generateNewCaptcha();
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('cnic', cnic)
        .eq('password', password)
        .eq('is_active', true)
        .single();

      if (error || !data) {
        setError('Invalid CNIC or Password. Please try again.');
        setLoading(false);
        generateNewCaptcha();
        return;
      }

      localStorage.setItem('user', JSON.stringify(data));

      if (data.role === 'admin') {
        router.replace('/admin/dashboard');
      } else if (data.role === 'principal') {
        router.replace('/principal/dashboard');
      } else if (data.role === 'info') {
        router.replace('/info/dashboard');
      }

    } catch (err) {
      setError('Something went wrong. Please try again.');
      setLoading(false);
      generateNewCaptcha();
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4">
      
      <div className="flex flex-col items-center mb-6">
        <div className="bg-blue-700 w-16 h-16 rounded-full flex items-center justify-center mb-3 shadow-lg">
          <span className="text-white text-2xl font-bold">ERP</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-800">Welcome to School ERP</h1>
        <p className="text-slate-500 text-sm mt-1">Sign in to your account to continue</p>
      </div>

      <div className="bg-white rounded-2xl shadow-md w-full max-w-sm p-8">

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl mb-5 text-sm">
            ⚠️ {error}
          </div>
        )}

        {/* 🔥 autoComplete="off" add kiya form mein */}
        <form onSubmit={handleLogin} className="space-y-4" autoComplete="off">

          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">
              User ID (CNIC)
            </label>
            <input
              type="text"
              placeholder="35202-1234567-1"
              value={cnic}
              onChange={(e) => setCnic(e.target.value)}
              required
              autoComplete="off"
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                className="w-full border border-slate-200 rounded-lg px-4 py-2.5 pr-10 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 text-sm"
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-1.5">
              Security Check
            </label>
            <div className="flex items-center gap-2">
              <div className="bg-slate-100 border border-slate-200 px-4 py-2.5 rounded-lg font-bold text-slate-700 text-sm">
                {captchaNum1}
              </div>
              <span className="text-slate-500 font-bold">+</span>
              <div className="bg-slate-100 border border-slate-200 px-4 py-2.5 rounded-lg font-bold text-slate-700 text-sm">
                {captchaNum2}
              </div>
              <span className="text-slate-500 font-bold">=</span>
              <input
                type="number"
                placeholder="?"
                value={captchaAnswer}
                onChange={(e) => setCaptchaAnswer(e.target.value)}
                required
                autoComplete="off"
                className="w-16 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 text-center focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
              />
              <button
                type="button"
                onClick={generateNewCaptcha}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-2.5 rounded-lg text-sm transition-all"
                title="Refresh Captcha"
              >
                🔄
              </button>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-lg transition-all disabled:opacity-50 text-sm shadow-md shadow-blue-600/20"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => { 
                setCnic(''); 
                setPassword(''); 
                setCaptchaAnswer(''); 
                setError('');
                generateNewCaptcha();
              }}
              className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-lg transition-all text-sm"
            >
              Reset
            </button>
          </div>

        </form>
      </div>

      <p className="text-slate-400 text-xs mt-6">School ERP System © 2026</p>
    </div>
  );
}