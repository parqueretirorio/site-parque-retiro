/**
 * fase-c-modelos.js — CONecta Retiro (04/12/2026)
 * Modelos de quadro para os "Quadros de projetos" (CONecta Comunicação › Planejar › Quadros de projetos).
 *
 * Um modelo só diz com que cartões um quadro NOVO começa. Depois de criado, o quadro é independente do modelo:
 * mexer aqui não altera quadros que já existem. Para acrescentar um modelo, acrescente um item em MODELOS.
 *
 * Regras:
 *  - Os cartões do modelo entram na coluna "A fazer", SEM responsável e SEM prazo (nada é inventado; quem organiza define).
 *  - tipo: 'digital' | 'fisica' | 'outro'.
 *  - Medidas: só as já aprovadas em 30/11/2026 (Feed 1080×1350, Story/Reels 1080×1920, thumbnail 16:9, WhatsApp 1500×1500,
 *    banner do site 1920×640 + celular 1200×900). O que ainda não foi decidido aparece como "a definir".
 *
 * "Campanha de evento": peças e providências do briefing do Encontro Estacional de Verão (20/12/2026), usadas aqui só como EXEMPLO
 * de quadro. Fonte: briefing-encontro-estacional-verao-2026.md, seções 5.1, 10, 11, 12 e 13.
 */
window.PR_QUADRO_MODELOS = (() => {
  // Colunas padrão. Os ids são fixos (as regras de aprovação dependem deles); o NOME de cada coluna pode ser renomeado em cada quadro.
  const COLUNAS_PADRAO = [
    { id: 'a_fazer',   nome: 'A fazer',      cor: '#6c7a7b' },
    { id: 'producao',  nome: 'Em produção',  cor: '#b8620f' },
    { id: 'aprovacao', nome: 'Em aprovação', cor: '#6a3d9a' },
    { id: 'aprovada',  nome: 'Aprovada',     cor: '#2e7d32' },
    { id: 'publicada', nome: 'Publicada',    cor: '#00838f' }
  ];

  const D = (titulo, canal, formato, obs) => ({ titulo, tipo: 'digital', canal: canal || '', formato: formato || '', obs: obs || '' });
  const F = (titulo, canal, formato, obs) => ({ titulo, tipo: 'fisica', canal: canal || '', formato: formato || '', obs: obs || '' });

  const MODELOS = [
    { id: 'branco', nome: 'Em branco', descricao: 'Quadro vazio, com as cinco colunas padrão.', cartoes: [] },
    { id: 'evento', nome: 'Campanha de evento', descricao: 'Peças e providências de uma campanha de evento (exemplo: Encontro Estacional de Verão).', cartoes: [
      // 10.1 Peças principais
      F('Cartaz oficial', 'Impresso', 'A3, A4 ou os dois: a definir'),
      D('Post quadrado para Instagram e Facebook', 'Instagram / Facebook', 'a definir (feed aprovado: 1080 × 1350)'),
      D('Post vertical', 'Instagram / Facebook', '1080 × 1350'),
      D('Stories', 'Instagram / Facebook', '1080 × 1920'),
      D('Capa ou destaque para redes sociais', 'Redes sociais', 'a definir'),
      D('Banner para o site', 'Site', '1920 × 640 (computador) e 1200 × 900 (celular)'),
      D('Imagem de divulgação para WhatsApp', 'WhatsApp', '1500 × 1500'),
      // 10.2 Vídeos
      D('Vídeo-convite institucional', 'Redes sociais / WhatsApp', 'a definir'),
      D('Vídeo curto sobre o significado do Encontro Estacional', 'Reels / Stories', '1080 × 1920'),
      D('Vídeo de apresentação do novo site e aplicativo', 'Redes sociais / YouTube', 'a definir'),
      D('Vídeo de cobertura do evento', 'Redes sociais / YouTube', 'a definir'),
      // 10.3 Textos
      D('Convite institucional (texto)', 'Todos os canais'),
      D('Mensagem curta para WhatsApp', 'WhatsApp'),
      D('Texto para Instagram', 'Instagram'),
      D('Texto para Facebook', 'Facebook'),
      D('Texto para o site', 'Site'),
      D('Texto de apresentação da plataforma', 'Site / redes sociais'),
      D('Mensagem de agradecimento', 'Todos os canais', '', 'Para depois do evento.'),
      // 10.4, 11, 12 Links, formulário e QR
      D('Links programáticos (formulário, site, aplicativo, informações do evento)', 'Todas as peças digitais', '', 'Testar os links antes de publicar.'),
      D('Formulário de confirmação de presença', 'Site', '', 'Mesma mecânica do último evento; só muda o nome do evento.'),
      D('QR Code de confirmação de presença', 'Cartazes, peças digitais e convites', 'a definir'),
      F('QR Code do Wi-Fi e placa de identificação', 'Recepção do Parque', 'a definir', 'Depende dos dados da rede. Não divulgar a senha em peças públicas.'),
      // 5.1 e 13 Infraestrutura e ambientação
      F('Placas da Visita Guiada', 'Parque', 'a definir', 'Definir quantidade e dimensões; conferir fixação e legibilidade.'),
      F('Manta de ímã para as placas', 'Parque', 'a definir', 'Comprar e verificar dimensões.'),
      F('Azulejo dos alojamentos: "Paz, Força e Alegria"', 'Alojamentos', 'a definir', 'Proposta gráfica, tipografia, cores, dimensões, quantidade, fornecedor e custo; aprovar protótipo.')
    ] }
  ];

  return { COLUNAS_PADRAO, MODELOS };
})();
