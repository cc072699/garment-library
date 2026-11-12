/* eslint-disable */
/** auto generated, do not edit */
import { sql } from 'drizzle-orm';
import { foreignKey, index, integer, pgTable, text, uniqueIndex, uuid, varchar, customType } from "drizzle-orm/pg-core"

export const customTimestamptz = customType<{
  data: Date;
  driverData: string;
  config: { precision?: number };
}>({
  dataType(config) {
    const precision = typeof config?.precision !== 'undefined'
      ? ` (${config.precision})`
      : '';
    return `timestamptz${precision}`;
  },
  toDriver(value: Date | string | number) {
    if (value == null) return value as any;
    if (typeof value === 'number') return new Date(value).toISOString();
    if (typeof value === 'string') return value;
    if (value instanceof Date) return value.toISOString();
    throw new Error('Invalid timestamp value');
  },
  fromDriver(value: string | Date): Date {
    if (value instanceof Date) return value;
    return new Date(value);
  },
});

export const userProfile = customType<{
  data: string;
  driverData: string;
}>({
  dataType() {
    return 'user_profile';
  },
  toDriver(value: string) {
    return sql`ROW(${value})::user_profile`;
  },
  fromDriver(value: string) {
    const [userId] = value.slice(1, -1).split(',');
    return userId.trim();
  },
});

export type FileAttachment = {
  bucket_id: string;
  file_path: string;
};

export const fileAttachment = customType<{
  data: FileAttachment;
  driverData: string;
}>({
  dataType() {
    return 'file_attachment';
  },
  toDriver(value: FileAttachment) {
    return sql`ROW(${value.bucket_id},${value.file_path})::file_attachment`;
  },
  fromDriver(value: string): FileAttachment {
    const [bucketId, filePath] = value.slice(1, -1).split(',');
    return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
  },
});

export function escapeLiteral(str: string): string {
  return "'" + str.replace(/'/g, "''") + "'";
}

export const userProfileArray = customType<{
  data: string[];
  driverData: string;
}>({
  dataType() {
    return 'user_profile[]';
  },
  toDriver(value: string[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::user_profile[]`;
    }
    const elements = value.map(id => `ROW(${escapeLiteral(id)})::user_profile`).join(',');
    return sql.raw(`ARRAY[${elements}]::user_profile[]`);
  },
  fromDriver(value: string): string[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => m.slice(1, -1).split(',')[0].trim());
  },
});

export const fileAttachmentArray = customType<{
  data: FileAttachment[];
  driverData: string;
}>({
  dataType() {
    return 'file_attachment[]';
  },
  toDriver(value: FileAttachment[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::file_attachment[]`;
    }
    const elements = value.map(f =>
      `ROW(${escapeLiteral(f.bucket_id)},${escapeLiteral(f.file_path)})::file_attachment`
    ).join(',');
    return sql.raw(`ARRAY[${elements}]::file_attachment[]`);
  },
  fromDriver(value: string): FileAttachment[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => {
      const [bucketId, filePath] = m.slice(1, -1).split(',');
      return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
    });
  },
});

export const garmentAiJob = pgTable("garment_ai_job", {
  id: uuid("id").primaryKey().defaultRandom(),
  assetId: uuid("asset_id"),
  sourceSha256: varchar("source_sha256", { length: 64 }).notNull(),
  capabilityId: varchar("capability_id", { length: 120 }).notNull().default('garment-image-tags'),
  promptVersion: varchar("prompt_version", { length: 80 }).notNull().default('garment-image-tags-v2'),
  status: varchar("status", { length: 30 }).notNull().default('success'),
  analysisJson: text("analysis_json").notNull().default('{}'),
  errorMessage: text("error_message").notNull(),
  durationMs: integer("duration_ms"),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  index("idx_garment_ai_job_hash").on(table.sourceSha256, table.createdAt),
  index("idx_garment_ai_job_asset").on(table.assetId, table.createdAt),
  foreignKey({
    columns: [table.assetId],
    foreignColumns: [garmentAsset.id],
    name: "garment_ai_job_asset_id_fkey",
  }).onDelete("set null"),
]);

export const garmentActivity = pgTable("garment_activity", {
  id: uuid("id").primaryKey().defaultRandom(),
  styleId: uuid("style_id"),
  action: varchar("action", { length: 80 }).notNull(),
  message: varchar("message", { length: 500 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  index("garment_activity_style").on(table.styleId, table.createdAt),
  foreignKey({
    columns: [table.styleId],
    foreignColumns: [garmentStyle.id],
    name: "garment_activity_style_id_fkey",
  }),
]);

export const garmentCollection = pgTable("garment_collection", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 120 }).notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  brand: varchar("brand", { length: 120 }).notNull(),
  season: varchar("season", { length: 100 }).notNull(),
  gender: varchar("gender", { length: 100 }).notNull(),
  dataKind: varchar("data_kind", { length: 30 }),
  importBatch: varchar("import_batch", { length: 120 }),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
});

