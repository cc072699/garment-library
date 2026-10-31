import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Settings2 } from 'lucide-react';
import { Toaster } from '@client/src/components/ui/sonner';
import './archive.css';

export const LibraryLayout: React.FC = () => <div className="archive-shell">
  <header className="archive-header"><div className="archive-header-inner">
    <Link to="/" className="archive-brand">款式资料库</Link>
    <Link to="/storage" className="archive-settings" aria-label="存储管理"><Settings2 size={16} /><span>管理</span></Link>
  </div></header>
  <main className="archive-main"><Outlet /></main>
  <Toaster position="top-center" />
</div>;
