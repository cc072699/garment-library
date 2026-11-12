import type { AssetKind, RequiredKind, StyleStatus } from './api.interface';

export const TOP_CATEGORIES = ['上衣','背心','衬衫','T恤','西装','外套','卫衣','毛衣','连衣裙'];
export const BOTTOM_CATEGORIES = ['裤装','裙装','裤子','半裙','短裤','长裤'];
export const PHOTO_KINDS = ['garment','design','detail','print','embroidery','other'];
export const IMAGE_EXTENSIONS = ['jpg','jpeg','png','webp'];
interface AssetSummary { extension: string; kind: string }
export function inferAssetKind(
  fileName: string,
  preferredKind: AssetKind = 'other',
): AssetKind {
  const extension: string = fileName.split('.').pop()?.toLowerCase() || '';
  const image: boolean = IMAGE_EXTENSIONS.includes(extension);
  const pattern: boolean = ['prj', 'dxf', 'plt'].includes(extension);
  const preferredCompatible: boolean =
    preferredKind === 'pattern_preview' ? image || extension === 'pdf' :
    preferredKind === 'garment' ? image :
    preferredKind === 'pattern' ? pattern :
    preferredKind === 'size_sheet' ? image || extension === 'pdf' :
    preferredKind === 'design' ? image || extension === 'ai' :
    preferredKind === 'craft' ? true :
    preferredKind === 'detail' ? image :
    preferredKind === 'embroidery' ? image || ['dst', 'pes'].includes(extension) :
    preferredKind === 'print' ? image || extension === 'ai' :
    false;
  if (preferredCompatible) return preferredKind;
  if (image) return 'garment';
  if (pattern) return 'pattern';
  if (extension === 'ai') return 'design';
  if (['dst', 'pes'].includes(extension)) return 'embroidery';
  return 'other';
}
export interface MockMarkedRecord {
  dataKind?: string | null;
  code?: string;
  name?: string;
  tags?: string;
  notes?: string;
  brand?: string;
}
export function isMockRecord(value: MockMarkedRecord): boolean {
  if (value.dataKind) return value.dataKind === 'mock';
  const text = [value.code, value.name, value.tags, value.notes, value.brand].filter(Boolean).join(' ');
  return /\[MOCK\]/iu.test(text) || /(?:^|[\s,，;；|_-])MOCK(?:$|[\s,，;；|_-])/iu.test(text);
}
export const COLLECTION_FILTER_KEYS = [
  'category', 'brand', 'season', 'gender', 'dataKind', 'importBatch',
] as const;
export type CollectionFilterKey = (typeof COLLECTION_FILTER_KEYS)[number];
export type CollectionFilters = Partial<Record<CollectionFilterKey, string | null>>;
export function collectionFilterEntries(filters: CollectionFilters): [CollectionFilterKey, string][] {
  return COLLECTION_FILTER_KEYS.flatMap((key) => {
    const value = filters[key]?.trim();
    return value ? [[key, value] as [CollectionFilterKey, string]] : [];
  });
}
export function matchesCollection(style: CollectionFilters, filters: CollectionFilters): boolean {
  return collectionFilterEntries(filters).every(([key, value]) =>
    (key === 'dataKind' ? style[key] || 'unclassified' : style[key]) === value);
}
export function styleUsageLabel(status: StyleStatus): string {
  return status === 'archived' ? '已归档' : '使用中';
}
export function completenessLabel(missingCount: number): string {
  return missingCount > 0 ? `缺 ${missingCount} 项` : '资料齐套';
}
export function assetFlags(assets: AssetSummary[]): RequiredKind[] {
  return [
    assets.some((a)=>IMAGE_EXTENSIONS.includes(a.extension)&&PHOTO_KINDS.includes(a.kind)) ? 'garment' : '',
    assets.some((a)=>['prj','dxf','plt'].includes(a.extension)) ? 'pattern' : '',
    assets.some((a)=>a.kind==='size_sheet') ? 'size_sheet' : '',
    assets.some((a)=>['craft','embroidery','print'].includes(a.kind)) ? 'craft' : '',
  ].filter((v): v is RequiredKind => !!v);
}
export function missingKinds(assets: AssetSummary[],required: RequiredKind[]): RequiredKind[] {
  const flags=assetFlags(assets);
  return required.filter((kind)=>!flags.includes(kind));
}
export function inSystemCollection(category: string, id: string): boolean {
  if(id==='tops')return TOP_CATEGORIES.includes(category);
  if(id==='bottoms')return BOTTOM_CATEGORIES.includes(category);
  return !TOP_CATEGORIES.includes(category)&&!BOTTOM_CATEGORIES.includes(category);
}
export function isOwnedUploadPath(userId: string, filePath: string): boolean {
  if (!userId || !filePath) return false;
  const normalized: string = filePath.replace(/^\/+/u, '');
  const prefix: string = `library/${userId}/`;
  if (!normalized.startsWith(prefix)) return false;
  if (normalized.includes('\\') || normalized.includes('\0')) return false;
  const rest: string = normalized.slice(prefix.length);
  return !!rest && !rest.split('/').some(
    (segment: string) => !segment || segment === '.' || segment === '..',
  );
}
export function csvCell(value: string): string {
  const safe=/^(?:[\t\r]|\s*[=+@\-])/u.test(value) ? "'"+value : value;
  return '"'+safe.replace(/"/gu,'""')+'"';
}
