import {
  copy,
  del,
  get,
  head,
  list,
  put,
  type ListBlobResultBlob,
} from '@vercel/blob';
import type {
  CloudFileItem,
  CloudFolderItem,
  DesktopInitResponse,
  DesktopSettings,
  DirectoryListing,
  QuotaInfo,
} from '@/types/os';
import {
  DEFAULT_FOLDERS,
  DEFAULT_SETTINGS,
  FOLDER_MARKER_CONTENT,
  FOLDER_MARKER_NAME,
  MAX_DESKTOP_BYTES,
  MAX_FILE_BYTES,
  SETTINGS_FILE_NAME,
  WELCOME_FILE_CONTENT,
  classifyFileKind,
  getFileExtension,
} from './constants';
import {
  StorageApiError,
  buildScopedBlobPath,
  settingsPayloadSchema,
  stripDesktopPrefix,
  validateFilePath,
  validateFolderPath,
  validateRelativeSegment,
} from './validation';

type BlobAccess = 'public' | 'private';

let cachedBlobAccess: BlobAccess | null = null;

function getInitialAccess(): BlobAccess {
  if (cachedBlobAccess) return cachedBlobAccess;
  return process.env.BLOB_ACCESS === 'private' ? 'private' : 'public';
}

function assertStorageConfigured(): void {
  const hasToken = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  const hasOidc = Boolean(process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID);
  if (!hasToken && !hasOidc) {
    throw new StorageApiError(
      'Bulut depolama anahtarı (BLOB_READ_WRITE_TOKEN) sunucuda tanımlı değil. Lütfen .env.local veya Vercel ortam değişkenlerini yapılandırın.',
      503
    );
  }
}

function isAccessMismatchError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes('private') ||
    msg.includes('public') ||
    msg.includes('access must be') ||
    msg.includes('access denied')
  );
}

function detectAccessFromBlobs(blobs: ListBlobResultBlob[]): void {
  if (blobs.length === 0) return;
  const sampleUrl = blobs[0].url.toLowerCase();
  if (sampleUrl.includes('.private.blob.vercel-storage.com')) {
    cachedBlobAccess = 'private';
  } else if (sampleUrl.includes('.public.blob.vercel-storage.com')) {
    cachedBlobAccess = 'public';
  }
}

async function withAccessFallback<T>(fn: (access: BlobAccess) => Promise<T>): Promise<T> {
  assertStorageConfigured();
  const primary = getInitialAccess();
  try {
    const result = await fn(primary);
    cachedBlobAccess = primary;
    return result;
  } catch (err) {
    if (isAccessMismatchError(err)) {
      const secondary: BlobAccess = primary === 'public' ? 'private' : 'public';
      const result = await fn(secondary);
      cachedBlobAccess = secondary;
      return result;
    }
    throw mapBlobError(err);
  }
}

function mapBlobError(err: unknown): Error {
  if (err instanceof StorageApiError) return err;
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (msg.includes('not found') || msg.includes('blobnotfounderror')) {
      return new StorageApiError('İstenen dosya veya klasör bulut depolamada bulunamadı.', 404);
    }
    if (msg.includes('rate limit')) {
      return new StorageApiError('Bulut depolama istek sınırı aşıldı. Lütfen biraz sonra tekrar deneyin.', 429);
    }
    if (msg.includes('access') || msg.includes('token') || msg.includes('unauthorized')) {
      return new StorageApiError(
        'Bulut depolama erişimi reddedildi. BLOB_READ_WRITE_TOKEN değerini kontrol edin.',
        503
      );
    }
    return new StorageApiError(`Bulut depolama hatası: ${err.message}`, 502);
  }
  return new StorageApiError('Bilinmeyen bir bulut depolama hatası oluştu.', 502);
}

function isSystemBlob(relativePath: string): boolean {
  const fileName = relativePath.split('/').pop() ?? '';
  return fileName === FOLDER_MARKER_NAME || fileName === SETTINGS_FILE_NAME;
}

