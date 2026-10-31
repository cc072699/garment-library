import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Toaster } from '@client/src/components/ui/sonner';

const nav = [
  { to: '/', label: '版型资料' },
  { to: '/image-search', label: '图片找款' },
  { to: '/storage', label: '存储统计' },
];

export const LibraryLayout: React.FC = () => (
  <div className="min-h-screen bg-[#f5f6f8] text-[#1f2329]">
    <header className="sticky top-0 z-20 border-b border-[#dee0e3] bg-white">
      <div className="mx-auto flex h-14 max-w-[1680px] items-center gap-8 px-4 lg:px-6">
        <Link to="/" className="shrink-0 text-[15px] font-semibold">服装版型管理系统</Link>
        <nav className="flex h-full items-center gap-1 overflow-x-auto">
          {nav.map((item) => <NavLink key={item.to} to={item.to} end={item.to === '/'}
            className={({ isActive }) => `flex h-full items-center border-b-2 px-3 text-sm whitespace-nowrap ${isActive ? 'border-[#3370ff] text-[#3370ff]' : 'border-transparent text-[#646a73] hover:text-[#1f2329]'}`}>
            {item.label}
          </NavLink>)}
        </nav>
      </div>
    </header>
    <main className="mx-auto max-w-[1680px] px-4 py-5 lg:px-6"><Outlet /></main>
    <Toaster richColors position="top-center" />
  </div>
);
