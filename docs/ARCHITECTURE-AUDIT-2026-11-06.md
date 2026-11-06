# 汇黎服饰服装资料中心 · 架构与数据流转审计

- **审计日期**：2026-11-06
- **环境**：客户租户 `icnokrxuxiqu.feishu.link`，妙搭应用 `app_17hgha7vgmc`（客户 CLI `--profile huili-customer --as user`）
- **代码基线**：本地 `sprint/default` HEAD `2860099`，工作区干净；线上最近发布提交 `af48e40`（release `7704884776528989126`，finished）
- **审计方式**：源码通读 + 线上只读 SQL + 线上日志/指标 + 本地测试与类型检查
- **变更声明**：本次审计未修改任何代码、数据库数据或线上配置；仅新增本审计文档。所有线上查询均为只读 SELECT。审计后的代码优化见 [`OPTIMIZATION-2026-11-06.md`](./OPTIMIZATION-2026-11-06.md)。

---

## 0. 结论摘要

**框架是通的，主数据流也是通的，但当前仍属于“可演示、可试用的 MVP”，还不能称为生产就绪。**

三条硬门槛尚未跨过：

1. **真实业务数据严重不足**：24 个款式中 21 个是 MOCK、2 个是“授权待核”的公开样例，只有 1 个是业务资料；按当前齐套规则，0 个款式完整。生产环境里真实用户打开就看到演示数据，无法证明业务闭环。
2. **权限与审计不成立**：所有已登录的租户用户都对全部款式、附件、资料集和全局设置拥有读写权限；没有只读/编辑/管理员角色，操作记录也不返回操作人。对客户生产系统，这是治理层面的硬缺口。
3. **文件签名不稳定且失败被静默吞掉**：上线后 15 分钟内出现 23 条 ERROR，其中 10 次 `createSignedUrl` ETIMEDOUT；`assetUrl()` 捕获异常后返回 `null`，接口仍是 200，页面只是“没有图”，监控指标也不报错。

此外还有三类结构性问题，会在数据量或使用人数上来后放大：

- 字段语义重叠、状态值冗余，且编辑表单会把 `ready` 静默改回 `draft`；
- AI 任务表把“缓存”和“审计”混在一起，同一图片哈希可产生多条重复记录，附件与任务无法追溯；
- 列表搜索、筛选项和首页概览都按全表/逐条签名的方式工作，10k 款式规模下会明显退化。

做得好的部分也应明确：模块边界清晰，DTO 校验完整，上传有大小/扩展名/路径穿越/桶归属/文件元数据校验，删除关联关系用了事务，AI 标签归一化和排序权重有共享实现，26 项领域测试和前后端类型检查全部通过。

---

## 1. 本次核查结果

### 1.1 自动化检查

| 检查项 | 结果 |
|---|---|
| `node --test`（识图、工作区领域、ERP 导入、PRJ 解析） | **26 通过 / 0 失败** |
| `npm run type:check`（server + client） | **均退出码 0** |
| 工作区状态 | 干净，HEAD `2860099` |

### 1.2 线上数据基线

| 对象 | 数量/结果 |
|---|---|
| 款式 | 24 |
| 附件 | 172，合计 34,642,449 字节（约 34.6 MB） |
| 资料集 | 5 |
| AI 任务 | 7 |
| 操作记录 | 29 |
| 资料库设置 | 1（全局单例） |
| 数据性质 | 21 MOCK / 2 public_sample / 1 business |
| 附件存储 | 172 全部 `app`，0 个 `drive`，`drive_url` 全空 |
| 附件类型 | PDF 111、JPG 52、PLT 17、PRJ 4、WebP 1、DXF 1 |
| 附件 AI 状态 | 168 ready / 4 pending（1 张图片 + 3 个非图片版型文件） |
| 款式 AI 索引 | 22 ready / 2 pending |
| 齐套情况 | 0 个完全齐套；21 个缺版型原件；4 个缺工艺；4 个缺尺寸表；6 个缺细节图；1 个无任何附件 |

### 1.3 线上运行观测

- 最近聚合点：`total=10`、`error=0`、`p50=p99≈719ms`；样本很小，只能说明当前是测试流量，不能代表生产负载。
- 日志窗口内共 **23 条 ERROR**（约 15 分钟）：
  - 10 条 `createSignedUrl` → `fetch failed (ETIMEDOUT)`，单次约 500–580ms；
  - 10 条同源 Server SDK 错误（同一次失败被记录两次）；
  - 1 条 `GET /api/library/styles?page=1&pageSize=50` → **400**；
  - 1 条 gateway 错误、1 条 app_server 请求异常。
