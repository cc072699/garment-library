import {DataKindBadge} from './DataKindBadge';
import React,{useEffect,useRef,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {Archive,Check,ChevronLeft,ChevronRight,Download,Filter,Folder,Grid2X2,List,Loader2,Plus,RotateCcw,Search,Trash2,Upload,X} from 'lucide-react';
import {toast} from 'sonner';
import {CATEGORIES,GENDERS,DATA_KINDS,DATA_KIND_LABELS,LIBRARY_PAGE_SIZE,isDataKind} from '@shared/api.interface';
import type {LibraryQuery,GarmentStyle} from '@shared/api.interface';
import {completenessLabel,csvCell} from '@shared/library-domain';
import {useFacets,useLibrary,useOverview,useStyleMutations} from '@client/src/api/library';
import {Button} from '@client/src/components/ui/button';
import {Input} from '@client/src/components/ui/input';
import {Checkbox} from '@client/src/components/ui/checkbox';
import {Image} from '@client/src/components/ui/image';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@client/src/components/ui/dialog';
import {getApiErrorMessage} from '@client/src/lib/api-error';
import {StyleForm} from './StyleForm';
import {StyleCard} from './StyleCard';
import {FilterSelect} from './FilterSelect';
import {ImportDialog} from './ImportDialog';
import {CollectionsDialog} from './WorkspaceDialogs';
import {BatchDeleteStylesDialog} from './BatchDeleteStylesDialog';

const LibraryPage:React.FC=()=>{
 const navigate=useNavigate(),[params,setParams]=useSearchParams();
 const overview=useOverview(),facets=useFacets(),api=useStyleMutations();
 const [creating,setCreating]=useState(false),[importing,setImporting]=useState(false),[filters,setFilters]=useState(false);
 const [collections,setCollections]=useState(false);
 const [batchMode,setBatchMode]=useState(false),[selection,setSelection]=useState<Set<string>>(new Set());
 const [confirm,setConfirm]=useState<'draft'|'archived'|null>(null);
 const [deleteSelected,setDeleteSelected]=useState(false);
 const inputRef=useRef<HTMLInputElement>(null);
 const composingSearch=useRef(false);
 const search=params.get('q')||'',[searchInput,setSearchInput]=useState(search),[debounced,setDebounced]=useState(search);
 useEffect(()=>{if(!composingSearch.current)setSearchInput(search);},[search]);
 useEffect(()=>{const timer=setTimeout(()=>setDebounced(search),300);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{if(params.get('focus')==='search')inputRef.current?.focus();},[params]);
 const sectionValue=params.get('section');
 const section=sectionValue==='patterns'||sectionValue==='documents'?sectionValue:'styles';
 const state=params.get('state')||'all';
 const page=Math.max(1,Number(params.get('page'))||1),sort=params.get('sort');
 const query:LibraryQuery={q:debounced||undefined,dataKind:isDataKind(params.get('dataKind')||'')?params.get('dataKind') as LibraryQuery['dataKind']:undefined,importBatch:params.get('importBatch')||undefined,category:params.get('category')||undefined,brand:params.get('brand')||undefined,season:params.get('season')||undefined,baseSize:params.get('baseSize')||undefined,gender:params.get('gender')||undefined,tags:params.get('tags')||undefined,hasImage:params.get('hasImage')||undefined,collection:params.get('collection')||undefined,section,state:state==='complete'||state==='incomplete'||state==='archived'?state:'all',matchMode:'exact',sort:sort==='code'||sort==='created'?sort:'updated',page,pageSize:LIBRARY_PAGE_SIZE};
 const library=useLibrary(query);
 const rows=params.get('view')==='list';
 const selectionKey=JSON.stringify(query);
 useEffect(()=>{setSelection(new Set());},[selectionKey]);
 const change=(key:string,value:string)=>setParams((previous)=>{const next=new URLSearchParams(previous);if(value&&value!=='all')next.set(key,value);else next.delete(key);if(key!=='page'&&key!=='view')next.delete('page');return next;},{replace:true});
 const reset=()=>setParams(rows?{view:'list'}:{},{replace:true});

 const active=['category','brand','season','baseSize','gender','tags','hasImage','collection','section','dataKind','importBatch'].filter((key)=>params.has(key)).length;
 const select=(key:string,label:string,items:string[])=><FilterSelect label={label} value={params.get(key)||'all'} className="workspace-filter-select" options={[{value:'all',label},...items.map((v)=>({value:v,label:v}))]} onChange={(v)=>change(key,v)} />;
 const toggle=(id:string,checked:boolean)=>{setBatchMode(true);setSelection((previous)=>{const next=new Set(previous);if(checked)next.add(id);else next.delete(id);return next;});};
 const selectedStyles=(library.data?.items||[]).filter((s)=>selection.has(s.id));
 const exportList=()=>{
  const headers=['款号','款名','品牌','品类','季节','基码','尺码','面料','数据性质','导入批次'];
  const lines=selectedStyles.map((s)=>[s.code,s.name,s.brand,s.category,s.season,s.baseSize,s.sizes,s.material,DATA_KIND_LABELS[s.dataKind||'unclassified'],s.importBatch||''].map(csvCell).join(','));
  const blob=new Blob(['\uFEFF'+[headers.map(csvCell).join(','),...lines].join('\r\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download='款式资料清单.csv';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const batch=async()=>{if(!confirm)return;try{const result=await api.batch.mutateAsync({ids:[...selection],status:confirm});toast.success(`已${confirm==='archived'?'归档':'恢复'} ${result.updated} 个款式`);setSelection(new Set());setConfirm(null);}catch(e){toast.error(getApiErrorMessage(e,'操作未完成'));}};
 const collection=overview.data?.collections.find((c)=>c.id===query.collection);
 const metrics=[{label:'款式',value:overview.data?.totals.styles},{label:'图片',value:overview.data?.totals.images},{label:'PRJ版型',value:overview.data?.totals.prj,color:'green'},{label:'待补齐',value:overview.data?.totals.incomplete,color:'amber'}];
 return <div className="workspace-home">
  <section className="workspace-overview"><div className="workspace-overview-main"><div className="flex flex-wrap items-center gap-3"><h1>{overview.data?.settings.name||'服装资料中心'}</h1><span className="workspace-badge muted">企业共享资料库</span></div><p className="workspace-description">{overview.data?.settings.description||'成衣实拍、版型原件与尺寸工艺，按款号统一归档'}</p><p className="workspace-updated">一个款号对应一个档案，图片、版型、尺寸和工艺统一归集</p>
   <div className="workspace-metrics">{metrics.map((item)=><div key={item.label}><strong className={item.color||''}>{item.value===undefined?'—':item.value.toLocaleString()}</strong><span>{item.label}</span></div>)}</div>
   {overview.error&&<p className="mt-3 text-xs text-destructive">概览读取失败<Button variant="ghost" size="sm" onClick={()=>overview.refetch()}>重试</Button></p>}
  </div><div className="workspace-collections">{overview.data?.collections.slice(0,3).map((c)=><button key={c.id} className={`workspace-collection ${query.collection===c.id?'selected':''}`} onClick={()=>change('collection',query.collection===c.id?'':c.id)} aria-pressed={query.collection===c.id}>{c.coverUrl?<Image src={c.coverUrl} alt={c.name} width={68} className="workspace-collection-cover" />:<span className="workspace-folder"><Folder size={30} /></span>}<span className="min-w-0 flex-1"><strong>{c.name}</strong><small>{c.count} 个款式</small></span><ChevronRight size={15} /></button>)}
   <button className="workspace-collection" onClick={()=>setCollections(true)}><span className="workspace-folder"><Folder size={30} /></span><span><strong>全部资料集</strong><small>{overview.data?.collections.length??'—'} 个资料集</small></span><ChevronRight className="ml-auto" size={15} /></button>
  </div></section>
  <div className="workspace-tabs-row workspace-section-heading"><div><strong>款式档案</strong><span>版型、尺寸和工艺作为筛选条件，不再拆成重复入口</span></div><span className="workspace-total">{overview.data?`${overview.data.totals.styles} 个款式 · ${overview.data.totals.images} 张图片`:''}</span></div>
   <div className="workspace-state-row"><div className="workspace-segments">{[{value:'all',label:'使用中'},{value:'incomplete',label:'待补齐'},{value:'complete',label:'资料齐套'},{value:'archived',label:'已归档'}].map((item)=><button key={item.value} className={state===item.value?'active':''} aria-pressed={state===item.value} onClick={()=>change('state',item.value)}>{item.label}</button>)}</div><div className="flex flex-wrap gap-2"><Button onClick={()=>setCreating(true)}><Plus />新增款式</Button><Button variant="outline" onClick={()=>setImporting(true)}><Upload />ERP 批量建档</Button></div></div>
   <div className="workspace-toolbar"><div className="archive-search"><Search /><Input ref={inputRef} aria-label="搜索款式" placeholder="搜索款号、款名" value={searchInput} onChange={(e)=>{const value=e.target.value;setSearchInput(value);if(!composingSearch.current&&!(e.nativeEvent as InputEvent).isComposing)change('q',value);}} onCompositionStart={()=>{composingSearch.current=true;}} onCompositionEnd={(e)=>{composingSearch.current=false;const value=e.currentTarget.value;setSearchInput(value);change('q',value);}} /></div>
    <FilterSelect label="数据性质" value={params.get('dataKind')||'all'} className="workspace-filter-select" options={[{value:'all',label:'全部资料'},...DATA_KINDS.map((value)=>({value,label:DATA_KIND_LABELS[value]}))]} onChange={(value)=>change('dataKind',value)} />{select('category','品类',[...new Set([...CATEGORIES,...(facets.data?.categories||[])])])}{select('tags','标签',facets.data?.tags||[])}{select('brand','品牌',facets.data?.brands||[])}{select('season','季节',facets.data?.seasons||[])}{select('baseSize','基码',facets.data?.baseSizes||[])}<FilterSelect label="资料范围" value={section} className="w-36 bg-white" options={[{value:'styles',label:'全部款式'},{value:'patterns',label:'含版型原件'},{value:'documents',label:'含尺寸或工艺'}]} onChange={(value)=>change('section',value==='styles'?'':value)} /><Button variant={filters?'secondary':'outline'} onClick={()=>setFilters(!filters)} aria-expanded={filters}><Filter />更多筛选</Button>
    <div className="workspace-view-tools"><div className="workspace-view-switch"><Button size="icon" variant={rows?'ghost':'secondary'} aria-label="图片视图" aria-pressed={!rows} onClick={()=>change('view','')}><Grid2X2 /></Button><Button size="icon" variant={rows?'secondary':'ghost'} aria-label="列表视图" aria-pressed={rows} onClick={()=>change('view','list')}><List /></Button></div><FilterSelect label="排序" value={query.sort||'updated'} className="w-28 border-0 text-xs" options={[{value:'updated',label:'最近更新'},{value:'created',label:'最近新增'},{value:'code',label:'款号排序'}]} onChange={(v)=>change('sort',v)} /><Button variant={batchMode?'secondary':'ghost'} onClick={()=>{setBatchMode(!batchMode);setSelection(new Set());}}><Check />批量管理</Button></div>
   </div>
   {filters&&<section className="archive-filter-panel"><div className="archive-filter-grid"><label>导入批次{select('importBatch','全部批次',facets.data?.importBatches||[])}</label><label>适用分类{select('gender','全部分类',[...GENDERS])}</label><label>图片<FilterSelect label="图片筛选" value={params.get('hasImage')||'all'} options={[{value:'all',label:'全部图片'},{value:'yes',label:'已有图片'},{value:'no',label:'尚无图片'}]} onChange={(v)=>change('hasImage',v)} /></label></div>{facets.error&&<p className="mt-2 text-sm text-destructive">筛选项读取失败<Button variant="ghost" onClick={()=>facets.refetch()}>重试</Button></p>}</section>}
   {(active>0||search)&&<div className="workspace-active-filters"><span>{collection?`资料集：${collection.name}`:`${active} 个筛选条件`}</span>{library.data&&<span>{library.data.total} 个匹配款式</span>}<button onClick={reset}>清除条件 <X size={12} /></button></div>}
   {batchMode&&<div className="workspace-batch-bar"><label className="flex items-center gap-2"><Checkbox aria-label="选择本页全部款式" checked={!!library.data?.items.length&&selection.size===library.data.items.length} onCheckedChange={(checked)=>setSelection(checked?new Set(library.data?.items.map((s)=>s.id)):new Set())} />本页全选</label><span>已选 {selection.size} 项</span><Button size="sm" variant="outline" disabled={!selection.size||library.isFetching||search!==debounced} onClick={exportList}><Download />导出清单</Button><Button size="sm" variant="outline" disabled={!selection.size||library.isFetching||search!==debounced} onClick={()=>setConfirm(state==='archived'?'draft':'archived')}>{state==='archived'?<RotateCcw />:<Archive />}{state==='archived'?'恢复款式':'归档款式'}</Button><Button size="sm" variant="outline" className="text-destructive hover:text-destructive" disabled={!selection.size||library.isFetching||search!==debounced} onClick={()=>setDeleteSelected(true)}><Trash2 />删除款式</Button><Button variant="ghost" size="sm" onClick={()=>{setBatchMode(false);setSelection(new Set());}}>退出</Button></div>}
   {library.isFetching&&<div className="workspace-refresh"><Loader2 size={12} className="animate-spin" />正在读取</div>}
   {library.error?<div className="archive-empty"><p>{getApiErrorMessage(library.error,'款式暂不可用')}</p><Button variant="outline" onClick={()=>library.refetch()}>重试</Button></div>:library.isLoading?<div className="archive-empty"><Loader2 className="size-5 animate-spin" /></div>:!library.data?.items.length?<div className="archive-empty"><Folder size={32} strokeWidth={1} /><p>暂无符合条件的款式</p><Button variant="outline" onClick={()=>active||search||state!=='all'?reset():setCreating(true)}>{active||search||state!=='all'?'清除条件':'新增款式'}</Button></div>:rows?<ul className="archive-list">{library.data.items.map((style:GarmentStyle)=><li key={style.id} className="archive-list-row">{batchMode?<Checkbox aria-label={`选择 ${style.code}`} checked={selection.has(style.id)} onCheckedChange={(v)=>toggle(style.id,v===true)} />:style.coverUrl?<Image src={style.coverUrl} alt={style.name} width={44} />:<span title={style.coverUrlStatus==='failed'?'图片链接暂不可用':'暂无图片'}><Folder className="text-muted-foreground" /></span>}<div className="min-w-0"><div className="flex min-w-0 items-center gap-2"><Link className="truncate text-sm font-semibold" state={{librarySearch:`?${params.toString()}`}} to={`/styles/${style.id}`}>{style.code}</Link><DataKindBadge record={style} /></div><p className="mt-1 truncate text-xs text-muted-foreground">{style.name}</p></div><span className="archive-list-secondary text-xs text-muted-foreground">{[style.brand,style.category,style.baseSize].filter(Boolean).join(' · ')}</span><span className={`workspace-badge ${style.isComplete?'ready':'pending'}`}>{style.status==='archived'?'已归档':completenessLabel(style.missingItems.length)}</span><span className="text-right text-xs text-muted-foreground">{style.assetCount} 份资料</span></li>)}</ul>:<div className="archive-grid" data-ai-section-type="card-list">{library.data.items.map((style)=><StyleCard key={style.id} style={style} selected={selection.has(style.id)} onSelect={(checked)=>toggle(style.id,checked)} />)}</div>}
   {library.data&&library.data.total>LIBRARY_PAGE_SIZE&&<div className="mt-7 flex items-center justify-center gap-4"><Button variant="outline" size="sm" disabled={page===1||library.isPlaceholderData} onClick={()=>change('page',String(page-1))}><ChevronLeft />上一页</Button><span className="text-xs">{page} / {Math.ceil(library.data.total/LIBRARY_PAGE_SIZE)}</span><Button variant="outline" size="sm" disabled={page*LIBRARY_PAGE_SIZE>=library.data.total||library.isPlaceholderData} onClick={()=>change('page',String(page+1))}>下一页<ChevronRight /></Button></div>}
  {creating&&<StyleForm open onOpenChange={setCreating} onSaved={(style)=>navigate(`/styles/${style.id}`)} />}{importing&&<ImportDialog onClose={()=>setImporting(false)} />}
  {collections&&<CollectionsDialog onClose={()=>setCollections(false)} onSelect={(id)=>change('collection',id)} />}
  {deleteSelected&&<BatchDeleteStylesDialog ids={[...selection]} styleCodes={selectedStyles.map((s)=>s.code)} onClose={()=>setDeleteSelected(false)} onDeleted={()=>setSelection(new Set())} />}
  <Dialog open={!!confirm} onOpenChange={(open)=>{if(!open&&!api.batch.isPending)setConfirm(null);}}><DialogContent><DialogHeader><DialogTitle>{confirm==='archived'?'归档所选款式':'恢复所选款式'}</DialogTitle><DialogDescription>共 {selection.size} 个款式。{confirm==='archived'?'归档后可在“已归档”中查看和恢复，附件原件保留。':'恢复后会重新出现在使用中的资料库。'}</DialogDescription></DialogHeader><div className="flex justify-end gap-2"><Button variant="outline" disabled={api.batch.isPending} onClick={()=>setConfirm(null)}>取消</Button><Button disabled={api.batch.isPending} onClick={()=>void batch()}>{api.batch.isPending&&<Loader2 className="animate-spin" />}确认{confirm==='archived'?'归档':'恢复'}</Button></div></DialogContent></Dialog>
 </div>;
};
export default LibraryPage;
