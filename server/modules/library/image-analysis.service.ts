import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import {
  DRIZZLE_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { garmentAiJob } from '@server/database/schema';
import type {
  ImageAnalysis,
  ImageAnalysisInput,
  ImageAnalysisResponse,
} from '@shared/api.interface';
import {
  IMAGE_ANALYSIS_PROMPT_VERSION,
  normalizeImageAnalysis,
} from '@shared/image-analysis';

type AiJobRow = typeof garmentAiJob.$inferSelect;

@Injectable()
export class ImageAnalysisService {
  private readonly logger = new Logger(ImageAnalysisService.name);

  constructor(
    @Inject(DRIZZLE_DATABASE)
    private readonly db: PostgresJsDatabase,
  ) {}

  private validateHash(sourceSha256: string): string {
    const value: string = sourceSha256.trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/u.test(value)) {
      throw new BadRequestException('图片哈希格式不正确');
    }
    return value;
  }

  private parseAnalysis(row: AiJobRow): ImageAnalysis {
    try {
      const parsed: unknown = JSON.parse(row.analysisJson);
      return normalizeImageAnalysis(
        parsed && typeof parsed === 'object'
          ? parsed as Partial<ImageAnalysis>
          : null,
      );
    } catch (error) {
      this.logger.warn(
        `AI 结果解析失败 job=${row.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return normalizeImageAnalysis(null);
    }
  }

  private toResponse(row: AiJobRow): ImageAnalysisResponse {
    return {
      analysis: this.parseAnalysis(row),
      sourceSha256: row.sourceSha256,
      durationMs: row.durationMs || 0,
      cached: true,
      savedAt: row.updatedAt.toISOString(),
    };
  }

  async find(sourceSha256: string): Promise<ImageAnalysisResponse | null> {
    const hash: string = this.validateHash(sourceSha256);
    const [row] = await this.db.select().from(garmentAiJob)
      .where(and(
        eq(garmentAiJob.sourceSha256, hash),
        eq(garmentAiJob.capabilityId, 'garment-image-tags'),
        eq(garmentAiJob.promptVersion, IMAGE_ANALYSIS_PROMPT_VERSION),
        inArray(garmentAiJob.status, ['success', 'confirmed']),
      ))
      .orderBy(desc(garmentAiJob.createdAt))
      .limit(1);
    return row ? this.toResponse(row) : null;
  }

  async save(
    userId: string,
    input: ImageAnalysisInput,
  ): Promise<ImageAnalysisResponse> {
    const sourceSha256: string = this.validateHash(input.sourceSha256);
    const analysis: ImageAnalysis = normalizeImageAnalysis(input.analysis);
    if (!analysis.category && !analysis.tags && !analysis.description) {
      throw new BadRequestException('识图结果为空，请重新选择清晰的服装图片');
    }
    const [existing] = await this.db.select().from(garmentAiJob)
      .where(and(
        eq(garmentAiJob.sourceSha256, sourceSha256),
        eq(garmentAiJob.capabilityId, 'garment-image-tags'),
        eq(garmentAiJob.promptVersion, IMAGE_ANALYSIS_PROMPT_VERSION),
        isNull(garmentAiJob.assetId),
      ))
      .orderBy(desc(garmentAiJob.createdAt))
      .limit(1);
    const values = {
      status: input.status || 'confirmed',
      analysisJson: JSON.stringify(analysis),
      errorMessage: '',
      durationMs: Math.max(0, Math.round(input.durationMs)),
      updatedBy: userId,
      updatedAt: new Date(),
    };
    if (existing) {
      const [row] = await this.db.update(garmentAiJob).set(values)
        .where(eq(garmentAiJob.id, existing.id)).returning();
      return { ...this.toResponse(row), cached: false };
    }
    const [row] = await this.db.insert(garmentAiJob).values({
      assetId: null,
      sourceSha256,
      capabilityId: 'garment-image-tags',
      promptVersion: IMAGE_ANALYSIS_PROMPT_VERSION,
      ...values,
      createdBy: userId,
    }).returning();
    return { ...this.toResponse(row), cached: false };
  }

  async recordAssetAnalysis(
    userId: string,
    assetId: string,
    sourceSha256: string,
    analysis: ImageAnalysis,
    durationMs = 0,
    status: 'success' | 'confirmed' = 'success',
  ): Promise<void> {
    if (!sourceSha256) return;
    try {
      const hash: string = this.validateHash(sourceSha256);
      const [existing] = await this.db.select({ id: garmentAiJob.id })
        .from(garmentAiJob)
        .where(and(
          eq(garmentAiJob.sourceSha256, hash),
          eq(garmentAiJob.capabilityId, 'garment-image-tags'),
          eq(garmentAiJob.promptVersion, IMAGE_ANALYSIS_PROMPT_VERSION),
          inArray(garmentAiJob.status, ['success', 'confirmed']),
          isNull(garmentAiJob.assetId),
        ))
        .orderBy(desc(garmentAiJob.createdAt))
        .limit(1);
      if (existing) {
        await this.db.update(garmentAiJob).set({
          assetId,
          updatedAt: new Date(),
          updatedBy: userId,
        }).where(eq(garmentAiJob.id, existing.id));
        return;
      }
      await this.db.insert(garmentAiJob).values({
        assetId,
        sourceSha256: hash,
        capabilityId: 'garment-image-tags',
        promptVersion: IMAGE_ANALYSIS_PROMPT_VERSION,
        status,
        analysisJson: JSON.stringify(normalizeImageAnalysis(analysis)),
        errorMessage: '',
        durationMs: Math.max(0, Math.round(durationMs)),
        createdBy: userId,
        updatedBy: userId,
      });
    } catch (error) {
      this.logger.error(
        '图片资料已保存，但 AI 任务记录写入失败',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async confirmAssetAnalysis(
    userId: string,
    assetId: string,
    sourceSha256: string,
    analysis: ImageAnalysis,
  ): Promise<void> {
    const normalized: ImageAnalysis = normalizeImageAnalysis(analysis);
    const [existing] = await this.db.select({ id: garmentAiJob.id })
      .from(garmentAiJob)
      .where(eq(garmentAiJob.assetId, assetId))
      .orderBy(desc(garmentAiJob.createdAt))
      .limit(1);
    if (existing) {
      await this.db.update(garmentAiJob).set({
        status: 'confirmed',
        analysisJson: JSON.stringify(normalized),
        updatedAt: new Date(),
        updatedBy: userId,
      }).where(eq(garmentAiJob.id, existing.id));
      return;
    }
    if (sourceSha256) {
      await this.recordAssetAnalysis(
        userId,
        assetId,
        sourceSha256,
        normalized,
        0,
        'confirmed',
      );
    }
  }

  async ignoreAssetAnalysis(userId: string, assetId: string): Promise<void> {
    const [existing] = await this.db.select({ id: garmentAiJob.id })
      .from(garmentAiJob)
      .where(eq(garmentAiJob.assetId, assetId))
      .orderBy(desc(garmentAiJob.createdAt))
      .limit(1);
    if (!existing) return;
    await this.db.update(garmentAiJob).set({
      status: 'ignored',
      updatedAt: new Date(),
      updatedBy: userId,
    }).where(eq(garmentAiJob.id, existing.id));
  }
}
