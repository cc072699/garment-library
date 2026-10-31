import { Type } from 'class-transformer';
import {
  IsIn, IsInt, IsNotEmpty, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min,
} from 'class-validator';
import { ASSET_KINDS, STORAGE_KINDS, STYLE_STATUSES } from '@shared/api.interface';
import type { AssetInput, CoverInput, DxfPreview, LibraryQuery, StyleInput } from '@shared/api.interface';

export class StyleDto implements StyleInput {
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
}
export class ListDto implements LibraryQuery {
  @IsOptional() @IsString() @MaxLength(200) q?: string;
  @IsOptional() @IsString() @MaxLength(100) category?: string;
  @IsOptional() @IsString() @MaxLength(100) gender?: string;
  @IsOptional() @IsString() @IsIn(STYLE_STATUSES) status?: string;
  @IsOptional() @IsString() @IsIn(['yes', 'no']) hasImage?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(48) pageSize?: number;
}
export class AssetDto implements AssetInput {
  @IsString() @IsNotEmpty() @MaxLength(255) name!: string;
  @IsString() @IsIn(ASSET_KINDS)
  kind!: 'garment' | 'design' | 'detail' | 'print' | 'embroidery' | 'pattern' | 'craft' | 'other';
  @IsString() @MaxLength(30) extension!: string;
  @IsString() @MaxLength(200) mimeType!: string;
  @IsInt() @Min(0) @Max(20 * 1024 * 1024) bytes!: number;
  @IsString() @IsIn(STORAGE_KINDS) storage!: 'app' | 'drive';
  @IsString() @MaxLength(2000) filePath!: string;
  @IsString() @MaxLength(255) bucketId!: string;
  @IsString() @MaxLength(2000) driveUrl!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) version!: string;
  @IsString() @MaxLength(2000) notes!: string;
  @IsString() @MaxLength(64) sha256!: string;
  @IsOptional() @IsObject() preview!: DxfPreview | null;
  @IsString() @MaxLength(2000) previewError!: string;
}
export class CoverDto implements CoverInput {
  @IsUUID() assetId!: string;
}
