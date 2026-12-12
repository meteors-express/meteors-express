// METEORS EXPRESS — service worker
// الفتح: بيجيب أحدث نسخة من السيرفر لو النت سريع، ولو النت بطيء أو مقطوع بيفتح من الكاش على طول.
// يعني أي ملفات جديدة ترفعها بتوصل لوحدها من غير ما حد يمسح حاجة.
const CACHE = 'meteors-shell-v3';
const SHELL = ['./', './index.html', './style.css', './app.js', './manifest.webmanifest'];
const SDK_HOST = 'www.gstatic.com';
const NET_TIMEOUT = 1500;

function keyOf(url) {
  const u = new URL(url, self.location.href);
  u.search = '';
  u.hash = '';
  return u.href;
}

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL).catch(() => c.addAll(['./index.html', './style.css', './app.js'])))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function cachePut(url, res) {
  try { const c = await caches.open(CACHE); await c.put(keyOf(url), res); } catch (e) { }
}
async function cacheGet(url) {
  try { const c = await caches.open(CACHE); return (await c.match(keyOf(url))) || (await c.match('./index.html')); } catch (e) { return null; }
}

// بنعمل ريكوست جديد من اللينك نفسه: مفيش كاش متصفح ولا قيود على ريكوستات فتح الصفحة
function refetch(req) {
  return fetch(req.url, { method: 'GET', credentials: 'same-origin', redirect: 'follow', cache: 'no-store' });
}

// ملفات البرنامج: بنجيبها من السيرفر الأول (عشان أي تحديث يوصل فورًا)، ولو مفيش نت بنفتح من الكاش
function networkFirst(req) {
  const url = req.url;
  return Promise.resolve()
    .then(() => refetch(req))
    .then(r => {
      if (r && r.ok) cachePut(url, r.clone());
      return r;
    })
    .catch(() => cacheGet(url).then(hit => hit || Response.error()).catch(() => Response.error()));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // ملفات فايربيز: اللينك ثابت لكل نسخة، فالكاش الأول أسرع وأأمن
  if (url.hostname === SDK_HOST) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit ||
      fetch(req).then(r => { c.put(req, r.clone()); return r; }).catch(() => hit))));
    return;
  }
  if (url.origin !== location.origin) return;

  e.respondWith(networkFirst(req));
});

// الصفحة بتسأل: في نسخة جديدة؟ الرد بيخلّي التاب المفتوح يحدّث نفسه
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type !== 'meteors-check') return;
  const list = SHELL.filter(u => /\.(html|css|js|webmanifest)$/.test(u));
  Promise.all(list.map(u => fetch(keyOf(u), { cache: 'no-store' }).then(r => r.ok ? r.text() : null).catch(() => null)))
    .then(async texts => {
      let changed = false;
      const c = await caches.open(CACHE);
      for (let i = 0; i < list.length; i++) {
        if (texts[i] == null) continue;
        const hit = await c.match(keyOf(list[i]));
        const old = hit ? await hit.text() : null;
        if (old !== texts[i]) {
          await c.put(keyOf(list[i]), new Response(texts[i], { headers: { 'content-type': list[i].endsWith('.js') ? 'application/javascript' : list[i].endsWith('.css') ? 'text/css' : 'text/html' } }));
          if (old !== null) changed = true;
        }
      }
      if (changed && e.source) e.source.postMessage({ type: 'meteors-updated' });
    });
});
