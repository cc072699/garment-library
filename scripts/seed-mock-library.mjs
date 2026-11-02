import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { access, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, '..');
const workDir = path.join(projectRoot, 'tmp', 'mock-library');
const imageDir = path.join(workDir, 'images');
const appId = process.env.MIAODA_APP_ID || 'app_17h3ncd91fn';
const larkRun = path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@larksuite', 'cli', 'scripts', 'run.js');

const sourceIds = [
  33401555, 13057761, 6630853, 18339347, 35485445, 40605369, 1655843,
  40605371, 5788999, 13057845, 13057767, 9185784, 5701702, 7778890,
  24038864, 16597814, 6615612, 25052942, 26549235, 5264929, 7648363,
  21345840, 5264914, 6995726, 35568698, 4663319, 20087342, 35406033,
  10554315, 31000641, 22634829, 6612835, 8989555, 5263474, 8989569,
  19371810, 20578716, 33647385, 7890210, 19243462, 4456718, 30115287,
  10174127, 18589814, 6812213, 18139265, 10881427, 12029974, 19602188,
  13867272, 6812214, 8788679, 996329, 1043474, 1926769, 1536619,
  974911, 428338, 1183266, 1462637,
];

const styles = [
  ['云感无袖背心', '背心', '女装', '2026春夏', '米白', '棉氨纶', '无袖,U领,直筒,长款,纯色', '直筒', '内搭背心', 'ready'],
  ['轻商务V领背心', '背心', '女装', '2026春夏', '黑色', '醋酸混纺', '无袖,V领,收腰,中长款,纯色', '收腰', '西装内搭', 'draft'],
  ['海盐短袖T恤', 'T恤', '中性', '2026春夏', '浅蓝', '精梳棉', '短袖,圆领,宽松,短款,纯色', '宽松', '基础T恤', 'ready'],
  ['条纹宽松T恤', 'T恤', '女装', '2026春夏', '白蓝', '纯棉', '短袖,圆领,宽松,条纹,落肩', '落肩', '休闲T恤', 'ready'],
  ['法式翻领衬衫', '衬衫', '女装', '2026春夏', '白色', '天丝', '长袖,翻领,单排扣,直筒,纯色', '直筒', '通勤衬衫', 'ready'],
  ['亚麻度假衬衫', '衬衫', '男装', '2026春夏', '沙色', '亚麻', '长袖,翻领,宽松,口袋,纯色', '宽松', '休闲衬衫', 'ready'],
  ['轻结构西装', '西装', '女装', '2026春夏', '灰米', '羊毛混纺', '长袖,平驳领,单排扣,收腰,口袋', '收腰', '通勤西装', 'ready'],
  ['宽肩格纹西装', '西装', '男装', '2026春夏', '深灰', '聚酯纤维', '长袖,平驳领,双排扣,宽松,格纹', '宽肩', '休闲西装', 'archived'],
  ['城市短风衣', '外套', '中性', '2026春夏', '卡其', '防水棉', '长袖,翻领,抽绳,中长款,口袋', '直筒', '轻户外外套', 'ready'],
  ['轻薄连帽夹克', '外套', '男装', '2026春夏', '军绿', '尼龙', '长袖,连帽,拉链,宽松,拼色', '宽松', '功能夹克', 'draft'],
  ['周末落肩卫衣', '卫衣', '中性', '2026春夏', '雾灰', '棉涤', '长袖,连帽,落肩,宽松,纯色', '落肩', '休闲卫衣', 'ready'],
  ['字母印花卫衣', '卫衣', '女装', '2026春夏', '奶白', '纯棉', '长袖,圆领,宽松,短款,印花', '宽松', '短款卫衣', 'draft'],
  ['柔雾圆领针织衫', '毛衣', '女装', '2026秋冬', '燕麦', '羊毛', '长袖,圆领,直筒,宽松,纯色', '直筒', '套头针织', 'ready'],
  ['轻商务针织开衫', '毛衣', '男装', '2026秋冬', '藏青', '羊绒混纺', '长袖,V领,单排扣,直筒,纯色', '直筒', '针织开衫', 'ready'],
  ['海岛长款连衣裙', '连衣裙', '女装', '2026春夏', '白色', '亚麻', '无袖,V领,收腰,长款,纯色', 'A字', '度假连衣裙', 'ready'],
  ['缎面晚宴连衣裙', '连衣裙', '女装', '2026秋冬', '香槟', '缎面', '长袖,方领,收腰,长款,光泽', '鱼尾', '晚宴裙', 'draft'],
  ['城市直筒长裤', '裤装', '女装', '2026春夏', '黑色', '西装料', '高腰,直筒,长裤,口袋,纯色', '直筒', '通勤长裤', 'ready'],
  ['工装束脚裤', '裤装', '男装', '2026春夏', '卡其', '棉锦', '中腰,束脚,多口袋,宽松,拼色', '宽松', '工装裤', 'archived'],
  ['百褶中长半裙', '裙装', '女装', '2026春夏', '灰蓝', '雪纺', '高腰,百褶,中长款,纯色,轻盈', 'A字', '百褶裙', 'ready'],
  ['复古格纹短裙', '裙装', '女装', '2026秋冬', '棕格', '羊毛', '高腰,A字,短款,格纹,双排扣', 'A字', '格纹短裙', 'archived'],
];

