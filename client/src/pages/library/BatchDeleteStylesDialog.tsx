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

const CONFIRM_PHRASE = '确定本次删除';

interface BatchDeleteStylesDialogProps {
  ids: string[];
  styleCodes: string[];
  onClose: () => void;
  onDeleted: () => void;
}

export const BatchDeleteStylesDialog: React.FC<BatchDeleteStylesDialogProps> = ({
  ids,
  styleCodes,
  onClose,
  onDeleted,
}) => {
  const api = useStyleMutations();
  const [confirmText, setConfirmText] = React.useState('');
  const matched: boolean = confirmText.trim() === CONFIRM_PHRASE;

  const confirmDelete = async (
    event: React.MouseEvent<HTMLButtonElement>,
  ): Promise<void> => {
    event.preventDefault();
    if (!matched || api.deleteStyles.isPending || !ids.length) return;
    try {
      const result = await api.deleteStyles.mutateAsync(ids);
      if (result.failed.length > 0) {
        const first = result.failed[0];
        toast.warning(
          `已删除 ${result.deleted} 个款式，${result.failed.length} 个未删除${
            first ? `（${first.styleCode || '未知款号'}：${first.message}）` : ''
          }`,
          { duration: 8000 },
        );
      } else if (result.storageFailed > 0) {
        toast.warning(
          `已删除 ${result.deleted} 个款式，但有 ${result.storageFailed} 个存储文件清理失败，请联系管理员`,
        );
      } else {
        toast.success(
          `已删除 ${result.deleted} 个款式${
            result.deletedAssets ? ` 及 ${result.deletedAssets} 份资料` : ''
          }`,
        );
      }
      onDeleted();
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '批量删除失败，请重试'));
    }
  };

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !api.deleteStyles.isPending) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-destructive" />
            批量删除 {ids.length} 个款式档案？
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-3 leading-6">
            {styleCodes.length > 0 && (
              <span className="block break-words">
                将删除：{styleCodes.slice(0, 8).join('、')}
                {styleCodes.length > 8 ? ` 等 ${styleCodes.length} 个款式` : ''}
              </span>
            )}
            <span className="block">
              将永久删除所选款式的档案和全部资料记录；本地上传的文件会从应用存储中一并清理，
              资料库内无法恢复。云盘链接资料只删除登记记录，飞书云盘原文件不受影响。
            </span>
            <span className="block text-amber-700">
              如果只是暂时不需要，请使用“归档款式”，归档不会删除任何原件。
            </span>
            <span className="block">
              确认批量删除请输入
              <strong className="text-foreground">「{CONFIRM_PHRASE}」</strong>：
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Input
          autoFocus
          value={confirmText}
          disabled={api.deleteStyles.isPending}
          placeholder={CONFIRM_PHRASE}
          aria-label={`输入 ${CONFIRM_PHRASE} 确认批量删除`}
          onChange={(event) => setConfirmText(event.target.value)}
        />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={api.deleteStyles.isPending}>
            取消
          </AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: 'destructive' })}
            disabled={!matched || api.deleteStyles.isPending || !ids.length}
            onClick={(event) => void confirmDelete(event)}
          >
            {api.deleteStyles.isPending
              ? <Loader2 className="animate-spin" />
              : <Trash2 />}
            {api.deleteStyles.isPending ? '正在删除' : `永久删除 ${ids.length} 个`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
