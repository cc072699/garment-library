import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { FileUp, ImagePlus, Loader2, Link2, CheckCircle2, AlertCircle, File } from 'lucide-react';
import { toast } from 'sonner';
import { ASSET_KINDS, ASSET_KIND_LABELS } from '@shared/api.interface';
import type { AssetInput, AssetKind, GarmentAsset } from '@shared/api.interface';
import {
  analyzeImage, prepareUpload, useStyleMutations,
} from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Textarea } from '@client/src/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@client/src/components/ui/dialog';
import { Form, FormField, FormControl, FormItem, FormLabel, FormMessage } from '@client/src/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@client/src/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@client/src/components/ui/tabs';
import { formatBytes, isImage } from './dxf';

const schema = z.object({
  source: z.enum(['app', 'drive']), kind: z.enum(ASSET_KINDS), version: z.string().trim().min(1, '请填写版本'),
  notes: z.string().max(2000), files: z.array(z.instanceof(globalThis.File)).max(20, '每批最多20个文件'),
  driveUrl: z.string().max(2000), name: z.string().max(255),
  relatedAssetId: z.string(),
});
type Values = z.infer<typeof schema>;
interface UploadDialogProps { styleId: string; open: boolean; onOpenChange: (open: boolean) => void; initialKind?: AssetKind; styleCode?: string; existingAssets?: GarmentAsset[] }
interface Outcome { name: string; success: boolean; message: string }

