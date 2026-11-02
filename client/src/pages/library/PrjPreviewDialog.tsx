import React from 'react';
import {
  AlertTriangle,
  Download,
  Loader2,
  ScanLine,
} from 'lucide-react';
import type { GarmentAsset } from '@shared/api.interface';
import { usePrjPreview } from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { DxfViewer } from './DxfViewer';

interface PrjPreviewDialogProps {
  styleId: string;
  styleCode: string;
  styleName: string;
  asset: GarmentAsset;
  linkedPreviews: GarmentAsset[];
  onClose: () => void;
}

export const PrjPreviewDialog: React.FC<PrjPreviewDialogProps> = ({
  styleId,
  styleCode,
  styleName,
  asset,
  linkedPreviews,
  onClose,
}) => {
  const preview = usePrjPreview(styleId, asset.id, !asset.previewError);
  const linkedPdfs = linkedPreviews.filter((item) =>
    item.extension === 'pdf' && item.url);
  const hasLinkedPreviews = linkedPreviews.length > 0;

  return (
    <Dialog open onOpenChange={(open) => {
      if (!open) onClose();
    }}>
      <DialogContent className="max-h-[96vh] max-w-7xl overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="size-5 text-[#197e82]" />
            PRJ 参考预览
            <span className="workspace-badge pending">未校准</span>
          </DialogTitle>
          <DialogDescription>
            {asset.name} · 尝试读取内部几何；若格式不支持，将使用同包
            PDF/PLT 或下载原件核对。
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-900">
          <div className="max-w-3xl">
            <p className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="size-4" />
              能打开不等于内容正确
            </p>
            <p className="mt-1">
              当前档案：{styleCode}
              {styleName !== styleCode ? ` · ${styleName}` : ''}；PRJ 文件：{asset.name}。
            </p>
            <p>
              {hasLinkedPreviews
                ? `已关联 ${linkedPreviews.length} 份同一下载包资料。当前新结构 PRJ 可能无法恢复几何，同包 A4 PDF 是首选参考；这些资料仍未与 ET 官方画面完成保真校准。`
                : '网页不会猜测未识别格式的轮廓。请先核对文件关联和纸样内容，不要据此制作或放码。'}
            </p>
          </div>
          {asset.url && (
            <Button size="sm" variant="outline" asChild>
              <a href={asset.url} target="_blank" rel="noreferrer">
                <Download />
                下载原件
              </a>
            </Button>
          )}
        </div>

        {!asset.previewError && preview.isLoading && (
          <div className="archive-empty min-h-[420px]">
            <Loader2 className="size-6 animate-spin text-[#197e82]" />
            <p>正在读取 PRJ 纸样坐标...</p>
          </div>
        )}

        {(asset.previewError || preview.error) && (
          <div className="workspace-ai-review-panel min-h-[280px] items-start">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold">
                <AlertTriangle className="size-4 text-amber-600" />
                当前文件无法安全预览
              </p>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                {asset.previewError || getApiErrorMessage(
                  preview.error,
                  '未识别到可展示的 ET PRJ 轮廓。',
                )}
              </p>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                为避免把错误线条当成生产纸样，页面不会生成猜测结果。
                {hasLinkedPreviews
                  ? '可直接打开下方同包 PDF，或下载 PRJ/PLT 原件继续核对。'
                  : '原件仍可下载。'}
              </p>
              {linkedPdfs.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {linkedPdfs.map((item) => (
                    <Button key={item.id} size="sm" variant="outline" asChild>
                      <a href={item.url || ''} target="_blank" rel="noreferrer">
                        {item.name}
                      </a>
                    </Button>
                  ))}
                </div>
              )}
            </div>
            {asset.url && (
              <Button variant="outline" asChild>
                <a href={asset.url} target="_blank" rel="noreferrer">
                  <Download />
                  下载原件
                </a>
              </Button>
            )}
          </div>
        )}

        {!asset.previewError && preview.data && (
          <DxfViewer preview={preview.data} defaultAllLines />
        )}
      </DialogContent>
    </Dialog>
  );
};
