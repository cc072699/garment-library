import React, { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Download, ExternalLink, ImageIcon, Loader2, MoreHorizontal, Pencil, Plus, Star, ZoomIn } from 'lucide-react';
import { toast } from 'sonner';
import { ASSET_KIND_LABELS } from '@shared/api.interface';
import type { AssetKind, GarmentAsset } from '@shared/api.interface';
import { useStyle, useStyleMutations } from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Button } from '@client/src/components/ui/button';
import { Image } from '@client/src/components/ui/image';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@client/src/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@client/src/components/ui/dropdown-menu';
import { UploadDialog } from './UploadDialog';
import { StyleForm } from './StyleForm';
import { AssetEditor } from './AssetEditor';
import { formatBytes, isImage } from './dxf';

const StyleDetail: React.FC = () => {
  const {id}=useParams<{id:string}>();
  const location=useLocation();
  const detail=useStyle(id);
  const api=useStyleMutations();
  const [editing,setEditing]=useState(false);
  const [uploadKind,setUploadKind]=useState<AssetKind|null>(null);
  const [assetEdit,setAssetEdit]=useState<GarmentAsset|null>(null);
  const [mode,setMode]=useState<'garment'|'pattern'>('garment');
  const [selectedId,setSelected]=useState<string|null>(null);
  const [lightbox,setLightbox]=useState(false);
  const returnSearch: string=typeof location.state?.librarySearch==='string' ? location.state.librarySearch : '';
  const back=returnSearch ? `/${returnSearch}` : '/';
  if(detail.isLoading)return <div className="archive-empty"><Loader2 className="size-5 animate-spin" /></div>;
  if(detail.error||!detail.data)return <div className="archive-empty"><p>{getApiErrorMessage(detail.error,'款式暂时无法打开')}</p><Button variant="outline" onClick={()=>detail.refetch()}>重试</Button><Link to={back}>返回款式</Link></div>;
  const {style,assets}=detail.data;
  const photos=assets.filter((a)=>isImage(a.extension)&&['garment','design','detail','print','embroidery','other'].includes(a.kind));
  const drawings=assets.filter((a)=>isImage(a.extension)&&a.kind==='pattern_preview');
  const gallery=(mode==='pattern'?drawings:photos).filter((a)=>a.storage==='app'&&a.url);
  const selected=gallery.find((a)=>a.id===selectedId)||gallery.find((a)=>a.id===style.coverAssetId)||gallery[0];
  const index=selected?gallery.findIndex((a)=>a.id===selected.id):0;
  const step=(offset:number)=>setSelected(gallery[(index+offset+gallery.length)%gallery.length]?.id||null);
  const files=assets.filter((a)=>!isImage(a.extension)||a.storage==='drive'||['size_sheet','craft','pattern'].includes(a.kind));
  const groups=[
    {label:'版型文件',kind:'pattern' as AssetKind,items:files.filter((a)=>['prj','dxf','plt'].includes(a.extension)||a.kind==='pattern'||a.kind==='pattern_preview')},
    {label:'尺寸资料',kind:'size_sheet' as AssetKind,items:files.filter((a)=>a.kind==='size_sheet'&&!['prj','dxf','plt'].includes(a.extension))},
    {label:'工艺资料',kind:'craft' as AssetKind,items:files.filter((a)=>['craft','embroidery','print'].includes(a.kind)&&!['prj','dxf','plt'].includes(a.extension))},
    {label:'其他资料',kind:'other' as AssetKind,items:files.filter((a)=>!['prj','dxf','plt'].includes(a.extension)&&!['pattern','pattern_preview','size_sheet','craft','embroidery','print'].includes(a.kind))},
  ];
  const info=[['品牌',style.brand],['品类',style.category==='其他'?'':style.category],['季节',style.season],['基码',style.baseSize],['尺码',style.sizes],['面料',style.material],['颜色',style.color],['服装类型',style.garmentType],['廓形',style.silhouette],['适用分类',style.gender==='未分类'?'':style.gender]].filter((entry)=>entry[1]);
  const cover=async(asset:GarmentAsset)=>{
    try{await api.cover.mutateAsync({id:style.id,assetId:asset.id});toast.success('已设为封面');}
    catch(e){toast.error(getApiErrorMessage(e,'设置失败'));}
  };
  const assetMenu=(asset:GarmentAsset,canCover=false)=><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`管理 ${asset.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">
    {canCover&&<DropdownMenuItem disabled={api.cover.isPending} onSelect={()=>void cover(asset)}><Star size={14} />设为封面</DropdownMenuItem>}
    <DropdownMenuItem onSelect={()=>setAssetEdit(asset)}><Pencil size={14} />编辑资料信息</DropdownMenuItem>
  </DropdownMenuContent></DropdownMenu>;
  return <div>
    <Link to={back} className="mb-5 inline-flex items-center gap-2 text-xs text-muted-foreground"><ArrowLeft size={14} />全部款式</Link>
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-[23px] font-semibold tracking-tight">{style.code}</h1>{style.name!==style.code&&<p className="mt-2 text-sm text-muted-foreground">{style.name}</p>}</div><div className="flex gap-2"><Button variant="outline" onClick={()=>setEditing(true)}><Pencil />编辑款式</Button><Button onClick={()=>setUploadKind('garment')}><Plus />添加资料</Button></div></div>
    <div className="archive-detail-grid">
      <div className="space-y-5">
        <section className="archive-panel" aria-label="款式图片">
          <div className="archive-panel-title"><div className="flex gap-2"><Button size="sm" variant={mode==='garment'?'secondary':'ghost'} aria-pressed={mode==='garment'} onClick={()=>{setMode('garment');setSelected(null);}}>款式图片</Button>{drawings.length>0&&<Button size="sm" variant={mode==='pattern'?'secondary':'ghost'} aria-pressed={mode==='pattern'} onClick={()=>{setMode('pattern');setSelected(null);}}>版型图</Button>}</div>
            <div className="flex items-center gap-1">{selected&&<><Button variant="ghost" size="icon" aria-label="放大图片" onClick={()=>setLightbox(true)}><ZoomIn /></Button>{assetMenu(selected,mode==='garment')}</>}<Button variant="ghost" size="icon" aria-label="添加款式图片" onClick={()=>setUploadKind(mode==='pattern'?'pattern_preview':'garment')}><Plus /></Button></div>
          </div>
          <div className="archive-photo-stage">{selected?.url ? <Button variant="ghost" className="h-full w-full rounded-none p-5" aria-label={`放大 ${selected.name}`} onClick={()=>setLightbox(true)}><Image src={selected.url} alt={`${style.code} ${ASSET_KIND_LABELS[selected.kind]}`} sizes="(max-width:900px) 90vw, 45vw" /></Button> : <div className="flex flex-col items-center gap-3 text-muted-foreground"><ImageIcon size={32} strokeWidth={1} /><Button variant="ghost" size="sm" onClick={()=>setUploadKind('garment')}>添加图片</Button></div>}</div>
          {gallery.length>1&&<div className="archive-thumbnails">{gallery.map((a,i)=><button key={a.id} aria-label={`查看第 ${i+1} 张图片`} aria-pressed={a.id===selected?.id} onClick={()=>setSelected(a.id)}>{a.url&&<Image src={a.url} alt={a.name} width={50} />}</button>)}</div>}
          {gallery.length>0&&<div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-xs text-muted-foreground"><span>{index+1} / {gallery.length}</span><span>{selected&&ASSET_KIND_LABELS[selected.kind]}</span>{selected?.url&&<a href={selected.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1"><ExternalLink size={12} />原图</a>}</div>}
        </section>
        {info.length>0&&<section className="archive-panel"><h2 className="archive-panel-title">款式信息</h2><dl className="archive-info">{info.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>}
        {(style.tags||style.notes)&&<details className="archive-panel px-5 py-4"><summary className="cursor-pointer text-xs text-muted-foreground">备注与标签</summary><div className="mt-3 space-y-3 text-xs leading-6 text-[#647081]">{style.tags&&<p>{style.tags}</p>}{style.notes&&<p className="whitespace-pre-wrap break-words">{style.notes}</p>}</div></details>}
      </div>
      <section className="archive-panel" aria-label="配套资料"><div className="archive-panel-title"><h2>配套资料</h2><Button variant="ghost" size="sm" onClick={()=>setUploadKind('pattern')}><Plus />上传文件</Button></div>
        {groups.filter((g)=>g.items.length>0).map((group)=><div key={group.label} className="archive-file-group"><h3 className="flex items-center justify-between gap-3"><span>{group.label} <span className="ml-1 font-normal text-[#a5acb5]">{group.items.length}</span></span><Button variant="ghost" size="sm" aria-label={`添加${group.label}`} onClick={()=>setUploadKind(group.kind)}><Plus /></Button></h3>
          {group.items.map((asset)=><div key={asset.id} className="archive-file"><span className="archive-file-icon">{asset.extension.toUpperCase()}</span><div className="min-w-0 flex-1"><p className="archive-filename">{asset.name}</p><p className="archive-filemeta">{asset.version}{asset.bytes>0?` · ${formatBytes(asset.bytes)}`:''}</p></div>
            {asset.url?<Button asChild size="icon" variant="ghost"><a href={asset.url} target="_blank" rel="noreferrer" aria-label={`打开 ${asset.name}`}>{asset.storage==='drive'?<ExternalLink />:<Download />}</a></Button>:<span className="text-xs text-muted-foreground">暂不可用</span>}{assetMenu(asset)}</div>)}
        </div>)}
        {!files.length&&<div className="flex min-h-52 flex-col items-center justify-center gap-3 text-xs text-muted-foreground"><p>暂无配套资料</p><Button variant="outline" size="sm" onClick={()=>setUploadKind('pattern')}>添加版型或尺寸文件</Button></div>}
        <div className="flex flex-wrap gap-2 border-t p-4"><Button variant="ghost" size="sm" onClick={()=>setUploadKind('pattern')}>添加版型</Button><Button variant="ghost" size="sm" onClick={()=>setUploadKind('size_sheet')}>添加尺寸表</Button><Button variant="ghost" size="sm" onClick={()=>setUploadKind('craft')}>添加工艺资料</Button><Button variant="ghost" size="sm" onClick={()=>setUploadKind('pattern_preview')}>添加版型图</Button></div>
      </section>
    </div>
    <p className="mt-6 text-xs text-[#a4abb5]">更新于 {new Date(style.updatedAt).toLocaleDateString('zh-CN')}</p>
    {editing&&<StyleForm open onOpenChange={setEditing} style={style} onSaved={()=>detail.refetch()} />}
    {uploadKind&&<UploadDialog open existingAssets={assets} styleId={style.id} styleCode={style.code} initialKind={uploadKind} onOpenChange={(open)=>{if(!open)setUploadKind(null);}} />}
    {assetEdit&&<AssetEditor asset={assetEdit} onClose={()=>setAssetEdit(null)} />}
    <Dialog open={lightbox} onOpenChange={setLightbox}><DialogContent className="max-w-5xl max-h-[95vh] overflow-auto"><DialogHeader><DialogTitle>{style.code}</DialogTitle><DialogDescription>{selected?ASSET_KIND_LABELS[selected.kind]:'图片'}</DialogDescription></DialogHeader>{selected?.url&&<Image src={selected.url} alt={selected.name} sizes="90vw" className="h-[65vh] w-full object-contain" />}{gallery.length>1&&<div className="flex items-center justify-center gap-5"><Button variant="ghost" size="icon" aria-label="上一张" onClick={()=>step(-1)}><ChevronLeft /></Button><span className="text-xs text-muted-foreground">{index+1} / {gallery.length}</span><Button variant="ghost" size="icon" aria-label="下一张" onClick={()=>step(1)}><ChevronRight /></Button></div>}</DialogContent></Dialog>
  </div>;
};
export default StyleDetail;
