'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  FileText,
  FolderOpen,
  Loader2,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';
import type { CloudFileItem, WindowLaunchProps } from '@/types/os';
import { useOs } from '@/lib/os-context';
import { useWindowManager } from '@/lib/window-manager/context';
import {
  ClientApiError,
  downloadFileTextApi,
  listDirectoryApi,
  uploadFilesApi,
} from '@/lib/storage/client';

export function NotepadApp({
  windowId,
  launchProps,
}: {
  windowId: string;
  launchProps?: WindowLaunchProps;
}) {
  const { desktopCode, settings, quota, notifyFsChanged } = useOs();
  const { registerCloseGuard } = useWindowManager();
  const isDark = settings.theme === 'dark';

  const [fileName, setFileName] = useState<string>(
    launchProps?.openFileName || 'YeniNot.txt'
  );
  const [content, setContent] = useState<string>('');
  const [savedContent, setSavedContent] = useState<string>('');
  const [targetFolder, setTargetFolder] = useState<string>('Belgeler');
  const [status, setStatus] = useState<'saved' | 'dirty' | 'saving' | 'loading' | 'error'>(
    'saved'
  );
  const [statusMessage, setStatusMessage] = useState<string>('Hazır');

  // Cloud open modal
  const [openPickerOpen, setOpenPickerOpen] = useState(false);
  const [belgelerFiles, setBelgelerFiles] = useState<CloudFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  // Unsaved confirmation modal
  const [pendingAction, setPendingAction] = useState<null | 'new' | 'open'>(null);

  const isDirty = content !== savedContent;

  // Register close guard with WindowManager
  useEffect(() => {
    registerCloseGuard(windowId, () => {
      if (!isDirty) return true;
      return window.confirm(
        'Not Defteri içinde kaydedilmemiş değişiklikler var. Kaydetmeden kapatmak istiyor musunuz?'
      );
    });
    return () => registerCloseGuard(windowId, null);
  }, [isDirty, registerCloseGuard, windowId]);

  const loadCloudTextFile = useCallback(
    async (filePath: string, name: string) => {
      if (!desktopCode) return;
      setStatus('loading');
      setStatusMessage(`"${name}" yükleniyor...`);
      try {
        const text = await downloadFileTextApi(desktopCode, filePath);
        const parts = filePath.split('/');
        const folder = parts.length > 1 ? parts.slice(0, -1).join('/') : 'Belgeler';
        setTargetFolder(folder);
        setFileName(name);
        setContent(text);
        setSavedContent(text);
        setStatus('saved');
        setStatusMessage(`"${filePath}" yüklendi`);
      } catch (err) {
        const msg =
          err instanceof ClientApiError ? err.message : 'Dosya açılamadı.';
        setStatus('error');
        setStatusMessage(msg);
        toast.error(msg);
      }
    },
    [desktopCode]
  );

  useEffect(() => {
    if (!launchProps?.openFilePath || !launchProps?.openFileName) return;
    const path = launchProps.openFilePath;
    const name = launchProps.openFileName;
    const timer = window.setTimeout(() => {
      void loadCloudTextFile(path, name);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [launchProps?.nonce, launchProps?.openFileName, launchProps?.openFilePath, loadCloudTextFile]);

  const handleSave = async () => {
    if (!desktopCode) return;
    let finalName = fileName.trim();
    if (!finalName) {
      toast.error('Lütfen geçerli bir dosya adı girin.');
      return;
    }
    if (!finalName.includes('.')) {
      finalName = `${finalName}.txt`;
      setFileName(finalName);
    }

    setStatus('saving');
    setStatusMessage('Buluta kaydediliyor...');
    try {
      const fileObj = new File([content], finalName, {
        type: 'text/plain; charset=utf-8',
      });
      await uploadFilesApi(desktopCode, targetFolder, [fileObj], quota.usedBytes);
      setSavedContent(content);
      setStatus('saved');
      setStatusMessage(`"${targetFolder}/${finalName}" kaydedildi`);
      toast.success(`"${finalName}" ${targetFolder} klasörüne kaydedildi.`);
      notifyFsChanged();
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'Dosya buluta kaydedilemedi.';
      setStatus('error');
      setStatusMessage(msg);
      toast.error(msg);
    }
  };

  const fetchBelgelerFiles = async () => {
    if (!desktopCode) return;
    setLoadingFiles(true);
    try {
      const listing = await listDirectoryApi(desktopCode, 'Belgeler');
      setBelgelerFiles(
        listing.files.filter(
          (f) => f.kind === 'text' || f.kind === 'json' || f.extension === ''
        )
      );
      setOpenPickerOpen(true);
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'Belgeler klasörü listelenemedi.';
      toast.error(msg);
    } finally {
      setLoadingFiles(false);
    }
  };

  const executeNewFile = () => {
    setTargetFolder('Belgeler');
    setFileName('YeniNot.txt');
    setContent('');
    setSavedContent('');
    setStatus('saved');
    setStatusMessage('Yeni dosya oluşturuldu');
  };

  return (
    <div className="relative flex h-full flex-col" data-testid="notepad-app">
      {/* Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2.5 ${
          isDark ? 'border-white/10 bg-slate-950/40' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="notepad-new-btn"
            onClick={() => {
              if (isDirty) {
                setPendingAction('new');
              } else {
                executeNewFile();
              }
            }}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
              isDark
                ? 'border-white/10 bg-white/5 hover:bg-white/10'
                : 'border-slate-300 bg-white hover:bg-slate-100'
            }`}
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Yeni</span>
          </button>

          <button
            type="button"
            data-testid="notepad-open-btn"
            disabled={loadingFiles}
            onClick={() => {
              if (isDirty) {
                setPendingAction('open');
              } else {
                void fetchBelgelerFiles();
              }
            }}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
              isDark
                ? 'border-white/10 bg-white/5 hover:bg-white/10'
                : 'border-slate-300 bg-white hover:bg-slate-100'
            }`}
          >
            {loadingFiles ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
            )}
            <span>Aç (Belgeler)</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            data-testid="notepad-filename-input"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            placeholder="dosya-adi.txt"
            className={`h-8 w-40 rounded-lg border px-2.5 text-xs outline-none sm:w-48 ${
              isDark
                ? 'border-white/15 bg-slate-950 text-white focus:border-sky-400'
                : 'border-slate-300 bg-white text-slate-900 focus:border-sky-500'
            }`}
          />

          <button
            type="button"
            data-testid="notepad-save-btn"
            disabled={status === 'saving' || status === 'loading'}
            onClick={() => void handleSave()}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white transition hover:bg-amber-500 disabled:opacity-50"
          >
            {status === 'saving' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Kaydet</span>
          </button>
        </div>
      </div>

      {/* Unsaved Changes Warning Banner */}
      {isDirty && (
        <div
          data-testid="notepad-dirty-banner"
          className="flex items-center justify-between border-b border-amber-500/30 bg-amber-500/15 px-3.5 py-1.5 text-[11px] text-amber-300"
        >
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" />
            Kaydedilmemiş değişiklikler mevcut ({targetFolder}/{fileName})
          </span>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="font-semibold underline hover:text-white"
          >
            Şimdi Kaydet
          </button>
        </div>
      )}

      {/* Textarea Editor */}
      <textarea
        data-testid="notepad-textarea"
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          setStatus('dirty');
        }}
        placeholder="Notunuzu buraya yazın..."
        spellCheck={false}
        className={`os-scroll min-h-0 flex-1 resize-none p-4 font-mono text-sm leading-relaxed outline-none ${
          isDark
            ? 'bg-slate-950/60 text-slate-100 placeholder-slate-500'
            : 'bg-white text-slate-900 placeholder-slate-400'
        }`}
      />

      {/* Footer Status Bar */}
      <div
        className={`flex items-center justify-between border-t px-3.5 py-1.5 text-[11px] ${
          isDark
            ? 'border-white/10 bg-slate-950/60 text-slate-400'
            : 'border-slate-200 bg-slate-100 text-slate-600'
        }`}
      >
        <div className="flex items-center gap-1.5" data-testid="notepad-status">
          {status === 'saving' || status === 'loading' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
          ) : isDirty ? (
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          )}
          <span>{isDirty ? 'Kaydedilmemiş değişiklikler' : statusMessage}</span>
        </div>

        <div className="tabular-nums">
          {content.length} karakter · {content ? content.split('\n').length : 0} satır ·{' '}
          {targetFolder}
        </div>
      </div>

      {/* Cloud Belgeler Picker Modal */}
      {openPickerOpen && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setOpenPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-2xl border p-4 shadow-2xl ${
              isDark
                ? 'border-white/15 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <h3 className="text-xs font-bold">Belgeler Klasöründen Aç</h3>
            <div className="os-scroll mt-3 max-h-60 space-y-1.5 overflow-y-auto">
              {belgelerFiles.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Belgeler klasöründe açılabilir metin dosyası bulunamadı.
                </p>
              ) : (
                belgelerFiles.map((file) => (
                  <button
                    key={file.path}
                    type="button"
                    data-testid={`notepad-pick-${file.name}`}
                    onClick={() => {
                      setOpenPickerOpen(false);
                      void loadCloudTextFile(file.path, file.name);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition ${
                      isDark
                        ? 'border-white/10 bg-white/5 hover:bg-white/10'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <FileText className="h-4 w-4 shrink-0 text-amber-400" />
                    <span className="truncate font-medium">{file.name}</span>
                  </button>
                ))
              )}
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setOpenPickerOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:bg-white/10"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Changes Confirm Modal */}
      {pendingAction && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setPendingAction(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-2xl border p-4 shadow-2xl ${
              isDark
                ? 'border-white/15 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <h3 className="text-xs font-bold text-amber-400">
              Kaydedilmemiş Değişiklikler
            </h3>
            <p className="mt-2 text-xs text-slate-400">
              Mevcut notta kaydedilmemiş değişiklikler var. Devam ederseniz bu
              değişiklikler kaybolacaktır.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:bg-white/10"
              >
                İptal
              </button>
              <button
                type="button"
                data-testid="notepad-discard-confirm"
                onClick={() => {
                  const act = pendingAction;
                  setPendingAction(null);
                  if (act === 'new') {
                    executeNewFile();
                  } else {
                    void fetchBelgelerFiles();
                  }
                }}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
              >
                Değişiklikleri Yoksay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
