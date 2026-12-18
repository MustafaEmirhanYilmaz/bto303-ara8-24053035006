'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Braces,
  Check,
  CheckCircle2,
  Copy,
  Eraser,
  Minimize2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import type { WindowLaunchProps } from '@/types/os';
import { useOs } from '@/lib/os-context';
import { ClientApiError, downloadFileTextApi } from '@/lib/storage/client';

const SAMPLE_JSON = {
  sistem: 'KUVARZ OS',
  ders: 'BTÖ-303 Web Tabanlı Programlama',
  uygulamalar: ['Not Defteri', 'PDF Araçları', 'Resim Boyutlandırıcı'],
  bulut: { saglayici: 'Vercel Blob', kotaMB: 20 },
};

export function JsonFormatterApp({
  launchProps,
}: {
  launchProps?: WindowLaunchProps;
}) {
  const { desktopCode, settings } = useOs();
  const isDark = settings.theme === 'dark';

  const [input, setInput] = useState<string>('');
  const [indent, setIndent] = useState<2 | 4>(2);
  const [mode, setMode] = useState<'pretty' | 'minified'>('pretty');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [validBadge, setValidBadge] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (!desktopCode || !launchProps?.openFilePath) return;
    let cancelled = false;
    downloadFileTextApi(desktopCode, launchProps.openFilePath)
      .then((text) => {
        if (!cancelled) {
          setInput(text);
          setErrorMsg(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg =
            err instanceof ClientApiError ? err.message : 'JSON dosyası açılamadı.';
          setErrorMsg(msg);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [desktopCode, launchProps?.nonce, launchProps?.openFilePath]);

  const processJson = (targetMode: 'pretty' | 'minified') => {
    const trimmed = input.trim();
    if (!trimmed) {
      setErrorMsg('Lütfen doğrulamak veya biçimlendirmek için JSON metni girin.');
      setValidBadge(false);
      return;
    }

    try {
      const parsed: unknown = JSON.parse(trimmed);
      const formatted =
        targetMode === 'pretty'
          ? JSON.stringify(parsed, null, indent)
          : JSON.stringify(parsed);
      setInput(formatted);
      setMode(targetMode);
      setErrorMsg(null);
      setValidBadge(true);
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Bilinmeyen sözdizimi hatası';
      setErrorMsg(`Geçersiz JSON: ${detail}`);
      setValidBadge(false);
    }
  };

  const handleCopy = async () => {
    if (!input.trim()) return;
    try {
      await navigator.clipboard.writeText(input);
      setCopied(true);
      toast.success('JSON panoya kopyalandı.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Panoya kopyalama tarayıcı tarafından engellendi.');
    }
  };

  const handleClear = () => {
    setInput('');
    setErrorMsg(null);
    setValidBadge(false);
  };

  return (
    <div
      className="flex h-full flex-col gap-3 p-3.5"
      data-testid="json-formatter-app"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="json-format-btn"
            onClick={() => processJson('pretty')}
            className={`flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
              mode === 'pretty' && validBadge
                ? 'bg-fuchsia-600 text-white shadow'
                : 'bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white hover:from-fuchsia-500 hover:to-purple-500'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Biçimlendir</span>
          </button>

          <button
            type="button"
            data-testid="json-minify-btn"
            onClick={() => processJson('minified')}
            className={`flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
              mode === 'minified' && validBadge
                ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-300'
                : isDark
                  ? 'border-white/15 bg-white/5 hover:bg-white/10'
                  : 'border-slate-300 bg-white hover:bg-slate-100'
            }`}
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>Girintisiz (Sıkıştır)</span>
          </button>

          <select
            value={indent}
            onChange={(e) => setIndent(Number(e.target.value) as 2 | 4)}
            title="Girinti Boşluğu"
            className={`h-8 rounded-xl border px-2 text-xs outline-none ${
              isDark
                ? 'border-white/15 bg-slate-950 text-white'
                : 'border-slate-300 bg-white text-slate-900'
            }`}
          >
            <option value={2}>2 Boşluk</option>
            <option value={4}>4 Boşluk</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="json-sample-btn"
            onClick={() => {
              setInput(JSON.stringify(SAMPLE_JSON));
              setErrorMsg(null);
              setValidBadge(false);
            }}
            className={`flex h-8 items-center gap-1 rounded-xl border px-2.5 text-xs transition ${
              isDark
                ? 'border-white/15 bg-white/5 hover:bg-white/10'
                : 'border-slate-300 bg-white hover:bg-slate-100'
            }`}
          >
            <Braces className="h-3.5 w-3.5 text-fuchsia-400" />
            <span>Örnek</span>
          </button>

          <button
            type="button"
            data-testid="json-copy-btn"
            disabled={!input.trim()}
            onClick={() => void handleCopy()}
            className={`flex h-8 items-center gap-1 rounded-xl border px-2.5 text-xs transition disabled:opacity-40 ${
              isDark
                ? 'border-white/15 bg-white/5 hover:bg-white/10'
                : 'border-slate-300 bg-white hover:bg-slate-100'
            }`}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
          </button>

          <button
            type="button"
            data-testid="json-clear-btn"
            onClick={handleClear}
            className="flex h-8 items-center gap-1 rounded-xl bg-rose-500/15 px-2.5 text-xs font-medium text-rose-400 transition hover:bg-rose-500 hover:text-white"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Temizle</span>
          </button>
        </div>
      </div>

      {/* Validation Status */}
      {errorMsg && (
        <div
          role="alert"
          data-testid="json-error"
          className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span className="font-mono">{errorMsg}</span>
        </div>
      )}

      {validBadge && !errorMsg && (
        <div
          data-testid="json-valid"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>
            Geçerli JSON (
            {mode === 'pretty' ? `${indent} boşlukla biçimlendirildi` : 'sıkıştırıldı'})
          </span>
        </div>
      )}

      {/* Editor */}
      <textarea
        data-testid="json-textarea"
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          setValidBadge(false);
        }}
        placeholder='{"anahtar": "değer"} biçiminde JSON verinizi buraya yapıştırın...'
        spellCheck={false}
        className={`os-scroll min-h-0 flex-1 resize-none rounded-2xl border p-3.5 font-mono text-xs leading-relaxed outline-none ${
          isDark
            ? 'border-white/10 bg-slate-950/75 text-slate-100 placeholder-slate-500 focus:border-fuchsia-400'
            : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:border-fuchsia-500'
        }`}
      />
    </div>
  );
}
