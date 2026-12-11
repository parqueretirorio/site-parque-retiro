// Notícias: monta a página "CONecta Retiro" (noticias-conecta.html) e o destaque da página Notícias (noticias.html)
// a partir de noticias-conecta.js. O texto das notícias vem em português e espanhol; os outros idiomas mostram o português.
(function () {
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var lista = (window.PR_NOTICIAS_CONECTA || []).slice().sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; });
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var dataPt = function (iso) { var p = String(iso).split('-'); return +p[2] + ' de ' + MESES[+p[1] - 1] + ' de ' + p[0]; };
  var dataFmt = function (iso) { // data no idioma escolhido no site (marcada para o tradutor não mexer)
    var l = window.PR_IDIOMA && PR_IDIOMA.atual ? PR_IDIOMA.atual() : 'pt', p = String(iso).split('-'), t = dataPt(iso);
    if (l !== 'pt') { try { t = new Intl.DateTimeFormat(l, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]))); } catch (e) { /* fica em português */ } }
    return '<time datetime="' + esc(iso) + '" translate="no" class="notranslate">' + esc(t) + '</time>';
  };
  var idioma = function () { var l = window.PR_IDIOMA && PR_IDIOMA.atual ? PR_IDIOMA.atual() : 'pt'; return l === 'es' ? 'es' : 'pt'; };
  var texto = function (n) { var l = idioma(); return { t: n[l] || n.pt, l: n[l] ? l : 'pt' }; };
  var corpo = function (blocos) {
    return blocos.map(function (b) {
      if (b.h) return '<h3>' + esc(b.h) + '</h3>';
      if (b.li) return '<ul>' + b.li.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
      return '<p>' + b.p + '</p>';
    }).join('');
  };
  var param = function () { var m = location.search.match(/[?&]n=([0-9a-z-]+)/i); return m ? m[1] : ''; };


  // ---- Compartilhar (título + resumo + "Continue lendo" com o endereço da prévia n/AAAA-MM-DD.html)
  var TXT = {
    pt: { bt: 'Compartilhar', wa: 'WhatsApp', em: 'E-mail', cp: 'Copiar texto e link', ok: 'Copiado!', cont: 'Continue lendo:', tit: 'Compartilhar esta notícia' },
    es: { bt: 'Compartir', wa: 'WhatsApp', em: 'Correo', cp: 'Copiar texto y enlace', ok: '¡Copiado!', cont: 'Sigue leyendo:', tit: 'Compartir esta noticia' }
  };
  var linkCompartilhar = function (n) { return 'https://parqueretiro.org.br/n/' + encodeURIComponent(n.id) + '.html?o=compartilhar'; };
  var msgCompartilhar = function (n) { var tx = texto(n), T = TXT[tx.l]; return tx.t.titulo + '\n\n' + tx.t.lide + '\n\n' + T.cont + ' ' + linkCompartilhar(n); };
  function blocoCompartilhar(n) {
    var T = TXT[idioma()], m = msgCompartilhar(n), tem = !!(navigator.share);
    return '<div class="nc-comp" data-id="' + esc(n.id) + '"><p class="nc-comp-t"><i class="fas fa-share-alt" aria-hidden="true"></i> ' + esc(T.tit) + '</p>' +
      '<div class="nc-comp-bt">' +
      (tem ? '<button type="button" class="nc-comp-b" data-a="nativo"><i class="fas fa-share-alt" aria-hidden="true"></i> ' + esc(T.bt) + '</button>' : '') +
      '<a class="nc-comp-b" data-a="wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(m) + '"><i class="fab fa-whatsapp" aria-hidden="true"></i> ' + esc(T.wa) + '</a>' +
      '<a class="nc-comp-b" data-a="em" href="mailto:?subject=' + encodeURIComponent(texto(n).t.titulo) + '&body=' + encodeURIComponent(m) + '"><i class="far fa-envelope" aria-hidden="true"></i> ' + esc(T.em) + '</a>' +
      '<button type="button" class="nc-comp-b" data-a="copiar"><i class="far fa-copy" aria-hidden="true"></i> ' + esc(T.cp) + '</button></div>' +
      '<p class="nc-comp-ok" role="status" aria-live="polite"></p></div>';
  }
  function ligaCompartilhar(raiz, n) {
    var nat = raiz.querySelector('[data-a="nativo"]'), cp = raiz.querySelector('[data-a="copiar"]'), ok = raiz.querySelector('.nc-comp-ok');
    if (nat) nat.onclick = function () { try { navigator.share({ title: texto(n).t.titulo, text: texto(n).t.lide, url: linkCompartilhar(n) }).catch(function () { }); } catch (e) { } };
    if (cp) cp.onclick = function () {
      var m = msgCompartilhar(n), fim = function () { ok.textContent = TXT[idioma()].ok; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(m).then(fim, function () { window.prompt('', m); });
      else window.prompt('', m);
    };
  }

  // ---- Página CONecta Retiro
  var art = document.getElementById('nc-artigo'), ant = document.getElementById('nc-anteriores');
  function paginaConecta(abrir) {
    if (!lista.length) { art.innerHTML = '<p class="vazio">Ainda não há notícias publicadas.</p>'; return; }
    var id = param(), n = lista.filter(function (x) { return x.id === id; })[0] || lista[0], ehUltima = n === lista[0];
    var tx = texto(n), aberto = abrir != null ? abrir : /completa/.test(location.hash) || !!param();
    art.innerHTML =
      (ehUltima ? '' : '<p class="nc-aviso"><a href="noticias-conecta.html"><i class="fas fa-arrow-left" aria-hidden="true"></i> Ver a notícia mais recente</a></p>') +
      '<p class="nc-data"><i class="far fa-calendar" aria-hidden="true"></i> ' + dataFmt(n.data) + '</p>' +
      '<div lang="' + tx.l + '" translate="no" class="notranslate"><h2 class="nc-titulo">' + esc(tx.t.titulo) + '</h2>' +
      '<p class="nc-lide">' + esc(tx.t.lide) + '</p>' +
      '<div class="nc-corpo" id="completa"' + (aberto ? '' : ' hidden') + '>' + corpo(tx.t.corpo) + '</div></div>' +
      '<p><button type="button" class="btn-visit btn-large" id="nc-ler" aria-controls="completa" aria-expanded="' + aberto + '">' +
      (aberto ? '<i class="fas fa-chevron-up" aria-hidden="true"></i> Recolher a notícia' : '<i class="fas fa-book-open" aria-hidden="true"></i> Ler a notícia completa') + '</button></p>' +
      blocoCompartilhar(n);
    ligaCompartilhar(art.querySelector('.nc-comp'), n);
    document.getElementById('nc-ler').onclick = function () { paginaConecta(!aberto); if (!aberto) document.getElementById('completa').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    var outras = lista.filter(function (x) { return x !== n; });
    ant.innerHTML = '<h2><i class="fas fa-history" aria-hidden="true"></i> Alterações anteriores</h2>' +
      (outras.length ? '<ul>' + outras.map(function (x) {
        return '<li><a href="noticias-conecta.html?n=' + encodeURIComponent(x.id) + '#completa"><i class="far fa-calendar" aria-hidden="true"></i> ' + dataFmt(x.data) + '</a>' + (x === lista[0] ? ' <small>(mais recente)</small>' : '') + '</li>';
      }).join('') + '</ul>'
        : '<p class="vazio">As atualizações das próximas semanas vão aparecer aqui, pela data.</p>');
  }

  // ---- Destaque na página Notícias
  var dest = document.getElementById('nc-destaque');
  function destaque() {
    if (!lista.length) { dest.innerHTML = '<p class="vazio">Ainda não há notícias publicadas.</p>'; return; }
    var n = lista[0], tx = texto(n);
    dest.innerHTML = '<p class="nc-data"><i class="far fa-calendar" aria-hidden="true"></i> ' + dataFmt(n.data) + '</p>' +
      '<div lang="' + tx.l + '" translate="no" class="notranslate"><h3 class="nc-titulo">' + esc(tx.t.titulo) + '</h3><p class="nc-lide">' + esc(tx.t.lide) + '</p></div>' +
      '<p><a class="btn-visit btn-large" href="noticias-conecta.html?n=' + encodeURIComponent(n.id) + '#completa"><i class="fas fa-book-open" aria-hidden="true"></i> Ler a notícia completa</a></p>' + blocoCompartilhar(n);
    ligaCompartilhar(dest.querySelector('.nc-comp'), n);
  }

  function monta() { if (art && ant) paginaConecta(); if (dest) destaque(); }
  monta();
  document.addEventListener('pr-idioma', function () { monta(); });
  window.PR_NOTICIAS = { lista: lista, dataPt: dataPt };
})();
