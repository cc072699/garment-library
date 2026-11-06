import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Database, FolderCog, History, Loader2, Settings2, UsersRound,
} from 'lucide-react';
import { useOverview, useStats } from '@client/src/api/library';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@client/src/components/ui/dialog';
import { ActivityTimeline } from './ActivityTimeline';
import { CollectionsDialog, SettingsDialog } from './WorkspaceDialogs';
import { formatBytes } from './dxf';

const ManagementPage: React.FC = () => {
  const overview = useOverview();
  const stats = useStats();
  const [settings, setSettings] = useState(false);
  const [collections, setCollections] = useState(false);
  const [access, setAccess] = useState(false);

  return <div className="mx-auto max-w-6xl space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-2 text-xs text-muted-foreground"
        >
          <ArrowLeft size={14} />返回款式库
        </Link>
        <p className="text-[10px] tracking-[.18em] text-muted-foreground">
          WORKSPACE ADMINISTRATION
        </p>
        <h1 className="mt-2 text-2xl font-semibold">资料库管理</h1>
        <p className="mt-2 text-xs leading-6 text-muted-foreground">
          集中维护齐套规则、资料集、空间用量和全库操作记录。
        </p>
      </div>
      <Button variant="outline" onClick={() => setAccess(true)}>
        <UsersRound />访问范围
      </Button>
    </div>

    <div className="grid gap-4 md:grid-cols-3">
      <section className="archive-panel">
        <div className="p-5">
          <FolderCog className="mb-4 size-5 text-primary" />
          <h2 className="text-sm font-semibold">资料规则</h2>
          <p className="mt-2 min-h-12 text-xs leading-6 text-muted-foreground">
            {overview.data
              ? `当前要求 ${overview.data.settings.requiredKinds.length} 类核心资料，达到规则后显示为“资料齐套”。`
              : '正在读取资料齐套规则。'}
          </p>
          <Button
            className="mt-3"
            size="sm"
            variant="outline"
            disabled={!overview.data}
            onClick={() => setSettings(true)}
          >
            <Settings2 />资料库设置
          </Button>
        </div>
      </section>
      <section className="archive-panel">
        <div className="p-5">
          <Database className="mb-4 size-5 text-primary" />
          <h2 className="text-sm font-semibold">空间用量</h2>
          {stats.isLoading
            ? <Loader2 className="mt-3 size-4 animate-spin" />
            : <dl className="mt-3 space-y-2 text-xs text-muted-foreground">
                <div className="flex justify-between gap-4">
                  <dt>款式</dt>
                  <dd>{stats.data ? `${stats.data.activeStyles} 使用中 · ${stats.data.archivedStyles} 已归档` : '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt>资料</dt>
                  <dd>{stats.data?.assets ?? '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt>已登记文件</dt>
                  <dd>{stats.data ? formatBytes(stats.data.bytes) : '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt>无图片款式</dt>
                  <dd>{stats.data?.withoutImages ?? '—'}</dd>
                </div>
              </dl>}
          {stats.data && stats.data.assetUrlFailures > 0 && <p className="mt-3 text-xs text-amber-700">
            本次运行期间文件链接生成失败 {stats.data.assetUrlFailures} 次
            {stats.data.assetUrlLastFailureAt
              ? `，最近 ${new Date(stats.data.assetUrlLastFailureAt).toLocaleString('zh-CN', {
                  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
                  hour: '2-digit', minute: '2-digit',
                })}`
              : ''}
            。页面会短暂显示“暂不可用”，可稍后刷新重试。
          </p>}
          <Button className="mt-3" size="sm" variant="ghost" asChild>
            <Link to="/storage">查看详细用量</Link>
          </Button>
        </div>
      </section>
      <section className="archive-panel">
        <div className="p-5">
          <FolderCog className="mb-4 size-5 text-primary" />
          <h2 className="text-sm font-semibold">资料集</h2>
          <p className="mt-2 min-h-12 text-xs leading-6 text-muted-foreground">
            按数据性质、批次、品类等条件自动归集款式，不复制原始文件。
          </p>
          <Button
            className="mt-3"
            size="sm"
            variant="outline"
            onClick={() => setCollections(true)}
          >
            管理资料集
          </Button>
        </div>
      </section>
    </div>

    <section className="archive-panel">
      <div className="archive-panel-title">
        <span className="flex items-center gap-2"><History size={17} />全库操作记录</span>
        <span className="text-xs font-normal text-muted-foreground">
          批量导入和批量上传按一次操作汇总
        </span>
      </div>
      <div className="p-5"><ActivityTimeline /></div>
    </section>

    {settings && overview.data && <SettingsDialog
      settings={overview.data.settings}
      onClose={() => setSettings(false)}
    />}
    {collections && <CollectionsDialog
      onClose={() => setCollections(false)}
      onSelect={() => setCollections(false)}
    />}
    <Dialog open={access} onOpenChange={setAccess}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>企业资料空间</DialogTitle>
          <DialogDescription>
            获得应用访问权限的员工共享同一套款式、文件、标签和记录。
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm leading-7 text-muted-foreground">
          当前版本通过妙搭应用访问范围控制谁能进入。创建人字段只用于审计，
          不用于隔离员工数据。迁移到客户飞书租户后，仍需在客户应用后台设置访问成员。
        </p>
      </DialogContent>
    </Dialog>
  </div>;
};

export default ManagementPage;
