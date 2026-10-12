import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download } from 'lucide-react';
import { useInstallPrompt } from '../hooks/useInstallPrompt';

export function PWAInstallBanner() {
  const { isPromptAvailable, promptInstall, hidePrompt } = useInstallPrompt();
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);

  // Don't show if dismissed in last 24 hours
  const shouldShow =
    isPromptAvailable &&
    (!dismissedAt || Date.now() - dismissedAt > 24 * 60 * 60 * 1000);

  const handleDismiss = () => {
    setDismissedAt(Date.now());
    hidePrompt();
  };

  const handleInstall = async () => {
    await promptInstall();
    handleDismiss();
  };

  return (
    <AnimatePresence>
      {shouldShow && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-blue-500 to-cyan-500 text-white"
        >
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Download className="w-5 h-5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-sm">Install CoReply</p>
                <p className="text-xs opacity-90">
                  Add to your home screen for quick access
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={handleInstall}
                className="px-4 py-2 bg-white text-blue-500 font-semibold text-sm rounded-lg hover:bg-gray-100"
              >
                Install
              </button>
              <button
                onClick={handleDismiss}
                className="p-1 hover:bg-white hover:bg-opacity-20 rounded"
                aria-label="Dismiss"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
