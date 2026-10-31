import type { RequiredKind } from './api.interface';

export const TOP_CATEGORIES = ['上衣','背心','衬衫','T恤','西装','外套','卫衣','毛衣','连衣裙'];
export const BOTTOM_CATEGORIES = ['裤装','裙装','裤子','半裙','短裤','长裤'];
export const PHOTO_KINDS = ['garment','design','detail','print','embroidery','other'];
export const IMAGE_EXTENSIONS = ['jpg','jpeg','png','webp'];
interface AssetSummary { extension: string; kind: string }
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
export function csvCell(value: string): string {
  const safe=/^(?:[\t\r]|\s*[=+@\-])/u.test(value) ? "'"+value : value;
  return '"'+safe.replace(/"/gu,'""')+'"';
}
