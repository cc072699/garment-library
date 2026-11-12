import { WorkspaceService } from './workspace.service';
import { TOP_CATEGORIES, BOTTOM_CATEGORIES, assetFlags, isOwnedUploadPath, missingKinds, collectionFilterEntries } from '@shared/library-domain';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { StyleDto } from './library.dto';
import {
  BadRequestException, ConflictException, ForbiddenException, Inject,
  Injectable, Logger, NotFoundException, UnprocessableEntityException,
} from '@nestjs/common';
import { DRIZZLE_DATABASE, FileService, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { and, asc, count, desc, eq, exists, ilike, inArray, ne, not, notExists, or, sql, sum, type SQL } from 'drizzle-orm';
import { garmentActivity, garmentAsset, garmentStyle } from '@server/database/schema';
import {
  REQUIRED_LABELS, isAiIndexStatus, isAssetKind, isStorageKind,
  isStyleStatus, isDataKind, isImageAnalysisSource, LIBRARY_MAX_PAGE_SIZE, LIBRARY_PAGE_SIZE,
} from '@shared/api.interface';
import type {
  RequiredKind, AiIndexStatus, AiReviewInput, AssetBatchInput,
  AssetBatchResult, AssetUrlStatus, BatchInput, BatchResult, AssetDeleteResult,
  AssetEditInput, DiscardUploadsResult, ErpImportInput, ErpImportResult,
  StyleDeleteResult,
  BatchDeleteResult,
  LibraryFacets, AssetInput, DxfPreview, GarmentAsset, GarmentStyle, ImageAnalysis,
  ImageAnalysisSource, LibraryConfig,
  LibraryList, LibraryQuery, LibraryStats, StyleDetail, StyleInput,
} from '@shared/api.interface';
import { isDxfPreview } from '@shared/preview-validation';
import {
  calculateSearchRelevance, categoryExactSearchTerms, categorySearchTerms,
  mergeTags, normalizeImageAnalysis, normalizeTag, splitTagText,
  tagSearchTerms,
} from '@shared/image-analysis';
import { ImageAnalysisService } from './image-analysis.service';
import { AssetUrlService } from './asset-url.service';
import { parseEtPrjBytes } from './et-prj-parser';

type StyleRow = typeof garmentStyle.$inferSelect;
type AssetRow = typeof garmentAsset.$inferSelect;
type StyleAssetRow = Pick<
  AssetRow,
  'id' | 'styleId' | 'name' | 'extension' | 'kind' | 'storage' |
  'filePath' | 'bucketId' | 'driveUrl' | 'version'
>;
const STYLE_ASSET_COLUMNS = { id: garmentAsset.id, styleId: garmentAsset.styleId, name: garmentAsset.name,
  extension: garmentAsset.extension, kind: garmentAsset.kind, storage: garmentAsset.storage,
  filePath: garmentAsset.filePath, bucketId: garmentAsset.bucketId, driveUrl: garmentAsset.driveUrl, version: garmentAsset.version };
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
const ANALYZABLE_IMAGE_KINDS = ['garment', 'design', 'detail', 'print', 'embroidery', 'other'];
const FILE_EXTENSIONS = [...IMAGE_EXTENSIONS, 'pdf', 'dxf', 'prj', 'zip', 'ai', 'dst', 'pes', 'plt'];

@Injectable()
export class LibraryService {
  private readonly logger = new Logger(LibraryService.name);
  constructor(
    @Inject(DRIZZLE_DATABASE) private readonly db: PostgresJsDatabase,
    @Inject(FileService) private readonly files: FileService,
    private readonly workspace: WorkspaceService,
    private readonly imageAnalysis: ImageAnalysisService,
    private readonly assetUrls: AssetUrlService,
  ) {}

  async config(userId: string): Promise<LibraryConfig> {
    return { bucketId: await this.files.getDefaultBucket(), uploadPrefix: `library/${userId}/` };
  }

  async discardUploads(
    userId: string,
    filePaths: string[],
  ): Promise<DiscardUploadsResult> {
    const bucket = await this.files.getDefaultBucket();
    const unique = [...new Set(filePaths.map((path) => path.trim()).filter(Boolean))]
      .slice(0, 20);
    let invalid = 0;
    const allowed = unique.filter((filePath) => {
      const valid = isOwnedUploadPath(userId, filePath);
      if (!valid) invalid += 1;
      return valid;
    });
    if (!allowed.length) {
      return { requested: unique.length, removed: 0, referenced: 0, invalid, failed: 0 };
    }
    const referencedRows = await this.db.select({ filePath: garmentAsset.filePath })
      .from(garmentAsset)
      .where(and(
        eq(garmentAsset.storage, 'app'),
        inArray(garmentAsset.filePath, allowed),
      ));
    const referenced = new Set(
      referencedRows.map((row) => row.filePath.replace(/^\/+/u, '')),
    );
    const deletable = allowed.filter(
      (filePath) => !referenced.has(filePath.replace(/^\/+/u, '')),
    );
    let removed = 0;
    let failed = 0;
    for (const filePath of deletable) {
      try {
        await this.files.from(bucket).remove([filePath]);
        removed += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn(
          `未登记上传文件清理失败 path=${filePath}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
    return {
      requested: unique.length, removed, referenced: referenced.size, invalid, failed,
    };
  }

  private async styleById(id: string): Promise<StyleRow> {
    const [row] = await this.db.select().from(garmentStyle)
      .where(eq(garmentStyle.id, id)).limit(1);
    if (!row) throw new NotFoundException('款式不存在');
    return row;
  }

  private async assetLink(
    row: StyleAssetRow,
  ): Promise<{ url: string | null; status: AssetUrlStatus }> {
    if (row.storage === 'drive') {
      return { url: row.driveUrl || null, status: row.driveUrl ? 'ready' : 'missing' };
    }
    if (!row.filePath || !row.bucketId) {
      return { url: null, status: 'missing' };
    }
    try {
      const url = await this.assetUrls.resolve(row.bucketId, row.filePath, 3600);
      return url ? { url, status: 'ready' } : { url: null, status: 'failed' };
    } catch (error) {
      this.logger.warn(`附件访问链接生成失败 asset=${row.id}: ${error instanceof Error ? error.message : String(error)}`);
      return { url: null, status: 'failed' };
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
    const link = await this.assetLink(row);
    return {
      id: row.id, styleId: row.styleId, name: row.name,
      kind: isAssetKind(row.kind) ? row.kind : 'other',
      extension: row.extension, mimeType: row.mimeType, bytes: row.bytes,
      storage: isStorageKind(row.storage) ? row.storage : 'app',
      filePath: row.filePath, bucketId: row.bucketId, driveUrl: row.driveUrl,
      version: row.version, notes: row.notes, sha256: row.sha256,
      preview: this.readPreview(row.previewJson), previewError: row.previewError,
      relatedAssetId: row.relatedAssetId,
      aiCategory: row.aiCategory,
      aiGender: row.aiGender,
      aiColor: row.aiColor,
      aiTags: mergeTags(row.aiTags),
      aiDescription: row.aiDescription,
      aiStatus: isAiIndexStatus(row.aiStatus) ? row.aiStatus : 'pending',
      aiIndexedAt: row.aiIndexedAt?.toISOString() || null,
      analysisSource: isImageAnalysisSource(row.analysisSource) ? row.analysisSource : '',
      url: link.url, urlStatus: link.status, createdAt: row.createdAt.toISOString(),
    };
  }

  private async mapStyle(
    row: StyleRow,
    userId: string,
    loadedAssets?: StyleAssetRow[],
    required?: RequiredKind[],
    query?: LibraryQuery,
  ): Promise<GarmentStyle> {
    const assets: StyleAssetRow[] = loadedAssets ?? await this.db.select(STYLE_ASSET_COLUMNS).from(garmentAsset)
      .where(eq(garmentAsset.styleId, row.id))
      .orderBy(desc(garmentAsset.createdAt));
    const images: StyleAssetRow[] = assets.filter((a: StyleAssetRow) => IMAGE_EXTENSIONS.includes(a.extension) && a.storage === 'app' && ['garment','design','detail','print','embroidery','other'].includes(a.kind));
    const cover: StyleAssetRow | undefined = images.find((a: StyleAssetRow) => a.id === row.coverAssetId) || images[0];
    const coverLink = cover ? await this.assetLink(cover) : null;
    const requiredKinds=required || (await this.workspace.settings(userId)).requiredKinds;
    const missing=missingKinds(assets,requiredKinds);
    const pattern=assets.find((a)=>a.extension==='prj') || assets.find((a)=>['dxf','plt'].includes(a.extension));
    const relevance = calculateSearchRelevance({
      requestedCategory: query?.category,
      requestedTags: splitTagText(query?.tags),
      styleCategory: row.category,
      manualTags: row.tags,
      aiTags: row.aiTags,
      descriptiveText: [
        row.name, row.notes, row.aiDescription, row.material, row.color,
        row.garmentType, row.silhouette,
      ].join(' '),
    });
    return {
      isComplete:!missing.length, assetFlags:assetFlags(assets), patternVersion:pattern?.version || '', patternExtension:pattern?.extension || '',
      dataKind: isDataKind(row.dataKind || '') ? row.dataKind as GarmentStyle['dataKind'] : 'unclassified',
      importBatch: row.importBatch || '',
      id: row.id, code: row.code, name: row.name, category: row.category, gender: row.gender,
      season: row.season, sizes: row.sizes, material: row.material, color: row.color,
      tags: row.tags, notes: row.notes, status: isStyleStatus(row.status) ? row.status : 'draft',
      brand: row.brand || '', garmentType: row.garmentType || '', baseSize: row.baseSize || '',
      silhouette: row.silhouette || '', erpSource: row.erpSource || '',
      coverAssetId: row.coverAssetId, coverUrl: coverLink?.url ?? null,
      coverUrlStatus: coverLink?.status ?? 'missing',
      assetCount: assets.length, imageCount: images.length,
      patternCount: assets.filter((a: StyleAssetRow) => ['dxf','prj','plt'].includes(a.extension)).length,
      prjCount: assets.filter((a: StyleAssetRow) => a.extension === 'prj').length,
      pdfCount: assets.filter((a: StyleAssetRow) => a.extension === 'pdf').length,
      previewCount: assets.filter((a: StyleAssetRow) => a.kind === 'pattern_preview').length,
      missingItems: missing.map((kind)=>REQUIRED_LABELS[kind]),
      aiTags: mergeTags(row.aiTags),
      aiDescription: row.aiDescription,
      aiIndexStatus: isAiIndexStatus(row.aiIndexStatus) ? row.aiIndexStatus : 'pending',
      aiIndexedAt: row.aiIndexedAt?.toISOString() || null,
      matchedTags: relevance.matchedTags,
      matchReasons: relevance.matchReasons,
      matchScore: relevance.matchScore,
      createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
    };
  }

  async list(userId: string, query: LibraryQuery): Promise<LibraryList> {
    const conditions: SQL[] = [];
    if (query.dataKind) conditions.push(eq(sql`coalesce(${garmentStyle.dataKind}, 'unclassified')`, query.dataKind));
    if (query.importBatch) conditions.push(eq(garmentStyle.importBatch, query.importBatch));
    if (query.gender) conditions.push(eq(garmentStyle.gender, query.gender));
    if(query.state==='archived')conditions.push(eq(garmentStyle.status,'archived'));
    else if (query.status) conditions.push(eq(garmentStyle.status, query.status));
    else conditions.push(ne(garmentStyle.status, 'archived'));
    if (query.brand) conditions.push(eq(garmentStyle.brand, query.brand));
    if (query.season) conditions.push(eq(garmentStyle.season, query.season));
    if (query.baseSize) conditions.push(eq(garmentStyle.baseSize, query.baseSize));
    if (query.q?.trim()) {
      const terms: string[] = query.q.trim().split(/[\s，,；;]+/u).filter(Boolean).slice(0, 12);
      const matches: (SQL | undefined)[] = terms.map((term: string) => {
        const pattern: string = `%${term.replace(/[\\%_]/gu, '\\$&')}%`;
        return or(...[garmentStyle.code, garmentStyle.name, garmentStyle.brand, garmentStyle.garmentType, garmentStyle.tags, garmentStyle.notes,
          garmentStyle.aiTags, garmentStyle.aiDescription, garmentStyle.material,
          garmentStyle.color, garmentStyle.sizes]
          .map((column) => ilike(column, pattern)));
      });
      const match: SQL | undefined = and(...matches);
      if (match) conditions.push(match);
    }
    const requestedTags: string[] = [...new Set(
      splitTagText(query.tags)
        .map(normalizeTag)
        .filter(Boolean),
    )].slice(0, 12);
    const exactTagMatchCount = sql<number>`cardinality(ARRAY(
      SELECT unnest(string_to_array(${requestedTags.join(',')}, ','))
      INTERSECT
      SELECT unnest(string_to_array(
        concat(${garmentStyle.tags}, ',', ${garmentStyle.aiTags}),
        ','
      ))
    ))`;
    const tagRecall: SQL | undefined = requestedTags.length
      ? sql<boolean>`
        string_to_array(${requestedTags.join(',')}, ',')
        && string_to_array(
          concat(${garmentStyle.tags}, ',', ${garmentStyle.aiTags}),
          ','
        )
      `
      : undefined;
    const categoryRecall: SQL | undefined = query.category
      ? or(...categorySearchTerms(query.category).map((term: string) =>
          ilike(
            garmentStyle.category,
            `%${term.replace(/[\\%_]/gu, '\\$&')}%`,
          ),
        ))
      : undefined;
    const categoryExact: SQL<boolean> = query.category
      ? or(...categoryExactSearchTerms(query.category).map((term: string) =>
          sql<boolean>`lower(trim(${garmentStyle.category})) = lower(${term})`,
        )) as SQL<boolean>
      : sql<boolean>`false`;
    const categoryRecallExpression: SQL<boolean> = query.category
      ? categoryRecall as SQL<boolean>
      : sql<boolean>`false`;
    const descriptiveText = sql<string>`concat_ws(
      ' ',
      ${garmentStyle.name},
      ${garmentStyle.notes},
      ${garmentStyle.aiDescription},
      ${garmentStyle.material},
      ${garmentStyle.color},
      ${garmentStyle.garmentType},
      ${garmentStyle.silhouette}
    )`;
    const descriptiveRecall: SQL | undefined = requestedTags.length
      ? or(...requestedTags.flatMap(tagSearchTerms).map((term: string) =>
          ilike(
            descriptiveText,
            `%${term.replace(/[\\%_]/gu, '\\$&')}%`,
          ),
        ))
      : undefined;
    const relevanceRecall: SQL | undefined = or(
      categoryRecall,
      tagRecall,
      descriptiveRecall,
    );
    if (query.matchMode === 'ranked') {
      if (relevanceRecall) conditions.push(relevanceRecall);
    } else {
      if (query.category) conditions.push(categoryExact);
      if (requestedTags.length && tagRecall) conditions.push(tagRecall);
    }
    if (query.hasImage) {
      const imageQuery = this.db.select({ id: garmentAsset.id }).from(garmentAsset).where(and(
        eq(garmentAsset.styleId, garmentStyle.id),
        eq(garmentAsset.storage, 'app'), or(...['garment','design','detail','print','embroidery','other'].map((kind) => eq(garmentAsset.kind,kind))), or(...IMAGE_EXTENSIONS.map((ext: string) => eq(garmentAsset.extension, ext))),
      ));
      conditions.push(query.hasImage === 'yes' ? exists(imageQuery) : notExists(imageQuery));
    }
    const required=(await this.workspace.settings(userId)).requiredKinds;
    const present=(kind:RequiredKind)=>exists(this.db.select({id:garmentAsset.id}).from(garmentAsset).where(and(
      eq(garmentAsset.styleId,garmentStyle.id),
      kind==='garment'?and(or(...IMAGE_EXTENSIONS.map((ext)=>eq(garmentAsset.extension,ext))),or(...['garment','design','detail','print','embroidery','other'].map((v)=>eq(garmentAsset.kind,v)))):
      kind==='pattern'?or(...['prj','dxf','plt'].map((v)=>eq(garmentAsset.extension,v))):
      kind==='size_sheet'?eq(garmentAsset.kind,'size_sheet'):or(...['craft','embroidery','print'].map((v)=>eq(garmentAsset.kind,v))),
    )));
    const complete=and(...required.map(present));
    if(query.state==='complete'&&complete)conditions.push(complete);
    if((query.state==='incomplete'||query.completeness==='missing')&&complete)conditions.push(not(complete));
    if(query.section==='patterns')conditions.push(present('pattern'));
    if(query.section==='documents')conditions.push(or(present('size_sheet'),present('craft'))!);
    if(query.collection){
      if(['tops','bottoms','other'].includes(query.collection)){
        const top=or(...TOP_CATEGORIES.map((v)=>eq(garmentStyle.category,v)))!;
        const bottom=or(...BOTTOM_CATEGORIES.map((v)=>eq(garmentStyle.category,v)))!;
        conditions.push(query.collection==='tops'?top:query.collection==='bottoms'?bottom:not(or(top,bottom)!));
      }else{
        const collection=await this.workspace.collection(userId,query.collection);
        for (const [key, value] of collectionFilterEntries(collection)) {
          conditions.push(key === 'dataKind'
            ? eq(sql`coalesce(${garmentStyle.dataKind}, 'unclassified')`, value)
            : eq(garmentStyle[key], value));
        }
      }
    }
    const page: number = query.page || 1;
    const pageSize: number = Math.min(
      query.pageSize || LIBRARY_PAGE_SIZE,
      LIBRARY_MAX_PAGE_SIZE,
    );
    const descriptiveTagMatches: SQL<number>[] = requestedTags.map((tag: string) => {
      const exactTagMatch: SQL<boolean> = sql<boolean>`
        ${tag} = ANY(
          string_to_array(
            concat(${garmentStyle.tags}, ',', ${garmentStyle.aiTags}),
            ','
          )
        )
      `;
      const descriptionMatch: SQL | undefined = or(
        ...tagSearchTerms(tag).map((term: string) =>
          ilike(
            descriptiveText,
            `%${term.replace(/[\\%_]/gu, '\\$&')}%`,
          ),
        ),
      );
      return sql<number>`CASE
        WHEN NOT (${exactTagMatch}) AND ${descriptionMatch} THEN 1
        ELSE 0
      END`;
    });
    const descriptiveTagMatchCount: SQL<number> = descriptiveTagMatches.length
      ? sql<number>`(${sql.join(descriptiveTagMatches, sql` + `)})`
      : sql<number>`0`;
    const tagWeight: number = query.category ? 50 : 90;
    const categoryExactWeight: number = query.category ? 50 : 0;
    const categoryPartialWeight: number = query.category ? 30 : 0;
    const matchScoreExpression = sql<number>`CASE
      WHEN ${requestedTags.length} > 0 THEN LEAST(100,
        (CASE
          WHEN ${categoryExact} THEN ${categoryExactWeight}
          WHEN ${categoryRecallExpression} THEN ${categoryPartialWeight}
          ELSE 0
        END) +
        (${exactTagMatchCount}::numeric /
          ${Math.max(1, requestedTags.length)} * ${tagWeight}) +
        (${descriptiveTagMatchCount}::numeric /
          ${Math.max(1, requestedTags.length)} * 10)
      )
      WHEN ${Boolean(query.category)} THEN
        CASE
          WHEN ${categoryExact} THEN 100
          WHEN ${categoryRecallExpression} THEN 70
          ELSE 0
        END
      ELSE 0
    END`;
    const relevanceOrder: SQL[] = [desc(matchScoreExpression)];
    if (requestedTags.length) {
      relevanceOrder.push(desc(exactTagMatchCount));
    }
    if (query.category) {
      relevanceOrder.push(desc(categoryExact));
      relevanceOrder.push(desc(categoryRecallExpression));
    }
    if (requestedTags.length) {
      relevanceOrder.push(desc(descriptiveTagMatchCount));
    }
    const defaultOrder: SQL[] = [
      query.sort === 'code'
        ? asc(garmentStyle.code)
        : query.sort === 'created'
          ? desc(garmentStyle.createdAt)
          : desc(garmentStyle.updatedAt),
      desc(garmentStyle.id),
    ];
    const countQuery = this.db.select({ total: count() }).from(garmentStyle)
      .where(and(...conditions));
    const rowsQuery = this.db.select().from(garmentStyle).where(and(...conditions))
      .orderBy(
        ...(query.matchMode === 'ranked' &&
        (query.category || requestedTags.length)
          ? [...relevanceOrder, desc(garmentStyle.updatedAt), desc(garmentStyle.id)]
          : defaultOrder),
      )
      .limit(pageSize).offset((page - 1) * pageSize);
    const [totalRows, rows] = await Promise.all([countQuery, rowsQuery]);
    const total: number = totalRows[0]?.total || 0;
    const ids = rows.map((row: StyleRow) => row.id);
    const assets: StyleAssetRow[] = ids.length ? await this.db.select(STYLE_ASSET_COLUMNS).from(garmentAsset).where(and(
      or(...ids.map((id) => eq(garmentAsset.styleId, id))),
    )).orderBy(desc(garmentAsset.createdAt)) : [];
    const items: GarmentStyle[] = await Promise.all(rows.map(
      (row: StyleRow) => this.mapStyle(
        row,
        userId,
        assets.filter((asset: StyleAssetRow) => asset.styleId === row.id),
        required,
        query,
      ),
    ));
    return { items, total, page, pageSize };
  }

  async detail(userId: string, id: string): Promise<StyleDetail> {
    const [row, assets]: [StyleRow, AssetRow[]] = await Promise.all([
      this.styleById(id),
      this.db.select().from(garmentAsset)
        .where(eq(garmentAsset.styleId, id))
        .orderBy(desc(garmentAsset.createdAt)),
    ]);
    const [style, mappedAssets] = await Promise.all([
      this.mapStyle(row, userId, assets),
      Promise.all(assets.map((asset: AssetRow) => this.mapAsset(asset))),
    ]);
    return { style, assets: mappedAssets };
  }

  async prjPreview(
    userId: string,
    styleId: string,
    assetId: string,
  ): Promise<DxfPreview> {
    await this.styleById(styleId);
    const [asset] = await this.db.select().from(garmentAsset).where(and(
      eq(garmentAsset.id, assetId),
      eq(garmentAsset.styleId, styleId),
    )).limit(1);
    if (!asset) throw new NotFoundException('PRJ 文件不存在');
    if (asset.extension !== 'prj') {
      throw new BadRequestException('只有 PRJ 文件可以使用此预览');
    }

    const cached = this.readPreview(asset.previewJson);
    if (cached) return cached;
    if (asset.storage !== 'app' || !asset.bucketId || !asset.filePath) {
      throw new BadRequestException(
        '当前 PRJ 不在妙搭应用存储中，请下载原件后使用 ET 查看',
      );
    }

    try {
      const { content } = await this.files
        .from(asset.bucketId)
        .download(asset.filePath);
      const preview = parseEtPrjBytes(await content.arrayBuffer());
      await this.db.update(garmentAsset).set({
        previewJson: JSON.stringify(preview),
        previewError: '',
        updatedAt: new Date(),
        updatedBy: userId,
      }).where(eq(garmentAsset.id, asset.id));
      return preview;
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : 'PRJ 预览解析失败';
      this.logger.warn(
        `PRJ 预览解析失败 style=${styleId} asset=${assetId}: ${message}`,
      );
      await this.db.update(garmentAsset).set({
        previewError: message,
        updatedAt: new Date(),
        updatedBy: userId,
      }).where(eq(garmentAsset.id, asset.id));
      throw new UnprocessableEntityException(
        `${message}；原件仍可下载`,
      );
    }
  }

  private clean(body: StyleInput): StyleInput {
    const code: string = body.code.trim();
    const name: string = body.name.trim();
    if (!code || !name) throw new BadRequestException('款号和款式名称不能为空');
    return {
      ...body, code: code.toUpperCase(), name,
      ...(body.importBatch !== undefined ? {importBatch: body.importBatch?.trim() || ''} : {}),
      category: body.category.trim() || '其他',
      gender: body.gender.trim() || '未分类',
      tags: mergeTags(body.tags),
      brand: (body.brand || '').trim(), garmentType: (body.garmentType || '').trim(), baseSize: (body.baseSize || '').trim(),
      silhouette: (body.silhouette || '').trim(), erpSource: (body.erpSource || '').trim(),
    };
  }

  private async refreshStyleAiIndex(styleId: string): Promise<void> {
    const assets = await this.db.select({
      kind: garmentAsset.kind,
      extension: garmentAsset.extension,
      aiCategory: garmentAsset.aiCategory,
      aiGender: garmentAsset.aiGender,
      aiColor: garmentAsset.aiColor,
      aiTags: garmentAsset.aiTags,
      aiDescription: garmentAsset.aiDescription,
      aiStatus: garmentAsset.aiStatus,
    }).from(garmentAsset).where(eq(garmentAsset.styleId, styleId));
    const imageAssets = assets.filter((asset) =>
      IMAGE_EXTENSIONS.includes(asset.extension) &&
      ANALYZABLE_IMAGE_KINDS.includes(asset.kind),
    );
    const statuses: string[] = imageAssets.map((asset) => asset.aiStatus);
    const confirmed = imageAssets.filter((asset) => asset.aiStatus === 'ready');
    let status: AiIndexStatus = 'pending';
    if (statuses.includes('processing')) status = 'processing';
    else if (confirmed.length && statuses.includes('pending')) status = 'processing';
    else if (confirmed.length) status = 'ready';
    else if (imageAssets.length && imageAssets.every((asset) => asset.aiStatus === 'ignored')) {
      status = 'ignored';
    } else if (imageAssets.length && statuses.every((value) => value === 'failed' || value === 'ignored')) {
      status = 'failed';
    }
    const tags: string = mergeTags(...confirmed.flatMap((asset) => [
      asset.aiTags,
      asset.aiCategory,
      asset.aiGender,
      asset.aiColor,
    ]));
    const description: string = confirmed
      .map((asset) => [
        asset.aiCategory && `品类：${asset.aiCategory}`,
        asset.aiGender && `适用：${asset.aiGender}`,
        asset.aiColor && `主色：${asset.aiColor}`,
        asset.aiDescription.trim(),
        asset.aiTags && `标签：${asset.aiTags}`,
      ].filter(Boolean).join('；'))
      .filter(Boolean)
      .slice(0, 3)
      .join('；')
      .slice(0, 1000);
    await this.db.update(garmentStyle).set({
      aiTags: tags,
      aiDescription: description,
      aiIndexStatus: status,
      aiIndexedAt: status === 'ready' ? new Date() : null,
    }).where(eq(garmentStyle.id, styleId));
  }

  private async syncStyleFromAnalyses(
    userId: string,
    styleId: string,
    analyses: ImageAnalysis[],
  ): Promise<void> {
    const usable = analyses.filter((analysis) =>
      analysis.category || analysis.gender || analysis.color,
    );
    if (!usable.length) return;
    const style = await this.styleById(styleId);
    const category = usable.find((analysis) => analysis.category)?.category;
    const gender = usable.find((analysis) => analysis.gender)?.gender;
    const color = usable.find((analysis) => analysis.color)?.color;
    const nextCategory = category && (!style.category.trim() || style.category === '其他')
      ? category : style.category;
    const nextGender = gender && (!style.gender.trim() || style.gender === '未分类')
      ? gender : style.gender;
    const nextColor = color && !style.color.trim() ? color : style.color;
    if (
      nextCategory === style.category &&
      nextGender === style.gender &&
      nextColor === style.color
    ) return;
    await this.db.update(garmentStyle).set({
      category: nextCategory,
      gender: nextGender,
      color: nextColor,
      updatedAt: new Date(),
      updatedBy: userId,
    }).where(eq(garmentStyle.id, styleId));
  }

  async create(userId: string, body: StyleInput): Promise<GarmentStyle> {
    const input: StyleInput = this.clean(body);
    const [row] = await this.db.insert(garmentStyle)
      .values({
        ...input,
        dataKind: input.dataKind || 'business',
        aiTags: '',
        aiDescription: '',
        aiIndexStatus: 'pending',
        createdBy: userId,
        updatedBy: userId,
      })
      .onConflictDoNothing({ target: garmentStyle.code }).returning();
    if (!row) throw new ConflictException('该型号已存在。型号是唯一编号，请打开已有档案补充资料');
    await this.workspace.record(userId,row.id,'create',`新建款式：${row.code}`);
    return this.mapStyle(row, userId);
  }

  async update(userId: string, id: string, body: StyleInput): Promise<GarmentStyle> {
    await this.styleById(id);
    const input: StyleInput = this.clean(body);
    const duplicate: StyleRow[] = await this.db.select().from(garmentStyle)
      .where(eq(garmentStyle.code, input.code)).limit(1);
    if (duplicate[0] && duplicate[0].id !== id) throw new ConflictException('款号已存在，请使用其他款号');
    const [row] = await this.db.update(garmentStyle).set({ ...input, updatedBy: userId, updatedAt: new Date() })
      .where(eq(garmentStyle.id, id)).returning();
    await this.workspace.record(userId,id,'update',`更新款式档案：${row.code}`);
    return this.mapStyle(row, userId);
  }

  async attach(
    userId: string,
    styleId: string,
    body: AssetInput,
    options: {
      recordActivity?: boolean;
      refreshIndex?: boolean;
      styleExists?: boolean;
      touchStyle?: boolean;
      syncStyleFields?: boolean;
    } = {},
  ): Promise<GarmentAsset> {
    const {
      recordActivity = true,
      refreshIndex = true,
      styleExists = false,
      touchStyle = true,
      syncStyleFields = true,
    } = options;
    if (!styleExists) await this.styleById(styleId);
    const name: string = body.name.trim();
    const version: string = body.version.trim();
    if (!name || !version) {
      throw new BadRequestException('资料名称和版本不能为空');
    }
    const sha256: string = body.sha256.trim().toLowerCase();
    if (sha256 && !/^[a-f0-9]{64}$/u.test(sha256)) {
      throw new BadRequestException('文件哈希格式不正确');
    }
    const extension: string = body.extension.trim().toLowerCase().replace(/^\./u, '');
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
      if (!isOwnedUploadPath(userId, body.filePath)) {
        throw new ForbiddenException('附件不属于当前用户的上传目录');
      }
      const metadata = await this.files.from(bucket).getFileMetadata(body.filePath);
      if (!metadata) throw new BadRequestException('文件尚未上传完成，不能保存附件记录');
      if (Number(metadata.metadata.contentLength) !== body.bytes) {
        throw new BadRequestException('文件大小与存储记录不一致，请重新上传');
      }
    }
    const relatedAssetId: string | null = body.relatedAssetId || null;
    if (relatedAssetId) {
      if (body.kind !== 'pattern_preview') {
        throw new BadRequestException('只有版型预览图可以关联版型原件');
      }
      const [related] = await this.db.select({ id: garmentAsset.id })
        .from(garmentAsset)
        .where(and(
          eq(garmentAsset.id, relatedAssetId),
          eq(garmentAsset.styleId, styleId),
          or(
            eq(garmentAsset.extension, 'prj'),
            eq(garmentAsset.kind, 'pattern'),
          ),
        ))
        .limit(1);
      if (!related) {
        throw new BadRequestException('关联的版型原件不属于当前款式');
      }
    }
    if (sha256) {
      const existing: AssetRow[] = await this.db.select().from(garmentAsset).where(and(
        eq(garmentAsset.styleId, styleId),
        eq(garmentAsset.sha256, sha256), eq(garmentAsset.version, version),
      )).limit(1);
      if (existing[0]) throw new ConflictException('该款式的此版本中已存在相同文件，请勿重复添加');
    }
    const aiAnalysis = body.aiAnalysis && IMAGE_EXTENSIONS.includes(extension) &&
      ANALYZABLE_IMAGE_KINDS.includes(body.kind)
      ? normalizeImageAnalysis(body.aiAnalysis)
      : null;
    const hasAiResult: boolean = !!aiAnalysis && !!(
      aiAnalysis.category || aiAnalysis.gender || aiAnalysis.tags ||
      aiAnalysis.color || aiAnalysis.description
    );
    const analysisSource: ImageAnalysisSource | '' = hasAiResult &&
      isImageAnalysisSource(String(body.analysisSource || ''))
      ? body.analysisSource as ImageAnalysisSource
      : hasAiResult ? 'ai' : '';
    const analysisReady: boolean = analysisSource === 'manual';
    const [row] = await this.db.insert(garmentAsset).values({
      styleId, name, kind: body.kind, extension, mimeType: body.mimeType, bytes: body.bytes,
      storage: body.storage, filePath: body.storage === 'app' ? body.filePath : '',
      bucketId: body.storage === 'app' ? body.bucketId : '', driveUrl: body.storage === 'drive' ? body.driveUrl : '',
      version, notes: body.notes, sha256,
      previewJson: body.preview ? JSON.stringify(body.preview) : null,
      previewError: body.previewError,
      relatedAssetId,
      aiCategory: hasAiResult ? aiAnalysis.category : '',
      aiGender: hasAiResult ? aiAnalysis.gender : '',
      aiColor: hasAiResult ? aiAnalysis.color : '',
      aiTags: hasAiResult ? aiAnalysis.tags : '',
      aiDescription: hasAiResult ? aiAnalysis.description : '',
      aiStatus: analysisReady ? 'ready' : 'pending',
      aiIndexedAt: analysisReady ? new Date() : null,
      analysisSource,
      createdBy: userId,
      updatedBy: userId,
    }).returning();
    if (hasAiResult) {
      await this.imageAnalysis.recordAssetAnalysis(
        userId,
        row.id,
        sha256,
        aiAnalysis,
        0,
        analysisReady ? 'confirmed' : 'success',
      );
    }
    if (analysisReady && syncStyleFields && body.syncStyleFields !== false && aiAnalysis) {
      await this.syncStyleFromAnalyses(userId, styleId, [aiAnalysis]);
    }
    if (touchStyle) {
      await this.db.update(garmentStyle).set({ updatedAt: new Date(), updatedBy: userId })
        .where(eq(garmentStyle.id, styleId));
    }
    if (refreshIndex) await this.refreshStyleAiIndex(styleId);
    if (recordActivity) {
      await this.workspace.record(
        userId,
        styleId,
        'upload',
        `资料入库：${row.name} · ${row.version}`,
      );
    }
    return this.mapAsset(row);
  }

  async attachBatch(
    userId: string,
    styleId: string,
    body: AssetBatchInput,
  ): Promise<AssetBatchResult> {
    await this.styleById(styleId);
    const items: AssetBatchResult['items'] = [];
    for (const input of body.items) {
      try {
        const asset: GarmentAsset = await this.attach(
          userId,
          styleId,
          input,
          {
            recordActivity: false,
            refreshIndex: false,
            styleExists: true,
            touchStyle: false,
            syncStyleFields: false,
          },
        );
        items.push({
          name: input.name,
          filePath: input.storage === 'app' ? input.filePath : '',
          success: true,
          asset,
          error: '',
        });
      } catch (error) {
        items.push({
          name: input.name,
          filePath: input.storage === 'app' ? input.filePath : '',
          success: false,
          asset: null,
          error: error instanceof BadRequestException ||
            error instanceof ConflictException ||
            error instanceof ForbiddenException
            ? error.message
            : '资料保存失败，请重试',
        });
      }
    }
    const succeeded: number = items.filter((item) => item.success).length;
    const failed: number = items.length - succeeded;
    if (succeeded) {
      try {
        const manualAnalyses: ImageAnalysis[] = body.items.flatMap((input) =>
          input.analysisSource === 'manual' &&
          input.syncStyleFields !== false &&
          input.aiAnalysis
            ? [normalizeImageAnalysis(input.aiAnalysis)]
            : [],
        );
        if (manualAnalyses.length) {
          await this.syncStyleFromAnalyses(userId, styleId, manualAnalyses);
        }
        await this.db.update(garmentStyle).set({
          updatedAt: new Date(),
          updatedBy: userId,
        }).where(eq(garmentStyle.id, styleId));
        await this.refreshStyleAiIndex(styleId);
      } catch (error) {
        this.logger.warn(
          `批量入库已保存，但款式更新时间或 AI 汇总刷新失败 style=${styleId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
    if (items.length) {
      await this.workspace.record(
        userId,
        styleId,
        'upload_batch',
        `资料入库：成功 ${succeeded} 个${failed ? `，失败 ${failed} 个` : ''}`,
      );
    }
    return { items };
  }

  async cover(userId: string, styleId: string, assetId: string): Promise<{ success: boolean }> {
    await this.styleById(styleId);
    const [asset] = await this.db.select().from(garmentAsset).where(and(
      eq(garmentAsset.id, assetId), eq(garmentAsset.styleId, styleId),
    )).limit(1);
    if (!asset || asset.storage !== 'app' || asset.kind === 'pattern_preview' || !IMAGE_EXTENSIONS.includes(asset.extension)) {
      throw new BadRequestException('请选择当前款式中已上传的图片作为封面');
    }
    await this.db.update(garmentStyle).set({ coverAssetId: assetId, updatedAt: new Date(), updatedBy: userId })
      .where(eq(garmentStyle.id, styleId));
    await this.workspace.record(userId,styleId,'cover','更新款式封面');
    return { success: true };
  }

  async facets(_userId: string): Promise<LibraryFacets> {
    const [categories, brands, seasons, baseSizes, importBatches, tagRows] = await Promise.all([
      this.db.selectDistinct({ value: garmentStyle.category }).from(garmentStyle),
      this.db.selectDistinct({ value: garmentStyle.brand }).from(garmentStyle),
      this.db.selectDistinct({ value: garmentStyle.season }).from(garmentStyle),
      this.db.selectDistinct({ value: garmentStyle.baseSize }).from(garmentStyle),
      this.db.selectDistinct({ value: garmentStyle.importBatch }).from(garmentStyle),
      this.db.select({ tags: garmentStyle.tags, aiTags: garmentStyle.aiTags }).from(garmentStyle),
    ]);
    const unique = (rows: { value: string | null }[]): string[] =>
      [...new Set(rows.map((row) => row.value).filter((v): v is string => !!v))].sort();
    const tags: string[] = [...new Set(tagRows.flatMap((row) =>
      splitTagText(mergeTags(row.tags, row.aiTags)),
    ))].sort((left: string, right: string) => left.localeCompare(right, 'zh-CN'));
    return {
      categories: unique(categories),
      brands: unique(brands),
      seasons: unique(seasons),
      baseSizes: unique(baseSizes),
      importBatches: unique(importBatches),
      tags,
    };
  }

  async editAsset(userId: string, styleId: string, assetId: string, body: AssetEditInput): Promise<GarmentAsset> {
    const style = await this.styleById(styleId);
    const [asset] = await this.db.select().from(garmentAsset).where(and(
      eq(garmentAsset.id, assetId), eq(garmentAsset.styleId, styleId),
    )).limit(1);
    if (!asset) throw new NotFoundException('资料不存在');
    if (!body.name.trim() || !body.version.trim()) throw new BadRequestException('名称和版本不能为空');
    if (body.kind === 'pattern_preview' && !IMAGE_EXTENSIONS.includes(asset.extension) && asset.extension !== 'pdf') {
      throw new BadRequestException('版型预览需要图片或 PDF 文件');
    }
    if (!body.name.toLowerCase().endsWith('.' + asset.extension)) throw new BadRequestException('文件扩展名不可修改');
    const [saved] = await this.db.update(garmentAsset).set({ ...body, name: body.name.trim(), version: body.version.trim(), updatedAt: new Date(), updatedBy: userId })
      .where(eq(garmentAsset.id, assetId)).returning();
    await this.db.update(garmentStyle).set({ updatedAt: new Date(), updatedBy: userId,
      ...(style.coverAssetId === assetId && body.kind === 'pattern_preview' ? { coverAssetId: null } : {}),
    }).where(eq(garmentStyle.id, styleId));
    if (IMAGE_EXTENSIONS.includes(asset.extension)) {
      await this.refreshStyleAiIndex(styleId);
    }
    await this.workspace.record(userId,styleId,'asset_update',`更新资料：${saved.name} · ${saved.version}`);
    return this.mapAsset(saved);
  }

  async deleteAsset(
    userId: string,
    styleId: string,
    assetId: string,
  ): Promise<AssetDeleteResult> {
    await this.styleById(styleId);
    const [asset] = await this.db.select().from(garmentAsset).where(and(
      eq(garmentAsset.id, assetId),
      eq(garmentAsset.styleId, styleId),
    )).limit(1);
    if (!asset) throw new NotFoundException('资料不存在');

    const [linked] = await this.db.select({ total: count() })
      .from(garmentAsset)
      .where(and(
        eq(garmentAsset.styleId, styleId),
        eq(garmentAsset.relatedAssetId, assetId),
      ));
    const linkedPreviewsCleared: number = Number(linked?.total || 0);

    await this.db.transaction(async (tx) => {
      await tx.update(garmentStyle).set({
        coverAssetId: null,
        updatedAt: new Date(),
        updatedBy: userId,
      }).where(and(
        eq(garmentStyle.id, styleId),
        eq(garmentStyle.coverAssetId, assetId),
      ));
      await tx.update(garmentAsset).set({
        relatedAssetId: null,
        updatedAt: new Date(),
        updatedBy: userId,
      }).where(and(
        eq(garmentAsset.styleId, styleId),
        eq(garmentAsset.relatedAssetId, assetId),
      ));
      await tx.delete(garmentAsset).where(and(
        eq(garmentAsset.id, assetId),
        eq(garmentAsset.styleId, styleId),
      ));
    });

    let storageDeleted: boolean = false;
    if (asset.storage === 'app' && asset.bucketId && asset.filePath) {
      try {
        await this.files.from(asset.bucketId).remove([asset.filePath]);
        storageDeleted = true;
      } catch (error) {
        this.logger.warn(
          `资料记录已删除，但存储文件清理失败 asset=${asset.id}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    if (IMAGE_EXTENSIONS.includes(asset.extension)) {
      try {
        await this.refreshStyleAiIndex(styleId);
      } catch (error) {
        this.logger.warn(
          `资料已删除，但款式 AI 标签汇总刷新失败 style=${styleId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
    await this.workspace.record(
      userId,
      styleId,
      'asset_delete',
      `删除资料：${asset.name}${linkedPreviewsCleared
        ? `，解除 ${linkedPreviewsCleared} 个预览图关联`
        : ''}`,
    );

    return {
      success: true,
      storage: isStorageKind(asset.storage) ? asset.storage : 'app',
      storageDeleted,
      linkedPreviewsCleared,
    };
  }

  async deleteStyle(userId: string, styleId: string): Promise<StyleDeleteResult> {
    const style = await this.styleById(styleId);
    const assets = await this.db.select({
      id: garmentAsset.id,
      storage: garmentAsset.storage,
      bucketId: garmentAsset.bucketId,
      filePath: garmentAsset.filePath,
    }).from(garmentAsset).where(eq(garmentAsset.styleId, styleId));

    await this.db.transaction(async (tx) => {
      await tx.update(garmentActivity).set({
        styleId: null,
        updatedAt: new Date(),
        updatedBy: userId,
      }).where(eq(garmentActivity.styleId, styleId));
      await tx.delete(garmentAsset).where(eq(garmentAsset.styleId, styleId));
      const removed = await tx.delete(garmentStyle)
        .where(eq(garmentStyle.id, styleId))
        .returning({ id: garmentStyle.id });
      if (!removed.length) {
        throw new ConflictException('款式删除未生效，请刷新后重试；若持续出现请联系管理员');
      }
    });

    let storageDeleted = 0;
    let storageFailed = 0;
    for (const asset of assets) {
      if (asset.storage !== 'app' || !asset.bucketId || !asset.filePath) continue;
      try {
        await this.files.from(asset.bucketId).remove([asset.filePath]);
        storageDeleted += 1;
      } catch (error) {
        storageFailed += 1;
        this.logger.warn(
          `款式已删除，但存储文件清理失败 asset=${asset.id}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    await this.workspace.record(
      userId,
      null,
      'style_delete',
      `删除款式档案：${style.code}${style.name && style.name !== style.code ? `（${style.name}）` : ''}，含 ${assets.length} 份资料`,
    );

    return {
      success: true,
      styleCode: style.code,
      deletedAssets: assets.length,
      storageDeleted,
      storageFailed,
    };
  }

  async deleteStyles(userId: string, ids: string[]): Promise<BatchDeleteResult> {
    const unique = [...new Set(ids)].slice(0, 100);
    const failed: BatchDeleteResult['failed'] = [];
    let deleted = 0;
    let deletedAssets = 0;
    let storageFailed = 0;
    for (const id of unique) {
      try {
        const result = await this.deleteStyle(userId, id);
        deleted += 1;
        deletedAssets += result.deletedAssets;
        storageFailed += result.storageFailed;
      } catch (error) {
        let styleCode = '';
        try {
          styleCode = (await this.styleById(id)).code;
        } catch {
          styleCode = '';
        }
        failed.push({
          id,
          styleCode,
          message: error instanceof Error ? error.message : '删除失败',
        });
      }
    }
    return { deleted, deletedAssets, storageFailed, failed };
  }

  async reviewAssetAi(
    userId: string,
    styleId: string,
    assetId: string,
    body: AiReviewInput,
  ): Promise<GarmentAsset> {
    await this.styleById(styleId);
    const [asset] = await this.db.select().from(garmentAsset).where(and(
      eq(garmentAsset.id, assetId),
      eq(garmentAsset.styleId, styleId),
    )).limit(1);
    if (!asset) throw new NotFoundException('资料不存在');
    if (!IMAGE_EXTENSIONS.includes(asset.extension)) {
      throw new BadRequestException('只有图片资料需要确认 AI 标签');
    }
    const analysis = normalizeImageAnalysis({
      category: body.category,
      gender: body.gender,
      tags: body.tags,
      color: body.color,
      description: body.description,
    });
    if (
      body.action === 'confirm' &&
      !analysis.category &&
      !analysis.gender &&
      !analysis.tags &&
      !analysis.color &&
      !analysis.description
    ) {
      throw new BadRequestException('请至少保留一个图片字段');
    }
    const confirmed: boolean = body.action === 'confirm';
    const analysisSource: ImageAnalysisSource | '' = confirmed
      ? body.analysisSource === 'manual'
        ? 'manual'
        : isImageAnalysisSource(asset.analysisSource) ? asset.analysisSource : 'ai'
      : '';
    const [saved] = await this.db.update(garmentAsset).set({
      aiCategory: confirmed ? analysis.category : '',
      aiGender: confirmed ? analysis.gender : '',
      aiColor: confirmed ? analysis.color : '',
      aiTags: confirmed ? analysis.tags : '',
      aiDescription: confirmed ? analysis.description : '',
      aiStatus: confirmed ? 'ready' : 'ignored',
      aiIndexedAt: confirmed ? new Date() : null,
      analysisSource,
      updatedAt: new Date(),
      updatedBy: userId,
    }).where(eq(garmentAsset.id, assetId)).returning();
    try {
      if (confirmed) {
        await this.imageAnalysis.confirmAssetAnalysis(
          userId,
          saved.id,
          saved.sha256,
          analysis,
        );
      } else {
        await this.imageAnalysis.ignoreAssetAnalysis(userId, saved.id);
      }
    } catch (error) {
      this.logger.warn(
        `AI 复核记录更新失败 asset=${saved.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
    if (confirmed && body.syncStyleFields !== false) {
      await this.syncStyleFromAnalyses(userId, styleId, [analysis]);
    }
    await this.refreshStyleAiIndex(styleId);
    await this.workspace.record(
      userId,
      styleId,
      confirmed ? 'ai_confirm' : 'ai_clear',
      confirmed
        ? `确认图片标签：${saved.name}`
        : `忽略图片 AI 标签：${saved.name}`,
    );
    return this.mapAsset(saved);
  }

  async importErp(userId: string, body: ErpImportInput): Promise<ErpImportResult> {
    const result: ErpImportResult = { created: 0, updated: 0, skipped: 0, errors: [] };
    const seen = new Set<string>();
    for (const item of body.rows) {
      const code = item.code.trim().toUpperCase();
      if (!code || seen.has(code)) { result.errors.push({ code, message: '款号为空或在本批次重复' }); continue; }
      seen.add(code);
      try {
        const [existing] = await this.db.select().from(garmentStyle).where(eq(garmentStyle.code, code)).limit(1);
        if (existing && !body.updateExisting) { result.skipped++; continue; }
        const defaults: StyleInput = { code, name: code, category: '其他', gender: '未分类', season: '', sizes: '', material: '', color: '', tags: '', notes: '', status: 'draft', brand: '', garmentType: '', baseSize: '', silhouette: '', erpSource: 'ERP 导入', dataKind: 'business', importBatch: '' };
        const previous = existing ? { ...defaults, ...existing, brand: existing.brand || '', garmentType: existing.garmentType || '', baseSize: existing.baseSize || '', silhouette: existing.silhouette || '', erpSource: existing.erpSource || '' } : defaults;
        const input = { ...defaults };
        for (const key of Object.keys(defaults)) {
          Reflect.set(input, key, Reflect.get(previous, key));
          const value: unknown = Reflect.get(item.values, key);
          if (typeof value === 'string' && value.trim() && key !== 'code') Reflect.set(input, key, value.trim());
        }
        const checked = plainToInstance(StyleDto, input);
        if ((await validate(checked, { whitelist: true, forbidNonWhitelisted: true })).length) throw new BadRequestException('字段超长或格式不正确');
        if (existing) {
          await this.db.update(garmentStyle).set({ ...this.clean(input), updatedBy: userId, updatedAt: new Date() })
            .where(eq(garmentStyle.id, existing.id));
          result.updated++;
        } else {
          const rows = await this.db.insert(garmentStyle).values({
            ...this.clean(input),
            aiTags: '',
            aiDescription: '',
            aiIndexStatus: 'pending',
            createdBy: userId,
            updatedBy: userId,
          })
            .onConflictDoNothing({ target: garmentStyle.code }).returning({ id: garmentStyle.id });
          if (rows.length) result.created++; else result.skipped++;
        }
      } catch (error) {
        this.logger.warn(`ERP import failed for ${code}: ${error instanceof Error ? error.message : String(error)}`);
        result.errors.push({ code, message: error instanceof BadRequestException || error instanceof ConflictException ? error.message : '导入失败，请检查后重试' });
      }
    }
    await this.workspace.record(
      userId,
      null,
      'erp_import',
      `ERP 批量建档：新增 ${result.created}，更新 ${result.updated}，跳过 ${result.skipped}，失败 ${result.errors.length}`,
    );
    return result;
  }

  async batch(userId:string,body:BatchInput):Promise<BatchResult>{
    const ids=[...new Set(body.ids)];
    const condition=or(...ids.map((id)=>eq(garmentStyle.id,id)));
    const rows=await this.db.select({id:garmentStyle.id}).from(garmentStyle).where(condition);
    if(rows.length!==ids.length)throw new NotFoundException('部分款式不存在，请刷新后重试');
    const changed=await this.db.update(garmentStyle).set({status:body.status,updatedAt:new Date(),updatedBy:userId}).where(condition).returning({id:garmentStyle.id});
    await this.workspace.record(
      userId,
      null,
      body.status==='archived'?'archive':'restore',
      `${body.status==='archived'?'归档':'恢复'} ${changed.length} 个款式`,
    );
    return {updated:changed.length};
  }

  async stats(_userId: string): Promise<LibraryStats> {
    const imageQuery = this.db.select({ id: garmentAsset.id }).from(garmentAsset).where(and(
      eq(garmentAsset.styleId, garmentStyle.id), eq(garmentAsset.storage, 'app'), or(...['garment','design','detail','print','embroidery','other'].map((kind) => eq(garmentAsset.kind,kind))),
      or(...IMAGE_EXTENSIONS.map((ext: string) => eq(garmentAsset.extension, ext))),
    ));
    const [styleCounts, assetTotals, counts, withoutRows] = await Promise.all([
      this.db.select({ status: garmentStyle.status, total: count() })
        .from(garmentStyle).groupBy(garmentStyle.status),
      this.db.select({ assets: count(), bytes: sum(garmentAsset.bytes) })
        .from(garmentAsset),
      this.db.select({ extension: garmentAsset.extension, storage: garmentAsset.storage, total: count() })
        .from(garmentAsset).groupBy(garmentAsset.extension, garmentAsset.storage),
      this.db.select({ withoutImages: count() }).from(garmentStyle)
        .where(and(ne(garmentStyle.status, 'archived'), notExists(imageQuery))),
    ]);
    const styles = styleCounts.reduce((total, row) => total + row.total, 0);
    const archivedStyles = styleCounts
      .filter((row) => row.status === 'archived')
      .reduce((total, row) => total + row.total, 0);
    const [{ assets, bytes }] = assetTotals;
    const [{ withoutImages }] = withoutRows;
    const urlHealth = this.assetUrls.health();
    return {
      styles, activeStyles: styles - archivedStyles, archivedStyles,
      assets, bytes: Number(bytes || 0), withoutImages,
      assetUrlFailures: urlHealth.failures,
      assetUrlLastFailureAt: urlHealth.lastFailureAt,
      images: counts.filter((r) => IMAGE_EXTENSIONS.includes(r.extension)).reduce((n: number, r) => n + r.total, 0),
      patterns: counts.filter((r) => ['dxf','prj','plt'].includes(r.extension)).reduce((n: number, r) => n + r.total, 0),
      driveFiles: counts.filter((r) => r.storage === 'drive').reduce((n: number, r) => n + r.total, 0),
      appFiles: counts.filter((r) => r.storage === 'app').reduce((n: number, r) => n + r.total, 0),
    };
  }
}
