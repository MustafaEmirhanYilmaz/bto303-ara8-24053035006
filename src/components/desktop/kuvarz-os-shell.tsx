'use client';

import React from 'react';
import { OsProvider, useOs } from '@/lib/os-context';
import { WindowManagerProvider, useWindowManager } from '@/lib/window-manager/context';
import { renderAppContent } from '@/lib/app-registry';
import { BootScreen } from './boot-screen';
import { LoginScreen } from './login-screen';
import { WallpaperLayer } from './wallpaper-layer';
import { DesktopSurface } from './desktop-surface';
import { OsWindow } from '@/components/window/os-window';
import { StartMenu } from '@/components/start-menu/start-menu';
import { Taskbar } from '@/components/taskbar/taskbar';

function OsViewport() {
  const { phase, settings, finishBoot, enterDesktop } = useOs();
  const { windows } = useWindowManager();

  if (phase === 'boot') {
    return <BootScreen onComplete={finishBoot} />;
  }

  if (phase === 'login') {
    return <LoginScreen onEnterDesktop={enterDesktop} />;
  }

  return (
    <div
      className="relative h-screen w-screen overflow-hidden"
      data-testid="desktop-root"
      data-theme={settings.theme}
    >
      <WallpaperLayer wallpaper={settings.wallpaper} theme={settings.theme} />
      <DesktopSurface />

      {/* Active Windows Layer */}
      {windows.map((win) => (
        <OsWindow key={win.id} win={win}>
          {renderAppContent(win)}
        </OsWindow>
      ))}

      <StartMenu />
      <Taskbar />
    </div>
  );
}

export function KuvarzOsShell() {
  return (
    <WindowManagerProvider>
      <OsProvider>
        <OsViewport />
      </OsProvider>
    </WindowManagerProvider>
  );
}
