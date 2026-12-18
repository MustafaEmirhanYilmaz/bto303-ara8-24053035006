'use client';

import React from 'react';
import type { WindowState } from '@/types/os';
import { FileExplorerApp } from '@/components/file-manager/file-explorer-app';
import { TaskManagerApp } from '@/components/task-manager/task-manager-app';
import { SettingsApp } from '@/components/settings/settings-app';
import { NotepadApp } from '@/components/apps/notepad-app';
import { PdfToolsApp } from '@/components/apps/pdf-tools-app';
import { ImageResizerApp } from '@/components/apps/image-resizer-app';
import { CalculatorApp } from '@/components/apps/calculator-app';
import { QrGeneratorApp } from '@/components/apps/qr-generator-app';
import { JsonFormatterApp } from '@/components/apps/json-formatter-app';

export {
  APP_CATALOG,
  CORE_SIX_APPS,
  SYSTEM_APPS,
  getAppDefinition,
} from './catalog';

export function renderAppContent(win: WindowState): React.ReactNode {
  switch (win.appId) {
    case 'file-explorer':
      return <FileExplorerApp launchProps={win.launchProps} />;
    case 'task-manager':
      return <TaskManagerApp />;
    case 'settings':
      return <SettingsApp />;
    case 'notepad':
      return <NotepadApp windowId={win.id} launchProps={win.launchProps} />;
    case 'pdf-tools':
      return <PdfToolsApp launchProps={win.launchProps} />;
    case 'image-resizer':
      return <ImageResizerApp launchProps={win.launchProps} />;
    case 'calculator':
      return <CalculatorApp />;
    case 'qr-generator':
      return <QrGeneratorApp />;
    case 'json-formatter':
      return <JsonFormatterApp launchProps={win.launchProps} />;
  }
}
