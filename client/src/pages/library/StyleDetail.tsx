import React,{useState} from 'react';
import {Link,useLocation,useParams} from 'react-router-dom';
import {ArrowLeft,ChevronLeft,ChevronRight,Download,ExternalLink,ImageIcon,Loader2,MoreHorizontal,Pencil,Plus,Star,ZoomIn} from 'lucide-react';
import {toast} from 'sonner';
import {ASSET_KIND_LABELS} from '@shared/api.interface';
import type {AssetKind,GarmentAsset} from '@shared/api.interface';
import {useStyle,useStyleMutations} from '@client/src/api/library';
import {getApiErrorMessage} from '@client/src/lib/api-error';
import {Button} from '@client/src/components/ui/button';
import {Image} from '@client/src/components/ui/image';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@client/src/components/ui/dialog';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@client/src/components/ui/dropdown-menu';
import {UploadDialog} from './UploadDialog';
import {StyleForm} from './StyleForm';
import {AssetEditor} from './AssetEditor';
import {ActivityTimeline} from './ActivityTimeline';
import {formatBytes,isImage} from './dxf';

const StyleDetail:React.FC=()=>{
 const {id}=useParams<{id:string}>(),location=useLocation(),detail=useStyle(id),api=useStyleMutations();
 const [editing,setEditing]=useState(false),[uploadKind,setUploadKind]=useState<AssetKind|null>(null),[assetEdit,setAssetEdit]=useState<GarmentAsset|null>(null);
 const [mode,setMode]=useState<'garment'|'pattern'>('garment'),[tab,setTab]=useState('assets');
 const [selectedId,setSelected]=useState<string|null>(null),[lightbox,setLightbox]=useState(false),[filePreview,setFilePreview]=useState<GarmentAsset|null>(null);
 const returnSearch:string=typeof location.state?.librarySearch==='string'?location.state.librarySearch:'';
 const back=returnSearch?`/${returnSearch}`:'/';
 if(detail.isLoading)return <div className="archive-empty"><Loader2 className="size-5 animate-spin" /></div>;
 if(detail.error||!detail.data)return <div className="archive-empty"><p>{getApiErrorMessage(detail.error,'款式暂时无法打开')}</p><Button variant="outline" onClick={()=>detail.refetch()}>重试</Button><Link to={back}>返回资料库</Link></div>;
 const {style,assets}=detail.data;
 const photos=assets.filter((a)=>isImage(a.extension)&&['garment','design','detail','print','embroidery','other'].includes(a.kind));
 const drawings=assets.filter((a)=>isImage(a.extension)&&a.kind==='pattern_preview');
 const gallery=(mode==='pattern'?drawings:photos).filter((a)=>a.storage==='app'&&a.url);
 const selected=gallery.find((a)=>a.id===selectedId)||gallery.find((a)=>a.id===style.coverAssetId)||gallery[0];
 const index=selected?gallery.findIndex((a)=>a.id===selected.id):0;
 const step=(offset:number)=>setSelected(gallery[(index+offset+gallery.length)%gallery.length]?.id||null);
 const files=assets.filter((a)=>!isImage(a.extension)||a.storage==='drive'||['size_sheet','craft','pattern'].includes(a.kind));
 const patterns=files.filter((a)=>['prj','dxf','plt'].includes(a.extension)||a.kind==='pattern'||a.kind==='pattern_preview');
 const dimensions=files.filter((a)=>a.kind==='size_sheet'&&!['prj','dxf','plt'].includes(a.extension));
 const craft=files.filter((a)=>['craft','embroidery','print'].includes(a.kind)&&!['prj','dxf','plt'].includes(a.extension));
 const other=files.filter((a)=>!patterns.includes(a)&&!dimensions.includes(a)&&!craft.includes(a));
 const info=[['品牌',style.brand],['品类',style.category==='其他'?'':style.category],['季节',style.season],['基码',style.baseSize],['尺码',style.sizes],['面料',style.material],['廓形',style.silhouette],['颜色',style.color],['服装类型',style.garmentType],['适用分类',style.gender==='未分类'?'':style.gender]].filter((entry)=>entry[1]);
 const cover=async(asset:GarmentAsset)=>{try{await api.cover.mutateAsync({id:style.id,assetId:asset.id});toast.success('已设为封面');}catch(e){toast.error(getApiErrorMessage(e,'设置失败'));}};
 const menu=(asset:GarmentAsset,canCover=false)=><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`管理 ${asset.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">{asset.url&&<DropdownMenuItem asChild><a href={asset.url} target="_blank" rel="noreferrer"><ExternalLink size={14} />打开原件</a></DropdownMenuItem>}{canCover&&<DropdownMenuItem disabled={api.cover.isPending} onSelect={()=>void cover(asset)}><Star size={14} />设为封面</DropdownMenuItem>}<DropdownMenuItem onSelect={()=>setAssetEdit(asset)}><Pencil size={14} />编辑资料信息</DropdownMenuItem></DropdownMenuContent></DropdownMenu>;
 const fileGroup=(label:string,items:GarmentAsset[],emptyKind?:AssetKind)=><div className="archive-file-group"><h3>{label}</h3>{!items.length?<div className="flex items-center justify-between gap-4 py-4 text-sm text-muted-foreground"><span>暂无{label}</span>{emptyKind&&<Button variant="outline" size="sm" onClick={()=>setUploadKind(emptyKind)}>添加资料</Button>}</div>:items.map((asset)=><div key={asset.id} className="archive-file"><span className={`archive-file-icon ${asset.extension==='pdf'?'pdf':asset.extension==='zip'?'zip':''}`}>{asset.extension.toUpperCase()}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="archive-filename">{asset.name}</p>{asset.id===patterns[0]?.id&&<span className="workspace-badge ready">最近上传</span>}</div><p className="archive-filemeta">{asset.version}{asset.bytes>0?` · ${formatBytes(asset.bytes)}`:''}</p></div>{asset.url&&<>{isImage(asset.extension)&&asset.storage==='app'?<Button size="sm" variant="outline" onClick={()=>setFilePreview(asset)}>查看</Button>:asset.extension==='pdf'?<Button size="sm" variant="outline" asChild><a href={asset.url} target="_blank" rel="noreferrer">查看</a></Button>:['prj','dxf','plt'].includes(asset.extension)?<Button size="sm" variant="outline" asChild><a href={asset.url} target="_blank" rel="noreferrer"><Download />下载原件</a></Button>:<Button variant="ghost" size="icon" asChild><a href={asset.url} target="_blank" rel="noreferrer" aria-label={`下载 ${asset.name}`}><Download /></a></Button>}</>}{!asset.url&&<span className="text-xs text-muted-foreground">暂不可用</span>}{menu(asset)}</div>)}</div>;
 return <div className="workspace-detail">
  <Link to={back} className="inline-flex items-center gap-2 text-xs text-muted-foreground"><ArrowLeft size={15} />返回资料库</Link>
  <div className="workspace-detail-heading"><div className="workspace-detail-title"><h1>{style.code}</h1>{style.name!==style.code&&<span className="name">{style.name}</span>}<span className={`workspace-badge ${style.status==='archived'?'muted':style.isComplete?'ready':'pending'}`}>{style.status==='archived'?'已归档':style.isComplete?'已齐套':'待补资料'}</span></div><div className="flex gap-2"><Button variant="outline" onClick={()=>setEditing(true)}><Pencil />编辑档案</Button><DropdownMenu><DropdownMenuTrigger asChild><Button><Plus />添加资料</Button></DropdownMenuTrigger><DropdownMenuContent align="end">{(['garment','pattern','size_sheet','craft','pattern_preview','other'] as AssetKind[]).map((kind)=><DropdownMenuItem key={kind} onSelect={()=>setUploadKind(kind)}>{ASSET_KIND_LABELS[kind]}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu></div></div>
  <div className="archive-detail-grid"><div className="space-y-4">
   <section className="archive-panel" aria-label="款式图片"><div className="flex items-center justify-between gap-2"><nav className="workspace-detail-tabs border-0" aria-label="图片类别"><button className={mode==='garment'?'active':''} aria-pressed={mode==='garment'} onClick={()=>{setMode('garment');setSelected(null);}}>成衣实拍</button><button className={mode==='pattern'?'active':''} aria-pressed={mode==='pattern'} onClick={()=>{setMode('pattern');setSelected(null);}}>版型总览</button></nav><div className="mr-3 flex items-center gap-1">{selected&&<><Button variant="ghost" size="icon" aria-label="放大图片" onClick={()=>setLightbox(true)}><ZoomIn /></Button>{menu(selected,mode==='garment')}</>}<Button variant="ghost" size="icon" aria-label="添加图片" onClick={()=>setUploadKind(mode==='pattern'?'pattern_preview':'garment')}><Plus /></Button></div></div>
    <div className="archive-photo-stage">{selected?.url?<Button variant="ghost" className="h-full w-full rounded-none p-0" aria-label={`放大 ${selected.name}`} onClick={()=>setLightbox(true)}><Image src={selected.url} alt={`${style.code} ${ASSET_KIND_LABELS[selected.kind]}`} sizes="(max-width:950px) 90vw,45vw" /></Button>:<div className="flex flex-col items-center gap-3 text-muted-foreground"><ImageIcon size={32} strokeWidth={1} /><p className="text-sm">{mode==='pattern'?'暂无版型总览图':'暂无成衣图片'}</p><Button variant="outline" size="sm" onClick={()=>setUploadKind(mode==='pattern'?'pattern_preview':'garment')}>添加{mode==='pattern'?'版型图':'图片'}</Button>{mode==='pattern'&&assets.find((a)=>a.kind==='pattern_preview'&&a.extension==='pdf')?.url&&<Button asChild variant="ghost" size="sm"><a href={assets.find((a)=>a.kind==='pattern_preview'&&a.extension==='pdf')?.url||''} target="_blank" rel="noreferrer">打开版型总览 PDF</a></Button>}</div>}</div>
    {gallery.length>0&&<><div className="archive-thumbnails">{gallery.map((a,i)=><button key={a.id} aria-label={`查看第 ${i+1} 张图片`} aria-pressed={a.id===selected?.id} onClick={()=>setSelected(a.id)}>{a.url&&<Image src={a.url} alt={a.name} width={78} />}</button>)}</div><p className="px-4 pb-3 text-xs text-muted-foreground">{gallery.length} 张图片 · {selected&&ASSET_KIND_LABELS[selected.kind]}</p></>}
   </section>
   <section className="archive-panel"><h2 className="archive-panel-title">款式信息</h2>{info.length?<dl className="archive-info">{info.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>:<p className="p-5 text-sm text-muted-foreground">暂无详细信息<Button variant="ghost" size="sm" onClick={()=>setEditing(true)}>编辑档案</Button></p>}</section>
  </div><div className="space-y-4">
   <section className="archive-panel" aria-label="配套资料"><nav className="workspace-detail-tabs" aria-label="资料类别">{[{id:'assets',label:'配套资料'},{id:'spec',label:'尺寸规格'},{id:'craft',label:'工艺说明'},{id:'versions',label:'版本记录'}].map((item)=><button key={item.id} className={tab===item.id?'active':''} aria-pressed={tab===item.id} onClick={()=>setTab(item.id)}>{item.label}</button>)}</nav>
    {tab==='assets'&&<>{fileGroup('版型文件',patterns,'pattern')}{dimensions.length>0&&fileGroup('尺寸资料',dimensions)}{craft.length>0&&fileGroup('工艺资料',craft)}{other.length>0&&fileGroup('其他资料',other)}</>}
    {tab==='spec'&&<>{(style.baseSize||style.sizes)&&<dl className="archive-info">{style.baseSize&&<div><dt>基码</dt><dd>{style.baseSize}</dd></div>}{style.sizes&&<div><dt>尺码范围</dt><dd>{style.sizes}</dd></div>}</dl>}{fileGroup('尺寸资料',dimensions,'size_sheet')}</>}
    {tab==='craft'&&<>{fileGroup('工艺资料',craft,'craft')}{style.notes&&<section className="border-t px-5 py-4"><h3 className="mb-3 text-sm font-medium">款式备注</h3><p className="whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{style.notes}</p></section>}{style.tags&&<p className="px-5 pb-5 text-xs text-muted-foreground">标签：{style.tags}</p>}</>}
    {tab==='versions'&&<div><h3 className="px-5 pt-5 text-sm font-semibold">资料版本</h3>{fileGroup('原件与上传版本',assets.filter((a)=>!isImage(a.extension)))}<h3 className="border-t px-5 pt-5 text-sm font-semibold">操作记录</h3><ActivityTimeline styleId={style.id} fallback={assets} /></div>}
    <p className="border-t px-5 py-3 text-xs text-[#9ca69f]">资料最近更新：{new Date(style.updatedAt).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})}</p>
   </section><section className="archive-panel"><h2 className="archive-panel-title">最近更新</h2><ActivityTimeline styleId={style.id} fallback={assets} compact /></section>
  </div></div>
  {editing&&<StyleForm open onOpenChange={setEditing} style={style} onSaved={()=>detail.refetch()} />}{uploadKind&&<UploadDialog open existingAssets={assets} styleId={style.id} styleCode={style.code} initialKind={uploadKind} onOpenChange={(open)=>{if(!open)setUploadKind(null);}} />}{assetEdit&&<AssetEditor asset={assetEdit} onClose={()=>setAssetEdit(null)} />}
  <Dialog open={lightbox||!!filePreview} onOpenChange={(open)=>{if(!open){setLightbox(false);setFilePreview(null);}}}><DialogContent className="max-w-5xl max-h-[95vh] overflow-auto"><DialogHeader><DialogTitle>{style.code}</DialogTitle><DialogDescription>{filePreview?.name||selected?.name||'图片'}</DialogDescription></DialogHeader>{(filePreview?.url||selected?.url)&&<Image src={filePreview?.url||selected?.url||''} alt={filePreview?.name||selected?.name||'款式图片'} sizes="90vw" className="h-[65vh] w-full object-contain" />}{!filePreview&&gallery.length>1&&<div className="flex items-center justify-center gap-5"><Button variant="ghost" size="icon" aria-label="上一张" onClick={()=>step(-1)}><ChevronLeft /></Button><span className="text-xs">{index+1} / {gallery.length}</span><Button variant="ghost" size="icon" aria-label="下一张" onClick={()=>step(1)}><ChevronRight /></Button></div>}</DialogContent></Dialog>
 </div>;
};
export default StyleDetail;
