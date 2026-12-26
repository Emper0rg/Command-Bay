import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { NetworkOnly } from 'workbox-strategies';

interface SwClients {
  claim: () => Promise<void>;
  matchAll: (options?: { type?: 'window'; includeUncontrolled?: boolean }) => Promise<
    Array<{
      url: string;
      focus?: () => Promise<unknown>;
      navigate?: (url: string) => Promise<unknown>;
    }>
  >;
  openWindow: (url: string) => Promise<unknown>;
}

interface SwRegistration {
  showNotification: (
    title: string,
    options?: NotificationOptions & { data?: { url?: string } },
  ) => Promise<void>;
}

interface SwGlobalScope {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
  skipWaiting: () => Promise<void>;
  clients: SwClients;
  registration: SwRegistration;
  location: Location;
  addEventListener: (
    type: string,
    listener: (event: SwExtendableEvent) => void,
  ) => void;
}

interface SwExtendableEvent extends Event {
  waitUntil: (promise: Promise<unknown>) => void;
  data?: {
    json: () => unknown;
    text: () => string;
  };
  notification?: Notification & { data?: { url?: string }; close: () => void };
}

const sw = self as unknown as SwGlobalScope;

void sw.skipWaiting();
clientsClaim();

// Literal self.__WB_MANIFEST required by vite-plugin-pwa injectManifest
precacheAndRoute((self as unknown as SwGlobalScope).__WB_MANIFEST);
cleanupOutdatedCaches();

registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), {
    denylist: [/^\/robots\.txt$/, /^\/404(\.html)?$/, /^\/privacy(\.html)?$/],
  }),
);

registerRoute(/^https:\/\/.*supabase\.co\/.*/i, new NetworkOnly(), 'GET');

sw.addEventListener('push', (event) => {
  let payload: { title?: string; body?: string; tag?: string; url?: string } = {};
  try {
    const raw = event.data?.json();
    if (raw && typeof raw === 'object') {
      payload = raw as typeof payload;
    }
  } catch {
    const txt = event.data?.text();
    if (txt) payload = { body: txt };
  }

  const title = payload.title || 'COMMAND Bay · Task Reminder';
  const options: NotificationOptions & { data?: { url?: string } } = {
    body: payload.body || 'You have an upcoming task — tap to check in and complete it.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: payload.tag || 'command-bay-reminder',
    data: {
      url: typeof payload.url === 'string' && payload.url.startsWith('/') ? payload.url : '/?view=tasks',
    },
  };

  event.waitUntil(sw.registration.showNotification(title, options));
});

sw.addEventListener('notificationclick', (event) => {
  event.notification?.close();
  const targetPath = event.notification?.data?.url || '/?view=tasks';
  const fullUrl = new URL(targetPath, sw.location.origin).href;

  event.waitUntil(
    (async () => {
      const windowClients = await sw.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of windowClients) {
        if (client.url.startsWith(sw.location.origin)) {
          if (client.navigate) await client.navigate(fullUrl);
          if (client.focus) return client.focus();
        }
      }
      return sw.clients.openWindow(fullUrl);
    })(),
  );
});
