import React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORIES, GENDERS, STYLE_STATUSES, DATA_KINDS, DATA_KIND_LABELS } from '@shared/api.interface';
import type { GarmentStyle, StyleInput } from '@shared/api.interface';
import { useStyleMutations } from '@client/src/api/library';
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
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: {
    dataKind: style?.dataKind || (style ? 'unclassified' : 'business'), importBatch: style?.importBatch || '',
    brand: style?.brand || '', garmentType: style?.garmentType || '', baseSize: style?.baseSize || '', silhouette: style?.silhouette || '', erpSource: style?.erpSource || '',
    code: style?.code || '', name: style?.name || '', category: style?.category || '其他',
    gender: style?.gender || '未分类', season: style?.season || '', sizes: style?.sizes || '',
    material: style?.material || '', color: style?.color || '', tags: style?.tags || '',
    notes: style?.notes || '', status: style?.status || 'draft',
  } });
  const busy = mutations.create.isPending || mutations.update.isPending;
  const submit = form.handleSubmit(async (data: Values) => {
    const body: StyleInput = {
      dataKind: data.dataKind, importBatch: data.importBatch,
      brand: data.brand, garmentType: data.garmentType, baseSize: data.baseSize, silhouette: data.silhouette, erpSource: data.erpSource,
      code: data.code, name: data.name || data.code, category: data.category, gender: data.gender,
      season: data.season, sizes: data.sizes, material: data.material, color: data.color,
      tags: data.tags, notes: data.notes, status: data.status,
    };
    try {
      const saved = style ? await mutations.update.mutateAsync({ id: style.id, body }) : await mutations.create.mutateAsync(body);
      toast.success(style ? '款式信息已更新' : '款式已创建，可以继续添加图片和资料');
      onSaved(saved); onOpenChange(false);
    } catch (error) { toast.error(getApiErrorMessage(error, '保存失败，请检查网络后重试')); }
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {textFields.filter((item) => ['code','name','brand','season','baseSize'].includes(item.name)).map((item) => <FormField key={item.name} control={form.control} name={item.name} render={({ field }) =>
            <FormItem><FormLabel>{item.label}{item.name==='code' && <span aria-hidden="true" className="ml-1 text-primary">*</span>}</FormLabel>
              <FormControl><Input {...field} placeholder={item.placeholder} /></FormControl><FormMessage /></FormItem>} />)}
          <FormField control={form.control} name="category" render={({ field }) => <FormItem><FormLabel>服装品类</FormLabel>
            <Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl>
              <SelectContent>{[...new Set([...CATEGORIES,...(style?.category ? [style.category] : [])])].map((v: string) => <SelectItem value={v} key={v}>{v}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} />
        </div>
        <details className="rounded-md border px-4 py-3"><summary className="cursor-pointer text-xs text-muted-foreground">更多信息</summary><div className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">{textFields.filter((item) => !['code','name','brand','season','baseSize'].includes(item.name)).map((item) => <FormField key={item.name} control={form.control} name={item.name} render={({field}) => <FormItem><FormLabel>{item.label}</FormLabel><FormControl><Input {...field} placeholder={item.placeholder} /></FormControl><FormMessage /></FormItem>} />)}
          <FormField control={form.control} name="gender" render={({field}) => <FormItem><FormLabel>适用分类</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl><SelectContent>{GENDERS.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></FormItem>} /></div>
        <div className="grid gap-4 sm:grid-cols-2"><FormField control={form.control} name="dataKind" render={({field})=><FormItem><FormLabel>数据性质</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>{DATA_KINDS.map((value)=><SelectItem key={value} value={value}>{DATA_KIND_LABELS[value]}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} /><FormField control={form.control} name="importBatch" render={({field})=><FormItem><FormLabel>导入批次</FormLabel><FormControl><Input {...field} placeholder="可留空，用于集中管理同批资料" /></FormControl><FormMessage /></FormItem>} /></div>
        <FormField control={form.control} name="tags" render={({ field }) => <FormItem><FormLabel>款式细节标签</FormLabel>
          <FormControl><Input {...field} placeholder="例如 无袖，V领，短款，双排扣" /></FormControl><FormMessage /></FormItem>} />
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
