'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import type { WindowState } from '@/types/os';
import { TASKBAR_HEIGHT, useWindowManager } from '@/lib/window-manager/context';
import { getAppDefinition } from '@/lib/app-registry/catalog';
import { AppIconBadge } from '@/lib/app-registry/icons';
import { useOs } from '@/lib/os-context';

type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

interface InteractionState {
  mode: 'drag' | 'resize';
  direction?: ResizeDirection;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  startW: number;
  startH: number;
}

export function OsWindow({
  win,
  children,
}: {
  win: WindowState;
  children: React.ReactNode;
}) {
  const {
    activeWindowId,
    viewport,
    focusWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    closeWindow,
    updateWindowBounds,
  } = useWindowManager();
  const { settings } = useOs();

  const isActive = activeWindowId === win.id;
  const isDark = settings.theme === 'dark';
  const def = getAppDefinition(win.appId);

  const [isInteracting, setIsInteracting] = useState(false);
  const interactionRef = useRef<InteractionState | null>(null);
  const windowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      interactionRef.current = null;
    };
  }, []);

  const handleTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.button !== 0) return;

    focusWindow(win.id);
    if (win.maximized) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    interactionRef.current = {
      mode: 'drag',
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: win.x,
      startY: win.y,
      startW: win.width,
      startH: win.height,
    };
    setIsInteracting(true);
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const direction = e.currentTarget.dataset.resizeDir as ResizeDirection | undefined;
    if (!direction || e.button !== 0 || win.maximized) return;
    e.stopPropagation();
    e.preventDefault();

    focusWindow(win.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    interactionRef.current = {
      mode: 'resize',
      direction,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: win.x,
      startY: win.y,
      startW: win.width,
      startH: win.height,
    };
    setIsInteracting(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = interactionRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startClientX;
    const dy = e.clientY - state.startClientY;

    if (state.mode === 'drag') {
      updateWindowBounds(win.id, {
        x: state.startX + dx,
        y: state.startY + dy,
      });
      return;
    }

    const dir = state.direction!;
    const desktopH = Math.max(320, viewport.height - TASKBAR_HEIGHT);
    const minW = Math.min(def.minWidth, viewport.width);
    const minH = Math.min(def.minHeight, desktopH);

    let nextX = state.startX;
    let nextY = state.startY;
    let nextW = state.startW;
    let nextH = state.startH;

    if (dir.includes('e')) {
      nextW = Math.min(viewport.width - state.startX, Math.max(minW, state.startW + dx));
    }
    if (dir.includes('s')) {
      nextH = Math.min(desktopH - state.startY, Math.max(minH, state.startH + dy));
    }
    if (dir.includes('w')) {
      const maxLeftShift = state.startW - minW;
      const clampedDx = Math.max(-state.startX, Math.min(maxLeftShift, dx));
      nextX = state.startX + clampedDx;
      nextW = state.startW - clampedDx;
    }
    if (dir.includes('n')) {
      const maxTopShift = state.startY;
      const maxBottomShrink = state.startH - minH;
      const clampedDy = Math.max(-maxTopShift, Math.min(maxBottomShrink, dy));
      nextY = state.startY + clampedDy;
      nextH = state.startH - clampedDy;
    }

    updateWindowBounds(win.id, {
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
    });
  };

  const endInteraction = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = interactionRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    interactionRef.current = null;
    setIsInteracting(false);
  };

  const style: React.CSSProperties = win.maximized
    ? {
        left: 0,
        top: 0,
        width: '100%',
        height: `calc(100vh - ${TASKBAR_HEIGHT}px)`,
        zIndex: win.zIndex,
      }
    : {
        left: win.x,
        top: win.y,
        width: win.width,
        height: win.height,
        zIndex: win.zIndex,
      };

  const resizeHandles: Array<{ dir: ResizeDirection; className: string }> = [
    { dir: 'n', className: 'top-0 left-2 right-2 h-1.5 cursor-ns-resize' },
    { dir: 's', className: 'bottom-0 left-2 right-2 h-1.5 cursor-ns-resize' },
    { dir: 'e', className: 'top-2 bottom-2 right-0 w-1.5 cursor-ew-resize' },
    { dir: 'w', className: 'top-2 bottom-2 left-0 w-1.5 cursor-ew-resize' },
    { dir: 'nw', className: 'top-0 left-0 h-3 w-3 cursor-nwse-resize' },
    { dir: 'ne', className: 'top-0 right-0 h-3 w-3 cursor-nesw-resize' },
    { dir: 'sw', className: 'bottom-0 left-0 h-3 w-3 cursor-nesw-resize' },
    { dir: 'se', className: 'bottom-0 right-0 h-3 w-3 cursor-nwse-resize' },
  ];

  return (
    <div
      ref={windowRef}
      role="dialog"
      aria-label={win.title}
      data-testid={`window-${win.appId}`}
      data-window-id={win.id}
      data-maximized={win.maximized ? 'true' : 'false'}
      data-minimized={win.minimized ? 'true' : 'false'}
      style={style}
      onPointerDown={() => {
        if (!isActive) focusWindow(win.id);
      }}
      className={`fixed flex flex-col overflow-hidden ${
        win.maximized ? 'rounded-none' : 'rounded-2xl'
      } border ${
        isDark
          ? isActive
            ? 'border-sky-400/40 bg-slate-900/90 text-slate-100 shadow-[0_24px_70px_rgba(2,6,23,0.75)]'
            : 'border-white/15 bg-slate-900/80 text-slate-200 shadow-[0_14px_40px_rgba(2,6,23,0.55)]'
          : isActive
            ? 'border-sky-500/40 bg-white/90 text-slate-900 shadow-[0_24px_70px_rgba(15,23,42,0.22)]'
            : 'border-slate-300/80 bg-white/80 text-slate-800 shadow-[0_14px_40px_rgba(15,23,42,0.14)]'
      } backdrop-blur-2xl ${
        isInteracting ? '' : 'transition-[box-shadow,border-color] duration-150'
      } ${win.minimized ? 'pointer-events-none invisible opacity-0' : 'animate-window-open'}`}
    >
      {/* Title Bar */}
      <div
        data-testid={`window-titlebar-${win.appId}`}
        onPointerDown={handleTitlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endInteraction}
        onPointerCancel={endInteraction}
        onDoubleClick={() => toggleMaximizeWindow(win.id)}
        className={`flex h-11 shrink-0 cursor-grab items-center justify-between border-b px-3 active:cursor-grabbing ${
          isDark
            ? isActive
              ? 'border-white/10 bg-slate-950/60'
              : 'border-white/5 bg-slate-950/40'
            : isActive
              ? 'border-slate-200/80 bg-slate-100/75'
              : 'border-slate-200/50 bg-slate-100/50'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <AppIconBadge appId={win.appId} size="sm" />
          <span className="truncate text-xs font-semibold tracking-wide sm:text-sm">
            {win.title}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Küçült"
            aria-label="Küçült"
            data-testid={`window-minimize-${win.appId}`}
            onClick={(e) => {
              e.stopPropagation();
              minimizeWindow(win.id);
            }}
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
              isDark
                ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                : 'text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
            }`}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title={win.maximized ? 'Önceki Boyuta Dön' : 'Ekranı Kapla'}
            aria-label={win.maximized ? 'Önceki Boyuta Dön' : 'Ekranı Kapla'}
            data-testid={`window-maximize-${win.appId}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleMaximizeWindow(win.id);
            }}
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
              isDark
                ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                : 'text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
            }`}
          >
            {win.maximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            title="Kapat"
            aria-label="Kapat"
            data-testid={`window-close-${win.appId}`}
            onClick={(e) => {
              e.stopPropagation();
              closeWindow(win.id);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-400 transition hover:bg-rose-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* App Content */}
      <div className="os-scroll relative min-h-0 flex-1 overflow-auto select-text">
        {children}
      </div>

      {/* 8-directional Resize Handles */}
      {!win.maximized &&
        resizeHandles.map((handle) => (
          <div
            key={handle.dir}
            data-resize-dir={handle.dir}
            data-testid={`resize-${handle.dir}-${win.appId}`}
            onPointerDown={handleResizePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endInteraction}
            onPointerCancel={endInteraction}
            className={`absolute z-20 ${handle.className}`}
          />
        ))}
    </div>
  );
}
