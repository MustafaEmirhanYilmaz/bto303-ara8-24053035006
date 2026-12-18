'use client';

import React from 'react';
import type { ThemeMode, WallpaperId } from '@/types/os';

export function WallpaperLayer({
  wallpaper,
  theme,
}: {
  wallpaper: WallpaperId;
  theme: ThemeMode;
}) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-all duration-500"
      data-wallpaper={wallpaper}
      data-theme={theme}
      aria-hidden="true"
    >
      {wallpaper === 'kuvarz-night' && (
        <div className="relative h-full w-full bg-gradient-to-br from-[#060918] via-[#0f1738] to-[#0a2a4a]">
          <div className="absolute -top-32 -left-24 h-[520px] w-[520px] rounded-full bg-sky-500/20 blur-[110px]" />
          <div className="absolute right-[-8%] bottom-[-10%] h-[560px] w-[560px] rounded-full bg-indigo-500/25 blur-[130px]" />
          <div className="absolute top-[28%] left-[42%] h-[340px] w-[340px] rounded-full bg-cyan-400/12 blur-[95px]" />
          <svg className="absolute inset-0 h-full w-full opacity-20" preserveAspectRatio="none" viewBox="0 0 1440 900">
            <polygon points="720,90 1120,380 930,780 510,780 320,380" fill="none" stroke="rgba(125,211,252,0.35)" strokeWidth="1.5" />
            <polygon points="720,170 1010,390 870,700 570,700 430,390" fill="none" stroke="rgba(165,180,252,0.28)" strokeWidth="1" />
            <line x1="720" y1="90" x2="720" y2="780" stroke="rgba(125,211,252,0.16)" strokeWidth="1" />
          </svg>
        </div>
      )}

      {wallpaper === 'aurora-borealis' && (
        <div className="relative h-full w-full bg-gradient-to-br from-[#031317] via-[#0a222b] to-[#1a1033]">
          <div className="absolute top-[-15%] left-[10%] h-[460px] w-[720px] rotate-12 rounded-full bg-emerald-400/20 blur-[120px]" />
          <div className="absolute bottom-[-10%] right-[5%] h-[500px] w-[620px] -rotate-12 rounded-full bg-violet-500/25 blur-[130px]" />
          <div className="absolute top-[35%] left-[30%] h-[320px] w-[420px] rounded-full bg-teal-400/15 blur-[100px]" />
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)',
              backgroundSize: '42px 42px',
            }}
          />
        </div>
      )}

      {wallpaper === 'sunlit-prism' && (
        <div className="relative h-full w-full bg-gradient-to-br from-[#dbeafe] via-[#e0e7ff] to-[#fef3c7]">
          <div className="absolute -top-24 left-[12%] h-[460px] w-[460px] rounded-full bg-sky-400/35 blur-[110px]" />
          <div className="absolute right-[8%] top-[18%] h-[420px] w-[420px] rounded-full bg-rose-300/35 blur-[110px]" />
          <div className="absolute bottom-[-12%] left-[35%] h-[480px] w-[520px] rounded-full bg-amber-300/40 blur-[120px]" />
          <svg className="absolute inset-0 h-full w-full opacity-35" preserveAspectRatio="none" viewBox="0 0 1440 900">
            <polygon points="900,100 1240,360 1050,740 680,620" fill="rgba(255,255,255,0.28)" />
            <polygon points="220,180 560,260 440,680 140,520" fill="rgba(255,255,255,0.22)" />
          </svg>
        </div>
      )}

      {wallpaper === 'geo-slate' && (
        <div className="relative h-full w-full bg-gradient-to-br from-[#e2e8f0] via-[#dbeafe] to-[#c7d2fe]">
          <div className="absolute top-[10%] right-[15%] h-[420px] w-[420px] rounded-full bg-indigo-400/25 blur-[110px]" />
          <div className="absolute bottom-[10%] left-[12%] h-[420px] w-[420px] rounded-full bg-cyan-400/25 blur-[110px]" />
          <div
            className="absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(71,85,105,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(71,85,105,0.08) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
          />
        </div>
      )}

      {theme === 'dark' && (
        <div className="absolute inset-0 bg-slate-950/15" />
      )}
    </div>
  );
}
