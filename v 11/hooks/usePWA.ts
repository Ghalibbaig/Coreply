/**
 * usePWA — PWA install prompt + service worker update detection
 */
import { useState, useEffect, useCallback } from 'react';

export function usePWA() {
  const [isInstallable, setIsInstallable] = useState(false);
  const [isInstalled, setIsInstalled] = useState(() => {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true
    );
  });
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const onInstallable = () => setIsInstallable(true);
    const onUpdateReady = () => setUpdateReady(true);
    const onAppInstalled = () => { setIsInstalled(true); setIsInstallable(false); };

    window.addEventListener('pwa-installable', onInstallable);
    window.addEventListener('sw-update-ready', onUpdateReady);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('pwa-installable', onInstallable);
      window.removeEventListener('sw-update-ready', onUpdateReady);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    const outcome = await (window as any).__triggerPWAInstall?.();
    return outcome as 'accepted' | 'dismissed' | undefined;
  }, []);

  const applyUpdate = useCallback(() => {
    navigator.serviceWorker?.getRegistration().then((reg) => {
      reg?.waiting?.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    });
  }, []);

  return { isInstallable, isInstalled, updateReady, install, applyUpdate };
}
