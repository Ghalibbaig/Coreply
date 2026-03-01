import React from 'react';

export const TikTokIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="24" height="24" {...props}>
    <rect width="48" height="48" rx="12" fill="#010101"/>
    {/* teal shadow */}
    <path fill="#69C9D0" d="M27.5 9.2v20.6a5.3 5.3 0 1 1-5.3-5.3c.5 0 1 .07 1.5.2V19.6a10 10 0 1 0 8.5 9.8V18.7a14.6 14.6 0 0 0 8.5 2.7v-4.7a9.8 9.8 0 0 1-4.8-1.3 9.7 9.7 0 0 1-4.4-6.2h-4z"/>
    {/* red shadow */}
    <path fill="#EE1D52" d="M23.7 9.2v20.6a5.3 5.3 0 1 1-5.3-5.3c.5 0 1 .07 1.5.2V19.6a10 10 0 1 0 8.5 9.8V18.7a14.6 14.6 0 0 0 8.5 2.7v-4.7a9.8 9.8 0 0 1-4.8-1.3 9.7 9.7 0 0 1-4.4-6.2h-4z"/>
    {/* white main */}
    <path fill="#fff" d="M25.5 9.2v20.6a5.3 5.3 0 1 1-5.3-5.3c.5 0 1 .07 1.5.2V19.6a10 10 0 1 0 8.5 9.8V18.7a14.6 14.6 0 0 0 8.5 2.7v-4.7a9.8 9.8 0 0 1-4.8-1.3 9.7 9.7 0 0 1-4.4-6.2h-4z"/>
  </svg>
);