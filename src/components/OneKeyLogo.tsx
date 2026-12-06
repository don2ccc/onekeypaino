import React from 'react';

export const OneKeyLogo: React.FC = () => {
  return (
    <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      {/* Apple-minimalist squircle piano key emblem */}
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_2px_6px_rgba(0,113,227,0.18)]"
      >
        <defs>
          <linearGradient id="onekey-frame" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1F242D" />
            <stop offset="100%" stopColor="#0D1015" />
          </linearGradient>
          <linearGradient id="onekey-accent" x1="16" y1="6" x2="16" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2997FF" />
            <stop offset="100%" stopColor="#0071E3" />
          </linearGradient>
        </defs>

        {/* Outer squircle body */}
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="8.5"
          fill="url(#onekey-frame)"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1"
        />

        {/* Three minimalist white piano key columns inside */}
        <rect x="6" y="7" width="5.5" height="18" rx="1.6" fill="#F4F5F7" fillOpacity="0.92" />
        {/* Highlighted "One Key" */}
        <rect x="13.25" y="7" width="5.5" height="18" rx="1.6" fill="url(#onekey-accent)" />
        <rect x="20.5" y="7" width="5.5" height="18" rx="1.6" fill="#F4F5F7" fillOpacity="0.92" />

        {/* Two crisp black keys */}
        <rect x="10.2" y="7" width="3.8" height="10.5" rx="1.1" fill="#111318" />
        <rect x="18" y="7" width="3.8" height="10.5" rx="1.1" fill="#111318" />

        {/* Subtle glowing indicator dot on the active key */}
        <circle cx="16" cy="21.5" r="1.4" fill="#FFFFFF" />
      </svg>

      <span className="text-[16px] sm:text-[17px] font-semibold tracking-[-0.025em] text-zinc-900 dark:text-white">
        ONEKEY <span className="font-medium text-zinc-500 dark:text-zinc-400">Panio</span>
      </span>
    </div>
  );
};
