import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, ValidateNested, IsIn, IsInt, IsNotEmpty, IsObject, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min,
} from 'class-validator';
import {
  ASSET_KINDS, DATA_KINDS, IMAGE_ANALYSIS_SOURCES, LIBRARY_MAX_PAGE_SIZE, REQUIRED_KINDS, STORAGE_KINDS,
  STYLE_STATUSES,
} from '@shared/api.interface';
import type {
  AiReviewInput, AssetBatchInput, AssetInput, CoverInput, DxfPreview,
  ImageAnalysis, LibraryQuery, StyleInput,
} from '@shared/api.interface';

export class StyleDto implements StyleInput {
  @IsOptional() @IsIn(DATA_KINDS) dataKind?: 'business' | 'mock' | 'public_sample' | 'unclassified';
  @IsOptional() @IsString() @MaxLength(120) importBatch?: string;
  @IsString() @IsNotEmpty() @MaxLength(120) code!: string;
  @IsString() @IsNotEmpty() @MaxLength(200) name!: string;
  @IsString() @MaxLength(100) category!: string;
  @IsString() @MaxLength(100) gender!: string;
  @IsString() @MaxLength(100) season!: string;
  @IsString() @MaxLength(200) sizes!: string;
  @IsString() @MaxLength(300) material!: string;
  @IsString() @MaxLength(200) color!: string;
  @IsString() @MaxLength(2000) tags!: string;
  @IsString() @MaxLength(10000) notes!: string;
  @IsString() @IsIn(STYLE_STATUSES) status!: 'draft' | 'ready' | 'archived';
  @IsString() @MaxLength(120) brand!: string;
  @IsString() @MaxLength(120) garmentType!: string;
  @IsString() @MaxLength(40) baseSize!: string;
  @IsString() @MaxLength(120) silhouette!: string;
  @IsString() @MaxLength(120) erpSource!: string;
}
export class AssetEditDto {
  @IsString() @IsNotEmpty() @MaxLength(255) name!: string;
  @IsString() @IsIn(ASSET_KINDS) kind!: 'garment' | 'design' | 'detail' | 'print' | 'embroidery' | 'pattern' | 'pattern_preview' | 'size_sheet' | 'craft' | 'other';
  @IsString() @IsNotEmpty() @MaxLength(100) version!: string;
  @IsString() @MaxLength(2000) notes!: string;
}
export class ErpRowDto {
  @IsString() @IsNotEmpty() @MaxLength(120) code!: string;
  @IsObject() values!: Partial<Omit<StyleInput, 'code'>>;
}
export class ErpImportDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true })
  @Type(() => ErpRowDto) rows!: ErpRowDto[];
  @IsBoolean() updateExisting!: boolean;
}
export class ListDto implements LibraryQuery {
  @IsOptional() @IsIn(DATA_KINDS) dataKind?: 'business' | 'mock' | 'public_sample' | 'unclassified';
  @IsOptional() @IsString() @MaxLength(120) importBatch?: string;
  @IsOptional() @IsIn(['styles','patterns','documents']) section?: 'styles' | 'patterns' | 'documents';
  @IsOptional() @IsIn(['all','incomplete','complete','archived']) state?: 'all' | 'incomplete' | 'complete' | 'archived';
  @IsOptional() @IsIn(['exact','ranked']) matchMode?: 'exact' | 'ranked';
  @IsOptional() @IsString() @MaxLength(80) collection?: string;
  @IsOptional() @IsString() @MaxLength(200) q?: string;
  @IsOptional() @IsString() @MaxLength(500) tags?: string;
  @IsOptional() @IsString() @MaxLength(100) category?: string;
  @IsOptional() @IsString() @MaxLength(100) gender?: string;
  @IsOptional() @IsString() @IsIn(STYLE_STATUSES) status?: string;
  @IsOptional() @IsString() @MaxLength(120) brand?: string;
  @IsOptional() @IsString() @MaxLength(100) season?: string;
  @IsOptional() @IsString() @MaxLength(40) baseSize?: string;
  @IsOptional() @IsString() @IsIn(['missing']) completeness?: string;
  @IsOptional() @IsString() @IsIn(['yes', 'no']) hasImage?: string;
  @IsOptional() @IsIn(['updated', 'code', 'created']) sort?: 'updated' | 'code' | 'created';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  @Max(LIBRARY_MAX_PAGE_SIZE, { message: `每页最多 ${LIBRARY_MAX_PAGE_SIZE} 条` })
  pageSize?: number;
}
export class AssetDto implements AssetInput {
  @IsString() @IsNotEmpty() @MaxLength(255) name!: string;
  @IsString() @IsIn(ASSET_KINDS)
  kind!: 'garment' | 'design' | 'detail' | 'print' | 'embroidery' | 'pattern' | 'pattern_preview' | 'size_sheet' | 'craft' | 'other';
  @IsString() @MaxLength(30) extension!: string;
  @IsString() @MaxLength(200) mimeType!: string;
  @IsInt() @Min(0) @Max(20 * 1024 * 1024) bytes!: number;
  @IsString() @IsIn(STORAGE_KINDS) storage!: 'app' | 'drive';
  @IsString() @MaxLength(2000) filePath!: string;
  @IsString() @MaxLength(255) bucketId!: string;
  @IsString() @MaxLength(2000) driveUrl!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) version!: string;
  @IsString() @MaxLength(2000) notes!: string;
  @IsString() @MaxLength(64)
  @Matches(/^(?:[a-f0-9]{64})?$/iu, { message: '文件哈希格式不正确' })
  sha256!: string;
  @IsOptional() @IsObject() preview!: DxfPreview | null;
  @IsString() @MaxLength(2000) previewError!: string;
  @IsOptional() @IsUUID() relatedAssetId?: string | null;
  @IsOptional() @IsObject() aiAnalysis?: ImageAnalysis | null;
  @IsOptional() @IsIn(['', ...IMAGE_ANALYSIS_SOURCES]) analysisSource?: 'ai' | 'manual' | '';
  @IsOptional() @IsBoolean() syncStyleFields?: boolean;
}
export class AssetBatchDto implements AssetBatchInput {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => AssetDto)
  items!: AssetDto[];
}
export class DiscardUploadsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(2000, { each: true })
  filePaths!: string[];
}
export class AiReviewDto implements AiReviewInput {
  @IsString()
  @IsIn(['confirm', 'clear'])
  action!: 'confirm' | 'clear';

