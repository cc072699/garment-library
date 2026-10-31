import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ImagePlus, Images, Paperclip, Scissors } from 'lucide-react';
import type { GarmentStyle } from '@shared/api.interface';
import { STYLE_STATUS_LABELS } from '@shared/api.interface';
import { Image } from '@client/src/components/ui/image';

export const StyleCard: React.FC<{ style: GarmentStyle }> = ({ style }) => {
  const tags: string[] = style.tags.split(/[，,；;\s]+/u).filter(Boolean).slice(0, 3);
  return <article className="group overflow-hidden rounded-xl border border-[#e2e7dc] bg-white transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_28px_rgba(34,57,42,.06)]">
    <Link to={`/styles/${style.id}`} className="relative block aspect-[4/3] overflow-hidden bg-[#eceee7]" aria-label={`查看款式 ${style.name}`}>
      {style.coverUrl ? <Image src={style.coverUrl} alt={`${style.name}服装封面`} sizes="(max-width: 640px) 100vw, (max-width: 1200px) 50vw, 25vw" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035]" /> :
        <div className="flex h-full flex-col items-center justify-center gap-3 bg-[linear-gradient(140deg,#e8eee1,#f4f2e9)] text-[#8b9a80]">
          <ImagePlus className="size-12 opacity-50" strokeWidth={1} /><span className="text-xs">待补充服装图片</span></div>}
      <span className="absolute left-3 top-3 rounded-md border border-white/60 bg-white/90 px-2 py-1 text-[10px] text-[#52634f]">{style.category}</span>
      <span className="absolute bottom-3 right-3 flex size-7 items-center justify-center rounded-full bg-white/90 text-[#52634f]"><ArrowUpRight className="size-3.5" /></span>
    </Link>
    <div className="p-4"><div className="mb-2 flex items-center justify-between gap-2"><span className="truncate text-[10px] tracking-wider text-[#98a08f]">{style.code}</span>
      <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[9px] ${style.status==='ready' ? 'bg-[#e8f0df] text-[#657b45]' : 'bg-[#f2f0e9] text-[#9b8d71]'}`}>{STYLE_STATUS_LABELS[style.status]}</span></div>
      <h2 className="truncate text-[15px] font-semibold"><Link to={`/styles/${style.id}`} className="hover:text-primary">{style.name}</Link></h2>
      <p className="mt-1 text-[11px] text-[#919989]">{[style.gender, style.season, style.sizes].filter(Boolean).join(' · ')}</p>
      <div className="mt-3 flex min-h-6 flex-wrap gap-1.5">{tags.length ? tags.map((tag: string) => <span key={tag} className="rounded bg-[#f4f5ef] px-2 py-1 text-[10px] text-[#829071]">{tag}</span>) : <span className="text-[10px] text-[#b0b6a9]">尚未添加细节标签</span>}</div>
      <div className="mt-4 flex items-center gap-3 border-t border-[#eff1ea] pt-3 text-[10px] text-[#8a9581]">
        <span className="flex items-center gap-1"><Images className="size-3" />{style.imageCount} 张图</span>
        <span className="flex items-center gap-1"><Scissors className="size-3" />{style.patternCount} 纸样</span>
        <span className="ml-auto flex items-center gap-1"><Paperclip className="size-3" />{style.assetCount} 资料</span>
      </div>
    </div>
  </article>;
};
