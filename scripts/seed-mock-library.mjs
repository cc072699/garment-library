import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { access, copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';

const execFileAsync = promisify(execFile);
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, '..');
const workDir = path.join(projectRoot, 'tmp', 'mock-library-v2');
const imageDir = path.join(workDir, 'candidates');
const pdfDir = path.join(workDir, 'pdf');
const htmlDir = path.join(workDir, 'html');
const appId = process.env.MIAODA_APP_ID || 'app_17hgha7vgmc';
const larkRun = path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@larksuite', 'cli', 'scripts', 'run.js');
const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const oldCollectionNames = [
  '2026春夏女装企划', '2026秋冬男装企划', '轻商务通勤系列', '度假与周末系列',
];

export const MOCK_STYLES = [
  {
    code: 'MOCK-M-001', name: '极简商务长袖衬衫', category: '衬衫', gender: '男装', region: '中国',
    season: '2026春夏', color: '曜石黑', material: '长绒棉 58% / 再生聚酯纤维 42%', silhouette: '修身直筒',
    garmentType: '商务长袖衬衫', baseSize: 'L', sizes: 'S,M,L,XL,XXL',
    tags: 'MOCK,男装,长袖,翻领,单排扣,修身,纯色,商务', mainImage: 31268615,
    images: [7139533, 8377486], description: '[MOCK] 黑色长袖翻领衬衫，搭配深色西裤的完整商务造型。',
  },
  {
    code: 'MOCK-M-002', name: '都市黑曜单排扣西装', category: '西装', gender: '男装', region: '海外',
    season: '2026秋冬', color: '黑色', material: '羊毛混纺 54% / 聚酯纤维 46%', silhouette: '修身',
    garmentType: '单排扣西装', baseSize: '50', sizes: '46,48,50,52,54',
    tags: 'MOCK,男装,长袖,平驳领,单排扣,修身,纯色,商务', mainImage: 14554415,
    images: [27871997], description: '[MOCK] 黑色单排扣西装与白衬衫的完整商务造型。',
  },
  {
    code: 'MOCK-M-003', name: '重磅纯棉圆领T恤', category: 'T恤', gender: '男装', region: '中国',
    season: '2026春夏', color: '云白', material: '精梳棉 100%', silhouette: '宽松直筒',
    garmentType: '圆领短袖T恤', baseSize: 'L', sizes: 'S,M,L,XL,XXL',
    tags: 'MOCK,男装,短袖,圆领,宽松,纯色,基础款,休闲', mainImage: 12727442,
    images: [7643774, 18186106], description: '[MOCK] 白色短袖圆领T恤，搭配深色长裤的完整日常造型。',
  },
  {
    code: 'MOCK-M-004', name: '米白短款飞行夹克', category: '外套', gender: '男装', region: '海外',
    season: '2026春夏', color: '米白', material: '棉锦混纺', silhouette: '短款宽松',
    garmentType: '飞行夹克', baseSize: 'M', sizes: 'S,M,L,XL',
    tags: 'MOCK,男装,长袖,立领,拉链,短款,纯色,街头', mainImage: 33672363,
    images: [37595197, 6211660], description: '[MOCK] 米白短款夹克与印花长裤的完整街头造型。',
  },
  {
    code: 'MOCK-M-005', name: '极简立领拉链夹克', category: '外套', gender: '男装', region: '中国',
    season: '2026秋冬', color: '黑色', material: '弹力尼龙', silhouette: '修身',
    garmentType: '立领夹克', baseSize: 'L', sizes: 'S,M,L,XL,XXL',
    tags: 'MOCK,男装,长袖,立领,拉链,修身,纯色,都市', mainImage: 20131882,
    images: [10582830, 5412379], description: '[MOCK] 黑色立领拉链夹克，搭配同色长裤的完整都市造型。',
  },
  {
    code: 'MOCK-M-006', name: '轻薄高领针织衫', category: '毛衣', gender: '男装', region: '海外',
    season: '2026秋冬', color: '黑色', material: '美丽诺羊毛混纺', silhouette: '修身',
    garmentType: '高领针织套衫', baseSize: 'M', sizes: 'S,M,L,XL',
    tags: 'MOCK,男装,长袖,高领,直筒,修身,纯色,秋冬', mainImage: 26903320,
    images: [5010668, 14588283, 19915623], description: '[MOCK] 黑色高领针织上衣与同色裤装的完整秋冬造型。',
  },
  {
    code: 'MOCK-M-007', name: '轻结构商务西装', category: '西装', gender: '男装', region: '中国',
    season: '2026春夏', color: '黑色', material: '羊毛混纺', silhouette: '直筒',
    garmentType: '商务西装套装', baseSize: 'L', sizes: 'S,M,L,XL,XXL',
    tags: 'MOCK,男装,长袖,平驳领,单排扣,直筒,纯色,商务', mainImage: 16970147,
    images: [6429759, 15745642], description: '[MOCK] 黑色单排扣西装与白衬衫的完整商务造型。',
  },
  {
    code: 'MOCK-M-008', name: '复古宽松长袖衬衫', category: '衬衫', gender: '男装', region: '海外',
    season: '2026秋冬', color: '深灰黑', material: '天丝棉混纺', silhouette: '宽松',
    garmentType: '休闲长袖衬衫', baseSize: 'M', sizes: 'S,M,L,XL',
    tags: 'MOCK,男装,长袖,翻领,单排扣,宽松,纯色,休闲', mainImage: 19179683,
    images: [5809818, 11401082], description: '[MOCK] 深色宽松长袖衬衫，搭配黑色长裤的完整休闲造型。',
  },
  {
    code: 'MOCK-M-009', name: '字母印花圆领T恤', category: 'T恤', gender: '男装', region: '中国',
    season: '2026春夏', color: '白色', material: '棉 95% / 氨纶 5%', silhouette: '宽松',
    garmentType: '印花短袖T恤', baseSize: 'L', sizes: 'S,M,L,XL,XXL',
    tags: 'MOCK,男装,短袖,圆领,宽松,印花,休闲', mainImage: 21926936,
    images: [6214290], description: '[MOCK] 白色字母印花短袖T恤，搭配棒球帽与长裤的完整造型。',
  },
  {
    code: 'MOCK-M-010', name: '城市轻量休闲夹克', category: '外套', gender: '男装', region: '海外',
    season: '2026春夏', color: '砖红', material: '棉 70% / 尼龙 30%', silhouette: '宽松',
    garmentType: '休闲夹克', baseSize: 'M', sizes: 'S,M,L,XL',
    tags: 'MOCK,男装,长袖,翻领,拉链,宽松,纯色,城市', mainImage: 20622762,
    images: [29945896, 7164523], description: '[MOCK] 砖红色休闲夹克，搭配牛仔裤的完整城市造型。',
  },
  {
    code: 'MOCK-M-011', name: '深靛水洗丹宁夹克', category: '外套', gender: '男装', region: '中国',
    season: '2026春夏', color: '深靛蓝', material: '棉 99% / 氨纶 1%', silhouette: '直筒',
    garmentType: '牛仔夹克', baseSize: 'L', sizes: 'S,M,L,XL,XXL',
    tags: 'MOCK,男装,长袖,翻领,单排扣,直筒,水洗,丹宁', mainImage: 31988319,
    images: [32223223, 35568696], description: '[MOCK] 深靛水洗牛仔夹克，搭配同色牛仔裤的完整造型，可观察整体比例与门襟结构。',
  },
  {
    code: 'MOCK-M-012', name: '通勤轻商务西装外套', category: '西装', gender: '男装', region: '海外',
    season: '2026春夏', color: '黑色', material: '羊毛 50% / 聚酯纤维 50%', silhouette: '修身',
    garmentType: '轻商务西装外套', baseSize: '50', sizes: '46,48,50,52,54',
    tags: 'MOCK,男装,长袖,平驳领,单排扣,修身,纯色,通勤', mainImage: 28938768,
    images: [29185202], description: '[MOCK] 黑色轻商务西装外套与白衬衫、深色西裤的完整通勤造型。',
  },
  {
    code: 'MOCK-M-013', name: '挺括双粒扣西装', category: '西装', gender: '男装', region: '中国',
    season: '2026秋冬', color: '炭黑', material: '精纺羊毛混纺', silhouette: '直筒',
    garmentType: '双粒扣西装', baseSize: 'L', sizes: 'S,M,L,XL,XXL',
    tags: 'MOCK,男装,长袖,平驳领,双粒扣,直筒,纯色,商务', mainImage: 35618951,
    images: [13094233], description: '[MOCK] 炭黑色双粒扣西装与同色西裤的完整造型。',
  },
  {
    code: 'MOCK-M-014', name: '城市街头印花T恤', category: 'T恤', gender: '男装', region: '海外',
    season: '2026春夏', color: '黑色', material: '有机棉 100%', silhouette: '宽松',
    garmentType: '印花短袖T恤', baseSize: 'M', sizes: 'S,M,L,XL',
    tags: 'MOCK,男装,短袖,圆领,宽松,印花,街头', mainImage: 6313983,
    images: [12027056], description: '[MOCK] 黑色印花短袖T恤，搭配牛仔裤的完整街头造型。',
  },
  {
    code: 'MOCK-M-015', name: '基础长绒棉白T恤', category: 'T恤', gender: '男装', region: '中国',
    season: '2026春夏', color: '云白', material: '长绒棉 100%', silhouette: '标准',
    garmentType: '圆领短袖T恤', baseSize: 'L', sizes: 'S,M,L,XL,XXL',
    tags: 'MOCK,男装,短袖,圆领,标准版型,纯色,基础款', mainImage: 8505241,
    images: [8505238], description: '[MOCK] 白色短袖T恤，搭配深色休闲裤的完整日常造型。',
  },
  {
    code: 'MOCK-M-016', name: '连帽轻量保暖外套', category: '外套', gender: '男装', region: '海外',
    season: '2026秋冬', color: '雾灰', material: '尼龙 100% / 轻量填充', silhouette: '宽松',
    garmentType: '连帽保暖夹克', baseSize: 'M', sizes: 'S,M,L,XL',
    tags: 'MOCK,男装,长袖,连帽,拉链,宽松,保暖,轻户外', mainImage: 11274780,
    images: [], description: '[MOCK] 雾灰连帽轻量保暖外套，搭配深色裤装的完整轻户外造型。',
  },
  {
    code: 'MOCK-M-017', name: '罗纹无袖针织背心', category: '背心', gender: '男装', region: '中国',
    season: '2026秋冬', color: '深炭灰', material: '棉羊毛混纺', silhouette: '修身',
    garmentType: '无袖针织背心', baseSize: 'L', sizes: 'S,M,L,XL,XXL',
    tags: 'MOCK,男装,无袖,罗纹,修身,纯色,针织,叠穿', mainImage: 33523782,
    images: [3874617, 7190849], description: '[MOCK] 深灰色无袖罗纹针织背心，搭配牛仔长裤的完整造型。',
  },
  {
    code: 'MOCK-M-018', name: '经典商务三件式西装', category: '西装', gender: '男装', region: '海外',
    season: '2026秋冬', color: '黑色', material: '羊毛混纺', silhouette: '修身',
    garmentType: '三件式西装', baseSize: '50', sizes: '46,48,50,52,54',
    tags: 'MOCK,男装,长袖,平驳领,三件套,修身,纯色,礼服', mainImage: 17052317,
    images: [30033726], description: '[MOCK] 黑色三件式西装与白衬衫的完整正式造型。',
  },
  {
    code: 'MOCK-F-001', name: '无袖垂感通勤马甲', category: '背心', gender: '女装', region: '中国',
    season: '2026春夏', color: '黑色', material: '醋酸混纺', silhouette: '直筒',
    garmentType: '无袖通勤马甲', baseSize: 'M', sizes: 'S,M,L,XL',
    tags: 'MOCK,女装,无袖,圆领,直筒,纯色,通勤', mainImage: 39946556,
    images: [], description: '[MOCK] 黑色无袖垂感马甲与同色阔腿裤的完整通勤造型。',
  },
  {
    code: 'MOCK-F-002', name: '无袖廓形长连衣裙', category: '连衣裙', gender: '女装', region: '海外',
    season: '2026春夏', color: '暖棕', material: '醋酸混纺', silhouette: '收腰直筒',
    garmentType: '无袖长连衣裙', baseSize: 'M', sizes: 'S,M,L,XL',
    tags: 'MOCK,女装,无袖,长款,收腰,纯色,礼服', mainImage: 13049689,
    images: [7700557, 17071185], description: '[MOCK] 暖棕色无袖收腰长连衣裙的完整造型。',
  },
];

