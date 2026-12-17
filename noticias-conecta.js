// Notícias do CONecta Retiro (página noticias-conecta.html e destaque em noticias.html).
// Para publicar a notícia da semana: acrescente um item NO INÍCIO da lista, com a data (AAAA-MM-DD),
// o texto em português (pt) e em espanhol (es). A anterior passa sozinha para "Alterações anteriores".
// DEPOIS de acrescentar a notícia, rode:  node tools/gerar-paginas-noticias.js  (cria n/AAAA-MM-DD.html, a prévia do link compartilhado) e publique também a pasta n/.
// corpo: blocos { h: 'subtítulo' } ou { p: 'parágrafo' } ou { li: ['item', ...] }. Pode usar <strong> e <a href="...">.
window.PR_NOTICIAS_CONECTA = [
  {
    id: '2026-12-17',
    data: '2026-12-17',
    pt: {
      titulo: 'ZAP, a apresentação em vídeo de toda a plataforma e novas páginas: a semana de 11 a 17 de dezembro',
      lide: 'Na semana de 11 a 17 de dezembro, a plataforma ganhou o ZAP, um espaço de conversas privadas, e ficou pronta a apresentação em vídeo, narrada e com legendas, de todo o site e do aplicativo. Duas páginas públicas também foram completadas.',
      corpo: [
        { h: 'Apresentação em vídeo de toda a plataforma' },
        { p: 'Ficou pronta a <strong>apresentação completa da plataforma CONecta Retiro</strong>, em vídeo, com <strong>narração e legendas</strong>, feita para quem tem pouca prática com tecnologia. Ela mostra, passo a passo, cada tela, com o trecho em destaque. São três partes: a <strong>área pública do site</strong>, na ordem do menu do topo; a <strong>área restrita</strong>, com o login e todas as ferramentas; e o <strong>aplicativo no celular</strong>. Para quem quiser ir direto a um assunto, a parte da área restrita começa em <a href="https://youtu.be/nVACfhxNJ3Y?t=1168" target="_blank" rel="noopener">19min28s</a> e a do aplicativo em <a href="https://youtu.be/nVACfhxNJ3Y?t=2140" target="_blank" rel="noopener">35min40s</a>. <a href="https://youtu.be/nVACfhxNJ3Y" target="_blank" rel="noopener">Assista à apresentação completa no YouTube</a>. As imagens usam uma conta de teste e dados de exemplo, sem informações de pessoas reais.' },
        { h: 'ZAP: conversas dentro da plataforma' },
        { p: 'As antigas Rodas de Conversa deram lugar ao <strong>ZAP</strong>, um espaço de conversas privadas, com jeito de WhatsApp, dentro do site e do aplicativo. Cada conversa tem um <strong>link de convite</strong>: quem abre o link faz o cadastro ou entra e, com a conta aprovada, já cai na conversa. O ZAP tem respostas, reações, citação de pessoas com @, <strong>enquetes</strong> e <strong>confirmação de presença</strong>. Os arquivos continuam no Drive do Parque, e o ZAP guarda só o link. No celular, ele pode <strong>avisar quando chega mensagem nova</strong>, sem mostrar o texto; no iPhone, isso exige instalar o aplicativo na Tela de Início. Já foram criadas as conversas <strong>Mestres</strong>, <strong>Parque Retiro</strong>, <strong>Construção</strong>, <strong>Manutenção</strong> e <strong>2027 - Abertura de Escola</strong>. Esta novidade está em fase de teste: falta confirmar o uso com várias pessoas ao mesmo tempo e os avisos em celulares reais.' },
        { h: 'Compartilhar as notícias' },
        { p: 'Cada notícia agora tem botões para <strong>compartilhar</strong> por WhatsApp, e-mail ou copiando o texto e o link, para que mais gente saiba do que acontece no Parque.' },
        { h: 'Páginas públicas completadas' },
        { li: [
          '<strong>Comunidades da Mensagem:</strong> a página deixou de estar em construção e apresenta a <strong>Comunidade Quarta Feira</strong>. Para participar ou saber mais, basta falar pelo WhatsApp do Parque Retiro.',
          '<strong>Mensagem de Silo:</strong> ganhou uma breve definição, com as três partes da proposta: o Livro, a Experiência e o Caminho.'
        ] },
        { h: 'Ajuda para quem chega' },
        { p: 'Quem recebe um convite agora encontra, na tela de entrada, orientações sobre o cadastro, a aprovação e a instalação do aplicativo. A Ajuda do aplicativo também ganhou um assunto sobre o ZAP.' },
        { h: 'Encontro Estacional de Verão' },
        { p: 'O <strong>Encontro Estacional de Verão</strong> já está cadastrado na lista de Atividades do site. Será em <strong>20 de dezembro</strong> e será também a apresentação oficial da plataforma.' },
        { h: 'Como participar' },
        { p: 'A frente de ação CONecta Retiro continua toda quinta-feira, às 19h.' }
      ]
    },
    es: {
      titulo: 'ZAP, la presentación en video de toda la plataforma y nuevas páginas: la semana del 11 al 17 de diciembre',
      lide: 'En la semana del 11 al 17 de diciembre, la plataforma estrenó el ZAP, un espacio de conversaciones privadas, y quedó lista la presentación en video, narrada y con subtítulos, de todo el sitio y de la aplicación. También se completaron dos páginas públicas.',
      corpo: [
        { h: 'Presentación en video de toda la plataforma' },
        { p: 'Quedó lista la <strong>presentación completa de la plataforma CONecta Retiro</strong>, en video, con <strong>narración y subtítulos</strong>, pensada para quien tiene poca práctica con la tecnología. Muestra, paso a paso, cada pantalla, con el fragmento resaltado. Son tres partes: el <strong>área pública del sitio</strong>, en el orden del menú superior; el <strong>área restringida</strong>, con el inicio de sesión y todas las herramientas; y la <strong>aplicación en el celular</strong>. Para ir directo a un tema, la parte del área restringida empieza en <a href="https://youtu.be/nVACfhxNJ3Y?t=1168" target="_blank" rel="noopener">19 min 28 s</a> y la de la aplicación en <a href="https://youtu.be/nVACfhxNJ3Y?t=2140" target="_blank" rel="noopener">35 min 40 s</a>. <a href="https://youtu.be/nVACfhxNJ3Y" target="_blank" rel="noopener">Mira la presentación completa en YouTube</a>. Las imágenes usan una cuenta de prueba y datos de ejemplo, sin información de personas reales. El video está en portugués.' },
        { h: 'ZAP: conversaciones dentro de la plataforma' },
        { p: 'Las antiguas Ruedas de conversación dieron lugar al <strong>ZAP</strong>, un espacio de conversaciones privadas, con aspecto de WhatsApp, dentro del sitio y de la aplicación. Cada conversación tiene un <strong>enlace de invitación</strong>: quien abre el enlace se registra o inicia sesión y, con la cuenta aprobada, entra directamente a la conversación. El ZAP tiene respuestas, reacciones, mención de personas con @, <strong>encuestas</strong> y <strong>confirmación de asistencia</strong>. Los archivos siguen en el Drive del Parque y el ZAP guarda solo el enlace. En el celular puede <strong>avisar cuando llega un mensaje nuevo</strong>, sin mostrar el texto; en el iPhone, esto exige instalar la aplicación en la pantalla de inicio. Ya se crearon las conversaciones <strong>Mestres</strong>, <strong>Parque Retiro</strong>, <strong>Construção</strong>, <strong>Manutenção</strong> y <strong>2027 - Abertura de Escola</strong>. Esta novedad está en fase de prueba: falta confirmar el uso con varias personas al mismo tiempo y los avisos en celulares reales.' },
        { h: 'Compartir las noticias' },
        { p: 'Cada noticia ahora tiene botones para <strong>compartir</strong> por WhatsApp, correo electrónico o copiando el texto y el enlace, para que más gente conozca lo que sucede en el Parque.' },
        { h: 'Páginas públicas completadas' },
        { li: [
          '<strong>Comunidades del Mensaje:</strong> la página dejó de estar en construcción y presenta la <strong>Comunidad Quarta Feira</strong>. Para participar o saber más, basta escribir al WhatsApp del Parque Retiro.',
          '<strong>Mensaje de Silo:</strong> ganó una breve definición, con las tres partes de la propuesta: el Libro, la Experiencia y el Camino.'
        ] },
        { h: 'Ayuda para quien llega' },
        { p: 'Quien recibe una invitación ahora encuentra, en la pantalla de entrada, orientaciones sobre el registro, la aprobación y la instalación de la aplicación. La Ayuda de la aplicación también incorporó un tema sobre el ZAP.' },
        { h: 'Encuentro Estacional de Verano' },
        { p: 'El <strong>Encuentro Estacional de Verano</strong> ya está registrado en la lista de Actividades del sitio. Será el <strong>20 de diciembre</strong> y será también la presentación oficial de la plataforma.' },
        { h: 'Cómo participar' },
        { p: 'El frente de acción CONecta Retiro continúa todos los jueves, a las 19 h (hora de Brasil).' }
      ]
    }
  },
  {
    id: '2026-12-10',
    data: '2026-12-10',
    pt: {
      titulo: 'Novo visual da área restrita, Ficha da atividade e Rodas de Conversa: o Parque se prepara para o Encontro de Verão',
      lide: 'Na semana de 4 a 10 de dezembro, a plataforma ganhou um menu lateral no computador, um novo banner do Encontro de 20 de dezembro, a Ficha da atividade e uma conversa em grupo com cara de WhatsApp.',
      corpo: [
        { h: 'Um menu que mostra tudo de uma vez' },
        { p: 'No computador, a área restrita agora abre com um <strong>menu lateral</strong>, que lista as áreas de trabalho organizadas por assunto. Ele mostra as mesmas áreas de antes e respeita as mesmas permissões: cada pessoa vê só o que pode usar. Quem preferir o visual antigo, em caixas, pode voltar a ele. No aplicativo, as áreas passaram a abrir em <strong>sanfona</strong>: um toque abre o assunto, outro fecha.' },
        { h: 'A atividade é o ponto de partida' },
        { p: 'Toda ideia do Parque começa em uma <strong>atividade</strong>. A nova <strong>Ficha da atividade</strong> mostra, em uma tela, o caminho de cada uma: se já está no calendário, se tem banner e se foi divulgada nas redes. Nada é obrigatório, mas o básico é simples de lembrar: marcar no calendário, ter ao menos um banner na página inicial do site, no computador e no celular, e avisar nas redes do Parque.' },
        { h: 'Banner do Encontro de Verão' },
        { p: 'A página inicial do site passou a mostrar o banner do Encontro Estacional de Verão, em 20 de dezembro, no computador e no celular.' },
        { h: 'Rodas de Conversa' },
        { p: 'Os antigos Grupos de Discussão agora se chamam <strong>Rodas de Conversa</strong> e têm o visual de uma conversa de WhatsApp: a lista de rodas de um lado, a conversa do outro e, no celular, uma tela de cada vez. Continuam as respostas, as menções, as reações, os anexos, as enquetes e os avisos fixados. Esta novidade está em fase de teste: ainda falta confirmar, com pessoas diferentes ao mesmo tempo, que todas veem as mesmas mensagens.' },
        { h: 'Para aprender a usar o site' },
        { p: 'Está em preparação uma <strong>apresentação em vídeo, narrada e com legendas</strong>, que mostra passo a passo cada página pública do site, para quem tem pouca prática com tecnologia. Ela será apresentada aos Mestres.' },
        { h: 'Como participar' },
        { p: 'A frente de ação CONecta Retiro continua toda quinta-feira, às 19h. O Encontro será em <strong>20 de dezembro</strong>, e será também a apresentação oficial da plataforma.' }
      ]
    },
    es: {
      titulo: 'Nuevo aspecto del área restringida, Ficha de la actividad y Ruedas de conversación: el Parque se prepara para el Encuentro de Verano',
      lide: 'En la semana del 4 al 10 de diciembre, la plataforma estrenó un menú lateral en la computadora, un nuevo banner del Encuentro del 20 de diciembre, la Ficha de la actividad y una conversación grupal con aspecto de WhatsApp.',
      corpo: [
        { h: 'Un menú que muestra todo de una vez' },
        { p: 'En la computadora, el área restringida ahora se abre con un <strong>menú lateral</strong>, que lista las áreas de trabajo organizadas por tema. Muestra las mismas áreas de antes y respeta los mismos permisos: cada persona ve solo lo que puede usar. Quien prefiera el aspecto anterior, en cajas, puede volver a él. En la aplicación, las áreas ahora se abren en <strong>acordeón</strong>: un toque abre el tema, otro lo cierra.' },
        { h: 'La actividad es el punto de partida' },
        { p: 'Toda idea del Parque empieza en una <strong>actividad</strong>. La nueva <strong>Ficha de la actividad</strong> muestra, en una sola pantalla, el camino de cada una: si ya está en el calendario, si tiene banner y si se difundió en las redes. Nada es obligatorio, pero lo básico es fácil de recordar: marcarla en el calendario, tener al menos un banner en la página de inicio del sitio, en la computadora y en el celular, y avisar en las redes del Parque.' },
        { h: 'Banner del Encuentro de Verano' },
        { p: 'La página de inicio del sitio pasó a mostrar el banner del Encuentro Estacional de Verano, el 20 de diciembre, en la computadora y en el celular.' },
        { h: 'Ruedas de conversación' },
        { p: 'Los antiguos Grupos de Discusión ahora se llaman <strong>Ruedas de conversación</strong> y tienen el aspecto de una conversación de WhatsApp: la lista de ruedas a un lado, la conversación al otro y, en el celular, una pantalla a la vez. Continúan las respuestas, las menciones, las reacciones, los archivos adjuntos, las encuestas y los avisos fijados. Esta novedad está en fase de prueba: todavía falta confirmar, con personas distintas al mismo tiempo, que todas ven los mismos mensajes.' },
        { h: 'Para aprender a usar el sitio' },
        { p: 'Se está preparando una <strong>presentación en video, narrada y con subtítulos</strong>, que muestra paso a paso cada página pública del sitio, para quien tiene poca práctica con la tecnología. Se presentará a los Maestros.' },
        { h: 'Cómo participar' },
        { p: 'El frente de acción CONecta Retiro continúa todos los jueves, a las 19 h (hora de Brasil). El Encuentro será el <strong>20 de diciembre</strong>, y será también la presentación oficial de la plataforma.' }
      ]
    }
  },
  {
    id: '2026-12-03',
    data: '2026-12-03',
    pt: {
      titulo: 'Inscrição com Pix, fotos enviadas por todos e atas ligadas ao Drive: a semana de 27 de novembro a 3 de dezembro',
      lide: 'O almoço de 29 de novembro teve inscrição e pagamento pelo site. A semana trouxe também o envio aberto de fotos dos eventos, a ligação das atas com o Drive do Parque e a entrada de 188 títulos na Biblioteca.',
      corpo: [
        { h: 'Inscrição pelo site' },
        { p: 'Quem quis participar do almoço <strong>Entre Princípios e Vivências</strong> pôde se inscrever pelo site e pagar com <strong>Pix</strong>. Quem ainda não tinha conta criou uma na hora, com e-mail e senha, e quem já tinha confirmou com a própria senha. É um passo para que todo visitante do Parque tenha um cadastro, inclusive para o Wi-Fi.' },
        { h: 'Quem pode fazer o quê' },
        { p: 'A área restrita passou a mostrar o <strong>tipo de acesso</strong> de cada pessoa: Administrador Geral, Administrador ou Membro. Dentro de cada atividade, o <strong>Responsável</strong> vê os dados dos inscritos e confirma os pagamentos, e o <strong>Co-responsável</strong> confirma pagamentos e marca presença, vendo só nome e WhatsApp.' },
        { h: 'As fotos dos eventos' },
        { li: [
          '<strong>Envio aberto:</strong> qualquer pessoa pode enviar fotos de um evento por um link, sem criar conta, por até 30 dias depois da data do evento. Nada vai para o site sem antes passar pela curadoria da equipe.',
          '<strong>Pasta por evento:</strong> cada atividade ganha a sua pasta no Drive do Parque, e o envio abre dentro do Álbum de fotos, sem item novo no menu.'
        ] },
        { h: 'Atas e Biblioteca' },
        { li: [
          '<strong>Atas ligadas ao Drive:</strong> na área restrita, é possível ver a lista de arquivos de atas guardados no Drive do Parque, baixar e sincronizar com o cadastro. Cada versão de uma ata tem agora um código próprio.',
          '<strong>Biblioteca:</strong> o acervo ganhou o campo <strong>Idioma</strong> e a importação de listas de livros. Entraram <strong>188 títulos</strong>, e a conferência dos exemplares na estante está sendo feita pelo aplicativo, no celular.'
        ] },
        { h: 'Encontro de Verão' },
        { p: 'A página do evento de 20 de dezembro já está no site. Falta cadastrá-lo na lista de atividades e no calendário.' }
      ]
    },
    es: {
      titulo: 'Inscripción con Pix, fotos enviadas por todos y actas vinculadas al Drive: la semana del 27 de noviembre al 3 de diciembre',
      lide: 'El almuerzo del 29 de noviembre tuvo inscripción y pago por el sitio. La semana trajo también el envío abierto de fotos de los eventos, la vinculación de las actas con el Drive del Parque y la entrada de 188 títulos en la Biblioteca.',
      corpo: [
        { h: 'Inscripción por el sitio' },
        { p: 'Quien quiso participar del almuerzo <strong>Entre Principios y Vivencias</strong> pudo inscribirse por el sitio y pagar con <strong>Pix</strong>. Quien aún no tenía cuenta creó una en el momento, con correo y contraseña, y quien ya la tenía confirmó con su propia contraseña. Es un paso para que todo visitante del Parque tenga un registro, también para el Wi-Fi.' },
        { h: 'Quién puede hacer qué' },
        { p: 'El área restringida pasó a mostrar el <strong>tipo de acceso</strong> de cada persona: Administrador General, Administrador o Miembro. Dentro de cada actividad, el <strong>Responsable</strong> ve los datos de los inscritos y confirma los pagos, y el <strong>Co-responsable</strong> confirma pagos y marca la asistencia, viendo solo nombre y WhatsApp.' },
        { h: 'Las fotos de los eventos' },
        { li: [
          '<strong>Envío abierto:</strong> cualquier persona puede enviar fotos de un evento por un enlace, sin crear cuenta, hasta 30 días después de la fecha del evento. Nada va al sitio sin pasar antes por la curaduría del equipo.',
          '<strong>Carpeta por evento:</strong> cada actividad tiene su carpeta en el Drive del Parque, y el envío se abre dentro del Álbum de fotos, sin un elemento nuevo en el menú.'
        ] },
        { h: 'Actas y Biblioteca' },
        { li: [
          '<strong>Actas vinculadas al Drive:</strong> en el área restringida se puede ver la lista de archivos de actas guardados en el Drive del Parque, descargarlos y sincronizarlos con el registro. Cada versión de un acta tiene ahora un código propio.',
          '<strong>Biblioteca:</strong> el acervo ganó el campo <strong>Idioma</strong> y la importación de listas de libros. Entraron <strong>188 títulos</strong>, y la verificación de los ejemplares en el estante se está haciendo con la aplicación, en el celular.'
        ] },
        { h: 'Encuentro de Verano' },
        { p: 'La página del evento del 20 de diciembre ya está en el sitio. Falta registrarlo en la lista de actividades y en el calendario.' }
      ]
    }
  },
  {
    id: '2026-11-26',
    data: '2026-11-26',
    pt: {
      titulo: 'O Parque ganha endereço oficial: parqueretiro.org.br',
      lide: 'Em 25 de novembro, dois dias antes do previsto, o site e a plataforma passaram a responder no endereço oficial do Parque, com conexão segura. A semana trouxe ainda o cartão Comunicado, os materiais do site antigo e o contador de visitas.',
      corpo: [
        { h: 'Novo endereço' },
        { p: 'O site e o CONecta Retiro agora abrem em <strong>parqueretiro.org.br</strong>. Quem usa a área restrita precisa <strong>entrar de novo</strong>, e quem instalou o aplicativo pelo endereço antigo deve instalá-lo outra vez.' },
        { h: 'O que mudou no site' },
        { li: [
          '<strong>Materiais:</strong> os 95 materiais do site antigo (livros, áudios, vídeos e PDFs) estão guardados no Drive do Parque e abrem pelo novo site.',
          '<strong>Blog:</strong> o antigo Blogger passou a se chamar Blog, e a Ajuda ficou como último item do menu.',
          '<strong>Comunicado:</strong> a página inicial ganhou o cartão Comunicado, para quem quer receber os avisos do Parque por e-mail.',
          '<strong>Google:</strong> o site indica ao Google apenas as páginas públicas; a área restrita fica fora das buscas.'
        ] },
        { h: 'De onde vêm as visitas' },
        { p: 'A área restrita agora mostra <strong>de onde vêm as visitas</strong> do site (Instagram, WhatsApp, e-mail, Google e outras) e quantas pessoas clicam para as redes do Parque. Há um gerador de links com <strong>QR Code</strong> para cada divulgação e um painel com períodos, comparação e relatórios. Tudo é contado sem guardar IP, cookie ou dado pessoal: são só números somados por dia.' },
        { h: 'Cuidado com os dados' },
        { p: 'Foi feito e conferido o primeiro <strong>backup completo</strong> do site, guardado no Drive do Parque. O backup passa a ser semanal, toda sexta-feira.' },
        { h: 'Como participar' },
        { p: 'Em 29 de novembro, o Parque faz o almoço <strong>Entre Princípios e Vivências</strong>, e o dia 20 de dezembro já está marcado para o Encontro de Verão.' }
      ]
    },
    es: {
      titulo: 'El Parque tiene dirección oficial: parqueretiro.org.br',
      lide: 'El 25 de noviembre, dos días antes de lo previsto, el sitio y la plataforma pasaron a responder en la dirección oficial del Parque, con conexión segura. La semana trajo también la tarjeta Comunicado, los materiales del sitio anterior y el contador de visitas.',
      corpo: [
        { h: 'Nueva dirección' },
        { p: 'El sitio y CONecta Retiro ahora se abren en <strong>parqueretiro.org.br</strong>. Quien usa el área restringida debe <strong>ingresar de nuevo</strong>, y quien instaló la aplicación con la dirección anterior debe instalarla otra vez.' },
        { h: 'Qué cambió en el sitio' },
        { li: [
          '<strong>Materiales:</strong> los 95 materiales del sitio anterior (libros, audios, videos y PDF) están guardados en el Drive del Parque y se abren desde el nuevo sitio.',
          '<strong>Blog:</strong> el antiguo Blogger pasó a llamarse Blog, y la Ayuda quedó como último elemento del menú.',
          '<strong>Comunicado:</strong> la página de inicio ganó la tarjeta Comunicado, para quien quiere recibir los avisos del Parque por correo.',
          '<strong>Google:</strong> el sitio indica a Google solo las páginas públicas; el área restringida queda fuera de las búsquedas.'
        ] },
        { h: 'De dónde vienen las visitas' },
        { p: 'El área restringida ahora muestra <strong>de dónde vienen las visitas</strong> del sitio (Instagram, WhatsApp, correo, Google y otras) y cuántas personas hacen clic hacia las redes del Parque. Hay un generador de enlaces con <strong>código QR</strong> para cada difusión y un panel con períodos, comparación e informes. Todo se cuenta sin guardar IP, cookies ni datos personales: son solo números sumados por día.' },
        { h: 'Cuidado de los datos' },
        { p: 'Se hizo y verificó el primer <strong>respaldo completo</strong> del sitio, guardado en el Drive del Parque. El respaldo pasa a ser semanal, todos los viernes.' },
        { h: 'Cómo participar' },
        { p: 'El 29 de noviembre, el Parque hace el almuerzo <strong>Entre Principios y Vivencias</strong>, y el 20 de diciembre ya está marcado para el Encuentro de Verano.' }
      ]
    }
  },
  {
    id: '2026-11-19',
    data: '2026-11-19',
    pt: {
      titulo: 'Encaminhamentos da Reunião de Escola, convites e Zoom passam a funcionar dentro da plataforma',
      lide: 'Na semana de 13 a 19 de novembro, os encaminhamentos da 2ª Reunião de Escola ganharam um lugar próprio no CONecta Retiro, e o Zoom e o convite por e-mail passaram a funcionar dentro da plataforma.',
      corpo: [
        { h: 'Atas e encaminhamentos' },
        { p: 'Os encaminhamentos da 2ª Reunião de Escola (31 de outubro e 1º de novembro) estão na plataforma e podem ser acompanhados um a um.' },
        { p: 'Na aba <strong>Dar encaminhamento</strong>, cada item recebe um responsável, um prazo e um próximo passo, e mostra há quantos dias está parado. Um botão monta a mensagem para o grupo dos Mestres, e a pessoa decide se copia ou abre no WhatsApp: nada é enviado sozinho.' },
        { h: 'Reuniões e convites' },
        { li: [
          '<strong>Zoom:</strong> a reunião pode ser criada direto pelo calendário, inclusive as semanais, com o link dentro do item. Esta função ainda está em teste.',
          '<strong>Convite por e-mail:</strong> quem ainda não entrou na área restrita recebe um convite uma única vez.',
          '<strong>Fotos:</strong> o envio de fotos para o Parque já funciona dentro da plataforma.',
          '<strong>Comunicação:</strong> as ferramentas para planejar e divulgar as atividades foram para a área restrita.'
        ] },
        { h: 'Ajuda em português e espanhol' },
        { p: 'A Central de Ajuda reúne mais de 70 explicações simples em português e em espanhol, e cada tela tem um botão <strong>?</strong> que explica o que ela faz.' },
        { h: 'Como participar' },
        { p: 'A frente de ação CONecta Retiro se reúne toda quinta-feira, às 19h. Quem ainda não tem conta pode <a href="login.html#criar-conta">criar a sua agora</a>.' }
      ]
    },
    es: {
      titulo: 'Las actas de la Reunión de Escuela entran en la plataforma, con encaminamientos, invitaciones y reunión por Zoom',
      lide: 'En la semana del 13 al 19 de noviembre, los encaminamientos de la 2.ª Reunión de Escuela tuvieron un lugar propio en CONecta Retiro, y el Zoom y la invitación por correo pasaron a funcionar dentro de la plataforma.',
      corpo: [
        { h: 'Actas y encaminamientos' },
        { p: 'Los encaminamientos de la 2.ª Reunión de Escuela (31 de octubre y 1 de noviembre) están en la plataforma y se pueden seguir uno por uno.' },
        { p: 'En la pestaña <strong>Dar encaminamiento</strong>, cada ítem recibe un responsable, un plazo y un próximo paso, y muestra hace cuántos días está detenido. Un botón arma el mensaje para el grupo de los Maestros, y la persona decide si lo copia o lo abre en WhatsApp: nada se envía solo.' },
        { h: 'Reuniones e invitaciones' },
        { li: [
          '<strong>Zoom:</strong> la reunión se puede crear directamente desde el calendario, incluso las semanales, con el enlace dentro del ítem. Esta función aún está en prueba.',
          '<strong>Invitación por correo:</strong> quien aún no ingresó al área restringida recibe una invitación una sola vez.',
          '<strong>Fotos:</strong> el envío de fotos al Parque ya funciona dentro de la plataforma.',
          '<strong>Comunicación:</strong> las herramientas para planificar y difundir las actividades pasaron al área restringida.'
        ] },
        { h: 'Ayuda en portugués y español' },
        { p: 'El Centro de Ayuda reúne más de 70 explicaciones sencillas en portugués y en español, y cada pantalla tiene un botón <strong>?</strong> que explica lo que hace.' },
        { h: 'Cómo participar' },
        { p: 'El frente de acción CONecta Retiro se reúne todos los jueves, a las 19 h (hora de Brasil). Quien aún no tiene cuenta puede <a href="login.html#criar-conta">crear la suya ahora</a>.' }
      ]
    }
  },
  {
    id: '2026-11-12',
    data: '2026-11-12',
    pt: {
      titulo: 'Parque Retiro ganha casa digital própria: CONecta Retiro e WhatsApp oficial reúnem Mestres, comissões e visitantes',
      lide: 'Em apenas duas semanas, o Parque de Estudo e Reflexão Retiro, em Maricá (RJ), ganhou um número oficial de WhatsApp, uma Comunidade que reúne todos os seus grupos e o CONecta Retiro: uma área restrita com site e aplicativo, em português e espanhol, onde Mestres, comissões e administração passam a organizar juntos o dia a dia do Parque. A fase de teste já começou, e qualquer Mestre pode criar a sua conta.',
      corpo: [
        { h: 'Um WhatsApp que é do Parque' },
        { p: 'O Parque passou a ter o seu próprio número de WhatsApp, o <strong>(21) 2888-1830</strong>, ligado em quatro celulares e cuidado por três responsáveis. A mudança parece simples, mas resolve um problema antigo: a comunicação deixa de depender do celular de uma única pessoa. Se alguém troca de número ou precisa se afastar, o Parque não perde contatos nem conversas.' },
        { p: 'Para organizar a conversa, o Parque foi pensado como uma casa. O <strong>Canal</strong> é o mural da entrada, onde só o Parque publica avisos, agenda e fotos. A <strong>Comunidade</strong> é a casa, que reúne todos os grupos num endereço só. E os <strong>Grupos</strong> são os cômodos, cada um com o seu assunto. Os grupos que já existiam foram levados para dentro da Comunidade, com as mesmas pessoas e as mesmas conversas.' },
        { p: 'O número oficial está ligado à plataforma: o botão verde do WhatsApp aparece em todas as páginas do site, e o botão <strong>Preciso de ajuda</strong> do aplicativo leva direto a ele. Na área de Comunicação, o Canal, a Comunidade e os Grupos já entram como canais de divulgação das campanhas, ao lado do Instagram, do Facebook, do site e do e-mail.' },
        { h: 'CONecta Retiro: um caderno compartilhado' },
        { p: 'O coração da novidade é o <strong>CONecta Retiro</strong>. Ele funciona como um caderno compartilhado guardado num servidor seguro, em São Paulo: o que uma pessoa registra, as outras pessoas da equipe veem, no celular ou no computador, de qualquer lugar.' },
        { p: 'Cada pessoa cria a própria conta com e-mail e senha, e a conta passa por aprovação. Nesse momento já é possível marcar a comissão a que a pessoa vai se dedicar, mas isso não é obrigatório: quem não participa de nenhuma comissão também tem acesso. É como receber a chave da casa; quem cuida de uma comissão recebe também a chave da sala dela.' },
        { h: 'O Parque no bolso, em duas línguas' },
        { li: [
          '<strong>Aplicativo:</strong> o CONecta Retiro instala no celular como qualquer app, com letras grandes, botões com desenho e palavra e um botão Ajuda em todas as telas. Já mostra o Alojamento (camas livres e pedidos), o Inventário e os Documentos e Calendários.',
          '<strong>Ajuda passo a passo:</strong> uma Central de Ajuda com mais de 70 explicações simples, e um botão <strong>?</strong> em cada tela, como um guia que caminha junto.',
          '<strong>Espanhol:</strong> a área restrita, o aplicativo, a Ajuda e os e-mails de cadastro estão inteiros em espanhol, para quem acompanha o Parque de outros países.',
          '<strong>Atividades:</strong> qualquer pessoa aprovada pode criar uma atividade e passa a ser o Responsável pela atividade; o Administrador das Atividades acompanha todas.',
          '<strong>E-mails do Parque:</strong> a confirmação de cadastro e o "esqueci minha senha" saem do Gmail do Parque, e um convite por e-mail mostra quem já se cadastrou.'
        ] },
        { p: 'Também foi feito o planejamento técnico de um <strong>Wi-Fi para todo o Parque</strong>: o visitante faz um cadastro rápido para navegar, e quem tem conta no CONecta Retiro entra com o mesmo login. A instalação depende dos equipamentos.' },
        { h: 'Toda quinta-feira, às 19h' },
        { p: 'A frente de ação CONecta Retiro se encontra todas as quintas-feiras, às 19h, para conversar não só sobre o site e a plataforma, mas também sobre como tornar a não violência um estilo de vida. A tecnologia é a ferramenta; o que reúne as pessoas é o jeito de conviver e de cuidar uns dos outros e do Parque.' },
        { h: 'Como participar' },
        { p: 'Mestres podem <a href="login.html#criar-conta">criar a conta</a> agora, em uns três minutos, e <a href="app/">instalar o aplicativo</a>. Em 27 de novembro, o endereço passa a ser <strong>parqueretiro.org.br</strong>; e-mail e senha continuam os mesmos. Dúvidas e sugestões são bem-vindas pelo <a href="https://wa.me/552128881830" target="_blank" rel="noopener">WhatsApp do Parque</a>.' }
      ]
    },
    es: {
      titulo: 'El Parque Retiro estrena casa digital propia: CONecta Retiro y el WhatsApp oficial reúnen a Maestros, comisiones y visitantes',
      lide: 'En solo dos semanas, el Parque de Estudio y Reflexión Retiro, en Maricá (Río de Janeiro), estrenó un número oficial de WhatsApp, una Comunidad que reúne todos sus grupos y CONecta Retiro: un área restringida con sitio y aplicación, en portugués y español, donde Maestros, comisiones y administración pasan a organizar juntos el día a día del Parque. La fase de prueba ya empezó, y cualquier Maestro puede crear su cuenta.',
      corpo: [
        { h: 'Un WhatsApp que es del Parque' },
        { p: 'El Parque tiene ahora su propio número de WhatsApp, el <strong>+55 (21) 2888-1830</strong>, conectado en cuatro celulares y cuidado por tres responsables. El cambio parece simple, pero resuelve un problema antiguo: la comunicación deja de depender del celular de una sola persona. Si alguien cambia de número o necesita alejarse, el Parque no pierde contactos ni conversaciones.' },
        { p: 'Para organizar la conversación, el Parque se pensó como una casa. El <strong>Canal</strong> es el mural de la entrada, donde solo el Parque publica avisos, agenda y fotos. La <strong>Comunidad</strong> es la casa, que reúne todos los grupos en una sola dirección. Y los <strong>Grupos</strong> son las habitaciones, cada uno con su tema. Los grupos que ya existían pasaron a estar dentro de la Comunidad, con las mismas personas y las mismas conversaciones.' },
        { p: 'El número oficial está conectado a la plataforma: el botón verde de WhatsApp aparece en todas las páginas del sitio, y el botón <strong>Necesito ayuda</strong> de la aplicación lleva directo a él. En el área de Comunicación, el Canal, la Comunidad y los Grupos ya figuran como canales de difusión de las campañas, junto a Instagram, Facebook, el sitio y el correo.' },
        { h: 'CONecta Retiro: un cuaderno compartido' },
        { p: 'El corazón de la novedad es <strong>CONecta Retiro</strong>. Funciona como un cuaderno compartido guardado en un servidor seguro, en São Paulo: lo que una persona registra, las demás personas del equipo lo ven, en el celular o en la computadora, desde cualquier lugar.' },
        { p: 'Cada persona crea su propia cuenta con correo y contraseña, y la cuenta pasa por aprobación. En ese momento ya se puede marcar la comisión a la que la persona se va a dedicar, pero no es obligatorio: quien no participa en ninguna comisión también tiene acceso. Es como recibir la llave de la casa; quien cuida una comisión recibe también la llave de su sala.' },
        { h: 'El Parque en el bolsillo, en dos idiomas' },
        { li: [
          '<strong>Aplicación:</strong> CONecta Retiro se instala en el celular como cualquier app, con letras grandes, botones con dibujo y palabra y un botón Ayuda en todas las pantallas. Ya muestra el Alojamiento (camas libres y pedidos), el Inventario y los Documentos y Calendarios.',
          '<strong>Ayuda paso a paso:</strong> un Centro de Ayuda con más de 70 explicaciones sencillas, y un botón <strong>?</strong> en cada pantalla, como un guía que camina contigo.',
          '<strong>Español:</strong> el área restringida, la aplicación, la Ayuda y los correos de registro están completamente en español, para quien acompaña el Parque desde otros países.',
          '<strong>Actividades:</strong> cualquier persona aprobada puede crear una actividad y pasa a ser el Responsable de la actividad; el Administrador de las Actividades acompaña todas.',
          '<strong>Correos del Parque:</strong> la confirmación de registro y el "olvidé mi contraseña" salen del Gmail del Parque, y una invitación por correo muestra quién ya se registró.'
        ] },
        { p: 'También se hizo la planificación técnica de un <strong>Wi-Fi para todo el Parque</strong>: el visitante hace un registro rápido para navegar, y quien tiene cuenta en CONecta Retiro entra con el mismo usuario. La instalación depende de los equipos.' },
        { h: 'Todos los jueves, a las 19 h (hora de Brasil)' },
        { p: 'La frente de acción CONecta Retiro se reúne todos los jueves, a las 19 h (hora de Brasil), para conversar no solo sobre el sitio y la plataforma, sino también sobre cómo hacer de la no violencia un estilo de vida. La tecnología es la herramienta; lo que reúne a las personas es la forma de convivir y de cuidarse unos a otros y de cuidar el Parque.' },
        { h: 'Cómo participar' },
        { p: 'Los Maestros pueden <a href="login.html#criar-conta">crear su cuenta</a> ahora, en unos tres minutos, e <a href="app/">instalar la aplicación</a>. El 27 de noviembre la dirección pasa a ser <strong>parqueretiro.org.br</strong>; el correo y la contraseña siguen siendo los mismos. Dudas y sugerencias son bienvenidas por el <a href="https://wa.me/552128881830" target="_blank" rel="noopener">WhatsApp del Parque</a>.' }
      ]
    }
  }
];
