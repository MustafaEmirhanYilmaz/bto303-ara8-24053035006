'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  Maximize,
  Minimize,
  Settings,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useOs } from '@/lib/os-context';
import { TASKBAR_HEIGHT, useWindowManager } from '@/lib/window-manager/context';
import { AppIconBadge } from '@/lib/app-registry/icons';
import { KuvarzLogo } from '@/components/desktop/kuvarz-logo';

export function Taskbar() {
  const {
    settings,
    isOnline,
    isFullscreen,
    startMenuOpen,
    setStartMenuOpen,
    toggleFullscreen,
  } = useOs();
  const { windows, activeWindowId, toggleTaskbarWindow, openApp } =
    useWindowManager();

  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const isDark = settings.theme === 'dark';

  const timeString = now.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const dateString = now.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <footer
      data-testid="taskbar"
      style={{ height: TASKBAR_HEIGHT }}
      className={`fixed inset-x-0 bottom-0 z-[9000] flex items-center justify-between gap-2 border-t px-2.5 backdrop-blur-2xl transition-colors ${
        isDark
          ? 'border-white/12 bg-slate-950/80 text-slate-100'
          : 'border-slate-300/80 bg-white/80 text-slate-900'
      }`}
    >
      {/* Left: Start Button + Open Window Buttons */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <button
          type="button"
          data-testid="start-button"
          data-start-trigger="true"
          onClick={() => setStartMenuOpen((prev) => !prev)}
          className={`flex h-9 shrink-0 items-center gap-2 rounded-xl px-3 text-xs font-semibold transition ${
            startMenuOpen
              ? 'bg-sky-500 text-white shadow-md shadow-sky-500/30'
              : isDark
                ? 'bg-white/10 text-white hover:bg-white/15'
                : 'bg-slate-200/80 text-slate-900 hover:bg-slate-300/80'
          }`}
        >
          <KuvarzLogo className="h-5 w-5" />
          <span>Başlat</span>
        </button>

        <div
          className={`h-6 w-px shrink-0 ${
            isDark ? 'bg-white/10' : 'bg-slate-300'
          }`}
        />

        {/* Open Windows Strip */}
        <div
          className="os-scroll flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1"
          data-testid="taskbar-windows"
        >
          {windows.length === 0 ? (
            <span
              className={`px-2 text-xs ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Açık pencere yok
            </span>
          ) : (
            windows.map((win) => {
              const isFocused = activeWindowId === win.id && !win.minimized;
              return (
                <button
                  key={win.id}
                  type="button"
                  data-testid={`taskbar-window-${win.appId}`}
                  onClick={() => toggleTaskbarWindow(win.id)}
                  title={win.title}
                  className={`flex h-9 max-w-[190px] min-w-[110px] shrink-0 items-center gap-2 rounded-xl border px-2.5 text-left text-xs font-medium transition ${
                    isFocused
                      ? isDark
                        ? 'border-sky-400/50 bg-sky-500/20 text-white'
                        : 'border-sky-500/50 bg-sky-500/15 text-sky-950'
                      : win.minimized
                        ? isDark
                          ? 'border-white/5 bg-white/5 text-slate-400 opacity-75 hover:bg-white/10'
                          : 'border-slate-200 bg-slate-100/70 text-slate-500 opacity-80 hover:bg-slate-200/70'
                        : isDark
                          ? 'border-white/10 bg-white/10 text-slate-200 hover:bg-white/15'
                          : 'border-slate-300/70 bg-white/80 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <AppIconBadge appId={win.appId} size="sm" />
                  <span className="truncate">{win.title}</span>
                  {isFocused && (
                    <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: System Tray */}
      <div className="flex shrink-0 items-center gap-1.5">
        <div
          title={isOnline ? 'İnternet bağlantısı aktif' : 'Çevrimdışı'}
          data-testid="taskbar-network-status"
          className={`hidden items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium sm:flex ${
            isOnline
              ? isDark
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-emerald-500/15 text-emerald-700'
              : isDark
                ? 'bg-rose-500/20 text-rose-300'
                : 'bg-rose-500/15 text-rose-700'
          }`}
        >
          {isOnline ? (
            <Wifi className="h-3.5 w-3.5" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" />
          )}
          <span className="hidden lg:inline">
            {isOnline ? 'Çevrimiçi' : 'Çevrimdışı'}
          </span>
        </div>

        <button
          type="button"
          title="Görev Yöneticisi"
          aria-label="Görev Yöneticisi"
          data-testid="taskbar-task-manager"
          onClick={() => openApp('task-manager')}
          className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
            isDark
              ? 'text-slate-300 hover:bg-white/10 hover:text-white'
              : 'text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
          }`}
        >
          <Activity className="h-4 w-4" />
        </button>

        <button
          type="button"
          title="Sistem Ayarları"
          aria-label="Sistem Ayarları"
          data-testid="taskbar-settings"
          onClick={() => openApp('settings')}
          className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
            isDark
              ? 'text-slate-300 hover:bg-white/10 hover:text-white'
              : 'text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
          }`}
        >
          <Settings className="h-4 w-4" />
        </button>

        <button
          type="button"
          title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
          aria-label={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
          data-testid="taskbar-fullscreen"
          data-fullscreen={isFullscreen ? 'true' : 'false'}
          onClick={() => void toggleFullscreen()}
          className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition ${
            isFullscreen
              ? 'bg-sky-500/25 text-sky-300 ring-1 ring-sky-400/40'
              : isDark
                ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                : 'text-slate-700 hover:bg-slate-200/80 hover:text-slate-900'
          }`}
        >
          {isFullscreen ? (
            <Minimize className="h-4 w-4" />
          ) : (
            <Maximize className="h-4 w-4" />
          )}
          <span className="hidden md:inline">
            {isFullscreen ? 'Çık' : 'Tam Ekran'}
          </span>
        </button>

        <div
          data-testid="taskbar-clock"
          className={`flex flex-col items-end rounded-xl px-2.5 py-1 text-right leading-tight ${
            isDark ? 'bg-white/5' : 'bg-slate-200/70'
          }`}
        >
          <span className="tabular-nums text-xs font-semibold">{timeString}</span>
          <span
            className={`text-[10px] ${
              isDark ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            {dateString}
          </span>
        </div>
      </div>
    </footer>
  );
}
