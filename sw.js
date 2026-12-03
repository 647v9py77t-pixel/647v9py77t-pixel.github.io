// Service worker do Transpositor: abre na hora pela cópia guardada (sem esperar a internet) e atualiza a cópia
// em segundo plano. A conferência de versão (atualizacao.js, ?rede=1) vai sempre direto para a rede.
const CACHE = 'transpositor-v2';
const LIBV = new URL(self.location).searchParams.get('libv') || '';
const ESCOPO = self.registration.scope;
const PRE = ['transpositor.html', 'index.html'].concat(['pdf.min.js', 'pdf.worker.min.js', 'pdf-lib.min.js', 'jszip.min.js'].map(f => 'lib/' + f + '?v=' + LIBV));
// as bibliotecas mudam de endereço quando mudam de versão (?v=); o resto ignora a query
const chave = u => (u.pathname.includes('/lib/') ? u.origin + u.pathname + u.search : u.origin + u.pathname);
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => Promise.all(PRE.map(p => { const u = new URL(p, ESCOPO);
    return fetch(u, { cache: 'reload' }).then(r => r.ok && c.put(chave(u), r)).catch(() => {}); })))
    .then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k === 'transpositor').map(k => caches.delete(k))))   // cópia do formato antigo
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.searchParams.has('rede')) return;
  const k = chave(u);
  e.respondWith((async () => {
    const c = await caches.open(CACHE), guardada = await c.match(k);
    const rede = fetch(r.url, { cache: 'no-store' }).then(res => { if (res.ok) c.put(k, res.clone()); return res; });
    if (guardada) { e.waitUntil(rede.catch(() => {})); return guardada; }
    try { return await rede; }
    catch (err) { return (await c.match(new URL('transpositor.html', ESCOPO).href)) || Response.error(); }
  })());
});