  @IsString()
  @MaxLength(2000)
  tags!: string;

  @IsString()
  @MaxLength(100)
  category!: string;

  @IsString()
  @MaxLength(100)
  gender!: string;

  @IsString()
  @MaxLength(200)
  color!: string;

  @IsString()
  @MaxLength(500)
  description!: string;

  @IsOptional()
  @IsIn(IMAGE_ANALYSIS_SOURCES)
  analysisSource?: 'ai' | 'manual';

  @IsOptional()
  @IsBoolean()
  syncStyleFields?: boolean;
}
export class CoverDto implements CoverInput {
  @IsUUID() assetId!: string;
}

export class SettingsDto {
  @IsString() @IsNotEmpty() @MaxLength(120) name!: string;
  @IsString() @MaxLength(400) description!: string;
  @IsArray() @IsString({each:true}) @ArrayMinSize(1) @ArrayMaxSize(4) @IsIn(REQUIRED_KINDS,{each:true})
  requiredKinds!: string[];
}
export class CollectionDto {
  @IsOptional() @IsIn(['', ...DATA_KINDS]) dataKind?: '' | 'business' | 'mock' | 'public_sample' | 'unclassified';
  @IsOptional() @IsString() @MaxLength(120) importBatch?: string;
  @IsString() @IsNotEmpty() @MaxLength(120) name!: string;
  @IsString() @MaxLength(100) category!: string;
  @IsString() @MaxLength(120) brand!: string;
  @IsString() @MaxLength(100) season!: string;
  @IsString() @MaxLength(100) gender!: string;
}
export class BatchDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsUUID('all',{each:true}) ids!: string[];
  @IsIn(['draft','archived']) status!: 'draft'|'archived';
}
export class BatchDeleteDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsUUID('all',{each:true}) ids!: string[];
}
export class ActivityQueryDto {
  @IsOptional() @IsUUID() styleId?: string;
  @IsOptional() @Type(()=>Number) @IsInt() @Min(1) page?: number;
}

export class ImageAnalysisDto {
  @IsString()
  @Matches(/^[a-f0-9]{64}$/iu, { message: '图片哈希格式不正确' })
  sourceSha256!: string;

  @IsObject()
  analysis!: ImageAnalysis;

  @IsInt() @Min(0) @Max(600000)
  durationMs!: number;

  @IsOptional()
  @IsIn(['success', 'confirmed'])
  status?: 'success' | 'confirmed';
}
