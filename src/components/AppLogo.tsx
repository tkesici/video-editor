import React from 'react';
import logo from '../assets/app-logo.png';

// The app icon (build-resources/icon-source.png) at 128 px, wrapped in an svg so it scales like the icons around it.
export const AppLogo: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg className={className} viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Video Editor">
    <image href={logo} width="64" height="64" preserveAspectRatio="xMidYMid meet" />
  </svg>
);
