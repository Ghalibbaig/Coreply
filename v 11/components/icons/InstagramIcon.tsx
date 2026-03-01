import React from 'react';

export const InstagramIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="24" height="24" {...props}>
    <defs>
      <radialGradient id="ig48rg" cx="30%" cy="107%" r="150%">
        <stop offset="0%" stopColor="#ffd600"/>
        <stop offset="30%" stopColor="#ff6930"/>
        <stop offset="60%" stopColor="#e0238d"/>
        <stop offset="90%" stopColor="#3051f1"/>
      </radialGradient>
    </defs>
    <rect width="48" height="48" rx="12" fill="url(#ig48rg)"/>
    <rect x="13" y="13" width="22" height="22" rx="6" fill="none" stroke="#fff" strokeWidth="2.8"/>
    <circle cx="24" cy="24" r="6" fill="none" stroke="#fff" strokeWidth="2.8"/>
    <circle cx="33.5" cy="14.5" r="1.8" fill="#fff"/>
  </svg>
);