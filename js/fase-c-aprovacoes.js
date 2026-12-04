/**
 * fase-c-aprovacoes.js — CONecta Retiro (04/12/2026)
 * Aprovação dos cartões dos Quadros de projetos (CONecta Comunicação › Planejar › Quadros de projetos).
 *
 * Versão enxuta da Fase C: aprovação por cartão, com registro de quem decidiu, quando e com qual comentário.
 * (Fluxos em sequência/paralelo e aprovação por e-mail continuam como ideia futura; ver registros do projeto.)
 *
 * Regras (funções puras, testadas sem tela):
 *  1. Só se chega a "Aprovada" vindo de "Em aprovação" (nada pula a revisão).
 *  2. Só se chega a "Publicada" vindo de "Aprovada" (com aprovação registrada).
 *  3. Devolver (Em aprovação → Em produção) exige comentário.
 *  4. Tirar um cartão de "Aprovada"/"Publicada" para trás ("retirar aprovação") exige comentário e apaga a aprovação vigente;
 *     o histórico continua guardando tudo.
 *  5. Todo movimento grava uma linha no histórico: quem, quando (ISO), de, para, comentário.
 * Os ids das colunas são fixos: a_fazer, producao, aprovacao, aprovada, publicada.
 */
window.PR_APROVACOES = (() => {
  const ORDEM = ['a_fazer', 'producao', 'aprovacao', 'aprovada', 'publicada'];
  const idx = c => ORDEM.indexOf(c);

  // Diz se o cartão pode ir para a coluna `destino`. Devolve { ok, erro, exigeComentario, acao }.
  function validar(cartao, destino) {
    const de = cartao.coluna;
    if (idx(destino) < 0) return { ok: false, erro: 'Coluna desconhecida.' };
    if (de === destino) return { ok: false, erro: 'O cartão já está nesta coluna.' };
    if (destino === 'aprovada') {
      if (de !== 'aprovacao') return { ok: false, erro: 'Só se aprova o que está em "Em aprovação". Envie o cartão para aprovação primeiro.' };
      return { ok: true, acao: 'aprovou' };
    }
    if (destino === 'publicada') {
      if (de !== 'aprovada' || !cartao.aprovacao) return { ok: false, erro: 'Só se publica o que já foi aprovado.' };
      return { ok: true, acao: 'publicou' };
    }
    if (de === 'aprovada' || de === 'publicada') return { ok: true, acao: 'retirou aprovação', exigeComentario: true };
    if (de === 'aprovacao' && destino === 'producao') return { ok: true, acao: 'devolveu', exigeComentario: true };
    return { ok: true, acao: 'moveu' };
  }

  // Aplica o movimento e devolve um cartão NOVO (o original não é alterado). Lança Error com a mensagem em caso de violação de regra.
  function mover(cartao, destino, por, em, comentario) {
    const v = validar(cartao, destino);
    if (!v.ok) throw new Error(v.erro);
    const coment = String(comentario || '').trim();
    if (v.exigeComentario && !coment) throw new Error('Escreva um comentário para ' + (v.acao === 'devolveu' ? 'devolver o cartão' : 'retirar a aprovação') + '.');
    const novo = { ...cartao, coluna: destino, hist: (cartao.hist || []).concat([{ em, por, acao: v.acao, de: cartao.coluna, para: destino, coment }]) };
    if (destino === 'aprovada') novo.aprovacao = { por, em, coment };
    else if (destino !== 'publicada') novo.aprovacao = null;
    return novo;
  }

  const aprovar = (cartao, por, em, comentario) => mover(cartao, 'aprovada', por, em, comentario);
  const devolver = (cartao, por, em, comentario) => mover(cartao, 'producao', por, em, comentario);

  // Destinos que a tela oferece direto, sem comentário. Aprovar, devolver e retirar aprovação têm botão próprio.
  function destinosRapidos(cartao) {
    return ORDEM.filter(c => { const v = validar(cartao, c); return v.ok && !v.exigeComentario && c !== 'aprovada'; });
  }

  // Cartões à espera de decisão (coluna "Em aprovação"), ignorando arquivados.
  const pendentes = cartoes => (cartoes || []).filter(c => c.coluna === 'aprovacao' && !c.arquivado);

  return { ORDEM, validar, mover, aprovar, devolver, destinosRapidos, pendentes };
})();
