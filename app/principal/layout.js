'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';

export default function PrincipalLayout({ children }) {
  const [user, setUser] = useState(null);
  const router = useRouter();

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (!stored) {
      router.replace('/login');
      return;
    }
    const parsed = JSON.parse(stored);
    if (parsed.role !== 'principal') {
      router.replace('/login');
      return;
    }
    setUser(parsed);
  }, [router]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-100">
      <Sidebar role="principal" />
      <div className="lg:ml-64">
        <Header user={user} />
        <main className="p-6">
          {children}
        </main>
      </div>
    </div>
  );
}