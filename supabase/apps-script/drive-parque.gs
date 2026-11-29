// Google Apps Script do Parque Retiro — roda NA CONTA parqueretirorio@gmail.com (sem Google Cloud).
// Faz o trabalho no Drive para a função "drive" do Supabase (que confere quem está logado).
// Instalação: script.google.com (logado como parqueretirorio@gmail.com) > Novo projeto > colar este código >
//   Configurações do projeto (engrenagem) > Propriedades do script: TOKEN = (texto longo e secreto), CAMPANHAS_ID, ALBUM_ID >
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
    if (a === 'status') return ok({ campanhas: !!prop('CAMPANHAS_ID'), album: !!prop('ALBUM_ID') });
    if (a === 'album') return album();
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
