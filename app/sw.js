// CONecta Retiro: permite instalar o app e abrir a casca do app mesmo com internet fraca.
// Sempre busca a versão nova na internet primeiro (sem usar cópia velha do navegador: cache 'no-cache'); só usa a cópia guardada se estiver sem conexão.
// Os dados NÃO ficam aqui: vêm do servidor do Parque a cada abertura.
const CACHE = 'conecta-retiro-1.7.1'; // mude junto com VERSAO (app.js) e versao.json
const CASCA = ['./', './index.html', './app.css', './app.js', './i18n.js', './i18n-abas.js', './ajuda-app.js', './i18n-bloco2.js', './manifest.webmanifest', './icone-192.png', './icone-512.png'];
self.addEventListener('message', e => { if (e.data === 'atualizar') self.skipWaiting(); });
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CASCA)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // servidor de dados e login: nunca guardados
  if (u.pathname.endsWith('/versao.json')) return; // a versão é sempre conferida na internet
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request)));
});

// Avisos de Conversas (Web Push): o servidor manda só {titulo, texto, tag, conversa}; nunca o conteúdo da mensagem.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = {}; }
  e.waitUntil(self.registration.showNotification(String(d.titulo || 'Conversas').slice(0, 80), { body: String(d.texto || 'Nova mensagem').slice(0, 120), tag: String(d.tag || 'conv'), renotify: true, icon: 'icone-192.png', badge: 'icone-192.png', data: { url: 'ferramenta.html?app=1#t=conversas' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const alvo = new URL((e.notification.data && e.notification.data.url) || 'ferramenta.html?app=1#t=conversas', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const aberta = cs.find(c => /\/(ferramenta|index)\.html|\/app\/?$/.test(c.url) || c.url.indexOf(self.registration.scope) === 0);
    if (aberta && 'focus' in aberta) return aberta.focus().then(c => { try { if (c && 'navigate' in c) return c.navigate(alvo); } catch (x) { /* abre nova */ } });
    return self.clients.openWindow(alvo);
  }));
});
