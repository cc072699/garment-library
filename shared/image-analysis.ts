import type { ImageAnalysis, StyleInput } from './api.interface';

export const IMAGE_ANALYSIS_PROMPT_VERSION = 'garment-image-tags-v3';

// Only observable fields may be auto-filled. Identity and production facts never enter this mapping.
export function imageStylePatch(
  analysis: ImageAnalysis,
  current: Partial<StyleInput>,
  previous: Partial<StyleInput> = {},
): Partial<StyleInput> {
  const patch: Partial<StyleInput> = {};
  for (const key of ['name', 'category', 'gender', 'color', 'tags', 'garmentType', 'silhouette'] as const) {
    const value = analysis[key];
    if (!value) continue;
    if (!current[key] || current[key] === '其他' || current[key] === '未分类' ||
      (previous[key] !== undefined && current[key] === previous[key])) patch[key] = value;
  }
  return patch;
}

export function imageAnalysisAdvice(analysis: ImageAnalysis): string {
  return [
    analysis.seasonSuggestion && `适穿季节建议（待核）：${analysis.seasonSuggestion}`,
    analysis.materialAppearance && `面料观感（待核）：${analysis.materialAppearance}`,
    analysis.uncertainties && `识图待核：${analysis.uncertainties}`,
  ].filter(Boolean).join('\n');
}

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

const CATEGORY_GROUPS: Record<string, string[]> = {
  背心: ['背心', '马甲', '吊带背心', '针织背心'],
  衬衫: ['衬衫', '衬衣'],
  T恤: ['T恤', 'T恤衫', 'T-shirt', '短袖上衣'],
  卫衣: ['卫衣', '连帽衫'],
  毛衣: ['毛衣', '针织衫'],
  西装: ['西装', '西服'],
  外套: ['外套', '大衣', '夹克', '风衣'],
  连衣裙: ['连衣裙'],
  裤装: ['裤装', '裤子', '长裤', '短裤', '牛仔裤', '休闲裤'],
  裙装: ['裙装', '半裙', '长裙', '短裙', '裙子', '连衣裙'],
};

const CATEGORY_SYNONYMS: Record<string, string> = {
  马甲: '背心',
  吊带背心: '背心',
  针织背心: '背心',
  衬衣: '衬衫',
  T恤衫: 'T恤',
  'T-shirt': 'T恤',
  连帽衫: '卫衣',
  针织衫: '毛衣',
  西服: '西装',
  半裙: '裙装',
  裙子: '裙装',
  裤子: '裤装',
  长裤: '裤装',
  短裤: '裤装',
  牛仔裤: '裤装',
  休闲裤: '裤装',
};

const CATEGORY_ALIASES: Record<string, string> = Object.fromEntries(
  Object.entries(CATEGORY_SYNONYMS).map(([alias, canonical]) => [
    normalizeComparableText(alias),
    canonical,
  ]),
);

function normalizeComparableText(value: string): string {
  return value.trim().replace(/\s+/gu, '').toLocaleLowerCase('zh-CN');
}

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

export function tagSearchTerms(value: string): string[] {
  const normalized: string = normalizeTag(value);
  if (!normalized) return [];
  return [...new Set([
    normalized,
    ...Object.entries(TAG_ALIASES)
      .filter(([, tag]) => tag === normalized)
      .map(([alias]) => alias),
  ])];
}

export function normalizeSearchText(value: string | null | undefined): string {
  let normalized: string = String(value || '')
    .replace(/\s+/gu, '')
    .toLocaleLowerCase('zh-CN');
  for (const [alias, tag] of Object.entries(TAG_ALIASES)) {
    normalized = normalized.split(alias.toLocaleLowerCase('zh-CN')).join(
      tag.toLocaleLowerCase('zh-CN'),
    );
  }
  return normalized;
}

export function normalizeTags(value: string | null | undefined): string {
  return [...new Set(
    splitTagText(value).map(normalizeTag).filter(Boolean),
  )].slice(0, 20).join(',');
}

export function mergeTags(...values: Array<string | null | undefined>): string {
  const unique: string[] = [];
  for (const value of values) {
    for (const tag of splitTagText(value)) {
      const normalized: string = normalizeTag(tag);
      if (normalized && !unique.includes(normalized)) unique.push(normalized);
    }
  }
  return unique.slice(0, 20).join(',');
}

