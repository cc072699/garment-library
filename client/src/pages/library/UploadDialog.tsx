import React, { useState } from 'react';
import {
  AlertCircle, CheckCircle2, File as FileIcon, FileUp, ImagePlus,
  Link2, Loader2, PenLine, Sparkles, Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ASSET_KINDS, ASSET_KIND_LABELS,
} from '@shared/api.interface';
import type {
  AssetInput, AssetKind, GarmentAsset,
} from '@shared/api.interface';
import { inferAssetKind } from '@shared/library-domain';
import { normalizeImageAnalysis } from '@shared/image-analysis';
import {
  analyzeImage, discardUploads, prepareUpload, useStyleMutations,
} from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Button } from '@client/src/components/ui/button';
import { Checkbox } from '@client/src/components/ui/checkbox';
import { Input } from '@client/src/components/ui/input';
import { Textarea } from '@client/src/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@client/src/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@client/src/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@client/src/components/ui/tabs';
import { formatBytes, isImage } from './dxf';

interface UploadDialogProps {
  styleId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialKind?: AssetKind;
  styleCode?: string;
  existingAssets?: GarmentAsset[];
}

interface UploadDraft {
  key: string;
  file: File;
  kind: AssetKind;
  version: string;
  notes: string;
  relatedAssetId: string;
  analysisMode: 'ai' | 'manual';
  manualCategory: string;
  manualGender: string;
  manualTags: string;
  manualColor: string;
  manualDescription: string;
  syncStyleFields: boolean;
}

interface Outcome {
  name: string;
  success: boolean;
  message: string;
}

