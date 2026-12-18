import { z } from 'zod';
import {
  DESKTOP_CODE_REGEX,
  FOLDER_MARKER_NAME,
  SETTINGS_FILE_NAME,
  normalizeDesktopCode,
} from './constants';

export class StorageApiError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'StorageApiError';
    this.status = status;
  }
}

export const desktopCodeSchema = z
  .string({ message: 'Masaüstü kodu metin olmalıdır.' })
  .trim()
  .min(3, 'Masaüstü kodu en az 3 karakter uzunluğunda olmalıdır.')
  .max(20, 'Masaüstü kodu en fazla 20 karakter uzunluğunda olabilir.')
  .transform((val) => normalizeDesktopCode(val))
  .refine(
    (val) => DESKTOP_CODE_REGEX.test(val),
    'Masaüstü kodu yalnızca İngilizce harfler (a-z) ve rakamlardan (0-9) oluşmalıdır.'
  );

export const themeSchema = z.enum(['dark', 'light'], {
  message: 'Tema değeri yalnızca "dark" veya "light" olabilir.',
});

export const wallpaperSchema = z.enum(
  ['kuvarz-night', 'aurora-borealis', 'sunlit-prism', 'geo-slate'],
  { message: 'Geçersiz duvar kâğıdı seçimi.' }
);

export const settingsPayloadSchema = z.object({
  code: desktopCodeSchema,
  theme: themeSchema,
  wallpaper: wallpaperSchema,
});

const FORBIDDEN_CHARS_REGEX = /[\x00-\x1f\x7f\\<>:"|?*]/;

export function validateRelativeSegment(segment: string, kind: 'file' | 'folder'): string {
  const trimmed = segment.trim();
  if (!trimmed) {
    throw new StorageApiError(
      kind === 'folder' ? 'Klasör adı boş olamaz.' : 'Dosya adı boş olamaz.',
      400
    );
  }
  if (trimmed.length > 100) {
    throw new StorageApiError('Ad en fazla 100 karakter olabilir.', 400);
  }
  if (trimmed === '.' || trimmed === '..' || trimmed.includes('..')) {
    throw new StorageApiError('Geçersiz dosya veya klasör yolu algılandı.', 400);
  }
  if (trimmed.startsWith('.')) {
    throw new StorageApiError('Nokta ile başlayan sistem adları kullanılamaz.', 400);
  }
  if (
    trimmed === FOLDER_MARKER_NAME ||
    trimmed === SETTINGS_FILE_NAME ||
    trimmed.includes('/') ||
    FORBIDDEN_CHARS_REGEX.test(trimmed)
  ) {
    throw new StorageApiError(
      'Dosya veya klasör adı geçersiz karakterler içeriyor.',
      400
    );
  }
  return trimmed;
}

export function validateFolderPath(rawPath: string | null | undefined): string {
  if (!rawPath || !rawPath.trim()) {
    return '';
  }
  const raw = rawPath.trim();
  if (raw.includes('\\') || raw.includes('\0') || raw.startsWith('/')) {
    throw new StorageApiError('Geçersiz klasör yolu.', 400);
  }
  const stripped = raw.replace(/\/+$/, '');
  if (!stripped) return '';
  const parts = stripped.split('/');
  const cleanParts = parts.map((part) => validateRelativeSegment(part, 'folder'));
  return cleanParts.join('/');
}

export function validateFilePath(rawPath: string): string {
  const raw = rawPath.trim();
  if (!raw || raw.includes('\\') || raw.includes('\0') || raw.startsWith('/') || raw.endsWith('/')) {
    throw new StorageApiError('Geçersiz dosya yolu.', 400);
  }
  const parts = raw.split('/');
  const cleanParts = parts.map((part, idx) =>
    validateRelativeSegment(part, idx === parts.length - 1 ? 'file' : 'folder')
  );
  return cleanParts.join('/');
}

export function buildScopedBlobPath(normalizedCode: string, relativePath: string): string {
  const cleanCode = desktopCodeSchema.parse(normalizedCode);
  const cleanRel = relativePath.replace(/^\/+/, '');
  if (!cleanRel || cleanRel.includes('..') || cleanRel.includes('\\')) {
    throw new StorageApiError('Yetkisiz veya geçersiz yol erişimi.', 403);
  }
  const fullPath = `${cleanCode}/${cleanRel}`;
  if (!fullPath.startsWith(`${cleanCode}/`)) {
    throw new StorageApiError('Masaüstü kapsamı dışında erişim engellendi.', 403);
  }
  return fullPath;
}

export function stripDesktopPrefix(normalizedCode: string, blobPathname: string): string {
  const prefix = `${normalizedCode}/`;
  if (!blobPathname.startsWith(prefix)) {
    throw new StorageApiError('Masaüstü kapsamı dışında veri tespit edildi.', 403);
  }
  return blobPathname.slice(prefix.length);
}