- 结论：文件签名链路在真实网络下会超时；当前错误被业务层捕获，未形成请求错误指标。

---

## 2. 架构与数据流判断

### 2.1 架构分层

```
React 19 + Vite (client)
        │  React Query / fetch
        ▼
NestJS 10 Controller (@NeedLogin)
        │  DTO 校验
        ▼
LibraryService / WorkspaceService / ImageAnalysisService
        │  Drizzle ORM
        ├──────────────► 妙搭 PostgreSQL（6 张 garment_* 表 + RLS）
        └──────────────► 妙搭私有对象存储（签名 URL）
```

- 前端按“资料库列表 / 款式详情 / 上传 / AI 识图 / 管理”拆页，职责清楚。
- 后端按 library / workspace / image-analysis / asset-url 拆服务，DTO 与 shared 类型共用，整体可维护性良好。
- `shared/image-analysis.ts` 与 `shared/library-domain.ts` 把标签归一化、品类同义词、齐套判断、集合匹配等纯规则抽出来，并有测试覆盖，这是这个项目最值得保留的部分。

### 2.2 主数据流

**上传 → 识图 → 确认 → 归档 → 检索**

1. `prepareUpload()` 计算 SHA-256、校验 20MB 与扩展名，通过 dataloom 上传到 `library/{userId}/{uuid}/{name}`。
2. `attach()` 校验桶归属、路径前缀、路径穿越、存储元数据大小、重复文件（同款号 + SHA-256 + 版本），写入附件并把 `aiStatus` 置为 `pending`。
3. 图片若带 AI 结果，`recordAssetAnalysis()` 尝试关联已有任务；随后 `refreshStyleAiIndex()` 汇总该款所有图片的标签/描述/状态到 `garment_style`。
4. 列表/详情/概览通过 `assetUrl()` 逐条生成 1 小时签名 URL。
5. 搜图页先按 SHA-256 查缓存，再调用 AI capability，人工确认后按品类/标签做加权召回。

**删除**

- 事务内清封面、解除预览图关联、删除附件行；
- 事务提交后再删存储文件；存储删除失败只打日志，接口返回 `storageDeleted:false`。

**批量导入**

- ERP 导入逐行校验、逐行 upsert，收集错误后返回，不是整批事务；
- 批量附件逐条调用 `attach()`，部分成功、部分失败。

### 2.3 判断

主链路没有“走不通”的断点，但存在 4 个可靠性缺口：

- AI 任务与附件的关联不是强制的（当前 7 条任务全部 `asset_id IS NULL`）；
- 款式上的 AI 标签/状态是派生冗余，只有特定写路径会刷新，种子/迁移脚本可绕过；
- 文件签名失败被转换成 `null`，前端无法区分“没有图”和“签名失败”；
- 删除是“先删数据库、后删存储”，失败会留下孤儿文件。

---

## 3. 关键发现（按优先级）

### P0-1 生产数据不真实，样例授权未闭环

**证据**

- 24 个款式：21 `mock`、2 `public_sample`、1 `business`。
- 公开样例的 `erp_source` 为“Vv衣学院公开资源（授权待核）”。
- 首页默认“全部资料”，没有默认隐藏 MOCK；真实用户进入即看到 21 个演示款式。
- 唯一 1 个业务款 `CS001` 还是 `draft`，没有任何附件；另有 1 个 MOCK 款 `CS001` 也无附件。

**影响**

- 不能证明真实业务闭环；
- 有版权/授权风险的公开样例进入客户生产库；
- 演示数据与业务数据混在一起，后续统计、搜索、齐套率全部被污染。

**建议**

- 上线前将 MOCK 与 public_sample 移出生产库，或至少默认过滤并加显著标识；
- 公开样例在授权确认前不得对客户全员开放；
- 建立“演示环境/生产环境”数据隔离，禁止用 seed 脚本直接写生产库。

---

### P0-2 没有角色与真正的权限边界

**证据**

