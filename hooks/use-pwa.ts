'use client';

import { useEffect,useState } from 'react';

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export function usePwa() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    let active = true;
    const standalone = window.matchMedia('(display-mode: standalone)');
    const update = () =>
      setInstalled(
        standalone.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone,
      );
    const available = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const complete = () => {
      setInstalled(true);
      setPrompt(null);
    };
    update();
    standalone.addEventListener('change', update);
    window.addEventListener('beforeinstallprompt', available);
    window.addEventListener('appinstalled', complete);

    if (window.isSecureContext && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then(() => navigator.serviceWorker.ready)
        .then((result) => {
          if (!active) return;
          setRegistration(result);
          // The first load may finish before the worker controls the page.
          const urls = performance.getEntriesByType('resource').map((resource) => resource.name);
          result.active?.postMessage({ type: 'WARM_APP', urls });
        })
        .catch(() => {
          /* The rest of the app remains available without installation. */
        });
    }
    return () => {
      active = false;
      standalone.removeEventListener('change', update);
      window.removeEventListener('beforeinstallprompt', available);
      window.removeEventListener('appinstalled', complete);
    };
  }, []);

  async function install() {
    if (!prompt) return false;
    try {
      await prompt.prompt();
      const result = await prompt.userChoice;
      if (result.outcome === 'accepted') setInstalled(true);
      return result.outcome === 'accepted';
    } finally {
      setPrompt(null);
    }
  }

  return { registration, installed, canInstall: !!prompt, install };
}
