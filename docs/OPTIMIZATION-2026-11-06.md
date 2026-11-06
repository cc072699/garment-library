# 汇黎服饰服装资料中心 · 代码优化记录

- **日期**：2026-11-06
- **代码基线**：`sprint/default` HEAD `2860099` + 本次未提交工作区改动
- **范围**：代码层优化并已发布到客户测试环境（release `7704935781013752858`，commit `4af4fcd`）；未改数据库结构、未改线上数据、未创建平台角色
- **依据**：`docs/ARCHITECTURE-AUDIT-2026-11-06.md`

---

## 1. 本批已完成

### 1.1 文件签名链路（对应审计 P0-3）

- `asset-url.service.ts`
  - 增加签名并发上限 6，避免列表/详情一次并发几十个 `createSignedUrl` 打满存储连接；
  - 增加 30 秒失败负缓存，失败后短时间内不重复重试；
  - 增加运行期失败计数与最近失败时间；
  - 保留原有 2 次短延迟重试。
- `library.service.ts`
  - 附件与封面链接改为返回 `ready / missing / failed` 状态：
    - `missing`：没有文件路径、没有云盘链接或本来就没有附件；
    - `failed`：有文件但签名失败；
    - `ready`：已生成可访问链接。
  - `stats()` 返回 `assetUrlFailures` 与 `assetUrlLastFailureAt`。
- 前端
  - `StyleCard` 区分“暂无图片”和“图片链接暂不可用”；
  - `StyleDetail` 区分“暂无文件链接”和“链接生成失败，请稍后重试”；
  - 管理页显示本次运行期间的签名失败次数和最近失败时间。

> 说明：平台 SDK 没有批量签名接口，因此用并发限制 + 负缓存替代；失败计数为单实例进程内计数，重启后归零。

### 1.2 统计口径（对应审计 P2-4）

- `LibraryStats` 新增 `activeStyles`、`archivedStyles`；
- `stats()` 用 `GROUP BY status` 一次得到全部/使用中/已归档数量；
- `withoutImages` 改为只统计使用中款式，避免归档款式被当作“待补图片”；
- 管理页和空间用量页分别展示“使用中 / 已归档”，并注明用量统计包含归档；
- 首页仍保持“默认只统计使用中款式”的产品口径。

### 1.3 AI 索引语义与缓存（对应审计 P1-3）

- `AI_INDEX_STATUSES` 增加 `ignored`；
- 用户“忽略 AI 标签”不再写入 `failed`，改为 `ignored`，与真正的识别失败区分；
- 清除标签时同步把对应附件的 AI 任务标为 `ignored`；
- `ImageAnalysisService.save()` 对同一 `(sourceSha256, capabilityId, promptVersion)` 的缓存行改为更新而非重复插入；
- 缓存写入只更新 `asset_id IS NULL` 的缓存行，避免覆盖已关联附件的审计记录；
- `refreshStyleAiIndex()` 支持“全部图片被忽略”和“失败/忽略混合”两种汇总状态。

### 1.4 操作人展示（对应审计 P2-2）

- `activities()` 返回 `createdBy`；
- `LibraryActivity` 增加 `createdBy`；
- 操作记录时间线在非紧凑模式下显示操作人。

### 1.5 列表、筛选项与概览性能（对应审计 P1-4）

- `facets()` 从“全表读取 7 列再内存去重”改为 6 个并行查询，其中 5 个字段使用 `SELECT DISTINCT`；
- `list()` 的 `count(*)` 与分页查询改为并行执行，减少一次数据库往返；
- `stats()` 的 4 个独立统计查询改为并行；`detail()` 的款式与附件查询、附件映射与封面签名改为并行；
- `overview()` 只加载使用中款式及其附件，归档数量单独 `COUNT`，避免归档数据参与首页计算；
- 批量入库不再为每个文件重复查询款式、更新款式时间和刷新 AI 汇总，改为批前一次存在性检查、批后一次更新时间与汇总；
- 前端概览、用量、筛选项、操作记录增加 15–30 秒 `staleTime`，写操作仍通过 `['library']` 全量失效保证及时更新。

### 1.6 分页常量（对应审计 P2-5）

- 新增共享常量 `LIBRARY_PAGE_SIZE = 24`、`LIBRARY_MAX_PAGE_SIZE = 100`；
- 服务端 DTO、服务层、列表页、AI 找款页统一引用；
- `pageSize` 上限从 48 调整为 100，此前日志中的 `pageSize=50` 不再返回 400。

