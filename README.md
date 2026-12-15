# 服装款式与版型资料智能检索库

个人独立开发的服装行业款式主档、成衣图多模态检索与版型工艺资料管理系统（**React + TypeScript + NestJS**）。

在服装打样与跟单场景中，业务人员通常先拿到款号、一张成衣图或口头描述，再反向查找对应的尺码表、工艺单与纸样原件（DXF / PRJ）。本项目围绕 **「找款 → 看成衣图 → 查工艺资料 → 下载版型原件」** 链路打造全栈资料库，并引入 AI 识图打标与人工审核机制辅助快速选款。

---

## 核心功能模块

- **款号主档与多维筛选（`StyleCard` / `StyleDetail` / `FilterSelect`）**：支持按款号、品类、颜色、季节等条件组合检索，筛选条件同步 URL 状态便于分享与回退。
- **多模态 AI 识图与人工复核（`ImageSearch` / `AiReviewDialog`）**：上传成衣图自动调用视觉模型提取款式特征与标签建议，需经人工复核确认后入档，已审核标签不会被重复识图覆盖。
- **版型与工艺附件管理（`DxfViewer` / `PrjPreviewDialog` / `UploadDialog` / `AssetEditor`）**：支持成衣图与 PDF 在线预览、DXF 矢量查看及 PRJ 纸样原件归档下载，上传支持仅针对失败项重试，配套操作轨迹时间线（`ActivityTimeline`）。
- **ERP CSV 增量导入（`ImportDialog`）**：导入前先预览款号命中与冲突情况，默认跳过已有款，覆盖更新时空白列不会误清空已有资料。
- **存储与后台管理（`ManagementPage` / `StoragePage`）**：提供资料库集中管理与附件存储视图。

---

## 目录结构

```text
garment-library/
├── client/src/pages/library/    # 款式卡片、详情、以图搜款、AI 审核弹窗、DXF/PRJ 预览、CSV 导入与存储管理
├── server/modules/library/      # 款式主档、附件存储与签名访问链接（asset-url.service.ts）、识图分析接口
└── shared/                      # 前后端共享类型、预览规则与导入解析逻辑
```

---

## 本地运行

```bash
# 安装依赖
npm ci

# 启动本地开发环境
npm run dev

# 生产构建
npm run build
```

> 数据库、对象存储及视觉模型 API 凭证需在本地环境中自行配置。