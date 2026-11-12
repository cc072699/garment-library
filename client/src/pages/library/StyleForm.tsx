import React, { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORIES, GENDERS, STYLE_STATUSES, DATA_KINDS, DATA_KIND_LABELS } from '@shared/api.interface';
import type { GarmentStyle, StyleInput } from '@shared/api.interface';
import { analyzeImage, prepareUpload, useStyleMutations } from '@client/src/api/library';
import type { AssetInput, GarmentAsset, ImageAnalysis } from '@shared/api.interface';
import { imageStylePatch, imageAnalysisAdvice } from '@shared/image-analysis';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Textarea } from '@client/src/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@client/src/components/ui/dialog';
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@client/src/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@client/src/components/ui/select';

const schema = z.object({
  dataKind: z.enum(DATA_KINDS), importBatch: z.string().trim().max(120),
  code: z.string().trim().min(1, '请填写款号').max(120),
  name: z.string().trim().max(200),
  brand: z.string().max(120), garmentType: z.string().max(120), baseSize: z.string().max(40), silhouette: z.string().max(120), erpSource: z.string().max(120),
  category: z.string(), gender: z.string(), season: z.string().max(100),
  sizes: z.string().max(200), material: z.string().max(300), color: z.string().max(200),
  tags: z.string().max(2000), notes: z.string().max(10000), status: z.enum(STYLE_STATUSES),
});
type Values = z.infer<typeof schema>;
interface StyleFormProps { style?: GarmentStyle; open: boolean; onOpenChange: (value: boolean) => void; onSaved: (style: GarmentStyle) => void }

