// Google Apps Script do Parque Retiro — roda NA CONTA parqueretirorio@gmail.com (sem Google Cloud).
// Faz o trabalho no Drive para a função "drive" do Supabase (que confere quem está logado).
// Instalação: script.google.com (logado como parqueretirorio@gmail.com) > Novo projeto > colar este código >
//   Configurações do projeto (engrenagem) > Propriedades do script: TOKEN = (texto longo e secreto), CAMPANHAS_ID, ALBUM_ID, ATAS_ID (pasta "Atas Reuniões PR Provisória", só leitura) >
//   Implantar > Nova implantação > Tipo: App da Web > Executar como: Eu > Quem tem acesso: Qualquer pessoa > Implantar (autorizar).
//   Copie o endereço terminado em /exec: ele vai, com o TOKEN, para os segredos do Supabase. Nunca para o site.
var PASTA = 'application/vnd.google-apps.folder';
function prop(n) { return PropertiesService.getScriptProperties().getProperty(n) || ''; }
function ok(o) { o.ok = true; return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function erro(m) { return ContentService.createTextOutput(JSON.stringify({ ok: false, erro: m })).setMimeType(ContentService.MimeType.JSON); }
function limpo(s) { return String(s || '').replace(/[\\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 100) || 'Sem nome'; }
function doGet() { return erro('Use POST.'); }
function doPost(e) {
  try {
    var c = JSON.parse(e.postData.contents);
    if (!prop('TOKEN') || c.token !== prop('TOKEN')) return erro('Não autorizado.');
    var a = c.acao;
    if (a === 'status') return ok({ campanhas: !!prop('CAMPANHAS_ID'), album: !!prop('ALBUM_ID'), atas: !!prop('ATAS_ID') });
    if (a === 'atas_listar') return atasListar(!!c.admin);
    if (a === 'atas_ver') return atasVer(c.id, !!c.admin);
    if (a === 'album') return album();
    if (a === 'cur_eventos') return curEventos(c.onde);
    if (a === 'cur_fotos') return curFotos(c.onde, c.evento, c.de, c.n);
    if (a === 'cur_miniaturas') return curMiniaturas(c.ids);
    if (a === 'cur_mover') return curMover(c.ids, c.para, c.evento, c.quem);
    if (a === 'ev_pasta') return evPasta(c.evId, c.nome, null, c.dt, c.pub);
    if (a === 'ev_ativar') return evPasta(c.evId, c.nome, !!c.ativo, c.dt, c.pub);
    if (a === 'foto_abertos') return fotoAbertos();
    if (a === 'foto_info') return fotoInfo(c.codigo);
    if (a === 'foto_enviar') return fotoEnviar(c.codigo, c.arquivo, c.autor);
    var pasta = pastaCampanha(c.projetoId, c.nome, a === 'listar' || a === 'enviar');
    if (!pasta) return erro('Pasta da campanha não encontrada.');
    if (a === 'listar') {
      var arqs = [], it = pasta.getFiles(), d = pasta.getFolders(), f;
      while (it.hasNext()) { f = it.next(); arqs.push({ id: f.getId(), nome: f.getName(), tipo: f.getMimeType(), tamanho: f.getSize(), em: f.getLastUpdated(), pasta: false, link: f.getUrl() }); }
      while (d.hasNext()) { f = d.next(); arqs.push({ id: f.getId(), nome: f.getName(), tipo: PASTA, tamanho: 0, em: f.getLastUpdated(), pasta: true, link: f.getUrl() }); }
      return ok({ pasta: { id: pasta.getId(), nome: pasta.getName(), link: pasta.getUrl() }, arquivos: arqs });
    }
    if (a === 'enviar') {
      var b = Utilities.newBlob(Utilities.base64Decode(c.arquivo.base64), c.arquivo.tipo || 'application/octet-stream', limpo(c.arquivo.nome));
      var n = pasta.createFile(b); return ok({ arquivo: { id: n.getId(), nome: n.getName() } });
    }
    var arq = DriveApp.getFileById(String(c.id || ''));
    var dentro = false, ps = arq.getParents(); while (ps.hasNext()) if (ps.next().getId() === pasta.getId()) dentro = true;
    if (!dentro) return erro('Este arquivo não pertence à pasta da campanha.');
    if (a === 'apagar') { arq.setTrashed(true); return ok({}); }
    if (a === 'ver') {
      if (c.miniatura) { var t = arq.getThumbnail(); return t ? ok({ tipo: t.getContentType(), base64: Utilities.base64Encode(t.getBytes()) }) : ok({ vazio: true }); }
      if (arq.getSize() > 12 * 1024 * 1024) return erro('Arquivo grande demais para abrir aqui. Use "Abrir no Drive".');
      var bl = arq.getBlob(); return ok({ nome: arq.getName(), tipo: bl.getContentType(), base64: Utilities.base64Encode(bl.getBytes()) });
    }
    return erro('Ação desconhecida.');
  } catch (x) { return erro(String(x.message || x).substring(0, 300)); }
}
function pastaCampanha(id, nome, criar) {
  var raiz = DriveApp.getFolderById(prop('CAMPANHAS_ID')); id = String(id || '').replace(/[^A-Za-z0-9_-]/g, '');
  if (!id) throw new Error('Campanha não informada.');
  var marca = 'pr_id:' + id, it = raiz.getFolders(), f, porNome = null, nl = limpo(nome);
  while (it.hasNext()) { f = it.next(); if (f.getDescription() === marca) return f; if (f.getName() === nl && !porNome) porNome = f; }
  if (porNome) { porNome.setDescription(marca); return porNome; }
  if (!criar) return null;
  f = raiz.createFolder(nl); f.setDescription(marca); return f;
}
function album() {
  var raiz = DriveApp.getFolderById(prop('ALBUM_ID')), pub = null, it = raiz.getFoldersByName('Publicadas');
  pub = it.hasNext() ? it.next() : raiz.createFolder('Publicadas');
  var fotos = [], ok1 = /^image\/(jpeg|png|webp|gif)$/;
  function ler(p, ev) { var fs = p.getFiles(), f; while (fs.hasNext() && fotos.length < 1500) { f = fs.next(); if (ok1.test(f.getMimeType())) fotos.push({ id: f.getId(), nome: f.getName(), evento: ev, em: f.getLastUpdated() }); } }
  ler(pub, ''); var ss = pub.getFolders(), s, n = 0; while (ss.hasNext() && n++ < 40) { s = ss.next(); ler(s, s.getName()); }
  return ok({ fotos: fotos });
}

// ---------- Curadoria de fotos (30/11/2026): fotos NÃO publicadas ficam em "Fotos" (restrita); publicar = mover para "Publicadas" ----------
var IMG = /^image\/(jpeg|png|webp|gif)$/;
function subpasta(raiz, nome, criar) { var it = raiz.getFoldersByName(nome); if (it.hasNext()) return it.next(); return criar ? raiz.createFolder(nome) : null; }
function ladoAlbum(onde, criar) { return subpasta(DriveApp.getFolderById(prop('ALBUM_ID')), onde === 'publicadas' ? 'Publicadas' : 'Fotos', criar); }
function dentroDe(arq, base) { // a foto está direto na pasta-base ou numa subpasta dela
  var ps = arq.getParents(), p, q;
  while (ps.hasNext()) { p = ps.next(); if (p.getId() === base.getId()) return true; q = p.getParents(); while (q.hasNext()) if (q.next().getId() === base.getId()) return true; }
  return false;
}
function chaveCur(onde, ev) { return 'cur:' + onde + ':' + String(ev || '').substring(0, 60); }
function curEventos(onde) {
  var base = ladoAlbum(onde, false); if (!base) return ok({ eventos: [] });
  var ev = [], ss = base.getFolders(), n = 0, temSolta = false, fs = base.getFiles(), f;
  while (fs.hasNext() && !temSolta) { f = fs.next(); if (IMG.test(f.getMimeType())) temSolta = true; }
  if (temSolta) ev.push({ nome: '' });
  while (ss.hasNext() && n++ < 60) ev.push({ nome: ss.next().getName() });
  ev.sort(function (x, y) { return x.nome < y.nome ? -1 : 1; });
  return ok({ eventos: ev });
}
function curFotos(onde, evento, de, n) {
  var base = ladoAlbum(onde, false); if (!base) return ok({ fotos: [], total: 0 });
  var cache = CacheService.getScriptCache(), k = chaveCur(onde, evento), lista = null, bruto = cache.get(k);
  if (bruto) { try { lista = JSON.parse(bruto); } catch (x) { lista = null; } }
  if (!lista) {
    var pasta = evento ? subpasta(base, String(evento), false) : base; lista = [];
    if (pasta) { var fs = pasta.getFiles(), f; while (fs.hasNext() && lista.length < 2000) { f = fs.next(); if (IMG.test(f.getMimeType())) lista.push([f.getId(), f.getName()]); } }
    lista.sort(function (x, y) { return x[1] < y[1] ? -1 : 1; });
    try { cache.put(k, JSON.stringify(lista), 120); } catch (x) { /* lista grande demais para o cache: segue sem */ }
  }
  de = Math.max(0, Number(de) || 0); n = Math.min(60, Math.max(1, Number(n) || 24));
  return ok({ total: lista.length, fotos: lista.slice(de, de + n).map(function (t) { return { id: t[0], nome: t[1] }; }) });
}
function curMiniaturas(ids) {
  var f = ladoAlbum('fotos', false), p = ladoAlbum('publicadas', false), out = [], i, arq, t;
  ids = (ids || []).slice(0, 10);
  for (i = 0; i < ids.length; i++) {
    try {
      arq = DriveApp.getFileById(String(ids[i]));
      if (!((f && dentroDe(arq, f)) || (p && dentroDe(arq, p)))) continue;
      t = arq.getThumbnail(); if (t) out.push({ id: String(ids[i]), tipo: t.getContentType(), base64: Utilities.base64Encode(t.getBytes()) });
    } catch (x) { /* foto sem miniatura: a tela mostra um ícone */ }
  }
  return ok({ miniaturas: out });
}
function curMover(ids, para, evento, quem) {
  var origem = ladoAlbum(para === 'publicadas' ? 'fotos' : 'publicadas', false), alvoBase = ladoAlbum(para === 'publicadas' ? 'publicadas' : 'fotos', true);
  if (!origem) return erro('Pasta de origem não encontrada.');
  ids = (ids || []).slice(0, 30); evento = String(evento || '').substring(0, 100);
  var dest = evento ? subpasta(alvoBase, evento, true) : alvoBase, movidas = 0, falhas = 0, i, arq;
  for (i = 0; i < ids.length; i++) {
    try {
      arq = DriveApp.getFileById(String(ids[i]));
      if (!dentroDe(arq, origem) || !IMG.test(arq.getMimeType())) { falhas++; continue; }
      arq.setDescription((para === 'publicadas' ? 'publicada por ' : 'devolvida à curadoria por ') + String(quem || '?').substring(0, 80) + ' em ' + new Date().toISOString().substring(0, 10));
      arq.moveTo(dest); movidas++;
    } catch (x) { falhas++; }
  }
  var cache = CacheService.getScriptCache(); cache.removeAll([chaveCur('fotos', evento), chaveCur('publicadas', evento)]);
  return ok({ movidas: movidas, falhas: falhas });
}

// ---------- Pasta por evento + envio de fotos por link (30/11/2026) ----------
// Cada evento tem a pasta "Fotos / [nome do evento]" (restrita). A descrição da pasta guarda: pr_ev (código do evento), pr_up (código do link de envio),
// pr_on (1 = envio aberto), pr_dt (data do evento), pr_exp (último dia do envio = data do evento + 30 dias), pr_pub (1 = atividade publicada no site).
function codigoNovo() { var s = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', o = '', i; for (i = 0; i < 16; i++) o += s.charAt(Math.floor(Math.random() * s.length)); return o; }
function metaPasta(p) { var m = {}; String(p.getDescription() || '').split(';').forEach(function (x) { var k = x.indexOf(':'); if (k > 0) m[x.substring(0, k).trim()] = x.substring(k + 1).trim(); }); return m; }
function gravaMeta(p, m) { var o = []; for (var k in m) if (m[k] !== undefined && m[k] !== '') o.push(k + ':' + m[k]); p.setDescription(o.join(';')); }
function hoje() { return Utilities.formatDate(new Date(), 'GMT-3', 'yyyy-MM-dd'); }
function maisDias(iso, n) { var d = new Date(iso + 'T12:00:00-03:00'); d.setDate(d.getDate() + n); return Utilities.formatDate(d, 'GMT-3', 'yyyy-MM-dd'); }
function aberta(m) { return m.pr_on === '1' && (!m.pr_exp || hoje() <= m.pr_exp); }
function evPasta(evId, nome, ativar, dt, pub) { // cria (ou acha) a pasta do evento; ativar = true/false abre/encerra o envio; null só consulta
  var base = ladoAlbum('fotos', true), id = String(evId || '').replace(/[^A-Za-z0-9_-]/g, '').substring(0, 60), it, f, m, achada = null, porNome = null, nl = limpo(nome);
  if (!id) return erro('Evento não informado.');
  it = base.getFolders();
  while (it.hasNext()) { f = it.next(); m = metaPasta(f); if (m.pr_ev === id) { achada = f; break; } if (f.getName() === nl && !m.pr_ev && !porNome) porNome = f; }
  if (!achada) { achada = porNome || base.createFolder(nl); m = { pr_ev: id, pr_up: codigoNovo(), pr_on: '1', pr_exp: maisDias(hoje(), 30) }; } else m = metaPasta(achada);
  if (!m.pr_up) m.pr_up = codigoNovo();
  m.pr_ev = id;
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(dt || '')) && m.pr_dt !== dt) { m.pr_dt = dt; m.pr_exp = maisDias(dt, 30); }
  if (pub !== null && pub !== undefined) m.pr_pub = pub ? '1' : '0';
  if (ativar === true) { m.pr_on = '1'; if (m.pr_exp && hoje() > m.pr_exp) m.pr_exp = maisDias(hoje(), 30); } else if (ativar === false) m.pr_on = '0';
  gravaMeta(achada, m);
  var cache = CacheService.getScriptCache(); cache.put('cod:' + m.pr_up, achada.getId(), 21600); cache.remove('abertos');
  return ok({ codigo: m.pr_up, ativo: aberta(m), pasta: achada.getName(), ate: m.pr_exp || '' });
}
function pastaPorCodigo(cod) {
  cod = String(cod || '').replace(/[^A-Za-z0-9]/g, '');
  if (cod.length < 10) return null;
  var cache = CacheService.getScriptCache(), id = cache.get('cod:' + cod), f;
  if (id) { try { f = DriveApp.getFolderById(id); if (metaPasta(f).pr_up === cod) return f; } catch (x) { /* pasta mudou: procura de novo */ } }
  var base = ladoAlbum('fotos', false); if (!base) return null;
  var it = base.getFolders();
  while (it.hasNext()) { f = it.next(); if (metaPasta(f).pr_up === cod) { cache.put('cod:' + cod, f.getId(), 21600); return f; } }
  return null;
}
function fotoAbertos() { // público: eventos publicados com envio aberto (para a faixa "Envie suas fotos" e o menu do site)
  var cache = CacheService.getScriptCache(), bruto = cache.get('abertos');
  if (bruto) { try { return ok({ eventos: JSON.parse(bruto) }); } catch (x) { /* refaz */ } }
  var base = ladoAlbum('fotos', false), lista = [], it, f, m;
  if (base) { it = base.getFolders(); while (it.hasNext() && lista.length < 40) { f = it.next(); m = metaPasta(f); if (m.pr_ev && m.pr_up && m.pr_pub === '1' && aberta(m)) lista.push({ evento: f.getName(), codigo: m.pr_up, ate: m.pr_exp || '' }); } }
  lista.sort(function (a, b) { return a.ate < b.ate ? 1 : -1; });
  try { cache.put('abertos', JSON.stringify(lista), 120); } catch (x) { /* segue sem cache */ }
  return ok({ eventos: lista });
}
function fotoInfo(cod) {
  var f = pastaPorCodigo(cod); if (!f) return erro('Link inválido.');
  return ok({ evento: f.getName(), ativo: aberta(metaPasta(f)) });
}
function fotoEnviar(cod, arq, autor) {
  var f = pastaPorCodigo(cod); if (!f) return erro('Link inválido.');
  if (!aberta(metaPasta(f))) return erro('O envio de fotos deste evento foi encerrado.');
  if (!arq || !IMG.test(String(arq.tipo || ''))) return erro('Formato não aceito. Envie JPG, PNG ou WebP.');
  var cache = CacheService.getScriptCache(), hora = Utilities.formatDate(new Date(), 'GMT-3', 'yyyyMMddHH'), chave = 'up:' + String(cod).substring(0, 20) + ':' + hora, n = Number(cache.get(chave) || 0);
  if (n >= 250) return erro('Muitas fotos nesta hora. Tente de novo daqui a pouco.');
  cache.put(chave, String(n + 1), 3600);
  var quem = limpo(autor || 'sem nome').substring(0, 40), data = Utilities.formatDate(new Date(), 'GMT-3', 'yyyyMMdd-HHmmss');
  var b = Utilities.newBlob(Utilities.base64Decode(arq.base64), arq.tipo, data + ' - ' + quem + ' - ' + limpo(arq.nome));
  var novo = f.createFile(b); novo.setDescription('enviada por ' + quem + ' em ' + data + ' (autorização de uso marcada)');
  return ok({});
}

// ---------- Atas de reunião (02/12/2026): LEITURA da pasta "Atas Reuniões PR Provisória" (ATAS_ID). Nada é criado, movido nem apagado aqui. ----------
// A pasta tem uma subpasta por ano (2011, 2012...). Pastas especiais: "Restrito (administrador)" (só administradores veem), "_A verificar",
// "Versões originais ..." (aparecem na lista, mas não viram ata) e "Fora das atas ..." (ignorada).
function atasRaiz() { var id = prop('ATAS_ID'); if (!id) throw new Error('A pasta das atas ainda não foi configurada (propriedade ATAS_ID do script).'); return DriveApp.getFolderById(id); }
function atasListar(admin) {
  var raiz = atasRaiz(), out = [], truncou = false, ss = raiz.getFolders(), s, nome, restrito;
  function ler(pasta, rotulo, restr) {
    var fs = pasta.getFiles(), f;
    while (fs.hasNext()) {
      if (out.length >= 600) { truncou = true; return; }
      f = fs.next();
      out.push({ id: f.getId(), nome: f.getName(), tipo: f.getMimeType(), tamanho: f.getSize(), em: f.getLastUpdated(), link: f.getUrl(), pasta: rotulo, restrito: restr });
    }
  }
  ler(raiz, '', false);
  while (ss.hasNext()) {
    s = ss.next(); nome = s.getName(); restrito = /^restrito/i.test(nome);
    if (/^fora das atas/i.test(nome)) continue;
    if (restrito && !admin) continue;
    ler(s, nome, restrito);
  }
  return ok({ pasta: { nome: raiz.getName() }, arquivos: out, truncou: truncou, em: new Date().toISOString() });
}
function atasDentro(arq, base, admin) { // devolve { dentro, restrito }: o arquivo está na pasta das atas (até 2 níveis)?
  var ps = arq.getParents(), p, q, r = { dentro: false, restrito: false };
  while (ps.hasNext()) {
    p = ps.next();
    if (p.getId() === base.getId()) r.dentro = true;
    else { q = p.getParents(); while (q.hasNext()) if (q.next().getId() === base.getId()) { r.dentro = true; r.restrito = /^restrito/i.test(p.getName()); } }
  }
  return r;
}
function atasVer(id, admin) {
  var arq = DriveApp.getFileById(String(id || '').replace(/[^A-Za-z0-9_-]/g, '')), pos = atasDentro(arq, atasRaiz());
  if (!pos.dentro) return erro('Este arquivo não pertence à pasta das atas.');
  if (pos.restrito && !admin) return erro('Este documento é restrito aos administradores.');
  if (arq.getSize() > 12 * 1024 * 1024) return erro('Arquivo grande demais para baixar aqui. Peça o arquivo direto no Drive.');
  var bl = /^application\/vnd\.google-apps\.document$/.test(arq.getMimeType()) ? arq.getAs('application/vnd.openxmlformats-officedocument.wordprocessingml.document') : arq.getBlob();
  return ok({ nome: arq.getName(), tipo: bl.getContentType(), base64: Utilities.base64Encode(bl.getBytes()) });
}
