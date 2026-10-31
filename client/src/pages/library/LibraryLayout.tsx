import React from 'react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import { ArrowUpRight, Camera, Database, Layers3, Scissors, ShieldCheck, Shirt } from 'lucide-react';
import { Toaster } from '@client/src/components/ui/sonner';

export const LibraryLayout: React.FC = () => {
  const nav = [
    { to: '/', label: '款式资料库', en: 'Style library', icon: Layers3 },
    { to: '/image-search', label: '图片辅助找款', en: 'Visual discovery', icon: Camera },
    { to: '/storage', label: '资料与存储', en: 'Asset storage', icon: Database },
  ];
  return <div className="min-h-screen bg-[#f7f7f2] text-[#272d29]">
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-[212px] flex-col bg-[#253b33] text-[#e9eee8] lg:flex">
      <Link to="/" className="flex items-center gap-3 border-b border-white/10 px-6 py-8">
        <span className="flex size-10 items-center justify-center rounded-xl border border-[#b8c8a2]/30 text-[#d6e3b8]"><Shirt className="size-6" strokeWidth={1.4} /></span>
        <span><span className="block text-lg font-semibold tracking-[.2em]">HUILI</span><span className="text-[10px] tracking-[.22em] text-white/45">服装资料工作台</span></span>
      </Link>
      <div className="px-6 pb-3 pt-8 text-[10px] tracking-[.18em] text-white/35">WORKSPACE / 工作空间</div>
      <nav className="space-y-2 px-3">{nav.map((item) => <NavLink key={item.to} to={item.to} end={item.to==='/'}
        className={({ isActive }) => `flex items-center gap-3 rounded-xl px-4 py-3.5 transition-colors ${isActive ? 'bg-[#d6e3b8] text-[#253b33]' : 'text-white/65 hover:bg-white/5 hover:text-white'}`}>
        <item.icon className="size-[18px]" strokeWidth={1.6} /><span><span className="block text-[13px] font-medium">{item.label}</span><span className="mt-0.5 block text-[9px] opacity-50">{item.en}</span></span>
      </NavLink>)}</nav>
      <div className="mx-5 mt-auto mb-6 rounded-xl border border-white/10 bg-white/[.035] p-4">
        <Scissors className="mb-3 size-5 text-[#c5d9a6]" /><p className="text-xs leading-6 text-white/70">让每一份设计资料，<br />都能被再次找到。</p>
        <div className="mt-5 flex items-center gap-1.5 border-t border-white/10 pt-3 text-[10px] text-white/40"><ShieldCheck className="size-3" />个人验证空间 · MVP</div>
      </div>
    </aside>
    <div className="lg:pl-[212px]">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[#e3e7dd] bg-white/65 px-5 lg:px-10">
        <div className="flex items-center gap-2 text-xs text-[#7e897f]"><span className="font-semibold tracking-widest text-[#344b3b] lg:hidden">HUILI</span><span className="hidden sm:inline">汇黎服饰</span><span className="text-[#c8d0c3]">/</span><span>产品开发资料中心</span></div>
        <div className="flex items-center gap-3 text-[11px] text-[#7e897f]"><span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-[#78985f]" />MVP 验证版</span><span className="hidden sm:inline">图片 · 纸样 · 工艺</span><ArrowUpRight className="size-3.5" /></div>
      </header>
      <nav className="flex gap-2 overflow-x-auto border-b bg-white px-4 py-2 lg:hidden">{nav.map((item) => <NavLink key={item.to} to={item.to} end={item.to==='/'}
        className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-xs ${isActive ? 'bg-[#e8eedf] text-[#39543b]' : 'text-muted-foreground'}`}>{item.label}</NavLink>)}</nav>
      <main className="mx-auto max-w-[1600px] px-5 py-7 lg:px-10 lg:py-9"><Outlet /></main>
      <footer className="mx-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e1e7dc] py-6 text-[10px] tracking-wide text-[#91998f] lg:mx-10">
        <span>HUILI / 汇黎服装资料库</span><span>预览与识图结果供参考，生产使用前请由板师确认。</span>
      </footer>
    </div><Toaster richColors position="top-center" />
  </div>;
};
