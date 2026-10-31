import React from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, FileText, Images, Scissors } from 'lucide-react';
import type { GarmentStyle } from '@shared/api.interface';
import { Image } from '@client/src/components/ui/image';

export const StyleCard: React.FC<{ style: GarmentStyle }> = ({ style }) => (
  <article className="overflow-hidden rounded-md border bg-white">
    <Link to={`/styles/${style.id}`} className="block aspect-[4/5] border-b bg-[#fafafa]" aria-label={`查看型号 ${style.code}`}>
      {style.coverUrl ? <Image src={style.coverUrl} alt={`${style.code} 实拍图`} sizes="(max-width:640px) 100vw, (max-width:1024px) 33vw, 20vw" className="h-full w-full object-contain" /> :
        <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground"><ImagePlus className="size-8" strokeWidth={1} /><span className="text-xs">待补充实拍图</span></div>}
    </Link>
    <div className="space-y-3 p-3">
      <div><Link to={`/styles/${style.id}`} className="text-sm font-semibold hover:text-primary">款号：{style.code}</Link><p className="mt-1 truncate text-xs text-muted-foreground">{style.name}</p></div>
      <dl className="space-y-1.5 text-xs">{[['品牌',style.brand],['品类',style.category],['服装类型',style.garmentType],['面料',style.material],['季节',style.season],['基码',style.baseSize],['廓形',style.silhouette]].map(([label,value]) =>
        <div key={label} className="flex gap-1"><dt className="shrink-0 text-muted-foreground">{label}：</dt><dd className="truncate">{value || '—'}</dd></div>)}</dl>
      <div className="space-y-1.5 border-t pt-3 text-xs">
        <p className="flex items-center gap-2"><Images className="size-3.5 text-muted-foreground" />图片 {style.imageCount} 张</p>
        <p className="flex items-center gap-2"><Scissors className="size-3.5 text-muted-foreground" />PRJ {style.prjCount || 0} 份 · 预览 {style.previewCount || 0} 份</p>
        <p className="flex items-center gap-2"><FileText className="size-3.5 text-muted-foreground" />PDF {style.pdfCount || 0} 份 · 附件 {style.assetCount} 份</p>
      </div>
      {!!style.missingItems?.length && <p className="text-[11px] text-[#ad7000]">待补：{style.missingItems.join('、')}</p>}
      <div className="flex items-center justify-between gap-2 border-t pt-2 text-[11px] text-muted-foreground"><span>{new Date(style.updatedAt).toLocaleDateString('zh-CN')}</span><Link className="text-primary" to={`/styles/${style.id}`}>查看资料</Link></div>
    </div>
  </article>
);
