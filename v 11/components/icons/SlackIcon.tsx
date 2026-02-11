
import React from 'react';

export const SlackIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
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
    <rect x="13" y="2" width="3" height="8" rx="1.5" />
    <path d="M19 10a3 3 0 1 1-3-3" />
    <rect x="2" y="13" width="8" height="3" rx="1.5" />
    <path d="M10 19a3 3 0 1 1 3-3" />
    <rect x="8" y="14" width="3" height="8" rx="1.5" />
    <path d="M5 14a3 3 0 1 1 3 3" />
    <rect x="14" y="8" width="8" height="3" rx="1.5" />
    <path d="M14 5a3 3 0 1 1-3 3" />
  </svg>
);