- `pg_policies` 显示 5 张表均为：
  - `shared_read`：SELECT `USING (true)`；
  - `shared_insert`：INSERT `WITH CHECK (true)`；
  - `shared_update`：UPDATE `USING (true)` + `WITH CHECK (true)`；
  - 只有 `garment_asset` 额外有 `shared_delete`。
- 控制器全部只要求 `@NeedLogin()`，没有角色/管理员守卫。
- `WorkspaceService.settings()` 读取全局第一行，`saveSettings()` 更新同一个全局单例；任何登录用户都能改资料库名称和齐套规则。
- 线上访问范围是 `Tenant`，即租户内登录用户都能进入。

**影响**

- 任何能打开应用的员工都能改/删全部款式与附件、改全局设置；
- 没有只读用户、编辑用户、管理员的分层；
- 误操作和恶意操作都无法在应用层阻断。

**建议**

- 用妙搭应用角色（`+role-*`）或应用内 authz 建立 `viewer/editor/admin`；
- 删除、设置、批量导入仅管理员；
- RLS 从 `USING (true)` 收紧为按角色/成员关系判断；
- 至少给 `garment_library_settings` 增加管理员写限制。

---

### P0-3 文件签名超时被静默吞掉

**证据**

- 线上日志 15 分钟内 10 次 `createSignedUrl` ETIMEDOUT，单次约 500–580ms。
- `library.service.ts:69-78` 的 `assetUrl()` 捕获异常后返回 `null`，调用方照常返回 200。
- `mapStyle()` 对每张封面逐条签名（`library.service.ts:144`），`detail()` 对每个附件逐条签名（`:384`），`overview()` 对每个资料集封面逐条签名（`workspace.service.ts:82`）。
- 指标接口返回的 `error=0`，与日志中的 ERROR 不一致。

**影响**

- 用户看到的是“图片/文件不见了”，而不是“加载失败”；
- 24–48 张卡片的列表页首屏可能触发几十次签名请求，任一次超时都让对应卡片缺图；
- 监控无法发现这类故障。

**建议**

- 使用 SDK 的 `createSignedUrls()` 批量签名，按页面一次请求；
- 对签名失败做短 TTL 负缓存 + 后台重试，不要把失败永久当成 `null`；
- 前端区分“无附件”“签名失败”“加载中”，给出重试；
- 增加签名失败计数/告警，或至少在概览页显示“文件服务异常”。

---

### P1-1 `status` 字段语义冗余，编辑会静默改数据

**证据**

- `STYLE_STATUSES = ['draft','ready','archived']`，但 `STYLE_STATUS_LABELS` 把 `draft` 和 `ready` 都映射为“使用中”（`shared/api.interface.ts:9-11`）。
- `StyleForm` 只提供 `draft` / `archived` 两个选项（`StyleForm.tsx:89-91`），且初始化时把非 archived 一律写成 `draft`（`StyleForm.tsx:38`）。
- 线上 22 个 `ready`、2 个 `draft`。

**影响**

- 编辑任何一个 `ready` 款式并保存，状态会被静默改成 `draft`；
- 数据库里 `ready` 与 `draft` 没有业务差异，但值不同，筛选/统计/后续扩展会踩坑；
- 这是一个“看起来只是改资料，实际改了状态”的隐性数据变更。

**建议**

- 二选一：
  - 简化为 `active/archived`，迁移 22 条 `ready` 为 `active`；
  - 或赋予 `ready` 真正语义（如“审核通过”），并在表单和列表里显式提供。
- 禁止表单在用户未操作状态时重写状态值。

---

### P1-2 字段冗余的主要形态不是“列多”，而是“语义重叠 + 类型专用字段混放”

**证据（线上实际取值）**

