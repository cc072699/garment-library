import { Inject, Injectable, Logger } from '@nestjs/common';
import { FileService } from '@lark-apaas/fullstack-nestjs-core';

const DEFAULT_EXPIRES_IN_SECONDS = 3600;
const MAX_CACHE_ENTRIES = 500;
const RETRY_DELAYS_MS = [180, 520];
const MAX_CONCURRENT_SIGNINGS = 6;
const FAILURE_CACHE_MS = 30_000;

type CachedUrl = {
  url: string;
  expiresAt: number;
};

@Injectable()
export class AssetUrlService {
  private readonly logger = new Logger(AssetUrlService.name);
  private readonly cache = new Map<string, CachedUrl>();
  private readonly pending = new Map<string, Promise<string>>();
  private readonly failureCache = new Map<string, number>();
  private activeSignings = 0;
  private readonly waitingForSlot: Array<() => void> = [];
  private failureCount = 0;
  private lastFailureAt: number | null = null;

  constructor(@Inject(FileService) private readonly files: FileService) {}

  async resolve(
    bucketId: string,
    filePath: string,
    expiresIn: number = DEFAULT_EXPIRES_IN_SECONDS,
  ): Promise<string | null> {
    if (!bucketId || !filePath) return null;

    const key = `${bucketId}\0${filePath}\0${expiresIn}`;
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.url;
    if (cached) this.cache.delete(key);

    const failedUntil = this.failureCache.get(key);
    if (failedUntil && failedUntil > Date.now()) return null;
    if (failedUntil) this.failureCache.delete(key);

    const existing = this.pending.get(key);
    if (existing) return existing;

    const request = this.withSigningSlot(() =>
      this.createWithRetry(bucketId, filePath, expiresIn),
    )
      .then((url) => {
        this.failureCache.delete(key);
        this.cache.set(key, {
          url,
          expiresAt: Date.now() + this.cacheLifetimeMs(expiresIn),
        });
        this.pruneCache();
        return url;
      })
      .catch((error: unknown) => {
        this.failureCount += 1;
        this.lastFailureAt = Date.now();
        this.failureCache.set(key, Date.now() + FAILURE_CACHE_MS);
        this.pruneCache();
        throw error;
      })
      .finally(() => {
        this.pending.delete(key);
      });

    this.pending.set(key, request);
    return request;
  }

  health(): { failures: number; lastFailureAt: string | null } {
    return {
      failures: this.failureCount,
      lastFailureAt: this.lastFailureAt
        ? new Date(this.lastFailureAt).toISOString()
        : null,
    };
  }

  private async withSigningSlot<T>(task: () => Promise<T>): Promise<T> {
    if (this.activeSignings >= MAX_CONCURRENT_SIGNINGS) {
      await new Promise<void>((resolve) => this.waitingForSlot.push(resolve));
    } else {
      this.activeSignings += 1;
    }
    try {
      return await task();
    } finally {
      const next = this.waitingForSlot.shift();
      if (next) next();
      else this.activeSignings -= 1;
    }
  }

  private async createWithRetry(
    bucketId: string,
    filePath: string,
    expiresIn: number,
  ): Promise<string> {
    let lastError: unknown;
    const attempts = RETRY_DELAYS_MS.length + 1;

    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        const url = await this.files
          .from(bucketId)
          .createSignedUrl(filePath, expiresIn);
        if (url) return url;
        throw new Error('对象存储未返回访问链接');
      } catch (error) {
        lastError = error;
        if (attempt < RETRY_DELAYS_MS.length) {
          await this.sleep(RETRY_DELAYS_MS[attempt]);
        }
      }
    }

    const message =
      lastError instanceof Error ? lastError.message : String(lastError);
    this.logger.warn(
      `附件签名链接重试 ${attempts} 次后仍失败 bucket=${bucketId}: ${message}`,
    );
    throw lastError instanceof Error
      ? lastError
      : new Error(`附件签名链接生成失败: ${message}`);
  }

  private cacheLifetimeMs(expiresIn: number): number {
    const lifetime = Math.max(0, expiresIn * 1000);
    const refreshMargin = Math.min(5 * 60 * 1000, lifetime * 0.1);
    return Math.max(0, lifetime - refreshMargin);
  }

  private pruneCache(): void {
    const now = Date.now();
    for (const [key, value] of this.cache) {
      if (value.expiresAt <= now) this.cache.delete(key);
    }
    while (this.cache.size > MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value as string | undefined;
      if (!oldestKey) break;
      this.cache.delete(oldestKey);
    }
    for (const [key, failedUntil] of this.failureCache) {
      if (failedUntil <= now) this.failureCache.delete(key);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
