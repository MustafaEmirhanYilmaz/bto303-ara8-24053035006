'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import type {
  CloudFileItem,
  CloudFolderItem,
  DesktopSettings,
  QuotaInfo,
} from '@/types/os';
import {
  DEFAULT_SETTINGS,
  MAX_DESKTOP_BYTES,
  MAX_FILE_BYTES,
} from '@/lib/storage/constants';
import {
  ClientApiError,
  getDownloadUrl,
  initDesktopApi,
  listDirectoryApi,
  saveSettingsApi,
} from '@/lib/storage/client';
import { useWindowManager } from '@/lib/window-manager/context';

export type OsPhase = 'boot' | 'login' | 'desktop';

const SESSION_CODE_KEY = 'kuvarz_active_desktop_code';

interface OsContextValue {
  phase: OsPhase;
  desktopCode: string | null;
  settings: DesktopSettings;
  desktopFolders: CloudFolderItem[];
  desktopFiles: CloudFileItem[];
  quota: QuotaInfo;
  isRefreshingDesktop: boolean;
  isSavingSettings: boolean;
  isOnline: boolean;
  isFullscreen: boolean;
  startMenuOpen: boolean;
  fsRevision: number;
  setStartMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  finishBoot: () => void;
  enterDesktop: (code: string) => Promise<void>;
  signOutDesktop: () => void;
  refreshDesktopItems: (silent?: boolean) => Promise<void>;
  notifyFsChanged: () => void;
  updateSettings: (next: Partial<DesktopSettings>) => Promise<void>;
  toggleFullscreen: () => Promise<void>;
  openCloudFile: (file: CloudFileItem) => void;
  openCloudFolder: (folderPath: string) => void;
}

const OsContext = createContext<OsContextValue | null>(null);

