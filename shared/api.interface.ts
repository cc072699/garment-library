export const CATEGORIES = ['背心', '衬衫', 'T恤', '卫衣', '毛衣', '西装', '外套', '连衣裙', '裤装', '裙装', '其他'] as const;
export type Category = (typeof CATEGORIES)[number];
export const GENDERS = ['女装', '男装', '中性', '童装', '未分类'] as const;
export type Gender = (typeof GENDERS)[number];
export const LIBRARY_PAGE_SIZE = 24;
export const LIBRARY_MAX_PAGE_SIZE = 100;
export const STYLE_STATUSES = ['draft', 'ready', 'archived'] as const;
export type StyleStatus = (typeof STYLE_STATUSES)[number];
export const AI_INDEX_STATUSES = ['pending', 'processing', 'ready', 'failed', 'ignored'] as const;
export type AiIndexStatus = (typeof AI_INDEX_STATUSES)[number];
export const IMAGE_ANALYSIS_SOURCES = ['ai', 'manual'] as const;
export type ImageAnalysisSource = (typeof IMAGE_ANALYSIS_SOURCES)[number];
export const STYLE_STATUS_LABELS: Record<StyleStatus, string> = {
  draft: '使用中', ready: '使用中', archived: '已归档',
};
export const ASSET_KINDS = ['garment', 'design', 'detail', 'print', 'embroidery', 'pattern', 'pattern_preview', 'size_sheet', 'craft', 'other'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];
export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  garment: '成衣图', design: '款式图', detail: '细节图', print: '印花资料',
  embroidery: '绣花资料', pattern: '版型原件', pattern_preview: '版型预览图',
  size_sheet: '尺寸表', craft: '工艺资料', other: '其他资料',
};
export const STORAGE_KINDS = ['app', 'drive'] as const;
export type StorageKind = (typeof STORAGE_KINDS)[number];
export const ASSET_URL_STATUSES = ['ready', 'missing', 'failed'] as const;
export type AssetUrlStatus = (typeof ASSET_URL_STATUSES)[number];
export const isAssetKind = (v: string): v is AssetKind => (ASSET_KINDS as readonly string[]).includes(v);
export const isStorageKind = (v: string): v is StorageKind => (STORAGE_KINDS as readonly string[]).includes(v);
export const isStyleStatus = (v: string): v is StyleStatus => (STYLE_STATUSES as readonly string[]).includes(v);
export const isAiIndexStatus = (v: string): v is AiIndexStatus =>
  (AI_INDEX_STATUSES as readonly string[]).includes(v);
export const isImageAnalysisSource = (v: string): v is ImageAnalysisSource =>
  (IMAGE_ANALYSIS_SOURCES as readonly string[]).includes(v);

export interface DxfPoint { x: number; y: number }
export interface DxfPath { layer: string; closed: boolean; points: DxfPoint[] }
export interface DxfLabel { x: number; y: number; text: string; height: number; layer: string }
export interface DxfBlock { name: string; paths: DxfPath[]; labels: DxfLabel[] }
export interface DxfPreview {
  version: string; encoding: string; blocks: DxfBlock[]; layers: string[]; warnings: string[];
}
export const DATA_KINDS = ['business', 'mock', 'public_sample', 'unclassified'] as const;
export type DataKind = (typeof DATA_KINDS)[number];
export const DATA_KIND_LABELS: Record<DataKind, string> = {
  business: '业务资料', mock: 'MOCK 演示', public_sample: '公开样例', unclassified: '待分类',
};
export const isDataKind = (value: string): value is DataKind =>
  (DATA_KINDS as readonly string[]).includes(value);
