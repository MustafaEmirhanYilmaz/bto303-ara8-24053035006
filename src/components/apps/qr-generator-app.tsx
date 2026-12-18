'use client';

import React, { useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  CloudUpload,
  Download,
  Loader2,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { useOs } from '@/lib/os-context';
import { ClientApiError, uploadFilesApi } from '@/lib/storage/client';

export function QrGeneratorApp() {
  const { desktopCode, settings, quota, notifyFsChanged } = useOs();
  const isDark = settings.theme === 'dark';

  const [text, setText] = useState<string>('');
  const [size, setSize] = useState<number>(320);
  const [ecLevel, setEcLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [darkColor, setDarkColor] = useState<string>('#0f172a');
  const [lightColor, setLightColor] = useState<string>('#ffffff');
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generating, setGenerating] = useState<boolean>(false);
  const [savingCloud, setSavingCloud] = useState<boolean>(false);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setErrorMsg('Lütfen QR kod oluşturmak için bir metin veya URL girin.');
      setDataUrl(null);
      return;
    }

    setErrorMsg(null);
    setGenerating(true);
    try {
      const url = await QRCode.toDataURL(trimmed, {
        width: size,
        margin: 2,
        errorCorrectionLevel: ecLevel,
        color: {
          dark: darkColor,
          light: lightColor,
        },
      });
      setDataUrl(url);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'QR kod oluşturulamadı.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPng = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `kuvarz-qr-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleSaveToResimler = async () => {
    if (!dataUrl || !desktopCode) return;
    setSavingCloud(true);
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `qr-${Date.now()}.png`, { type: 'image/png' });
      await uploadFilesApi(desktopCode, 'Resimler', [file], quota.usedBytes);
      toast.success('QR kod Resimler klasörüne kaydedildi.');
      notifyFsChanged();
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'QR kod buluta kaydedilemedi.';
      toast.error(msg);
    } finally {
      setSavingCloud(false);
    }
  };

  return (
    <div
      className="grid h-full grid-cols-1 gap-4 p-4 md:grid-cols-2"
      data-testid="qr-generator-app"
    >
      {/* Left: Form */}
      <form onSubmit={handleGenerate} className="flex flex-col justify-between gap-4">
        <div className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold">
              Metin veya Bağlantı (URL)
            </label>
            <textarea
              rows={4}
              data-testid="qr-text-input"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Örn: https://kuvarz.vercel.app veya herhangi bir metin"
              className={`w-full resize-none rounded-xl border p-3 text-xs outline-none ${
                isDark
                  ? 'border-white/15 bg-slate-950/70 text-white focus:border-cyan-400'
                  : 'border-slate-300 bg-white text-slate-900 focus:border-cyan-500'
              }`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold">
                Hata Düzeltme
              </label>
              <select
                value={ecLevel}
                onChange={(e) =>
                  setEcLevel(e.target.value as 'L' | 'M' | 'Q' | 'H')
                }
                className={`w-full rounded-xl border px-2.5 py-2 text-xs outline-none ${
                  isDark
                    ? 'border-white/15 bg-slate-950 text-white'
                    : 'border-slate-300 bg-white text-slate-900'
                }`}
              >
                <option value="L">Düşük (%7)</option>
                <option value="M">Orta (%15)</option>
                <option value="Q">Yüksek (%25)</option>
                <option value="H">Maksimum (%30)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold">
                Boyut ({size}px)
              </label>
              <input
                type="range"
                min={200}
                max={512}
                step={16}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                className="mt-2 w-full accent-cyan-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs">
              <span>Ön Plan</span>
              <input
                type="color"
                value={darkColor}
                onChange={(e) => setDarkColor(e.target.value)}
                className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs">
              <span>Arka Plan</span>
              <input
                type="color"
                value={lightColor}
                onChange={(e) => setLightColor(e.target.value)}
                className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
              />
            </label>
          </div>

          {errorMsg && (
            <div
              role="alert"
              data-testid="qr-error"
              className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          data-testid="qr-generate-btn"
          disabled={generating}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-sky-500 disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          <span>QR Kod Oluştur</span>
        </button>
      </form>

      {/* Right: Preview */}
      <div
        className={`flex flex-col items-center justify-between gap-4 rounded-2xl border p-4 ${
          isDark ? 'border-white/10 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <div className="flex flex-1 items-center justify-center">
          {dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={dataUrl}
              alt="Oluşturulan QR Kod"
              data-testid="qr-preview-img"
              className="max-h-56 max-w-56 rounded-2xl border border-white/15 bg-white p-2 shadow-xl"
            />
          ) : (
            <div className="text-center text-xs text-slate-400">
              <QrCode className="mx-auto mb-2 h-12 w-12 text-cyan-400/60" />
              <p className="font-semibold">QR Önizleme Alanı</p>
              <p className="mt-1 text-[11px]">
                Metin girip &ldquo;QR Kod Oluştur&rdquo; düğmesine tıklayın.
              </p>
            </div>
          )}
        </div>

        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={!dataUrl}
            data-testid="qr-download-btn"
            onClick={handleDownloadPng}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>PNG İndir</span>
          </button>

          <button
            type="button"
            disabled={!dataUrl || savingCloud}
            data-testid="qr-save-cloud-btn"
            onClick={() => void handleSaveToResimler()}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {savingCloud ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5" />
            )}
            <span>Resimler&apos;e Kaydet</span>
          </button>
        </div>
      </div>
    </div>
  );
}
