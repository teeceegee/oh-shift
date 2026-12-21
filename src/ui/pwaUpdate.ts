export type UpdateCheckResult = 'update-found' | 'up-to-date' | 'offline' | 'unavailable';

let activeRegistration: ServiceWorkerRegistration | null = null;
let lastCheckAt = 0;

export function setActiveSwRegistration(registration: ServiceWorkerRegistration | null): void {
  activeRegistration = registration;
}

/**
 * Trigger a Service Worker update check.
 * When `force` is false (automatic foreground/interval checks), throttles to once per 30s.
 */
export async function checkForAppUpdate(force = false): Promise<UpdateCheckResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'offline';
  }
  const reg = activeRegistration;
  if (!reg) {
    return 'unavailable';
  }

  const now = Date.now();
  if (!force && now - lastCheckAt < 30_000) {
    return reg.waiting || reg.installing ? 'update-found' : 'up-to-date';
  }
  lastCheckAt = now;

  try {
    await reg.update();
  } catch {
    return 'offline';
  }

  return reg.waiting || reg.installing ? 'update-found' : 'up-to-date';
}
