export type AppId =
  | 'file-explorer'
  | 'task-manager'
  | 'settings'
  | 'notepad'
  | 'pdf-tools'
  | 'image-resizer'
  | 'calculator'
  | 'qr-generator'
  | 'json-formatter';

export type ThemeMode = 'dark' | 'light';

export type WallpaperId = 'kuvarz-night' | 'aurora-borealis' | 'sunlit-prism' | 'geo-slate';

export interface DesktopSettings {
  theme: ThemeMode;
  wallpaper: WallpaperId;
  updatedAt?: string;
}

export interface WindowLaunchProps {
  initialPath?: string;
  openFilePath?: string;
  openFileName?: string;
  openFileUrl?: string;
  nonce?: number;
}

export interface WindowState {
  id: string;
  appId: AppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  launchProps?: WindowLaunchProps;
  openedAt: number;
}

export interface AppDefinition {
  id: AppId;
  name: string;
  shortName: string;
  description: string;
  category: 'app' | 'system';
  includeInCoreSix: boolean;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  accentGradient: string;
  estimatedLoadLabel: 'Düşük' | 'Orta' | 'Yüksek';
  estimatedLoadMb: number;
}

export interface CloudFileItem {
  name: string;
  path: string; // Relative to desktop root, e.g. "Belgeler/Merhaba.txt"
  size: number;
  uploadedAt: string;
  extension: string;
  kind: 'text' | 'pdf' | 'image' | 'json' | 'other';
}

export interface CloudFolderItem {
  name: string;
  path: string; // Relative to desktop root, e.g. "Belgeler/Ders"
}

export interface QuotaInfo {
  usedBytes: number;
  maxBytes: number;
  maxFileBytes: number;
}

export interface DirectoryListing {
  currentPath: string; // "" for root, or "Belgeler", "Belgeler/Ders"
  folders: CloudFolderItem[];
  files: CloudFileItem[];
  quota: QuotaInfo;
}

export interface DesktopInitResponse {
  ok: true;
  code: string;
  created: boolean;
  settings: DesktopSettings;
  desktopItems: DirectoryListing;
  quota: QuotaInfo;
}