export function OsProvider({ children }: { children: React.ReactNode }) {
  const { openApp, closeAllWindows } = useWindowManager();

  const [phase, setPhase] = useState<OsPhase>('boot');
  const [desktopCode, setDesktopCode] = useState<string | null>(null);
  const [settings, setSettings] = useState<DesktopSettings>(DEFAULT_SETTINGS);
  const [desktopFolders, setDesktopFolders] = useState<CloudFolderItem[]>([]);
  const [desktopFiles, setDesktopFiles] = useState<CloudFileItem[]>([]);
  const [quota, setQuota] = useState<QuotaInfo>({
    usedBytes: 0,
    maxBytes: MAX_DESKTOP_BYTES,
    maxFileBytes: MAX_FILE_BYTES,
  });
  const [isRefreshingDesktop, setIsRefreshingDesktop] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [startMenuOpen, setStartMenuOpen] = useState<boolean>(false);
  const [fsRevision, setFsRevision] = useState<number>(0);

  const bootTimerHandledRef = useRef(false);

  // Sync online/offline status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success('İnternet bağlantısı yeniden kuruldu.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.warning('Çevrimdışı moda geçildi. Bulut işlemleri bağlantı gerektirir.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync Fullscreen API state (handles ESC exit accurately)
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    handleFullscreenChange();
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const applyInitPayload = useCallback(
    (payload: Awaited<ReturnType<typeof initDesktopApi>>) => {
      setDesktopCode(payload.code);
      setSettings(payload.settings);
      setDesktopFolders(payload.desktopItems.folders);
      setDesktopFiles(payload.desktopItems.files);
      setQuota(payload.quota);
      setPhase('desktop');
      setStartMenuOpen(false);
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(SESSION_CODE_KEY, payload.code);
      }
    },
    []
  );

  const enterDesktop = useCallback(
    async (code: string) => {
      const payload = await initDesktopApi(code);
      closeAllWindows();
      applyInitPayload(payload);
      if (payload.created) {
        toast.success(
          `"${payload.code}" masaüstü oluşturuldu! Başlangıç klasörleri hazır.`
        );
      } else {
        toast.success(`"${payload.code}" masaüstüne bağlanıldı.`);
      }
    },
    [applyInitPayload, closeAllWindows]
  );

  const finishBoot = useCallback(() => {
    if (bootTimerHandledRef.current) return;
    bootTimerHandledRef.current = true;

    const savedCode =
      typeof window !== 'undefined'
        ? window.sessionStorage.getItem(SESSION_CODE_KEY)
        : null;

    if (!savedCode) {
      setPhase('login');
      return;
    }

    initDesktopApi(savedCode)
      .then((payload) => {
        applyInitPayload(payload);
      })
      .catch(() => {
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem(SESSION_CODE_KEY);
        }
        setPhase('login');
      });
  }, [applyInitPayload]);

  const signOutDesktop = useCallback(() => {
    closeAllWindows();
    setStartMenuOpen(false);
    setDesktopCode(null);
    setDesktopFolders([]);
    setDesktopFiles([]);
    setSettings(DEFAULT_SETTINGS);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(SESSION_CODE_KEY);
    }
    setPhase('login');
  }, [closeAllWindows]);

  const refreshDesktopItems = useCallback(
    async (silent = false) => {
      if (!desktopCode) return;
      if (!silent) setIsRefreshingDesktop(true);
      try {
        const listing = await listDirectoryApi(desktopCode, 'Masaüstü');
        setDesktopFolders(listing.folders);
        setDesktopFiles(listing.files);
        setQuota(listing.quota);
      } catch (err) {
        const msg =
          err instanceof ClientApiError
            ? err.message
            : 'Masaüstü öğeleri yenilenemedi.';
        toast.error(msg);
      } finally {
        if (!silent) setIsRefreshingDesktop(false);
      }
    },
    [desktopCode]
  );

  const notifyFsChanged = useCallback(() => {
    setFsRevision((prev) => prev + 1);
    void refreshDesktopItems(true);
  }, [refreshDesktopItems]);

  const updateSettings = useCallback(
    async (partial: Partial<DesktopSettings>) => {
      if (!desktopCode) return;
      const previous = settings;
      const optimistic: DesktopSettings = {
        ...settings,
        ...partial,
      };
      setSettings(optimistic);
      setIsSavingSettings(true);
      try {
        const saved = await saveSettingsApi(desktopCode, optimistic);
        setSettings(saved);
        toast.success('Masaüstü ayarları buluta kaydedildi.');
      } catch (err) {
        setSettings(previous);
        const msg =
          err instanceof ClientApiError
            ? err.message
            : 'Ayarlar buluta kaydedilemedi.';
        toast.error(msg);
      } finally {
        setIsSavingSettings(false);
      }
    },
    [desktopCode, settings]
  );

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      toast.error(
        'Tarayıcı tam ekran geçişine izin vermedi veya desteklenmiyor.'
      );
    }
  }, []);

  const openCloudFolder = useCallback(
    (folderPath: string) => {
      openApp(
        'file-explorer',
        { initialPath: folderPath, nonce: Date.now() },
        `Dosya Gezgini — ${folderPath || 'Kök'}`
      );
    },
    [openApp]
  );

  const openCloudFile = useCallback(
    (file: CloudFileItem) => {
      if (!desktopCode) return;
      if (file.kind === 'text') {
        openApp(
          'notepad',
          {
            openFilePath: file.path,
            openFileName: file.name,
            nonce: Date.now(),
          },
          `Not Defteri — ${file.name}`
        );
        return;
      }
      if (file.kind === 'json') {
        openApp(
          'json-formatter',
          {
            openFilePath: file.path,
            openFileName: file.name,
            nonce: Date.now(),
          },
          `JSON Biçimlendirici — ${file.name}`
        );
        return;
      }
      if (file.kind === 'pdf') {
        openApp(
          'pdf-tools',
          {
            openFilePath: file.path,
            openFileName: file.name,
            nonce: Date.now(),
          },
          `PDF Birleştir / Böl — ${file.name}`
        );
        return;
      }
      if (file.kind === 'image') {
        openApp(
          'image-resizer',
          {
            openFilePath: file.path,
            openFileName: file.name,
            nonce: Date.now(),
          },
          `Resim Boyutlandırıcı — ${file.name}`
        );
        return;
      }

      toast.info(`"${file.name}" için doğrudan görüntüleyici yok. Dosya indiriliyor...`, {
        action: {
          label: 'İndir',
          onClick: () => {
            window.open(getDownloadUrl(desktopCode, file.path, false), '_blank');
          },
        },
      });
      const anchor = document.createElement('a');
      anchor.href = getDownloadUrl(desktopCode, file.path, false);
      anchor.download = file.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    },
    [desktopCode, openApp]
  );

  return (
    <OsContext.Provider
      value={{
        phase,
        desktopCode,
        settings,
        desktopFolders,
        desktopFiles,
        quota,
        isRefreshingDesktop,
        isSavingSettings,
        isOnline,
        isFullscreen,
        startMenuOpen,
        fsRevision,
        setStartMenuOpen,
        finishBoot,
        enterDesktop,
        signOutDesktop,
        refreshDesktopItems,
        notifyFsChanged,
        updateSettings,
        toggleFullscreen,
        openCloudFile,
        openCloudFolder,
      }}
    >
      {children}
    </OsContext.Provider>
  );
}

export function useOs() {
  const ctx = useContext(OsContext);
  if (!ctx) {
    throw new Error('useOs must be used within OsProvider');
  }
  return ctx;
}
