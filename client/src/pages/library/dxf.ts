import DxfParser from 'dxf-parser';
import type { DxfBlock, DxfLabel, DxfPath, DxfPoint, DxfPreview } from '@shared/api.interface';

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
const numeric = (v: unknown, fallback = 0): number => typeof v === 'number' && Number.isFinite(v) ? v : fallback;
const string = (v: unknown, fallback = ''): string => typeof v === 'string' ? v : fallback;
const point = (v: unknown): DxfPoint => record(v) ? { x: numeric(v.x), y: numeric(v.y) } : { x: 0, y: 0 };
const transform = (p: DxfPoint, m: Matrix): DxfPoint => ({
  x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5],
});
function multiply(a: Matrix, b: Matrix): Matrix {
  return [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3],
    a[1]*b[2]+a[3]*b[3], a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]];
}
function expandBulge(a: DxfPoint, b: DxfPoint, bulge: number): DxfPoint[] {
  if (Math.abs(bulge) < 1e-9) return [a];
  const dx = b.x-a.x, dy = b.y-a.y, length = Math.hypot(dx, dy);
  if (length < 1e-9) return [a];
  const theta = 4 * Math.atan(bulge);
  const offset = length * (1-bulge*bulge) / (4*bulge);
  const center = { x: (a.x+b.x)/2 - dy*offset/length, y: (a.y+b.y)/2 + dx*offset/length };
  const radius = Math.hypot(a.x-center.x, a.y-center.y);
  const start = Math.atan2(a.y-center.y, a.x-center.x);
  const segments = Math.max(3, Math.ceil(Math.abs(theta) / (Math.PI/36)));
  return Array.from({ length: segments }, (_, i: number) => ({
    x: center.x+radius*Math.cos(start+theta*i/segments),
    y: center.y+radius*Math.sin(start+theta*i/segments),
  }));
}

