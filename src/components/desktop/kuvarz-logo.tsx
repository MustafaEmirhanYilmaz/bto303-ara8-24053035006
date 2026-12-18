import React from 'react';

export function KuvarzLogo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kuvarzLogoGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
        <linearGradient id="kuvarzLogoFacet" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#kuvarzLogoGrad)" />
      <polygon points="32,12 49,24 44,48 20,48 15,24" fill="url(#kuvarzLogoFacet)" />
      <polygon points="32,12 49,24 32,32 15,24" fill="#ffffff" fillOpacity="0.35" />
      <polygon points="32,32 49,24 44,48 32,48" fill="#0284c7" fillOpacity="0.28" />
      <circle cx="32" cy="31" r="4" fill="#0f172a" fillOpacity="0.72" />
    </svg>
  );
}