export interface StyleInput {
  dataKind?: DataKind; importBatch?: string;
  code: string; name: string; category: string; gender: string;
  season: string; sizes: string; material: string; color: string;
  tags: string; notes: string; status: StyleStatus;
  brand: string; garmentType: string; baseSize: string; silhouette: string; erpSource: string;
}
export interface GarmentStyle extends StyleInput {
  id: string; coverAssetId: string | null; coverUrl: string | null; coverUrlStatus: AssetUrlStatus;
  assetCount: number; imageCount: number; patternCount: number;
  prjCount: number; pdfCount: number; previewCount: number; missingItems: string[];
  aiTags: string; aiDescription: string; aiIndexStatus: AiIndexStatus; aiIndexedAt: string | null;
  matchedTags: string[]; matchReasons: string[]; matchScore: number;
  updatedAt: string; createdAt: string;
  isComplete: boolean; assetFlags: RequiredKind[]; patternVersion: string; patternExtension: string;
}
export interface AssetInput {
  name: string; kind: AssetKind; extension: string; mimeType: string; bytes: number;
  storage: StorageKind; filePath: string; bucketId: string;
  driveUrl: string; version: string; notes: string; sha256: string;
  preview: DxfPreview | null; previewError: string;
  relatedAssetId?: string | null;
  aiAnalysis?: ImageAnalysis | null;
  analysisSource?: ImageAnalysisSource | '';
  syncStyleFields?: boolean;
}
export interface GarmentAsset extends AssetInput {
  id: string; styleId: string; url: string | null; urlStatus: AssetUrlStatus; createdAt: string;
  aiCategory: string; aiGender: string; aiColor: string;
  aiTags: string; aiDescription: string; aiStatus: AiIndexStatus; aiIndexedAt: string | null;
  analysisSource: ImageAnalysisSource | '';
}
export interface StyleDetail { style: GarmentStyle; assets: GarmentAsset[] }
export interface LibraryQuery {
  dataKind?: DataKind; importBatch?: string;
  q?: string; category?: string; gender?: string; status?: string;
  brand?: string; season?: string; baseSize?: string; completeness?: string; tags?: string;
  hasImage?: string; page?: number; pageSize?: number;
  sort?: 'updated' | 'code' | 'created';
  section?: 'styles' | 'patterns' | 'documents';
  state?: 'all' | 'incomplete' | 'complete' | 'archived';
  matchMode?: 'exact' | 'ranked';
  collection?: string;
}
export interface LibraryFacets { categories: string[]; brands: string[]; seasons: string[]; baseSizes: string[]; tags: string[]; importBatches: string[] }
export interface AssetEditInput { name: string; kind: AssetKind; version: string; notes: string }
export interface AssetDeleteResult {
  success: boolean;
  storage: StorageKind;
  storageDeleted: boolean;
  linkedPreviewsCleared: number;
}
export interface StyleDeleteResult {
  success: boolean;
  styleCode: string;
  deletedAssets: number;
  storageDeleted: number;
  storageFailed: number;
}
export interface BatchDeleteResult {
  deleted: number;
  deletedAssets: number;
  storageFailed: number;
  failed: { id: string; styleCode: string; message: string }[];
}
export interface ErpImportRow { code: string; values: Partial<Omit<StyleInput, 'code'>> }
export interface ErpImportInput { rows: ErpImportRow[]; updateExisting: boolean }
export interface ErpImportResult {
  created: number; updated: number; skipped: number;
  errors: { code: string; message: string }[];
}
export interface LibraryList {
  items: GarmentStyle[]; total: number; page: number; pageSize: number;
}
export interface LibraryStats {
  styles: number; activeStyles: number; archivedStyles: number;
  images: number; patterns: number; assets: number; bytes: number;
  withoutImages: number; driveFiles: number; appFiles: number;
  assetUrlFailures: number; assetUrlLastFailureAt: string | null;
}
export interface LibraryConfig { bucketId: string; uploadPrefix: string }
export interface ImageAnalysis {
  name?: string; garmentType?: string; silhouette?: string;
  seasonSuggestion?: string; materialAppearance?: string; uncertainties?: string;
  category: string; gender: string; tags: string; color: string; description: string;
}
export interface ImageAnalysisResponse {
  analysis: ImageAnalysis; sourceSha256: string; durationMs: number; cached: boolean;
  savedAt: string | null;
}
export interface ImageAnalysisInput {
  sourceSha256: string; analysis: ImageAnalysis; durationMs: number;
  status?: 'success' | 'confirmed';
}
export interface AiReviewInput {
  action: 'confirm' | 'clear';
  category: string;
  gender: string;
  tags: string;
  color: string;
  description: string;
  analysisSource?: ImageAnalysisSource;
  syncStyleFields?: boolean;
}
export interface CoverInput { assetId: string }

export const REQUIRED_KINDS = ['garment','pattern','size_sheet','craft'] as const;
export type RequiredKind = (typeof REQUIRED_KINDS)[number];
export const REQUIRED_LABELS: Record<RequiredKind,string> = { garment:'款式图片', pattern:'版型原件', size_sheet:'尺寸表', craft:'工艺资料' };
export interface LibrarySettings { name: string; description: string; requiredKinds: RequiredKind[] }
export interface CollectionInput { name: string; category: string; brand: string; season: string; gender: string; dataKind?: DataKind | ''; importBatch?: string }
export interface LibraryCollection extends CollectionInput { id: string; system: boolean; count: number; coverUrl: string | null }
export interface WorkspaceOverview {
  settings: LibrarySettings;
  totals: { styles: number; images: number; prj: number; incomplete: number; complete: number; archived: number };
  collections: LibraryCollection[]; updatedAt: string | null;
}
export interface LibraryActivity { id: string; styleId: string | null; styleCode: string; action: string; message: string; createdBy: string; createdAt: string }
export interface AssetBatchInput { items: AssetInput[] }
export interface AssetBatchItemResult {
  name: string; filePath: string; success: boolean; asset: GarmentAsset | null; error: string;
}
export interface AssetBatchResult { items: AssetBatchItemResult[] }
export interface DiscardUploadsResult {
  requested: number; removed: number; referenced: number; invalid: number; failed: number;
}
export interface BatchInput { ids: string[]; status: 'draft' | 'archived' }
export interface BatchResult { updated: number }

export interface ActivityQuery { styleId?: string; page?: number }
export interface ActivityList { items: LibraryActivity[]; hasMore: boolean; page: number }
