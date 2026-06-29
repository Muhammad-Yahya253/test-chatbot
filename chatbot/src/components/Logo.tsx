import React from 'react';

interface LogoProps {
  size?: 'default' | 'sm' | 'lg';
  className?: string;
}

export function Logo({ size = 'default', className = '' }: LogoProps) {
  const dimensions = {
    sm: 20,
    default: 28,
    lg: 40,
  };
  const d = dimensions[size];

  return (
    <svg 
      width={d} 
      height={d} 
      viewBox="0 0 100 100" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      data-testid="logo"
    >
      <rect width="100" height="100" rx="24" fill="url(#paint0_linear)" />
      <path d="M50 25L30 75H45L48 65H52L55 75H70L50 25ZM49 55L50 40L51 55H49Z" fill="white" />
      <path d="M50 25L30 75H45L48 65H52L55 75H70L50 25ZM49 55L50 40L51 55H49Z" fill="url(#paint1_linear)" />
      <defs>
        <linearGradient id="paint0_linear" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7C3AED" />
          <stop offset="1" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id="paint1_linear" x1="50" y1="25" x2="50" y2="75" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A78BFA" stopOpacity="0.8"/>
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}
