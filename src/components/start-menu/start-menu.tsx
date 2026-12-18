'use client';

import React, { useEffect, useRef, useState } from 'react';
import { LogOut, Moon, Search, Sun } from 'lucide-react';
import { APP_CATALOG } from '@/lib/app-registry/catalog';
import { AppIconBadge } from '@/lib/app-registry/icons';
import { useOs } from '@/lib/os-context';
import { TASKBAR_HEIGHT, useWindowManager } from '@/lib/window-manager/context';
import { formatBytes } from '@/lib/storage/constants';

export function StartMenu() {
  const { startMenuOpen } = useOs();
  if (!startMenuOpen) return null;
  return <StartMenuPanel />;
}

function StartMenuPanel() {
  const {
    setStartMenuOpen,
    settings,
    desktopCode,
    quota,
    updateSettings,
    signOutDesktop,
  } = useOs();
  const { openApp } = useWindowManager();
  const [query, setQuery] = useState('');
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-start-trigger="true"]')) return;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setStartMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStartMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [setStartMenuOpen]);

  const isDark = settings.theme === 'dark';
  const normalizedQuery = query.trim().toLocaleLowerCase('tr');

  const filtered = APP_CATALOG.filter((app) => {
    if (!normalizedQuery) return true;
    return (
      app.name.toLocaleLowerCase('tr').includes(normalizedQuery) ||
      app.description.toLocaleLowerCase('tr').includes(normalizedQuery)
    );
  });

  const coreApps = filtered.filter((a) => a.category === 'app');
  const sysApps = filtered.filter((a) => a.category === 'system');
  const quotaPct = Math.min(100, Math.round((quota.usedBytes / quota.maxBytes) * 100));

  return (
    <div
      ref={menuRef}
      data-testid="start-menu"
      style={{ bottom: TASKBAR_HEIGHT + 10 }}
      className={`fixed left-3 z-[9100] flex w-[min(460px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-2xl ${
        isDark
          ? 'border-white/15 bg-slate-900/92 text-slate-100'
          : 'border-slate-300/80 bg-white/92 text-slate-900'
      }`}
    >
      {/* Search Header */}
      <div
        className={`border-b p-3.5 ${
          isDark ? 'border-white/10' : 'border-slate-200/80'
        }`}
      >
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Uygulama veya sistem aracı ara..."
            data-testid="start-menu-search"
            autoFocus
            className={`w-full rounded-xl border py-2 pr-3 pl-9 text-xs outline-none transition ${
              isDark
                ? 'border-white/10 bg-slate-950/70 text-white placeholder-slate-400 focus:border-sky-400'
                : 'border-slate-200 bg-slate-100/80 text-slate-900 placeholder-slate-500 focus:border-sky-500'
            }`}
          />
        </div>
      </div>

      {/* App Grid */}
      <div className="os-scroll max-h-[400px] space-y-4 overflow-y-auto p-3.5">
        {coreApps.length > 0 && (
          <div>
            <p
              className={`mb-2 px-1 text-[11px] font-semibold tracking-wider uppercase ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Uygulamalar
            </p>
            <div className="grid grid-cols-2 gap-2">
              {coreApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  data-testid={`start-app-${app.id}`}
                  onClick={() => {
                    openApp(app.id);
                    setStartMenuOpen(false);
                  }}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                    isDark
                      ? 'border-white/5 bg-white/5 hover:border-sky-400/30 hover:bg-white/10'
                      : 'border-slate-200/80 bg-slate-50/80 hover:border-sky-400/50 hover:bg-sky-50/60'
                  }`}
                >
                  <AppIconBadge appId={app.id} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{app.name}</p>
                    <p
                      className={`truncate text-[10px] ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {app.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {sysApps.length > 0 && (
          <div>
            <p
              className={`mb-2 px-1 text-[11px] font-semibold tracking-wider uppercase ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Sistem Araçları
            </p>
            <div className="grid grid-cols-3 gap-2">
              {sysApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  data-testid={`start-app-${app.id}`}
                  onClick={() => {
                    openApp(app.id);
                    setStartMenuOpen(false);
                  }}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition ${
                    isDark
                      ? 'border-white/5 bg-white/5 hover:border-sky-400/30 hover:bg-white/10'
                      : 'border-slate-200/80 bg-slate-50/80 hover:border-sky-400/50 hover:bg-sky-50/60'
                  }`}
                >
                  <AppIconBadge appId={app.id} size="sm" />
                  <span className="truncate text-[11px] font-medium">
                    {app.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {filtered.length === 0 && (
          <p className="py-6 text-center text-xs text-slate-400">
            Aramanızla eşleşen uygulama bulunamadı.
          </p>
        )}
      </div>

      {/* Footer: Quota + Theme Toggle + Sign out */}
      <div
        className={`flex items-center justify-between gap-3 border-t px-3.5 py-2.5 ${
          isDark
            ? 'border-white/10 bg-slate-950/60'
            : 'border-slate-200 bg-slate-100/80'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="truncate font-semibold">
              Masaüstü: <span className="font-mono text-sky-400">{desktopCode}</span>
            </span>
            <span className="tabular-nums text-slate-400">
              {formatBytes(quota.usedBytes)} / 20 MB
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-500/25">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-500 transition-all"
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            title={isDark ? 'Açık Temaya Geç' : 'Koyu Temaya Geç'}
            data-testid="start-theme-toggle"
            onClick={() =>
              void updateSettings({ theme: isDark ? 'light' : 'dark' })
            }
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              isDark
                ? 'border-white/10 bg-white/5 text-amber-300 hover:bg-white/10'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-200'
            }`}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            title="Masaüstü Değiştir / Çıkış Yap"
            data-testid="start-sign-out"
            onClick={signOutDesktop}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-rose-500/15 px-2.5 text-xs font-medium text-rose-400 transition hover:bg-rose-500 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Çıkış</span>
          </button>
        </div>
      </div>
    </div>
  );
}