const collections = [
  ['2026春夏女装企划', '女装', '汇黎精选', '2026春夏'],
  ['2026秋冬男装企划', '男装', 'HL Studio', '2026秋冬'],
  ['轻商务通勤系列', '中性', '海岸线', '2026全年'],
  ['度假与周末系列', '中性', '原野', '2026春夏'],
];

function stableUuid(value) {
  const hex = createHash('sha256').update(value).digest('hex').slice(0, 32).split('');
  hex[12] = '5';
  hex[16] = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return [hex.slice(0, 8).join(''), hex.slice(8, 12).join(''), hex.slice(12, 16).join(''), hex.slice(16, 20).join(''), hex.slice(20).join('')].join('-');
}

function sql(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

async function exists(filePath) {
  try { await access(filePath); return true; } catch { return false; }
}

async function downloadOne(sourceId) {
  const fileName = `pexels-${sourceId}.jpg`;
  const filePath = path.join(imageDir, fileName);
  if (await exists(filePath)) {
    const metadata = await stat(filePath);
    if (metadata.size > 1024) return { sourceId, fileName, filePath, bytes: metadata.size };
  }
  const sourceUrl = `https://images.pexels.com/photos/${sourceId}/pexels-photo-${sourceId}.jpeg?auto=compress&cs=tinysrgb&w=900`;
  const response = await fetch(sourceUrl, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) throw new Error(`unexpected content type ${contentType}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 1024) throw new Error('image is too small');
  await writeFile(filePath, buffer);
  return { sourceId, fileName, filePath, bytes: buffer.length };
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

async function downloadImages() {
  await mkdir(imageDir, { recursive: true });
  const selected = [];
  const failures = [];
  const candidates = sourceIds.slice();
  while (selected.length < 50 && candidates.length) {
    const batch = candidates.splice(0, Math.min(8, 53 - selected.length));
    const results = await mapLimit(batch, 4, async (sourceId) => {
      try { return await downloadOne(sourceId); }
      catch (error) { failures.push({ sourceId, message: error instanceof Error ? error.message : String(error) }); return null; }
    });
    for (const result of results) if (result && selected.length < 50) selected.push(result);
  }
  if (selected.length < 50) throw new Error(`only downloaded ${selected.length}/50 images`);
  await writeFile(path.join(workDir, 'download-manifest.json'), JSON.stringify({ selected, failures }, null, 2));
  return selected;
}

async function uploadOne(image, index) {
  if (image.sourceId === 33401555 && index === 0) {
    return { ...image, path: '/1880726709877943.jpg', bucketId: 'bucket_aadk4vc3ttcfg', contentType: 'image/jpeg', uploadReused: true };
  }
  const { stdout } = await execFileAsync(process.execPath, [larkRun, 'apps', '+file-upload', '--app-id', appId, '--file', path.relative(projectRoot, image.filePath), '--format', 'json'], { cwd: projectRoot, maxBuffer: 2 * 1024 * 1024 });
  const response = JSON.parse(stdout);
  if (!response.ok || !response.data?.path) throw new Error(response.error?.message || response.message || 'upload failed');
  const bucketMatch = String(response.data.download_url).match(/\/storage\/object\/([^/]+)\//u);
  if (!bucketMatch) throw new Error('upload response did not include a bucket id');
  return { ...image, path: response.data.path, bucketId: bucketMatch[1], contentType: response.data.type || 'image/jpeg', uploadReused: false };
}

async function uploadImages(images) {
  const manifestPath = path.join(workDir, 'upload-manifest.json');
  if (await exists(manifestPath)) {
    const existing = JSON.parse(await readFile(manifestPath, 'utf8'));
    if (Array.isArray(existing) && existing.length === 50) return existing;
  }
  const uploaded = await mapLimit(images, 4, uploadOne);
  await writeFile(manifestPath, JSON.stringify(uploaded, null, 2));
  return uploaded;
}

async function buildSql(uploaded) {
  const styleRows = [];
  const assetRows = [];
  const activityRows = [];
  for (let index = 0; index < styles.length; index += 1) {
    const [name, category, gender, season, color, material, tags, silhouette, garmentType, status] = styles[index];
    const code = `HL-M26-${String(index + 1).padStart(3, '0')}`;
    const styleId = stableUuid(`mock-style:${code}`);
    const brand = index % 3 === 0 ? '汇黎精选' : index % 3 === 1 ? 'HL Studio' : '海岸线';
    const notes = `Mock 款式，用于验证筛选、检索、图片预览与资料状态。${season} ${category}企划样衣。`;
    styleRows.push(`(${sql(styleId)},${sql(code)},${sql(name)},${sql(category)},${sql(gender)},${sql(season)},${sql('S,M,L,XL,XXL')},${sql(material)},${sql(color)},${sql(tags)},${sql(notes)},${sql(status)},${sql(brand)},${sql(garmentType)},${sql('M')},${sql(silhouette)},${sql('Mock ERP')},${sql(`${tags},样衣,可参考`)},${sql(notes)},${sql('confirmed')},CURRENT_TIMESTAMP)`);
    activityRows.push(`(${sql(stableUuid(`mock-activity:${code}`))},${sql(styleId)},${sql('mock_seed')},${sql(`Mock 数据初始化：${code} ${name} 已入库`)})`);
  }
  const assetCounts = styles.map((_, index) => (index < 10 ? 3 : 2));
  let imageIndex = 0;
  for (let styleIndex = 0; styleIndex < styles.length; styleIndex += 1) {
    const code = `HL-M26-${String(styleIndex + 1).padStart(3, '0')}`;
    const styleId = stableUuid(`mock-style:${code}`);
    const [name, , , , , , tags] = styles[styleIndex];
    for (let imageIndexInStyle = 0; imageIndexInStyle < assetCounts[styleIndex]; imageIndexInStyle += 1) {
      const image = uploaded[imageIndex];
      imageIndex += 1;
      const assetId = stableUuid(`mock-asset:${code}:${imageIndexInStyle + 1}`);
      const digest = createHash('sha256').update(await readFile(image.filePath)).digest('hex');
      const suffix = imageIndexInStyle === 0 ? '主图' : imageIndexInStyle === 1 ? '细节图' : '搭配图';
      const assetName = `${code}-${name}-${suffix}.jpg`;
      const kind = imageIndexInStyle === 0 ? 'garment' : 'detail';
      const assetNotes = `Mock 图片，来源 Pexels photo ${image.sourceId}`;
      assetRows.push(`(${sql(assetId)},${sql(styleId)},${sql(assetName)},${sql(kind)},${sql('jpg')},${sql(image.contentType)},${image.bytes},${sql('app')},${sql(image.path)},${sql(image.bucketId)},${sql('')},${sql('V1')},${sql(assetNotes)},${sql(digest)},NULL,${sql('')},${sql(tags)},${sql(`${name} ${suffix}，可见结构与版型特征用于 Mock 检索。`)},${sql('confirmed')},CURRENT_TIMESTAMP,NULL)`);
    }
  }
  const collectionRows = collections.map(([name, category, brand, season], index) => `(${sql(stableUuid(`mock-collection:${index + 1}`))},${sql(name)},${sql(category)},${sql(brand)},${sql(season)},${sql(category)})`);
  return [
    'BEGIN;',
    `INSERT INTO garment_style (id,code,name,category,gender,season,sizes,material,color,tags,notes,status,brand,garment_type,base_size,silhouette,erp_source,ai_tags,ai_description,ai_index_status,ai_indexed_at) VALUES\n${styleRows.join(',\n')}\nON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,category=EXCLUDED.category,gender=EXCLUDED.gender,season=EXCLUDED.season,sizes=EXCLUDED.sizes,material=EXCLUDED.material,color=EXCLUDED.color,tags=EXCLUDED.tags,notes=EXCLUDED.notes,status=EXCLUDED.status,brand=EXCLUDED.brand,garment_type=EXCLUDED.garment_type,base_size=EXCLUDED.base_size,silhouette=EXCLUDED.silhouette,erp_source=EXCLUDED.erp_source,ai_tags=EXCLUDED.ai_tags,ai_description=EXCLUDED.ai_description,ai_index_status=EXCLUDED.ai_index_status,ai_indexed_at=EXCLUDED.ai_indexed_at;`,
    `INSERT INTO garment_asset (id,style_id,name,kind,extension,mime_type,bytes,storage,file_path,bucket_id,drive_url,version,notes,sha256,preview_json,preview_error,ai_tags,ai_description,ai_status,ai_indexed_at,related_asset_id) VALUES\n${assetRows.join(',\n')}\nON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,kind=EXCLUDED.kind,extension=EXCLUDED.extension,mime_type=EXCLUDED.mime_type,bytes=EXCLUDED.bytes,storage=EXCLUDED.storage,file_path=EXCLUDED.file_path,bucket_id=EXCLUDED.bucket_id,notes=EXCLUDED.notes,sha256=EXCLUDED.sha256,ai_tags=EXCLUDED.ai_tags,ai_description=EXCLUDED.ai_description,ai_status=EXCLUDED.ai_status,ai_indexed_at=EXCLUDED.ai_indexed_at;`,
    `UPDATE garment_style AS style SET cover_asset_id = asset.id FROM garment_asset AS asset WHERE style.id = asset.style_id AND style.code LIKE 'HL-M26-%' AND asset.name LIKE style.code || '-%-主图.jpg';`,
    `INSERT INTO garment_collection (id,name,category,brand,season,gender) VALUES\n${collectionRows.join(',\n')}\nON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,category=EXCLUDED.category,brand=EXCLUDED.brand,season=EXCLUDED.season,gender=EXCLUDED.gender;`,
    `INSERT INTO garment_activity (id,style_id,action,message) VALUES\n${activityRows.join(',\n')}\nON CONFLICT (id) DO UPDATE SET message=EXCLUDED.message;`,
    'COMMIT;',
    '',
  ].join('\n\n');
}

async function main() {
  await mkdir(workDir, { recursive: true });
  const downloaded = await downloadImages();
  const uploaded = await uploadImages(downloaded);
  const seedSql = await buildSql(uploaded);
  const sqlPath = path.join(workDir, 'seed.sql');
  await writeFile(sqlPath, seedSql);
  process.stdout.write(JSON.stringify({ appId, styles: styles.length, images: uploaded.length, sqlPath, imageDir, reusedUpload: uploaded[0]?.uploadReused === true }, null, 2) + '\n');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
