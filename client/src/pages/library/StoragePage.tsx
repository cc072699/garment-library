import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useStats } from '@client/src/api/library';
import { Button } from '@client/src/components/ui/button';
import { formatBytes } from './dxf';
import { getApiErrorMessage } from '@client/src/lib/api-error';

const StoragePage: React.FC = () => {
  const stats=useStats();
  return <div className="mx-auto max-w-2xl"><Link to="/management" className="mb-6 inline-flex items-center gap-2 text-xs text-muted-foreground"><ArrowLeft size={14} />返回管理</Link><h1 className="mb-6 text-xl font-semibold">空间用量</h1>
    {stats.isLoading?<Loader2 className="size-5 animate-spin" />:stats.error?<div className="archive-empty"><p>{getApiErrorMessage(stats.error,'读取失败')}</p><Button variant="outline" onClick={()=>stats.refetch()}>重试</Button></div>:stats.data&&<section className="archive-panel"><h2 className="archive-panel-title">用量概览</h2><dl className="divide-y px-5">{[['款式（使用中 / 已归档）',`${stats.data.activeStyles} / ${stats.data.archivedStyles}`],['图片',stats.data.images],['版型文件',stats.data.patterns],['已上传文件',stats.data.appFiles],['云盘关联',stats.data.driveFiles],['已登记文件大小',formatBytes(stats.data.bytes)]].map(([label,value])=><div key={label} className="flex justify-between gap-4 py-4 text-sm"><dt className="text-muted-foreground">{label}</dt><dd>{value}</dd></div>)}</dl><p className="border-t px-5 py-4 text-xs text-muted-foreground">用量按全部已登记资料统计，包含已归档款式；首页数量默认只统计使用中款式。</p></section>}
  </div>;
};
export default StoragePage;
