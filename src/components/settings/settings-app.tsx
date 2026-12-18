'use client';

import React from 'react';
import {
  Check,
  Cloud,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Sun,
} from 'lucide-react';
import { useOs } from '@/lib/os-context';
import { WALLPAPERS, formatBytes } from '@/lib/storage/constants';

export function SettingsApp() {
  const {
    desktopCode,
    settings,
    quota,
    isSavingSettings,
    isFullscreen,
    updateSettings,
    toggleFullscreen,
    signOutDesktop,
  } = useOs();

  const isDark = settings.theme === 'dark';

  return (
    <div className="space-y-6 p-5" data-testid="settings-app">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold">Sistem ve Görünüm Ayarları</h2>
          <p
            className={`text-xs ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            Tema ve duvar kâğıdı seçiminiz otomatik olarak buluta kaydedilir.
          </p>
        </div>
        {isSavingSettings && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-medium text-sky-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Kaydediliyor
          </span>
        )}
      </div>

      {/* Theme Section */}
      <section className="space-y-2.5">
        <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-slate-400">
          <Palette className="h-3.5 w-3.5" />
          Tema Seçimi
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="settings-theme-dark"
            onClick={() => void updateSettings({ theme: 'dark' })}
            className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
              settings.theme === 'dark'
                ? 'border-sky-400 bg-sky-500/15 ring-2 ring-sky-400/25'
                : isDark
                  ? 'border-white/10 bg-white/5 hover:bg-white/10'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Moon className="h-5 w-5 text-sky-400" />
              <div>
                <p className="text-xs font-semibold">Koyu Tema</p>
                <p className="text-[11px] text-slate-400">Düşük ışıkta konforlu</p>
              </div>
            </div>
            {settings.theme === 'dark' && <Check className="h-4 w-4 text-sky-400" />}
          </button>

          <button
            type="button"
            data-testid="settings-theme-light"
            onClick={() => void updateSettings({ theme: 'light' })}
            className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
              settings.theme === 'light'
                ? 'border-sky-500 bg-sky-500/15 ring-2 ring-sky-500/25'
                : isDark
                  ? 'border-white/10 bg-white/5 hover:bg-white/10'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Sun className="h-5 w-5 text-amber-400" />
              <div>
                <p className="text-xs font-semibold">Açık Tema</p>
                <p className="text-[11px] text-slate-400">Aydınlık ve ferah cam</p>
              </div>
            </div>
            {settings.theme === 'light' && <Check className="h-4 w-4 text-sky-500" />}
          </button>
        </div>
      </section>

      {/* Wallpaper Section */}
      <section className="space-y-2.5">
        <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-slate-400">
          <Monitor className="h-3.5 w-3.5" />
          Duvar Kâğıdı
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {WALLPAPERS.map((wp) => {
            const active = settings.wallpaper === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                data-testid={`settings-wallpaper-${wp.id}`}
                onClick={() => void updateSettings({ wallpaper: wp.id })}
                className={`group overflow-hidden rounded-xl border text-left transition ${
                  active
                    ? 'border-sky-400 ring-2 ring-sky-400/30'
                    : isDark
                      ? 'border-white/10 bg-white/5 hover:border-white/25'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className={`relative h-20 w-full ${wp.previewClass}`}>
                  {active && (
                    <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-sky-500 text-white shadow">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
                <div className="p-2.5">
                  <p className="text-xs font-semibold">{wp.name}</p>
                  <p className="text-[11px] text-slate-400">{wp.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Display & Desktop Session */}
      <section
        className={`space-y-3 rounded-2xl border p-4 ${
          isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-sky-400" />
            <div>
              <p className="text-xs font-semibold">
                Aktif Masaüstü Kodu:{' '}
                <span className="font-mono text-sky-400">{desktopCode}</span>
              </p>
              <p className="text-[11px] text-slate-400">
                Depolama kullanımı: {formatBytes(quota.usedBytes)} / 20 MB
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                isDark
                  ? 'border-white/15 bg-white/5 hover:bg-white/10'
                  : 'border-slate-300 bg-white hover:bg-slate-100'
              }`}
            >
              {isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekrana Geç'}
            </button>
            <button
              type="button"
              data-testid="settings-sign-out"
              onClick={signOutDesktop}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-500 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Masaüstü Değiştir</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
