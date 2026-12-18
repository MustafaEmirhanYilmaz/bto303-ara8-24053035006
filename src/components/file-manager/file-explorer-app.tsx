'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Braces,
  ChevronRight,
  Download,
  ExternalLink,
  File as FileIcon,
  FileStack,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Home,
  Image as ImageIcon,
  Loader2,
  Pencil,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  CloudFileItem,
  CloudFolderItem,
  QuotaInfo,
  WindowLaunchProps,
} from '@/types/os';
import { useOs } from '@/lib/os-context';
import {
  MAX_DESKTOP_BYTES,
  MAX_FILE_BYTES,
  formatBytes,
} from '@/lib/storage/constants';
import {
  ClientApiError,
  createFolderApi,
  deleteFileApi,
  deleteFolderApi,
  getDownloadUrl,
  listDirectoryApi,
  renameFolderApi,
  uploadFilesApi,
} from '@/lib/storage/client';

function FileTypeBadge({ file }: { file: CloudFileItem }) {
  switch (file.kind) {
    case 'text':
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-400">
          <FileText className="h-3 w-3" />
          Metin
        </span>
      );
    case 'json':
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-medium text-fuchsia-400">
          <Braces className="h-3 w-3" />
          JSON
        </span>
      );
    case 'pdf':
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-400">
          <FileStack className="h-3 w-3" />
          PDF
        </span>
      );
    case 'image':
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
          <ImageIcon className="h-3 w-3" />
          Görsel
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-500/15 px-2 py-0.5 text-[10px] font-medium text-slate-400">
          <FileIcon className="h-3 w-3" />
          {file.extension ? file.extension.toUpperCase() : 'Dosya'}
        </span>
      );
  }
}

