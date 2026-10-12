import { useState, useEffect } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface UseInstallPromptReturn {
  isPromptAvailable: boolean;
  promptInstall: () => Promise<void>;
  isInstalled: boolean;
  hidePrompt: () => void;
}

export function useInstallPrompt(): UseInstallPromptReturn {
  const [isPromptAvailable, setIsPromptAvailable] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    // Check if app is already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsPromptAvailable(true);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsPromptAvailable(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) {
      return;
    }

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      setIsPromptAvailable(false);
      setDeferredPrompt(null);
    }
  };

  const hidePrompt = () => {
    setIsPromptAvailable(false);
  };

  return { isPromptAvailable, promptInstall, isInstalled, hidePrompt };
}
