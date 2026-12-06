import React from 'react';

interface RiderXBikeLogoProps {
  className?: string;
}

export const RiderXBikeLogo: React.FC<RiderXBikeLogoProps> = ({
  className = 'w-6 h-6',
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 36 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Rear & Front Tires */}
      <circle
        cx="8.5"
        cy="20.5"
        r="4.75"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <circle
        cx="27.5"
        cy="20.5"
        r="4.75"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      {/* Neon Wheel Hubs */}
      <circle cx="8.5" cy="20.5" r="1.6" style={{ fill: 'var(--rx-accent)' }} />
      <circle cx="27.5" cy="20.5" r="1.6" style={{ fill: 'var(--rx-accent)' }} />

      {/* Swingarm & Engine Block */}
      <path
        d="M8.5 20.5 L15.5 18.5 L19.5 14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Aerodynamic Body, Tank & Tail */}
      <path
        d="M5.5 13 L12.5 13.5 L16 10.5 L22.5 10.5 L25.5 14"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Front Fork, Handlebars & Windshield */}
      <path
        d="M27.5 20.5 L23 8.5 L20 7.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M24 9.5 L27.5 11.5"
        style={{ stroke: 'var(--rx-accent)' }}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Speed Accent Line */}
      <path
        d="M11 16 H18.5"
        style={{ stroke: 'var(--rx-accent)' }}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
};