| 字段 | 现状 | 问题 |
|---|---|---|
| `garment_type` | 22 填充 / 21 个不同值 | 基本是自由描述，和 `name`、`category`、`silhouette`、`ai_description` 重叠；没有筛选入口 |
| `silhouette` | 11 个值，含“宽松蝙蝠袖上衣 + 长款裙裤”“方领收腰 A 字”等组合短语 | 不可枚举、不可筛选，和 `garment_type` 重叠 |
| `season` | 5 个值：“2026春夏”“2026秋冬”“未注明”“夏”、空 | 年份/季节粒度不一致；“未注明”和空是两套缺失表达 |
| `base_size` | M / L / 50 | 字母码与数字码混用，没有尺码体系 |
| `sizes` | 7 个不同值，自由文本 | 没有结构化尺码表，无法做尺码对比/筛选 |
| `erp_source` | “MOCK ERP · 海外”“MOCK ERP · 中国”“Vv衣学院公开资源（授权待核）”、空 | 把“来源系统”和“来源说明/授权状态”混在一个字段 |
| `version` | “MOCK V1”“PUBLIC SAMPLE V1”“V1”“样例 V1 · M码” | 版本号、批次、备注混用 |
| `drive_url` | 0/172 使用 | 当前全部是 `app` 存储，但字段、DTO、上传页 drive tab 都保留 |
| `preview_json` / `preview_error` | 3 / 2 条使用 | 目前只服务 DXF 预览，却放在通用附件表 |
| `ai_tags` / `ai_description` / `ai_status` | 52 个有标签，但 168 个 `ready` 里包含大量非图片 | 类型专用字段放在通用附件表，非图片的 AI 状态没有意义 |
| `style.ai_tags` / `ai_description` / `ai_index_status` | 22 个 ready | 从附件派生的冗余字段，没有数据库级一致性保障 |
| `garment_ai_job.analysis_json` | 与附件上的 `ai_tags/ai_description` 重复 | 缓存、审计、展示三份数据可能漂移 |

**判断**

- 不是“字段数量过多”，而是：
  1. **语义重叠**：`garment_type` / `silhouette` / `name` / `ai_description`；`season` / `sizes` / `base_size`；`erp_source` / `data_kind` / `import_batch`。
  2. **类型专用字段混放**：DXF 预览、图片 AI、云盘链接都塞在通用附件表。
  3. **派生字段无一致性保证**：款式上的 AI 汇总、封面 ID。
  4. **缓存与审计共表**：AI 任务同时承担缓存和审计。

**建议**

- 保留：`code/name/category/gender/brand/tags/notes/material/color/status/data_kind/import_batch`。
- 归一化：
  - `season` → `season_year` + `season_code`（或至少枚举 + 空值统一）；
  - `base_size` / `sizes` → 尺码体系 + 结构化尺码行（若业务需要）；
  - `erp_source` → `source_system` + `source_note`（授权状态单独字段）；
  - `version` → 数字版本 + 标签。
- 合并或删除：
  - `garment_type` 与 `silhouette` 至少选一个保留；若要保留，改为可枚举的结构化属性（领型/袖长/版型/长度）。
  - 非图片附件的 `ai_*` 置为 `not_applicable`，或拆到 `asset_ai_analysis` 表。
  - `drive_url` 若近期不用，保留字段但隐藏入口；否则明确产品承诺。
- `preview_json` / `preview_error` 建议改名为 `dxf_preview_json` / `dxf_preview_error`，或拆到 DXF 专用表。

---

### P1-3 AI 任务表把缓存与审计混在一起，且当前全部未关联附件

**证据**

- 7 条 AI 任务，只有 3 个不同 `source_sha256`；同一哈希最多 4 条重复；`asset_id` 7/7 为 NULL。
- `ImageAnalysisService.save()` 每次都插入新行（`image-analysis.service.ts:84-106`）。
- `find()` 取该哈希最新的 success/confirmed 行（`:70-82`），不区分资产。
- `recordAssetAnalysis()` 只尝试关联“最新一条 asset_id 为 NULL 的同哈希任务”（`:108-156`），因此重复任务会持续堆积。
- `reviewAssetAi()` 在用户“清除 AI 标签”时把附件 `aiStatus` 设为 `failed`（`library.service.ts:846-851`），但没有同步更新/失效 AI 任务缓存；再次识图同图仍可能命中旧标签。

**影响**

- 无法从任务追溯到具体附件/款式；
- 缓存表随使用增长，重复行增加；
- “用户主动清除”和“AI 识别失败”共用一个 `failed`，统计会失真；
- 清除后缓存仍返回旧结果，行为不一致。

**建议**

- 拆两张表：
  - `ai_analysis_cache`：唯一键 `(source_sha256, capability_id, prompt_version)`，只存最新有效结果；
  - `ai_analysis_audit`：每次调用/确认/清除一条，`asset_id` 可空但必须记录事件类型。
