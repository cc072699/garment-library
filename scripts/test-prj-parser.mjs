import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(
  new URL('../server/modules/library/et-prj-parser.ts', import.meta.url),
  'utf8',
);
const output = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const { parseEtPrjBytes } = await import(
  'data:text/javascript;base64,' + Buffer.from(output).toString('base64')
);

const signature = Buffer.from(
  '517f0101000000400000000002005044',
  'hex',
);

function writePoint(
  buffer,
  offset,
  {
    objectId,
    groupId,
    x,
    y,
    type = 6,
    flags = 0x00ff,
  },
) {
  buffer.writeUInt32LE(type, offset);
  buffer.writeUInt32LE(objectId, offset + 4);
  buffer.writeUInt16LE(0, offset + 8);
  buffer.writeUInt32LE(flags, offset + 10);
  buffer.writeFloatLE(x, offset + 14);
  buffer.writeFloatLE(y, offset + 18);
  buffer.writeUInt32LE(0, offset + 22);
  buffer.writeUInt32LE(groupId, offset + 26);
  buffer.writeUInt32LE(0, offset + 30);
}

function fixture() {
  const buffer = Buffer.alloc(1024);
  signature.copy(buffer);
  const points = [
    [1, 1, 10, 20],
    [2, 1, 30, 20],
    [3, 2, 30, 20],
    [4, 2, 30, 50],
    [5, 3, 30, 50],
    [6, 3, 10, 50],
    [7, 4, 10, 50],
    [8, 4, 10, 20],
  ];
  points.forEach(([objectId, groupId, x, y], index) => {
    writePoint(buffer, 256 + index * 34, {
      objectId: 1_700_000_000 + objectId,
      groupId,
      x,
      y,
      type: index === 3 ? 7 : 6,
      flags: index > 5 ? 0x41ff : 0x00ff,
    });
  });
  return buffer;
}

test('ET PRJ parser restores ordered reference paths from float32 records', () => {
  const preview = parseEtPrjBytes(fixture());
  assert.equal(preview.version, 'ET PRJ（实验性反推）');
  assert.equal(preview.blocks.length, 1);
  assert.equal(preview.blocks[0].paths.length, 4);
  assert.deepEqual(preview.layers, ['ET-00FF', 'ET-41FF']);
  assert.deepEqual(
    preview.blocks[0].paths[0].points,
    [{ x: 10, y: 20 }, { x: 30, y: 20 }],
  );
  assert.match(preview.warnings.join(' '), /并非 ET 官方解析接口/u);
});

test('ET PRJ parser rejects a file with the wrong signature', () => {
  const buffer = fixture();
  buffer[0] = 0;
  assert.throws(
    () => parseEtPrjBytes(buffer),
    /不是可识别的 ET PRJ 格式/u,
  );
});

test('ET PRJ parser safely rejects truncated or coordinate-free files', () => {
  assert.throws(
    () => parseEtPrjBytes(Buffer.alloc(64)),
    /文件过短或已损坏/u,
  );
  const empty = Buffer.alloc(1024);
  signature.copy(empty);
  assert.throws(
    () => parseEtPrjBytes(empty),
    /未识别到足够的 PRJ 纸样坐标/u,
  );
});

const samplePaths = (process.env.ET_PRJ_SAMPLE_PATHS || '')
  .split(';')
  .map((value) => value.trim())
  .filter(Boolean);

for (const samplePath of samplePaths) {
  test(`ET PRJ parser restores real sample ${samplePath}`, async () => {
    const bytes = await readFile(samplePath);
    const preview = parseEtPrjBytes(bytes);
    const points = preview.blocks[0].paths
      .reduce((total, path) => total + path.points.length, 0);
    assert.ok(points >= 600);
    assert.ok(preview.blocks[0].paths.length >= 250);
  });
}
