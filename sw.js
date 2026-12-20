/**
 * PWA Service Worker (sw.js)
 * 策略：
 * 1. data/news.json 採用 Network-First（優先取得每日最新自動更新公告，離線時自動回退至快取資料）。
 * 2. 核心靜態檔案與 CDN 程式庫採用 Stale-While-Revalidate，確保離線可開啟與秒開體驗。
 */

const CACHE_NAME = 'ymhs-holo-3d-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/main.js',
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

  // 針對每日更新的 news.json 採用 Network-First（忽略查詢字串參數存入固定快取鍵以便離線讀取）
  if (url.pathname.endsWith('/data/news.json')) {
    const cleanRequest = new Request(url.origin + url.pathname);
    event.respondWith(
      fetch(req)
        .then((networkResp) => {
          if (networkResp && networkResp.ok) {
            const clone = networkResp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cleanRequest, clone));
          }
          return networkResp;
        })
        .catch(() => caches.match(cleanRequest))
    );
    return;
  }

  // 其他靜態資源與 CDN 模組採用 Stale-While-Revalidate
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
