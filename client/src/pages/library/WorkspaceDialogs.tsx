import React,{useState} from 'react';
import {Folder,Loader2,Pencil,Plus} from 'lucide-react';
import {toast} from 'sonner';
import type {CollectionInput,LibraryCollection,LibrarySettings,RequiredKind} from '@shared/api.interface';
import {REQUIRED_KINDS,REQUIRED_LABELS,GENDERS,DATA_KINDS,DATA_KIND_LABELS} from '@shared/api.interface';
import {useFacets,useOverview,useStyleMutations} from '@client/src/api/library';
import {Button} from '@client/src/components/ui/button';
import {Input} from '@client/src/components/ui/input';
import {Textarea} from '@client/src/components/ui/textarea';
import {Checkbox} from '@client/src/components/ui/checkbox';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@client/src/components/ui/dialog';
import {getApiErrorMessage} from '@client/src/lib/api-error';
import {FilterSelect} from './FilterSelect';

export const SettingsDialog:React.FC<{settings:LibrarySettings;onClose:()=>void}>=({settings,onClose})=>{
 const [name,setName]=useState(settings.name),[description,setDescription]=useState(settings.description);
 const [requiredKinds,setRequired]=useState<RequiredKind[]>(settings.requiredKinds);
 const api=useStyleMutations();
 const submit=async(e:React.FormEvent)=>{e.preventDefault();try{await api.settings.mutateAsync({name,description,requiredKinds});toast.success('资料库设置已保存');onClose();}catch(error){toast.error(getApiErrorMessage(error,'保存失败'));}};
 return <Dialog open onOpenChange={(v)=>{if(!v&&!api.settings.isPending)onClose();}}><DialogContent><DialogHeader><DialogTitle>资料库设置</DialogTitle><DialogDescription>设置资料库名称和资料齐套标准。</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-5"><label className="grid gap-2 text-sm">资料库名称<Input required maxLength={120} value={name} onChange={(e)=>setName(e.target.value)} /></label><label className="grid gap-2 text-sm">说明<Textarea maxLength={400} rows={2} value={description} onChange={(e)=>setDescription(e.target.value)} /></label><fieldset className="space-y-3"><legend className="mb-3 text-sm">齐套所需资料</legend>{REQUIRED_KINDS.map((kind)=><label key={kind} className="flex items-center gap-2 text-sm"><Checkbox checked={requiredKinds.includes(kind)} onCheckedChange={(checked)=>setRequired((values)=>checked?[...values,kind]:values.filter((v)=>v!==kind))} />{REQUIRED_LABELS[kind]}</label>)}</fieldset><p className="text-xs leading-5 text-muted-foreground">具备所选资料即标记为“已齐套”。版型原件支持 PRJ、DXF 和 PLT，版型总览图不作为必填项。</p><div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" disabled={api.settings.isPending} onClick={onClose}>取消</Button><Button disabled={!requiredKinds.length||api.settings.isPending}>{api.settings.isPending&&<Loader2 className="animate-spin" />}保存设置</Button></div></form></DialogContent></Dialog>;
};

export const CollectionsDialog:React.FC<{onClose:()=>void;onSelect:(id:string)=>void}>=({onClose,onSelect})=>{
 const overview=useOverview(),facets=useFacets(),api=useStyleMutations();
 const [editor,setEditor]=useState<LibraryCollection|'new'|null>(null);
 const [values,setValues]=useState<CollectionInput>({name:'',category:'',brand:'',season:'',gender:'',dataKind:'',importBatch:''});
 const begin=(item:LibraryCollection|'new')=>{setEditor(item);setValues(item==='new'?{name:'',category:'',brand:'',season:'',gender:'',dataKind:'',importBatch:''}:{name:item.name,category:item.category,brand:item.brand,season:item.season,gender:item.gender,dataKind:item.dataKind||'',importBatch:item.importBatch||''});};
 const select=(key:'category'|'brand'|'season'|'gender'|'dataKind'|'importBatch',label:string,options:string[])=><label className="grid gap-2 text-sm">{label}<FilterSelect label={`资料集${label}`} value={values[key]||'all'} onChange={(v)=>setValues({...values,[key]:v==='all'?'':v})} options={[{value:'all',label:'不限'},...(key==='dataKind'?DATA_KINDS.map((value)=>({value,label:DATA_KIND_LABELS[value]})):options.map((v)=>({value:v,label:v})))]} /></label>;
 const submit=async(e:React.FormEvent)=>{e.preventDefault();try{await api.collection.mutateAsync({id:editor&&editor!=='new'?editor.id:undefined,body:values});toast.success('资料集已保存');setEditor(null);}catch(error){toast.error(getApiErrorMessage(error,'保存失败'));}};
 return <Dialog open onOpenChange={(v)=>{if(!v&&!api.collection.isPending)onClose();}}><DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>{editor?(editor==='new'?'新建资料集':'编辑资料集'):'资料集'}</DialogTitle><DialogDescription>{editor?'按所选条件自动归集款式，原始资料保留在款式档案中。':'按品类或自定义条件组织款式。'}</DialogDescription></DialogHeader>
 {editor?<form onSubmit={submit} className="space-y-4"><label className="grid gap-2 text-sm">名称<Input required maxLength={120} value={values.name} onChange={(e)=>setValues({...values,name:e.target.value})} /></label><div className="grid grid-cols-2 gap-4">{select('dataKind','数据性质',[])}{select('importBatch','导入批次',facets.data?.importBatches||[])}{select('category','品类',facets.data?.categories||[])}{select('brand','品牌',facets.data?.brands||[])}{select('season','季节',facets.data?.seasons||[])}{select('gender','适用分类',[...GENDERS])}</div><div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" disabled={api.collection.isPending} onClick={()=>setEditor(null)}>返回</Button><Button disabled={api.collection.isPending}>{api.collection.isPending&&<Loader2 className="animate-spin" />}保存资料集</Button></div></form>:<>
 {overview.isLoading?<Loader2 className="mx-auto animate-spin" />:overview.error?<p className="text-sm text-destructive">资料集读取失败<Button variant="ghost" onClick={()=>overview.refetch()}>重试</Button></p>:<ul className="divide-y">{overview.data?.collections.map((item)=><li key={item.id} className="flex items-center gap-3 py-3"><Folder size={20} className="text-primary" /><button className="min-w-0 flex-1 text-left" onClick={()=>{onSelect(item.id);onClose();}}><p className="truncate text-sm font-medium">{item.name}</p><p className="mt-1 text-xs text-muted-foreground">{item.count} 个款式{item.system?' · 按品类归集':''}</p></button>{!item.system&&<Button variant="ghost" size="icon" aria-label={`编辑${item.name}`} onClick={()=>begin(item)}><Pencil /></Button>}</li>)}</ul>}
 <Button variant="outline" onClick={()=>begin('new')}><Plus />新建资料集</Button></>}
 </DialogContent></Dialog>;
};