async function listAllDesktopBlobs(normalizedCode: string): Promise<ListBlobResultBlob[]> {
  assertStorageConfigured();
  const all: ListBlobResultBlob[] = [];
  let cursor: string | undefined;

  try {
    do {
      const res = await list({
        prefix: `${normalizedCode}/`,
        limit: 1000,
        cursor,
      });
      all.push(...res.blobs);
      cursor = res.hasMore ? res.cursor : undefined;
    } while (cursor);
    detectAccessFromBlobs(all);
    return all;
  } catch (err) {
    throw mapBlobError(err);
  }
}

function computeQuota(normalizedCode: string, blobs: ListBlobResultBlob[]): QuotaInfo {
  let usedBytes = 0;
  for (const blob of blobs) {
    const rel = stripDesktopPrefix(normalizedCode, blob.pathname);
    if (!isSystemBlob(rel)) {
      usedBytes += blob.size;
    }
  }
  return {
    usedBytes,
    maxBytes: MAX_DESKTOP_BYTES,
    maxFileBytes: MAX_FILE_BYTES,
  };
}

function buildDirectoryListing(
  normalizedCode: string,
  blobs: ListBlobResultBlob[],
  folderPath: string
): DirectoryListing {
  const quota = computeQuota(normalizedCode, blobs);
  const prefix = folderPath ? `${folderPath}/` : '';
  const folderSet = new Set<string>();
  const files: CloudFileItem[] = [];

  for (const blob of blobs) {
    const rel = stripDesktopPrefix(normalizedCode, blob.pathname);
    if (!rel.startsWith(prefix)) continue;

    const remainder = rel.slice(prefix.length);
    if (!remainder) continue;

    const slashIdx = remainder.indexOf('/');
    if (slashIdx !== -1) {
      const subFolderName = remainder.slice(0, slashIdx);
      if (subFolderName && !subFolderName.startsWith('.')) {
        folderSet.add(subFolderName);
      }
      continue;
    }

    if (isSystemBlob(rel)) continue;

    files.push({
      name: remainder,
      path: rel,
      size: blob.size,
      uploadedAt: blob.uploadedAt.toISOString(),
      extension: getFileExtension(remainder),
      kind: classifyFileKind(remainder),
    });
  }

  const folders: CloudFolderItem[] = Array.from(folderSet)
    .sort((a, b) => a.localeCompare(b, 'tr'))
    .map((name) => ({
      name,
      path: folderPath ? `${folderPath}/${name}` : name,
    }));

  files.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  return {
    currentPath: folderPath,
    folders,
    files,
    quota,
  };
}

