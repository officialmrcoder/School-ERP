'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

export default function Sidebar({ role }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(true);

  // Admin Menu
  const adminMenus = [
    { name: 'Dashboard', icon: '📊', path: '/admin/dashboard' },
    { name: 'Schools', icon: '🏫', path: '/admin/schools' },
    { name: 'Users', icon: '👥', path: '/admin/users' },
  ];

  // Principal Menu
  const principalMenus = [
    { name: 'Dashboard', icon: '📊', path: '/principal/dashboard' },
    { name: 'Sessions', icon: '📅', path: '/principal/sessions' },
    { name: 'Admissions', icon: '📝', path: '/principal/admissions' },
    { name: 'Transfer Student', icon: '🔄', path: '/principal/transfer' },
    { name: 'Student Left', icon: '🚶', path: '/principal/left' },
    { name: 'Search Student', icon: '🔍', path: '/principal/search' },
    { name: 'Fee Collection', icon: '💰', path: '/principal/fee' },
    { name: 'Attendance', icon: '✅', path: '/principal/attendance' },
    { name: 'Test Marks', icon: '📊', path: '/principal/tests' },
    { name: 'DCR', icon: '📋', path: '/principal/dcr' },
  ];

  // Info Menu
  const infoMenus = [
    { name: 'Dashboard', icon: '📊', path: '/info/dashboard' },
    { name: 'Admissions', icon: '📝', path: '/info/admissions' },
    { name: 'Search Student', icon: '🔍', path: '/info/search' },
    { name: 'Fee Collection', icon: '💰', path: '/info/fee' },
    { name: 'Attendance', icon: '✅', path: '/info/attendance' },
    { name: 'Test Marks', icon: '📊', path: '/info/tests' },
  ];

  const menus = role === 'admin' ? adminMenus : role === 'principal' ? principalMenus : infoMenus;

  const isActive = (path) => {
    return pathname === path;
  };

  return (
    <>
      {/* Mobile Toggle */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 bg-blue-700 text-white p-2 rounded-lg"
      >
        {isOpen ? '✕' : '☰'}
      </button>

      {/* Sidebar - DARK THEME */}
      <div className={`
        fixed left-0 top-0 h-full bg-slate-800 text-white z-40
        transition-all duration-300
        ${isOpen ? 'w-64' : 'w-0 lg:w-20'}
        overflow-hidden
      `}>
        {/* Logo Section */}
        <div className="flex items-center justify-start h-16 px-4 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 w-8 h-8 rounded flex items-center justify-center">
              <span className="text-white text-sm font-bold">S</span>
            </div>
            {isOpen && (
              <span className="font-semibold text-white">School ERP</span>
            )}
          </div>
        </div>

        {/* Menu Items */}
        <nav className="p-3 space-y-1">
          {menus.map((menu, idx) => (
            <button
              key={idx}
              onClick={() => router.push(menu.path)}
              className={`
                w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm
                transition-all duration-200 text-left
                ${isActive(menu.path) 
                  ? 'bg-blue-600 text-white' 
                  : 'text-slate-300 hover:bg-slate-700'
                }
              `}
            >
              <span className="text-lg">{menu.icon}</span>
              {isOpen && <span>{menu.name}</span>}
            </button>
          ))}
        </nav>

        {/* Footer */}
        {isOpen && (
          <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-700">
            <p className="text-xs text-slate-400 text-center">
              School ERP<br/>© 2026
            </p>
          </div>
        )}
      </div>
    </>
  );
}