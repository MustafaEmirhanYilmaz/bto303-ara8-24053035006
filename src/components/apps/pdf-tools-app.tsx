'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CloudUpload,
  Download,
  FilePlus2,
  FileStack,
  FolderOpen,
  Loader2,
  Scissors,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { CloudFileItem, WindowLaunchProps } from '@/types/os';
import { useOs } from '@/lib/os-context';
import { formatBytes } from '@/lib/storage/constants';
import {
  ClientApiError,
  downloadFileBytesApi,
  listDirectoryApi,
  uploadFilesApi,
} from '@/lib/storage/client';

interface LoadedPdfEntry {
  id: string;
  name: string;
  bytes: Uint8Array;
  pageCount: number;
}

function parsePageRange(input: string, maxPages: number): number[] {
  const cleaned = input.trim();
  if (!cleaned) {
    throw new Error('Lütfen bir sayfa aralığı girin (ör. 1-3, 5).');
  }
  const tokens = cleaned.split(',').map((t) => t.trim()).filter(Boolean);
  if (tokens.length === 0) {
    throw new Error('Geçerli bir sayfa aralığı girin.');
  }

  const indices: number[] = [];
  const seen = new Set<number>();

  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      const page = Number(token);
      if (page < 1 || page > maxPages) {
        throw new Error(
          `${page}. sayfa geçersiz. Bu PDF toplam ${maxPages} sayfadır.`
        );
      }
      if (!seen.has(page - 1)) {
        seen.add(page - 1);
        indices.push(page - 1);
      }
      continue;
    }

    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end > maxPages || start > end) {
        throw new Error(
          `"${token}" aralığı geçersiz. Sayfa numaraları 1-${maxPages} arasında ve artan sırada olmalıdır.`
        );
      }
      for (let p = start; p <= end; p++) {
        if (!seen.has(p - 1)) {
          seen.add(p - 1);
          indices.push(p - 1);
        }
      }
      continue;
    }

    throw new Error(
      `"${token}" ifadesi anlaşılamadı. Örnek format: 1-3, 5, 7-9`
    );
  }

  return indices;
}

