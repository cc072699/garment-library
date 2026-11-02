import React, { useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Loader2 } from 'lucide-react';
import type { ErpImportRow } from '@shared/api.interface';
import { parseErpCsv } from '@shared/erp-import';
import { useStyleMutations } from '@client/src/api/library';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Checkbox } from '@client/src/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@client/src/components/ui/dialog';
import { getApiErrorMessage } from '@client/src/lib/api-error';

export const ImportDialog: React.FC<{onClose: () => void}> = ({onClose}) => {
  const api = useStyleMutations();
  const [rows,setRows] = useState<ErpImportRow[]>([]);
  const [name,setName] = useState('');
  const [error,setError] = useState('');
  const [updateExisting,setUpdate] = useState(false);
  const [reading,setReading] = useState(false);
  const read = async (file: File | undefined) => {
    setRows([]);setError('');api.importErp.reset();
    if (!file) return;
    if (file.size>1024*1024) {setError('文件不能超过 1MB，请分批导入');return;}
    setReading(true);
    try {
      const bytes = await file.arrayBuffer();
      let text: string;
      try {text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);} catch {text=new TextDecoder('gb18030').decode(bytes);}
      setRows(parseErpCsv(text));setName(file.name);
    } catch(e) {setError(e instanceof Error ? e.message : '文件读取失败');}
    finally {setReading(false);}
  };
  const busy = api.importErp.isPending || reading;
  return <Dialog open onOpenChange={(v) => {if(!v && !busy)onClose();}}><DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
    <DialogHeader><DialogTitle>ERP 批量建档</DialogTitle><DialogDescription>仅导入款式主档字段；图片、PRJ、预览图和工艺资料在款式档案中统一入库。</DialogDescription></DialogHeader>
    {!api.importErp.data ? <>
      <div className="rounded-md border border-dashed p-5"><FileSpreadsheet className="mb-3 size-6 text-muted-foreground" /><Input aria-label="选择 ERP CSV 文件" type="file" accept=".csv" disabled={busy} onChange={(e) => void read(e.target.files?.[0])} /><p className="mt-3 text-xs text-muted-foreground">必需表头：款号（或型号）。可选：款名、品牌、品类、服装类型、基码、季节、面料、颜色、尺码、廓形、备注。每批最多 100 款。</p></div>
      {reading && <p className="text-sm text-muted-foreground">正在读取…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {rows.length>0 && <><div className="flex justify-between gap-3 text-xs text-muted-foreground"><span>{name}</span><span>{rows.length} 个款式</span></div>
        <ul className="max-h-48 overflow-y-auto divide-y rounded-md border">{rows.map((row) => <li key={row.code} className="flex gap-4 px-3 py-2 text-xs"><span className="w-32 shrink-0 font-medium">{row.code}</span><span className="truncate text-muted-foreground">{row.values.name || row.values.brand || '新款式'}</span></li>)}</ul>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={updateExisting} disabled={busy} onCheckedChange={(v) => setUpdate(v===true)} />更新已有款号的资料</label>
        <p className="text-xs text-muted-foreground">{updateExisting ? '仅更新表格中的非空字段，保留原图片和附件。' : '已有款号自动跳过，避免重复建档。'}图片和版型文件在款式中另行上传。</p></>}
      {api.importErp.error && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(api.importErp.error,'导入失败，请重试')}</p>}
    </> : <div className="space-y-4 py-4"><CheckCircle2 className="size-8 text-[#497d61]" /><h3 className="font-medium">导入处理完成</h3><p className="text-sm text-muted-foreground">新增 {api.importErp.data.created} · 更新 {api.importErp.data.updated} · 跳过 {api.importErp.data.skipped}</p>
      {!!api.importErp.data.errors.length && <div className="rounded-md border p-3"><p className="mb-2 text-sm">以下款式未导入</p>{api.importErp.data.errors.map((e,i) => <p key={i} className="text-xs text-destructive">{e.code}：{e.message}</p>)}</div>}</div>}
    <div className="flex justify-end gap-2 border-t pt-4"><Button variant="outline" disabled={busy} onClick={onClose}>{api.importErp.data ? '完成' : '取消'}</Button>{!api.importErp.data && <Button disabled={!rows.length || busy} onClick={() => api.importErp.mutate({rows,updateExisting})}>{busy && <Loader2 className="size-4 animate-spin" />}确认导入</Button>}</div>
  </DialogContent></Dialog>;
};
