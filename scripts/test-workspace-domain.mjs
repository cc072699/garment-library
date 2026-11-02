import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source=await readFile(new URL('../shared/library-domain.ts',import.meta.url),'utf8');
const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {
 assetFlags,completenessLabel,csvCell,inferAssetKind,inSystemCollection,isMockRecord,
 missingKinds,styleUsageLabel,
}=await import('data:text/javascript;base64,'+Buffer.from(output).toString('base64'));

test('completeness follows the configured documents and never requires a generated pattern image',()=>{
 const assets=[{extension:'webp',kind:'garment'},{extension:'prj',kind:'pattern'}];
 assert.deepEqual(missingKinds(assets,['garment','pattern']),[]);
 assert.deepEqual(missingKinds(assets,['garment','pattern','size_sheet','craft']),['size_sheet','craft']);
});
test('a CAD preview is not a garment photo or a CAD original',()=>{
 assert.deepEqual(assetFlags([{extension:'png',kind:'pattern_preview'}]),[]);
 assert.deepEqual(missingKinds([{extension:'png',kind:'size_sheet'}],['garment','size_sheet']),['garment']);
});
test('legacy pattern originals remain valid and craft imagery counts as craft',()=>{
 assert.deepEqual(assetFlags([{extension:'dxf',kind:'pattern'},{extension:'png',kind:'embroidery'}]),['garment','pattern','craft']);
 assert.deepEqual(missingKinds([{extension:'plt',kind:'pattern'}],['pattern']),[]);
});
test('built-in collections partition styles without losing an unknown ERP category',()=>{
 for(const category of ['背心','衬衫','裤装','裙装','客户特殊品类']){
  assert.equal(['tops','bottoms','other'].filter((id)=>inSystemCollection(category,id)).length,1);
 }
 assert.equal(inSystemCollection('背心','tops'),true);
 assert.equal(inSystemCollection('客户特殊品类','other'),true);
});
test('mock records are recognizable by code, tag or explicit marker',()=>{
 assert.equal(isMockRecord({code:'MOCK-M-001'}),true);
 assert.equal(isMockRecord({code:'HL-001',tags:'男装,MOCK,衬衫'}),true);
 assert.equal(isMockRecord({code:'HL-002',notes:'[MOCK] 非生产数据'}),true);
 assert.equal(isMockRecord({code:'HL-SAMPLE-123',name:'123背心',tags:'真实样例'}),false);
});
test('CSV export escapes formulas, quotation marks and embedded line breaks',()=>{
 assert.equal(csvCell('=1+1'),'"\'=1+1"');
 assert.equal(csvCell('@SUM(A1)'),'"\'@SUM(A1)"');
 assert.equal(csvCell('00123'),'"00123"');
 assert.equal(csvCell('a"b\nc'),'"a""b\nc"');
});
test('mixed uploads infer a useful purpose from each file',()=>{
 assert.equal(inferAssetKind('正面成衣.webp'),'garment');
 assert.equal(inferAssetKind('B0294.prj'),'pattern');
 assert.equal(inferAssetKind('绣花.dst'),'embroidery');
 assert.equal(inferAssetKind('版型总览.pdf','pattern_preview'),'pattern_preview');
 assert.equal(inferAssetKind('说明.pdf'),'other');
});
test('usage status and completeness remain separate concepts',()=>{
 assert.equal(styleUsageLabel('draft'),'使用中');
 assert.equal(styleUsageLabel('ready'),'使用中');
 assert.equal(styleUsageLabel('archived'),'已归档');
 assert.equal(completenessLabel(0),'资料齐套');
 assert.equal(completenessLabel(3),'缺 3 项');
});