export function PdfToolsApp({ launchProps }: { launchProps?: WindowLaunchProps }) {
  const { desktopCode, settings, quota, notifyFsChanged } = useOs();
  const isDark = settings.theme === 'dark';

  const [mode, setMode] = useState<'merge' | 'split'>('merge');
  const [pdfs, setPdfs] = useState<LoadedPdfEntry[]>([]);
  const [splitTargetId, setSplitTargetId] = useState<string>('');
  const [pageRangeInput, setPageRangeInput] = useState<string>('1');
  const [outputName, setOutputName] = useState<string>('birlestirilmis.pdf');
  const [processingMsg, setProcessingMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultPdf, setResultPdf] = useState<{
    name: string;
    bytes: Uint8Array;
    pageCount: number;
  } | null>(null);
  const [savingCloud, setSavingCloud] = useState(false);

  // Cloud picker
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [cloudPdfs, setCloudPdfs] = useState<CloudFileItem[]>([]);
  const [loadingCloudList, setLoadingCloudList] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const addPdfBytes = useCallback(async (name: string, buffer: ArrayBuffer) => {
    const bytes = new Uint8Array(buffer);
    let doc: PDFDocument;
    try {
      doc = await PDFDocument.load(bytes);
    } catch {
      throw new Error(
        `"${name}" dosyası geçerli bir PDF değil veya şifre korumalı.`
      );
    }
    const pageCount = doc.getPageCount();
    if (pageCount === 0) {
      throw new Error(`"${name}" dosyasında hiç sayfa bulunamadı.`);
    }
    const id = `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry: LoadedPdfEntry = { id, name, bytes, pageCount };
    setPdfs((prev) => {
      const next = [...prev, entry];
      return next;
    });
    setSplitTargetId((curr) => curr || id);
    return entry;
  }, []);

  // Load file if opened from Desktop or File Explorer
  useEffect(() => {
    if (!desktopCode || !launchProps?.openFilePath || !launchProps?.openFileName) {
      return;
    }
    const openPath = launchProps.openFilePath;
    const openName = launchProps.openFileName;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setProcessingMsg(`"${openName}" buluttan yükleniyor...`);
      setErrorMsg(null);
      downloadFileBytesApi(desktopCode, openPath)
        .then((buf) => {
          if (cancelled) return;
          return addPdfBytes(openName, buf);
        })
        .then((entry) => {
          if (!cancelled && entry) {
            setMode('split');
            setSplitTargetId(entry.id);
            setPageRangeInput(`1-${entry.pageCount}`);
            setOutputName(`bolunmus-${entry.name}`);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            const msg = err instanceof Error ? err.message : 'PDF yüklenemedi.';
            setErrorMsg(msg);
          }
        })
        .finally(() => {
          if (!cancelled) setProcessingMsg(null);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    addPdfBytes,
    desktopCode,
    launchProps?.nonce,
    launchProps?.openFileName,
    launchProps?.openFilePath,
  ]);

  const handleLocalFilePick = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setProcessingMsg('PDF dosyaları tarayıcıda inceleniyor...');
    try {
      for (const file of Array.from(fileList)) {
        const buffer = await file.arrayBuffer();
        await addPdfBytes(file.name, buffer);
      }
      setResultPdf(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF dosyası okunamadı.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setProcessingMsg(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const openCloudPdfPicker = async () => {
    if (!desktopCode) return;
    setLoadingCloudList(true);
    try {
      const listing = await listDirectoryApi(desktopCode, 'Belgeler');
      setCloudPdfs(listing.files.filter((f) => f.kind === 'pdf'));
      setCloudModalOpen(true);
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'Belgeler klasörü okunamadı.';
      toast.error(msg);
    } finally {
      setLoadingCloudList(false);
    }
  };

  const handlePickCloudPdf = async (item: CloudFileItem) => {
    if (!desktopCode) return;
    setCloudModalOpen(false);
    setErrorMsg(null);
    setProcessingMsg(`"${item.name}" buluttan yükleniyor...`);
    try {
      const buf = await downloadFileBytesApi(desktopCode, item.path);
      await addPdfBytes(item.name, buf);
      setResultPdf(null);
      toast.success(`"${item.name}" çalışma listesine eklendi.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bulut PDF açılamadı.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setProcessingMsg(null);
    }
  };

  const movePdf = (index: number, delta: -1 | 1) => {
    setPdfs((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
    setResultPdf(null);
  };

  const removePdf = (id: string) => {
    setPdfs((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (splitTargetId === id) {
        setSplitTargetId(next[0]?.id ?? '');
      }
      return next;
    });
    setResultPdf(null);
  };

  const handleMerge = async () => {
    if (pdfs.length < 2) {
      setErrorMsg('Birleştirmek için en az 2 PDF dosyası ekleyin.');
      return;
    }
    setErrorMsg(null);
    setResultPdf(null);
    setProcessingMsg('PDF sayfaları tarayıcıda birleştiriliyor...');
    try {
      const merged = await PDFDocument.create();
      for (let i = 0; i < pdfs.length; i++) {
        const entry = pdfs[i];
        setProcessingMsg(
          `İşleniyor (${i + 1}/${pdfs.length}): ${entry.name}...`
        );
        const src = await PDFDocument.load(entry.bytes);
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((page) => merged.addPage(page));
      }
      const bytes = await merged.save();
      const finalName = outputName.trim().endsWith('.pdf')
        ? outputName.trim()
        : `${outputName.trim() || 'birlestirilmis'}.pdf`;

      setResultPdf({
        name: finalName,
        bytes,
        pageCount: merged.getPageCount(),
      });
      toast.success(
        `${pdfs.length} PDF başarıyla birleştirildi (${merged.getPageCount()} sayfa).`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? `PDF birleştirme hatası: ${err.message}`
          : 'PDF dosyaları birleştirilemedi.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setProcessingMsg(null);
    }
  };

  const handleSplit = async () => {
    const target = pdfs.find((p) => p.id === splitTargetId) || pdfs[0];
    if (!target) {
      setErrorMsg('Bölmek için önce bir PDF dosyası ekleyin.');
      return;
    }
    setErrorMsg(null);
    setResultPdf(null);
    setProcessingMsg('Seçilen sayfalar yeni PDF olarak oluşturuluyor...');
    try {
      const indices = parsePageRange(pageRangeInput, target.pageCount);
      const src = await PDFDocument.load(target.bytes);
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(src, indices);
      copied.forEach((page) => outDoc.addPage(page));
      const bytes = await outDoc.save();
      const rawName = outputName.trim() || `bolunmus-${target.name}`;
      const finalName = rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`;

      setResultPdf({
        name: finalName,
        bytes,
        pageCount: outDoc.getPageCount(),
      });
      toast.success(
        `${outDoc.getPageCount()} sayfalık yeni PDF başarıyla oluşturuldu.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF bölme işlemi başarısız.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setProcessingMsg(null);
    }
  };

  const handleDownloadResult = () => {
    if (!resultPdf) return;
    const blob = new Blob([new Uint8Array(resultPdf.bytes)], {
      type: 'application/pdf',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = resultPdf.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSaveResultToCloud = async () => {
    if (!resultPdf || !desktopCode) return;
    setSavingCloud(true);
    setErrorMsg(null);
    try {
      const file = new File([new Uint8Array(resultPdf.bytes)], resultPdf.name, {
        type: 'application/pdf',
      });
      await uploadFilesApi(desktopCode, 'Belgeler', [file], quota.usedBytes);
      toast.success(`"${resultPdf.name}" Belgeler klasörüne kaydedildi.`);
      notifyFsChanged();
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'PDF buluta kaydedilemedi.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSavingCloud(false);
    }
  };

  const activeSplitPdf = pdfs.find((p) => p.id === splitTargetId) || pdfs[0];

  return (
    <div
      className="relative flex h-full flex-col gap-3.5 p-4"
      data-testid="pdf-tools-app"
    >
      {/* Mode Switch + File Sources */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`inline-flex rounded-xl border p-1 ${
            isDark ? 'border-white/10 bg-slate-950/60' : 'border-slate-200 bg-slate-100'
          }`}
        >
          <button
            type="button"
            data-testid="pdf-mode-merge"
            onClick={() => {
              setMode('merge');
              setOutputName('birlestirilmis.pdf');
              setResultPdf(null);
              setErrorMsg(null);
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'merge'
                ? 'bg-rose-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileStack className="h-3.5 w-3.5" />
            <span>PDF Birleştir</span>
          </button>
          <button
            type="button"
            data-testid="pdf-mode-split"
            onClick={() => {
              setMode('split');
              setOutputName('bolunmus.pdf');
              setResultPdf(null);
              setErrorMsg(null);
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'split'
                ? 'bg-rose-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Scissors className="h-3.5 w-3.5" />
            <span>PDF Böl / Sayfa Ayır</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            data-testid="pdf-local-input"
            className="hidden"
            onChange={(e) => void handleLocalFilePick(e.target.files)}
          />
          <button
            type="button"
            data-testid="pdf-add-local-btn"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-8 items-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white transition hover:bg-sky-500"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Cihazdan PDF Seç</span>
          </button>
          <button
            type="button"
            data-testid="pdf-add-cloud-btn"
            disabled={loadingCloudList}
            onClick={() => void openCloudPdfPicker()}
            className={`flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
              isDark
                ? 'border-white/15 bg-white/5 hover:bg-white/10'
                : 'border-slate-300 bg-white hover:bg-slate-100'
            }`}
          >
            {loadingCloudList ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
            )}
            <span>Belgeler&apos;den Ekle</span>
          </button>
        </div>
      </div>

      {/* Info: Client-side processing notice */}
      <p className="text-[11px] text-slate-400">
        Tüm PDF birleştirme ve bölme işlemleri doğrudan tarayıcınızda{' '}
        <span className="font-mono text-sky-400">pdf-lib</span> ile gerçekleştirilir.
        Yalnızca &ldquo;Belgeler Klasörüne Kaydet&rdquo; dediğinizde buluta aktarılır.
      </p>

      {/* Status / Error */}
      {processingMsg && (
        <div
          data-testid="pdf-processing"
          className="flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/15 px-3 py-2 text-xs text-sky-300"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{processingMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          data-testid="pdf-error"
          className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-5">
        {/* Left: Loaded PDFs List */}
        <div
          className={`os-scroll flex flex-col overflow-auto rounded-2xl border p-3 md:col-span-3 ${
            isDark ? 'border-white/10 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold">
              Seçili PDF Dosyaları ({pdfs.length})
            </span>
            {pdfs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPdfs([]);
                  setResultPdf(null);
                }}
                className="text-[11px] text-rose-400 hover:underline"
              >
                Listeyi Temizle
              </button>
            )}
          </div>

          {pdfs.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
              <FileStack className="mb-2 h-8 w-8 text-rose-400/70" />
              <p className="font-medium">Henüz PDF eklenmedi</p>
              <p className="mt-1 text-[11px]">
                Yukarıdaki düğmelerle cihazınızdan veya Belgeler klasöründen PDF
                seçin.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {pdfs.map((entry, idx) => {
                const isSplitSelected =
                  mode === 'split' && activeSplitPdf?.id === entry.id;
                return (
                  <div
                    key={entry.id}
                    data-testid={`pdf-item-${idx}`}
                    onClick={() => {
                      if (mode === 'split') {
                        setSplitTargetId(entry.id);
                        setPageRangeInput(`1-${entry.pageCount}`);
                      }
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                      isSplitSelected
                        ? 'border-rose-400 bg-rose-500/15'
                        : isDark
                          ? 'border-white/10 bg-white/5'
                          : 'border-slate-200 bg-white'
                    } ${mode === 'split' ? 'cursor-pointer' : ''}`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {idx + 1}. {entry.name}
                      </p>
                      <p className="tabular-nums text-[11px] text-slate-400">
                        {entry.pageCount} sayfa · {formatBytes(entry.bytes.byteLength)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {mode === 'merge' && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePdf(idx, -1)}
                            title="Yukarı Taşı"
                            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === pdfs.length - 1}
                            onClick={() => movePdf(idx, 1)}
                            title="Aşağı Taşı"
                            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removePdf(entry.id);
                        }}
                        title="Listeden Kaldır"
                        className="rounded-lg p-1 text-rose-400 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Action & Result Panel */}
        <div
          className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 md:col-span-2 ${
            isDark ? 'border-white/10 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="space-y-3">
            {mode === 'split' && (
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Sayfa Aralığı{' '}
                  {activeSplitPdf ? `(1-${activeSplitPdf.pageCount})` : ''}
                </label>
                <input
                  type="text"
                  data-testid="pdf-page-range-input"
                  value={pageRangeInput}
                  onChange={(e) => setPageRangeInput(e.target.value)}
                  placeholder="Örn: 1-2, 4"
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                    isDark
                      ? 'border-white/15 bg-slate-900 text-white focus:border-rose-400'
                      : 'border-slate-300 bg-white text-slate-900 focus:border-rose-500'
                  }`}
                />
                <p className="mt-1 text-[10px] text-slate-400">
                  Tekil sayfalar veya aralıkları virgülle ayırın (ör. 1-3, 5).
                </p>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Çıktı Dosya Adı
              </label>
              <input
                type="text"
                data-testid="pdf-output-name-input"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                  isDark
                    ? 'border-white/15 bg-slate-900 text-white focus:border-rose-400'
                    : 'border-slate-300 bg-white text-slate-900 focus:border-rose-500'
                }`}
              />
            </div>

            <button
              type="button"
              data-testid="pdf-execute-btn"
              disabled={Boolean(processingMsg) || pdfs.length === 0}
              onClick={() => void (mode === 'merge' ? handleMerge() : handleSplit())}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:from-rose-400 hover:to-red-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {mode === 'merge' ? (
                <>
                  <FileStack className="h-4 w-4" />
                  <span>PDF&apos;leri Birleştir</span>
                </>
              ) : (
                <>
                  <Scissors className="h-4 w-4" />
                  <span>Seçili Sayfaları Ayır</span>
                </>
              )}
            </button>
          </div>

          {/* Generated Result Actions */}
          {resultPdf && (
            <div
              data-testid="pdf-result-box"
              className="space-y-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3"
            >
              <div className="flex items-start gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="font-semibold">{resultPdf.name} hazır</p>
                  <p className="tabular-nums text-[11px] text-emerald-200/80">
                    {resultPdf.pageCount} sayfa ·{' '}
                    {formatBytes(resultPdf.bytes.byteLength)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  data-testid="pdf-download-result"
                  onClick={handleDownloadResult}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Bilgisayara İndir</span>
                </button>
                <button
                  type="button"
                  data-testid="pdf-save-cloud"
                  disabled={savingCloud}
                  onClick={() => void handleSaveResultToCloud()}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
                >
                  {savingCloud ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CloudUpload className="h-3.5 w-3.5" />
                  )}
                  <span>Belgeler Klasörüne Kaydet</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cloud Belgeler PDF Picker Modal */}
      {cloudModalOpen && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setCloudModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-2xl border p-4 shadow-2xl ${
              isDark
                ? 'border-white/15 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <h3 className="text-xs font-bold">Belgeler Klasöründeki PDF&apos;ler</h3>
            <div className="os-scroll mt-3 max-h-60 space-y-1.5 overflow-y-auto">
              {cloudPdfs.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Belgeler klasöründe PDF dosyası bulunamadı.
                </p>
              ) : (
                cloudPdfs.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => void handlePickCloudPdf(item)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                      isDark
                        ? 'border-white/10 bg-white/5 hover:bg-white/10'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate font-medium">{item.name}</span>
                    <span className="tabular-nums text-[10px] text-slate-400">
                      {formatBytes(item.size)}
                    </span>
                  </button>
                ))
              )}
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setCloudModalOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:bg-white/10"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
