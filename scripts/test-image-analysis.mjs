import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../shared/image-analysis.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const {
  calculateSearchRelevance, categoryExactSearchTerms, categorySearchTerms, matchCategoryLevel,
  normalizeImageAnalysis, normalizeTags, mergeTags, splitTagText, tagSearchTerms, imageStylePatch, imageAnalysisAdvice,
} = await import(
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

test('category aliases and related categories are searchable', () => {
  assert.deepEqual(categoryExactSearchTerms('吊带背心'), [
    '背心', '马甲', '吊带背心', '针织背心',
  ]);
  assert.deepEqual(categorySearchTerms('吊带背心'), [
    '背心', '马甲', '吊带背心', '针织背心',
  ]);
  assert.equal(matchCategoryLevel('西服', '西装'), 'exact');
  assert.equal(matchCategoryLevel('连衣裙', '裙装'), 'partial');
  assert.deepEqual(tagSearchTerms('U领'), ['U领', 'U字领', 'U形领', 'U型领']);
});

test('category-only candidates survive when historical tags are missing', () => {
  const result = calculateSearchRelevance({
    requestedCategory: '背心',
    requestedTags: ['无袖', 'U领', '直筒'],
    styleCategory: '背心',
    manualTags: '',
    aiTags: '',
    descriptiveText: '历史款，尚未补充图片标签',
  });
  assert.equal(result.matchScore, 50);
  assert.deepEqual(result.matchedTags, []);
  assert.deepEqual(result.matchReasons, ['同品类：背心']);
});

test('exact category and tags produce a top-ranked, explainable result', () => {
  const result = calculateSearchRelevance({
    requestedCategory: '背心',
    requestedTags: ['无袖', 'U领', '直筒'],
    styleCategory: '吊带背心',
    manualTags: '',
    aiTags: '无袖,U领,直筒,纯色',
    descriptiveText: '浅灰色无袖U领背心',
  });
  assert.equal(result.matchScore, 100);
  assert.deepEqual(result.matchedTags, ['无袖', 'U领', '直筒']);
  assert.deepEqual(result.matchReasons, [
    '同品类：吊带背心',
    '精确标签：无袖、U领、直筒',
  ]);
});

test('related categories and descriptive aliases remain low-confidence recall', () => {
  assert.equal(calculateSearchRelevance({
    requestedCategory: '裙装',
    requestedTags: [],
    styleCategory: '连衣裙',
    manualTags: '',
    aiTags: '',
    descriptiveText: '',
  }).matchScore, 70);
  const descriptive = calculateSearchRelevance({
    requestedTags: ['U领'],
    styleCategory: '背心',
    manualTags: '',
    aiTags: '',
    descriptiveText: 'U型领无袖背心',
  });
  assert.deepEqual(descriptive.descriptiveTags, ['U领']);
  assert.deepEqual(descriptive.matchReasons, ['描述相关：U领']);
});


test('rich analysis fills visible fields but never production facts', () => {
  const analysis = normalizeImageAnalysis({name:'White shirt',category:'衬衫',gender:'中性',color:'白色',tags:'翻领,短袖',garmentType:'短袖衬衫',silhouette:'宽松',seasonSuggestion:'夏',materialAppearance:'纹理待核',uncertainties:'背面不可见',code:'FAKE',material:'100% cotton'});
  const patch = imageStylePatch(analysis, {category:'其他',gender:'未分类',name:'人工名称',color:'人工配色'});
  assert.equal(patch.name,undefined);
  assert.equal(patch.color,undefined);
  assert.equal(patch.category,'衬衫');
  assert.equal(patch.garmentType,'短袖衬衫');
  for (const key of ['code','brand','season','material','baseSize','sizes','erpSource']) assert.equal(patch[key],undefined);
  assert.match(imageAnalysisAdvice(analysis), /待核/);
});

test('reanalysis replaces AI values while preserving subsequent manual edits', () => {
  const patch = imageStylePatch({name:'New',category:'衬衫',gender:'中性',tags:'短袖',color:'白'}, {name:'Old',color:'人工色'}, {name:'Old',color:'灰'});
  assert.equal(patch.name,'New');
  assert.equal(patch.color,undefined);
});

test('detailed labels retain up to twenty unique visible features', () => {
  assert.equal(normalizeTags(Array.from({length:25},(_,i)=>`特征${i}`).join(',')).split(',').length,20);
});