- 或至少给 `garment_ai_job` 加部分唯一索引（`asset_id IS NULL` 时按哈希唯一）并引入 `ignored` 状态。
- `reviewAssetAi(clear)` 同步把缓存标记为失效/忽略，而不是只改附件状态。
- 非图片附件不要写入 `pending` AI 状态。

---

### P1-4 搜索、筛选项、首页概览的扩展性不足

**证据**

- `list()` 的文本搜索对 10 个字段做 `ILIKE '%term%'`（`library.service.ts:173-184`），前导通配符无法使用普通 B-tree。
- 线上索引只有 `category`、`_updated_at`、`ai_index_status`、`(data_kind, import_batch)` 等 B-tree；没有 `pg_trgm`/GIN 全文索引。
- `brand`、`season`、`base_size`、`gender` 等筛选字段没有索引。
- `facets()` 把所有款式的 7 个字段全部读进内存再算唯一值（`library.service.ts:692-714`）。
- `overview()` 把所有款式、所有附件、所有资料集读进内存（`workspace.service.ts:59-85`），并对每个资料集逐条签名封面。
- `list()` 的 `count(*)` 和分页查询都带多个 `EXISTS` 子查询（齐套、有图、版型/尺寸/工艺）。

**影响**

- 当前 24 行无感；到 1 万款式、7 万附件时，列表、筛选项、首页都会变成全表扫描/大对象传输。
- 首页每次刷新都重新计算全部集合计数和封面，成本随数据线性增长。

**建议**

- 文本搜索：启用 `pg_trgm` + GIN 索引，或建立独立的搜索表/物化视图；中文可评估 `zhparser` 或外部搜索。
- 筛选项：用 SQL `DISTINCT`/`GROUP BY` 代替全量读内存，并按需缓存。
- 首页：建立统计汇总表或物化视图，按写操作增量更新；封面只取每个集合第一条，并批量签名。
- 为 `brand/season/base_size/gender` 增加按需索引；确认实际查询模式后再加，避免过度索引。
- 排序权重目前在 SQL 和 TS 各实现一份（`library.service.ts:316-335` 与 `shared/image-analysis.ts`），建议收敛为单一配置源，避免漂移。

---

### P1-5 齐套规则与真实资料不匹配，导致“全部未齐套”

**证据**

- 设置行 `required_kinds = garment,pattern,size_sheet,craft`。
- 24 个款式中 0 个完全齐套；21 个缺版型原件；4 个缺工艺；4 个缺尺寸表；6 个缺细节图。
- 首页因此显示“资料齐套 0 / 待补齐 23”。

**影响**

- 齐套率失去区分度，用户会忽略这个指标；
- 版型原件在真实业务中可能只对部分款式存在，强制要求会让所有款式永远“不完整”；
- 若后续按齐套率考核/筛选，会误导业务。

**建议**

- 齐套规则按品类/业务类型配置，而不是全局一套；
- 区分“必需”和“建议”资料，展示分级完整度；
- 或在导入时补齐版型，否则把 `pattern` 从默认必需项中移除。

---

### P1-6 文件路径规范不一致

**证据**

- 应用上传使用 `library/{userId}/{uuid}/{name}`，`attach()` 强制校验该前缀（`library.service.ts:549-555`）。
- 线上 172 个附件的 `file_path` 全部是裸存储 ID（如 `1881074334247031.jpg`），因为种子脚本通过 `lark-cli apps +file-upload` 上传后直接写库（`scripts/seed-mock-library.mjs:282-296`）。
- 读取/签名按路径工作，所以现在能显示；但任何“重新走 attach 校验”的迁移、复制、重新入库都会被拒绝。

**影响**

- 应用上传与迁移/种子数据两套路径规范并存；
- 未来做跨租户迁移、附件修复、批量重传时容易踩坑；
- 存储清理/对账脚本需要同时理解两种路径。

**建议**

- 统一路径规范；迁移脚本要么重写为 `library/...`，要么在 `attach()` 中显式支持“受信任的迁移路径”并记录来源；
- 在附件表增加 `source`（app_upload / migration / cli_seed）和 `storage_key` 语义，避免把展示路径和存储键混用。

---

### P2-1 删除与导入的事务边界会产生孤儿文件/不完整审计

**证据**

- `deleteAsset()` 在事务内删数据库行，事务外删存储；存储失败只打日志（`library.service.ts:759-794`）。
- `attachBatch()` 逐条调用 `attach()`，部分成功（`:631-676`）。
- `importErp()` 逐行 select/update/insert，无整批事务，错误只返回给调用方（`:883-931`）。

