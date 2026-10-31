import {
  BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException,
} from '@nestjs/common';
import { DRIZZLE_DATABASE, FileService, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { and, count, desc, eq, exists, ilike, ne, notExists, or, sum, type SQL } from 'drizzle-orm';
import { garmentAsset, garmentStyle } from '@server/database/schema';
import { isAssetKind, isStorageKind, isStyleStatus } from '@shared/api.interface';
import type {
  AssetInput, DxfPreview, GarmentAsset, GarmentStyle, LibraryConfig, LibraryList,
  LibraryQuery, LibraryStats, StyleDetail, StyleInput,
} from '@shared/api.interface';
import { isDxfPreview } from '@shared/preview-validation';

type StyleRow = typeof garmentStyle.$inferSelect;
type AssetRow = typeof garmentAsset.$inferSelect;
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
const FILE_EXTENSIONS = [...IMAGE_EXTENSIONS, 'pdf', 'dxf', 'prj', 'zip', 'ai', 'dst', 'pes', 'plt'];

@Injectable()
export class LibraryService {
  private readonly logger = new Logger(LibraryService.name);
  constructor(
    @Inject(DRIZZLE_DATABASE) private readonly db: PostgresJsDatabase,
    @Inject(FileService) private readonly files: FileService,
  ) {}

  async config(userId: string): Promise<LibraryConfig> {
    return { bucketId: await this.files.getDefaultBucket(), uploadPrefix: `library/${userId}/` };
  }

  private async ownedStyle(userId: string, id: string): Promise<StyleRow> {
    const [row] = await this.db.select().from(garmentStyle)
      .where(and(eq(garmentStyle.id, id), eq(garmentStyle.createdBy, userId))).limit(1);
    if (!row) throw new NotFoundException('款式不存在或你没有访问权限');
    return row;
  }

  private async assetUrl(row: AssetRow): Promise<string | null> {
    if (row.storage === 'drive') return row.driveUrl || null;
    if (!row.filePath || !row.bucketId) return null;
    try {
      const url: string = await this.files.from(row.bucketId).createSignedUrl(row.filePath, 3600);
      return url || null;
    } catch (error) {
      this.logger.warn(`附件访问链接生成失败 asset=${row.id}: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  private readPreview(value: string | null): DxfPreview | null {
    if (!value) return null;
    try {
      const parsed: unknown = JSON.parse(value);
      return isDxfPreview(parsed) ? parsed : null;
    } catch (error) {
      this.logger.warn(`纸样预览数据读取失败: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  private async mapAsset(row: AssetRow): Promise<GarmentAsset> {
    return {
      id: row.id, styleId: row.styleId, name: row.name,
      kind: isAssetKind(row.kind) ? row.kind : 'other',
      extension: row.extension, mimeType: row.mimeType, bytes: row.bytes,
      storage: isStorageKind(row.storage) ? row.storage : 'app',
      filePath: row.filePath, bucketId: row.bucketId, driveUrl: row.driveUrl,
      version: row.version, notes: row.notes, sha256: row.sha256,
      preview: this.readPreview(row.previewJson), previewError: row.previewError,
      url: await this.assetUrl(row), createdAt: row.createdAt.toISOString(),
    };
  }

  private async mapStyle(row: StyleRow, userId: string): Promise<GarmentStyle> {
    const assets: AssetRow[] = await this.db.select().from(garmentAsset)
      .where(and(eq(garmentAsset.styleId, row.id), eq(garmentAsset.createdBy, userId)))
      .orderBy(desc(garmentAsset.createdAt));
    const images: AssetRow[] = assets.filter((a: AssetRow) => IMAGE_EXTENSIONS.includes(a.extension) && a.storage === 'app' && a.kind !== 'pattern_preview');
    const cover: AssetRow | undefined = images.find((a: AssetRow) => a.id === row.coverAssetId) || images[0];
    return {
      id: row.id, code: row.code, name: row.name, category: row.category, gender: row.gender,
      season: row.season, sizes: row.sizes, material: row.material, color: row.color,
      tags: row.tags, notes: row.notes, status: isStyleStatus(row.status) ? row.status : 'draft',
      brand: row.brand || '', garmentType: row.garmentType || '', baseSize: row.baseSize || '',
      silhouette: row.silhouette || '', erpSource: row.erpSource || '',
      coverAssetId: row.coverAssetId, coverUrl: cover ? await this.assetUrl(cover) : null,
      assetCount: assets.length, imageCount: images.length,
      patternCount: assets.filter((a: AssetRow) => a.extension === 'dxf' || a.extension === 'prj').length,
      prjCount: assets.filter((a: AssetRow) => a.extension === 'prj').length,
      pdfCount: assets.filter((a: AssetRow) => a.extension === 'pdf').length,
      previewCount: assets.filter((a: AssetRow) => a.kind === 'pattern_preview').length,
      missingItems: [
        images.length ? '' : '实拍图',
        assets.some((a: AssetRow) => a.extension === 'prj') ? '' : 'PRJ',
        assets.some((a: AssetRow) => a.kind === 'pattern_preview') ? '' : '版型预览图',
      ].filter(Boolean),
      createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
    };
  }

  async list(userId: string, query: LibraryQuery): Promise<LibraryList> {
    const conditions: SQL[] = [eq(garmentStyle.createdBy, userId)];
    if (query.category) conditions.push(eq(garmentStyle.category, query.category));
    if (query.gender) conditions.push(eq(garmentStyle.gender, query.gender));
    if (query.status) conditions.push(eq(garmentStyle.status, query.status));
    if (query.brand) conditions.push(eq(garmentStyle.brand, query.brand));
    if (query.season) conditions.push(eq(garmentStyle.season, query.season));
    if (query.baseSize) conditions.push(eq(garmentStyle.baseSize, query.baseSize));
    if (query.q?.trim()) {
      const terms: string[] = query.q.trim().split(/[\s，,；;]+/u).filter(Boolean).slice(0, 12);
      const matches: SQL[] = terms.flatMap((term: string) => {
        const pattern: string = `%${term.replace(/[\\%_]/gu, '\\$&')}%`;
        return [garmentStyle.code, garmentStyle.name, garmentStyle.brand, garmentStyle.garmentType, garmentStyle.tags, garmentStyle.notes,
          garmentStyle.material, garmentStyle.color, garmentStyle.sizes]
          .map((column) => ilike(column, pattern));
      });
      const match: SQL | undefined = or(...matches);
      if (match) conditions.push(match);
    }
    if (query.hasImage) {
      const imageQuery = this.db.select({ id: garmentAsset.id }).from(garmentAsset).where(and(
        eq(garmentAsset.styleId, garmentStyle.id), eq(garmentAsset.createdBy, userId),
        eq(garmentAsset.storage, 'app'), ne(garmentAsset.kind, 'pattern_preview'), or(...IMAGE_EXTENSIONS.map((ext: string) => eq(garmentAsset.extension, ext))),
      ));
      conditions.push(query.hasImage === 'yes' ? exists(imageQuery) : notExists(imageQuery));
    }
    if (query.completeness === 'missing') {
      const prjQuery = this.db.select({ id: garmentAsset.id }).from(garmentAsset).where(and(
        eq(garmentAsset.styleId, garmentStyle.id), eq(garmentAsset.createdBy, userId), eq(garmentAsset.extension, 'prj'),
      ));
      const previewQuery = this.db.select({ id: garmentAsset.id }).from(garmentAsset).where(and(
        eq(garmentAsset.styleId, garmentStyle.id), eq(garmentAsset.createdBy, userId), eq(garmentAsset.kind, 'pattern_preview'),
      ));
      const missing = or(notExists(prjQuery), notExists(previewQuery));
      if (missing) conditions.push(missing);
    }
    const page: number = query.page || 1;
    const pageSize: number = query.pageSize || 24;
    const [{ total }] = await this.db.select({ total: count() }).from(garmentStyle).where(and(...conditions));
    const rows: StyleRow[] = await this.db.select().from(garmentStyle).where(and(...conditions))
      .orderBy(desc(garmentStyle.updatedAt), desc(garmentStyle.id)).limit(pageSize).offset((page - 1) * pageSize);
    return { items: await Promise.all(rows.map((row: StyleRow) => this.mapStyle(row, userId))), total, page, pageSize };
  }

  async detail(userId: string, id: string): Promise<StyleDetail> {
    const row: StyleRow = await this.ownedStyle(userId, id);
    const assets: AssetRow[] = await this.db.select().from(garmentAsset)
      .where(and(eq(garmentAsset.styleId, id), eq(garmentAsset.createdBy, userId)))
      .orderBy(desc(garmentAsset.createdAt));
    return { style: await this.mapStyle(row, userId), assets: await Promise.all(assets.map((a: AssetRow) => this.mapAsset(a))) };
  }

  private clean(body: StyleInput): StyleInput {
    const code: string = body.code.trim();
    const name: string = body.name.trim();
    if (!code || !name) throw new BadRequestException('款号和款式名称不能为空');
    return {
      ...body, code: code.toUpperCase(), name, category: body.category.trim() || '其他', gender: body.gender.trim() || '未分类',
      brand: (body.brand || '').trim(), garmentType: (body.garmentType || '').trim(), baseSize: (body.baseSize || '').trim(),
      silhouette: (body.silhouette || '').trim(), erpSource: (body.erpSource || '').trim(),
    };
  }

  async create(userId: string, body: StyleInput): Promise<GarmentStyle> {
    const input: StyleInput = this.clean(body);
    const [row] = await this.db.insert(garmentStyle)
      .values({ ...input, createdBy: userId, updatedBy: userId })
      .onConflictDoNothing({ target: garmentStyle.code }).returning();
    if (!row) throw new ConflictException('该型号已存在。型号是唯一编号，请打开已有档案补充资料');
    return this.mapStyle(row, userId);
  }

  async update(userId: string, id: string, body: StyleInput): Promise<GarmentStyle> {
    await this.ownedStyle(userId, id);
    const input: StyleInput = this.clean(body);
    const duplicate: StyleRow[] = await this.db.select().from(garmentStyle)
      .where(eq(garmentStyle.code, input.code)).limit(1);
    if (duplicate[0] && duplicate[0].id !== id) throw new ConflictException('款号已存在，请使用其他款号');
    const [row] = await this.db.update(garmentStyle).set({ ...input, updatedBy: userId, updatedAt: new Date() })
      .where(and(eq(garmentStyle.id, id), eq(garmentStyle.createdBy, userId))).returning();
    return this.mapStyle(row, userId);
  }

  async attach(userId: string, styleId: string, body: AssetInput): Promise<GarmentAsset> {
    await this.ownedStyle(userId, styleId);
    const extension: string = body.extension.toLowerCase().replace(/^\./u, '');
    if (body.kind === 'pattern_preview' && !IMAGE_EXTENSIONS.includes(extension) && extension !== 'pdf') {
      throw new BadRequestException('版型预览图请上传 JPG、PNG、WebP 或 PDF');
    }
    if (!FILE_EXTENSIONS.includes(extension)) throw new BadRequestException('MVP 暂不支持此文件格式');
    if (body.preview && (extension !== 'dxf' || !isDxfPreview(body.preview))) {
      throw new BadRequestException('DXF 预览数据格式或规模不符合要求');
    }
    if (body.preview && JSON.stringify(body.preview).length > 1500000) {
      throw new BadRequestException('预览数据较大，请先保存原件并使用本地 CAD 查看');
    }
    if (body.storage === 'drive') {
      let url: URL;
      try { url = new URL(body.driveUrl); } catch { throw new BadRequestException('请输入有效的飞书云盘文件链接'); }
      const domain: string = url.hostname.toLowerCase();
      if (url.protocol !== 'https:' || url.username || url.password ||
          !(domain.endsWith('.feishu.cn') || domain.endsWith('.larksuite.com')) || !url.pathname.startsWith('/file/')) {
        throw new BadRequestException('请填写飞书云盘中具体文件的 HTTPS 链接（/file/），不要填写文件夹链接');
      }
    } else {
      const bucket: string = await this.files.getDefaultBucket();
      if (body.bucketId !== bucket) throw new ForbiddenException('附件不属于当前应用存储');
      const normalizedPath: string = body.filePath.replace(/^\/+/u, '');
      if (!normalizedPath.startsWith(`library/${userId}/`) || normalizedPath.split('/').includes('..')) {
        throw new ForbiddenException('附件不属于当前用户的上传目录');
      }
      const metadata = await this.files.from(bucket).getFileMetadata(body.filePath);
      if (!metadata) throw new BadRequestException('文件尚未上传完成，不能保存附件记录');
      if (Number(metadata.metadata.contentLength) !== body.bytes) {
        throw new BadRequestException('文件大小与存储记录不一致，请重新上传');
      }
    }
    if (body.sha256) {
      const existing: AssetRow[] = await this.db.select().from(garmentAsset).where(and(
        eq(garmentAsset.styleId, styleId), eq(garmentAsset.createdBy, userId),
        eq(garmentAsset.sha256, body.sha256), eq(garmentAsset.version, body.version),
      )).limit(1);
      if (existing[0]) throw new ConflictException('该款式的此版本中已存在相同文件，请勿重复添加');
    }
    const [row] = await this.db.insert(garmentAsset).values({
      styleId, name: body.name, kind: body.kind, extension, mimeType: body.mimeType, bytes: body.bytes,
      storage: body.storage, filePath: body.storage === 'app' ? body.filePath : '',
      bucketId: body.storage === 'app' ? body.bucketId : '', driveUrl: body.storage === 'drive' ? body.driveUrl : '',
      version: body.version, notes: body.notes, sha256: body.sha256,
      previewJson: body.preview ? JSON.stringify(body.preview) : null,
      previewError: body.previewError, createdBy: userId, updatedBy: userId,
    }).returning();
    await this.db.update(garmentStyle).set({ updatedAt: new Date(), updatedBy: userId })
      .where(and(eq(garmentStyle.id, styleId), eq(garmentStyle.createdBy, userId)));
    return this.mapAsset(row);
  }

  async cover(userId: string, styleId: string, assetId: string): Promise<{ success: boolean }> {
    await this.ownedStyle(userId, styleId);
    const [asset] = await this.db.select().from(garmentAsset).where(and(
      eq(garmentAsset.id, assetId), eq(garmentAsset.styleId, styleId), eq(garmentAsset.createdBy, userId),
    )).limit(1);
    if (!asset || asset.storage !== 'app' || asset.kind === 'pattern_preview' || !IMAGE_EXTENSIONS.includes(asset.extension)) {
      throw new BadRequestException('请选择当前款式中已上传的图片作为封面');
    }
    await this.db.update(garmentStyle).set({ coverAssetId: assetId, updatedAt: new Date(), updatedBy: userId })
      .where(and(eq(garmentStyle.id, styleId), eq(garmentStyle.createdBy, userId)));
    return { success: true };
  }

  async stats(userId: string): Promise<LibraryStats> {
    const [{ styles }] = await this.db.select({ styles: count() }).from(garmentStyle).where(eq(garmentStyle.createdBy, userId));
    const [{ assets, bytes }] = await this.db.select({ assets: count(), bytes: sum(garmentAsset.bytes) })
      .from(garmentAsset).where(eq(garmentAsset.createdBy, userId));
    const counts = await this.db.select({ extension: garmentAsset.extension, storage: garmentAsset.storage, total: count() })
      .from(garmentAsset).where(eq(garmentAsset.createdBy, userId)).groupBy(garmentAsset.extension, garmentAsset.storage);
    const imageQuery = this.db.select({ id: garmentAsset.id }).from(garmentAsset).where(and(
      eq(garmentAsset.styleId, garmentStyle.id), eq(garmentAsset.createdBy, userId), eq(garmentAsset.storage, 'app'), ne(garmentAsset.kind, 'pattern_preview'),
      or(...IMAGE_EXTENSIONS.map((ext: string) => eq(garmentAsset.extension, ext))),
    ));
    const [{ withoutImages }] = await this.db.select({ withoutImages: count() }).from(garmentStyle)
      .where(and(eq(garmentStyle.createdBy, userId), notExists(imageQuery)));
    return {
      styles, assets, bytes: Number(bytes || 0), withoutImages,
      images: counts.filter((r) => IMAGE_EXTENSIONS.includes(r.extension)).reduce((n: number, r) => n + r.total, 0),
      patterns: counts.filter((r) => r.extension === 'dxf' || r.extension === 'prj').reduce((n: number, r) => n + r.total, 0),
      driveFiles: counts.filter((r) => r.storage === 'drive').reduce((n: number, r) => n + r.total, 0),
      appFiles: counts.filter((r) => r.storage === 'app').reduce((n: number, r) => n + r.total, 0),
    };
  }
}
