'use client';

import React, { useEffect, useState } from 'react';
import { KuvarzLogo } from './kuvarz-logo';

const BOOT_STEPS = [
  'KUVARZ Çekirdek modülleri başlatılıyor...',
  'Pencere yöneticisi ve grafik katmanı hazırlanıyor...',
  'Bulut dosya sistemi bağlantısı doğrulanıyor...',
];

export function BootScreen({ onComplete }: { onComplete: () => void }) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStepIdx(1), 420);
    const t2 = window.setTimeout(() => setStepIdx(2), 850);
    const t3 = window.setTimeout(() => onComplete(), 1350);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onComplete]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-[#0a122e] to-slate-950 px-6 text-slate-100"
      data-testid="boot-screen"
    >
      <div className="relative flex flex-col items-center">
        <div className="absolute -inset-8 rounded-full bg-sky-500/20 blur-2xl" />
        <div className="animate-kuvarz-pulse relative mb-6 rounded-3xl border border-white/15 bg-white/5 p-5 shadow-2xl backdrop-blur-xl">
          <KuvarzLogo className="h-20 w-20" />
        </div>

        <h1 className="text-3xl font-bold tracking-[0.22em] text-white">
          KUVARZ OS
        </h1>
        <p className="mt-2 text-xs font-medium tracking-widest text-sky-300/80 uppercase">
          Bulut Tabanlı Web İşletim Sistemi
        </p>

        <div className="mt-8 w-64 overflow-hidden rounded-full bg-white/10 p-0.5">
          <div className="animate-kuvarz-progress h-1.5 rounded-full bg-gradient-to-r from-sky-400 via-indigo-400 to-cyan-300" />
        </div>

        <p className="mt-3 min-h-[20px] text-xs text-slate-400">
          {BOOT_STEPS[stepIdx]}
        </p>

        <button
          type="button"
          onClick={onComplete}
          className="mt-6 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          Geç
        </button>
      </div>
    </div>
  );
}
