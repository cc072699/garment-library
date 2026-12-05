import React, { Suspense, useState } from 'react';
import {
  Link, NavLink, Outlet, useLocation, useNavigate,
} from 'react-router-dom';
import { HelpCircle, Loader2, Search } from 'lucide-react';
import { Toaster } from '@client/src/components/ui/sonner';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@client/src/components/ui/dialog';
import './archive.css';

export const LibraryLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [help, setHelp] = useState(false);
  const libraryActive = location.pathname === '/' ||
    location.pathname.startsWith('/styles/');

  return <div className="archive-shell">
    <header className="archive-header">
      <div className="archive-header-inner">
        <Link to="/" className="workspace-brand">
          <span className="workspace-mark">H</span>
          <strong>服装业务</strong>
        </Link>
        <nav className="workspace-primary-nav" aria-label="主导航">
          <Link
            to="/"
            className={libraryActive ? 'active' : ''}
            aria-current={libraryActive ? 'page' : undefined}
          >
            款式库
          </Link>
          <NavLink to="/image-search">AI 找款</NavLink>
          <NavLink to="/management">管理</NavLink>
        </nav>
        <div className="workspace-header-tools">
          <Button
            variant="ghost"
            size="icon"
            aria-label="搜索款式"
            onClick={() => navigate('/?focus=search')}
          >
            <Search />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label="使用帮助"
            onClick={() => setHelp(true)}
          >
            <HelpCircle />
            <span className="hidden sm:inline">帮助</span>
          </Button>
        </div>
      </div>
    </header>
    <main className="archive-main">
      <Suspense fallback={<div className="archive-empty"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>}>
        <Outlet />
      </Suspense>
    </main>
    <Toaster position="top-center" />
    <Dialog open={help} onOpenChange={setHelp}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>资料库工作方式</DialogTitle>
          <DialogDescription>
            一个款号对应一个款式档案，图片、PRJ、尺寸和工艺都从款式档案进入。
          </DialogDescription>
        </DialogHeader>
        <ol className="list-decimal space-y-4 pl-5 text-sm leading-7">
          <li>在“款式库”按款号查找款式，或使用 ERP CSV 批量建档。</li>
          <li>进入款式后统一上传图片、PRJ、预览图、尺寸表和工艺资料。</li>
          <li>图片识别出的标签先进入待确认区，人工确认后才参与 AI 找款。</li>
          <li>普通款式库使用精确筛选；AI 找款才启用同义品类和分层召回。</li>
          <li>在“管理”中维护齐套规则、资料集，并查看一次性的全库操作记录。</li>
        </ol>
      </DialogContent>
    </Dialog>
  </div>;
};
