import React from 'react';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { GarmentAsset } from '@shared/api.interface';
import { useStyleMutations } from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { buttonVariants } from '@client/src/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@client/src/components/ui/alert-dialog';

interface DeleteAssetDialogProps {
  styleId: string;
  asset: GarmentAsset;
  linkedPreviewNames: string[];
  onClose: () => void;
  onDeleted: () => void;
}

export const DeleteAssetDialog: React.FC<DeleteAssetDialogProps> = ({
  styleId,
  asset,
  linkedPreviewNames,
  onClose,
  onDeleted,
}) => {
  const api = useStyleMutations();
  const isDriveAsset: boolean = asset.storage === 'drive';

  const confirmDelete = async (
    event: React.MouseEvent<HTMLButtonElement>,
  ): Promise<void> => {
    event.preventDefault();
    if (api.deleteAsset.isPending) return;
    try {
      const result = await api.deleteAsset.mutateAsync({
        id: styleId,
        assetId: asset.id,
      });
      if (isDriveAsset) {
        toast.success('资料记录已删除，飞书云盘原文件保留');
      } else if (result.storageDeleted) {
        toast.success('资料记录和存储文件已删除');
      } else {
        toast.warning('资料记录已删除，但存储文件清理失败，请联系管理员');
      }
      onDeleted();
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '资料删除失败，请重试'));
    }
  };

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !api.deleteAsset.isPending) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-destructive" />
            删除这份资料？
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-3 leading-6">
            <span className="block">
              <strong className="text-foreground">{asset.name}</strong>
              {' · '}
              {asset.version}
            </span>
            <span className="block">
              {isDriveAsset
                ? '只删除资料库中的登记记录，不会删除飞书云盘中的原文件。'
                : '将同时删除妙搭应用存储中的实际文件，资料库内无法恢复。'}
            </span>
            {linkedPreviewNames.length > 0 && (
              <span className="block text-amber-700">
                有 {linkedPreviewNames.length} 个预览图正在关联此文件，删除后会解除关联：
                {linkedPreviewNames.join('、')}。
              </span>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={api.deleteAsset.isPending}>
            取消
          </AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: 'destructive' })}
            disabled={api.deleteAsset.isPending}
            onClick={(event) => void confirmDelete(event)}
          >
            {api.deleteAsset.isPending
              ? <Loader2 className="animate-spin" />
              : <Trash2 />}
            {api.deleteAsset.isPending ? '正在删除' : '确认删除'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
