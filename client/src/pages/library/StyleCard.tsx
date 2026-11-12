import {DataKindBadge} from './DataKindBadge';
import React from 'react';
import {Link,useLocation} from 'react-router-dom';
import {FileText,ImageIcon} from 'lucide-react';
import type {GarmentStyle} from '@shared/api.interface';
import {completenessLabel} from '@shared/library-domain';
import {Image} from '@client/src/components/ui/image';
import {Checkbox} from '@client/src/components/ui/checkbox';

interface StyleCardProps {
  style: GarmentStyle;
  selected?: boolean;
  onSelect?: (checked: boolean) => void;
  showMatch?: boolean;
}
export const StyleCard:React.FC<StyleCardProps>=({style,selected=false,onSelect,showMatch=false})=>{
 const location=useLocation();
 const flags=style.assetFlags||[];
 return <article className={`archive-card ${selected?'is-selected':''}`}>
  <div className="workspace-card-visual"><Link state={{librarySearch:location.search}} to={`/styles/${style.id}`} className="archive-card-photo" aria-label={`查看 ${style.code}`}>{style.coverUrl?<Image src={style.coverUrl} alt={`${style.code} ${style.name}`} sizes="(max-width:600px) 45vw, (max-width:1000px) 30vw, 25vw" />:<div className="flex flex-col items-center gap-3 text-[#abb6ae]"><ImageIcon size={32} strokeWidth={1} /><span className="text-xs">{style.coverUrlStatus==='failed'?'图片链接暂不可用':'暂无图片'}</span></div>}</Link>
   {onSelect&&<span className="workspace-card-check"><Checkbox aria-label={`选择 ${style.code}`} checked={selected} onCheckedChange={(v)=>onSelect(v===true)} /></span>}{style.imageCount>0&&<span className="workspace-photo-count">{style.imageCount}张</span>}
  </div>
  <div className="archive-card-body"><div className="flex flex-wrap items-center gap-2"><Link state={{librarySearch:location.search}} to={`/styles/${style.id}`} className="archive-card-code">{style.code}</Link><DataKindBadge record={style} /><span className={`workspace-badge ${style.status==='archived'?'muted':style.isComplete?'ready':'pending'}`}>{style.status==='archived'?'已归档':completenessLabel(style.missingItems.length)}</span></div>
   <p className="archive-card-name">{style.name}</p><p className="workspace-card-attributes">{[style.category!=='其他'?style.category:'',style.baseSize?`${style.baseSize}码`:'',style.season].filter(Boolean).join(' · ')||'款式档案'}</p>
   {showMatch&&style.matchReasons.length>0&&<div className="mt-2 flex items-start gap-2 text-[10px] text-primary">
     <p className="line-clamp-2 flex-1">命中：{style.matchReasons.join(' · ')}</p>
     <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 font-medium">相关分 {style.matchScore}</span>
   </div>}
   <div className="workspace-file-chips">{flags.includes('pattern')?<span><FileText size={12} />{style.patternExtension.toUpperCase()} {style.patternVersion}</span>:style.missingItems.includes('版型原件')?<span className="missing">待补版型</span>:null}{flags.includes('size_sheet')&&<span><FileText size={12} />尺寸表</span>}{flags.includes('craft')&&<span><FileText size={12} />工艺资料</span>}{!flags.some((v)=>v!=='garment')&&<span className="plain">{style.assetCount} 份资料</span>}</div>
  </div>
 </article>;
};
