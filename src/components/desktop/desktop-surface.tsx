'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Braces,
  File as FileIcon,
  FileStack,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  Palette,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { APP_CATALOG } from '@/lib/app-registry/catalog';
import { AppIconBadge } from '@/lib/app-registry/icons';
import { useOs } from '@/lib/os-context';
import { TASKBAR_HEIGHT, useWindowManager } from '@/lib/window-manager/context';
import { ClientApiError, createFolderApi } from '@/lib/storage/client';
import type { CloudFileItem } from '@/types/os';

function CloudFileGlyph({ file }: { file: CloudFileItem }) {
  switch (file.kind) {
    case 'text':
      return <FileText className="h-7 w-7 text-amber-300" />;
    case 'json':
      return <Braces className="h-7 w-7 text-fuchsia-300" />;
    case 'pdf':
      return <FileStack className="h-7 w-7 text-rose-400" />;
    case 'image':
      return <ImageIcon className="h-7 w-7 text-emerald-300" />;
    default:
      return <FileIcon className="h-7 w-7 text-slate-300" />;
  }
}

export function DesktopSurface() {
  const {
    desktopCode,
    settings,
    desktopFolders,
    desktopFiles,
    isRefreshingDesktop,
    refreshDesktopItems,
    notifyFsChanged,
    openCloudFile,
    openCloudFolder,
  } = useOs();
  const { openApp } = useWindowManager();

  const [selectedIconKey, setSelectedIconKey] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(
    null
  );
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const isDark = settings.theme === 'dark';

  useEffect(() => {
    if (!contextMenu) return;
    const closeOnOutside = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const closeOnEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEsc);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEsc);
    };
  }, [contextMenu]);

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const menuW = 220;
    const menuH = 220;
    const maxX = Math.max(8, window.innerWidth - menuW - 8);
    const maxY = Math.max(8, window.innerHeight - TASKBAR_HEIGHT - menuH - 8);
    setContextMenu({
      x: Math.min(e.clientX, maxX),
      y: Math.min(e.clientY, maxY),
    });
  };

  const handleCreateDesktopFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!desktopCode) return;
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      toast.error('Lütfen geçerli bir klasör adı girin.');
      return;
    }
    setCreatingFolder(true);
    try {
      await createFolderApi(desktopCode, 'Masaüstü', trimmed);
      toast.success(`"${trimmed}" klasörü Masaüstü'ne eklendi.`);
      setNewFolderOpen(false);
      setNewFolderName('');
      notifyFsChanged();
    } catch (err) {
      const msg =
        err instanceof ClientApiError ? err.message : 'Klasör oluşturulamadı.';
      toast.error(msg);
    } finally {
      setCreatingFolder(false);
    }
  };

  const desktopIcons = APP_CATALOG.filter((app) => app.id !== 'settings');

  return (
    <main
      data-testid="desktop-surface"
      onContextMenu={handleContextMenu}
      onClick={() => {
        setSelectedIconKey(null);
        setContextMenu(null);
      }}
      style={{ height: `calc(100vh - ${TASKBAR_HEIGHT}px)` }}
      className="relative z-10 w-full overflow-auto p-4 sm:p-5"
    >
      {/* Desktop Icons Grid (vertical column flow like a real OS) */}
      <div className="grid w-fit auto-cols-[92px] grid-flow-col grid-rows-[repeat(auto-fill,minmax(98px,98px))] gap-2.5 sm:gap-3">
        {desktopIcons.map((app) => {
          const key = `app:${app.id}`;
          const selected = selectedIconKey === key;
          return (
            <button
              key={key}
              type="button"
              data-testid={`desktop-icon-${app.id}`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIconKey(key);
                setContextMenu(null);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                openApp(app.id);
              }}
              title={`${app.name} — Açmak için çift tıklayın`}
              className={`group flex h-[96px] w-[92px] flex-col items-center justify-start gap-1.5 rounded-xl border p-2 text-center transition ${
                selected
                  ? 'border-sky-400/70 bg-sky-500/25 shadow-md backdrop-blur-md'
                  : 'border-transparent hover:border-white/20 hover:bg-white/10'
              }`}
            >
              <div className="transition-transform duration-150 group-hover:scale-105">
                <AppIconBadge appId={app.id} size="lg" />
              </div>
              <span
                className={`line-clamp-2 text-[11px] leading-tight font-medium ${
                  isDark
                    ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                    : 'text-slate-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
                }`}
              >
                {app.shortName}
              </span>
            </button>
          );
        })}

        {/* Cloud Folders inside Masaüstü/ */}
        {desktopFolders.map((folder) => {
          const key = `folder:${folder.path}`;
          const selected = selectedIconKey === key;
          return (
            <button
              key={key}
              type="button"
              data-testid={`desktop-folder-${folder.name}`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIconKey(key);
                setContextMenu(null);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                openCloudFolder(folder.path);
              }}
              title={`${folder.name} klasörü — Açmak için çift tıklayın`}
              className={`group flex h-[96px] w-[92px] flex-col items-center justify-start gap-1.5 rounded-xl border p-2 text-center transition ${
                selected
                  ? 'border-sky-400/70 bg-sky-500/25 shadow-md backdrop-blur-md'
                  : 'border-transparent hover:border-white/20 hover:bg-white/10'
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/30 bg-amber-500/20 shadow-md backdrop-blur-md transition-transform group-hover:scale-105">
                <Folder className="h-7 w-7 fill-amber-400/70 text-amber-300" />
              </div>
              <span
                className={`line-clamp-2 w-full break-words text-[11px] leading-tight font-medium ${
                  isDark
                    ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                    : 'text-slate-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
                }`}
              >
                {folder.name}
              </span>
            </button>
          );
        })}

        {/* Cloud Files inside Masaüstü/ */}
        {desktopFiles.map((file) => {
          const key = `file:${file.path}`;
          const selected = selectedIconKey === key;
          return (
            <button
              key={key}
              type="button"
              data-testid={`desktop-file-${file.name}`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIconKey(key);
                setContextMenu(null);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                openCloudFile(file);
              }}
              title={`${file.name} — Açmak için çift tıklayın`}
              className={`group flex h-[96px] w-[92px] flex-col items-center justify-start gap-1.5 rounded-xl border p-2 text-center transition ${
                selected
                  ? 'border-sky-400/70 bg-sky-500/25 shadow-md backdrop-blur-md'
                  : 'border-transparent hover:border-white/20 hover:bg-white/10'
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-slate-900/50 shadow-md backdrop-blur-md transition-transform group-hover:scale-105">
                <CloudFileGlyph file={file} />
              </div>
              <span
                className={`line-clamp-2 w-full break-words text-[11px] leading-tight font-medium ${
                  isDark
                    ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                    : 'text-slate-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
                }`}
              >
                {file.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Desktop Context Menu */}
      {contextMenu && (
        <div
          ref={menuRef}
          data-testid="desktop-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
          className={`fixed z-[8500] w-56 overflow-hidden rounded-2xl border p-1.5 shadow-2xl backdrop-blur-2xl ${
            isDark
              ? 'border-white/15 bg-slate-900/92 text-slate-100'
              : 'border-slate-300 bg-white/92 text-slate-900'
          }`}
        >
          <button
            type="button"
            data-testid="ctx-new-folder"
            onClick={() => {
              setContextMenu(null);
              setNewFolderOpen(true);
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
            }`}
          >
            <FolderPlus className="h-4 w-4 text-amber-400" />
            <span>Yeni Klasör Oluştur</span>
          </button>

          <button
            type="button"
            data-testid="ctx-refresh"
            onClick={() => {
              setContextMenu(null);
              void refreshDesktopItems();
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
            }`}
          >
            <RefreshCw
              className={`h-4 w-4 text-sky-400 ${
                isRefreshingDesktop ? 'animate-spin' : ''
              }`}
            />
            <span>Masaüstünü Yenile</span>
          </button>

          <button
            type="button"
            data-testid="ctx-open-explorer"
            onClick={() => {
              setContextMenu(null);
              openApp('file-explorer', { initialPath: 'Masaüstü', nonce: Date.now() });
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
            }`}
          >
            <FolderOpen className="h-4 w-4 text-indigo-400" />
            <span>Dosya Gezginini Aç</span>
          </button>

          <div
            className={`my-1 h-px ${
              isDark ? 'bg-white/10' : 'bg-slate-200'
            }`}
          />

          <button
            type="button"
            data-testid="ctx-open-settings"
            onClick={() => {
              setContextMenu(null);
              openApp('settings');
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
            }`}
          >
            <Palette className="h-4 w-4 text-emerald-400" />
            <span>Duvar Kâğıdı ve Tema</span>
          </button>

          <button
            type="button"
            data-testid="ctx-open-task-manager"
            onClick={() => {
              setContextMenu(null);
              openApp('task-manager');
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
            }`}
          >
            <Activity className="h-4 w-4 text-rose-400" />
            <span>Görev Yöneticisi</span>
          </button>
        </div>
      )}

      {/* New Desktop Folder Modal */}
      {newFolderOpen && (
        <div
          className="fixed inset-0 z-[9500] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setNewFolderOpen(false)}
        >
          <form
            onSubmit={handleCreateDesktopFolder}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-2xl border p-5 shadow-2xl ${
              isDark
                ? 'border-white/15 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <h3 className="text-sm font-bold">Masaüstünde Yeni Klasör</h3>
            <p className="mt-1 text-xs text-slate-400">
              Klasör buluttaki <code className="font-mono">Masaüstü/</code> dizinine
              eklenir.
            </p>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Örn: Projelerim"
              autoFocus
              className={`mt-3 w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                isDark
                  ? 'border-white/15 bg-slate-950 text-white focus:border-sky-400'
                  : 'border-slate-300 bg-slate-50 text-slate-900 focus:border-sky-500'
              }`}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={creatingFolder}
                className="rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
              >
                {creatingFolder ? 'Oluşturuluyor...' : 'Oluştur'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
