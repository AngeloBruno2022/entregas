// Guarda o app no celular para abrir sem internet.
// Ao mudar qualquer arquivo do app, aumente a versão abaixo (v1 → v2…).
importScripts('config.js', 'envio.js');   // mesmo envio do app

const CACHE = 'aviso-entrega-v19';
const FILES = ['./', './index.html', './c.html', './config.js', './envio.js', './diario.js', './video.js', './mp4-muxer.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Arquivos do próprio app: abre da memória na hora e atualiza em segundo plano.
// Outros sites (mapa, fontes) passam direto.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});

// Envio em segundo plano: o Chrome chama quando a internet volta, mesmo com o app fechado.
// Se falhar, o próprio Chrome tenta de novo mais tarde.
self.addEventListener('sync', e => {
  if (e.tag !== 'enviar-fila') return;
  e.waitUntil(DB.get('chave').then(chave => {
    const srv = (typeof SERVIDOR === 'string' ? SERVIDOR : '').trim();
    return srv && chave ? enviarFila(srv, chave) : 0;
  }));
});
