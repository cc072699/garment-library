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
  asset: GarmentAsset;
  onClose: () => void;
}

export const PrjPreviewDialog: React.FC<PrjPreviewDialogProps> = ({
  styleId,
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
          </DialogTitle>
          <DialogDescription>
            {asset.name} · 实验性读取轮廓坐标，生产制作请打开 ET 原件。
          </DialogDescription>
        </DialogHeader>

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
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-900">
              <span>
                当前版本已恢复轮廓和内部结构线；曲线细节、缝份、刀口和放码数据以 ET 为准。
              </span>
              {asset.url && (
                <Button size="sm" variant="outline" asChild>
                  <a href={asset.url} target="_blank" rel="noreferrer">
                    <Download />
                    下载原件
                  </a>
                </Button>
              )}
            </div>
            <DxfViewer preview={preview.data} defaultAllLines />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
