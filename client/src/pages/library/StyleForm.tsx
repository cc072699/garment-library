import React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORIES, GENDERS, STYLE_STATUSES, STYLE_STATUS_LABELS } from '@shared/api.interface';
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
  code: z.string().trim().min(1, '请填写款号').max(120),
  name: z.string().trim().min(1, '请填写款式名称').max(200),
  category: z.string(), gender: z.string(), season: z.string().max(100),
  sizes: z.string().max(200), material: z.string().max(300), color: z.string().max(200),
  tags: z.string().max(2000), notes: z.string().max(10000), status: z.enum(STYLE_STATUSES),
});
type Values = z.infer<typeof schema>;
interface StyleFormProps { style?: GarmentStyle; open: boolean; onOpenChange: (value: boolean) => void; onSaved: (style: GarmentStyle) => void }

export const StyleForm: React.FC<StyleFormProps> = ({ style, open, onOpenChange, onSaved }) => {
  const mutations = useStyleMutations();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: {
    code: style?.code || '', name: style?.name || '', category: style?.category || '其他',
    gender: style?.gender || '未分类', season: style?.season || '', sizes: style?.sizes || '',
    material: style?.material || '', color: style?.color || '', tags: style?.tags || '',
    notes: style?.notes || '', status: style?.status || 'draft',
  } });
  const busy = mutations.create.isPending || mutations.update.isPending;
  const submit = form.handleSubmit(async (data: Values) => {
    const body: StyleInput = {
      code: data.code, name: data.name, category: data.category, gender: data.gender,
      season: data.season, sizes: data.sizes, material: data.material, color: data.color,
      tags: data.tags, notes: data.notes, status: data.status,
    };
    try {
      const saved = style ? await mutations.update.mutateAsync({ id: style.id, body }) : await mutations.create.mutateAsync(body);
      toast.success(style ? '款式信息已更新' : '款式已创建，可以继续添加图片和资料');
      onSaved(saved); onOpenChange(false);
    } catch (error) { toast.error(getApiErrorMessage(error, '保存失败，请检查网络后重试')); }
  });
  const textFields: { name: 'code' | 'name' | 'season' | 'sizes' | 'material' | 'color'; label: string; placeholder: string }[] = [
    { name: 'code', label: '款号', placeholder: '例如 HL-2026-001' },
    { name: 'name', label: '款式名称', placeholder: '例如 V领短款背心' },
    { name: 'season', label: '季节 / 系列', placeholder: '例如 2026 秋冬' },
    { name: 'sizes', label: '尺码范围', placeholder: '例如 S、M、L' },
    { name: 'material', label: '面料材质', placeholder: '填写实际材质，不清楚可留空' },
    { name: 'color', label: '颜色', placeholder: '例如 米白、藏青' },
  ];
  return <Dialog open={open} onOpenChange={(v: boolean) => { if (!busy) onOpenChange(v); }}>
    <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-2xl">
      <DialogHeader><DialogTitle className="text-xl">{style ? '编辑款式资料' : '新建服装款式'}</DialogTitle>
        <DialogDescription>先建立款式档案，再添加成衣图、纸样和配套资料。未知信息可留空。</DialogDescription></DialogHeader>
      <Form {...form}><form onSubmit={submit} className="space-y-5 py-2">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {textFields.map((item) => <FormField key={item.name} control={form.control} name={item.name} render={({ field }) =>
            <FormItem><FormLabel>{item.label}{['code','name'].includes(item.name) && <span aria-hidden="true" className="ml-1 text-primary">*</span>}</FormLabel>
              <FormControl><Input {...field} placeholder={item.placeholder} /></FormControl><FormMessage /></FormItem>} />)}
          <FormField control={form.control} name="category" render={({ field }) => <FormItem><FormLabel>服装品类</FormLabel>
            <Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl>
              <SelectContent>{CATEGORIES.map((v: string) => <SelectItem value={v} key={v}>{v}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} />
          <FormField control={form.control} name="gender" render={({ field }) => <FormItem><FormLabel>适用分类</FormLabel>
            <Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl>
              <SelectContent>{GENDERS.map((v: string) => <SelectItem value={v} key={v}>{v}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} />
        </div>
        <FormField control={form.control} name="tags" render={({ field }) => <FormItem><FormLabel>款式细节标签</FormLabel>
          <FormControl><Input {...field} placeholder="例如 无袖，V领，短款，双排扣" /></FormControl><FormMessage /></FormItem>} />
        <FormField control={form.control} name="notes" render={({ field }) => <FormItem><FormLabel>备注 / 工艺说明</FormLabel>
          <FormControl><Textarea {...field} rows={3} placeholder="记录版型特点、使用要求及待确认信息" /></FormControl><FormMessage /></FormItem>} />
        <FormField control={form.control} name="status" render={({ field }) => <FormItem><FormLabel>资料状态</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl>
            <SelectContent>{STYLE_STATUSES.map((v) => <SelectItem key={v} value={v}>{STYLE_STATUS_LABELS[v]}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} />
        <div className="flex flex-wrap justify-end gap-3 border-t pt-4"><Button variant="outline" type="button" disabled={busy} onClick={() => onOpenChange(false)}>取消</Button>
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{style ? '保存修改' : '创建并添加资料'}</Button></div>
      </form></Form>
    </DialogContent>
  </Dialog>;
};