export const UploadDialog: React.FC<UploadDialogProps> = ({ styleId, open, onOpenChange, initialKind='garment', styleCode, existingAssets=[] }) => {
  const api = useStyleMutations();
  const [progress,setProgress]=useState({done:0,total:0});
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: {
    source: 'app', kind: initialKind, version: 'V1', notes: '', files: [],
    driveUrl: '', name: '', relatedAssetId: '',
  } });
  const files = form.watch('files');
  const source = form.watch('source');
  const kind = form.watch('kind');
  const patternAssets = existingAssets.filter((asset) =>
    asset.extension === 'prj' || asset.kind === 'pattern',
  );
  const save = useMutation({
    retry: false,
    mutationFn: async (data: Values): Promise<Outcome[]> => {
      if (data.source==='drive') {
        const extension = data.name.split('.').pop()?.toLowerCase() || '';
        const body: AssetInput = {
          name: data.name, kind: data.kind, extension, mimeType: 'application/octet-stream', bytes: 0,
          storage: 'drive', filePath: '', bucketId: '', driveUrl: data.driveUrl,
          version: data.version, notes: data.notes, sha256: '', preview: null,
          previewError: '',
          relatedAssetId: data.kind === 'pattern_preview'
            ? data.relatedAssetId || null
            : null,
        };
        await api.attach.mutateAsync({ id: styleId, body });
        return [{ name: data.name, success: true, message: '已关联' }];
      }
      const results: Outcome[] = [];
      setProgress({done:0,total:data.files.length});
      for (const file of data.files) {
        try {
          const ext=file.name.split('.').pop()?.toLowerCase() || '';
          if (data.kind==='pattern_preview' && !isImage(ext) && ext!=='pdf') throw new Error('预览图请选择图片或 PDF');
          const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
          const sha256=[...new Uint8Array(hash)].map((b)=>b.toString(16).padStart(2,'0')).join('');
          if(existingAssets.some((a)=>a.sha256===sha256 && a.version===data.version)) throw new Error('当前版本已存在相同文件');
          const prepared = await prepareUpload(file);
          const savedKind = data.kind==='garment' && !isImage(prepared.extension)
            ? (['dxf','prj'].includes(prepared.extension) ? 'pattern' : 'other') : data.kind;
          let aiAnalysis: AssetInput['aiAnalysis'] = null;
          let aiNote = '';
          if (isImage(prepared.extension) && !['pattern_preview','size_sheet'].includes(savedKind)) {
            try {
              const response = await analyzeImage(file);
              aiAnalysis = response.analysis;
              aiNote = response.cached ? '，已复用图片识别缓存' : '，已保存 AI 标签';
            } catch {
              aiNote = '；AI 识别未完成，图片已正常保存';
            }
          }
          const body: AssetInput = {
            ...prepared, name: file.name, kind: savedKind, storage: 'app',
            driveUrl: '', version: data.version, notes: data.notes,
            relatedAssetId: savedKind === 'pattern_preview'
              ? data.relatedAssetId || null
              : null,
            aiAnalysis,
          };
          await api.attach.mutateAsync({ id: styleId, body });
          results.push({ name: file.name, success: true, message: `已保存${aiNote}` });
        } catch (error) {
          results.push({ name: file.name, success: false, message: getApiErrorMessage(error,
            error instanceof Error ? error.message : '上传未完成，请重试') });
        }
        setProgress({done:results.length,total:data.files.length});
      }
      return results;
    },
    onSuccess: (results: Outcome[]) => {
      const success = results.filter((r: Outcome) => r.success).length;
      if (success) toast.success(`已保存 ${success} 份资料`);
      if (success<results.length) toast.error('部分资料未保存，请查看下方结果后重试');
      const failed=new Set(results.filter((r)=>!r.success).map((r)=>r.name));
      form.setValue('files',form.getValues('files').filter((f)=>failed.has(f.name)));
      if(success===results.length)onOpenChange(false);
    },
    onError: (error) => toast.error(getApiErrorMessage(error, '保存失败，请检查链接和权限')),
  });
  const submit = form.handleSubmit((data: Values) => {
    if (data.source==='app' && !data.files.length) { form.setError('files', { message: '请选择需要添加的文件' }); return; }
    if (data.source==='drive' && !data.name.trim()) { form.setError('name', { message: '请填写包含扩展名的文件名称' }); return; }
    if (data.source==='drive' && !data.driveUrl.startsWith('https://')) { form.setError('driveUrl', { message: '请填写飞书云盘文件的 HTTPS 链接' }); return; }
    save.mutate(data);
  });
  return <Dialog open={open} onOpenChange={(v: boolean) => { if (!save.isPending) onOpenChange(v); }}>
    <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-lg">
      <DialogHeader><DialogTitle className="text-xl">添加资料</DialogTitle>
        <DialogDescription>{styleCode ? `款号 ${styleCode}` : '选择需要添加的图片或文件'}</DialogDescription></DialogHeader>
      <Form {...form}><form className="space-y-5" onSubmit={submit}><fieldset disabled={save.isPending} className="space-y-5">
        <Tabs value={source} onValueChange={(v: string) => { if (v==='app'||v==='drive') form.setValue('source', v); save.reset(); }}>
          <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="app"><FileUp className="mr-2 size-4" />上传文件</TabsTrigger>
            <TabsTrigger value="drive"><Link2 className="mr-2 size-4" />云盘链接</TabsTrigger></TabsList></Tabs>
        {source==='app' ? <FormField control={form.control} name="files" render={({ field }) => <FormItem>
          <div className="rounded-md border border-dashed border-primary/30 bg-primary/[0.035] p-6 text-center">
            <ImagePlus className="mx-auto mb-3 size-8 text-primary" /><FormLabel className="mb-2 block text-base">选择文件</FormLabel>
            <p className="mb-4 text-xs text-muted-foreground">图片、PRJ、PDF 等文件 · 单个不超过 20MB</p>
            <FormControl><Input type="file" multiple accept=".jpg,.jpeg,.png,.webp,.dxf,.prj,.pdf,.ai,.dst,.pes,.plt,.zip"
              disabled={save.isPending} className="bg-white text-left" name={field.name} ref={field.ref} onBlur={field.onBlur}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) => { field.onChange(Array.from(event.target.files || [])); save.reset(); }} /></FormControl>
          </div><FormMessage />
          {files.length>0 && <div className="space-y-1.5 rounded-lg bg-muted/50 p-3">{files.map((f: globalThis.File, i: number) =>
            <div key={i} className="flex items-center gap-2 text-xs"><File className="size-3.5 text-muted-foreground" /><span className="min-w-0 flex-1 truncate">{f.name}</span><span className="text-muted-foreground">{formatBytes(f.size)}</span></div>)}</div>}
        </FormItem>} /> : <div className="space-y-4">
          <FormField control={form.control} name="name" render={({ field }) => <FormItem><FormLabel>文件名称（包含扩展名）</FormLabel><FormControl><Input {...field} placeholder="例如 B0294.prj" /></FormControl><FormMessage /></FormItem>} />
          <FormField control={form.control} name="driveUrl" render={({ field }) => <FormItem><FormLabel>飞书云盘文件链接</FormLabel><FormControl><Input {...field} placeholder="https://…feishu.cn/file/…" /></FormControl><FormMessage /></FormItem>} />
        </div>}
        <div className="grid grid-cols-2 gap-4"><FormField control={form.control} name="kind" render={({ field }) => <FormItem><FormLabel>资料用途</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl><SelectContent>
            {ASSET_KINDS.map((v) => <SelectItem key={v} value={v}>{ASSET_KIND_LABELS[v]}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>} />
        </div>
        {kind==='pattern_preview'&&<FormField control={form.control} name="relatedAssetId" render={({ field }) => <FormItem>
          <FormLabel>关联版型原件（建议选择）</FormLabel>
          <Select value={field.value||'none'} onValueChange={(value)=>field.onChange(value==='none'?'':value)}>
            <FormControl><SelectTrigger className="w-full"><SelectValue placeholder="选择对应的 PRJ 版本" /></SelectTrigger></FormControl>
            <SelectContent>
              <SelectItem value="none">暂不关联</SelectItem>
              {patternAssets.map((asset)=><SelectItem key={asset.id} value={asset.id}>{asset.name} · {asset.version}</SelectItem>)}
            </SelectContent>
          </Select>
          <p className="text-[10px] leading-5 text-muted-foreground">用于确认这张预览图对应哪个 PRJ 版本；没有 PRJ 时可先上传原件。</p>
          <FormMessage />
        </FormItem>} />}
        <details className="rounded-md border px-3 py-2"><summary className="cursor-pointer text-xs text-muted-foreground">版本与备注</summary><div className="mt-3 space-y-4">          <FormField control={form.control} name="version" render={({ field }) => <FormItem><FormLabel>资料版本 / 尺码</FormLabel><FormControl><Input {...field} placeholder="例如 V1 · M码" /></FormControl><FormMessage /></FormItem>} />
        <FormField control={form.control} name="notes" render={({ field }) => <FormItem><FormLabel>资料备注</FormLabel><FormControl><Textarea {...field} rows={2} placeholder="例如 正面成衣图、客户参考图、初版纸样" /></FormControl><FormMessage /></FormItem>} />
</div></details>
        {save.data && <div className="space-y-2 rounded-md border bg-muted/20 p-3" aria-live="polite">{save.data.map((r: Outcome, i: number) => <div key={i} className="flex gap-2 text-xs">
          {r.success ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" /> : <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />}
          <div className="min-w-0"><p className="break-words font-medium">{r.name}</p><p className="mt-1 text-muted-foreground">{r.message}</p></div></div>)}</div>}
        </fieldset>
        <div className="flex flex-wrap justify-end gap-3 border-t pt-4"><Button type="button" variant="outline" disabled={save.isPending} onClick={() => onOpenChange(false)}>取消</Button>
          <Button type="submit" disabled={save.isPending}>{save.isPending ? <Loader2 className="animate-spin" /> : <FileUp />}{save.isPending ? `正在保存 ${progress.done}/${progress.total}…` : source==='app' ? '上传' : '关联云盘文件'}</Button></div>
      </form></Form>
    </DialogContent>
  </Dialog>;
};
