import type { DesktopSettings, WallpaperId } from '@/types/os';

export const MAX_FILE_BYTES = 3 * 1024 * 1024; // 3 MB
export const MAX_DESKTOP_BYTES = 20 * 1024 * 1024; // 20 MB
export const FOLDER_MARKER_NAME = '.klasor';
export const FOLDER_MARKER_CONTENT = 'kuvarz-folder-marker\n';
export const SETTINGS_FILE_NAME = '.ayarlar.json';

export const DEFAULT_FOLDERS = ['Masaüstü', 'Belgeler', 'Resimler'] as const;

export const WALLPAPERS: ReadonlyArray<{
  id: WallpaperId;
  name: string;
  description: string;
  previewClass: string;
}> = [
  {
    id: 'kuvarz-night',
    name: 'Kuvars Gece',
    description: 'Derin lacivert ve camgöbeği kristal katmanlar',
    previewClass: 'bg-gradient-to-br from-slate-950 via-indigo-950 to-sky-900',
  },
  {
    id: 'aurora-borealis',
    name: 'Kuzey Işıkları',
    description: 'Zümrüt, mor ve gece gökyüzü gradyanı',
    previewClass: 'bg-gradient-to-br from-emerald-950 via-slate-900 to-violet-950',
  },
  {
    id: 'sunlit-prism',
    name: 'Gündoğumu Prizması',
    description: 'Sıcak amber, mercan ve gök mavisi yansımalar',
    previewClass: 'bg-gradient-to-br from-sky-200 via-indigo-200 to-amber-100',
  },
  {
    id: 'geo-slate',
    name: 'Buzul Minimal',
    description: 'Temiz gümüş, safir ve geometrik ışık kırılması',
    previewClass: 'bg-gradient-to-br from-slate-200 via-sky-100 to-indigo-200',
  },
];

export const DEFAULT_SETTINGS: DesktopSettings = {
  theme: 'dark',
  wallpaper: 'kuvarz-night',
};

export const DESKTOP_CODE_REGEX = /^[a-z0-9]{3,20}$/;

export function normalizeDesktopCode(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateDesktopCodeClient(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Lütfen bir masaüstü kodu girin.' };
  }
  if (trimmed.length < 3) {
    return {
      valid: false,
      normalized: trimmed.toLowerCase(),
      error: 'Masaüstü kodu en az 3 karakter uzunluğunda olmalıdır.',
    };
  }
  if (trimmed.length > 20) {
    return {
      valid: false,
      normalized: trimmed.toLowerCase(),
      error: 'Masaüstü kodu en fazla 20 karakter uzunluğunda olabilir.',
    };
  }
  const normalized = trimmed.toLowerCase();
  if (!DESKTOP_CODE_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Masaüstü kodu yalnızca İngilizce harfler (a-z) ve rakamlardan (0-9) oluşmalıdır.',
    };
  }
  return { valid: true, normalized };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function classifyFileKind(fileName: string): 'text' | 'pdf' | 'image' | 'json' | 'other' {
  const ext = getFileExtension(fileName);
  if (['txt', 'md', 'log', 'csv'].includes(ext)) return 'text';
  if (ext === 'json') return 'json';
  if (ext === 'pdf') return 'pdf';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext)) return 'image';
  return 'other';
}

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx <= 0 || idx === fileName.length - 1) return '';
  return fileName.slice(idx + 1).toLowerCase();
}

export function sanitizeFileName(rawName: string): string {
  const cleaned = rawName
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/[\\/]/g, '_')
    .trim();
  return cleaned;
}

export const WELCOME_FILE_CONTENT = `KUVARZ OS — Bulut Masaüstünüze Hoş Geldiniz!

Bu dosya, masaüstünüz ilk kez oluşturulduğunda otomatik olarak Belgeler klasörüne eklenmiştir.

Öne çıkan özellikler:
- Dosya Gezgini ile klasör oluşturabilir, yeniden adlandırabilir, silebilir ve dosya yükleyebilirsiniz.
- Not Defteri ile bu dosyayı düzenleyebilir veya yeni metin belgeleri oluşturabilirsiniz.
- PDF Birleştir / Böl ile tarayıcıda PDF dosyalarını birleştirebilir veya sayfa aralığına göre bölebilirsiniz.
- Resim Boyutlandırıcı, Hesap Makinesi, QR Kod Üretici ve JSON Biçimlendirici uygulamalarını Başlat menüsünden veya masaüstünden açabilirsiniz.
- Aynı masaüstü kodunu farklı bir tarayıcıdan girerek tüm dosyalarınıza, temanıza ve duvar kâğıdınıza erişebilirsiniz.

İyi çalışmalar dileriz!
`;
