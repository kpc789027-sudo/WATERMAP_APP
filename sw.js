// 물지도 전자야장 Service Worker
const CACHE_NAME = 'watermap-v100';
const PAGE = './watermap_V100.html';
const ASSETS = [
  PAGE,
  './manifest.json'
];
// 신호가 약할 때 이 시간만 기다리고, 응답이 없으면 폰에 저장된 앱으로 바로 엶
const WAIT_MS = 3000;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;

  // 인터넷에서 받기 (늦게 도착해도 저장해 두어 다음 실행 때 새 버전이 열림)
  const network = fetch(req).then(async response => {
    if (response && response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(req, response.clone());
    }
    return response;
  });
  event.waitUntil(network.then(() => {}, () => {}));

  // 폰에 저장된 것 찾기
  const saved = async () => (await caches.match(req)) || (req.mode === 'navigate' ? await caches.match(PAGE) : undefined);

  event.respondWith((async () => {
    const timeout = new Promise(resolve => setTimeout(() => resolve('late'), WAIT_MS));
    try {
      const first = await Promise.race([network, timeout]);
      if (first !== 'late') return first;
      return (await saved()) || (await network);
    } catch (e) {
      return (await saved()) || Response.error();
    }
  })());
});
