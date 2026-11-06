import type {
  DxfBlock,
  DxfPath,
  DxfPoint,
  DxfPreview,
} from '@shared/api.interface';

const MAGIC_PREFIX = [0x51, 0x7f, 0x01, 0x01] as const;
const RECORD_SIZE = 34;
const MAX_COORDINATE = 100_000;
const MAX_GROUP_ID = 10_000;
const MAX_POINTS = 200_000;

interface RawPoint {
  offset: number;
  objectId: number;
  flags: number;
  groupId: number;
  x: number;
  y: number;
}

function hasEtPrjSignature(view: DataView): boolean {
  if (view.byteLength < 16) return false;
  return MAGIC_PREFIX.every(
    (value, index) => view.getUint8(index) === value,
  ) && view.getUint8(14) === 0x50 && view.getUint8(15) === 0x44;
}

function samePoint(left: DxfPoint, right: DxfPoint): boolean {
  return Math.abs(left.x - right.x) < 0.0001 &&
    Math.abs(left.y - right.y) < 0.0001;
}

function layerForFlags(flags: number): string {
  return `ET-${flags.toString(16).toUpperCase().padStart(4, '0')}`;
}

function extractPoints(view: DataView): RawPoint[] {
  const points: RawPoint[] = [];
  const objectIds = new Set<number>();

  for (let offset = 0; offset <= view.byteLength - RECORD_SIZE; offset += 1) {
    const recordType: number = view.getUint32(offset, true);
    if (recordType !== 6 && recordType !== 7) continue;

    const objectId: number = view.getUint32(offset + 4, true);
    if (objectId === 0 || objectId === 0xffffffff || objectIds.has(objectId)) {
      continue;
    }
    if (view.getUint16(offset + 8, true) !== 0) continue;

    const flags: number = view.getUint32(offset + 10, true);
    if ((flags & 0xffff0000) !== 0 || (flags & 0xff) !== 0xff) continue;

    const x: number = view.getFloat32(offset + 14, true);
    const y: number = view.getFloat32(offset + 18, true);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if ((x === 0 && y === 0) ||
        Math.abs(x) > MAX_COORDINATE || Math.abs(y) > MAX_COORDINATE) {
      continue;
    }
    if (view.getUint32(offset + 22, true) !== 0) continue;

    const groupId: number = view.getUint32(offset + 26, true);
    if (groupId > MAX_GROUP_ID) continue;

    objectIds.add(objectId);
    points.push({ offset, objectId, flags, groupId, x, y });
    if (points.length > MAX_POINTS) {
      throw new Error('PRJ 图元数量超过在线预览上限');
    }
  }
  return points;
}

export function parseEtPrjBytes(
  input: ArrayBuffer | Uint8Array,
): DxfPreview {
  const bytes: Uint8Array = input instanceof Uint8Array
    ? input
    : new Uint8Array(input);
  if (bytes.byteLength < 256) {
    throw new Error('PRJ 文件过短或已损坏');
  }
  if (bytes.byteLength > 20 * 1024 * 1024) {
    throw new Error('PRJ 在线预览上限为 20MB，原件仍可下载');
  }

  const view = new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  );
  if (!hasEtPrjSignature(view)) {
    throw new Error('当前文件不是可识别的 ET PRJ 格式');
  }

  const points: RawPoint[] = extractPoints(view);
  if (points.length < 8) {
    throw new Error('未识别到足够的 PRJ 纸样坐标，请下载原件核对');
  }

  const groups = new Map<number, RawPoint[]>();
  for (const point of points) {
    const group = groups.get(point.groupId);
    if (group) group.push(point);
    else groups.set(point.groupId, [point]);
  }

  const paths: DxfPath[] = [];
  for (const groupPoints of groups.values()) {
    const ordered = groupPoints
      .sort((left, right) => left.offset - right.offset)
      .filter((point, index, values) => index === 0 || !samePoint(
        { x: point.x, y: point.y },
        { x: values[index - 1].x, y: values[index - 1].y },
      ));
    if (!ordered.length) continue;
    const closed = ordered.length >= 3 &&
      samePoint(ordered[0], ordered[ordered.length - 1]);
    paths.push({
      layer: layerForFlags(ordered[0].flags),
      closed,
      points: ordered.map((point) => ({ x: point.x, y: point.y })),
    });
  }
  if (paths.length < 4) {
    throw new Error('PRJ 坐标未能组成有效纸样轮廓，请下载原件核对');
  }

  const block: DxfBlock = {
    name: 'ET PRJ 参考轮廓',
    paths,
    labels: [],
  };
  const layers: string[] = [
    ...new Set(paths.map((path) => path.layer)),
  ].sort();

  return {
    version: 'ET PRJ（实验性反推）',
    encoding: 'Binary / Float32',
    blocks: [block],
    layers,
    warnings: [
      `已从 ${points.length} 个坐标恢复 ${paths.length} 条参考线段`,
      '这是轮廓级参考预览，并非 ET 官方解析接口',
      '曲线控制点、省道属性、刀口、缝份、放码和生产参数请以 ET 原件为准',
    ],
  };
}
