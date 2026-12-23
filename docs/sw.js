/* Service worker do Aniversariantes (versão online) – versão 202612231523
 * Guarda só a "casca" do app para abrir rápido. Dados do Google nunca são guardados aqui. */
const CACHE = 'aniversariantes-__VERSAO__';
const CASCA = ['./', './index.html', './config-loja.js', './manifest.json', './icones/icone-192.png', './icones/icone-512.png', './icones/icone.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CASCA)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;   // Google, fontes etc.: direto pela internet
  // Primeiro a internet (para pegar atualizações); sem internet, usa a cópia guardada
  e.respondWith(fetch(e.request).then(r => { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
