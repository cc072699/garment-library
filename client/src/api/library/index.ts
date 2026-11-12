import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';
import { logger } from '@lark-apaas/client-toolkit/logger';
import { getDataloom } from '@lark-apaas/client-toolkit/dataloom';
import { capabilityClient } from '@lark-apaas/client-toolkit';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AiReviewInput, AssetBatchInput, AssetBatchResult, WorkspaceOverview,
  LibrarySettings, CollectionInput, ActivityList, ActivityQuery, BatchInput,
  BatchResult, AssetEditInput, ErpImportInput, ErpImportResult, LibraryFacets,
  AssetDeleteResult, AssetInput, DiscardUploadsResult, GarmentAsset, GarmentStyle,
  ImageAnalysis, LibraryConfig, DxfPreview, LibraryList,
  ImageAnalysisInput, ImageAnalysisResponse, LibraryQuery, LibraryStats,
  StyleDetail, StyleDeleteResult, BatchDeleteResult, StyleInput,
} from '@shared/api.interface';
import { normalizeImageAnalysis } from '@shared/image-analysis';

async function request<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, data?: unknown, params?: object): Promise<T> {
  try {
    const timeout: number =
      url.endsWith('/import') ||
      url.endsWith('/assets/batch') ||
      url.endsWith('/batch-delete') ||
      url.endsWith('/uploads/discard')
        ? 120000
        : 20000;
    const response = await axiosForBackend<T>({
      method, url, data, params, timeout,
    });
    if (response.status === 403) throw new Error('当前账号没有操作权限');
    return response.data;
  } catch (error) {
    if (typeof error === 'object' && error && 'response' in error) {
      const response: unknown = error.response;
      if (typeof response === 'object' && response && 'status' in response && response.status===403) {
        const denied = new Error('当前账号没有操作权限');
        Reflect.set(denied, 'cause', error);
        throw denied;
      }
    }
    logger.error('服装资料库请求失败', error);
    throw error;
  }
}

const root = '/api/library';
export const useLibrary = (query: LibraryQuery, enabled = true) => useQuery({
  enabled, queryKey: ['library', 'styles', query], placeholderData: keepPreviousData,
  retry: 1, staleTime: 15_000,
  queryFn: () => request<LibraryList>('GET', `${root}/styles`, undefined, query),
});
export const useOverview = () => useQuery({queryKey:['library','overview'],retry:1,staleTime:30_000,queryFn:()=>request<WorkspaceOverview>('GET',`${root}/overview`)});
export const useActivities = (query:ActivityQuery) => useQuery({queryKey:['library','activities',query],retry:1,staleTime:15_000,queryFn:()=>request<ActivityList>('GET',`${root}/activities`,undefined,query)});
export const useFacets = () => useQuery({ queryKey: ['library', 'facets'], retry: 1, staleTime: 30_000, queryFn: () => request<LibraryFacets>('GET', `${root}/facets`) });

export const useStats = () => useQuery({
  retry: 1, staleTime: 30_000,
  queryKey: ['library', 'stats'], queryFn: () => request<LibraryStats>('GET', `${root}/stats`),
});
export const useStyle = (id: string | undefined) => useQuery({
  retry: 1, staleTime: 15_000,
  queryKey: ['library', 'detail', id], enabled: !!id,
  queryFn: () => request<StyleDetail>('GET', `${root}/styles/${id}`),
});
export const usePrjPreview = (
  styleId: string,
  assetId: string,
  enabled: boolean,
) => useQuery({
  retry: false,
  queryKey: ['library', 'prj-preview', styleId, assetId],
  enabled: enabled && !!styleId && !!assetId,
  staleTime: Number.POSITIVE_INFINITY,
  queryFn: () => request<DxfPreview>(
    'GET',
    `${root}/styles/${styleId}/assets/${assetId}/prj-preview`,
  ),
});

