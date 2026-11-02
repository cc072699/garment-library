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
  onClose: () => void;
}

export const PrjPreviewDialog: React.FC<PrjPreviewDialogProps> = ({
  styleId,
  styleCode,
  styleName,
  asset,
  onClose,
}) => {
  const preview = usePrjPreview(styleId, asset.id, true);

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
            {asset.name} · 已读取文件内部坐标，尚未与 ET 官方显示完成校准。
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
              页面只能证明从文件中恢复出了坐标与线条，尚未证明它与当前款号、
              ET 官方画面或同款 PDF/DXF 一致。请先核对文件关联和纸样内容，
              不要据此制作或放码。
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

        {preview.isLoading && (
          <div className="archive-empty min-h-[420px]">
            <Loader2 className="size-6 animate-spin text-[#197e82]" />
            <p>正在读取 PRJ 纸样坐标...</p>
          </div>
        )}

        {preview.error && (
          <div className="workspace-ai-review-panel min-h-[280px] items-start">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold">
                <AlertTriangle className="size-4 text-amber-600" />
                当前文件无法安全预览
              </p>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                {getApiErrorMessage(
                  preview.error,
                  '未识别到可展示的 ET PRJ 轮廓。',
                )}
              </p>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                为避免把错误线条当成生产纸样，页面不会生成猜测结果。原件仍可下载。
              </p>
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

        {preview.data && (
          <DxfViewer preview={preview.data} defaultAllLines />
        )}
      </DialogContent>
    </Dialog>
  );
};
