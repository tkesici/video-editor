import React from 'react';

export const AppLogo: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    className={className}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="Video Editor"
  >
    <rect x="4" y="4" width="56" height="56" rx="12" fill="#17191C" />
    <rect x="4.75" y="4.75" width="54.5" height="54.5" rx="11.25" stroke="#2F333C" strokeWidth="1.5" />
    <rect x="11" y="18" width="18" height="11" rx="2" fill="#E4E4E7" />
    <rect x="33" y="18" width="20" height="11" rx="2" fill="#9CA3AF" />
    <rect x="15" y="35" width="25" height="11" rx="2" fill="#D4A373" />
    <rect x="44" y="35" width="9" height="11" rx="2" fill="#52525B" />
    <path d="M27 11H37L32 18L27 11Z" fill="#EF4444" />
    <rect x="30.5" y="16" width="3" height="37" rx="1.5" fill="#EF4444" />
  </svg>
);