export function useStyleMutations() {
  const cache = useQueryClient();
  const refresh = () => cache.invalidateQueries({ queryKey: ['library'] });
  const create = useMutation({
    mutationFn: (body: StyleInput) => request<GarmentStyle>('POST', `${root}/styles`, body),
    retry: false, onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: StyleInput }) => request<GarmentStyle>('PUT', `${root}/styles/${id}`, body),
    retry: false, onSuccess: refresh,
  });
  const attach = useMutation({
    mutationFn: ({ id, body }: { id: string; body: AssetInput }) => request<GarmentAsset>('POST', `${root}/styles/${id}/assets`, body),
    retry: false, onSuccess: refresh,
  });
  const attachBatch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: AssetBatchInput }) =>
      request<AssetBatchResult>('POST', `${root}/styles/${id}/assets/batch`, body),
    retry: false,
    onSuccess: refresh,
  });
  const cover = useMutation({
    mutationFn: ({ id, assetId }: { id: string; assetId: string }) => request<{ success: boolean }>('PATCH', `${root}/styles/${id}/cover`, { assetId }),
    retry: false, onSuccess: refresh,
  });
  const editAsset = useMutation({
    mutationFn: ({ id, assetId, body }: { id: string; assetId: string; body: AssetEditInput }) => request<GarmentAsset>('PUT', `${root}/styles/${id}/assets/${assetId}`, body),
    retry: false, onSuccess: refresh,
  });
  const deleteAsset = useMutation({
    mutationFn: ({ id, assetId }: { id: string; assetId: string }) =>
      request<AssetDeleteResult>('DELETE', `${root}/styles/${id}/assets/${assetId}`),
    retry: false,
    onSuccess: refresh,
  });
  const deleteStyle = useMutation({
    mutationFn: (id: string) =>
      request<StyleDeleteResult>('DELETE', `${root}/styles/${id}`),
    retry: false,
    onSuccess: (_result, id) => {
      cache.removeQueries({ queryKey: ['library', 'detail', id] });
      refresh();
    },
  });
  const deleteStyles = useMutation({
    mutationFn: (ids: string[]) =>
      request<BatchDeleteResult>('POST', `${root}/batch-delete`, { ids }),
    retry: false,
    onSuccess: (_result, ids) => {
      for (const id of ids) {
        cache.removeQueries({ queryKey: ['library', 'detail', id] });
      }
      refresh();
    },
  });
  const reviewAi = useMutation({
    mutationFn: ({
      id,
      assetId,
      body,
    }: {
      id: string;
      assetId: string;
      body: AiReviewInput;
    }) => request<GarmentAsset>(
      'PUT',
      `${root}/styles/${id}/assets/${assetId}/ai-review`,
      body,
    ),
    retry: false,
    onSuccess: refresh,
  });
  const importErp = useMutation({ mutationFn: (body: ErpImportInput) => request<ErpImportResult>('POST', `${root}/import`, body), retry: false, onSuccess: refresh });
  const settings=useMutation({mutationFn:(body:LibrarySettings)=>request<LibrarySettings>('PUT',`${root}/settings`,body),retry:false,onSuccess:refresh});
  const collection=useMutation({mutationFn:({id,body}:{id?:string;body:CollectionInput})=>request<{id:string}>(id?'PUT':'POST',id?`${root}/collections/${id}`:`${root}/collections`,body),retry:false,onSuccess:refresh});
  const batch=useMutation({mutationFn:(body:BatchInput)=>request<BatchResult>('POST',`${root}/batch`,body),retry:false,onSuccess:refresh});
  return {
    create, update, attach, attachBatch, cover, editAsset, deleteAsset, deleteStyle, deleteStyles, reviewAi, importErp,
    settings, collection, batch,
  };
}

export async function fileSha256(file: File): Promise<string> {
  const bytes: ArrayBuffer = await file.arrayBuffer();
  const hash: ArrayBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)]
    .map((value: number) => value.toString(16).padStart(2, '0'))
    .join('');
}

export async function discardUploads(
  filePaths: string[],
): Promise<DiscardUploadsResult> {
  return request<DiscardUploadsResult>('POST', `${root}/uploads/discard`, {
    filePaths,
  });
}

export async function saveImageAnalysis(
  input: ImageAnalysisInput,
): Promise<ImageAnalysisResponse> {
  return request<ImageAnalysisResponse>('POST', `${root}/ai-analysis`, input);
}

