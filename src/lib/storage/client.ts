import type {
  CloudFileItem,
  CloudFolderItem,
  DesktopInitResponse,
  DesktopSettings,
  DirectoryListing,
  QuotaInfo,
} from '@/types/os';
import { MAX_DESKTOP_BYTES, MAX_FILE_BYTES, formatBytes } from './constants';

export class ClientApiError extends Error {
  readonly status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ClientApiError';
    this.status = status;
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    throw new ClientApiError(
      `Sunucudan geçersiz yanıt alındı (HTTP ${res.status}).`,
      res.status
    );
  }

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `İşlem başarısız oldu (HTTP ${res.status}).`;
    throw new ClientApiError(errMsg, res.status);
  }

  return data as T;
}

async function safeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new ClientApiError(
      'İnternet bağlantısı yok. Lütfen ağ bağlantınızı kontrol edip tekrar deneyin.',
      0
    );
  }
  try {
    return await fetch(input, init);
  } catch {
    throw new ClientApiError(
      'Sunucuya bağlanılamadı. Ağ bağlantınız kesilmiş veya sunucu yanıt vermiyor olabilir.',
      0
    );
  }
}

export async function initDesktopApi(code: string): Promise<DesktopInitResponse> {
  const res = await safeFetch('/api/desktop/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  return parseJsonResponse<DesktopInitResponse>(res);
}

export async function listDirectoryApi(
  code: string,
  path: string
): Promise<DirectoryListing & { ok: true }> {
  const params = new URLSearchParams({ code, path });
  const res = await safeFetch(`/api/desktop/files?${params.toString()}`, {
    cache: 'no-store',
  });
  return parseJsonResponse<DirectoryListing & { ok: true }>(res);
}

export async function uploadFilesApi(
  code: string,
  folderPath: string,
  files: File[],
  currentUsedBytes?: number
): Promise<{ uploaded: CloudFileItem[]; quota: QuotaInfo }> {
  if (files.length === 0) {
    throw new ClientApiError('Yüklenecek en az bir dosya seçin.', 400);
  }

  let totalNewBytes = 0;
  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) {
      throw new ClientApiError(
        `"${file.name}" (${formatBytes(file.size)}) dosya başına maksimum 3 MB sınırını aşıyor.`,
        413
      );
    }
    totalNewBytes += file.size;
  }

  if (
    typeof currentUsedBytes === 'number' &&
    currentUsedBytes + totalNewBytes > MAX_DESKTOP_BYTES
  ) {
    throw new ClientApiError(
      `Seçilen dosyaların toplam boyutu (${formatBytes(totalNewBytes)}) kalan masaüstü kotasını (${formatBytes(Math.max(0, MAX_DESKTOP_BYTES - currentUsedBytes))}) aşıyor. Maksimum kota: 20 MB.`,
      413
    );
  }

  const allUploaded: CloudFileItem[] = [];
  let latestQuota: QuotaInfo = {
    usedBytes: currentUsedBytes ?? 0,
    maxBytes: MAX_DESKTOP_BYTES,
    maxFileBytes: MAX_FILE_BYTES,
  };

  // Upload sequentially per file so Vercel Serverless 4.5 MB payload limit is never exceeded on multi-file selection
  for (const file of files) {
    const formData = new FormData();
    formData.append('code', code);
    formData.append('folderPath', folderPath);
    formData.append('files', file);

    const res = await safeFetch('/api/desktop/files/upload', {
      method: 'POST',
      body: formData,
    });
    const parsed = await parseJsonResponse<{
      ok: true;
      uploaded: CloudFileItem[];
      quota: QuotaInfo;
    }>(res);
    allUploaded.push(...parsed.uploaded);
    latestQuota = parsed.quota;
  }

  return { uploaded: allUploaded, quota: latestQuota };
}

export function getDownloadUrl(code: string, path: string, inline = false): string {
  const params = new URLSearchParams({ code, path });
  if (inline) params.set('inline', '1');
  return `/api/desktop/files/download?${params.toString()}`;
}

export async function downloadFileTextApi(code: string, path: string): Promise<string> {
  const res = await safeFetch(getDownloadUrl(code, path, true), {
    cache: 'no-store',
  });
  if (!res.ok) {
    await parseJsonResponse(res);
  }
  return res.text();
}

export async function downloadFileBytesApi(code: string, path: string): Promise<ArrayBuffer> {
  const res = await safeFetch(getDownloadUrl(code, path, true), {
    cache: 'no-store',
  });
  if (!res.ok) {
    await parseJsonResponse(res);
  }
  return res.arrayBuffer();
}

export async function deleteFileApi(code: string, path: string): Promise<QuotaInfo> {
  const res = await safeFetch('/api/desktop/files', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, path }),
  });
  const parsed = await parseJsonResponse<{ ok: true; quota: QuotaInfo }>(res);
  return parsed.quota;
}

export async function createFolderApi(
  code: string,
  parentPath: string,
  name: string
): Promise<CloudFolderItem> {
  const res = await safeFetch('/api/desktop/folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, parentPath, name }),
  });
  const parsed = await parseJsonResponse<{ ok: true; folder: CloudFolderItem }>(res);
  return parsed.folder;
}

export async function renameFolderApi(
  code: string,
  path: string,
  newName: string
): Promise<CloudFolderItem> {
  const res = await safeFetch('/api/desktop/folders', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, path, newName }),
  });
  const parsed = await parseJsonResponse<{ ok: true; folder: CloudFolderItem }>(res);
  return parsed.folder;
}

export async function deleteFolderApi(code: string, path: string): Promise<QuotaInfo> {
  const res = await safeFetch('/api/desktop/folders', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, path }),
  });
  const parsed = await parseJsonResponse<{ ok: true; quota: QuotaInfo }>(res);
  return parsed.quota;
}

export async function saveSettingsApi(
  code: string,
  settings: DesktopSettings
): Promise<DesktopSettings> {
  const res = await safeFetch('/api/desktop/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code,
      theme: settings.theme,
      wallpaper: settings.wallpaper,
    }),
  });
  const parsed = await parseJsonResponse<{ ok: true; settings: DesktopSettings }>(res);
  return parsed.settings;
}
