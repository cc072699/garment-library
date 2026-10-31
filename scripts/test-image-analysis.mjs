import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../shared/image-analysis.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { normalizeImageAnalysis, normalizeTags, mergeTags, splitTagText } = await import(
  'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
);

test('AI tags accept Chinese and ASCII separators', () => {
  assert.deepEqual(splitTagText('无袖，V领、短款;双排扣'), ['无袖', 'V领', '短款', '双排扣']);
});

test('AI tags normalize aliases and remove duplicates', () => {
  assert.equal(normalizeTags('V字领，V领，U形领，无袖设计，无袖'), 'V领,U领,无袖');
});

test('AI and manual tags merge without losing order', () => {
  assert.equal(mergeTags('无袖,V领', '短款，V形领', ''), '无袖,V领,短款');
});

test('unknown analysis fields are trimmed and bounded', () => {
  const result = normalizeImageAnalysis({
    category: ' 背心 ', gender: ' 未分类 ', tags: '无袖，圆领口', color: ' 浅灰 ',
    description: 'x'.repeat(700),
  });
  assert.equal(result.category, '背心');
  assert.equal(result.tags, '无袖,圆领');
  assert.equal(result.color, '浅灰');
  assert.equal(result.description.length, 500);
});
