'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Cloud,
  FolderOpen,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { KuvarzLogo } from './kuvarz-logo';
import { validateDesktopCodeClient } from '@/lib/storage/constants';
import { ClientApiError } from '@/lib/storage/client';

export function LoginScreen({
  onEnterDesktop,
}: {
  onEnterDesktop: (code: string) => Promise<void>;
}) {
  const [codeInput, setCodeInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateDesktopCodeClient(codeInput);
    if (!check.valid) {
      setErrorMsg(check.error || 'Geçersiz masaüstü kodu.');
      return;
    }

    setErrorMsg(null);
    setIsLoading(true);
    try {
      await onEnterDesktop(check.normalized);
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'Masaüstüne bağlanılırken beklenmeyen bir hata oluştu.';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-gradient-to-br from-slate-950 via-[#0b1536] to-[#08223d] p-4 text-slate-100"
      data-testid="login-screen"
    >
      <div className="pointer-events-none absolute top-[-10%] left-[15%] h-96 w-96 rounded-full bg-sky-500/20 blur-[120px]" />
      <div className="pointer-events-none absolute right-[10%] bottom-[-10%] h-96 w-96 rounded-full bg-indigo-500/20 blur-[120px]" />

      <div className="relative w-full max-w-md rounded-3xl border border-white/15 bg-slate-900/75 p-7 shadow-2xl backdrop-blur-2xl sm:p-8">
        <div className="flex items-center gap-3.5">
          <div className="rounded-2xl border border-white/15 bg-white/10 p-2.5 shadow-lg">
            <KuvarzLogo className="h-11 w-11" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-wide text-white">KUVARZ OS</h1>
            <p className="text-xs text-sky-300/90">Bulut Masaüstü Oturumu</p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-slate-300">
          Kişisel bulut masaüstünüze erişmek için{' '}
          <span className="font-semibold text-white">3–20 karakter</span>{' '}
          uzunluğunda, harf ve rakamlardan oluşan masaüstü kodunuzu girin.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div>
            <label
              htmlFor="desktop-code-input"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Masaüstü Kodu
            </label>
            <input
              id="desktop-code-input"
              data-testid="desktop-code-input"
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Örn: masaustu42"
              autoComplete="off"
              autoFocus
              disabled={isLoading}
              className="w-full rounded-xl border border-white/15 bg-slate-950/70 px-4 py-3 text-sm text-white placeholder-slate-500 transition outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30 disabled:opacity-60"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>Yalnızca İngilizce harfler (a-z) ve rakamlar (0-9)</span>
              <span className="tabular-nums">{codeInput.trim().length}/20</span>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              data-testid="login-error"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            data-testid="login-submit"
            disabled={isLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 transition hover:from-sky-400 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Bulut Masaüstü Yükleniyor...</span>
              </>
            ) : (
              <>
                <span>Masaüstünü Aç</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 grid grid-cols-3 gap-2 border-t border-white/10 pt-5 text-center text-[11px] text-slate-400">
          <div className="flex flex-col items-center gap-1 rounded-xl bg-white/5 px-2 py-2.5">
            <Cloud className="h-4 w-4 text-sky-400" />
            <span>Vercel Blob</span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-xl bg-white/5 px-2 py-2.5">
            <FolderOpen className="h-4 w-4 text-amber-400" />
            <span>20 MB Kota</span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-xl bg-white/5 px-2 py-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Kod İzolasyonu</span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" />
            Örnek deneme kodu:
          </span>
          <button
            type="button"
            onClick={() => {
              setCodeInput('masaustu42');
              setErrorMsg(null);
            }}
            className="rounded-md bg-sky-500/20 px-2 py-0.5 font-mono text-sky-300 transition hover:bg-sky-500/30"
          >
            masaustu42
          </button>
        </div>
      </div>
    </div>
  );
}
