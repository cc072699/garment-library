import React, { useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { GarmentAsset } from '@shared/api.interface';
import { useStyleMutations } from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Textarea } from '@client/src/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@client/src/components/ui/dialog';

interface AiReviewDialogProps {
  styleId: string;
  asset: GarmentAsset;
  onClose: () => void;
}

export const AiReviewDialog: React.FC<AiReviewDialogProps> = ({
  styleId,
  asset,
  onClose,
}) => {
  const api = useStyleMutations();
  const [tags, setTags] = useState(asset.aiTags);
  const [description, setDescription] = useState(asset.aiDescription);
  const busy = api.reviewAi.isPending;
  const review = async (action: 'confirm' | 'clear') => {
    try {
      await api.reviewAi.mutateAsync({
        id: styleId,
        assetId: asset.id,
        body: { action, tags, description },
      });
      toast.success(action === 'confirm' ? 'AI 标签已确认并加入检索' : '已忽略这张图片的 AI 标签');
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'AI 标签保存失败'));
    }
  };

  return <Dialog open onOpenChange={(open) => {
    if (!open && !busy) onClose();
  }}>
    <DialogContent className="max-w-xl">
      <DialogHeader>
        <DialogTitle>确认图片标签</DialogTitle>
        <DialogDescription>
          AI 结果只有确认后才会进入款式检索。可先修改，再保存。
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4">
        <div className="rounded-md bg-muted/50 px-4 py-3">
          <p className="text-xs font-medium">{asset.name}</p>
          <p className="mt-1 text-xs text-muted-foreground">{asset.version}</p>
        </div>
        <label className="grid gap-2 text-sm">
          标准标签
          <Input
            value={tags}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
              setTags(event.target.value)}
            placeholder="例如 无袖,V领,短款"
            maxLength={2000}
          />
          <span className="text-xs text-muted-foreground">
            使用逗号分隔。系统会自动统一 V字领、U形领等常见写法。
          </span>
        </label>
        <label className="grid gap-2 text-sm">
          图片描述
          <Textarea
            value={description}
            onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
              setDescription(event.target.value)}
            rows={4}
            maxLength={500}
            placeholder="补充图片中可观察到的款式特征"
          />
        </label>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => void review('clear')}
        >
          <X />忽略 AI 标签
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onClose}
        >
          取消
        </Button>
        <Button
          type="button"
          disabled={busy || (!tags.trim() && !description.trim())}
          onClick={() => void review('confirm')}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Check />}
          确认并加入检索
        </Button>
      </div>
    </DialogContent>
  </Dialog>;
};
