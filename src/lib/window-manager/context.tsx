'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { AppId, WindowLaunchProps, WindowState } from '@/types/os';
import { getAppDefinition } from '@/lib/app-registry/catalog';

export const TASKBAR_HEIGHT = 52;

type CloseGuard = () => boolean;

interface WindowManagerContextValue {
  windows: WindowState[];
  activeWindowId: string | null;
  sessionStartedAt: number;
  viewport: { width: number; height: number };
  openApp: (appId: AppId, launchProps?: WindowLaunchProps, customTitle?: string) => string;
  focusWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  toggleMaximizeWindow: (id: string) => void;
  closeWindow: (id: string, force?: boolean) => boolean;
  toggleTaskbarWindow: (id: string) => void;
  updateWindowBounds: (
    id: string,
    bounds: Partial<Pick<WindowState, 'x' | 'y' | 'width' | 'height'>>
  ) => void;
  closeAllWindows: () => void;
  registerCloseGuard: (windowId: string, guard: CloseGuard | null) => void;
}

const WindowManagerContext = createContext<WindowManagerContextValue | null>(null);

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getViewportDimensions(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 720 };
  }
  return {
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

export function WindowManagerProvider({ children }: { children: React.ReactNode }) {
  const [windows, setWindows] = useState<WindowState[]>([]);
  const [activeWindowId, setActiveWindowId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<{ width: number; height: number }>(
    getViewportDimensions
  );
  const [sessionStartedAt] = useState<number>(() => Date.now());
  const nextZIndexRef = useRef<number>(10);
  const cascadeOffsetRef = useRef<number>(0);
  const closeGuardsRef = useRef<Map<string, CloseGuard>>(new Map());

  useEffect(() => {
    const handleResize = () => {
      const vp = getViewportDimensions();
      setViewport(vp);
      const desktopH = Math.max(320, vp.height - TASKBAR_HEIGHT);
      setWindows((prev) =>
        prev.map((win) => {
          const def = getAppDefinition(win.appId);
          const maxW = Math.max(def.minWidth, vp.width);
          const maxH = Math.max(def.minHeight, desktopH);
          const width = clamp(win.width, Math.min(def.minWidth, maxW), maxW);
          const height = clamp(win.height, Math.min(def.minHeight, maxH), maxH);
          const x = clamp(win.x, 0, Math.max(0, vp.width - width));
          const y = clamp(win.y, 0, Math.max(0, desktopH - height));
          return { ...win, width, height, x, y };
        })
      );
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const registerCloseGuard = useCallback((windowId: string, guard: CloseGuard | null) => {
    if (guard) {
      closeGuardsRef.current.set(windowId, guard);
    } else {
      closeGuardsRef.current.delete(windowId);
    }
  }, []);

  const openApp = useCallback(
    (appId: AppId, launchProps?: WindowLaunchProps, customTitle?: string) => {
      const def = getAppDefinition(appId);
      const vp = getViewportDimensions();
      const desktopH = Math.max(320, vp.height - TASKBAR_HEIGHT);

      const width = Math.min(def.defaultWidth, Math.max(320, vp.width - 24));
      const height = Math.min(def.defaultHeight, Math.max(260, desktopH - 24));

      const step = (cascadeOffsetRef.current % 7) * 26;
      cascadeOffsetRef.current += 1;

      const baseX = Math.max(12, Math.round((vp.width - width) / 2) - 40 + step);
      const baseY = Math.max(12, Math.round((desktopH - height) / 2) - 30 + step);

      const x = clamp(baseX, 0, Math.max(0, vp.width - width));
      const y = clamp(baseY, 0, Math.max(0, desktopH - height));

      const id = `win-${appId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      nextZIndexRef.current += 1;
      const zIndex = nextZIndexRef.current;

      const newWindow: WindowState = {
        id,
        appId,
        title: customTitle || def.name,
        x,
        y,
        width,
        height,
        zIndex,
        minimized: false,
        maximized: false,
        launchProps,
        openedAt: Date.now(),
      };

      setWindows((prev) => [...prev, newWindow]);
      setActiveWindowId(id);
      return id;
    },
    []
  );

  const focusWindow = useCallback((id: string) => {
    nextZIndexRef.current += 1;
    const zIndex = nextZIndexRef.current;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, minimized: false, zIndex } : w))
    );
    setActiveWindowId(id);
  }, []);

  const minimizeWindow = useCallback((id: string) => {
    setWindows((prev) => {
      const next = prev.map((w) => (w.id === id ? { ...w, minimized: true } : w));
      const topRemaining = next
        .filter((w) => !w.minimized && w.id !== id)
        .sort((a, b) => b.zIndex - a.zIndex)[0];
      setActiveWindowId((curr) => (curr === id ? topRemaining?.id ?? null : curr));
      return next;
    });
  }, []);

  const toggleMaximizeWindow = useCallback((id: string) => {
    nextZIndexRef.current += 1;
    const zIndex = nextZIndexRef.current;
    setWindows((prev) =>
      prev.map((w) =>
        w.id === id ? { ...w, maximized: !w.maximized, minimized: false, zIndex } : w
      )
    );
    setActiveWindowId(id);
  }, []);

  const closeWindow = useCallback((id: string, force = false): boolean => {
    if (!force) {
      const guard = closeGuardsRef.current.get(id);
      if (guard && !guard()) {
        return false;
      }
    }
    closeGuardsRef.current.delete(id);
    setWindows((prev) => {
      const next = prev.filter((w) => w.id !== id);
      const topRemaining = next
        .filter((w) => !w.minimized)
        .sort((a, b) => b.zIndex - a.zIndex)[0];
      setActiveWindowId((curr) => (curr === id ? topRemaining?.id ?? null : curr));
      return next;
    });
    return true;
  }, []);

  const toggleTaskbarWindow = useCallback(
    (id: string) => {
      const target = windows.find((w) => w.id === id);
      if (!target) return;
      if (target.minimized) {
        focusWindow(id);
        return;
      }
      if (activeWindowId === id) {
        minimizeWindow(id);
      } else {
        focusWindow(id);
      }
    },
    [activeWindowId, focusWindow, minimizeWindow, windows]
  );

  const updateWindowBounds = useCallback(
    (id: string, bounds: Partial<Pick<WindowState, 'x' | 'y' | 'width' | 'height'>>) => {
      const vp = getViewportDimensions();
      const desktopH = Math.max(320, vp.height - TASKBAR_HEIGHT);

      setWindows((prev) =>
        prev.map((win) => {
          if (win.id !== id) return win;
          const def = getAppDefinition(win.appId);
          const minW = Math.min(def.minWidth, vp.width);
          const minH = Math.min(def.minHeight, desktopH);

          const rawW = bounds.width ?? win.width;
          const rawH = bounds.height ?? win.height;
          const width = clamp(rawW, minW, vp.width);
          const height = clamp(rawH, minH, desktopH);

          const rawX = bounds.x ?? win.x;
          const rawY = bounds.y ?? win.y;
          const x = clamp(rawX, 0, Math.max(0, vp.width - width));
          const y = clamp(rawY, 0, Math.max(0, desktopH - height));

          return { ...win, x, y, width, height };
        })
      );
    },
    []
  );

  const closeAllWindows = useCallback(() => {
    closeGuardsRef.current.clear();
    setWindows([]);
    setActiveWindowId(null);
  }, []);

  return (
    <WindowManagerContext.Provider
      value={{
        windows,
        activeWindowId,
        sessionStartedAt,
        viewport,
        openApp,
        focusWindow,
        minimizeWindow,
        toggleMaximizeWindow,
        closeWindow,
        toggleTaskbarWindow,
        updateWindowBounds,
        closeAllWindows,
        registerCloseGuard,
      }}
    >
      {children}
    </WindowManagerContext.Provider>
  );
}

export function useWindowManager() {
  const ctx = useContext(WindowManagerContext);
  if (!ctx) {
    throw new Error('useWindowManager must be used within WindowManagerProvider');
  }
  return ctx;
}
