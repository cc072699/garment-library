import type { DxfPreview } from './api.interface';

const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e10;
export function isDxfPreview(v: unknown): v is DxfPreview {
  if (!object(v) || typeof v.version !== 'string' || typeof v.encoding !== 'string' ||
      !Array.isArray(v.blocks) || !Array.isArray(v.layers) || !Array.isArray(v.warnings) ||
      v.blocks.length > 500 || v.layers.length > 100 || v.warnings.length > 100) return false;
  if (!v.layers.every((x: unknown) => typeof x === 'string') ||
      !v.warnings.every((x: unknown) => typeof x === 'string')) return false;
  let points = 0;
  for (const b of v.blocks) {
    if (!object(b) || typeof b.name !== 'string' || !Array.isArray(b.paths) || !Array.isArray(b.labels)) return false;
    if (b.paths.length > 20000 || b.labels.length > 20000) return false;
    for (const p of b.paths) {
      if (!object(p) || typeof p.layer !== 'string' || typeof p.closed !== 'boolean' || !Array.isArray(p.points)) return false;
      points += p.points.length;
      if (points > 200000 || !p.points.every((pt: unknown) => object(pt) && number(pt.x) && number(pt.y))) return false;
    }
    for (const label of b.labels) {
      if (!object(label) || !number(label.x) || !number(label.y) || !number(label.height) ||
          typeof label.text !== 'string' || typeof label.layer !== 'string') return false;
    }
  }
  return true;
}