async function readSettingsFromBlobs(
  normalizedCode: string,
  blobs: ListBlobResultBlob[]
): Promise<DesktopSettings> {
  const settingsPath = buildScopedBlobPath(normalizedCode, SETTINGS_FILE_NAME);
  const exists = blobs.some((b) => b.pathname === settingsPath);
  if (!exists) {
    return DEFAULT_SETTINGS;
  }

  try {
    const result = await withAccessFallback((access) =>
      get(settingsPath, { access, useCache: false })
    );
    if (!result || result.statusCode !== 200) {
      return DEFAULT_SETTINGS;
    }
    const text = await new Response(result.stream).text();
    const parsed = JSON.parse(text) as unknown;
    const validated = settingsPayloadSchema.omit({ code: true }).safeParse(parsed);
    if (!validated.success) {
      return DEFAULT_SETTINGS;
    }
    return {
      ...validated.data,
      updatedAt:
        typeof (parsed as { updatedAt?: unknown }).updatedAt === 'string'
          ? (parsed as { updatedAt: string }).updatedAt
          : undefined,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function initializeDesktop(normalizedCode: string): Promise<DesktopInitResponse> {
  const existingBlobs = await listAllDesktopBlobs(normalizedCode);
  let created = false;

  if (existingBlobs.length === 0) {
    created = true;
    await withAccessFallback(async (access) => {
      await Promise.all([
        ...DEFAULT_FOLDERS.map((folder) =>
          put(
            buildScopedBlobPath(normalizedCode, `${folder}/${FOLDER_MARKER_NAME}`),
            FOLDER_MARKER_CONTENT,
            {
              access,
              addRandomSuffix: false,
              allowOverwrite: true,
              contentType: 'text/plain; charset=utf-8',
            }
          )
        ),
        put(buildScopedBlobPath(normalizedCode, 'Belgeler/Merhaba.txt'), WELCOME_FILE_CONTENT, {
          access,
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: 'text/plain; charset=utf-8',
        }),
        put(
          buildScopedBlobPath(normalizedCode, SETTINGS_FILE_NAME),
          JSON.stringify({ ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() }, null, 2),
          {
            access,
            addRandomSuffix: false,
            allowOverwrite: true,
            contentType: 'application/json',
          }
        ),
      ]);
    });
  } else {
    const hasSettings = existingBlobs.some(
      (b) => b.pathname === buildScopedBlobPath(normalizedCode, SETTINGS_FILE_NAME)
    );
    if (!hasSettings) {
      await saveDesktopSettings(normalizedCode, DEFAULT_SETTINGS);
    }
  }

  const freshBlobs = created ? await listAllDesktopBlobs(normalizedCode) : existingBlobs;
  const settings = await readSettingsFromBlobs(normalizedCode, freshBlobs);
  const desktopItems = buildDirectoryListing(normalizedCode, freshBlobs, 'Masaüstü');

  return {
    ok: true,
    code: normalizedCode,
    created,
    settings,
    desktopItems,
    quota: desktopItems.quota,
  };
}

export async function getDirectoryListing(
  normalizedCode: string,
  rawFolderPath?: string | null
): Promise<DirectoryListing> {
  const folderPath = validateFolderPath(rawFolderPath);
  const blobs = await listAllDesktopBlobs(normalizedCode);

  if (folderPath) {
    const folderPrefix = `${normalizedCode}/${folderPath}/`;
    const folderExists = blobs.some((b) => b.pathname.startsWith(folderPrefix));
    if (!folderExists) {
      throw new StorageApiError(`"${folderPath}" klasörü bulunamadı.`, 404);
    }
  }

  return buildDirectoryListing(normalizedCode, blobs, folderPath);
}

export async function uploadFilesToFolder(
  normalizedCode: string,
  rawFolderPath: string | null | undefined,
  files: Array<{ name: string; contentType: string; buffer: Buffer }>
): Promise<{ uploaded: CloudFileItem[]; quota: QuotaInfo }> {
  const folderPath = validateFolderPath(rawFolderPath);
  if (files.length === 0) {
    throw new StorageApiError('Yüklenecek en az bir dosya seçin.', 400);
  }

  const validatedEntries = files.map((file) => {
    const cleanName = validateRelativeSegment(file.name, 'file');
    if (file.buffer.byteLength > MAX_FILE_BYTES) {
      throw new StorageApiError(
        `"${cleanName}" dosyası 3 MB sınırını aşıyor.`,
        413
      );
    }
    const relPath = folderPath ? `${folderPath}/${cleanName}` : cleanName;
    const blobPath = buildScopedBlobPath(normalizedCode, relPath);
    return {
      ...file,
      cleanName,
      relPath,
      blobPath,
    };
  });

  const existingBlobs = await listAllDesktopBlobs(normalizedCode);
  const currentQuota = computeQuota(normalizedCode, existingBlobs);
  const existingSizeByPath = new Map(existingBlobs.map((b) => [b.pathname, b.size]));

  // Account for overwrites of same-path files accurately
  let projectedDelta = 0;
  const seenTargets = new Map<string, number>();
  for (const entry of validatedEntries) {
    const prevSize = seenTargets.has(entry.blobPath)
      ? seenTargets.get(entry.blobPath)!
      : existingSizeByPath.get(entry.blobPath) ?? 0;
    projectedDelta += entry.buffer.byteLength - prevSize;
    seenTargets.set(entry.blobPath, entry.buffer.byteLength);
  }

  if (currentQuota.usedBytes + projectedDelta > MAX_DESKTOP_BYTES) {
    throw new StorageApiError(
      'Masaüstü toplam depolama kotası (20 MB) aşılıyor. Lütfen bazı dosyaları silip tekrar deneyin.',
      413
    );
  }

  // Ensure target folder marker exists if uploading to a folder
  const uploaded: CloudFileItem[] = [];
  await withAccessFallback(async (access) => {
    if (folderPath) {
      const markerPath = buildScopedBlobPath(
        normalizedCode,
        `${folderPath}/${FOLDER_MARKER_NAME}`
      );
      if (!existingSizeByPath.has(markerPath)) {
        await put(markerPath, FOLDER_MARKER_CONTENT, {
          access,
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: 'text/plain; charset=utf-8',
        });
      }
    }

    for (const entry of validatedEntries) {
      const res = await put(entry.blobPath, entry.buffer, {
        access,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: entry.contentType || 'application/octet-stream',
      });
      uploaded.push({
        name: entry.cleanName,
        path: entry.relPath,
        size: entry.buffer.byteLength,
        uploadedAt: new Date().toISOString(),
        extension: getFileExtension(entry.cleanName),
        kind: classifyFileKind(entry.cleanName),
      });
      void res;
    }
  });

  const updatedBlobs = await listAllDesktopBlobs(normalizedCode);
  return {
    uploaded,
    quota: computeQuota(normalizedCode, updatedBlobs),
  };
}

export async function downloadDesktopFile(
  normalizedCode: string,
  rawFilePath: string
): Promise<{
  stream: ReadableStream<Uint8Array>;
  contentType: string;
  size: number;
  fileName: string;
}> {
  const relPath = validateFilePath(rawFilePath);
  const blobPath = buildScopedBlobPath(normalizedCode, relPath);
  const fileName = relPath.split('/').pop() || 'dosya';

  assertStorageConfigured();
  const primary = getInitialAccess();
  let result: Awaited<ReturnType<typeof get>> = null;
  try {
    result = await get(blobPath, { access: primary, useCache: false });
    if (result) {
      cachedBlobAccess = primary;
    }
  } catch (err) {
    if (!isAccessMismatchError(err)) {
      throw mapBlobError(err);
    }
  }

  if (!result) {
    const secondary: BlobAccess = primary === 'public' ? 'private' : 'public';
    try {
      result = await get(blobPath, { access: secondary, useCache: false });
      if (result) {
        cachedBlobAccess = secondary;
      }
    } catch (err) {
      throw mapBlobError(err);
    }
  }

  if (!result || result.statusCode !== 200) {
    throw new StorageApiError('İstenen dosya bulunamadı.', 404);
  }

  return {
    stream: result.stream,
    contentType: result.blob.contentType || 'application/octet-stream',
    size: result.blob.size,
    fileName,
  };
}

export async function deleteDesktopFile(
  normalizedCode: string,
  rawFilePath: string
): Promise<QuotaInfo> {
  const relPath = validateFilePath(rawFilePath);
  const blobPath = buildScopedBlobPath(normalizedCode, relPath);

  assertStorageConfigured();
  try {
    await head(blobPath);
  } catch (err) {
    throw mapBlobError(err);
  }

  try {
    await del(blobPath);
  } catch (err) {
    throw mapBlobError(err);
  }

  const remaining = await listAllDesktopBlobs(normalizedCode);
  return computeQuota(normalizedCode, remaining);
}

export async function createDesktopFolder(
  normalizedCode: string,
  rawParentPath: string | null | undefined,
  rawFolderName: string
): Promise<CloudFolderItem> {
  const parentPath = validateFolderPath(rawParentPath);
  const folderName = validateRelativeSegment(rawFolderName, 'folder');
  const targetFolderPath = parentPath ? `${parentPath}/${folderName}` : folderName;

  const blobs = await listAllDesktopBlobs(normalizedCode);
  const targetPrefix = `${normalizedCode}/${targetFolderPath}/`;
  if (blobs.some((b) => b.pathname.startsWith(targetPrefix))) {
    throw new StorageApiError(`"${folderName}" adlı klasör zaten mevcut.`, 409);
  }

  const markerPath = buildScopedBlobPath(
    normalizedCode,
    `${targetFolderPath}/${FOLDER_MARKER_NAME}`
  );

  await withAccessFallback((access) =>
    put(markerPath, FOLDER_MARKER_CONTENT, {
      access,
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'text/plain; charset=utf-8',
    })
  );

  return {
    name: folderName,
    path: targetFolderPath,
  };
}

export async function renameDesktopFolder(
  normalizedCode: string,
  rawFolderPath: string,
  rawNewName: string
): Promise<CloudFolderItem> {
  const oldFolderPath = validateFolderPath(rawFolderPath);
  if (!oldFolderPath) {
    throw new StorageApiError('Kök klasör yeniden adlandırılamaz.', 400);
  }
  const newName = validateRelativeSegment(rawNewName, 'folder');
  const segments = oldFolderPath.split('/');
  const parentPath = segments.slice(0, -1).join('/');
  const newFolderPath = parentPath ? `${parentPath}/${newName}` : newName;

  if (oldFolderPath === newFolderPath) {
    return { name: newName, path: newFolderPath };
  }

  const blobs = await listAllDesktopBlobs(normalizedCode);
  const oldPrefix = `${normalizedCode}/${oldFolderPath}/`;
  const newPrefix = `${normalizedCode}/${newFolderPath}/`;

  const sourceBlobs = blobs.filter((b) => b.pathname.startsWith(oldPrefix));
  if (sourceBlobs.length === 0) {
    throw new StorageApiError('Yeniden adlandırılacak klasör bulunamadı.', 404);
  }

  if (blobs.some((b) => b.pathname.startsWith(newPrefix))) {
    throw new StorageApiError(`"${newName}" adlı bir klasör zaten var.`, 409);
  }

  const copiedTargets: string[] = [];
  try {
    await withAccessFallback(async (access) => {
      for (const blob of sourceBlobs) {
        const subRel = blob.pathname.slice(oldPrefix.length);
        const targetPathname = buildScopedBlobPath(
          normalizedCode,
          `${newFolderPath}/${subRel}`
        );
        await copy(blob.url, targetPathname, {
          access,
          addRandomSuffix: false,
          allowOverwrite: true,
        });
        copiedTargets.push(targetPathname);
      }
    });

    await del(sourceBlobs.map((b) => b.url));
  } catch (err) {
    // Rollback copied targets if copy/delete failed mid-way
    if (copiedTargets.length > 0 && sourceBlobs.length > copiedTargets.length) {
      await del(copiedTargets).catch(() => undefined);
    }
    throw mapBlobError(err);
  }

  return {
    name: newName,
    path: newFolderPath,
  };
}

export async function deleteDesktopFolder(
  normalizedCode: string,
  rawFolderPath: string
): Promise<QuotaInfo> {
  const folderPath = validateFolderPath(rawFolderPath);
  if (!folderPath) {
    throw new StorageApiError('Kök dizin silinemez.', 400);
  }

  const blobs = await listAllDesktopBlobs(normalizedCode);
  const folderPrefix = `${normalizedCode}/${folderPath}/`;
  const matching = blobs.filter((b) => b.pathname.startsWith(folderPrefix));

  if (matching.length === 0) {
    throw new StorageApiError('Silinecek klasör bulunamadı.', 404);
  }

  try {
    await del(matching.map((b) => b.url));
  } catch (err) {
    throw mapBlobError(err);
  }

  const remaining = blobs.filter((b) => !b.pathname.startsWith(folderPrefix));
  return computeQuota(normalizedCode, remaining);
}

export async function getDesktopSettings(normalizedCode: string): Promise<DesktopSettings> {
  const blobs = await listAllDesktopBlobs(normalizedCode);
  return readSettingsFromBlobs(normalizedCode, blobs);
}

export async function saveDesktopSettings(
  normalizedCode: string,
  settings: DesktopSettings
): Promise<DesktopSettings> {
  const payload: DesktopSettings = {
    theme: settings.theme,
    wallpaper: settings.wallpaper,
    updatedAt: new Date().toISOString(),
  };

  const settingsPath = buildScopedBlobPath(normalizedCode, SETTINGS_FILE_NAME);

  await withAccessFallback((access) =>
    put(settingsPath, JSON.stringify(payload, null, 2), {
      access,
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
    })
  );

  return payload;
}
