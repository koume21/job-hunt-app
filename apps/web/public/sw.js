// 最小の Service Worker（docs/08-phases.md F7）。
// 画面やデータはキャッシュしない（メールなど個人のデータを端末に残さないため、いつもサーバーから読む）。
// 通信できないときに画面を開こうとしたら、オフラインの案内だけを出す。
const CACHE = "job-hunt-offline-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  // 画面を開くとき（ページの移動）だけ見る。API・画像などはブラウザにそのまま任せる
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(OFFLINE_URL).then((res) => res ?? Response.error()),
    ),
  );
});
