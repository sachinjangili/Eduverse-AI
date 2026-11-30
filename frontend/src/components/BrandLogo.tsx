import React from 'react';

interface BrandLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = '', size = 'md' }) => {
  const dims = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';
  return (
    <div
      className={`${dims} rounded-2xl bg-gradient-to-tr from-teal-500 via-emerald-500 to-amber-400 p-[1.5px] shadow-lg shadow-teal-500/25 flex items-center justify-center shrink-0 ${className}`}
    >
      <div className="w-full h-full rounded-[14px] bg-slate-950/90 flex items-center justify-center">
        <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6">
          <defs>
            <linearGradient id="eduPrism" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="55%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>
          <path
            d="M16 3L27 9.5V22.5L16 29L5 22.5V9.5L16 3Z"
            stroke="url(#eduPrism)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M16 8.5L22 12V20L16 23.5L10 20V12L16 8.5Z"
            fill="url(#eduPrism)"
            fillOpacity="0.25"
            stroke="url(#eduPrism)"
            strokeWidth="1.6"
          />
          <circle cx="16" cy="16" r="2.5" fill="#fbbf24" />
        </svg>
      </div>
    </div>
  );
};
