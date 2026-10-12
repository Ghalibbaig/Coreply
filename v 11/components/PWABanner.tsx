import React, { useState } from 'react';
import { usePWA } from '../hooks/usePWA';

/** Non-intrusive "Add to Home Screen" strip + "Update ready" strip */
export const PWABanner: React.FC = () => {
  const { isInstallable, isInstalled, updateReady, install, applyUpdate } = usePWA();
  const [dismissed, setDismissed] = useState(() =>
    !!localStorage.getItem('pwa_banner_dismissed')
  );

  const dismiss = () => {
    localStorage.setItem('pwa_banner_dismissed', '1');
    setDismissed(true);
  };

  // Update-ready banner — always show (dismissable)
  if (updateReady) {
    return (
      <div className="fixed top-0 inset-x-0 z-[900] flex items-center justify-between gap-3 px-4 py-2 bg-primary-600 text-white text-xs font-bold shadow-xl animate-slide-in-bottom">
        <span>⚡ New version available</span>
        <div className="flex gap-2">
          <button
            onClick={applyUpdate}
            className="px-3 py-1 rounded-lg bg-white text-primary-700 font-black uppercase tracking-widest hover:bg-primary-50 transition-colors"
          >
            Reload
          </button>
          <button onClick={dismiss} className="p-1 hover:opacity-70 transition-opacity no-min" aria-label="Dismiss">
            ✕
          </button>
        </div>
      </div>
    );
  }

  // Install banner — only when browser deems app installable + not yet installed + not dismissed
  if (!isInstallable || isInstalled || dismissed) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 z-[900] flex items-center gap-3 px-4 py-3 bg-[#0D1117] border border-white/10 rounded-2xl shadow-2xl animate-spring-pop">
      <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center shrink-0 shadow-lg">
        <span className="font-black text-lg text-white">C</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-black text-white uppercase tracking-wide leading-tight">Install CoReply</p>
        <p className="text-[10px] text-gray-400 leading-tight mt-0.5">Add to home screen for offline access</p>
      </div>
      <div className="flex gap-1 shrink-0">
        <button
          onClick={async () => {
            const outcome = await install();
            if (outcome === 'accepted') dismiss();
          }}
          className="px-3 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-[10px] font-black uppercase tracking-widest transition-colors no-min"
        >
          Add
        </button>
        <button onClick={dismiss} className="p-1.5 text-gray-400 hover:text-white transition-colors no-min" aria-label="Dismiss">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default PWABanner;