export const StyleForm: React.FC<StyleFormProps> = ({ style, open, onOpenChange, onSaved }) => {
  const mutations = useStyleMutations();
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [mode, setMode] = useState<'ai' | 'manual'>('ai');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [recognized, setRecognized] = useState(false);
  const [description, setDescription] = useState('');
  const [advice, setAdvice] = useState('');
  const analysisResult = useRef<ImageAnalysis | null>(null);
  const previousAi = useRef<Partial<StyleInput>>({});
  const created = useRef<GarmentStyle | null>(null);
  const attached = useRef<GarmentAsset | null>(null);
  const prepared = useRef<Awaited<ReturnType<typeof prepareUpload>> | null>(null);
  useEffect(() => {
    if (!image) { setPreview(''); return; }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: {
    dataKind: style?.dataKind || (style ? 'unclassified' : 'business'), importBatch: style?.importBatch || '',
    brand: style?.brand || '', garmentType: style?.garmentType || '', baseSize: style?.baseSize || '', silhouette: style?.silhouette || '', erpSource: style?.erpSource || '',
    code: style?.code || '', name: style?.name || '', category: style?.category || '其他',
    gender: style?.gender || '未分类', season: style?.season || '', sizes: style?.sizes || '',
    material: style?.material || '', color: style?.color || '', tags: style?.tags || '',
    notes: style?.notes || '', status: style?.status || 'draft',
  } });
  const busy = saving || analyzing || mutations.create.isPending || mutations.update.isPending;
  const recognize = async () => {
    if (!image) return;
    setAnalyzing(true);
    try {
      const { analysis } = await analyzeImage(image);
      const patch = imageStylePatch(analysis, form.getValues(), previousAi.current);
      for (const key of ['name', 'category', 'gender', 'color', 'tags', 'garmentType', 'silhouette'] as const) {
        if (patch[key]) form.setValue(key, patch[key], { shouldValidate: true });
      }
      previousAi.current = { ...previousAi.current, ...patch };
      analysisResult.current = analysis;
      setAdvice(imageAnalysisAdvice(analysis));
      setDescription(analysis.description);
      setRecognized(true);
      toast.success('已提取图片字段，请核对后创建；已填写的字段保留');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '识别失败，可以重试或切换人工填写'));
    } finally { setAnalyzing(false); }
  };
  const submit = form.handleSubmit(async (data: Values) => {
    if (image && mode === 'ai' && !recognized) {
      toast.error('请先点击 AI 提取字段，或切换人工填写'); return;
    }
    const body: StyleInput = {
      dataKind: data.dataKind, importBatch: data.importBatch,
      brand: data.brand, garmentType: data.garmentType, baseSize: data.baseSize, silhouette: data.silhouette, erpSource: data.erpSource,
      code: data.code, name: data.name || data.code, category: data.category, gender: data.gender,
      season: data.season, sizes: data.sizes, material: data.material, color: data.color,
      tags: data.tags, notes: data.notes, status: data.status,
    };
    setSaving(true);
    try {
      // Retain successful steps when a later image operation fails, so retry does not create another style.
      const saved = style ? await mutations.update.mutateAsync({ id: style.id, body })
        : created.current ? await mutations.update.mutateAsync({ id: created.current.id, body })
          : await mutations.create.mutateAsync(body);
      if (!style) created.current = saved;
      if (!style && image) {
        prepared.current ||= await prepareUpload(image);
        const analysis = { ...analysisResult.current, category: data.category, gender: data.gender, color: data.color,
          tags: data.tags, description };
        const input: AssetInput = { ...prepared.current, name: image.name, kind: 'garment',
          storage: 'app', driveUrl: '', version: 'V1', notes: advice, aiAnalysis: analysis,
          analysisSource: mode, syncStyleFields: false };
        attached.current ||= await mutations.attach.mutateAsync({ id: saved.id, body: input });
        await mutations.reviewAi.mutateAsync({ id: saved.id, assetId: attached.current.id,
          body: { ...analysis, action: 'confirm', analysisSource: mode, syncStyleFields: false } });
        await mutations.cover.mutateAsync({ id: saved.id, assetId: attached.current.id });
      }
      toast.success(style ? '款式信息已更新' : image ? '款式和图片已保存，确认字段已加入检索' : '款式已创建');
      onSaved(saved); onOpenChange(false);
    } catch (error) { toast.error(getApiErrorMessage(error, created.current
      ? '款式已建立，图片保存尚未完成。请重试，将继续当前档案，不会重复建档'
      : '保存失败，请检查网络后重试')); }
    finally { setSaving(false); }
  });
  const textFields: { name: 'code' | 'name' | 'season' | 'sizes' | 'material' | 'color' | 'brand' | 'garmentType' | 'baseSize' | 'silhouette' | 'erpSource'; label: string; placeholder: string }[] = [
    { name: 'code', label: '款号', placeholder: '例如 B0294' },
    { name: 'brand', label: '品牌', placeholder: '与 ERP 保持一致' },
    { name: 'garmentType', label: '服装类型', placeholder: '例如 长袖、短袖、吊带' },
    { name: 'baseSize', label: '基码', placeholder: '例如 M' },
    { name: 'silhouette', label: '廓形', placeholder: '例如 合体、宽松' },
    { name: 'erpSource', label: '资料来源', placeholder: '例如 客户 ERP' },
    { name: 'name', label: '款式名称', placeholder: '例如 V领短款背心' },
    { name: 'season', label: '季节 / 系列', placeholder: '例如 2026 秋冬' },
    { name: 'sizes', label: '尺码范围', placeholder: '例如 S、M、L' },
    { name: 'material', label: '面料材质', placeholder: '填写实际材质，不清楚可留空' },
    { name: 'color', label: '颜色', placeholder: '例如 米白、藏青' },
  ];
  return <Dialog open={open} onOpenChange={(v: boolean) => { if (!busy) onOpenChange(v); }}>
    <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-lg">
      <DialogHeader><DialogTitle className="text-xl">{style ? '编辑款式资料' : '新建服装款式'}</DialogTitle>
        <DialogDescription>同一款号建立一个档案。</DialogDescription></DialogHeader>
      <Form {...form}><form onSubmit={submit} className="space-y-5 py-2">
        {!style && <section className="space-y-3 rounded-md border bg-primary/[0.025] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium">款式图片（可选）</p>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant={mode === 'ai' ? 'default' : 'outline'}
                disabled={busy || !!created.current} onClick={() => setMode('ai')}>AI 提取字段</Button>
              <Button type="button" size="sm" variant={mode === 'manual' ? 'default' : 'outline'}
                disabled={busy || !!created.current} onClick={() => setMode('manual')}>人工填写</Button>
            </div>
          </div>
          <Input type="file" accept=".jpg,.jpeg,.png,.webp" aria-label="选择款式图片"
            disabled={busy || !!created.current} onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              if (!/\.(jpg|jpeg|png|webp)$/iu.test(file.name) || file.size > 10 * 1024 * 1024) {
                toast.error('请选择不超过 10MB 的 JPG、PNG 或 WebP 图片'); return;
              }
              setImage(file); setRecognized(false); setDescription(''); setAdvice('');
              analysisResult.current = null; prepared.current = null;
            }} />
          {image && <div className="flex items-center gap-4">
            <img src={preview} alt="待建档款式" className="h-28 w-24 rounded border object-contain" />
            <div className="min-w-0 space-y-2"><p className="break-all text-xs">{image.name}</p>
              {mode === 'ai' && <Button type="button" size="sm" disabled={busy || !!created.current}
                onClick={() => void recognize()}>{analyzing ? <Loader2 className="animate-spin" /> : <Sparkles />}
                {analyzing ? '正在识别' : recognized ? '重新提取' : 'AI 提取并填入字段'}</Button>}
              <Button type="button" size="sm" variant="ghost" disabled={busy || !!created.current}
                onClick={() => { setImage(null); setRecognized(false); setDescription(''); }}>移除图片</Button>
            </div>
          </div>}
          <p className="text-xs leading-5 text-muted-foreground">AI 提取款式名称、品类、类型、廓形、配色及结构标签。核对后创建即可保存；款号、品牌、实测尺寸及真实面料成分请人工填写。</p>
        </section>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {textFields.filter((item) => ['code','name','brand','season','baseSize'].includes(item.name)).map((item) => <FormField key={item.name} control={form.control} name={item.name} render={({ field }) =>
            <FormItem><FormLabel>{item.label}{item.name==='code' && <span aria-hidden="true" className="ml-1 text-primary">*</span>}</FormLabel>
              <FormControl><Input {...field} placeholder={item.placeholder} /></FormControl><FormMessage /></FormItem>} />)}
          <FormField control={form.control} name="category" render={({ field }) => <FormItem><FormLabel>服装品类</FormLabel>
            <Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl>
              <SelectContent>{[...new Set([...CATEGORIES,...(field.value ? [field.value] : [])])].map((v: string) => <SelectItem value={v} key={v}>{v}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} />
        </div>
        {!style && image && <section className="grid gap-4 rounded-md border p-4 sm:grid-cols-2">
          <FormField control={form.control} name="gender" render={({ field }) => <FormItem><FormLabel>适用分类</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
          <FormField control={form.control} name="color" render={({ field }) => <FormItem><FormLabel>主色</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
          <FormField control={form.control} name="tags" render={({ field }) => <FormItem className="sm:col-span-2"><FormLabel>图片标签</FormLabel><FormControl><Input {...field} placeholder="例如 短袖、翻领、纯色" /></FormControl><FormMessage /></FormItem>} />
          <label className="grid gap-2 text-sm sm:col-span-2">图片描述<Textarea value={description} maxLength={500} rows={2}
            onChange={(event) => setDescription(event.target.value)} /></label>
          {advice && <label className="grid gap-2 text-sm sm:col-span-2">AI 建议与待核事项
            <Textarea value={advice} maxLength={2000} rows={3} onChange={(event) => setAdvice(event.target.value)} />
            <span className="text-xs text-muted-foreground">随图片备注保存，未作为真实面料成分或正式季节自动填写。</span>
          </label>}
        </section>}
        <details open={recognized || undefined} className="rounded-md border px-4 py-3"><summary className="cursor-pointer text-xs text-muted-foreground">更多信息</summary><div className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">{textFields.filter((item) => !['code','name','brand','season','baseSize',...(!style && image ? ['color'] : [])].includes(item.name)).map((item) => <FormField key={item.name} control={form.control} name={item.name} render={({field}) => <FormItem><FormLabel>{item.label}</FormLabel><FormControl><Input {...field} placeholder={item.placeholder} /></FormControl><FormMessage /></FormItem>} />)}
          {(!!style || !image) && <FormField control={form.control} name="gender" render={({field}) => <FormItem><FormLabel>适用分类</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl><SelectContent>{GENDERS.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></FormItem>} />}</div>
        <div className="grid gap-4 sm:grid-cols-2"><FormField control={form.control} name="dataKind" render={({field})=><FormItem><FormLabel>数据性质</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>{DATA_KINDS.map((value)=><SelectItem key={value} value={value}>{DATA_KIND_LABELS[value]}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} /><FormField control={form.control} name="importBatch" render={({field})=><FormItem><FormLabel>导入批次</FormLabel><FormControl><Input {...field} placeholder="可留空，用于集中管理同批资料" /></FormControl><FormMessage /></FormItem>} /></div>
        {(!!style || !image) && <FormField control={form.control} name="tags" render={({ field }) => <FormItem><FormLabel>款式细节标签</FormLabel>
          <FormControl><Input {...field} placeholder="例如 无袖，V领，短款，双排扣" /></FormControl><FormMessage /></FormItem>} />}
        <FormField control={form.control} name="notes" render={({ field }) => <FormItem><FormLabel>备注 / 工艺说明</FormLabel>
          <FormControl><Textarea {...field} rows={3} placeholder="记录版型特点、使用要求及待确认信息" /></FormControl><FormMessage /></FormItem>} />
        <FormField control={form.control} name="status" render={({ field }) => <FormItem><FormLabel>档案状态</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl>
            <SelectContent>{STYLE_STATUSES.filter((v) => v !== 'ready' || style?.status === 'ready').map((v) => <SelectItem key={v} value={v}>{v==='archived'?'已归档':v==='ready'?'使用中（已就绪）':'使用中'}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} />
        </div></details>
        <div className="flex flex-wrap justify-end gap-3 border-t pt-4"><Button variant="outline" type="button" disabled={busy} onClick={() => onOpenChange(false)}>取消</Button>
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{style ? '保存修改' : '创建档案'}</Button></div>
      </form></Form>
    </DialogContent>
  </Dialog>;
};
