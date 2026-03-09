const CACHE_NAME = 'photo-gallery-cache-v1';

// 需要缓存的本地核心文件
const urlsToCache = [
  './',
  './index.html',
  './manifest.json'
];

// 安装阶段：预缓存核心资源
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
  );
  // 强制立即接管控制权
  self.skipWaiting();
});

// 激活阶段：清理旧版本的缓存
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  // 保证首次加载也能被 Service Worker 拦截
  self.clients.claim();
});

// 拦截网络请求：优先使用缓存，如果没有再发起网络请求
self.addEventListener('fetch', event => {
  // 只拦截 GET 请求，且过滤掉 chrome-extension 等非 http 请求
  if (event.request.method !== 'GET' || !event.request.url.startsWith('http')) {
      return;
  }

  event.respondWith(
    caches.match(event.request)
      .then(response => {
        // 如果缓存命中，直接返回缓存
        if (response) {
          return response;
        }
        
        // 否则发起真实的跨域请求
        return fetch(event.request).then(
          function(response) {
            // 检查是否接收到了有效的响应
            if(!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // 复制一份响应，存入缓存供下次使用
            var responseToCache = response.clone();

            caches.open(CACHE_NAME)
              .then(function(cache) {
                // 不缓存跨域的 CDN 资源或大文件，避免占用过多空间，只缓存同源请求
                if (event.request.url.startsWith(self.location.origin)) {
                    cache.put(event.request, responseToCache);
                }
              });

            return response;
          }
        );
      })
  );
});