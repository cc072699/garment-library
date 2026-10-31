import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ImageIcon } from 'lucide-react';
import type { GarmentStyle } from '@shared/api.interface';
import { Image } from '@client/src/components/ui/image';

export const StyleCard: React.FC<{ style: GarmentStyle }> = ({ style }) => { const location=useLocation(); return <article className="archive-card">
  <Link to={`/styles/${style.id}`} state={{librarySearch:location.search}} className="archive-card-photo" aria-label={`查看 ${style.code}`}>
    {style.coverUrl ? <Image src={style.coverUrl} alt={style.name} sizes="(max-width:600px) 45vw, 220px" /> :
      <ImageIcon size={28} strokeWidth={1} className="text-[#c6cbd3]" />}
  </Link>
  <div className="archive-card-body">
    <Link to={`/styles/${style.id}`} state={{librarySearch:location.search}} className="archive-card-code">{style.code}</Link>
    {style.name !== style.code && <p className="archive-card-name">{style.name}</p>}
    <div className="archive-card-meta"><span className="truncate">{[style.brand, style.category !== '其他' ? style.category : '', style.season].filter(Boolean).join(' · ') || '款式档案'}</span>
      <span className="shrink-0">{style.assetCount > 0 ? `${style.assetCount} 份资料` : ''}</span></div>
  </div>
</article>; };