**影响**

- 存储删除失败会留下孤儿文件，长期累积；
- 导入失败明细没有持久化，事后无法复查；
- 批量上传没有批次 ID，难以追踪一次操作的全貌。

**建议**

- 增加删除任务表/outbox，异步重试存储清理，并定期对账；
- 导入建立 `import_job` + `import_row_error` 记录；
- 批量上传返回批次 ID，操作记录关联批次。

---

### P2-2 操作记录不显示操作人

**证据**

- `activities()` 只 select `id/styleId/styleCode/action/message/createdAt`，没有 `_created_by`（`workspace.service.ts:54-57`）。
- `record()` 写入失败只打日志（`:47-50`）。
- AI 任务写入失败也只打日志（`image-analysis.service.ts:150-155`）。

**影响**

- 多用户场景下无法回答“是谁改的/删的”；
- 审计记录本身可能静默丢失。

**建议**

- 活动接口返回操作人（姓名/ID），前端展示；
- 审计写入失败进入可观测告警，不要只落日志；
- 关键操作（删除、设置、批量导入）与业务写入放在同一事务或 outbox。

---

### P2-3 约束与索引缺口

**证据**

- `garment_style.cover_asset_id` 没有外键（`pg_constraint` 仅显示 style_id / related_asset_id / activity.style_id / ai_job.asset_id）。
- `garment_asset.sha256` 没有索引，也没有 `(style_id, sha256, version)` 唯一约束；当前 172 条无重复，但并发上传存在竞态窗口。
- `garment_asset.cover_asset_id` 无索引（按 ID 查封面时用主键，实际影响小）。
- `garment_settings_owner` 是旧的按创建人唯一索引，与全局单例索引并存，属于遗留约束。

**影响**

- 封面可能悬空（当前代码有 fallback，所以 UI 不崩）；
- 并发重复上传可能绕过“先查后插”；
- 遗留索引增加理解成本。

**建议**

- `cover_asset_id` 加 `REFERENCES garment_asset(id) ON DELETE SET NULL`；
- 加 `UNIQUE (style_id, sha256, version)`（或按业务确认的去重键）；
- 清理 `garment_settings_owner`，保留单例唯一索引。

---

### P2-4 统计口径不一致

**证据**

- 首页 `overview()` 只统计非归档款式（`workspace.service.ts:85`），当前 23。
- 管理页 `stats()` 统计全部款式（`library.service.ts:948-950`），当前 24。
- 首页 `images` 只统计活跃款式的图片；管理页 `images` 统计全部附件中的图片。

**影响**

- 同一系统两个页面显示不同数字，用户会质疑数据准确性。

**建议**

- 明确“统计是否包含归档”，在 UI 标注口径；
- 或统一为“活跃/全部”两个指标并同时展示。

---

### P2-5 `pageSize=50` 会返回 400

**证据**

- 线上日志：`GET /api/library/styles?page=1&pageSize=50` → 400。
- DTO `pageSize` 最大 48（`library.dto.ts:65`）；当前前端用 24，所以不是 UI 问题。

**影响**

- 外部脚本/旧客户端/手工调用容易踩坑；
- 错误信息对调用方不够明确。

**建议**

- 文档写明上限，或把上限调整到 100 并在 DTO 错误里说明；
- 前端分页常量与服务端上限保持同一共享常量，避免再次漂移。

---

## 4. 字段清单与处理建议

### 4.1 `garment_style`

