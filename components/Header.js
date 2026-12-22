'use client';
import { useRouter } from 'next/navigation';

export default function Header({ user }) {
  const router = useRouter();

  const handleLogout = () => {
    localStorage.removeItem('user');
    router.replace('/login');
  };

  return (
    <header className="bg-white border-b border-slate-200 h-16 flex items-center justify-between px-6 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="bg-blue-600 w-8 h-8 rounded flex items-center justify-center lg:hidden">
          <span className="text-white text-sm font-bold">S</span>
        </div>
        <h1 className="text-md font-medium text-slate-600 capitalize">
          {user?.role === 'admin' ? 'Admin Panel' : 'Principal Panel'}
        </h1>
      </div>
      
      <div className="flex items-center gap-4">
        <div className="text-right">
          <p className="text-sm font-medium text-slate-700">{user?.full_name}</p>
          <p className="text-xs text-slate-400 capitalize">{user?.role}</p>
        </div>
        <button
          onClick={handleLogout}
          className="bg-red-500 hover:bg-red-600 text-white text-sm px-4 py-1.5 rounded transition-all"
        >
          Logout
        </button>
      </div>
    </header>
  );
}