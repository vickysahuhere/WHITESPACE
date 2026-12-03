import React from 'react';

interface WhittyAiLogoProps {
  size?: number;
  className?: string;
  showCircle?: boolean;
  spinning?: boolean;
}

/**
 * 3D-styled Whitty AI monogram matching WhiteAssistant3D:
 * dark circular emblem, glowing orange 3D octahedral wireframe cage,
 * and metallic sculpted 3D W/M centerpiece.
 */
export const WhittyAiLogo: React.FC<WhittyAiLogoProps> = ({
  size = 24,
  className = '',
  showCircle = true,
  spinning = false
}) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`${spinning ? 'animate-spin' : ''} ${className}`.trim()}
      aria-label="Whitty AI 3D Logo"
    >
      <defs>
        <linearGradient id={`${uid}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#D4D4DF" />
          <stop offset="75%" stopColor="#7A7A8A" />
          <stop offset="100%" stopColor="#F4F4F8" />
        </linearGradient>
        <linearGradient id={`${uid}-wire`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF7A38" />
          <stop offset="50%" stopColor="#FF4D00" />
          <stop offset="100%" stopColor="#D93800" />
        </linearGradient>
      </defs>

      {showCircle && (
        <circle cx="32" cy="32" r="30" fill="#0B0B10" stroke="#262632" strokeWidth="2" />
      )}

      {/* Back 3D wireframe octahedron struts */}
      <g stroke={`url(#${uid}-wire)`} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.65">
        <line x1="32" y1="6" x2="23" y2="33" />
        <line x1="32" y1="58" x2="41" y2="31" />
        <line x1="8" y1="35" x2="41" y2="31" />
      </g>

      {/* Metallic 3D sculpted W/M monogram */}
      <g>
        {/* 3D dark extrusion shadow */}
        <path
          d="M17 42 L22.5 21 L32 37 L41.5 21 L47 42"
          fill="none"
          stroke="#1D1D25"
          strokeWidth="6.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          transform="translate(1.8, 2.2)"
        />
        {/* Metallic bevel body */}
        <path
          d="M17 42 L22.5 21 L32 37 L41.5 21 L47 42"
          fill="none"
          stroke={`url(#${uid}-metal)`}
          strokeWidth="5.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Crisp specular highlight */}
        <path
          d="M17.5 41.2 L22.7 21.8 L32 36.2 L41.3 21.8 L46.5 41.2"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.55"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Front 3D orange wireframe octahedron cage */}
      <g stroke={`url(#${uid}-wire)`} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <polygon points="32,6 56,33 32,58 8,35" />
        <polyline points="8,35 32,41 56,33" />
        <line x1="32" y1="6" x2="32" y2="41" opacity="0.85" />
        <line x1="32" y1="41" x2="32" y2="58" opacity="0.85" />
      </g>
    </svg>
  );
};
