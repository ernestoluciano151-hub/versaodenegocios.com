// VN Commerce Service Worker v2.0

const STATIC_CACHE = 'vn-commerce-v2-static'
const OFFLINE_URL = '/offline.html'

// ─── Instalar ─────────────────────────────────────────────────────────────────

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll([OFFLINE_URL, '/icons/icon-192x192.png'])))
  self.skipWaiting()
})

// ─── Activar: apaga o que ficou de versões antigas ────────────────────────────

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('vn-commerce-') && k !== STATIC_CACHE).map((k) => caches.delete(k)))
    )
  )
  self.clients.claim()
})

// ─── Pedidos ──────────────────────────────────────────────────────────────────
// Só trata da abertura de páginas: vai sempre à internet e, sem ligação, mostra
// a página de aviso. Preços, stock, carrinho e conta nunca ficam guardados aqui,
// para o cliente não ver dados antigos.

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_URL)))
})

// ─── Push Notifications ───────────────────────────────────────────────────────

self.addEventListener('push', (event) => {
  if (!event.data) return
  const data = event.data.json()
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'VN Commerce', {
      body: data.body ?? '',
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-72x72.png',
      data: { url: data.url ?? '/' },
      actions: data.actions ?? [],
      vibrate: [200, 100, 200],
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification.data?.url ?? '/'
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === targetUrl && 'focus' in client) return client.focus()
      }
      return clients.openWindow(targetUrl)
    })
  )
})

// ─── Background Sync (for offline order queue) ────────────────────────────────

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-orders') {
    event.waitUntil(syncPendingOrders())
  }
})

async function syncPendingOrders() {
  // Future: sync orders created while offline
  console.log('[SW] Background sync triggered')
}