export const garmentLibrarySettings = pgTable("garment_library_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 120 }).notNull().default('服装资料中心'),
  description: varchar("description", { length: 400 }).notNull().default('成衣实拍、版型原件与尺寸工艺，按款号统一归档'),
  requiredKinds: varchar("required_kinds", { length: 200 }).notNull().default('garment,pattern,size_sheet,craft'),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  // Complex index: CREATE UNIQUE INDEX garment_settings_owner ON garment_library_settings USING btree (((_created_by).user_id)),
  // Complex index: CREATE UNIQUE INDEX garment_settings_singleton ON garment_library_settings USING btree ((true)),
]);

export const garmentAsset = pgTable("garment_asset", {
  id: uuid("id").primaryKey().defaultRandom(),
  styleId: uuid("style_id").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  kind: varchar("kind", { length: 255 }).notNull().default('other'),
  extension: varchar("extension", { length: 30 }).notNull(),
  mimeType: varchar("mime_type", { length: 200 }).notNull().default('application/octet-stream'),
  bytes: integer("bytes").notNull().default(0),
  storage: varchar("storage", { length: 255 }).notNull().default('app'),
  filePath: text("file_path").notNull(),
  bucketId: varchar("bucket_id", { length: 255 }).notNull(),
  driveUrl: text("drive_url").notNull(),
  version: varchar("version", { length: 100 }).notNull().default('V1'),
  notes: text("notes").notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  previewJson: text("preview_json"),
  previewError: text("preview_error").notNull(),
  aiTags: text("ai_tags").notNull(),
  aiDescription: text("ai_description").notNull(),
  aiStatus: varchar("ai_status", { length: 30 }).notNull().default('pending'),
  aiIndexedAt: customTimestamptz("ai_indexed_at", { precision: 6 }),
  relatedAssetId: uuid("related_asset_id"),
  aiCategory: varchar("ai_category", { length: 100 }).notNull(),
  aiGender: varchar("ai_gender", { length: 100 }).notNull(),
  aiColor: varchar("ai_color", { length: 200 }).notNull(),
  analysisSource: varchar("analysis_source", { length: 30 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  index("idx_garment_asset_style").on(table.styleId),
  index("idx_garment_asset_related").on(table.relatedAssetId),
  foreignKey({
    columns: [table.styleId],
    foreignColumns: [garmentStyle.id],
    name: "garment_asset_style_id_fkey",
  }),
  foreignKey({
    columns: [table.relatedAssetId],
    foreignColumns: [garmentAsset.id],
    name: "garment_asset_related_asset_id_fkey",
  }).onDelete("set null"),
]);

export const garmentStyle = pgTable("garment_style", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 120 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  category: varchar("category", { length: 100 }).notNull().default('其他'),
  gender: varchar("gender", { length: 100 }).notNull().default('未分类'),
  season: varchar("season", { length: 100 }).notNull(),
  sizes: varchar("sizes", { length: 200 }).notNull(),
  material: varchar("material", { length: 300 }).notNull(),
  color: varchar("color", { length: 200 }).notNull(),
  tags: text("tags").notNull(),
  notes: text("notes").notNull(),
  status: varchar("status", { length: 255 }).notNull().default('draft'),
  coverAssetId: uuid("cover_asset_id"),
  brand: varchar("brand", { length: 120 }),
  garmentType: varchar("garment_type", { length: 120 }),
  baseSize: varchar("base_size", { length: 40 }),
  silhouette: varchar("silhouette", { length: 120 }),
  erpSource: varchar("erp_source", { length: 120 }),
  aiTags: text("ai_tags").notNull(),
  aiDescription: text("ai_description").notNull(),
  aiIndexStatus: varchar("ai_index_status", { length: 30 }).notNull().default('pending'),
  aiIndexedAt: customTimestamptz("ai_indexed_at", { precision: 6 }),
  dataKind: varchar("data_kind", { length: 30 }),
  importBatch: varchar("import_batch", { length: 120 }),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  uniqueIndex("garment_style_code_key").on(table.code),
  index("idx_garment_style_category").on(table.category),
  index("idx_garment_style_updated").on(table.updatedAt),
  index("idx_garment_style_ai_status").on(table.aiIndexStatus),
  index("idx_garment_style_provenance").on(table.dataKind, table.importBatch),
]);

// table aliases
export const garmentActivityTable = garmentActivity;
export const garmentAiJobTable = garmentAiJob;
export const garmentAssetTable = garmentAsset;
export const garmentCollectionTable = garmentCollection;
export const garmentLibrarySettingsTable = garmentLibrarySettings;
export const garmentStyleTable = garmentStyle;