export function normalizeImageAnalysis(value: Partial<ImageAnalysis> | null | undefined): ImageAnalysis {
  return {
    name: String(value?.name || '').trim().slice(0, 200),
    garmentType: String(value?.garmentType || '').trim().slice(0, 120),
    silhouette: String(value?.silhouette || '').trim().slice(0, 120),
    seasonSuggestion: String(value?.seasonSuggestion || '').trim().slice(0, 100),
    materialAppearance: String(value?.materialAppearance || '').trim().slice(0, 200),
    uncertainties: String(value?.uncertainties || '').trim().slice(0, 300),
    category: String(value?.category || '').trim().slice(0, 40),
    gender: String(value?.gender || '').trim().slice(0, 40),
    tags: normalizeTags(value?.tags),
    color: String(value?.color || '').trim().slice(0, 80),
    description: String(value?.description || '').trim().slice(0, 500),
  };
}

export type CategoryMatchLevel = 'exact' | 'partial' | 'none';

export function categoryExactSearchTerms(value: string | null | undefined): string[] {
  const requested: string = String(value || '').trim();
  if (!requested) return [];
  const canonical: string = CATEGORY_ALIASES[normalizeComparableText(requested)] || requested;
  return [...new Set([
    canonical,
    ...Object.entries(CATEGORY_SYNONYMS)
      .filter(([, target]) => target === canonical)
      .map(([alias]) => alias),
  ])];
}

export function categorySearchTerms(value: string | null | undefined): string[] {
  const requested: string = String(value || '').trim();
  if (!requested) return [];
  const canonical: string = CATEGORY_ALIASES[normalizeComparableText(requested)] || requested;
  return [...new Set([
    ...categoryExactSearchTerms(canonical),
    ...(CATEGORY_GROUPS[canonical] || []),
  ])];
}

export function matchCategoryLevel(
  styleCategory: string | null | undefined,
  requestedCategory: string | null | undefined,
): CategoryMatchLevel {
  const style: string = normalizeComparableText(String(styleCategory || ''));
  const requested: string = normalizeComparableText(String(requestedCategory || ''));
  if (!style || !requested) return 'none';
  const exactTerms: string[] = categoryExactSearchTerms(requested)
    .map(normalizeComparableText);
  if (exactTerms.includes(style)) return 'exact';
  const relatedTerms: string[] = categorySearchTerms(requested)
    .map(normalizeComparableText);
  return relatedTerms.some((term: string) => style.includes(term) || term.includes(style))
    ? 'partial'
    : 'none';
}

export interface SearchRelevanceInput {
  requestedCategory?: string;
  requestedTags: string[];
  styleCategory: string;
  manualTags: string;
  aiTags: string;
  descriptiveText: string;
}

export interface SearchRelevanceResult {
  matchedTags: string[];
  descriptiveTags: string[];
  matchReasons: string[];
  matchScore: number;
}

export function calculateSearchRelevance(
  input: SearchRelevanceInput,
): SearchRelevanceResult {
  const requestedCategory: string = String(input.requestedCategory || '').trim();
  const requestedTags: string[] = [...new Set(
    input.requestedTags.map(normalizeTag).filter(Boolean),
  )];
  const availableTags: string[] = splitTagText(
    mergeTags(input.manualTags, input.aiTags),
  );
  const matchedTags: string[] = requestedTags.filter(
    (tag: string) => availableTags.includes(tag),
  );
  const normalizedDescription: string = normalizeSearchText(input.descriptiveText);
  const descriptiveTags: string[] = requestedTags.filter((tag: string) =>
    !matchedTags.includes(tag) &&
    normalizedDescription.includes(normalizeSearchText(tag)),
  );
  const categoryLevel: CategoryMatchLevel = matchCategoryLevel(
    input.styleCategory,
    requestedCategory,
  );

  let score = 0;
  if (requestedCategory) {
    if (categoryLevel === 'exact') score += 50;
    else if (categoryLevel === 'partial') score += 30;
  }
  if (requestedTags.length) {
    const exactRatio: number = matchedTags.length / requestedTags.length;
    const descriptiveRatio: number = descriptiveTags.length / requestedTags.length;
    score += exactRatio * (requestedCategory ? 50 : 90);
    score += descriptiveRatio * 10;
  } else if (requestedCategory) {
    score = categoryLevel === 'exact' ? 100 : categoryLevel === 'partial' ? 70 : 0;
  }

  const matchReasons: string[] = [];
  if (categoryLevel === 'exact') {
    matchReasons.push(`同品类：${input.styleCategory}`);
  } else if (categoryLevel === 'partial') {
    matchReasons.push(`相近品类：${input.styleCategory}`);
  }
  if (matchedTags.length) matchReasons.push(`精确标签：${matchedTags.join('、')}`);
  if (descriptiveTags.length) {
    matchReasons.push(`描述相关：${descriptiveTags.join('、')}`);
  }

  return {
    matchedTags,
    descriptiveTags,
    matchReasons,
    matchScore: Math.max(0, Math.min(100, Math.round(score))),
  };
}
