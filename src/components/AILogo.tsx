import React, { useId } from 'react';

interface AILogoProps {
  className?: string;
  size?: number;
}

/**
 * Nexora AI mark: a gradient "N" letterform with a four-point spark
 * tucked inside its lower aperture, matching the brand logo.
 */
export const AILogo: React.FC<AILogoProps> = ({ className = '', size = 24 }) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const markId = `nexora-mark-${uid}`;
  const sparkId = `nexora-spark-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={markId} x1="14" y1="12" x2="84" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#C85CF2" />
          <stop offset="0.42" stopColor="#7C7CF4" />
          <stop offset="0.74" stopColor="#2E9BF6" />
          <stop offset="1" stopColor="#14C9F3" />
        </linearGradient>
        <linearGradient id={sparkId} x1="30" y1="59" x2="52" y2="81" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2F9DF6" />
          <stop offset="1" stopColor="#12D0F5" />
        </linearGradient>
      </defs>

      <path
        d="M20 82 L20 24 L76 82 L76 18"
        stroke={`url(#${markId})`}
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M41 59C44.85 66.15 44.85 66.15 52 70C44.85 73.85 44.85 73.85 41 81C37.15 73.85 37.15 73.85 30 70C37.15 66.15 37.15 66.15 41 59Z"
        fill={`url(#${sparkId})`}
      />
    </svg>
  );
};

/**
 * Compact spark glyph, handy for tiny inline accents (badges, loaders).
 */
export const NexoraSpark: React.FC<AILogoProps> = ({ className = '', size = 16 }) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const sparkId = `nexora-spark-glyph-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={sparkId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7C7CF4" />
          <stop offset="1" stopColor="#14C9F3" />
        </linearGradient>
      </defs>
      <path
        d="M12 1C13.1 6.4 17.6 10.9 23 12C17.6 13.1 13.1 17.6 12 23C10.9 17.6 6.4 13.1 1 12C6.4 10.9 10.9 6.4 12 1Z"
        fill={`url(#${sparkId})`}
      />
    </svg>
  );
};