### 1.7 编辑状态防误改（对应审计 P1-1）

- `StyleForm` 编辑已有 `ready` 款式时保留原状态，不再静默改写为 `draft`；
- 状态下拉仅对原本就是 `ready` 的档案保留 `ready` 选项，普通新建不会暴露历史状态。

### 1.8 前端按路由拆包

- 款式详情、AI 找款、管理、空间用量改为 `React.lazy`；
- 布局层增加 `Suspense` 加载态，首屏不再一次性加载全部页面代码；
- 列表、详情增加 15 秒 `staleTime`，减少返回列表/详情时的重复签名和查询。

### 1.9 上传失败清理与路径校验

- 新增 `POST /api/library/uploads/discard`，只允许清理当前用户 `library/{userId}/` 下、且没有被 `garment_asset` 引用的上传文件；
- 批量入库返回每个文件的 `filePath`，前端在单项失败或整批网络异常时调用清理，减少“文件已上传但记录未保存”的孤儿文件；
- 清理前服务端重新查库确认文件未被引用，避免误删已成功入库的文件；
- 上传路径校验抽到共享函数 `isOwnedUploadPath()`，同时拦截越权前缀、`..`、反斜杠、空路径段，并新增单元测试；
- `sha256` 增加 64 位十六进制校验并统一转小写，避免大小写绕过重复文件判断。

### 1.10 开发工具链

- `scripts/lint.js` 改用 `cross-spawn`，修复 Windows 下 `spawn EINVAL`，`npm run lint` 现已可以完整执行 eslint、typecheck 和 stylelint。

---

## 2. 验证结果

| 检查 | 结果 |
|---|---|
| `npm run type:check`（server + client） | 通过，退出码 0 |
| `node --test`（识图/工作区/ERP/PRJ，27 项） | 27 通过 / 0 失败 |
| `npx vite build --config vite.config.ts` | 构建成功，路由分包生效 |
| `npx nest build` | SWC 编译 26 个文件成功 |
| `npm run lint` | 通过（eslint + typecheck + stylelint；修复 Windows `spawn EINVAL`） |

构建后仍有约 371KB gzip 的共享 vendor chunk 警告，主要来自平台 SDK/基础组件；不属于本轮业务代码问题。

**客户测试环境发布记录（2026-11-06）**

| 项目 | 结果 |
|---|---|
| release_id | `7704935781013752858` |
| 发布提交 | `4af4fcd` |
| 发布状态 | `finished` |
| 线上地址 | https://icnokrxuxiqu.feishu.link/app/app_17hgha7vgmc |
| 运行日志 | 近 1 小时无 error 日志 |
| 接口指标 | 发布后 error 为 0（尚未有登录用户访问，total 为 0） |
| 访问范围 | `Tenant` + 登录可见，租户成员可直接测试 |

发布后未执行数据库结构变更、角色创建或数据清理；RBAC/RLS 与数据治理仍按第 3 节待确认。

---

## 3. 仍需确认后才能做

以下事项涉及客户线上数据库、平台角色或数据语义，未在本轮执行：

1. **RBAC 与 RLS**：当前客户应用角色列表为空。需要先确定角色名（如 viewer/editor/admin）、成员范围、删除/设置/导入的权限边界，再创建平台角色并收紧 RLS。
2. **数据库索引与约束**：`cover_asset_id` 外键、`(style_id, sha256, version)` 唯一约束、`brand/season/base_size/gender` 索引、`sha256` 索引、`pg_trgm` 搜索索引。
3. **状态归一化**：`ready/draft` 二选一迁移（建议 `active/archived`），涉及历史数据。
4. **结构改造**：AI 缓存表与审计表拆分、删除/导入 outbox、导入批次与错误明细持久化。
5. **删除附件后的存储清理重试**：`deleteAsset()` 已做受控清理，但存储删除失败仍只打日志；需要异步重试队列或 outbox 才能保证最终清理。
6. **真实数据治理**：MOCK/公开样例的隔离与授权确认（按当前指示暂不处理）。

---

## 4. 建议的下一步

1. 在客户测试环境部署本批改动，观察管理页签名失败计数是否下降；
2. 确认 RBAC 角色设计后，先做只读/编辑两档，再补管理员；
3. 在开发环境执行索引/约束 DDL，跑一轮真实数据量压测后再迁移线上；
4. 统一 `ready/draft` 语义，避免长期保留两个同义状态。
