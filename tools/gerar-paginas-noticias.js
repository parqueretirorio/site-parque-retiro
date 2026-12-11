// Gera n/AAAA-MM-DD.html para cada notícia de noticias-conecta.js (prévia ao colar o link no WhatsApp, Telegram, e-mail...).
// Os aplicativos de mensagem não executam JavaScript: por isso cada notícia tem uma página pequena com título, resumo e imagem
// (Open Graph) que, aberta por uma pessoa, segue direto para a notícia completa. Rodar sempre que acrescentar uma notícia:
//   node tools/gerar-paginas-noticias.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..'), BASE = 'https://parqueretiro.org.br/';
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(raiz, 'noticias-conecta.js'), 'utf8'), ctx);
const lista = ctx.window.PR_NOTICIAS_CONECTA || [];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dir = path.join(raiz, 'n'); fs.mkdirSync(dir, { recursive: true });
for (const f of fs.readdirSync(dir)) if (/^\d{4}-\d{2}-\d{2}\.html$/.test(f) && !lista.some(n => n.id + '.html' === f)) fs.unlinkSync(path.join(dir, f));
for (const n of lista) {
  if (!/^[0-9a-z-]+$/i.test(n.id)) throw new Error('id inválido: ' + n.id);
  const t = n.pt.titulo, d = n.pt.lide, url = BASE + 'n/' + n.id + '.html', alvo = 'noticias-conecta.html?n=' + n.id;
  const html = `<!DOCTYPE html>
<html lang="pt-br">
<head>
<meta charset="UTF-8">
<meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(t)} | Parque Retiro</title>
<meta name="description" content="${esc(d)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Parque de Estudo e Reflexão Retiro">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(t)}">
<meta property="og:description" content="${esc(d)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}noticia-og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="article:published_time" content="${n.data}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(t)}">
<meta name="twitter:description" content="${esc(d)}">
<meta name="twitter:image" content="${BASE}noticia-og.jpg">
<noscript><meta http-equiv="refresh" content="0; url=../${alvo}#completa"></noscript>
<script>
// Segue para a notícia completa, mantendo a origem (?o=) para o contador de visitas.
(function () {
  var o = (location.search.match(/[?&](o|utm_source|origem)=([^&#]*)/) || [])[2];
  location.replace('../${alvo}' + (o ? '&o=' + o : '') + '#completa');
})();
</script>
</head>
<body style="font-family:system-ui,sans-serif;max-width:560px;margin:40px auto;padding:0 16px">
<h1 style="font-size:1.3rem">${esc(t)}</h1>
<p>${esc(d)}</p>
<p><a href="../${alvo}#completa">Continue lendo no site do Parque Retiro</a></p>
</body>
</html>
`;
  fs.writeFileSync(path.join(dir, n.id + '.html'), html);
}
console.log(lista.length + ' páginas em n/');
