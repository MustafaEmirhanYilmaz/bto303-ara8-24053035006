import React from 'react';
import {
  Activity,
  Braces,
  Calculator,
  FileStack,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  QrCode,
  Settings,
} from 'lucide-react';
import type { AppId } from '@/types/os';
import { getAppDefinition } from './catalog';

export function AppIconGlyph({
  appId,
  className = 'h-5 w-5',
}: {
  appId: AppId;
  className?: string;
}) {
  switch (appId) {
    case 'file-explorer':
      return <FolderOpen className={className} />;
    case 'notepad':
      return <FileText className={className} />;
    case 'pdf-tools':
      return <FileStack className={className} />;
    case 'image-resizer':
      return <ImageIcon className={className} />;
    case 'calculator':
      return <Calculator className={className} />;
    case 'qr-generator':
      return <QrCode className={className} />;
    case 'json-formatter':
      return <Braces className={className} />;
    case 'task-manager':
      return <Activity className={className} />;
    case 'settings':
      return <Settings className={className} />;
  }
}

export function AppIconBadge({
  appId,
  size = 'md',
}: {
  appId: AppId;
  size?: 'sm' | 'md' | 'lg';
}) {
  const def = getAppDefinition(appId);
  const sizeClass =
    size === 'sm'
      ? 'h-6 w-6 rounded-lg'
      : size === 'lg'
        ? 'h-12 w-12 rounded-2xl shadow-lg'
        : 'h-9 w-9 rounded-xl shadow-md';

  const iconClass =
    size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  return (
    <div
      className={`flex shrink-0 items-center justify-center bg-gradient-to-br ${def.accentGradient} text-white ${sizeClass}`}
    >
      <AppIconGlyph appId={appId} className={iconClass} />
    </div>
  );
}
