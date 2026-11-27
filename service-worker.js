
const CACHE_PREFIX = 'sabzineh-pwa-';
const CACHE_VERSION = 'v1';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

const APP_SHELL = [
  './',
  './index.html'
];

const BASE_URL = new URL('./', self.registration.scope);

function resolveAppPath(path) {
  return new URL(path, BASE_URL).href;
}

// نصب و ذخیره نسخه اولیه برنامه
self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      const urls = APP_SHELL.map(resolveAppPath);

      await cache.addAll(urls);

      await self.skipWaiting();
    })()
  );
});

// فعال‌سازی و حذف Cache نسخه‌های قدیمی همین برنامه
self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// مدیریت درخواست‌ها
self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);

  // فایل‌های خارجی و منابع CDN را Cache نکن
  if (requestUrl.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // درخواست صفحات: ابتدا شبکه، سپس نسخه ذخیره‌شده
      if (request.mode === 'navigate') {
        try {
          const response = await fetch(request);

          if (response && response.ok) {
            await cache.put(request, response.clone());
          }

          return response;
        } catch (error) {
          const cachedPage = await cache.match(request);

          if (cachedPage) return cachedPage;

          const fallback = await cache.match(resolveAppPath('./index.html'));

          if (fallback) return fallback;

          return new Response('برنامه در حالت آفلاین در دسترس نیست.', {
            status: 503,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8'
            }
          });
        }
      }

      // منابع داخلی: Cache First
      const cachedResponse = await cache.match(request);

      if (cachedResponse) return cachedResponse;

      try {
        const response = await fetch(request);

        if (response && response.ok && response.type === 'basic') {
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        return new Response('', { status: 503 });
      }
    })()
  );
});