const collections = [
  { id: 'mock-collection-cn-business', name: 'MOCK-中国商务男装', category: '西装', brand: 'MOCK · 中国线', season: '2026春夏', gender: '男装' },
  { id: 'mock-collection-global-city', name: 'MOCK-海外都市男装', category: '外套', brand: 'MOCK · 海外线', season: '2026秋冬', gender: '男装' },
  { id: 'mock-collection-cn-basics', name: 'MOCK-中国休闲基础', category: 'T恤', brand: 'MOCK · 中国线', season: '2026春夏', gender: '男装' },
  { id: 'mock-collection-global-women', name: 'MOCK-海外女装精选', category: '连衣裙', brand: 'MOCK · 海外线', season: '2026春夏', gender: '女装' },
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

function fileCode(style) {
  return style.code.replace(/^MOCK-/u, '');
}

function brandFor(style) {
  return `MOCK · ${style.region}线`;
}

function erpFor(style) {
  return `MOCK ERP · ${style.region}`;
}

function imageSourceIds() {
  return MOCK_STYLES.flatMap((style) => [style.mainImage, ...style.images]);
}

function validateCatalog() {
  const failures = [];
  if (MOCK_STYLES.length !== 20) failures.push(`款式数量为 ${MOCK_STYLES.length}，应为 20`);
  if (new Set(MOCK_STYLES.map((style) => style.code)).size !== MOCK_STYLES.length) failures.push('款号存在重复');
  if (MOCK_STYLES.some((style) => !style.code.startsWith('MOCK-'))) failures.push('存在未以 MOCK- 开头的款号');
  if (MOCK_STYLES.some((style) => !style.tags.split(',').includes('MOCK'))) failures.push('存在未标注 MOCK 标签的款式');
  if (MOCK_STYLES.filter((style) => style.gender === '男装').length !== 18) failures.push('男装数量不是 18');
  if (MOCK_STYLES.filter((style) => style.gender === '女装').length !== 2) failures.push('女装数量不是 2');
  if (MOCK_STYLES.filter((style) => style.region === '中国').length !== 10) failures.push('中国线数量不是 10');
  if (MOCK_STYLES.filter((style) => style.region === '海外').length !== 10) failures.push('海外线数量不是 10');
  const ids = imageSourceIds();
  if (ids.length !== 50) failures.push(`图片数量为 ${ids.length}，应为 50`);
  if (new Set(ids).size !== 50) failures.push('图片 ID 存在重复，无法保证 50 张独立图片');
  for (const style of MOCK_STYLES) {
    if (!style.mainImage) failures.push(`${style.code} 缺少主图`);
    if (!style.name || !style.category || !style.material || !style.description) failures.push(`${style.code} 字段不完整`);
  }
  if (failures.length) throw new Error(`MOCK 数据校验失败：\n- ${failures.join('\n- ')}`);
  return {
    styles: MOCK_STYLES.length,
    men: MOCK_STYLES.filter((style) => style.gender === '男装').length,
    women: MOCK_STYLES.filter((style) => style.gender === '女装').length,
    china: MOCK_STYLES.filter((style) => style.region === '中国').length,
    overseas: MOCK_STYLES.filter((style) => style.region === '海外').length,
    images: ids.length,
  };
}

async function exists(filePath) {
  try { await access(filePath); return true; } catch { return false; }
}

async function sha256File(filePath) {
  return createHash('sha256').update(await readFile(filePath)).digest('hex');
}

async function downloadOne(sourceId) {
  const fileName = `MOCK_source-${sourceId}.jpg`;
  const filePath = path.join(imageDir, fileName);
  if (await exists(filePath)) {
    const metadata = await stat(filePath);
    if (metadata.size > 1024) return { sourceId, fileName, filePath, bytes: metadata.size, contentType: 'image/jpeg' };
  }
  const candidatePath = path.join(projectRoot, 'tmp', 'mock-library-v2', 'candidates', `pexels-${sourceId}.jpg`);
  if (await exists(candidatePath)) {
    await copyFile(candidatePath, filePath);
    const metadata = await stat(filePath);
    return { sourceId, fileName, filePath, bytes: metadata.size, contentType: 'image/jpeg' };
  }
  const sourceUrl = `https://images.pexels.com/photos/${sourceId}/pexels-photo-${sourceId}.jpeg?auto=compress&cs=tinysrgb&w=1200`;
  const response = await fetch(sourceUrl, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`图片 ${sourceId} 下载失败：HTTP ${response.status}`);
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) throw new Error(`图片 ${sourceId} 返回了非图片内容`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 1024) throw new Error(`图片 ${sourceId} 文件过小`);
  await writeFile(filePath, buffer);
  return { sourceId, fileName, filePath, bytes: buffer.length, contentType };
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
  const sourceIds = imageSourceIds();
  const images = await mapLimit(sourceIds, 5, downloadOne);
  await writeFile(path.join(workDir, 'download-manifest.json'), JSON.stringify({ images }, null, 2));
  return new Map(images.map((image) => [image.sourceId, image]));
}

