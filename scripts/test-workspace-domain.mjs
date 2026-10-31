import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source=await readFile(new URL('../shared/library-domain.ts',import.meta.url),'utf8');
const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {assetFlags,missingKinds,inSystemCollection,csvCell}=await import('data:text/javascript;base64,'+Buffer.from(output).toString('base64'));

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
test('CSV export escapes formulas, quotation marks and embedded line breaks',()=>{
 assert.equal(csvCell('=1+1'),'"\'=1+1"');
 assert.equal(csvCell('@SUM(A1)'),'"\'@SUM(A1)"');
 assert.equal(csvCell('00123'),'"00123"');
 assert.equal(csvCell('a"b\nc'),'"a""b\nc"');
});