| 字段 | 现状/使用率 | 建议 |
|---|---|---|
| `code` | 唯一，24/24 | 保留 |
| `name` | 24/24 | 保留 |
| `category` | 24/24，含枚举外的“套装” | 统一枚举/查找表；或明确自由文本并做映射 |
| `gender` | 24/24，含“未分类” | 枚举 + 空值规范 |
| `season` | 23/24，粒度不一 | 拆年份/季节或枚举 |
| `sizes` | 23/24，自由文本 | 结构化尺码行（按业务需要） |
| `material` | 22/24，21 个不同值 | 保留文本 + 标签化，暂不强枚举 |
| `color` | 22/24，15 个不同值 | 保留文本 + 标签化 |
| `tags` | 23/24 | 保留 |
| `notes` | 23/24 | 保留 |
| `status` | 22 ready / 2 draft，UI 同义 | 简化为 active/archived，或实现 ready 语义 |
| `brand` | 23/24，4 个值 | 保留 |
| `garment_type` | 22/24，21 个值 | 与 silhouette 二选一；或结构化属性 |
| `base_size` | 23/24，M/L/50 | 尺码体系 + 规范值 |
| `silhouette` | 23/24，11 个值 | 结构化或删除 |
| `erp_source` | 22/24，来源与授权混写 | 拆 source_system/source_note |
| `ai_tags` | 22/24，派生 | 保留但明确“派生缓存” |
| `ai_description` | 22/24，派生 | 同上 |
| `ai_index_status` | 22 ready / 2 pending | 同上；增加重算/对账 |
| `data_kind` | 0 空 | 保留并强制 |
| `import_batch` | 2 空 | 保留；手工新建也应记录批次/来源 |
| `cover_asset_id` | 1 空 | 加外键 ON DELETE SET NULL |
| 审计列 | 单用户 | 保留并在活动 API 暴露操作人 |

### 4.2 `garment_asset`

| 字段 | 现状 | 建议 |
|---|---|---|
| `kind` / `extension` / `mime_type` / `bytes` | 正常 | 保留 |
| `storage` | 172 app / 0 drive | 保留枚举；若不用 drive，隐藏入口 |
| `file_path` / `bucket_id` | 两套路径规范 | 统一并记录来源 |
| `drive_url` | 0/172 | 保留字段但明确产品状态，或删除 |
| `version` | 批次/备注混写 | 数字版本 + 标签 |
| `sha256` | 172/172 | 加索引/唯一约束（按去重键） |
| `preview_json` / `preview_error` | 3 / 2，仅 DXF | 改名或拆表 |
| `related_asset_id` | 34 条，均为 pattern_preview→pattern | 保留 |
| `ai_tags` / `ai_description` / `ai_status` / `ai_indexed_at` | 仅图片有意义 | 非图片置 not_applicable 或拆表 |
| 审计列 | 单用户 | 保留 |

### 4.3 `garment_ai_job`

- 建议拆为缓存表 + 审计表；至少增加唯一键与 `ignored` 状态。
- `asset_id` 对审计记录应尽量非空；缓存记录可以为空。
- `capability_id` / `prompt_version` 保留，用于缓存失效。
- `duration_ms` / `error_message` 保留；当前 failed=0、error 全空。

### 4.4 `garment_collection`

- 它是“保存的筛选条件”，不是成员关系表；这是合理设计，不需要加成员表。
- 但 4/5 的 `data_kind` 为空，1 个 MOCK 款 `import_batch` 为空；空条件会匹配全部数据。
- 建议：保存时要求至少一个条件；对历史数据回填 `data_kind/import_batch`，或按创建时快照固化。

### 4.5 `garment_library_settings`

- 全局单例，`required_kinds` 用 CSV 存储；当前只有 4 种固定值，可接受。
- 旧 `garment_settings_owner` 唯一索引建议清理。
- 设置修改应限制为管理员。

### 4.6 `garment_activity`

- `action` 是自由字符串（upload、archive、mock_seed、settings、erp_import 等），没有枚举约束。
- 建议定义动作枚举、实体类型、实体 ID、操作人；消息文本保留给人看。
- 当前 `mock_seed` 20 条是种子操作，不应与真实业务操作混在同一统计里。

---

## 5. 生产就绪检查表

| 项目 | 状态 | 说明 |
|---|---|---|
| 登录与租户访问 | ✅ | `Tenant` + `require_login=true` |
| 应用内角色/权限 | ❌ | 所有登录用户可读写全部数据 |
| 数据审计（谁改了什么） | ❌ | 活动不返回操作人，AI/活动写入失败只打日志 |
| 演示/业务数据隔离 | ❌ | 21 MOCK + 2 公开样例默认可见 |
| 公开样例授权 | ❌ | “授权待核” |
| 文件签名可靠性 | ⚠️ | 已出现 ETIMEDOUT，失败静默 |
| 错误监控/告警 | ❌ | 签名失败不计入请求错误 |
| 搜索/筛选扩展性 | ⚠️ | ILIKE 全表、facets 全量读内存 |
| 首页概览扩展性 | ⚠️ | 全量款式/附件加载 |
| 删除可恢复性 | ⚠️ | 附件硬删除，无回收站；存储清理可能孤儿 |
| 导入可追溯性 | ⚠️ | 错误明细不持久化，无批次 ID |
| 结构化尺码/BOM | ❌ | 仅有自由文本尺码 |
| PRJ 支持 | ⚠️ | 只存原件；仅旧 ET PRJ 可预览；依赖本地 CAD |
| 单元/领域测试 | ✅ | 26 项通过 |
| 端到端/集成/压力测试 | ❌ | 未发现 |
| 前后端类型检查 | ✅ | 0 错误 |
| 数据备份/恢复 | ⚠️ | 依赖平台能力，未验证恢复演练 |