async function uploadOne(filePath, contentType = '') {
  const relativePath = path.relative(projectRoot, filePath);
  if (relativePath.startsWith('..')) throw new Error(`上传文件必须位于项目目录内：${filePath}`);
  const { stdout } = await execFileAsync(process.execPath, [
    larkRun, 'apps', '+file-upload', '--app-id', appId, '--file', relativePath, '--format', 'json',
  ], { cwd: projectRoot, maxBuffer: 2 * 1024 * 1024 });
  const response = JSON.parse(stdout);
  if (!response.ok || !response.data?.path) throw new Error(response.error?.message || response.message || `上传失败：${filePath}`);
  const bucketMatch = String(response.data.download_url).match(/\/storage\/object\/([^/]+)\//u);
  if (!bucketMatch) throw new Error(`上传结果缺少 bucket id：${filePath}`);
  return {
    filePath,
    path: response.data.path,
    bucketId: bucketMatch[1],
    contentType: response.data.type || contentType || 'application/octet-stream',
    bytes: (await stat(filePath)).size,
    sha256: await sha256File(filePath),
  };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;');
}

function garmentOutline(category) {
  if (category === '连衣裙') {
    return '<path d="M120 55 L175 55 L190 105 L175 125 L185 305 L110 305 L120 125 L105 105 Z"/><path d="M120 55 Q147 90 175 55"/><path d="M123 145 Q147 155 172 145"/><path d="M125 210 L170 210"/>';
  }
  if (category === '背心') {
    return '<path d="M115 55 L132 50 L147 72 L163 50 L180 55 L190 285 L105 285 Z"/><path d="M115 55 Q120 95 132 50 M180 55 Q175 95 163 50"/><path d="M147 72 L147 285"/>';
  }
  const sleeve = category === 'T恤' ? 'M110 55 L65 105 L88 135 L105 118 L105 285 L190 285 L190 118 L207 135 L230 105 L185 55' : 'M110 55 L55 95 L80 300 L112 292 L110 180 L185 180 L183 292 L215 300 L240 95 L185 55';
  const collar = category === '西装' || category === '外套'
    ? '<path d="M110 55 L147 105 L185 55"/><path d="M147 105 L147 285"/><path d="M120 75 L147 105 L174 75"/>'
    : category === '衬衫' || category === '毛衣'
      ? '<path d="M125 55 Q147 82 170 55"/><path d="M147 80 L147 285"/>'
      : '<path d="M125 55 Q147 78 170 55"/>';
  return `<path d="${sleeve}"/>${collar}`;
}

function measurementRows(style) {
  const rows = [
    ['胸围 / Chest', '104', '108', '112', '116', '120'],
    ['肩宽 / Shoulder', '43.5', '45', '46.5', '48', '49.5'],
    ['衣长 / Length', '66', '68', '70', '72', '74'],
    ['袖长 / Sleeve', style.tags.includes('无袖') ? '—' : '61', style.tags.includes('无袖') ? '—' : '62', style.tags.includes('无袖') ? '—' : '63', style.tags.includes('无袖') ? '—' : '64', style.tags.includes('无袖') ? '—' : '65'],
    ['下摆 / Hem', '106', '110', '114', '118', '122'],
  ];
  return rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('');
}

function documentBody(style, slug) {
  if (slug === 'size-sheet') {
    return `<h2>基础尺寸表</h2><p>单位：厘米。以下为 MOCK 演示尺寸，不用于生产、放码或验收。</p>
      <table><thead><tr><th>部位</th><th>S</th><th>M</th><th>L</th><th>XL</th><th>XXL</th></tr></thead><tbody>${measurementRows(style)}</tbody></table>
      <div class="note"><strong>测量说明</strong><br/>衣长从后领中点垂直量至下摆；胸围按腋下 2 cm 水平测量；允许公差 ±1 cm。</div>`;
  }
  if (slug === 'craft') {
    return `<h2>工艺与质量说明</h2><div class="grid"><div><strong>廓形</strong><p>${escapeHtml(style.silhouette)}</p></div><div><strong>基础尺码</strong><p>${escapeHtml(style.baseSize)}</p></div><div><strong>车缝要求</strong><p>明线 0.1 cm，暗线 1.0 cm，针距 12–14 针 / 3 cm。</p></div><div><strong>整烫要求</strong><p>中低温整烫，避免压痕与极光。</p></div></div>
      <h2>关键质量控制点</h2><ul><li>左右对称，领口、门襟和下摆不得起扭。</li><li>车线顺直，无跳针、断线、漏缝与多余线头。</li><li>色差、纬斜与面料疵点按企业 AQL 标准检查。</li><li>本文件仅用于 MOCK 产品演示，不构成生产版单。</li></ul>`;
  }
  if (slug === 'bom-fabric') {
    return `<h2>BOM 与面料卡</h2><table><thead><tr><th>项目</th><th>建议规格</th><th>备注</th></tr></thead><tbody>
      <tr><td>主面料</td><td>${escapeHtml(style.material)}</td><td>MOCK 建议值</td></tr>
      <tr><td>配色</td><td>${escapeHtml(style.color)}</td><td>按实物确认色差</td></tr>
      <tr><td>缝纫线</td><td>高强涤纶线 120D / 3</td><td>同色或近色</td></tr>
      <tr><td>主标 / 洗水标</td><td>按客户品牌规范</td><td>MOCK 无真实商标</td></tr>
      <tr><td>包装</td><td>可回收挂衣袋 + 再生纸吊牌</td><td>演示建议</td></tr></tbody></table>
      <div class="note"><strong>面料说明</strong><br/>克重、缩率、色牢度和成分均为 MOCK 展示数据；客户导入后应替换为 ERP / 检测报告中的真实值。</div>`;
  }
  return `<h2>版型预览示意</h2><div class="pattern-wrap"><svg viewBox="0 0 300 340" role="img" aria-label="服装结构示意">${garmentOutline(style.category)}</svg><div><p><strong>款式：</strong>${escapeHtml(style.name)}</p><p><strong>品类：</strong>${escapeHtml(style.category)}</p><p><strong>廓形：</strong>${escapeHtml(style.silhouette)}</p><p><strong>基码：</strong>${escapeHtml(style.baseSize)}</p></div></div>
    <div class="warning">非 CAD / PRJ 原件。本页仅用于演示版型总览的关联方式，不能用于排料、放码、裁剪或生产。</div>`;
}

function documentHtml(style, slug, title) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><style>
    @page{size:A4;margin:16mm}*{box-sizing:border-box}body{margin:0;color:#1f2f27;font-family:"Microsoft YaHei","Noto Sans CJK SC",sans-serif;font-size:12px;line-height:1.65}
    header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0b9b68;padding-bottom:12px;margin-bottom:22px}.brand{font-size:11px;letter-spacing:.16em;color:#0b9b68;font-weight:700}.mock{background:#fff4df;color:#9a6515;border:1px solid #f2d29a;border-radius:5px;padding:4px 9px;font-weight:700;font-size:10px;letter-spacing:.08em}
    h1{font-size:25px;margin:7px 0 4px}h2{font-size:15px;margin:22px 0 9px;color:#153b2a}p{margin:5px 0 10px}.meta{display:grid;grid-template-columns:1fr 1fr;gap:4px 28px;background:#f5f8f6;border:1px solid #dfe8e2;border-radius:7px;padding:13px 15px}.meta div{display:flex;gap:8px}.meta span:first-child{color:#75847c;min-width:54px}.meta strong{font-weight:600}
    table{width:100%;border-collapse:collapse;margin:12px 0 18px}th,td{border:1px solid #dce5df;padding:8px 9px;text-align:left;vertical-align:top}th{background:#eef7f1;color:#28563f}td:not(:first-child){text-align:center}
    ul{padding-left:20px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.grid>div{border:1px solid #e1e8e3;border-radius:6px;padding:11px}.grid p{margin:3px 0}.note{border-left:4px solid #0b9b68;background:#f4faf6;padding:11px 13px;margin-top:16px}.warning{border-left:4px solid #d38a21;background:#fff7e8;padding:11px 13px;margin-top:18px;color:#754c10;font-weight:600}
    .pattern-wrap{display:grid;grid-template-columns:300px 1fr;gap:24px;align-items:center;margin-top:16px}.pattern-wrap svg{width:280px;height:318px;border:1px dashed #a7b9ae;background:#fbfdfc;border-radius:8px}.pattern-wrap path{fill:none;stroke:#244d38;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}.pattern-wrap p{margin:10px 0}.footer{position:fixed;bottom:-8mm;left:0;right:0;display:flex;justify-content:space-between;color:#8b9991;font-size:9px;border-top:1px solid #e5ece7;padding-top:6px}
  </style></head><body><header><div><div class="brand">HUILI · GARMENT LIBRARY</div><h1>${escapeHtml(title)}</h1><div>${escapeHtml(style.code)} · ${escapeHtml(style.name)}</div></div><div class="mock">MOCK · 演示数据</div></header>
    <section class="meta"><div><span>款号</span><strong>${escapeHtml(style.code)}</strong></div><div><span>品类</span><strong>${escapeHtml(style.category)}</strong></div><div><span>适用</span><strong>${escapeHtml(style.gender)}</strong></div><div><span>季节</span><strong>${escapeHtml(style.season)}</strong></div><div><span>颜色</span><strong>${escapeHtml(style.color)}</strong></div><div><span>面料</span><strong>${escapeHtml(style.material)}</strong></div></section>
    ${documentBody(style, slug)}<div class="footer"><span>汇黎服装资料库 · MOCK 演示</span><span>${escapeHtml(style.code)} · 非生产用途</span></div></body></html>`;
}

const pdfDocuments = [
  { slug: 'size-sheet', title: '尺寸规格表', assetTitle: '尺寸规格', kind: 'size_sheet' },
  { slug: 'craft', title: '工艺说明', assetTitle: '工艺说明', kind: 'craft' },
  { slug: 'bom-fabric', title: 'BOM 与面料卡', assetTitle: 'BOM与面料卡', kind: 'other' },
  { slug: 'pattern-preview', title: '版型预览示意', assetTitle: '版型预览示意', kind: 'pattern_preview' },
];

async function generatePdf(style, document) {
  await mkdir(pdfDir, { recursive: true });
  await mkdir(htmlDir, { recursive: true });
  const stem = `MOCK_${fileCode(style)}_${document.slug}`;
  const htmlPath = path.join(htmlDir, `${stem}.html`);
  const pdfPath = path.join(pdfDir, `${stem}.pdf`);
  await writeFile(htmlPath, documentHtml(style, document.slug, document.title), 'utf8');
  if (!(await exists(pdfPath))) {
    const profileDir = path.join(workDir, 'pdf-profiles', stem);
    await mkdir(profileDir, { recursive: true });
    try {
      await execFileAsync(edgePath, [
        '--headless', '--disable-gpu', '--no-sandbox', '--no-pdf-header-footer',
        `--user-data-dir=${profileDir}`, `--print-to-pdf=${pdfPath}`, pathToFileURL(htmlPath).href,
      ], { maxBuffer: 4 * 1024 * 1024, windowsHide: true });
      for (let attempt = 0; attempt < 10 && !(await exists(pdfPath)); attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    } finally {
      const resolved = path.resolve(profileDir);
      if (resolved.startsWith(path.resolve(workDir) + path.sep)) await rm(resolved, { recursive: true, force: true });
    }
  }
  if (!(await exists(pdfPath))) throw new Error(`PDF 生成失败：${pdfPath}`);
  return { style, document, pdfPath, htmlPath, bytes: (await stat(pdfPath)).size };
}

async function generatePdfs() {
  const tasks = MOCK_STYLES.flatMap((style) => pdfDocuments.map((document) => ({ style, document })));
  return mapLimit(tasks, 4, ({ style, document }) => generatePdf(style, document));
}

async function uploadAssets(imageMap, generatedPdfs) {
  const manifestPath = path.join(workDir, 'upload-manifest-v2.json');
  let previous = [];
  if (await exists(manifestPath)) {
    try {
      const parsed = JSON.parse(await readFile(manifestPath, 'utf8'));
      if (Array.isArray(parsed)) previous = parsed;
    } catch { previous = []; }
  }
  const previousByKey = new Map(previous.map((item) => [item.key, item]));
  const tasks = [
    ...Array.from(imageMap.values()).map((image) => ({
      key: `image:${image.sourceId}`,
      sourceId: image.sourceId,
      filePath: image.filePath,
      contentType: image.contentType,
      type: 'image',
    })),
    ...generatedPdfs.map((generated) => ({
      key: `pdf:${generated.style.code}:${generated.document.slug}`,
      sourceId: null,
      styleCode: generated.style.code,
      slug: generated.document.slug,
      filePath: generated.pdfPath,
      contentType: 'application/pdf',
      type: 'pdf',
    })),
  ];
  const uploaded = await mapLimit(tasks, 4, async (task) => {
    const existing = previousByKey.get(task.key);
    if (existing?.path && existing?.bucketId && await exists(task.filePath)) return existing;
    const result = await uploadOne(task.filePath, task.contentType);
    return { ...task, ...result, uploadReused: false };
  });
  await writeFile(manifestPath, JSON.stringify(uploaded, null, 2));
  return uploaded;
}

function styleNotes(style) {
  return `[MOCK] 非真实业务数据，仅用于验证图片展示、标签检索、尺寸工艺与版型预览关联。${style.region}演示款式，主图来源 Pexels photo ${style.mainImage}。`;
}

function assetValues({ style, id, name, kind, extension, mimeType, bytes, upload, version, notes, aiTags = '', aiDescription = '', relatedAssetId = null }) {
  return `(${sql(id)},${sql(stableUuid(`mock-style-v2:${style.code}`))},${sql(name)},${sql(kind)},${sql(extension)},${sql(mimeType)},${bytes},${sql('app')},${sql(upload.path)},${sql(upload.bucketId)},${sql('')},${sql(version)},${sql(notes)},${sql(upload.sha256)},NULL,${sql('')},${sql(aiTags)},${sql(aiDescription)},${sql('ready')},CURRENT_TIMESTAMP,${relatedAssetId ? sql(relatedAssetId) : 'NULL'})`;
}

async function buildSql(imageMap, generatedPdfs, uploaded) {
  const uploadByKey = new Map(uploaded.map((item) => [item.key, item]));
  const styleRows = [];
  const assetRows = [];
  const activityRows = [];
  for (const style of MOCK_STYLES) {
    const styleId = stableUuid(`mock-style-v2:${style.code}`);
    const coverAssetId = stableUuid(`mock-asset-v2:${style.code}:image:${style.mainImage}`);
    styleRows.push(`(${sql(styleId)},${sql(style.code)},${sql(style.name)},${sql(style.category)},${sql(style.gender)},${sql(style.season)},${sql(style.sizes)},${sql(style.material)},${sql(style.color)},${sql(style.tags)},${sql(styleNotes(style))},${sql('ready')},${sql(coverAssetId)},${sql(brandFor(style))},${sql(style.garmentType)},${sql(style.baseSize)},${sql(style.silhouette)},${sql(erpFor(style))},${sql(style.tags)},${sql(style.description)},${sql('ready')},CURRENT_TIMESTAMP)`);
    activityRows.push(`(${sql(stableUuid(`mock-activity-v2:${style.code}`))},${sql(styleId)},${sql('mock_seed')},${sql(`[MOCK] ${style.code} ${style.name} 演示档案已初始化，非真实业务记录。`)})`);

    const allImages = [style.mainImage, ...style.images];
    for (let imageIndex = 0; imageIndex < allImages.length; imageIndex += 1) {
      const sourceId = allImages[imageIndex];
      const image = imageMap.get(sourceId);
      const upload = uploadByKey.get(`image:${sourceId}`);
      if (!image || !upload) throw new Error(`图片上传记录缺失：${style.code} / ${sourceId}`);
      const suffix = imageIndex === 0 ? '主图' : `补充图_${String(imageIndex + 1).padStart(2, '0')}`;
      const assetId = stableUuid(`mock-asset-v2:${style.code}:image:${sourceId}`);
      const extension = path.extname(image.filePath).slice(1).toLowerCase() || 'jpg';
      assetRows.push(assetValues({
        style, id: assetId, name: `MOCK_${fileCode(style)}_${suffix}.${extension}`, kind: imageIndex === 0 ? 'garment' : 'detail',
        extension, mimeType: upload.contentType, bytes: upload.bytes, upload, version: 'MOCK V1',
        notes: `[MOCK] Pexels photo ${sourceId}，仅用于服装资料库界面、图片展示与检索演示。`,
        aiTags: style.tags, aiDescription: style.description,
      }));
    }

    for (const document of pdfDocuments) {
      const upload = uploadByKey.get(`pdf:${style.code}:${document.slug}`);
      if (!upload) throw new Error(`PDF 上传记录缺失：${style.code} / ${document.slug}`);
      const assetId = stableUuid(`mock-asset-v2:${style.code}:pdf:${document.slug}`);
      assetRows.push(assetValues({
        style, id: assetId, name: `MOCK_${fileCode(style)}_${document.assetTitle}.pdf`, kind: document.kind,
        extension: 'pdf', mimeType: 'application/pdf', bytes: upload.bytes, upload, version: 'MOCK V1',
        notes: document.slug === 'pattern-preview'
          ? '[MOCK] 版型结构示意，非 CAD / PRJ 原件，非生产用途。'
          : `[MOCK] ${document.title}演示资料，非生产用途，客户导入后应替换为真实 ERP / CAD 数据。`,
      }));
    }
  }
  const collectionRows = collections.map((collection) => `(${sql(stableUuid(`mock-collection-v2:${collection.id}`))},${sql(collection.name)},${sql(collection.category)},${sql(collection.brand)},${sql(collection.season)},${sql(collection.gender)})`);
  const oldCollectionSql = oldCollectionNames.map(sql).join(',');
  return [
    'BEGIN;',
    `DELETE FROM garment_ai_job WHERE asset_id IN (SELECT id FROM garment_asset WHERE style_id IN (SELECT id FROM garment_style WHERE code LIKE 'HL-M26-%' OR code LIKE 'MOCK-%'));`,
    `DELETE FROM garment_activity WHERE style_id IN (SELECT id FROM garment_style WHERE code LIKE 'HL-M26-%' OR code LIKE 'MOCK-%');`,
    `DELETE FROM garment_asset WHERE style_id IN (SELECT id FROM garment_style WHERE code LIKE 'HL-M26-%' OR code LIKE 'MOCK-%');`,
    `DELETE FROM garment_style WHERE code LIKE 'HL-M26-%' OR code LIKE 'MOCK-%';`,
    `DELETE FROM garment_collection WHERE name LIKE 'MOCK-%' OR name IN (${oldCollectionSql});`,
    `INSERT INTO garment_style (id,code,name,category,gender,season,sizes,material,color,tags,notes,status,cover_asset_id,brand,garment_type,base_size,silhouette,erp_source,ai_tags,ai_description,ai_index_status,ai_indexed_at) VALUES\n${styleRows.join(',\n')};`,
    `INSERT INTO garment_asset (id,style_id,name,kind,extension,mime_type,bytes,storage,file_path,bucket_id,drive_url,version,notes,sha256,preview_json,preview_error,ai_tags,ai_description,ai_status,ai_indexed_at,related_asset_id) VALUES\n${assetRows.join(',\n')};`,
    `INSERT INTO garment_collection (id,name,category,brand,season,gender) VALUES\n${collectionRows.join(',\n')};`,
    `INSERT INTO garment_activity (id,style_id,action,message) VALUES\n${activityRows.join(',\n')};`,
    'COMMIT;',
    '',
  ].join('\n\n');
}

async function main() {
  const summary = validateCatalog();
  if (process.argv.includes('--validate-only')) {
    process.stdout.write(JSON.stringify({ ok: true, ...summary }, null, 2) + '\n');
    return;
  }
  await mkdir(workDir, { recursive: true });
  if (process.argv.includes('--generate-only')) {
    const generated = await generatePdfs();
    process.stdout.write(JSON.stringify({ ok: true, ...summary, pdfs: generated.length, pdfDir }, null, 2) + '\n');
    return;
  }
  const imageMap = await downloadImages();
  const generatedPdfs = await generatePdfs();
  const uploaded = await uploadAssets(imageMap, generatedPdfs);
  const seedSql = await buildSql(imageMap, generatedPdfs, uploaded);
  const sqlPath = path.join(workDir, 'seed.sql');
  await writeFile(sqlPath, seedSql, 'utf8');
  const catalog = {
    generatedAt: new Date().toISOString(),
    summary,
    styles: MOCK_STYLES.map((style) => ({
      code: style.code, name: style.name, category: style.category, gender: style.gender,
      region: style.region, images: [style.mainImage, ...style.images],
    })),
    assets: uploaded.length,
    sqlPath,
  };
  await writeFile(path.join(workDir, 'catalog.json'), JSON.stringify(catalog, null, 2));
  process.stdout.write(JSON.stringify({ ok: true, ...summary, pdfs: generatedPdfs.length, assets: uploaded.length, sqlPath, workDir }, null, 2) + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
