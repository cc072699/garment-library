import React, { useDeferredValue, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, ChevronLeft, ChevronRight, Images, Layers3, Loader2, Plus, RotateCcw, Search, Scissors, SlidersHorizontal } from 'lucide-react';
import { CATEGORIES, GENDERS, STYLE_STATUSES, STYLE_STATUS_LABELS } from '@shared/api.interface';
import type { GarmentStyle, LibraryQuery } from '@shared/api.interface';
import { useLibrary, useStats } from '@client/src/api/library';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@client/src/components/ui/select';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { StyleForm } from './StyleForm';
import { StyleCard } from './StyleCard';

const LibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const deferred = useDeferredValue(q);
  const [category, setCategory] = useState('all');
  const [gender, setGender] = useState('all');
  const [status, setStatus] = useState('all');
  const [images, setImages] = useState('all');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const query: LibraryQuery = { q: deferred || undefined, category: category==='all' ? undefined : category,
    gender: gender==='all' ? undefined : gender, status: status==='all' ? undefined : status,
    hasImage: images==='all' ? undefined : images, page, pageSize: 24 };
  const library = useLibrary(query);
  const stats = useStats();
  const reset = () => { setQ(''); setCategory('all'); setGender('all'); setStatus('all'); setImages('all'); setPage(1); };
  return <div className="space-y-7">
    <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="mb-2 text-[10px] font-medium tracking-[.18em] text-[#919d83]">STYLE ARCHIVE / 款式档案</p>
      <h1 className="text-2xl font-semibold tracking-tight lg:text-[29px]">每一份灵感，都有迹可循。</h1><p className="mt-2 text-xs leading-6 text-[#8c9684]">把服装图片、纸样与工艺资料放在同一个款式下，下一次找款更轻松。</p></div>
      <Button onClick={() => setCreating(true)} className="rounded-lg"><Plus />新建款式</Button></div>
    <section className="grid grid-cols-1 overflow-hidden rounded-xl border border-[#dce4d4] bg-[#eef2e7] md:grid-cols-[1.3fr_1fr]">
      <div className="p-6 lg:px-7"><div className="mb-3 flex items-center gap-2 text-[10px] tracking-[.1em] text-[#6c8057]"><Camera className="size-3.5" />VISUAL DISCOVERY</div>
        <h2 className="text-lg font-medium text-[#3a4f32]">客户发来一张图，从这里找参考款。</h2><p className="mt-2 max-w-lg text-xs leading-6 text-[#839174]">上传成衣照片或款式图，识别可见特征，再从资料库筛选候选款式。</p>
        <Button asChild variant="outline" size="sm" className="mt-4 border-[#bfccae] bg-white/60 text-[#5e7847]"><Link to="/image-search">图片辅助找款<ArrowRight /></Link></Button>
      </div><div className="grid grid-cols-3 items-center gap-3 border-t border-[#dce4d4] px-5 py-6 md:border-l md:border-t-0" data-ai-section-type="card-stat">
        {[{ label: '款式档案', value: stats.data?.styles, icon: Layers3 }, { label: '服装图片', value: stats.data?.images, icon: Images }, { label: '纸样文件', value: stats.data?.patterns, icon: Scissors }].map((s) =>
          <div key={s.label} className="text-center"><s.icon className="mx-auto mb-3 size-4 text-[#95a77d]" strokeWidth={1.5} /><div className="font-mono text-[27px] text-[#3e5433]">{s.value ?? '—'}</div><div className="mt-2 text-[10px] text-[#8a9879]">{s.label}</div></div>)}
      </div>
    </section>
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-sm font-semibold">款式资料库 <span className="ml-2 text-xs font-normal text-[#9ca68f]">{library.data?.total ?? '—'} 款</span></h2>
        <span className="flex items-center gap-1.5 text-[10px] text-[#a4ac9c]"><SlidersHorizontal className="size-3" />按最近更新排序</span></div>
      <div className="rounded-xl border border-[#e2e7dc] bg-white p-4"><div className="flex flex-wrap gap-3">
        <div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-2.5 size-4 text-[#a1ac95]" /><Input aria-label="搜索款号、名称或细节标签" className="bg-[#fafbf7] pl-9 text-xs" placeholder="搜索款号、名称、标签、材质…" value={q} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setQ(e.target.value); setPage(1); }} /></div>
        <Select value={gender} onValueChange={(v: string) => { setGender(v); setPage(1); }}><SelectTrigger aria-label="筛选适用分类" className="w-32 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">全部分类</SelectItem>{GENDERS.map((v: string) => <SelectItem value={v} key={v}>{v}</SelectItem>)}</SelectContent></Select>
        <Select value={status} onValueChange={(v: string) => { setStatus(v); setPage(1); }}><SelectTrigger aria-label="筛选资料状态" className="w-36 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">全部资料状态</SelectItem>{STYLE_STATUSES.map((v) => <SelectItem value={v} key={v}>{STYLE_STATUS_LABELS[v]}</SelectItem>)}</SelectContent></Select>
        <Select value={images} onValueChange={(v: string) => { setImages(v); setPage(1); }}><SelectTrigger aria-label="筛选图片完整度" className="w-32 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">全部图片状态</SelectItem><SelectItem value="yes">已有封面图</SelectItem><SelectItem value="no">待补充图片</SelectItem></SelectContent></Select>
        <Button variant="ghost" size="icon" aria-label="重置所有筛选" onClick={reset}><RotateCcw className="text-[#8c9d7c]" /></Button>
      </div><div className="mt-4 flex flex-wrap gap-2 border-t border-[#f0f2eb] pt-4">
        {['all', ...CATEGORIES].map((v: string) => <Button key={v} size="sm" variant={category===v ? 'default' : 'ghost'} aria-pressed={category===v}
          className={`rounded-full text-[11px] ${category===v ? '' : 'text-[#8b9781]'}`} onClick={() => { setCategory(v); setPage(1); }}>{v==='all' ? '全部品类' : v}</Button>)}
      </div></div>
      {library.isLoading ? <div className="flex h-64 items-center justify-center gap-3 text-sm text-muted-foreground"><Loader2 className="size-5 animate-spin" />正在读取款式资料…</div> : library.error ?
        <div className="rounded-xl border bg-white p-8 text-center"><p className="text-sm text-destructive">{getApiErrorMessage(library.error, '资料读取失败')}</p><Button variant="outline" className="mt-4" onClick={() => library.refetch()}>重新读取</Button></div> :
        library.data?.items.length ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" data-ai-section-type="card-list">
          {library.data.items.map((style: GarmentStyle) => <StyleCard key={style.id} style={style} />)}
        </div> : <div className="rounded-xl border border-dashed border-[#d7e0cc] bg-white/50 px-6 py-16 text-center"><Images className="mx-auto mb-4 size-10 text-[#bac9a8]" strokeWidth={1} />
          <h3 className="text-base font-medium">{stats.data?.styles ? '没有找到符合条件的款式' : '从第一款服装开始建档'}</h3>
          <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-[#95a087]">{stats.data?.styles ? '尝试更少的关键词或放宽筛选条件。' : '先新建款式，再添加成衣图、款式图、纸样和工艺文件。所有资料都会保存在同一份款式档案中。'}</p>
          <Button variant="outline" className="mt-5" onClick={() => stats.data?.styles ? reset() : setCreating(true)}>{stats.data?.styles ? '清空筛选条件' : '新建第一款'}</Button>
        </div>}
      {library.data && library.data.total>24 && <div className="flex items-center justify-center gap-4 pt-3"><Button size="sm" variant="outline" disabled={page===1} onClick={() => setPage((v: number) => v-1)}><ChevronLeft />上一页</Button><span className="text-xs text-muted-foreground">{page} / {Math.ceil(library.data.total/24)}</span><Button size="sm" variant="outline" disabled={page*24>=library.data.total} onClick={() => setPage((v: number) => v+1)}>下一页<ChevronRight /></Button></div>}
    </section>
    {creating && <StyleForm open={creating} onOpenChange={setCreating} onSaved={(style: GarmentStyle) => navigate(`/styles/${style.id}`)} />}
  </div>;
};
export default LibraryPage;
