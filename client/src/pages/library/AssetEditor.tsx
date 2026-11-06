import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ASSET_KINDS, ASSET_KIND_LABELS } from '@shared/api.interface';
import type { AssetKind, GarmentAsset } from '@shared/api.interface';
import { useStyleMutations } from '@client/src/api/library';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Textarea } from '@client/src/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@client/src/components/ui/dialog';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { FilterSelect } from './FilterSelect';

export const AssetEditor: React.FC<{asset: GarmentAsset; onClose: () => void}> = ({asset,onClose}) => {
  const api = useStyleMutations();
  const [name,setName]=useState(asset.name);
  const [kind,setKind]=useState<AssetKind>(asset.kind);
  const [version,setVersion]=useState(asset.version);
  const [notes,setNotes]=useState(asset.notes);
  const save=async (event: React.FormEvent) => {
    event.preventDefault();
    try {await api.editAsset.mutateAsync({id:asset.styleId,assetId:asset.id,body:{name,kind,version,notes}});toast.success('资料已更新');onClose();}
    catch(e){toast.error(getApiErrorMessage(e,'保存失败'));}
  };
  return <Dialog open onOpenChange={(v)=>{if(!v&&!api.editAsset.isPending)onClose();}}><DialogContent><DialogHeader><DialogTitle>编辑资料</DialogTitle><DialogDescription>修改资料信息，保留文件原件。</DialogDescription></DialogHeader>
    <form className="space-y-4" onSubmit={save}>
      <label className="grid gap-2 text-xs">名称<Input required value={name} maxLength={255} onChange={(e)=>setName(e.target.value)} /></label>
      <label className="grid gap-2 text-xs">分类<FilterSelect label="资料分类" value={kind} onChange={(v)=>setKind(v as AssetKind)} options={ASSET_KINDS.map((v)=>({value:v,label:ASSET_KIND_LABELS[v]}))} /></label>
      <label className="grid gap-2 text-xs">版本<Input required value={version} maxLength={100} onChange={(e)=>setVersion(e.target.value)} /></label>
      <label className="grid gap-2 text-xs">备注<Textarea value={notes} maxLength={2000} onChange={(e)=>setNotes(e.target.value)} /></label>
      <div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" disabled={api.editAsset.isPending} onClick={onClose}>取消</Button><Button disabled={api.editAsset.isPending}>{api.editAsset.isPending&&<Loader2 className="animate-spin" />}保存</Button></div>
    </form>
  </DialogContent></Dialog>;
};
