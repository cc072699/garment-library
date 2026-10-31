import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Cloud, Download, ExternalLink, FileText, ImagePlus, Images, Loader2, Pencil, Plus, Scissors, Star } from 'lucide-react';
import { toast } from 'sonner';
import { ASSET_KIND_LABELS, STYLE_STATUS_LABELS } from '@shared/api.interface';
import type { GarmentAsset } from '@shared/api.interface';
import { useStyle, useStyleMutations } from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Button } from '@client/src/components/ui/button';
import { Image } from '@client/src/components/ui/image';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@client/src/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@client/src/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@client/src/components/ui/dialog';
import { UploadDialog } from './UploadDialog';
import { StyleForm } from './StyleForm';
import { formatBytes, isImage } from './dxf';

const StyleDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const detail = useStyle(id);
  const api = useStyleMutations();
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<GarmentAsset | null>(null);
  const [kind, setKind] = useState('all');
  if (detail.isLoading) return <div className="flex min-h-96 items-center justify-center gap-3 text-sm text-muted-foreground"><Loader2 className="size-5 animate-spin" />正在读取款式档案…</div>;
  if (detail.error || !detail.data) return <div className="rounded-md border bg-white p-10 text-center"><p className="text-sm text-destructive">{getApiErrorMessage(detail.error, '无法读取该款式资料')}</p><Button asChild variant="outline" className="mt-5"><Link to="/">返回资料库</Link></Button></div>;
  const { style, assets } = detail.data;
  const images = assets.filter((a: GarmentAsset) => isImage(a.extension) && a.kind !== 'pattern_preview');
  const previews = assets.filter((a: GarmentAsset) => a.kind === 'pattern_preview');
  const patterns = assets.filter((a: GarmentAsset) => ['dxf','prj'].includes(a.extension));
  const filteredImages = kind==='all' ? images : images.filter((a: GarmentAsset) => a.kind===kind);
  const cover = async (assetId: string) => {
    try { await api.cover.mutateAsync({ id: style.id, assetId }); toast.success('款式封面已更新'); }
    catch (error) { toast.error(getApiErrorMessage(error, '封面设置失败')); }
  };
  return <div className="space-y-6">
    <Link to="/" className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"><ArrowLeft className="size-3.5" />返回款式资料库</Link>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="mb-2 font-mono text-xs tracking-wider text-muted-foreground">{style.code}</p><h1 className="text-[28px] font-semibold tracking-tight">{style.name}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]"><span className="rounded-md bg-muted px-2 py-1 text-muted-foreground">{style.category}</span><span className="text-muted-foreground">{style.gender} · {style.season || '季节未登记'} · {style.sizes || '尺码待确认'}</span><span className="rounded-md bg-white px-2 py-1 text-muted-foreground">{STYLE_STATUS_LABELS[style.status]}</span></div></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setEditing(true)}><Pencil />编辑信息</Button><Button onClick={() => setUploading(true)}><Plus />添加图片 / 资料</Button></div>
    </div>
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_256px]">
      <Tabs defaultValue="images" className="min-w-0 gap-5">
        <TabsList className="h-auto w-full justify-start rounded-md border border-border bg-white p-1.5">
          <TabsTrigger value="images" className="gap-2"><Images className="size-3.5" />服装图片 <span className="text-[10px] opacity-50">{images.length}</span></TabsTrigger>
          <TabsTrigger value="patterns" className="gap-2"><Scissors className="size-3.5" />版型预览与原件 <span className="text-[10px] opacity-50">{patterns.length}</span></TabsTrigger>
          <TabsTrigger value="assets" className="gap-2"><FileText className="size-3.5" />全部资料 <span className="text-[10px] opacity-50">{assets.length}</span></TabsTrigger>
        </TabsList>
        <TabsContent value="images" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">成衣、款式、细节与印花绣花图片</p><Select value={kind} onValueChange={setKind}><SelectTrigger aria-label="筛选图片用途" className="w-36 bg-white text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">全部图片用途</SelectItem>{['garment','design','detail','print','embroidery','other'].map((v: string) =>
            <SelectItem key={v} value={v}>{v==='garment' ? '成衣图' : v==='design' ? '款式图' : v==='detail' ? '细节图' : v==='print' ? '印花资料' : v==='embroidery' ? '绣花资料' : '其他资料'}</SelectItem>)}</SelectContent></Select></div>
          {filteredImages.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {filteredImages.map((asset: GarmentAsset) => <article key={asset.id} className="overflow-hidden rounded-md border border-border bg-white">
              {asset.storage==='app' && asset.url ? <Button variant="ghost" className="block h-auto w-full rounded-none p-0" onClick={() => setPreviewAsset(asset)} aria-label={`放大查看 ${asset.name}`}>
                <Image src={asset.url} alt={`${ASSET_KIND_LABELS[asset.kind]}：${asset.name}`} sizes="(max-width:640px) 100vw,50vw" className="aspect-[4/3] w-full bg-muted object-contain" /></Button> :
                <div className="flex aspect-[4/3] flex-col items-center justify-center gap-3 bg-muted text-muted-foreground"><Cloud className="size-8" /><span className="text-xs">云盘图片 · 在飞书中打开</span></div>}
              <div className="p-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-xs font-medium">{asset.name}</p><p className="mt-1 text-[10px] text-muted-foreground">{ASSET_KIND_LABELS[asset.kind]} · {asset.version}</p></div>
                {style.coverAssetId===asset.id && <span className="flex items-center gap-1 text-[10px] text-muted-foreground"><Star className="size-3 fill-current" />封面</span>}</div>
                <div className="mt-3 flex flex-wrap gap-2">{asset.storage==='app' && <Button size="sm" variant="ghost" disabled={api.cover.isPending} onClick={() => cover(asset.id)}><Star />设为封面</Button>}
                  {asset.url && <Button size="sm" variant="ghost" asChild><a href={asset.url} target="_blank" rel="noreferrer">{asset.storage==='drive' ? <ExternalLink /> : <Download />}{asset.storage==='drive' ? '云盘查看' : '打开原图'}</a></Button>}</div>
              </div>
            </article>)}
          </div> : <div className="rounded-md border border-dashed border-border bg-white/60 p-14 text-center"><ImagePlus className="mx-auto mb-4 size-12 text-muted-foreground" strokeWidth={1} />
            <h2 className="font-medium">{kind==='all' ? '为这个款式补充服装图片' : '还没有这种用途的图片'}</h2><p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-muted-foreground">成衣图帮助快速认款，款式图和细节图保留设计信息。添加后可设为款式封面。</p><Button className="mt-5" variant="outline" onClick={() => setUploading(true)}><ImagePlus />添加服装图片</Button></div>}
        </TabsContent>
        <TabsContent value="patterns" className="space-y-5">
          {previews.length ? <div className="grid gap-4 sm:grid-cols-2">{previews.map((asset: GarmentAsset) => <article key={asset.id} className="rounded-md border bg-white p-3">
            {asset.url && asset.storage === 'app' && isImage(asset.extension) ? <Button variant="ghost" className="h-auto w-full p-0" onClick={() => setPreviewAsset(asset)}><Image src={asset.url} alt={asset.name} sizes="50vw" className="max-h-96 w-full object-contain" /></Button> : <p className="py-6 text-center text-xs text-muted-foreground">PDF 或云盘预览请打开查看</p>}
            <p className="mt-3 text-sm">{asset.name} · {asset.version}</p>{asset.url && <Button asChild variant="ghost" size="sm"><a href={asset.url} target="_blank" rel="noreferrer">打开预览<ExternalLink /></a></Button>}
          </article>)}</div> : <div className="rounded-md border bg-white p-8 text-center"><p className="text-sm">待补充版型预览图</p><p className="mt-2 text-xs text-muted-foreground">可以上传 ERP 已有图片，或 CAD 导出的总览图片 / PDF；PRJ 原件按原格式保存。</p><Button className="mt-4" variant="outline" onClick={() => setUploading(true)}>上传预览图</Button></div>}

          {patterns.length ? patterns.map((asset: GarmentAsset) => <section key={asset.id} className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-medium">{asset.name}</h2><p className="mt-1 text-[10px] text-muted-foreground">{asset.version} · {asset.storage==='drive' ? '飞书云盘原件' : '妙搭应用存储'} · {formatBytes(asset.bytes)}</p></div>
            {asset.url && <Button variant="outline" size="sm" asChild><a href={asset.url} target="_blank" rel="noreferrer">{asset.storage==='drive' ? <ExternalLink /> : <Download />}{asset.storage==='drive' ? '在云盘打开原件' : '打开 / 下载原件'}</a></Button>}</div>
            <p className="text-xs text-muted-foreground">原件已保存，使用预览图或成衣实拍图确认款式。</p>
          </section>) : <div className="rounded-md border border-dashed bg-white/60 p-14 text-center"><Scissors className="mx-auto mb-4 size-10 text-muted-foreground" strokeWidth={1} /><p className="text-sm">还没有关联纸样</p><Button variant="outline" className="mt-5" onClick={() => setUploading(true)}>添加 PRJ 原件</Button></div>}
        </TabsContent>
        <TabsContent value="assets" className="space-y-3">
          <p className="mb-4 text-xs text-muted-foreground">每份资料保留独立用途和版本；云盘链接遵循原文件权限。</p>
          {assets.length ? assets.map((asset: GarmentAsset) => <article key={asset.id} className="flex flex-wrap items-center gap-4 rounded-md border border-border bg-white p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">{isImage(asset.extension) ? <Images className="size-5" /> : ['dxf','prj'].includes(asset.extension) ? <Scissors className="size-5" /> : <FileText className="size-5" />}</span>
            <div className="min-w-0 flex-1"><h3 className="break-words text-xs font-medium">{asset.name}</h3><p className="mt-1.5 text-[10px] text-muted-foreground">{ASSET_KIND_LABELS[asset.kind]} · {asset.version} · {asset.extension.toUpperCase()} · {asset.bytes ? formatBytes(asset.bytes) : '大小未登记'} · {asset.storage==='drive' ? '飞书云盘' : '妙搭应用存储'}</p>{asset.notes && <p className="mt-2 text-xs text-muted-foreground">{asset.notes}</p>}</div>
            {asset.url ? <Button size="sm" variant="outline" asChild><a href={asset.url} target="_blank" rel="noreferrer">{asset.storage==='drive' ? <ExternalLink /> : <Download />}{asset.storage==='drive' ? '云盘查看' : '打开原件'}</a></Button> : <span className="text-xs text-amber-700">访问链接暂不可用，请刷新重试</span>}
          </article>) : <div className="rounded-md border bg-white p-12 text-center text-sm text-muted-foreground">暂无配套资料，点击右上角开始添加。</div>}
        </TabsContent>
      </Tabs>
      <aside className="rounded-md border border-border bg-white p-5"><p className="mb-5 text-[10px] tracking-[.15em] text-muted-foreground">款式档案</p>
        <h2 className="text-sm font-semibold">款式信息</h2><dl className="mt-5 space-y-4 text-xs">
          {[['ERP 型号', style.code], ['品牌', style.brand || '待补充'], ['服装类型', style.garmentType || '待补充'], ['基码', style.baseSize || '待补充'], ['廓形', style.silhouette || '待补充'], ['资料来源', style.erpSource || '手工登记'], ['材质', style.material || '待补充'], ['颜色', style.color || '待补充'], ['尺码', style.sizes || '待确认'], ['季节 / 系列', style.season || '待补充'], ['图片资料', `${images.length} 份`], ['纸样文件', `${patterns.length} 份`]].map(([label, value]) =>
            <div key={label} className="flex justify-between gap-4"><dt className="shrink-0 text-muted-foreground">{label}</dt><dd className="break-words text-right text-muted-foreground">{value}</dd></div>)}
        </dl><div className="mt-6 border-t border-border pt-5"><h3 className="text-xs text-muted-foreground">细节标签</h3><div className="mt-3 flex flex-wrap gap-2">{style.tags ? style.tags.split(/[，,；;\s]+/u).filter(Boolean).map((tag: string, i: number) => <span key={tag+i} className="rounded-md bg-muted px-2 py-1 text-[10px] text-muted-foreground">{tag}</span>) : <span className="text-xs text-muted-foreground">尚未填写</span>}</div></div>
        <div className="mt-6 border-t border-border pt-5"><h3 className="text-xs text-muted-foreground">备注与使用说明</h3><p className="mt-3 whitespace-pre-wrap break-words text-xs leading-6 text-muted-foreground">{style.notes || '暂无备注'}</p></div>
        <p className="mt-6 border-t border-border pt-4 text-[10px] leading-5 text-muted-foreground">最近更新<br />{new Date(style.updatedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}</p>
      </aside>
    </div>
    {editing && <StyleForm open={editing} onOpenChange={setEditing} style={style} onSaved={() => detail.refetch()} />}
    {uploading && <UploadDialog styleId={style.id} open={uploading} onOpenChange={setUploading} />}
    <Dialog open={!!previewAsset} onOpenChange={(v: boolean) => { if (!v) setPreviewAsset(null); }}><DialogContent className="max-h-[95vh] max-w-5xl overflow-auto rounded-md"><DialogHeader><DialogTitle>{previewAsset?.name}</DialogTitle><DialogDescription>{previewAsset ? `${ASSET_KIND_LABELS[previewAsset.kind]} · ${previewAsset.version}` : ''}</DialogDescription></DialogHeader>
      {previewAsset?.url && <Image src={previewAsset.url} alt={previewAsset.name} sizes="90vw" className="max-h-[75vh] w-full object-contain" />}</DialogContent></Dialog>
  </div>;
};
export default StyleDetail;
