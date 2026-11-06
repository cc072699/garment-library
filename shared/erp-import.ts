import type { ErpImportRow, StyleInput } from './api.interface';
import { DATA_KINDS, DATA_KIND_LABELS } from './api.interface';

export const IMPORT_COLUMNS = {
  '款号': 'code', '型号': 'code', 'ERP款号': 'code', '款名': 'name', '名称': 'name',
  '品牌': 'brand', '品类': 'category', '服装类型': 'garmentType', '基码': 'baseSize',
  '廓形': 'silhouette', '季节': 'season', '面料': 'material', '颜色': 'color',
  '尺码': 'sizes', '尺码范围': 'sizes', '备注': 'notes', '标签': 'tags',
  '数据性质': 'dataKind', '导入批次': 'importBatch',
} as const satisfies Record<string, Exclude<keyof StyleInput, 'status'>>;

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false, closed = false;
  const input = text.replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n');
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') { quoted = false; closed = true; }
      else cell += char;
    } else if (char === ',' || char === '\n') {
      row.push(cell.trim()); cell = ''; closed = false;
      if (char === '\n') { if (row.some(Boolean)) rows.push(row); row = []; }
    } else if (char === '"' && !cell && !closed) quoted = true;
    else if (closed && char.trim()) throw new Error('CSV 引号后的内容无效');
    else if (char === '"') throw new Error('CSV 引号格式错误');
    else cell += char;
  }
  if (quoted) throw new Error('CSV 存在未闭合的引号');
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}

export function parseErpCsv(text: string): ErpImportRow[] {
  const [headers, ...data] = parseCsv(text);
  if (!headers || !data.length) throw new Error('文件中没有款式记录');
  if (data.length > 100) throw new Error('每次最多导入 100 个款式，请分批导入');
  const keys = headers.map((header) => Object.prototype.hasOwnProperty.call(IMPORT_COLUMNS, header) ? Reflect.get(IMPORT_COLUMNS, header) as string : undefined);
  if (!keys.includes('code')) throw new Error('表头需要包含“款号”或“型号”');
  const recognized = keys.filter(Boolean);
  if (new Set(recognized).size !== recognized.length) throw new Error('同一字段只能有一列，请检查款号/型号等重复表头');
  const seen = new Set<string>();
  return data.map((cells, index) => {
    if (cells.length !== headers.length) throw new Error(`第 ${index + 2} 行列数与表头不一致`);
    const code = (cells[keys.indexOf('code')] || '').trim().toUpperCase();
    if (!code || code.length > 120) throw new Error(`第 ${index + 2} 行款号为空或过长`);
    if (seen.has(code)) throw new Error(`款号 ${code} 在文件中重复`);
    seen.add(code);
    const values: ErpImportRow['values'] = { erpSource: 'ERP 导入' };
    keys.forEach((key, i) => {
      if (!key || key === 'code' || !cells[i]) return;
      if (key === 'dataKind') {
        const kind = DATA_KINDS.find((value) => value === cells[i] || DATA_KIND_LABELS[value] === cells[i]);
        if (!kind) throw new Error(`第 ${index + 2} 行数据性质无效`);
        values.dataKind = kind;
      } else Reflect.set(values, key, cells[i]);
    });
    return { code, values };
  });
}
