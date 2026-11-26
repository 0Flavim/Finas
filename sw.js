// Service worker: funciona offline depois da primeira visita.
// Estratégia: rede primeiro, com cache como reserva. Para forçar atualização, mude VERSION.
const VERSION = 'fin-v1'
const SHELL = ['./', './index.html', './manifest.json', './icons/icon-192.png']

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      try {
        const res = await fetch(req)
        if (res.ok) cache.put(req, res.clone())
        return res
      } catch {
        return (await cache.match(req)) || (await cache.match('./index.html'))
      }
    })
  )
})
