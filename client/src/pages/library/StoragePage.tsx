import React from 'react';
import { Cloud, Database, Images, Layers3, ShieldCheck, FolderOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStats } from '@client/src/api/library';
import { Button } from '@client/src/components/ui/button';
import { formatBytes } from './dxf';

const StoragePage: React.FC = () => {
  const stats = useStats();
  return <div className="space-y-7"><div><p className="mb-2 text-[10px] tracking-[.18em] text-[#91a080]">ASSET STORAGE / 资料与存储</p><h1 className="text-[29px] font-semibold">资料在哪里，一目了然。</h1><p className="mt-2 text-xs leading-6 text-[#919d85]">每份附件都会标明来源。款式信息和文件原件分别管理，方便后续扩展。</p></div>
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{[
      { label: '已建档款式', value: stats.data?.styles, icon: Layers3 },
      { label: '应用存储附件', value: stats.data?.appFiles, icon: Database },
      { label: '已关联云盘文件', value: stats.data?.driveFiles, icon: Cloud },
      { label: '待补服装图片', value: stats.data?.withoutImages, icon: Images },
    ].map((s) => <div key={s.label} className="rounded-xl border border-[#dfe7d6] bg-white p-6"><s.icon className="mb-5 size-5 text-[#8da276]" strokeWidth={1.5} /><p className="font-mono text-[30px] text-[#47613b]">{s.value ?? '—'}</p><p className="mt-2 text-xs text-[#91a080]">{s.label}</p></div>)}</div>
    <div className="grid gap-6 lg:grid-cols-2"><section className="rounded-xl border border-[#dfe7d6] bg-white p-6"><Database className="mb-4 size-7 text-[#8da276]" strokeWidth={1.3} /><h2 className="text-lg font-medium">妙搭应用存储</h2><p className="mt-3 text-xs leading-7 text-[#8e9d80]">在“添加图片 / 资料 → 上传本地文件”中上传的原件保存在当前应用的文件空间。图片可预览并设为封面，文本 DXF 尝试生成参考轮廓，其余格式保留原件。</p><p className="mt-4 rounded-lg bg-[#f3f6ec] p-3 text-xs leading-6 text-[#8a9c76]">MVP 单文件上限20MB，单批20份；DXF 在线解析上限5MB。此处是产品验证限制，并非飞书平台套餐上限。</p></section>
      <section className="rounded-xl border border-[#dfe7d6] bg-white p-6"><Cloud className="mb-4 size-7 text-[#8da276]" strokeWidth={1.3} /><h2 className="text-lg font-medium">飞书云盘原件</h2><p className="mt-3 text-xs leading-7 text-[#8e9d80]">在“关联飞书云盘”中添加具体文件链接。原件保留在云盘，资料库保存款式、用途和版本关联；点击附件会进入飞书，继续遵循原文件权限。</p><p className="mt-4 rounded-lg bg-[#f3f6ec] p-3 text-xs leading-6 text-[#8a9c76]">当前未启用整目录同步和自动上传云盘，也未迁移50GB历史资料。云盘图片链接暂不直接作为应用封面。</p></section></div>
    <section className="flex flex-wrap items-start gap-4 rounded-xl border border-[#dfe7d6] bg-[#edf3e4] p-6"><ShieldCheck className="size-6 shrink-0 text-[#829a64]" /><div className="min-w-0 flex-1"><h2 className="text-sm font-medium text-[#5e7947]">个人验证空间</h2><p className="mt-2 text-xs leading-7 text-[#8b9b7a]">当前仅管理本人录入的款式和附件。生产使用前需继续确认板房、业务人员的协作权限，以及企业实际存储配额、批量导入和备份策略。</p><p className="mt-2 text-[10px] text-[#9ba78f]">已登记附件大小合计：{stats.data ? formatBytes(stats.data.bytes) : '—'}。仅按资料记录汇总，云盘链接可能未登记大小，不代表租户实际用量。</p></div></section>
    <Button asChild variant="outline"><Link to="/"><FolderOpen />返回资料库开始验证</Link></Button>
  </div>;
};
export default StoragePage;
