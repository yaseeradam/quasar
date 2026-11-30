import React from 'react';

interface QuasarLogoProps {
  variant?: 'full' | 'compact' | 'icon';
  className?: string;
}

export const QuasarLogo: React.FC<QuasarLogoProps> = ({ variant = 'full', className = '' }) => {
  const icon = (
    <svg
      viewBox="0 0 64 64"
      className={variant === 'icon' ? 'h-10 w-10' : variant === 'compact' ? 'h-9 w-9' : 'h-14 w-14'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Quasar Logo"
    >
      <defs>
        <linearGradient id="qRingGrad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#36D5F2" />
          <stop offset="55%" stopColor="#8057E5" />
          <stop offset="100%" stopColor="#FFB547" />
        </linearGradient>
        <linearGradient id="qOrbitGrad" x1="4" y1="48" x2="60" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#36D5F2" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>
      {/* Outer Q ring */}
      <circle cx="32" cy="31" r="19" stroke="url(#qRingGrad)" strokeWidth="6" />
      {/* Orbital discovery ring */}
      <ellipse
        cx="32"
        cy="31"
        rx="28"
        ry="10"
        transform="rotate(-24 32 31)"
        stroke="url(#qOrbitGrad)"
        strokeWidth="2.5"
        strokeOpacity="0.9"
      />
      {/* Q tail */}
      <path d="M41 40L54 53" stroke="url(#qRingGrad)" strokeWidth="6" strokeLinecap="round" />
      {/* Knowledge Star */}
      <path
        d="M32 20L34.7 27.6L42.5 30.2L34.7 32.8L32 40.5L29.3 32.8L21.5 30.2L29.3 27.6L32 20Z"
        fill="#FFB547"
      />
    </svg>
  );

  if (variant === 'icon') {
    return <div className={`inline-flex items-center ${className}`}>{icon}</div>;
  }

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {icon}
      <div className="flex flex-col leading-none">
        <span
          className={`font-bold tracking-[0.14em] text-white ${
            variant === 'compact' ? 'text-xl' : 'text-3xl'
          }`}
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          QUASAR
        </span>
        {variant === 'full' && (
          <span className="mt-1 text-xs font-medium tracking-wider text-[#36D5F2]">
            YOUR WORLD. YOUR MISSION. YOUR FUTURE.
          </span>
        )}
      </div>
    </div>
  );
};