export function parseDxfBytes(bytes: ArrayBuffer): DxfPreview {
  if (bytes.byteLength > 5*1024*1024) throw new Error('MVP 的 DXF 在线解析上限为 5MB，原件仍可保存');
  let encoding = 'UTF-8', text: string;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { encoding = 'GB18030'; text = new TextDecoder('gb18030').decode(bytes); }
  if (text.startsWith('AutoCAD Binary DXF')) throw new Error('暂不支持二进制 DXF，请导出文本 DXF 或使用本地 CAD 查看');
  // Some apparel exporters include vendor group 250, unsupported by dxf-parser.
  // Filter that group only in the preview copy and disclose the semantic limit.
  // The uploaded original remains byte-for-byte unchanged.
  const rows: string[] = text.split(/\r?\n/u);
  const previewRows: string[] = [];
  let vendorGroups = false;
  for (let i=0; i<rows.length-1; i+=2) {
    if (rows[i].trim()==='250') { vendorGroups = true; continue; }
    previewRows.push(rows[i], rows[i+1]);
  }
  const parsed = new DxfParser().parseSync(previewRows.join('\n'));
  if (!parsed) throw new Error('未解析到有效 DXF 内容');
  const warnings = new Set<string>();
  if (vendorGroups) warnings.add('检测到专用组码250：当前未解释其曲线语义，仅显示基础折线');
  const layers = new Set<string>();
  const blocks: DxfBlock[] = [];
  let pointCount = 0;

  const walk = (entities: unknown[], block: DxfBlock, matrix: Matrix, chain: string[]): void => {
    for (const raw of entities) {
      if (!record(raw)) continue;
      const type = string(raw.type), layer = string(raw.layer, '0');
      layers.add(layer);
      const addPath = (points: DxfPoint[], closed: boolean): void => {
        pointCount += points.length;
        if (pointCount > 200000) throw new Error('图元数量超过 MVP 预览上限，已保留原件下载');
        block.paths.push({ layer, closed, points: points.map((p: DxfPoint) => transform(p, matrix)) });
      };
      if (type === 'INSERT') {
        const name = string(raw.name), definition = parsed.blocks?.[name];
        if (!definition || chain.includes(name) || chain.length > 10) {
          warnings.add('有未展开或循环引用的块，请用原 CAD 核对'); continue;
        }
        if (numeric(raw.columnCount, 1)>1 || numeric(raw.rowCount, 1)>1) {
          warnings.add('阵列插入仅显示首个实例，请用原 CAD 查看完整阵列');
        }
        const angle = numeric(raw.rotation)*Math.PI/180;
        const sx = numeric(raw.xScale, 1), sy = numeric(raw.yScale, 1);
        const pos = point(raw.position), base = point(definition.position);
        const c = Math.cos(angle), s = Math.sin(angle);
        const next: Matrix = [sx*c, sx*s, -sy*s, sy*c,
          pos.x - sx*c*base.x + sy*s*base.y, pos.y-sx*s*base.x-sy*c*base.y];
        walk(definition.entities || [], block, multiply(matrix, next), [...chain, name]);
      } else if (type === 'LINE' || type === 'POLYLINE' || type === 'LWPOLYLINE') {
        const vertices: unknown[] = Array.isArray(raw.vertices) ? raw.vertices : [];
        const closed = !!raw.shape;
        const points: DxfPoint[] = [];
        vertices.forEach((v: unknown, i: number) => {
          const a = point(v), next = vertices[(i+1)%vertices.length];
          if (record(v) && numeric(v.bulge) && (i<vertices.length-1 || closed)) {
            points.push(...expandBulge(a, point(next), numeric(v.bulge)));
          } else points.push(a);
        });
        addPath(points, closed);
      } else if (type === 'ARC' || type === 'CIRCLE') {
        const center = point(raw.center), radius = numeric(raw.radius);
        const start = type==='CIRCLE' ? 0 : numeric(raw.startAngle);
        let sweep = type==='CIRCLE' ? Math.PI*2 : numeric(raw.endAngle)-start;
        if (sweep<0) sweep+=Math.PI*2;
        const steps = Math.max(8, Math.ceil(sweep/(Math.PI/36)));
        addPath(Array.from({ length: steps+1 }, (_, i: number) => ({
          x: center.x+radius*Math.cos(start+sweep*i/steps), y: center.y+radius*Math.sin(start+sweep*i/steps),
        })), type==='CIRCLE');
      } else if (type === 'TEXT' || type === 'MTEXT') {
        const p = transform(point(raw.startPoint || raw.position), matrix);
        block.labels.push({ ...p, text: string(raw.text).slice(0, 300),
          height: numeric(raw.textHeight || raw.height, 0.3), layer });
        if (numeric(raw.rotation)) warnings.add('旋转文字以水平参考文字显示');
      } else if (type !== 'POINT') {
        warnings.add(`暂未绘制 ${type} 图元，请用本地 CAD 核对`);
      }
    }
  };

  const top: unknown[] = parsed.entities || [];
  const loose: unknown[] = [];
  top.forEach((entity: unknown, i: number) => {
    if (record(entity) && entity.type === 'INSERT') {
      const block: DxfBlock = { name: string(entity.name, `纸样 ${i+1}`), paths: [], labels: [] };
      walk([entity], block, IDENTITY, []);
      if (block.paths.length) blocks.push(block);
    } else loose.push(entity);
  });
  if (loose.length) {
    const block: DxfBlock = { name: '其他图元与说明', paths: [], labels: [] };
    walk(loose, block, IDENTITY, []);
    if (block.paths.length) blocks.push(block);
  }
  if (!blocks.length) throw new Error('未找到可显示的二维轮廓；请下载原件用本地 CAD 查看');
  if (blocks.length>500) throw new Error('纸样块超过 MVP 预览上限');
  warnings.add('参考预览：尺寸单位、缝份、刀口及服装专用曲线含义须由板师在原 CAD 核对');
  return { version: String(parsed.header?.$ACADVER || '未知'), encoding, blocks,
    layers: [...layers].sort(), warnings: [...warnings] };
}

export function bounds(paths: DxfPath[]): [number, number, number, number] {
  const points: DxfPoint[] = paths.flatMap((p: DxfPath) => p.points);
  if (!points.length) return [0, 0, 1, 1];
  return points.reduce<[number, number, number, number]>((b, p: DxfPoint) =>
    [Math.min(b[0], p.x), Math.min(b[1], p.y), Math.max(b[2], p.x), Math.max(b[3], p.y)],
  [Infinity, Infinity, -Infinity, -Infinity]);
}
export function isImage(extension: string): boolean { return ['jpg', 'jpeg', 'png', 'webp'].includes(extension); }
export function formatBytes(bytes: number): string {
  return bytes>=1024*1024 ? `${(bytes/1024/1024).toFixed(1)} MB` : bytes>=1024 ? `${(bytes/1024).toFixed(0)} KB` : `${bytes} B`;
}
