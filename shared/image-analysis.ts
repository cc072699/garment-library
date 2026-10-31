import type { ImageAnalysis } from './api.interface';

export const IMAGE_ANALYSIS_PROMPT_VERSION = 'garment-image-tags-v2';

const TAG_ALIASES: Record<string, string> = {
  'V字领': 'V领',
  'V形领': 'V领',
  'V型领': 'V领',
  'U字领': 'U领',
  'U形领': 'U领',
  'U型领': 'U领',
  '圆领口': '圆领',
  '无袖设计': '无袖',
  '长袖设计': '长袖',
  '短袖设计': '短袖',
  '单排扣门襟': '单排扣',
  '双排扣门襟': '双排扣',
  '常规版型': '直筒',
  '常规长度': '常规',
  '纯色设计': '纯色',
};

export function splitTagText(value: string | null | undefined): string[] {
  if (!value) return [];
  return [...new Set(value
    .split(/[,，、;；/|]+/u)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 20))];
}

export function normalizeTag(value: string): string {
  const compact = value.trim().replace(/\s+/gu, '').slice(0, 40);
  return TAG_ALIASES[compact] || compact;
}

export function normalizeTags(value: string | null | undefined): string {
  return [...new Set(
    splitTagText(value).map(normalizeTag).filter(Boolean),
  )].slice(0, 12).join(',');
}

export function mergeTags(...values: Array<string | null | undefined>): string {
  const unique: string[] = [];
  for (const value of values) {
    for (const tag of splitTagText(value)) {
      const normalized: string = normalizeTag(tag);
      if (normalized && !unique.includes(normalized)) unique.push(normalized);
    }
  }
  return unique.slice(0, 12).join(',');
}

export function normalizeImageAnalysis(value: Partial<ImageAnalysis> | null | undefined): ImageAnalysis {
  return {
    category: String(value?.category || '').trim().slice(0, 40),
    gender: String(value?.gender || '').trim().slice(0, 40),
    tags: normalizeTags(value?.tags),
    color: String(value?.color || '').trim().slice(0, 80),
    description: String(value?.description || '').trim().slice(0, 500),
  };
}