export async function analyzeImage(
  file: File,
): Promise<ImageAnalysisResponse> {
  const sourceSha256: string = await fileSha256(file);
  const cached = await loadCachedImageAnalysis(sourceSha256);
  if (cached) return cached;
  return analyzeAndSaveImage(file, sourceSha256);
}

export async function loadCachedImageAnalysis(
  sourceSha256: string,
): Promise<ImageAnalysisResponse | null> {
  if (!/^[a-f0-9]{64}$/iu.test(sourceSha256)) return null;
  const cached = await request<ImageAnalysisResponse | null>(
    'GET',
    `${root}/ai-analysis/${sourceSha256}`,
  );
  return cached ? { ...cached, cached: true } : null;
}

async function analyzeAndSaveImage(
  file: File,
  sourceSha256: string,
): Promise<ImageAnalysisResponse> {
  const startedAt: number = performance.now();
  try {
    const output: unknown = await capabilityClient
      .load('garment-image-tags')
      .call('imageToJson', { images: [file] });
    if (!output || typeof output !== 'object') {
      throw new Error('图片识别未返回有效内容，请重试');
    }
    const read = (key: string): string =>
      key in output && typeof Reflect.get(output, key) === 'string'
        ? String(Reflect.get(output, key))
        : '';
    const analysis: ImageAnalysis = normalizeImageAnalysis({
      name: read('name'), garmentType: read('garmentType'), silhouette: read('silhouette'),
      seasonSuggestion: read('seasonSuggestion'), materialAppearance: read('materialAppearance'),
      uncertainties: read('uncertainties'),
      category: read('category'),
      gender: read('gender'),
      tags: read('tags'),
      color: read('color'),
      description: read('description'),
    });
    return await saveImageAnalysis({
      sourceSha256,
      analysis,
      durationMs: Math.round(performance.now() - startedAt),
      status: 'success',
    });
  } catch (error) {
    logger.error('服装图片识别失败', error);
    throw error;
  }
}

export async function analyzeRegisteredImage(
  asset: Pick<GarmentAsset, 'name' | 'url' | 'sha256' | 'mimeType'>,
): Promise<ImageAnalysisResponse> {
  if (asset.sha256) {
    const cached = await loadCachedImageAnalysis(asset.sha256);
    if (cached) return cached;
  }
  if (!asset.url) throw new Error('图片链接暂不可用，请刷新页面后重试');
  const response = await fetch(asset.url);
  if (!response.ok) throw new Error('图片读取失败，请刷新页面后重试');
  const blob = await response.blob();
  const file = new File([blob], asset.name, {
    type: blob.type || asset.mimeType || 'application/octet-stream',
  });
  return analyzeImage(file);
}

export function useImageAnalysis() {
  return useMutation({
    retry: false,
    mutationFn: analyzeImage,
  });
}

export function useConfirmImageAnalysis() {
  return useMutation({
    retry: false,
    mutationFn: saveImageAnalysis,
  });
}

export async function prepareUpload(file: File): Promise<Pick<AssetInput, 'bytes' | 'extension' | 'mimeType' | 'filePath' | 'bucketId' | 'sha256' | 'preview' | 'previewError'>> {
  if (file.size>20*1024*1024) throw new Error('单个文件不能超过 20MB');
  const extension: string = file.name.split('.').pop()?.toLowerCase() || '';
  const allowed = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'dxf', 'prj', 'zip', 'ai', 'dst', 'pes', 'plt'];
  if (!allowed.includes(extension)) throw new Error(`暂不支持 .${extension} 文件`);
  const sha256: string = await fileSha256(file);
  const preview: AssetInput['preview'] = null;
  const previewError = '';
  const config: LibraryConfig = await request<LibraryConfig>('GET', `${root}/config`);
  const dataloom = await getDataloom();
  const result = await dataloom.storage.from(config.bucketId).uploadFile(file, {
    filePath: `${config.uploadPrefix}${crypto.randomUUID()}/${file.name}`,
    upsert: false, contentType: file.type || 'application/octet-stream',
  });
  if (result.error || !result.data) throw new Error('文件存储上传失败，请重试');
  return {
    bytes: file.size, extension, mimeType: file.type || 'application/octet-stream',
    filePath: result.data.file_path, bucketId: result.data.bucket_id, sha256, preview, previewError,
  };
}
