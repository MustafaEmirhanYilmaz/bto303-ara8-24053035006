'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  Clock,
  Cpu,
  Info,
  Layers,
  Power,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useOs } from '@/lib/os-context';
import { useWindowManager } from '@/lib/window-manager/context';
import { getAppDefinition } from '@/lib/app-registry/catalog';
import { AppIconBadge } from '@/lib/app-registry/icons';
import { formatBytes } from '@/lib/storage/constants';

interface BrowserMemoryInfo {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
  jsHeapSizeLimit: number;
}

function readBrowserMemory(): BrowserMemoryInfo | null {
  if (typeof performance === 'undefined') return null;
  const perfWithMem = performance as Performance & { memory?: BrowserMemoryInfo };
  if (!perfWithMem.memory || typeof perfWithMem.memory.usedJSHeapSize !== 'number') {
    return null;
  }
  return {
    usedJSHeapSize: perfWithMem.memory.usedJSHeapSize,
    totalJSHeapSize: perfWithMem.memory.totalJSHeapSize,
    jsHeapSizeLimit: perfWithMem.memory.jsHeapSizeLimit,
  };
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function TaskManagerApp() {
  const { windows, activeWindowId, sessionStartedAt, closeWindow, focusWindow } =
    useWindowManager();
  const { isOnline, settings } = useOs();
  const isDark = settings.theme === 'dark';

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uptimeMs, setUptimeMs] = useState<number>(() => Date.now() - sessionStartedAt);
  const [browserMemory, setBrowserMemory] = useState<BrowserMemoryInfo | null>(
    readBrowserMemory
  );

  useEffect(() => {
    const interval = window.setInterval(() => {
      setUptimeMs(Date.now() - sessionStartedAt);
      setBrowserMemory(readBrowserMemory());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [sessionStartedAt]);

  const effectiveSelectedId =
    selectedId && windows.some((w) => w.id === selectedId) ? selectedId : null;

  const estimatedTotalLoadMb = windows.reduce(
    (sum, win) => sum + getAppDefinition(win.appId).estimatedLoadMb,
    0
  );

  return (
    <div className="flex h-full flex-col gap-4 p-4" data-testid="task-manager-app">
      {/* Top System Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          className={`rounded-xl border p-3 ${
            isDark
              ? 'border-white/10 bg-white/5'
              : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Layers className="h-3.5 w-3.5 text-sky-400" />
            <span>Açık Pencere</span>
          </div>
          <p
            className="mt-1 tabular-nums text-xl font-bold"
            data-testid="tm-window-count"
          >
            {windows.length}
          </p>
        </div>

        <div
          className={`rounded-xl border p-3 ${
            isDark
              ? 'border-white/10 bg-white/5'
              : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Clock className="h-3.5 w-3.5 text-indigo-400" />
            <span>Çalışma Süresi</span>
          </div>
          <p className="mt-1 tabular-nums text-xl font-bold" data-testid="tm-uptime">
            {formatDuration(uptimeMs)}
          </p>
        </div>

        <div
          className={`rounded-xl border p-3 ${
            isDark
              ? 'border-white/10 bg-white/5'
              : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-rose-400" />
            )}
            <span>Bağlantı Durumu</span>
          </div>
          <p
            data-testid="tm-online-status"
            className={`mt-1 text-base font-bold ${
              isOnline ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {isOnline ? 'Çevrimiçi' : 'Çevrimdışı'}
          </p>
        </div>

        <div
          className={`rounded-xl border p-3 ${
            isDark
              ? 'border-white/10 bg-white/5'
              : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Cpu className="h-3.5 w-3.5 text-amber-400" />
            <span>{browserMemory ? 'JS Yığın Belleği' : 'Tahmini Yük'}</span>
          </div>
          <p className="mt-1 tabular-nums text-base font-bold" data-testid="tm-memory">
            {browserMemory
              ? `${formatBytes(browserMemory.usedJSHeapSize)}`
              : `~${estimatedTotalLoadMb} MB (Tahmin)`}
          </p>
        </div>
      </div>

      {/* Honest Memory Disclosure Banner */}
      <div
        className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
          isDark
            ? 'border-sky-500/25 bg-sky-500/10 text-sky-200'
            : 'border-sky-200 bg-sky-50 text-sky-900'
        }`}
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
        <p className="leading-relaxed">
          {browserMemory ? (
            <>
              Tarayıcı yalnızca JavaScript yığın belleğini paylaşmaktadır (Kullanılan:{' '}
              <strong>{formatBytes(browserMemory.usedJSHeapSize)}</strong> / Ayrılan:{' '}
              <strong>{formatBytes(browserMemory.totalJSHeapSize)}</strong>). Gerçek
              sistem RAM verisi tarayıcı güvenlik sınırları gereği erişilemez; pencere
              bazlı değerler tahmini yük sınıfıdır.
            </>
          ) : (
            <>
              Tarayıcı gerçek sistem/RAM bellek kullanımını güvenlik nedeniyle
              paylaşmıyor. Aşağıdaki yük değerleri uygulama türüne dayalı tahmini yük
              sınıflandırmasıdır.
            </>
          )}
        </p>
      </div>

      {/* Open Windows Table */}
      <div
        className={`min-h-0 flex-1 overflow-auto rounded-xl border ${
          isDark ? 'border-white/10 bg-slate-950/50' : 'border-slate-200 bg-white'
        }`}
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead
            className={`sticky top-0 border-b ${
              isDark
                ? 'border-white/10 bg-slate-900 text-slate-300'
                : 'border-slate-200 bg-slate-100 text-slate-700'
            }`}
          >
            <tr>
              <th className="px-3 py-2.5 font-semibold">Uygulama / Pencere</th>
              <th className="px-3 py-2.5 font-semibold">Durum</th>
              <th className="px-3 py-2.5 font-semibold">Boyut</th>
              <th className="px-3 py-2.5 font-semibold">Tahmini Yük</th>
              <th className="px-3 py-2.5 text-right font-semibold">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {windows.map((win) => {
              const def = getAppDefinition(win.appId);
              const isSelected = effectiveSelectedId === win.id;
              const statusLabel = win.minimized
                ? 'Küçültüldü'
                : win.maximized
                  ? 'Tam Ekran'
                  : activeWindowId === win.id
                    ? 'Odakta'
                    : 'Açık';

              return (
                <tr
                  key={win.id}
                  data-testid={`tm-row-${win.appId}`}
                  onClick={() => setSelectedId(win.id)}
                  onDoubleClick={() => focusWindow(win.id)}
                  className={`cursor-pointer transition ${
                    isSelected
                      ? isDark
                        ? 'bg-sky-500/20'
                        : 'bg-sky-50'
                      : isDark
                        ? 'hover:bg-white/5'
                        : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <AppIconBadge appId={win.appId} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{def.name}</p>
                        <p
                          className={`truncate text-[11px] ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {win.title}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        win.minimized
                          ? 'bg-amber-500/15 text-amber-400'
                          : activeWindowId === win.id
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-slate-500/15 text-slate-400'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </td>
                  <td className="tabular-nums px-3 py-2.5 text-slate-400">
                    {win.maximized
                      ? 'Tam Ekran'
                      : `${Math.round(win.width)}×${Math.round(win.height)}`}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="tabular-nums font-medium">
                      {def.estimatedLoadLabel} (~{def.estimatedLoadMb} MB)
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      data-testid={`tm-kill-${win.appId}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        closeWindow(win.id, true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-400 transition hover:bg-rose-500 hover:text-white"
                    >
                      <Power className="h-3 w-3" />
                      <span>Sonlandır</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Activity className="h-4 w-4 text-sky-400" />
          <span>Canlı pencere yöneticisi durumu izleniyor</span>
        </div>

        <button
          type="button"
          disabled={!effectiveSelectedId}
          data-testid="tm-kill-selected"
          onClick={() => {
            if (effectiveSelectedId) {
              closeWindow(effectiveSelectedId, true);
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Power className="h-3.5 w-3.5" />
          <span>Seçili Pencereyi Sonlandır</span>
        </button>
      </div>
    </div>
  );
}