export function FileExplorerApp({
  launchProps,
}: {
  launchProps?: WindowLaunchProps;
}) {
  const { desktopCode, settings, fsRevision, notifyFsChanged, openCloudFile } =
    useOs();
  const isDark = settings.theme === 'dark';

  const [currentPath, setCurrentPath] = useState<string>(
    launchProps?.initialPath ?? ''
  );
  const [folders, setFolders] = useState<CloudFolderItem[]>([]);
  const [files, setFiles] = useState<CloudFileItem[]>([]);
  const [quota, setQuota] = useState<QuotaInfo>({
    usedBytes: 0,
    maxBytes: MAX_DESKTOP_BYTES,
    maxFileBytes: MAX_FILE_BYTES,
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  // Modals
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingFolder, setRenamingFolder] = useState<CloudFolderItem | null>(
    null
  );
  const [renameValue, setRenameValue] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<
    | { type: 'file'; item: CloudFileItem }
    | { type: 'folder'; item: CloudFolderItem }
    | null
  >(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDirectory = useCallback(
    async (targetPath: string) => {
      if (!desktopCode) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await listDirectoryApi(desktopCode, targetPath);
        setFolders(res.folders);
        setFiles(res.files);
        setQuota(res.quota);
      } catch (err) {
        const msg =
          err instanceof ClientApiError
            ? err.message
            : 'Klasör içeriği yüklenemedi.';
        setErrorMsg(msg);
      } finally {
        setLoading(false);
      }
    },
    [desktopCode]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDirectory(currentPath);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [currentPath, fsRevision, loadDirectory]);

  const navigateUp = () => {
    if (!currentPath) return;
    const parts = currentPath.split('/');
    parts.pop();
    setCurrentPath(parts.join('/'));
  };

  const breadcrumbs = currentPath ? currentPath.split('/') : [];

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    if (!desktopCode) return;
    const picked = Array.from(fileList);
    if (picked.length === 0) return;

    setBusyAction(`${picked.length} dosya yükleniyor...`);
    setErrorMsg(null);
    try {
      const res = await uploadFilesApi(
        desktopCode,
        currentPath,
        picked,
        quota.usedBytes
      );
      setQuota(res.quota);
      toast.success(`${res.uploaded.length} dosya buluta yüklendi.`);
      notifyFsChanged();
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'Dosya yüklenirken hata oluştu.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadFile = async (file: CloudFileItem) => {
    if (!desktopCode) return;
    setBusyAction(`"${file.name}" indiriliyor...`);
    setErrorMsg(null);
    try {
      const res = await fetch(getDownloadUrl(desktopCode, file.path, false), {
        cache: 'no-store',
      });
      if (!res.ok) {
        let errText = `Dosya indirilemedi (HTTP ${res.status}).`;
        try {
          const json = (await res.json()) as { error?: string };
          if (json?.error) errText = json.error;
        } catch {
          // ignore
        }
        throw new ClientApiError(errText, res.status);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`"${file.name}" indirildi.`);
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'Dosya indirme sırasında ağ hatası oluştu.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!desktopCode) return;
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      setErrorMsg('Klasör adı boş olamaz.');
      return;
    }
    setBusyAction('Klasör oluşturuluyor...');
    setErrorMsg(null);
    try {
      await createFolderApi(desktopCode, currentPath, trimmed);
      toast.success(`"${trimmed}" klasörü oluşturuldu.`);
      setNewFolderOpen(false);
      setNewFolderName('');
      notifyFsChanged();
    } catch (err) {
      const msg =
        err instanceof ClientApiError ? err.message : 'Klasör oluşturulamadı.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRenameFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!desktopCode || !renamingFolder) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setErrorMsg('Yeni klasör adı boş olamaz.');
      return;
    }
    setBusyAction('Klasör yeniden adlandırılıyor...');
    setErrorMsg(null);
    try {
      await renameFolderApi(desktopCode, renamingFolder.path, trimmed);
      toast.success(`Klasör "${trimmed}" olarak yeniden adlandırıldı.`);
      setRenamingFolder(null);
      setRenameValue('');
      notifyFsChanged();
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'Klasör yeniden adlandırılamadı.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!desktopCode || !confirmDelete) return;
    setBusyAction('Siliniyor...');
    setErrorMsg(null);
    try {
      if (confirmDelete.type === 'file') {
        const nextQuota = await deleteFileApi(desktopCode, confirmDelete.item.path);
        setQuota(nextQuota);
        toast.success(`"${confirmDelete.item.name}" dosyası silindi.`);
      } else {
        const nextQuota = await deleteFolderApi(desktopCode, confirmDelete.item.path);
        setQuota(nextQuota);
        toast.success(
          `"${confirmDelete.item.name}" klasörü ve tüm içeriği silindi.`
        );
      }
      setConfirmDelete(null);
      notifyFsChanged();
    } catch (err) {
      const msg =
        err instanceof ClientApiError ? err.message : 'Silme işlemi başarısız oldu.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const quotaPct = Math.min(100, Math.round((quota.usedBytes / quota.maxBytes) * 100));

  return (
    <div
      className="relative flex h-full flex-col"
      data-testid="file-explorer-app"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragOver(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files?.length) {
          void handleUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2.5 ${
          isDark ? 'border-white/10 bg-slate-950/40' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!currentPath || loading}
            onClick={navigateUp}
            data-testid="fe-up-btn"
            title="Üst Klasöre Dön"
            className={`flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition disabled:opacity-40 ${
              isDark
                ? 'border-white/10 bg-white/5 hover:bg-white/10'
                : 'border-slate-300 bg-white hover:bg-slate-100'
            }`}
          >
            <ArrowUp className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Üst Klasör</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadDirectory(currentPath)}
            data-testid="fe-refresh-btn"
            title="Yenile"
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              isDark
                ? 'border-white/10 bg-white/5 hover:bg-white/10'
                : 'border-slate-300 bg-white hover:bg-slate-100'
            }`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="fe-new-folder-btn"
            onClick={() => {
              setNewFolderName('');
              setNewFolderOpen(true);
            }}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
              isDark
                ? 'border-white/10 bg-white/5 hover:bg-white/10'
                : 'border-slate-300 bg-white hover:bg-slate-100'
            }`}
          >
            <FolderPlus className="h-3.5 w-3.5 text-amber-400" />
            <span>Yeni Klasör</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            data-testid="fe-file-input"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                void handleUploadFiles(e.target.files);
              }
            }}
          />
          <button
            type="button"
            data-testid="fe-upload-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={Boolean(busyAction)}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-sky-600 px-3 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Dosya Yükle</span>
          </button>
        </div>
      </div>

      {/* Breadcrumb Path Bar */}
      <div
        data-testid="fe-breadcrumbs"
        className={`flex items-center gap-1 overflow-x-auto border-b px-3.5 py-2 text-xs ${
          isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200 bg-white'
        }`}
      >
        <button
          type="button"
          onClick={() => setCurrentPath('')}
          className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
            !currentPath
              ? 'bg-sky-500/20 text-sky-400'
              : 'text-slate-400 hover:bg-white/10'
          }`}
        >
          <Home className="h-3.5 w-3.5" />
          <span>Kök ({desktopCode})</span>
        </button>

        {breadcrumbs.map((segment, idx) => {
          const target = breadcrumbs.slice(0, idx + 1).join('/');
          const isLast = idx === breadcrumbs.length - 1;
          return (
            <React.Fragment key={target}>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <button
                type="button"
                onClick={() => setCurrentPath(target)}
                className={`shrink-0 rounded-md px-2 py-1 font-medium transition ${
                  isLast
                    ? 'bg-sky-500/20 text-sky-400'
                    : 'text-slate-400 hover:bg-white/10'
                }`}
              >
                {segment}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* Error / Busy Status */}
      {(errorMsg || busyAction) && (
        <div className="space-y-2 px-3.5 pt-3">
          {busyAction && (
            <div className="flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{busyAction}</span>
            </div>
          )}
          {errorMsg && (
            <div
              role="alert"
              data-testid="fe-error"
              className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-300"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-[11px] underline"
              >
                Kapat
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      <div className="os-scroll min-h-0 flex-1 overflow-auto p-3.5">
        {loading && folders.length === 0 && files.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
            <span>Bulut klasörü yükleniyor...</span>
          </div>
        ) : folders.length === 0 && files.length === 0 ? (
          <div
            className={`flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center ${
              isDark ? 'border-white/15 bg-white/[0.02]' : 'border-slate-300 bg-slate-50'
            }`}
          >
            <Upload className="mb-2 h-8 w-8 text-slate-400" />
            <p className="text-xs font-semibold">Bu klasör boş</p>
            <p className="mt-1 text-[11px] text-slate-400">
              Dosya yüklemek için dosyaları buraya sürükleyip bırakın veya &ldquo;Dosya
              Yükle&rdquo; düğmesini kullanın (Maks. 3 MB/dosya).
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {/* Folders */}
            {folders.map((folder) => (
              <div
                key={folder.path}
                data-testid={`fe-folder-${folder.name}`}
                onDoubleClick={() => setCurrentPath(folder.path)}
                className={`group flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition ${
                  isDark
                    ? 'border-white/5 bg-white/[0.03] hover:border-sky-400/30 hover:bg-white/[0.07]'
                    : 'border-slate-200 bg-white hover:border-sky-400/50 hover:bg-sky-50/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setCurrentPath(folder.path)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <Folder className="h-5 w-5 shrink-0 fill-amber-400/70 text-amber-400" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{folder.name}</p>
                    <p className="text-[10px] text-slate-400">Klasör</p>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title="Yeniden Adlandır"
                    data-testid={`fe-rename-folder-${folder.name}`}
                    onClick={() => {
                      setRenamingFolder(folder);
                      setRenameValue(folder.name);
                    }}
                    className={`rounded-lg p-1.5 transition ${
                      isDark
                        ? 'text-slate-400 hover:bg-white/10 hover:text-white'
                        : 'text-slate-500 hover:bg-slate-200 hover:text-slate-900'
                    }`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Klasörü Sil"
                    data-testid={`fe-delete-folder-${folder.name}`}
                    onClick={() => setConfirmDelete({ type: 'folder', item: folder })}
                    className="rounded-lg p-1.5 text-rose-400 transition hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {/* Files */}
            {files.map((file) => (
              <div
                key={file.path}
                data-testid={`fe-file-${file.name}`}
                onDoubleClick={() => openCloudFile(file)}
                className={`group flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition ${
                  isDark
                    ? 'border-white/5 bg-white/[0.03] hover:border-sky-400/30 hover:bg-white/[0.07]'
                    : 'border-slate-200 bg-white hover:border-sky-400/50 hover:bg-sky-50/40'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <FileTypeBadge file={file} />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{file.name}</p>
                    <p className="tabular-nums text-[10px] text-slate-400">
                      {formatBytes(file.size)} ·{' '}
                      {new Date(file.uploadedAt).toLocaleString('tr-TR', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {file.kind !== 'other' && (
                    <button
                      type="button"
                      title="Uygulamada Aç"
                      data-testid={`fe-open-file-${file.name}`}
                      onClick={() => openCloudFile(file)}
                      className={`rounded-lg p-1.5 transition ${
                        isDark
                          ? 'text-sky-400 hover:bg-sky-500/20'
                          : 'text-sky-600 hover:bg-sky-100'
                      }`}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="İndir"
                    data-testid={`fe-download-file-${file.name}`}
                    onClick={() => void handleDownloadFile(file)}
                    className={`rounded-lg p-1.5 transition ${
                      isDark
                        ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                        : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                    }`}
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Dosyayı Sil"
                    data-testid={`fe-delete-file-${file.name}`}
                    onClick={() => setConfirmDelete({ type: 'file', item: file })}
                    className="rounded-lg p-1.5 text-rose-400 transition hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Quota Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 border-t px-3.5 py-2 text-[11px] ${
          isDark
            ? 'border-white/10 bg-slate-950/60 text-slate-400'
            : 'border-slate-200 bg-slate-100 text-slate-600'
        }`}
      >
        <div className="flex items-center gap-2">
          <HardDrive className="h-3.5 w-3.5 text-sky-400" />
          <span className="tabular-nums" data-testid="fe-quota-text">
            Kullanım: <strong>{formatBytes(quota.usedBytes)}</strong> / 20 MB (
            {quotaPct}%)
          </span>
        </div>
        <span>Dosya başı sınır: 3 MB · Sürükle-bırak destekli</span>
      </div>

      {/* Drag-Drop Overlay */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-sky-500/20 backdrop-blur-sm">
          <div className="rounded-2xl border-2 border-dashed border-sky-400 bg-slate-950/85 px-6 py-5 text-center text-white shadow-xl">
            <Upload className="mx-auto mb-2 h-8 w-8 text-sky-400" />
            <p className="text-sm font-bold">Yüklemek için dosyaları bırakın</p>
            <p className="mt-1 text-xs text-slate-300">
              Hedef: {currentPath || 'Kök Dizin'}
            </p>
          </div>
        </div>
      )}

      {/* New Folder Modal */}
      {newFolderOpen && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setNewFolderOpen(false)}
        >
          <form
            onSubmit={handleCreateFolder}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-xs rounded-2xl border p-4 shadow-2xl ${
              isDark
                ? 'border-white/15 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <h3 className="text-xs font-bold">Yeni Klasör Oluştur</h3>
            <input
              type="text"
              data-testid="fe-new-folder-input"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Klasör adı"
              autoFocus
              className={`mt-2.5 w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                isDark
                  ? 'border-white/15 bg-slate-950 text-white focus:border-sky-400'
                  : 'border-slate-300 bg-slate-50 text-slate-900 focus:border-sky-500'
              }`}
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:bg-white/10"
              >
                İptal
              </button>
              <button
                type="submit"
                data-testid="fe-new-folder-submit"
                className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
              >
                Oluştur
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Folder Modal */}
      {renamingFolder && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setRenamingFolder(null)}
        >
          <form
            onSubmit={handleRenameFolder}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-xs rounded-2xl border p-4 shadow-2xl ${
              isDark
                ? 'border-white/15 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <h3 className="text-xs font-bold">Klasörü Yeniden Adlandır</h3>
            <input
              type="text"
              data-testid="fe-rename-input"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              autoFocus
              className={`mt-2.5 w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                isDark
                  ? 'border-white/15 bg-slate-950 text-white focus:border-sky-400'
                  : 'border-slate-300 bg-slate-50 text-slate-900 focus:border-sky-500'
              }`}
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingFolder(null)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:bg-white/10"
              >
                İptal
              </button>
              <button
                type="submit"
                data-testid="fe-rename-submit"
                className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
              >
                Kaydet
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDelete && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-2xl border p-4 shadow-2xl ${
              isDark
                ? 'border-white/15 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <h3 className="text-xs font-bold text-rose-400">
              {confirmDelete.type === 'folder'
                ? 'Klasörü Silmeyi Onayla'
                : 'Dosyayı Silmeyi Onayla'}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              <strong>{confirmDelete.item.name}</strong>{' '}
              {confirmDelete.type === 'folder'
                ? 'klasörü ve içindeki tüm dosya/alt klasörler kalıcı olarak silinecektir.'
                : 'dosyası kalıcı olarak silinecektir.'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:bg-white/10"
              >
                Vazgeç
              </button>
              <button
                type="button"
                data-testid="fe-confirm-delete"
                onClick={() => void handleConfirmDelete()}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Kalıcı Olarak Sil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
