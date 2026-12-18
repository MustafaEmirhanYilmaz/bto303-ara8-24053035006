'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Link2Off,
  Loader2,
  Sparkles,
  Upload,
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

export function ImageResizerApp({
  launchProps,
}: {
  launchProps?: WindowLaunchProps;
}) {
  const { desktopCode, settings, quota, notifyFsChanged } = useOs();
  const isDark = settings.theme === 'dark';

  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState<string>('gorsel');
  const [origDims, setOrigDims] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });
  const [origSize, setOrigSize] = useState<number>(0);

  const [targetW, setTargetW] = useState<number>(800);
  const [targetH, setTargetH] = useState<number>(600);
  const [keepAspect, setKeepAspect] = useState<boolean>(true);
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [quality, setQuality] = useState<number>(85);

  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputPreviewUrl, setOutputPreviewUrl] = useState<string | null>(null);
  const [outputFileName, setOutputFileName] = useState<string>('gorsel-yeni.jpg');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);

  // Cloud picker
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [cloudImages, setCloudImages] = useState<CloudFileItem[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sourceImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  useEffect(() => {
    return () => {
      if (outputPreviewUrl) URL.revokeObjectURL(outputPreviewUrl);
    };
  }, [outputPreviewUrl]);

  const loadImageBlob = useCallback((blob: Blob, name: string) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new window.Image();
    img.onload = () => {
      sourceImgRef.current = img;
      setSourceUrl(objectUrl);
      const base = name.replace(/\.[^.]+$/, '') || 'gorsel';
      setSourceName(base);
      setOrigDims({ w: img.naturalWidth, h: img.naturalHeight });
      setOrigSize(blob.size);
      setTargetW(img.naturalWidth);
      setTargetH(img.naturalHeight);
      setOutputBlob(null);
      setOutputPreviewUrl(null);
      setErrorMsg(null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setErrorMsg(`"${name}" dosyası geçerli bir görsel olarak yüklenemedi.`);
    };
    img.src = objectUrl;
  }, []);

  useEffect(() => {
    if (!desktopCode || !launchProps?.openFilePath || !launchProps?.openFileName) {
      return;
    }
    let cancelled = false;
    downloadFileBytesApi(desktopCode, launchProps.openFilePath)
      .then((buf) => {
        if (cancelled) return;
        loadImageBlob(new Blob([buf]), launchProps.openFileName!);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Görsel yüklenemedi.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    desktopCode,
    launchProps?.nonce,
    launchProps?.openFileName,
    launchProps?.openFilePath,
    loadImageBlob,
  ]);

  const handleLocalFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Lütfen geçerli bir resim dosyası (PNG, JPEG, WebP) seçin.');
      return;
    }
    loadImageBlob(file, file.name);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleWidthChange = (raw: string) => {
    const val = Math.max(1, Math.min(8000, Number(raw) || 1));
    setTargetW(val);
    if (keepAspect && origDims.w > 0 && origDims.h > 0) {
      setTargetH(Math.max(1, Math.round((val * origDims.h) / origDims.w)));
    }
  };

  const handleHeightChange = (raw: string) => {
    const val = Math.max(1, Math.min(8000, Number(raw) || 1));
    setTargetH(val);
    if (keepAspect && origDims.w > 0 && origDims.h > 0) {
      setTargetW(Math.max(1, Math.round((val * origDims.w) / origDims.h)));
    }
  };

  const handleRenderNewImage = () => {
    const img = sourceImgRef.current;
    if (!img) {
      setErrorMsg('Önce bir resim yükleyin.');
      return;
    }
    if (targetW < 1 || targetH < 1 || targetW > 8000 || targetH > 8000) {
      setErrorMsg('Genişlik ve yükseklik 1 ile 8000 piksel arasında olmalıdır.');
      return;
    }

    setProcessing(true);
    setErrorMsg(null);

    try {
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D bağlamı başlatılamadı.');
      }
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, targetW, targetH);

      canvas.toBlob(
        (blob) => {
          setProcessing(false);
          if (!blob) {
            setErrorMsg('Görsel oluşturulamadı.');
            return;
          }
          const ext = format === 'image/png' ? 'png' : 'jpg';
          const outName = `${sourceName}-${targetW}x${targetH}.${ext}`;
          setOutputBlob(blob);
          setOutputFileName(outName);
          setOutputPreviewUrl(URL.createObjectURL(blob));
          toast.success(
            `Yeni görsel oluşturuldu (${targetW}×${targetH}, ${formatBytes(blob.size)}).`
          );
        },
        format,
        format === 'image/jpeg' ? quality / 100 : undefined
      );
    } catch (err) {
      setProcessing(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'Görsel işleme başarısız oldu.'
      );
    }
  };

  const handleDownload = () => {
    if (!outputBlob || !outputPreviewUrl) return;
    const a = document.createElement('a');
    a.href = outputPreviewUrl;
    a.download = outputFileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleSaveToCloud = async () => {
    if (!outputBlob || !desktopCode) return;
    setSavingCloud(true);
    setErrorMsg(null);
    try {
      const file = new File([outputBlob], outputFileName, { type: format });
      await uploadFilesApi(desktopCode, 'Resimler', [file], quota.usedBytes);
      toast.success(`"${outputFileName}" Resimler klasörüne kaydedildi.`);
      notifyFsChanged();
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'Görsel Resimler klasörüne kaydedilemedi.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSavingCloud(false);
    }
  };

  const openCloudImagesPicker = async () => {
    if (!desktopCode) return;
    setLoadingCloud(true);
    try {
      const listing = await listDirectoryApi(desktopCode, 'Resimler');
      setCloudImages(listing.files.filter((f) => f.kind === 'image'));
      setCloudModalOpen(true);
    } catch (err) {
      toast.error(
        err instanceof ClientApiError ? err.message : 'Resimler klasörü açılamadı.'
      );
    } finally {
      setLoadingCloud(false);
    }
  };

  return (
    <div
      className="relative flex h-full flex-col gap-3.5 p-4"
      data-testid="image-resizer-app"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            data-testid="img-local-input"
            className="hidden"
            onChange={(e) => handleLocalFileChange(e.target.files?.[0])}
          />
          <button
            type="button"
            data-testid="img-upload-btn"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-8 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-500"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Resim Yükle</span>
          </button>

          <button
            type="button"
            data-testid="img-cloud-btn"
            disabled={loadingCloud}
            onClick={() => void openCloudImagesPicker()}
            className={`flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
              isDark
                ? 'border-white/15 bg-white/5 hover:bg-white/10'
                : 'border-slate-300 bg-white hover:bg-slate-100'
            }`}
          >
            {loadingCloud ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FolderOpen className="h-3.5 w-3.5 text-emerald-400" />
            )}
            <span>Resimler&apos;den Seç</span>
          </button>
        </div>

        {origDims.w > 0 && (
          <span className="tabular-nums text-xs text-slate-400">
            Orijinal: {origDims.w}×{origDims.h} px ({formatBytes(origSize)})
          </span>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          data-testid="img-error"
          className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-5">
        {/* Preview Area */}
        <div
          className={`flex flex-col items-center justify-center overflow-hidden rounded-2xl border p-3 md:col-span-3 ${
            isDark ? 'border-white/10 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
          }`}
        >
          {outputPreviewUrl || sourceUrl ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2">
              <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={outputPreviewUrl || sourceUrl || ''}
                  alt="Görsel önizleme"
                  data-testid="img-preview"
                  className="max-h-full max-w-full rounded-xl object-contain shadow-lg"
                />
              </div>
              <p className="text-[11px] text-slate-400">
                {outputPreviewUrl
                  ? `Yeni Görsel Önizleme: ${targetW}×${targetH} px`
                  : `Orijinal Önizleme: ${origDims.w}×${origDims.h} px`}
              </p>
            </div>
          ) : (
            <div className="text-center text-xs text-slate-400">
              <ImageIcon className="mx-auto mb-2 h-10 w-10 text-emerald-400/70" />
              <p className="font-semibold">Görsel seçilmedi</p>
              <p className="mt-1 text-[11px]">
                Canvas API ile boyutlandırmak için bir görsel yükleyin.
              </p>
            </div>
          )}
        </div>

        {/* Controls Panel */}
        <div
          className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 md:col-span-2 ${
            isDark ? 'border-white/10 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold">
                  Genişlik (px)
                </label>
                <input
                  type="number"
                  min={1}
                  max={8000}
                  data-testid="img-width-input"
                  value={targetW}
                  onChange={(e) => handleWidthChange(e.target.value)}
                  className={`w-full rounded-xl border px-2.5 py-1.5 text-xs outline-none ${
                    isDark
                      ? 'border-white/15 bg-slate-900 text-white focus:border-emerald-400'
                      : 'border-slate-300 bg-white text-slate-900 focus:border-emerald-500'
                  }`}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold">
                  Yükseklik (px)
                </label>
                <input
                  type="number"
                  min={1}
                  max={8000}
                  data-testid="img-height-input"
                  value={targetH}
                  onChange={(e) => handleHeightChange(e.target.value)}
                  className={`w-full rounded-xl border px-2.5 py-1.5 text-xs outline-none ${
                    isDark
                      ? 'border-white/15 bg-slate-900 text-white focus:border-emerald-400'
                      : 'border-slate-300 bg-white text-slate-900 focus:border-emerald-500'
                  }`}
                />
              </div>
            </div>

            <button
              type="button"
              data-testid="img-aspect-toggle"
              onClick={() => setKeepAspect((prev) => !prev)}
              className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${
                keepAspect
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : isDark
                    ? 'border-white/10 bg-white/5 text-slate-400'
                    : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <span>En-boy oranını koru</span>
              {keepAspect ? (
                <Link2 className="h-3.5 w-3.5" />
              ) : (
                <Link2Off className="h-3.5 w-3.5" />
              )}
            </button>

            <div>
              <label className="mb-1 block text-[11px] font-semibold">
                Çıktı Formatı
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['image/jpeg', 'image/png'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    data-testid={`img-format-${fmt === 'image/jpeg' ? 'jpeg' : 'png'}`}
                    onClick={() => setFormat(fmt)}
                    className={`rounded-xl border py-1.5 text-xs font-semibold transition ${
                      format === fmt
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : isDark
                          ? 'border-white/10 bg-white/5 text-slate-400'
                          : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {fmt === 'image/jpeg' ? 'JPEG' : 'PNG'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-semibold">Kalite</span>
                <span className="tabular-nums text-slate-400">
                  {format === 'image/png' ? 'Kayıpsız (PNG)' : `%${quality}`}
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                disabled={format === 'image/png'}
                data-testid="img-quality-slider"
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-emerald-500 disabled:opacity-40"
              />
            </div>

            <button
              type="button"
              data-testid="img-generate-btn"
              disabled={!sourceUrl || processing}
              onClick={handleRenderNewImage}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-500/20 transition hover:from-emerald-400 hover:to-teal-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              <span>Yeni Resmi Oluştur</span>
            </button>
          </div>

          {outputBlob && (
            <div
              data-testid="img-result-box"
              className="space-y-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3"
            >
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{outputFileName}</p>
                  <p className="tabular-nums text-[10px]">
                    {formatBytes(outputBlob.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="img-download-btn"
                onClick={handleDownload}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" />
                <span>İndir</span>
              </button>
              <button
                type="button"
                data-testid="img-save-cloud-btn"
                disabled={savingCloud}
                onClick={() => void handleSaveToCloud()}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
              >
                {savingCloud ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="h-3.5 w-3.5" />
                )}
                <span>Resimler Klasörüne Kaydet</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Cloud Resimler Picker Modal */}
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
            <h3 className="text-xs font-bold">Resimler Klasöründeki Görseller</h3>
            <div className="os-scroll mt-3 max-h-60 space-y-1.5 overflow-y-auto">
              {cloudImages.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Resimler klasöründe görsel bulunamadı.
                </p>
              ) : (
                cloudImages.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => {
                      setCloudModalOpen(false);
                      if (!desktopCode) return;
                      downloadFileBytesApi(desktopCode, item.path)
                        .then((buf) => loadImageBlob(new Blob([buf]), item.name))
                        .catch((err) =>
                          setErrorMsg(
                            err instanceof Error ? err.message : 'Görsel açılamadı.'
                          )
                        );
                    }}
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
