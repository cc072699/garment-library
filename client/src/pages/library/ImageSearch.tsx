import React, { useEffect, useState } from 'react';
import {
  ArrowRight, Camera, Check, ImagePlus, Loader2, Plus, Search, Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORIES, LIBRARY_PAGE_SIZE } from '@shared/api.interface';
import type {
  GarmentStyle, ImageAnalysisResponse, LibraryQuery,
} from '@shared/api.interface';
import {
  mergeTags, splitTagText,
} from '@shared/image-analysis';
import {
  useConfirmImageAnalysis, useImageAnalysis, useLibrary,
} from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Button } from '@client/src/components/ui/button';
import { Image } from '@client/src/components/ui/image';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@client/src/components/ui/select';
import { StyleCard } from './StyleCard';

type SearchState = Pick<LibraryQuery, 'category' | 'tags'>;

const ImageSearch: React.FC = () => {
  const analysis = useImageAnalysis();
  const confirm = useConfirmImageAnalysis();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [category, setCategory] = useState('all');
  const [tags, setTags] = useState('');
  const [tagDraft, setTagDraft] = useState('');
  const [search, setSearch] = useState<SearchState | null>(null);
  const results = useLibrary({
    ...search,
    matchMode: 'ranked',
    pageSize: LIBRARY_PAGE_SIZE,
  });
  const tagList: string[] = splitTagText(tags);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }
    const url: string = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const choose = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected: File | undefined = event.target.files?.[0];
    if (!selected) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) {
      toast.error('请选择 JPG、PNG 或 WebP 图片');
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      toast.error('识图验证请使用 10MB 以内的图片');
      return;
    }
    setFile(selected);
    setSearch(null);
    analysis.reset();
    confirm.reset();
    setCategory('all');
    setTags('');
    setTagDraft('');
  };

  const addTag = () => {
    if (!tagDraft.trim()) return;
    setTags(mergeTags(tags, tagDraft));
    setTagDraft('');
  };

  const removeTag = (tag: string) => {
    setTags(tagList.filter((value: string) => value !== tag).join(','));
  };

  const recognize = () => {
    if (!file) return;
    analysis.mutate(file, {
      onSuccess: (data: ImageAnalysisResponse) => {
        const result = data.analysis;
        setCategory(
          (CATEGORIES as readonly string[]).includes(result.category)
            ? result.category
            : 'all',
        );
        setTags(result.tags);
        if (data.cached) toast.success('已复用相同图片的识别结果，本次不重复消耗点数');
      },
      onError: (error) => toast.error(
        getApiErrorMessage(error, '识图调用失败，请稍后重试'),
      ),
    });
  };

  const findStyles = () => {
    const nextSearch: SearchState = {
      category: category === 'all' ? undefined : category,
      tags: tags || undefined,
    };
    if (!analysis.data || !file) {
      setSearch(nextSearch);
      return;
    }
    confirm.mutate({
      sourceSha256: analysis.data.sourceSha256,
      analysis: {
        ...analysis.data.analysis,
        category: category === 'all' ? analysis.data.analysis.category : category,
        tags,
      },
      durationMs: analysis.data.durationMs,
    }, {
      onSuccess: () => setSearch(nextSearch),
      onError: (error) => toast.error(
        getApiErrorMessage(error, '确认标签未保存，请重试'),
      ),
    });
  };

  const recognized = analysis.data?.analysis;
  const busy = analysis.isPending || confirm.isPending;

  return <div className="space-y-7">
    <div>
      <p className="mb-2 text-[10px] tracking-[.18em] text-muted-foreground">
        VISUAL DISCOVERY / 图片辅助找款
      </p>
      <h1 className="text-[29px] font-semibold tracking-tight">
        从一张图，找到可参考的款式。
      </h1>
      <p className="mt-2 text-xs leading-6 text-muted-foreground">
        AI 提取可观察的品类与结构标签，人工确认后再检索。系统会结合标签、品类和描述给出分层候选，是否适合复用仍由板师判断。
      </p>
    </div>

    <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
      <section className="space-y-4 rounded-md border border-border bg-white p-5">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">1</span>
          <h2 className="text-sm font-medium">上传客户参考图片</h2>
        </div>
        <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted">
          {previewUrl
            ? <Image src={previewUrl} alt="客户上传的服装检索参考图" sizes="(max-width:1024px) 100vw,340px" className="h-full w-full object-contain" />
            : <div className="text-center">
                <ImagePlus className="mx-auto mb-3 size-10 text-muted-foreground" strokeWidth={1} />
                <p className="text-xs text-muted-foreground">成衣照片 / 款式图</p>
              </div>}
        </div>
        <Label htmlFor="customer-reference" className="text-xs">
          选择参考图（JPG / PNG / WebP）
        </Label>
        <Input
          id="customer-reference"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={choose}
          disabled={busy}
          className="text-xs"
        />
        <p className="text-[10px] leading-5 text-muted-foreground">
          图片按内容哈希缓存识别结果，不会自动创建款式。单图不超过 10MB。
        </p>
        <Button className="w-full" disabled={!file || busy} onClick={recognize}>
          {analysis.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
          {analysis.isPending ? '正在识别图片特征…' : '识别服装特征'}
        </Button>
        {analysis.error && <p role="alert" className="rounded-lg bg-destructive/5 p-3 text-xs leading-5 text-destructive">
          {getApiErrorMessage(analysis.error, '识别未成功，可重新尝试或直接手动填写筛选条件。')}
        </p>}
      </section>

      <section className="space-y-5 rounded-md border border-border bg-white p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">2</span>
            <h2 className="text-sm font-medium">确认检索特征</h2>
          </div>
          {analysis.data && <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-medium text-primary">
            {analysis.data.cached ? '已复用缓存' : '本次识别已保存'}
          </span>}
        </div>

        {recognized
          ? <div className="rounded-md bg-muted p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Check className="size-4" />已提取参考特征，请核对后再搜索
              </div>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                {recognized.description || '图片中的部分特征无法判断，可手动补充。'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                {recognized.category && <span>品类：{recognized.category}</span>}
                {recognized.gender && recognized.gender !== '未分类' && <span>适用：{recognized.gender}</span>}
                {recognized.color && <span>可见主色：{recognized.color}</span>}
              </div>
            </div>
          : <div className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-md bg-muted text-center">
              <Camera className="size-7 text-muted-foreground" strokeWidth={1} />
              <p className="text-xs text-muted-foreground">识图结果会显示在这里，也可以直接手动填写条件。</p>
            </div>}

        <div className="space-y-2">
          <Label htmlFor="search-image-category" className="text-xs">品类</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id="search-image-category" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">不限品类 / 无法判断</SelectItem>
              {CATEGORIES.map((value: string) => <SelectItem value={value} key={value}>{value}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="search-image-tag" className="text-xs">结构标签（可增加、删除）</Label>
          {tagList.length > 0 && <div className="flex flex-wrap gap-2">
            {tagList.map((tag: string) => <button
              key={tag}
              type="button"
              className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs text-primary"
              aria-label={`删除标签 ${tag}`}
              onClick={() => removeTag(tag)}
            >
              {tag}<X className="size-3" />
            </button>)}
          </div>}
          <div className="flex gap-2">
            <Input
              id="search-image-tag"
              value={tagDraft}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) => setTagDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addTag();
                }
              }}
              placeholder="补充标签，例如 V领、短款、双排扣"
            />
            <Button type="button" variant="outline" size="icon" aria-label="增加标签" onClick={addTag}>
              <Plus />
            </Button>
          </div>
          <p className="text-[10px] leading-5 text-muted-foreground">
            标签精确重合优先；同品类、相近品类和描述相关作为补充召回，结果按规则相关分排序。
          </p>
        </div>

        {confirm.error && <p role="alert" className="rounded-lg bg-destructive/5 p-3 text-xs leading-5 text-destructive">
          {getApiErrorMessage(confirm.error, '确认标签未保存，请重试。')}
        </p>}
        <Button
          disabled={busy || (!tags.trim() && category === 'all')}
          onClick={findStyles}
        >
          {confirm.isPending ? <Loader2 className="animate-spin" /> : <Search />}
          确认并查找候选款式<ArrowRight />
        </Button>
        <div className="border-t border-border pt-4 text-[10px] leading-6 text-muted-foreground">
          当前版本采用“图片理解 → 标准化标签 → 人工确认 → 分层召回”。系统不会把成衣照片直接当作展开纸样进行比对。
        </div>
      </section>
    </div>

    {search && <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">
          候选款式 <span className="ml-2 text-xs font-normal text-muted-foreground">{results.data?.total ?? '—'} 款</span>
        </h2>
        <p className="text-[10px] text-muted-foreground">相关分用于候选排序；卡片说明品类、标签或描述的命中原因。</p>
      </div>
      {results.isFetching
        ? <div className="p-12 text-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 inline size-4 animate-spin" />正在查找…
          </div>
        : results.error
          ? <p className="rounded-md bg-white p-8 text-center text-sm text-destructive">
              {getApiErrorMessage(results.error, '检索失败，请重试')}
            </p>
          : results.data?.items.length
            ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {results.data.items.map((style: GarmentStyle) =>
                  <StyleCard key={style.id} style={style} showMatch />,
                )}
              </div>
            : <div className="rounded-md border border-dashed bg-white/50 p-12 text-center">
                <Search className="mx-auto mb-3 size-8 text-muted-foreground" />
                <h3 className="text-sm">没有找到可参考的款式</h3>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">系统已尝试标签、品类和描述匹配。可减少标签，或为历史图片补充 AI 标签。</p>
              </div>}
    </section>}
  </div>;
};

export default ImageSearch;