export const UploadDialog: React.FC<UploadDialogProps> = ({
  styleId,
  open,
  onOpenChange,
  initialKind = 'other',
  styleCode,
  existingAssets = [],
}) => {
  const api = useStyleMutations();
  const [source, setSource] = useState<'app' | 'drive'>('app');
  const [drafts, setDrafts] = useState<UploadDraft[]>([]);
  const [driveName, setDriveName] = useState('');
  const [driveUrl, setDriveUrl] = useState('');
  const [driveKind, setDriveKind] = useState<AssetKind>(initialKind);
  const [driveVersion, setDriveVersion] = useState('V1');
  const [driveNotes, setDriveNotes] = useState('');
  const [driveRelatedAssetId, setDriveRelatedAssetId] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const busy = preparing || api.attachBatch.isPending;
  const patternAssets = existingAssets.filter((asset) =>
    asset.extension === 'prj' || asset.kind === 'pattern',
  );
  const canAnalyzeDraft = (draft: UploadDraft): boolean => {
    const extension = draft.file.name.split('.').pop()?.toLowerCase() || '';
    return isImage(extension) && !['pattern_preview', 'size_sheet'].includes(draft.kind);
  };

  const updateDraft = (key: string, patch: Partial<UploadDraft>) => {
    setDrafts((values: UploadDraft[]) => values.map((item) =>
      item.key === key ? { ...item, ...patch } : item,
    ));
  };

  const addFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(event.target.files || []);
    const available: number = Math.max(0, 20 - drafts.length);
    const accepted: File[] = files.slice(0, available);
    if (files.length > available) toast.error('每批最多上传 20 个文件');
    const additions: UploadDraft[] = accepted.map((file: File) => ({
      key: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
      file,
      kind: inferAssetKind(file.name, initialKind),
      version: 'V1',
      notes: '',
      relatedAssetId: '',
      analysisMode: 'ai',
      manualCategory: '',
      manualGender: '',
      manualTags: '',
      manualColor: '',
      manualDescription: '',
      syncStyleFields: true,
    }));
    setDrafts((values: UploadDraft[]) => [...values, ...additions]);
    setOutcomes([]);
    event.target.value = '';
  };

  const removeDraft = (key: string) => {
    setDrafts((values: UploadDraft[]) => values.filter((item) => item.key !== key));
    setOutcomes([]);
  };

  const buildPreparedItem = async (
    draft: UploadDraft,
  ): Promise<{ item: AssetInput; note: string }> => {
    if (!draft.version.trim()) throw new Error('请填写资料版本');
    if (
      draft.kind === 'pattern_preview' &&
      !isImage(draft.file.name.split('.').pop() || '') &&
      !draft.file.name.toLowerCase().endsWith('.pdf')
    ) {
      throw new Error('版型预览请选择图片或 PDF');
    }
    const prepared = await prepareUpload(draft.file);
    let aiAnalysis: AssetInput['aiAnalysis'] = null;
    let aiNote = '';
    let analysisSource: AssetInput['analysisSource'] = '';
    if (canAnalyzeDraft(draft)) {
      if (draft.analysisMode === 'manual') {
        aiAnalysis = normalizeImageAnalysis({
          category: draft.manualCategory,
          gender: draft.manualGender,
          tags: draft.manualTags,
          color: draft.manualColor,
          description: draft.manualDescription,
        });
        if (!aiAnalysis.category && !aiAnalysis.gender && !aiAnalysis.tags &&
          !aiAnalysis.color && !aiAnalysis.description) {
          throw new Error('人工标注至少填写品类、适用分类、标签、主色或描述中的一项');
        }
        analysisSource = 'manual';
        aiNote = '，人工标注已加入检索';
      } else {
        analysisSource = 'ai';
        try {
          const response = await analyzeImage(draft.file);
          aiAnalysis = response.analysis;
          aiNote = response.cached ? '，已复用识图缓存' : '，AI 标签待确认';
        } catch {
          analysisSource = '';
          aiNote = '，AI 识别未完成，可在详情页重新识别';
        }
      }
    }
    return {
      note: aiNote,
      item: {
        ...prepared,
        name: draft.file.name,
        kind: draft.kind,
        storage: 'app',
        driveUrl: '',
        version: draft.version.trim(),
        notes: draft.notes,
        relatedAssetId: draft.kind === 'pattern_preview'
          ? draft.relatedAssetId || null
          : null,
        aiAnalysis,
        analysisSource,
        syncStyleFields: draft.syncStyleFields,
      },
    };
  };

  const submitFiles = async () => {
    if (!drafts.length) {
      toast.error('请选择需要入库的文件');
      return;
    }
    if (drafts.some((draft) => !draft.version.trim())) {
      toast.error('请为每个文件填写资料版本');
      return;
    }
    setPreparing(true);
    setOutcomes([]);
    setProgress({ done: 0, total: drafts.length });
    const preparedItems: AssetInput[] = [];
    const notes = new Map<string, string>();
    const localFailures: Outcome[] = [];
    try {
      for (let index = 0; index < drafts.length; index += 1) {
        const draft: UploadDraft = drafts[index];
        try {
          const prepared = await buildPreparedItem(draft);
          preparedItems.push(prepared.item);
          notes.set(draft.file.name, prepared.note);
        } catch (error) {
          localFailures.push({
            name: draft.file.name,
            success: false,
            message: getApiErrorMessage(
              error,
              error instanceof Error ? error.message : '文件上传失败',
            ),
          });
        }
        setProgress({ done: index + 1, total: drafts.length });
      }
      if (!preparedItems.length) {
        setOutcomes(localFailures);
        toast.error('没有文件成功进入待登记状态');
        return;
      }
      const result = await api.attachBatch.mutateAsync({
        id: styleId,
        body: { items: preparedItems },
      });
      const failedUploads: string[] = result.items
        .filter((item) => !item.success && item.filePath)
        .map((item) => item.filePath);
      if (failedUploads.length) {
        void discardUploads(failedUploads).catch(() => undefined);
      }
      const serverOutcomes: Outcome[] = result.items.map((item) => ({
        name: item.name,
        success: item.success,
        message: item.success
          ? `已入库${notes.get(item.name) || ''}`
          : item.error,
      }));
      const combined: Outcome[] = [...localFailures, ...serverOutcomes];
      setOutcomes(combined);
      const succeeded: number = combined.filter((item) => item.success).length;
      if (succeeded) toast.success(`资料入库完成：成功 ${succeeded} 个`);
      if (succeeded < combined.length) {
        toast.error('部分资料未入库，请查看失败原因');
      } else {
        onOpenChange(false);
      }
    } catch (error) {
      const pendingUploads: string[] = preparedItems
        .filter((item) => item.storage === 'app' && item.filePath)
        .map((item) => item.filePath);
      if (pendingUploads.length) {
        void discardUploads(pendingUploads).catch(() => undefined);
      }
      toast.error(getApiErrorMessage(error, '资料入库失败，请重试'));
    } finally {
      setPreparing(false);
    }
  };

  const submitDrive = async () => {
    if (!driveName.trim()) {
      toast.error('请填写包含扩展名的文件名称');
      return;
    }
    if (!driveUrl.startsWith('https://')) {
      toast.error('请填写飞书云盘文件的 HTTPS 链接');
      return;
    }
    const extension: string =
      driveName.split('.').pop()?.toLowerCase() || '';
    const body: AssetInput = {
      name: driveName.trim(),
      kind: driveKind,
      extension,
      mimeType: 'application/octet-stream',
      bytes: 0,
      storage: 'drive',
      filePath: '',
      bucketId: '',
      driveUrl: driveUrl.trim(),
      version: driveVersion.trim(),
      notes: driveNotes,
      sha256: '',
      preview: null,
      previewError: '',
      relatedAssetId: driveKind === 'pattern_preview'
        ? driveRelatedAssetId || null
        : null,
      aiAnalysis: null,
    };
    try {
      const result = await api.attachBatch.mutateAsync({
        id: styleId,
        body: { items: [body] },
      });
      const item = result.items[0];
      if (item?.success) {
        toast.success('云盘资料已关联');
        onOpenChange(false);
      } else {
        toast.error(item?.error || '云盘资料关联失败');
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, '云盘资料关联失败'));
    }
  };

  return <Dialog open={open} onOpenChange={(next: boolean) => {
    if (!busy) onOpenChange(next);
  }}>
    <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="text-xl">资料入库</DialogTitle>
        <DialogDescription>
          {styleCode ? `款号 ${styleCode} · ` : ''}
          一批文件可混合上传，系统会逐项判断用途，保存后只生成一条汇总记录。
        </DialogDescription>
      </DialogHeader>
      <Tabs
        value={source}
        onValueChange={(value: string) => {
          if (value === 'app' || value === 'drive') {
            setSource(value);
            setOutcomes([]);
          }
        }}
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="app"><FileUp className="mr-2 size-4" />本地上传</TabsTrigger>
          <TabsTrigger value="drive"><Link2 className="mr-2 size-4" />云盘链接</TabsTrigger>
        </TabsList>
      </Tabs>

      {source === 'app' ? <div className="space-y-4">
        <div className="rounded-md border border-dashed border-primary/30 bg-primary/[0.035] p-5">
          <ImagePlus className="mb-3 size-7 text-primary" />
          <p className="text-sm font-medium">选择图片、PRJ、PDF 或工艺文件</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            每批最多 20 个文件，单个不超过 20MB。图片可选择 AI 自动提取或人工填写字段；
            AI 结果确认后进入检索，人工填写保存后直接进入检索。
          </p>
          <Input
            className="mt-4 bg-white"
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.dxf,.prj,.pdf,.ai,.dst,.pes,.plt,.zip"
            disabled={busy}
            onChange={addFiles}
          />
        </div>
        {drafts.length > 0 && <div className="space-y-3">
          {drafts.map((draft: UploadDraft, index: number) =>
            <section key={draft.key} className="archive-upload-item">
              <div className="flex items-start gap-3">
                <span className="archive-file-icon">
                  {draft.file.name.split('.').pop()?.toUpperCase() || 'FILE'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {index + 1}. {draft.file.name}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatBytes(draft.file.size)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`移除 ${draft.file.name}`}
                  disabled={busy}
                  onClick={() => removeDraft(draft.key)}
                >
                  <Trash2 />
                </Button>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
                <label className="grid gap-2 text-xs">
                  资料用途
                  <Select
                    value={draft.kind}
                    onValueChange={(value: AssetKind) =>
                      updateDraft(draft.key, {
                        kind: value,
                        relatedAssetId: value === 'pattern_preview'
                          ? draft.relatedAssetId
                          : '',
                      })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ASSET_KINDS.map((kind: AssetKind) =>
                        <SelectItem key={kind} value={kind}>
                          {ASSET_KIND_LABELS[kind]}
                        </SelectItem>,
                      )}
                    </SelectContent>
                  </Select>
                </label>
                <label className="grid gap-2 text-xs">
                  版本 / 尺码
                  <Input
                    value={draft.version}
                    maxLength={100}
                    onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                      updateDraft(draft.key, { version: event.target.value })}
                  />
                </label>
              </div>
              {draft.kind === 'pattern_preview' && <label className="mt-3 grid gap-2 text-xs">
                关联版型原件
                <Select
                  value={draft.relatedAssetId || 'none'}
                  onValueChange={(value: string) =>
                    updateDraft(draft.key, {
                      relatedAssetId: value === 'none' ? '' : value,
                    })}
                >
                  <SelectTrigger><SelectValue placeholder="选择对应的 PRJ 版本" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">暂不关联</SelectItem>
                    {patternAssets.map((asset) =>
                      <SelectItem key={asset.id} value={asset.id}>
                        {asset.name} · {asset.version}
                      </SelectItem>,
                    )}
                  </SelectContent>
                </Select>
              </label>}
              {canAnalyzeDraft(draft) && <div className="mt-3 rounded-md border border-primary/20 bg-primary/[0.025] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium">图片字段</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      自动提取后需人工确认；人工填写会直接进入检索。
                    </p>
                  </div>
                  <Tabs
                    value={draft.analysisMode}
                    onValueChange={(value: string) => {
                      if (value === 'ai' || value === 'manual') {
                        updateDraft(draft.key, { analysisMode: value });
                      }
                    }}
                  >
                    <TabsList className="grid grid-cols-2">
                      <TabsTrigger value="ai">
                        <Sparkles className="mr-1.5 size-3.5" />AI 自动提取
                      </TabsTrigger>
                      <TabsTrigger value="manual">
                        <PenLine className="mr-1.5 size-3.5" />人工填写
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
                {draft.analysisMode === 'manual' && <div className="mt-3 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-2 text-xs">
                      品类
                      <Input
                        value={draft.manualCategory}
                        maxLength={100}
                        placeholder="例如 衬衫"
                        onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                          updateDraft(draft.key, { manualCategory: event.target.value })}
                      />
                    </label>
                    <label className="grid gap-2 text-xs">
                      适用分类
                      <Input
                        value={draft.manualGender}
                        maxLength={100}
                        placeholder="例如 男装"
                        onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                          updateDraft(draft.key, { manualGender: event.target.value })}
                      />
                    </label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
                    <label className="grid gap-2 text-xs">
                      标准标签
                      <Input
                        value={draft.manualTags}
                        maxLength={2000}
                        placeholder="例如 短袖,翻领,纯色"
                        onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                          updateDraft(draft.key, { manualTags: event.target.value })}
                      />
                    </label>
                    <label className="grid gap-2 text-xs">
                      主色
                      <Input
                        value={draft.manualColor}
                        maxLength={200}
                        placeholder="例如 白色"
                        onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                          updateDraft(draft.key, { manualColor: event.target.value })}
                      />
                    </label>
                  </div>
                  <label className="grid gap-2 text-xs">
                    图片描述
                    <Textarea
                      value={draft.manualDescription}
                      rows={2}
                      maxLength={500}
                      placeholder="例如 白色短袖衬衫，常规版型，正面成衣图"
                      onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
                        updateDraft(draft.key, { manualDescription: event.target.value })}
                    />
                  </label>
                  <label className="flex items-start gap-2 text-xs">
                    <Checkbox
                      className="mt-0.5"
                      checked={draft.syncStyleFields}
                      onCheckedChange={(checked: boolean | 'indeterminate') =>
                        updateDraft(draft.key, { syncStyleFields: checked === true })}
                    />
                    <span>
                      同时回填款式档案中为空的品类、适用分类和主色
                      <span className="mt-1 block text-muted-foreground">
                        不覆盖员工已经填写的内容。
                      </span>
                    </span>
                  </label>
                </div>}
              </div>}
              <details className="mt-3 rounded-md bg-muted/40 px-3 py-2">
                <summary className="cursor-pointer text-xs text-muted-foreground">
                  单文件备注
                </summary>
                <Textarea
                  className="mt-3"
                  value={draft.notes}
                  rows={2}
                  maxLength={2000}
                  placeholder="例如 正面成衣图、客户确认版、M 码尺寸表"
                  onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
                    updateDraft(draft.key, { notes: event.target.value })}
                />
              </details>
            </section>,
          )}
        </div>}
      </div> : <div className="space-y-4">
        <label className="grid gap-2 text-sm">
          文件名称（包含扩展名）
          <Input
            value={driveName}
            placeholder="例如 B0294.prj"
            maxLength={255}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
              setDriveName(event.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm">
          飞书云盘文件链接
          <Input
            value={driveUrl}
            placeholder="https://…feishu.cn/file/…"
            maxLength={2000}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
              setDriveUrl(event.target.value)}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-sm">
            资料用途
            <Select
              value={driveKind}
              onValueChange={(value: AssetKind) => setDriveKind(value)}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ASSET_KINDS.map((kind: AssetKind) =>
                <SelectItem key={kind} value={kind}>
                  {ASSET_KIND_LABELS[kind]}
                </SelectItem>,
              )}</SelectContent>
            </Select>
          </label>
          <label className="grid gap-2 text-sm">
            版本 / 尺码
            <Input
              value={driveVersion}
              maxLength={100}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                setDriveVersion(event.target.value)}
            />
          </label>
        </div>
        {driveKind === 'pattern_preview' && <label className="grid gap-2 text-sm">
          关联版型原件
          <Select
            value={driveRelatedAssetId || 'none'}
            onValueChange={(value: string) =>
              setDriveRelatedAssetId(value === 'none' ? '' : value)}
          >
            <SelectTrigger><SelectValue placeholder="选择对应的 PRJ 版本" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">暂不关联</SelectItem>
              {patternAssets.map((asset) =>
                <SelectItem key={asset.id} value={asset.id}>
                  {asset.name} · {asset.version}
                </SelectItem>,
              )}
            </SelectContent>
          </Select>
        </label>}
        <label className="grid gap-2 text-sm">
          资料备注
          <Textarea
            value={driveNotes}
            rows={3}
            maxLength={2000}
            onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
              setDriveNotes(event.target.value)}
          />
        </label>
      </div>}

      {busy && source === 'app' && <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
        <Loader2 className="mr-2 inline size-4 animate-spin" />
        正在处理 {progress.done}/{progress.total} 个文件
      </div>}
      {outcomes.length > 0 && <div className="space-y-2 rounded-md border p-3" aria-live="polite">
        {outcomes.map((outcome: Outcome, index: number) =>
          <div key={`${outcome.name}-${index}`} className="flex gap-2 text-xs">
            {outcome.success
              ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
              : <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />}
            <div className="min-w-0">
              <p className="break-words font-medium">{outcome.name}</p>
              <p className="mt-1 text-muted-foreground">{outcome.message}</p>
            </div>
          </div>,
        )}
      </div>}
      <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => onOpenChange(false)}
        >
          取消
        </Button>
        <Button
          type="button"
          disabled={busy || (source === 'app' ? !drafts.length : !driveName || !driveUrl)}
          onClick={() => void (source === 'app' ? submitFiles() : submitDrive())}
        >
          {busy ? <Loader2 className="animate-spin" /> : <FileIcon />}
          {busy ? '正在入库…' : '确认入库'}
        </Button>
      </div>
    </DialogContent>
  </Dialog>;
};