---

## 6. 建议路线图

### 上线前（P0，建议 1–2 周）

1. **清理/隔离演示数据**：MOCK 与 public_sample 移出生产或默认隐藏；公开样例授权确认。
2. **建立最小角色模型**：viewer/editor/admin；设置、删除、批量导入仅 admin；RLS 不再 `USING (true)`。
3. **修复文件签名链路**：批量签名 + 失败重试 + 负缓存 + 前端错误态 + 监控告警。
4. **修复 `ready → draft` 静默改写**：统一状态模型，迁移历史值。
5. **补齐活动操作人**：活动 API 返回 `_created_by`，前端展示。

### 1–2 个月（P1）

6. 拆分 AI 缓存/审计表，增加唯一键与 `ignored` 状态。
7. 归一化 `season/base_size/version/erp_source`，合并 `garment_type/silhouette`。
8. 为搜索加 `pg_trgm`/GIN 或搜索表；facets 改 SQL 聚合；首页改汇总表/物化视图。
9. 齐套规则按品类配置，区分必需/建议。
10. 统一文件路径规范，补 `cover_asset_id` 外键与去重唯一约束。
11. 删除 outbox + 孤儿文件对账；导入批次与错误明细持久化。

### 后续（P2）

12. 结构化尺码表/BOM/测量数据（如果业务需要）。
13. ERP 真实连接器或多维表格同步，替代手工导入。
14. PRJ 多版本兼容与预览能力评估。
15. 端到端测试、压力测试、故障演练。

---

## 7. 值得保留的设计

- **模块边界**：library / workspace / image-analysis / asset-url 职责清楚，Controller 薄，Service 集中业务规则。
- **DTO 校验**：文件大小、扩展名、哈希格式、批量上限、状态枚举等都有约束；`whitelist + forbidNonWhitelisted` 防止意外字段。
- **上传安全**：桶归属、路径前缀、路径穿越、存储元数据大小、重复文件检查，做得比多数 MVP 完整。
- **删除关联事务**：封面和预览图关联的清理在同一事务内，避免悬空引用。
- **共享领域规则**：标签归一化、品类同义词、齐套判断、集合匹配抽到 shared，并有 26 项测试；这是后续重构的安全网。
- **数据来源字段**：`data_kind` / `import_batch` 的方向是对的，只是需要在所有写路径（含 seed/导入/手工新建）一致落实。
- **签名 URL 缓存与重试**：已有内存缓存、请求去重和 180/520ms 重试；问题在于上层逐条调用和失败吞掉，不是这个服务完全没有设计。

---

## 8. 附：核查方法

- 代码：通读 `server/database/schema.ts`、migrations 001–007、`library.service.ts`、`workspace.service.ts`、`image-analysis.service.ts`、`asset-url.service.ts`、DTO、shared 领域文件、前端列表/详情/上传/识图/管理页。
- 数据：客户线上库只读 SELECT（聚合、分组、`pg_policies`、`pg_indexes`、`pg_constraint`、`pg_stat_user_tables`）。
- 运行：`lark-cli apps +metric-list`（requests/latency）、`+log-list --level error --since 7d`。
- 本地：`node --test scripts/test-image-analysis.mjs scripts/test-workspace-domain.mjs scripts/test-erp-import.mjs scripts/test-prj-parser.mjs`；`npm run type:check`。
- 未执行：写操作、DDL、发布、真实浏览器端到端、压力测试。

---

**一句话总结**：这套系统的“骨架”是合格的，真正阻碍上线的是数据真实性/授权、权限与审计、文件签名可靠性这三件事；字段冗余和搜索扩展性属于第二轮结构优化，不应抢在 P0 之前。
