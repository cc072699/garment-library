import React from 'react';
import { Cloud, Database, Images, Layers3, ShieldCheck, FolderOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStats } from '@client/src/api/library';
import { Button } from '@client/src/components/ui/button';
import { formatBytes } from './dxf';

const StoragePage: React.FC = () => {
  const stats = useStats();
  return <div className="space-y-7"><div><p className="mb-2 text-[10px] tracking-[.18em] text-muted-foreground">资料存储</p><h1 className="text-[29px] font-semibold">存储统计</h1><p className="mt-2 text-xs leading-6 text-muted-foreground">每份附件都会标明来源。款式信息和文件原件分别管理，方便后续扩展。</p></div>
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{[
      { label: '已建档款式', value: stats.data?.styles, icon: Layers3 },
      { label: '应用存储附件', value: stats.data?.appFiles, icon: Database },
      { label: '已关联云盘文件', value: stats.data?.driveFiles, icon: Cloud },
      { label: '待补服装图片', value: stats.data?.withoutImages, icon: Images },
    ].map((s) => <div key={s.label} className="rounded-md border border-border bg-white p-6"><s.icon className="mb-5 size-5 text-muted-foreground" strokeWidth={1.5} /><p className="font-mono text-[30px] text-muted-foreground">{s.value ?? '—'}</p><p className="mt-2 text-xs text-muted-foreground">{s.label}</p></div>)}</div>
    <div className="grid gap-6 lg:grid-cols-2"><section className="rounded-md border border-border bg-white p-6"><Database className="mb-4 size-7 text-muted-foreground" strokeWidth={1.3} /><h2 className="text-lg font-medium">妙搭应用存储</h2><p className="mt-3 text-xs leading-7 text-muted-foreground">在“添加图片 / 资料 → 上传本地文件”中上传的原件保存在当前应用的文件空间。图片可预览并设为封面，PRJ 保存版型原件，配套预览图和实拍图单独管理。</p><p className="mt-4 rounded-lg bg-muted p-3 text-xs leading-6 text-muted-foreground">MVP 单文件上限20MB，单批20份；DXF 在线解析上限5MB。此处是产品验证限制，并非飞书平台套餐上限。</p></section>
      <section className="rounded-md border border-border bg-white p-6"><Cloud className="mb-4 size-7 text-muted-foreground" strokeWidth={1.3} /><h2 className="text-lg font-medium">飞书云盘原件</h2><p className="mt-3 text-xs leading-7 text-muted-foreground">在“关联飞书云盘”中添加具体文件链接。原件保留在云盘，资料库保存款式、用途和版本关联；点击附件会进入飞书，继续遵循原文件权限。</p><p className="mt-4 rounded-lg bg-muted p-3 text-xs leading-6 text-muted-foreground">当前未启用整目录同步和自动上传云盘，也未迁移50GB历史资料。云盘图片链接暂不直接作为应用封面。</p></section></div>
    <section className="flex flex-wrap items-start gap-4 rounded-md border border-border bg-muted p-6"><ShieldCheck className="size-6 shrink-0 text-muted-foreground" /><div className="min-w-0 flex-1"><h2 className="text-sm font-medium text-muted-foreground">个人验证空间</h2><p className="mt-2 text-xs leading-7 text-muted-foreground">当前仅管理本人录入的款式和附件。生产使用前需继续确认板房、业务人员的协作权限，以及企业实际存储配额、批量导入和备份策略。</p><p className="mt-2 text-[10px] text-muted-foreground">已登记附件大小合计：{stats.data ? formatBytes(stats.data.bytes) : '—'}。仅按资料记录汇总，云盘链接可能未登记大小，不代表租户实际用量。</p></div></section>
    <Button asChild variant="outline"><Link to="/"><FolderOpen />返回资料库开始验证</Link></Button>
  </div>;
};
export default StoragePage;
