import React from 'react';

export const WaveformIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M4 10v4"></path>
    <path d="M8 6v12"></path>
    <path d="M12 3v18"></path>
    <path d="M16 6v12"></path>
    <path d="M20 10v4"></path>
  </svg>
);