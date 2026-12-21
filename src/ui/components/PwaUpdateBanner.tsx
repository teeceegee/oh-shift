import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { checkForAppUpdate, setActiveSwRegistration } from '../pwaUpdate';

const AUTO_CHECK_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Non-intrusive deferred Service Worker prompt.
 * Checks automatically on foreground return, reconnect, and every 30 minutes while open.
 * Never force-reloads mid-game — lets the player apply updates when ready.
 */
export function PwaUpdateBanner() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      setActiveSwRegistration(registration ?? null);
    },
  });

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForAppUpdate(false);
      }
    };
    const handleOnline = () => {
      void checkForAppUpdate(true);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkForAppUpdate(false);
      }
    }, AUTO_CHECK_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      window.clearInterval(intervalId);
    };
  }, []);

  if (!offlineReady && !needRefresh) return null;

  return (
    <div
      className="phase-complete-card"
      role="status"
      aria-live="polite"
      style={{ padding: '8px 12px', fontSize: '0.82rem' }}
    >
      <span>
        {needRefresh
          ? 'A new version of Shift Word is ready.'
          : 'Shift Word is cached and ready for offline travel play.'}
      </span>
      <div style={{ display: 'flex', gap: '6px' }}>
        {needRefresh && (
          <button
            type="button"
            className="btn-primary"
            style={{ minHeight: '36px', padding: '0 12px', fontSize: '0.8rem' }}
            onClick={() => void updateServiceWorker(true)}
          >
            Update
          </button>
        )}
        <button
          type="button"
          className="btn-secondary"
          style={{ minHeight: '36px', padding: '0 10px', fontSize: '0.8rem' }}
          onClick={() => {
            setOfflineReady(false);
            setNeedRefresh(false);
          }}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
