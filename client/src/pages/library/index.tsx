import React, { useDeferredValue, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Images, Loader2, Plus, RotateCcw, Search } from 'lucide-react';
import { CATEGORIES, STYLE_STATUSES, STYLE_STATUS_LABELS } from '@shared/api.interface';
import type { GarmentStyle, LibraryQuery } from '@shared/api.interface';
import { useLibrary } from '@client/src/api/library';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@client/src/components/ui/select';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { StyleForm } from './StyleForm';
import { StyleCard } from './StyleCard';

const LibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const [q,setQ] = useState('');
  const deferred = useDeferredValue(q);
  const [category,setCategory] = useState('all');
  const [status,setStatus] = useState('all');
  const [images,setImages] = useState('all');
  const [missing,setMissing] = useState(false);
  const [brand,setBrand] = useState('');
  const [season,setSeason] = useState('');
  const [baseSize,setBaseSize] = useState('');
  const [page,setPage] = useState(1);
  const [creating,setCreating] = useState(false);
  const query: LibraryQuery = { q: deferred || undefined, category: category==='all' ? undefined : category,
    status: status==='all' ? undefined : status, hasImage: images==='all' ? undefined : images,
    brand: useDeferredValue(brand) || undefined, season: useDeferredValue(season) || undefined,
    baseSize: useDeferredValue(baseSize) || undefined, completeness: missing ? 'missing' : undefined, page,pageSize:24 };
  const library = useLibrary(query);
  const reset = () => { setQ('');setCategory('all');setStatus('all');setImages('all');setBrand('');setSeason('');setBaseSize('');setMissing(false);setPage(1); };
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-semibold">版型资料库</h1><p className="mt-1 text-xs text-muted-foreground">按 ERP 款号统一管理实拍图、PRJ 样板与配套资料</p></div><Button onClick={() => setCreating(true)}><Plus />新增款式</Button></div>
    <section className="space-y-3 rounded-md border bg-white p-4">
      <div className="flex flex-wrap gap-3"><div className="relative min-w-52 flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input aria-label="搜索款号或资料" className="pl-9" placeholder="搜索款号、名称、品牌、标签…" value={q} onChange={(e) => {setQ(e.target.value);setPage(1);}} /></div>
        <Select value={category} onValueChange={(v) => {setCategory(v);setPage(1);}}><SelectTrigger className="w-36" aria-label="品类筛选"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">全部品类</SelectItem>{CATEGORIES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select>
        <Select value={status} onValueChange={(v) => {setStatus(v);setPage(1);}}><SelectTrigger className="w-36" aria-label="状态筛选"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">全部资料状态</SelectItem>{STYLE_STATUSES.map((v) => <SelectItem key={v} value={v}>{STYLE_STATUS_LABELS[v]}</SelectItem>)}</SelectContent></Select>
        <Button variant="outline" onClick={reset}><RotateCcw />重置</Button></div>
      <div className="flex flex-wrap items-center gap-3 border-t pt-3">
        {[{label:'品牌',value:brand,set:setBrand},{label:'季节',value:season,set:setSeason},{label:'基码',value:baseSize,set:setBaseSize}].map((f) => <Input key={f.label} aria-label={`${f.label}筛选`} placeholder={f.label} className="w-32" value={f.value} onChange={(e) => {f.set(e.target.value);setPage(1);}} />)}
        <Select value={images} onValueChange={(v) => {setImages(v);setPage(1);}}><SelectTrigger className="w-40" aria-label="图片筛选"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">全部图片状态</SelectItem><SelectItem value="yes">已上传图片</SelectItem><SelectItem value="no">缺少图片</SelectItem></SelectContent></Select>
        <Button variant={missing ? 'secondary' : 'ghost'} aria-pressed={missing} onClick={() => {setMissing(!missing);setPage(1);}}>仅看缺少 PRJ / 预览图</Button>
      </div>
    </section>
    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>共 <strong className="text-foreground">{library.data?.total ?? '—'}</strong> 个版型</span><span>按最近更新排序</span></div>
    {library.isLoading ? <div className="flex h-64 items-center justify-center gap-2 text-muted-foreground"><Loader2 className="size-5 animate-spin" />正在读取资料…</div> : library.error ?
      <div className="rounded-md border bg-white p-10 text-center"><p className="text-sm text-destructive">{getApiErrorMessage(library.error,'读取失败')}</p><Button variant="outline" className="mt-4" onClick={() => library.refetch()}>重试</Button></div> : library.data?.items.length ?
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6" data-ai-section-type="card-list">{library.data.items.map((style: GarmentStyle) => <StyleCard key={style.id} style={style} />)}</div> :
      <div className="rounded-md border bg-white py-20 text-center"><Images className="mx-auto mb-4 size-8 text-muted-foreground" /><p className="text-sm">没有符合条件的款式</p><p className="mt-2 text-xs text-muted-foreground">可新增款式，或调整筛选条件。</p><Button variant="outline" className="mt-5" onClick={() => setCreating(true)}>新增款式</Button></div>}
    {library.data && library.data.total>24 && <div className="flex items-center justify-center gap-4"><Button variant="outline" size="sm" disabled={page===1} onClick={() => setPage(page-1)}><ChevronLeft />上一页</Button><span className="text-xs">{page} / {Math.ceil(library.data.total/24)}</span><Button variant="outline" size="sm" disabled={page*24>=library.data.total} onClick={() => setPage(page+1)}>下一页<ChevronRight /></Button></div>}
    {creating && <StyleForm open={creating} onOpenChange={setCreating} onSaved={(style) => navigate(`/styles/${style.id}`)} />}
  </div>;
};
export default LibraryPage;
