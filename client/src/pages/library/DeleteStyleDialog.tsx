import React from 'react';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStyleMutations } from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { buttonVariants } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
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

interface DeleteStyleDialogProps {
  styleId: string;
  styleCode: string;
  styleName: string;
  assetCount: number;
  onClose: () => void;
  onDeleted: () => void;
}

export const DeleteStyleDialog: React.FC<DeleteStyleDialogProps> = ({
  styleId,
  styleCode,
  styleName,
  assetCount,
  onClose,
  onDeleted,
}) => {
  const api = useStyleMutations();
  const [confirmText, setConfirmText] = React.useState('');
  const matched: boolean = confirmText.trim() === styleCode;

  const confirmDelete = async (
    event: React.MouseEvent<HTMLButtonElement>,
  ): Promise<void> => {
    event.preventDefault();
    if (!matched || api.deleteStyle.isPending) return;
    try {
      const result = await api.deleteStyle.mutateAsync(styleId);
      if (result.storageFailed > 0) {
        toast.warning(
          `款式已删除，但有 ${result.storageFailed} 个存储文件清理失败，请联系管理员`,
        );
      } else {
        toast.success(
          `已删除款式 ${result.styleCode}${
            result.deletedAssets ? ` 及 ${result.deletedAssets} 份资料` : ''
          }`,
        );
      }
      onDeleted();
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '款式删除失败，请重试'));
    }
  };

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !api.deleteStyle.isPending) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-destructive" />
            删除整个款式档案？
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-3 leading-6">
            <span className="block">
              <strong className="text-foreground">{styleCode}</strong>
              {styleName && styleName !== styleCode ? ` · ${styleName}` : ''}
            </span>
            <span className="block">
              将永久删除该款式的档案记录
              {assetCount > 0 ? `和 ${assetCount} 份资料` : ''}
              ；本地上传的文件会从应用存储中一并清理，资料库内无法恢复。
              云盘链接资料只删除登记记录，飞书云盘原文件不受影响。
            </span>
            <span className="block text-amber-700">
              如果只是暂时不需要，请在批量管理中使用“归档”，归档不会删除任何原件。
            </span>
            <span className="block">
              确认删除请输入款号
              <strong className="text-foreground"> {styleCode}</strong>：
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Input
          autoFocus
          value={confirmText}
          disabled={api.deleteStyle.isPending}
          placeholder={styleCode}
          aria-label="输入款号确认删除"
          onChange={(event) => setConfirmText(event.target.value)}
        />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={api.deleteStyle.isPending}>
            取消
          </AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: 'destructive' })}
            disabled={!matched || api.deleteStyle.isPending}
            onClick={(event) => void confirmDelete(event)}
          >
            {api.deleteStyle.isPending
              ? <Loader2 className="animate-spin" />
              : <Trash2 />}
            {api.deleteStyle.isPending ? '正在删除' : '永久删除'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
