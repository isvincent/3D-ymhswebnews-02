/**
 * PWA Service Worker (sw.js)
 * 策略：
 * 1. 本站 HTML / CSS / JS / news.json 均採用 Network-First（線上優先取得最新介面與每日自動更新公告，離線時自動回退至快取）。
 * 2. 外部 CDN 程式庫與圖示採用 Stale-While-Revalidate，兼顧載入速度與離線可用性。
 */

const CACHE_NAME = 'ymhs-holo-3d-v2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css?v=2',
  './js/main.js?v=2',
  './js/world.js',
  './js/textures.js',
  './js/audio.js',
  './data/news.json',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return null;
        })
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 同源的核心頁面、樣式、腳本與每日 news.json 皆採用 Network-First，確保更新上架後立即生效
  if (url.origin === self.location.origin) {
    const cacheKey = url.pathname.endsWith('/data/news.json')
      ? new Request(url.origin + url.pathname)
      : req;

    event.respondWith(
      fetch(req)
        .then((networkResp) => {
          if (networkResp && networkResp.ok) {
            const clone = networkResp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, clone));
          }
          return networkResp;
        })
        .catch(() => caches.match(cacheKey).then((res) => res || caches.match(url.origin + url.pathname)))
    );
    return;
  }

  // 跨網域字型與 CDN 程式庫採用 Stale-While-Revalidate
  event.respondWith(
    caches.match(req).then((cachedResp) => {
      const fetchPromise = fetch(req)
        .then((networkResp) => {
          if (networkResp && (networkResp.ok || networkResp.type === 'opaque')) {
            const clone = networkResp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return networkResp;
        })
        .catch(() => cachedResp);

      return cachedResp || fetchPromise;
    })
  );
});
