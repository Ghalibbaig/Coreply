import React from 'react';

export const CCIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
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
    <path d="M18.6 5h-13.2c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h13.2c1.1 0 2-.9 2-2v-10c0-1.1-.9-2-2-2z" />
    <path d="M7 15h.5a1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1h-.5" />
    <path d="M16 15h.5a1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1h-.5" />
  </svg>
);