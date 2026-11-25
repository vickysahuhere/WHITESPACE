import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
  showFrame?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 24,
  className = '',
  showFrame = true
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-label="WHITESPACE 3D W Logo"
    >
      {showFrame && (
        <>
          <rect x="2" y="2" width="60" height="60" rx="14" fill="#09090C" stroke="#2D2D36" strokeWidth="2.5" />
          <polygon
            points="32,8 56,32 32,56 8,32"
            fill="none"
            stroke="#FF5A1F"
            strokeOpacity="0.72"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </>
      )}
      {/* 3D shadow facet */}
      <path
        d="M15 20 L22.5 44 L32 27 L41.5 44 L49 20"
        fill="none"
        stroke="#4A2114"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(1.5, 1.5)"
      />
      {/* Sculpted geometric W monogram */}
      <path
        d="M15 20 L22.5 44 L32 27 L41.5 44 L49 20"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Signal Orange Apex Node */}
      <circle cx="32" cy="27" r="2.6" fill="#FF5A1F" />
    </svg>
  );
};
