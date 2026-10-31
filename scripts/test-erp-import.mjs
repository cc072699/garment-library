import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../shared/erp-import.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { parseCsv, parseErpCsv } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

test('ERP CSV supports BOM, quoted commas, escaped quotes and multiline notes', () => {
  const rows = parseErpCsv('\uFEFF款号,款名,备注\r\nb0294,"衬衫,长袖","第一行\n第二行 ""备注"""');
  assert.equal(rows[0].code, 'B0294');
  assert.equal(rows[0].values.name, '衬衫,长袖');
  assert.equal(rows[0].values.notes, '第一行\n第二行 "备注"');
});
test('blank columns do not overwrite existing fields and unknown columns are ignored', () => {
  const [row] = parseErpCsv('型号,品牌,陌生字段,constructor\n00123,,x,y');
  assert.equal(row.code, '00123');
  assert.equal(Object.hasOwn(row.values, 'brand'), false);
  assert.equal(Object.hasOwn(row.values, 'constructor'), false);
  assert.deepEqual(Object.keys(row.values), ['erpSource']);
});
test('duplicate model numbers and ambiguous model headers are rejected before import', () => {
  assert.throws(() => parseErpCsv('型号\nB0294\nb0294'), /重复/u);
  assert.throws(() => parseErpCsv('型号,款号\nB1,B1'), /一列/u);
});
test('malformed CSV, missing keys and oversized batches are rejected', () => {
  assert.throws(() => parseCsv('型号,名称\nB1,"oops'), /未闭合/u);
  assert.throws(() => parseErpCsv('品牌\nA'), /表头/u);
  assert.throws(() => parseErpCsv('型号,名称\nB1'), /列数/u);
  assert.throws(() => parseErpCsv('型号\n' + Array.from({length:101}, (_,i) => 'B'+i).join('\n')), /100/u);
});
