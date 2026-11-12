import React, { useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { GarmentAsset, ImageAnalysisSource } from '@shared/api.interface';
import { useStyleMutations } from '@client/src/api/library';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { Button } from '@client/src/components/ui/button';
import { Checkbox } from '@client/src/components/ui/checkbox';
import { Input } from '@client/src/components/ui/input';
import { Textarea } from '@client/src/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@client/src/components/ui/dialog';

interface AiReviewDialogProps {
  styleId: string;
  asset: GarmentAsset;
  analysisSource: ImageAnalysisSource;
  onClose: () => void;
}

export const AiReviewDialog: React.FC<AiReviewDialogProps> = ({
  styleId,
  asset,
  analysisSource,
  onClose,
}) => {
  const api = useStyleMutations();
  const [category, setCategory] = useState(asset.aiCategory);
  const [gender, setGender] = useState(asset.aiGender);
  const [tags, setTags] = useState(asset.aiTags);
  const [color, setColor] = useState(asset.aiColor);
  const [description, setDescription] = useState(asset.aiDescription);
  const [syncStyleFields, setSyncStyleFields] = useState(true);
  const busy = api.reviewAi.isPending;
  const aiMode = analysisSource === 'ai';
  const hasFields = !!(category || gender || tags || color || description);

  const review = async (action: 'confirm' | 'clear') => {
    try {
      await api.reviewAi.mutateAsync({
        id: styleId,
        assetId: asset.id,
        body: {
          action,
          category,
          gender,
          tags,
          color,
          description,
          analysisSource,
          syncStyleFields,
        },
      });
      toast.success(
        action === 'confirm'
          ? aiMode ? 'AI 识别结果已确认并加入检索' : '图片标签已保存并加入检索'
          : '已清空这张图片的检索字段',
      );
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '图片标签保存失败'));
    }
  };

  return <Dialog open onOpenChange={(open) => {
    if (!open && !busy) onClose();
  }}>
    <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{aiMode ? '确认 AI 识别结果' : '人工标注图片'}</DialogTitle>
        <DialogDescription>
          {aiMode
            ? 'AI 结果只有确认后才会进入款式检索。请核对并修正品类、适用分类、标签、主色和描述。'
            : '人工填写的字段保存后直接进入检索。系统只回填款式档案中仍为空的品类、适用分类和主色。'}
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4">
        <div className="rounded-md bg-muted/50 px-4 py-3">
          <p className="text-xs font-medium">{asset.name}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {asset.version} · {aiMode ? 'AI 识别' : '人工标注'}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-sm">
            品类
            <Input
              value={category}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                setCategory(event.target.value)}
              placeholder="例如 衬衫"
              maxLength={100}
            />
          </label>
          <label className="grid gap-2 text-sm">
            适用分类
            <Input
              value={gender}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                setGender(event.target.value)}
              placeholder="例如 男装"
              maxLength={100}
            />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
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
              使用逗号分隔，系统会自动统一常见写法。
            </span>
          </label>
          <label className="grid gap-2 text-sm">
            主色
            <Input
              value={color}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                setColor(event.target.value)}
              placeholder="例如 浅灰色"
              maxLength={200}
            />
          </label>
        </div>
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
        <label className="flex items-start gap-3 rounded-md border px-4 py-3 text-sm">
          <Checkbox
            className="mt-0.5"
            checked={syncStyleFields}
            onCheckedChange={(checked: boolean | 'indeterminate') =>
              setSyncStyleFields(checked === true)}
          />
          <span>
            同步空白款式字段
            <span className="mt-1 block text-xs leading-5 text-muted-foreground">
              仅当款式档案的品类为“其他”、适用分类为“未分类”或主色为空时回填，不覆盖已有内容。
            </span>
          </span>
        </label>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => void review('clear')}
        >
          <X />清空检索字段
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
          disabled={busy || !hasFields}
          onClick={() => void review('confirm')}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Check />}
          {aiMode ? '确认并加入检索' : '保存并加入检索'}
        </Button>
      </div>
    </DialogContent>
  </Dialog>;
};
