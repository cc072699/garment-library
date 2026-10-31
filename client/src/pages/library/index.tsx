import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Filter, Grid2X2, List, Loader2, Plus, Search, Upload } from 'lucide-react';
import { CATEGORIES, STYLE_STATUSES, STYLE_STATUS_LABELS } from '@shared/api.interface';
import type { LibraryQuery } from '@shared/api.interface';
import { useFacets, useLibrary } from '@client/src/api/library';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Image } from '@client/src/components/ui/image';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { StyleForm } from './StyleForm';
import { StyleCard } from './StyleCard';
import { FilterSelect } from './FilterSelect';
import { ImportDialog } from './ImportDialog';

const LibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [filters, setFilters] = useState(false);
  const search = params.get('q') || '';
  const [debounced, setDebounced] = useState(search);
  useEffect(() => { const timer = setTimeout(() => setDebounced(search), 300); return () => clearTimeout(timer); }, [search]);
  const page = Math.max(1, Number(params.get('page')) || 1);
  const sort = params.get('sort');
  const query: LibraryQuery = { q: debounced || undefined, category: params.get('category') || undefined,
    brand: params.get('brand') || undefined, season: params.get('season') || undefined, baseSize: params.get('baseSize') || undefined,
    hasImage: params.get('hasImage') || undefined, status: params.get('status') || undefined,
    sort: sort === 'code' || sort === 'created' ? sort : 'updated', page, pageSize: 24 };
  const library = useLibrary(query);
  const facets = useFacets();
  const rows = params.get('view') === 'list';
  const change = (key: string, value: string) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value && value !== 'all') next.set(key, value); else next.delete(key);
    if (key !== 'page' && key !== 'view') next.delete('page');
    return next;
  }, { replace: true });
  const active = ['brand','season','baseSize','hasImage','status'].filter((key) => params.has(key)).length;
  const hasConditions = active > 0 || params.has('category') || !!search;
  const reset = () => setParams(rows ? {view:'list'} : {}, {replace:true});
  const select = (key: string, label: string, options: {value:string;label:string}[], all='全部') => <FilterSelect label={label} value={params.get(key) || 'all'} options={[{value:'all',label:all}, ...options]} onChange={(v) => change(key,v)} />;
  const options = (items: string[]) => items.map((v) => ({value:v,label:v}));
  return <div>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><h1 className="text-[20px] font-semibold">全部款式</h1>
      <div className="flex gap-2"><Button variant="outline" onClick={() => setImporting(true)}><Upload />导入</Button><Button onClick={() => setCreating(true)}><Plus />新建款式</Button></div></div>
    <div className="archive-toolbar">
      <div className="archive-search"><Search /><Input aria-label="搜索款式" placeholder="搜索款号或名称" value={search} onChange={(e) => change('q',e.target.value)} /></div>
      <div className="w-32">{select('category','品类',options([...new Set([...CATEGORIES,...(facets.data?.categories || [])])]),'全部品类')}</div>
      <Button variant={filters || active ? 'secondary' : 'outline'} aria-expanded={filters} onClick={() => setFilters(!filters)}><Filter />筛选{active ? ` · ${active}` : ''}</Button>
      {hasConditions && <Button variant="ghost" size="sm" onClick={reset}>清除条件</Button>}
    </div>
    {filters && <section className="archive-filter-panel" aria-label="更多筛选"><div className="archive-filter-grid">
      {[['brand','品牌',facets.data?.brands || []],['season','季节',facets.data?.seasons || []],['baseSize','基码',facets.data?.baseSizes || []]].map(([key,label,items]) => <label key={String(key)}>{String(label)}{select(String(key),String(label),options(items as string[]))}</label>)}
      <label>资料状态{select('status','资料状态',STYLE_STATUSES.map((v) => ({value:v,label:STYLE_STATUS_LABELS[v]})),'使用中')}</label>
      <label>图片{select('hasImage','图片筛选',[{value:'yes',label:'已有图片'},{value:'no',label:'尚无图片'}])}</label>
    </div>{facets.error && <p className="mt-3 text-xs text-destructive">筛选项加载失败<Button variant="ghost" size="sm" onClick={() => facets.refetch()}>重试</Button></p>}</section>}
    <div className="archive-result-bar"><span aria-live="polite">{library.data ? `${library.data.total} 个款式` : '款式'} {library.isFetching && <Loader2 className="ml-2 inline size-3 animate-spin" />}</span>
      <div className="flex items-center gap-2"><FilterSelect label="排序" value={query.sort || 'updated'} className="w-28 border-0 bg-transparent text-xs" options={[{value:'updated',label:'最近更新'},{value:'created',label:'最近新增'},{value:'code',label:'款号排序'}]} onChange={(v) => change('sort',v)} />
        <Button size="icon" variant={rows ? 'ghost' : 'secondary'} aria-label="图片视图" aria-pressed={!rows} onClick={() => change('view','')}><Grid2X2 /></Button>
        <Button size="icon" variant={rows ? 'secondary' : 'ghost'} aria-label="列表视图" aria-pressed={rows} onClick={() => change('view','list')}><List /></Button></div></div>
    {library.error ? <div className="archive-empty"><p>{getApiErrorMessage(library.error,'暂时无法读取款式')}</p><Button variant="outline" onClick={() => library.refetch()}>重新加载</Button></div> :
      library.isLoading ? <div className="archive-empty"><Loader2 className="size-5 animate-spin" /></div> :
      !library.data?.items.length ? <div className="archive-empty"><p>{hasConditions ? '没有找到匹配的款式' : '还没有款式'}</p><Button variant="outline" onClick={() => hasConditions ? reset() : setCreating(true)}>{hasConditions ? '清除筛选' : '新建款式'}</Button></div> :
      rows ? <ul className="archive-list">{library.data.items.map((style) => <li key={style.id} className="archive-list-row">
        <Link state={{librarySearch:`?${params.toString()}`}} to={`/styles/${style.id}`} aria-label={`查看 ${style.code}`}>{style.coverUrl ? <Image src={style.coverUrl} alt={style.name} width={44} /> : <span className="block h-12 w-11 rounded bg-muted" />}</Link>
        <div className="min-w-0"><Link className="block truncate text-sm font-medium" state={{librarySearch:`?${params.toString()}`}} to={`/styles/${style.id}`}>{style.code}</Link><p className="mt-1 truncate text-xs text-muted-foreground">{style.name !== style.code ? style.name : ''}</p></div>
        <span className="archive-list-secondary truncate text-xs text-muted-foreground">{[style.brand,style.category].filter(Boolean).join(' · ')}</span>
        <span className="archive-list-secondary text-xs text-muted-foreground">{style.season}</span><span className="text-right text-xs text-muted-foreground">{style.assetCount} 份资料</span>
      </li>)}</ul> : <div className="archive-grid" data-ai-section-type="card-list">{library.data.items.map((style) => <StyleCard key={style.id} style={style} />)}</div>}
    {library.data && library.data.total>24 && <div className="mt-7 flex items-center justify-center gap-4"><Button variant="outline" size="sm" disabled={page===1 || library.isPlaceholderData} onClick={() => change('page',String(page-1))}><ChevronLeft />上一页</Button><span className="text-xs text-muted-foreground">{page} / {Math.ceil(library.data.total/24)}</span><Button variant="outline" size="sm" disabled={page*24>=library.data.total || library.isPlaceholderData} onClick={() => change('page',String(page+1))}>下一页<ChevronRight /></Button></div>}
    {creating && <StyleForm open onOpenChange={setCreating} onSaved={(style) => navigate(`/styles/${style.id}`)} />}
    {importing && <ImportDialog onClose={() => setImporting(false)} />}
  </div>;
};
export default LibraryPage;
