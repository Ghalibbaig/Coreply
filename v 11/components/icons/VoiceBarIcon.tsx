import React from 'react';

export const VoiceBarIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
    <svg 
        viewBox="0 0 24 24" 
        xmlns="http://www.w3.org/2000/svg" 
        fill="none" 
        stroke="currentColor" 
        strokeWidth="2" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
        {...props}
    >
        <path d="M5 10v4" />
        <path d="M9 7v10" />
        <path d="M13 4v16" />
        <path d="M17 7v10" />
        <path d="M19 10v4" />
    </svg>
);
