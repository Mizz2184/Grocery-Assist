'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useAppContext } from '@/contexts/AppContext';

type PluginListenerHandle = { remove: () => void | Promise<void> };

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: {
        App?: {
          addListener?: (
            eventName: string,
            listenerFunc: (data?: { canGoBack?: boolean }) => void
          ) => PluginListenerHandle | Promise<PluginListenerHandle>;
          exitApp?: () => void | Promise<void>;
        };
      };
    };
  }
}

const ROOT_ROUTES = new Set(['/', '/welcome', '/login', '/dashboard']);

/**
 * Allows overlays, bottom sheets, and modals to intercept the Android Back button
 * before page navigation occurs.
 */
export function useAndroidBackHandler(active: boolean, onBack: () => void) {
  useEffect(() => {
    if (!active) return;
    const handler = (event: Event) => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      onBack();
    };
    window.addEventListener('sa-android-back', handler);
    return () => window.removeEventListener('sa-android-back', handler);
  }, [active, onBack]);
}

export default function CapacitorBridge() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, getAccessToken } = useAuth();
  const { setGroceryListCount } = useAppContext();
  const userId = user?.id;

  // Sync groceryListCount once per authenticated user session
  useEffect(() => {
    let active = true;
    const syncCount = async () => {
      if (!userId) {
        setGroceryListCount(0);
        return;
      }
      try {
        const token = await getAccessToken();
        if (!token || !active) return;
        const res = await fetch('/api/grocery-list/count', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || !active) return;
        const json = await res.json();
        if (typeof json.count === 'number') {
          setGroceryListCount(json.count);
        }
      } catch {
        // Ignore silent sync errors
      }
    };
    syncCount();
    return () => {
      active = false;
    };
  }, [userId, getAccessToken, setGroceryListCount]);

  // Handle Android hardware back button when running inside Capacitor
  useEffect(() => {
    const appPlugin = window.Capacitor?.Plugins?.App;
    if (!appPlugin || typeof appPlugin.addListener !== 'function') return;

    let cancelled = false;
    let handle: PluginListenerHandle | null = null;

    const removeHandle = (h: PluginListenerHandle | null) => {
      if (!h || typeof h.remove !== 'function') return;
      try {
        Promise.resolve(h.remove()).catch(() => {});
      } catch {
        // Ignore cleanup errors
      }
    };

    try {
      const maybePromise = appPlugin.addListener('backButton', (data) => {
        const canGoBack = Boolean(data?.canGoBack);
        const backEvent = new CustomEvent('sa-android-back', { cancelable: true });
        window.dispatchEvent(backEvent);
        if (backEvent.defaultPrevented) {
          return;
        }
        if (!ROOT_ROUTES.has(pathname || '/')) {
          if (canGoBack || window.history.length > 1) {
            router.back();
          } else {
            router.push('/dashboard');
          }
        } else {
          try {
            Promise.resolve(appPlugin.exitApp?.()).catch(() => {});
          } catch {
            // Ignore exit errors
          }
        }
      });

      Promise.resolve(maybePromise)
        .then((listener) => {
          if (cancelled) {
            removeHandle(listener);
          } else {
            handle = listener;
          }
        })
        .catch(() => {});
    } catch {
      // Ignore native bridge errors
    }

    return () => {
      cancelled = true;
      removeHandle(handle);
    };
  }, [pathname, router]);

  // Open external supermarket links in the system browser instead of inside the app WebView
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || !href.startsWith('http')) return;
      try {
        const url = new URL(href);
        if (
          (url.protocol === 'https:' || url.protocol === 'http:') &&
          url.origin !== window.location.origin
        ) {
          event.preventDefault();
          window.open(url.toString(), '_blank', 'noopener,noreferrer');
        }
      } catch {
        // Ignore malformed URLs
      }
    };

    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return null;
}
