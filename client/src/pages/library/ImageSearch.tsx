import React, { useEffect, useState } from 'react';
import { Camera, Check, ImagePlus, Loader2, Search, Sparkles, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORIES } from '@shared/api.interface';
import type { GarmentStyle, ImageAnalysis } from '@shared/api.interface';
import { useImageAnalysis, useLibrary } from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Button } from '@client/src/components/ui/button';
import { Image } from '@client/src/components/ui/image';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@client/src/components/ui/select';
import { StyleCard } from './StyleCard';

const ImageSearch: React.FC = () => {
  const analysis = useImageAnalysis();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [category, setCategory] = useState('all');
  const [tags, setTags] = useState('');
  const [search, setSearch] = useState<{ q?: string; category?: string } | null>(null);
  const results = useLibrary({ ...search, pageSize: 24 });
  useEffect(() => {
    if (!file) { setPreviewUrl(''); return; }
    const url: string = URL.createObjectURL(file); setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const choose = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected: File | undefined = e.target.files?.[0];
    if (!selected) return;
    if (!['image/jpeg','image/png','image/webp'].includes(selected.type)) { toast.error('请选择 JPG、PNG 或 WebP 图片'); return; }
    if (selected.size>10*1024*1024) { toast.error('识图验证请使用 10MB 以内的图片'); return; }
    setFile(selected); setSearch(null); analysis.reset(); setCategory('all'); setTags('');
  };
  const recognize = () => {
    if (!file) return;
    analysis.mutate(file, {
      onSuccess: (data: ImageAnalysis) => {
        setCategory((CATEGORIES as readonly string[]).includes(data.category) ? data.category : 'all');
        setTags(data.tags);
      },
      onError: (error) => toast.error(getApiErrorMessage(error, '识图调用失败，请稍后重试')),
    });
  };
  return <div className="space-y-7"><div><p className="mb-2 text-[10px] tracking-[.18em] text-muted-foreground">VISUAL DISCOVERY / 图片辅助找款</p>
    <h1 className="text-[29px] font-semibold tracking-tight">从一张图，找到可参考的款式。</h1><p className="mt-2 text-xs leading-6 text-muted-foreground">先识别可观察特征，再由你确认筛选条件。候选款式是否适合复用，交由板师判断。</p></div>
    <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
      <section className="space-y-4 rounded-md border border-border bg-white p-5"><div className="flex items-center gap-2"><span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">1</span><h2 className="text-sm font-medium">上传客户参考图片</h2></div>
        <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted">{previewUrl ? <Image src={previewUrl} alt="客户上传的服装检索参考图" sizes="(max-width:1024px) 100vw,340px" className="h-full w-full object-contain" /> : <div className="text-center"><ImagePlus className="mx-auto mb-3 size-10 text-muted-foreground" strokeWidth={1} /><p className="text-xs text-muted-foreground">成衣照片 / 款式图</p></div>}</div>
        <Label htmlFor="customer-reference" className="text-xs">选择参考图（JPG / PNG / WebP）</Label><Input id="customer-reference" type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} disabled={analysis.isPending} className="text-xs" />
        <p className="text-[10px] leading-5 text-muted-foreground">图片只用于本次识别，不会自动创建款式或保存到资料库。单图 ≤10MB。</p>
        <Button className="w-full" disabled={!file || analysis.isPending} onClick={recognize}>{analysis.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}{analysis.isPending ? '正在识别图片特征…' : '识别服装特征'}</Button>
        {analysis.error && <p role="alert" className="rounded-lg bg-destructive/5 p-3 text-xs leading-5 text-destructive">{getApiErrorMessage(analysis.error, '识别未成功，可重新尝试或直接手动填写筛选条件。')}</p>}
      </section>
      <section className="space-y-5 rounded-md border border-border bg-white p-6"><div className="flex items-center gap-2"><span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">2</span><h2 className="text-sm font-medium">确认检索特征</h2></div>
        {analysis.data ? <div className="rounded-md bg-muted p-4"><div className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Check className="size-4" />已提取参考特征，请核对后再搜索</div><p className="mt-2 text-xs leading-6 text-muted-foreground">{analysis.data.description || '图片中的部分特征无法判断，可手动补充。'}</p>{analysis.data.color && <p className="mt-2 text-[11px] text-muted-foreground">可见主色：{analysis.data.color}（不作为纸样适配依据）</p>}</div> :
          <div className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-md bg-muted text-center"><Camera className="size-7 text-muted-foreground" strokeWidth={1} /><p className="text-xs text-muted-foreground">识图结果会显示在这里，也可以直接手动填写条件。</p></div>}
        <div className="space-y-2"><Label htmlFor="search-image-category" className="text-xs">品类</Label><Select value={category} onValueChange={setCategory}><SelectTrigger id="search-image-category" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">不限品类 / 无法判断</SelectItem>{CATEGORIES.map((v: string) => <SelectItem value={v} key={v}>{v}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label htmlFor="search-image-tags" className="text-xs">结构标签或关键词（可修改）</Label><Input id="search-image-tags" value={tags} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTags(e.target.value)} placeholder="例如 无袖，V领，短款，双排扣" /><p className="text-[10px] leading-5 text-muted-foreground">关键词按任一匹配召回；品类作为筛选条件。未识别的特征保持为空。</p></div>
        <Button disabled={analysis.isPending || (!tags.trim() && category==='all')} onClick={() => setSearch({ q: tags.trim() || undefined, category: category==='all' ? undefined : category })}><Search />查找候选款式<ArrowRight /></Button>
        <div className="border-t border-border pt-4 text-[10px] leading-6 text-muted-foreground">当前 MVP 采用“图片理解 → 标签与品类筛选”。尚未启用图片向量相似度排序，也不会把成衣照片直接当作展开纸样进行比对。</div>
      </section>
    </div>
    {search && <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-sm font-semibold">候选款式 <span className="ml-2 text-xs font-normal text-muted-foreground">{results.data?.total ?? '—'} 款</span></h2><p className="text-[10px] text-muted-foreground">按最近更新展示，最多显示24款；请查看图片和纸样后确认。</p></div>
      {results.isFetching ? <div className="p-12 text-center text-sm text-muted-foreground"><Loader2 className="mr-2 inline size-4 animate-spin" />正在查找…</div> : results.error ? <p className="rounded-md bg-white p-8 text-center text-sm text-destructive">{getApiErrorMessage(results.error, '检索失败，请重试')}</p> : results.data?.items.length ?
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{results.data.items.map((style: GarmentStyle) => <StyleCard key={style.id} style={style} />)}</div> :
        <div className="rounded-md border border-dashed bg-white/50 p-12 text-center"><Search className="mx-auto mb-3 size-8 text-muted-foreground" /><h3 className="text-sm">没有找到符合当前特征的款式</h3><p className="mt-2 text-xs leading-6 text-muted-foreground">可减少关键词、放宽品类，或补充历史款式的图片和标签。</p></div>}
    </section>}
  </div>;
};
export default ImageSearch;
