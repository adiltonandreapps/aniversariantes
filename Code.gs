/**
 * ============================================================
 *  ANIVERSARIANTES – app universal de mensagens de aniversário
 *  para qualquer empresa ou órgão (cada um com a sua planilha)
 *  Google Sheets + Apps Script (Web App)  •  versão 4.0
 *  Desenvolvido por Adilton Andre
 * ============================================================
 *  Arquivos: Code.gs, Index.html, Estilo.html, Script.html e
 *  appsscript.json (serviço avançado Slides ativado).
 *
 *  Primeiro uso: publique como App da Web e abra o link.
 *  O próprio app abre a tela de "Primeiro acesso" para cadastrar
 *  a empresa, o logo e o usuário administrador.
 *
 *  Outra empresa: Arquivo → Fazer uma cópia da planilha →
 *  menu 🎂 Aniversários → "Preparar para nova empresa".
 *
 *  Trocar de conta Google: crie a planilha na conta nova, publique
 *  o código e use o menu 🎂 Aniversários → "Importar dados de outra
 *  planilha" (a antiga precisa estar compartilhada com a conta nova).
 * ============================================================
 */

const VERSAO = '4.1';
const ABA = { FUNC: 'Funcionarios', CFG: 'Config', MSG: 'Mensagens', LOG: 'Log', USR: 'Usuarios' };
const CAB_FUNC = ['ID', 'Nome', 'Apelido', 'Nascimento', 'Cargo', 'Setor', 'WhatsApp',
  'Instagram', 'Facebook', 'FotoID', 'MensagemPersonalizada', 'Ativo', 'FotoMini', 'Sexo', 'ModeloCartao',
  'AutorizaImagem', 'AutorizaDivulgacao', 'AutorizacaoData', 'TermoAssinadoID'];
const CAB_LOG = ['DataHora', 'FuncionarioID', 'Nome', 'Canal', 'Destino', 'Status', 'Detalhe', 'Usuario'];
const CAB_USR = ['Usuario', 'Nome', 'Perfil', 'Ativo', 'Hash', 'Salt', 'CriadoEm', 'UltimoAcesso'];
const SENSIVEIS = ['API_TOKEN', 'API_CLIENT_TOKEN'];
const CHAVES_EMPRESA = ['INSTITUICAO', 'EMPRESA_CNPJ', 'EMPRESA_ENDERECO', 'EMPRESA_CIDADE', 'EMPRESA_TELEFONE',
  'EMPRESA_EMAIL', 'EMPRESA_SITE', 'EMPRESA_INSTAGRAM', 'COR_PRIMARIA', 'COR_DESTAQUE'];
const CHAVES_INTERNAS = ['VERSAO_ESTRUTURA', 'BACKUP_ULTIMO', 'PASTA_BACKUPS_ID', 'BASE_916_ID', 'MODELOS_CARTAO', 'PASTA_MODELOS_ID', 'MODELO_SLIDES_ID', 'PASTA_RAIZ_ID', 'PASTA_FOTOS_ID', 'PASTA_CARTOES_ID', 'LOGO_ID', 'PLANILHA_ID', 'ENVIO_AUTOMATICO', 'STORIES_AUTO', 'SENHA_CODIGO', 'PASTA_TERMOS_ID'];
const SESSAO_SEG = 21600; // 6 horas (máximo do CacheService)
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const CONFIG_PADRAO = [
  ['INSTITUICAO', '', 'Nome da empresa / instituição'],
  ['EMPRESA_CNPJ', '', 'CNPJ'],
  ['EMPRESA_ENDERECO', '', 'Endereço'],
  ['EMPRESA_CIDADE', '', 'Cidade – UF (aparece no cartão)'],
  ['EMPRESA_TELEFONE', '', 'Telefone'],
  ['EMPRESA_EMAIL', '', 'E-mail'],
  ['EMPRESA_SITE', '', 'Site'],
  ['EMPRESA_INSTAGRAM', '', 'Instagram da empresa'],
  ['EMPRESA_FACEBOOK', '', 'Facebook da empresa (link da página)'],
  ['EMPRESA_WHATSAPP', '', 'WhatsApp da empresa'],
  ['EMPRESA_TIKTOK', '', 'TikTok da empresa'],
  ['STORIES_AUTO', 'NAO', 'Stories automáticos pelo robô (versão online)'],
  ['COR_PRIMARIA', '#0E2A5A', 'Cor principal (fundo do cartão e do app)'],
  ['COR_DESTAQUE', '#F4C542', 'Cor de destaque (títulos e detalhes)'],
  ['FRASE_CARTAO', 'Que seu novo ciclo seja repleto de saúde, paz e muitas conquistas!', 'Frase curta impressa no cartão'],
  ['CARTAO_MODELO', '1', 'Modelo padrão do cartão: 1 Polaroid, 2 Moderno, 3 Festa'],
  ['CARTAO_FOTO_FUNDO', '28', 'Quanto a foto aparece no fundo do cartão, de 0 a 30 (%)'],
  ['CARTAO_TITULO', 'Feliz Aniversário!', 'Título do cartão'],
  ['SAUDACAO_F', 'Parabéns, querida {primeiro_nome}!', 'Saudação no cartão – feminino'],
  ['SAUDACAO_M', 'Parabéns, querido {primeiro_nome}!', 'Saudação no cartão – masculino'],
  ['SAUDACAO_N', 'Parabéns, {primeiro_nome}!', 'Saudação no cartão – sexo não informado'],
  ['COR_F_FUNDO', '#6B2D5C', 'Cartão feminino – fundo'],
  ['COR_F_DESTAQUE', '#F6C1CF', 'Cartão feminino – destaque'],
  ['COR_F_ACENTO', '#E8B04B', 'Cartão feminino – detalhes'],
  ['COR_M_FUNDO', '#0F2744', 'Cartão masculino – fundo'],
  ['COR_M_DESTAQUE', '#E3B23C', 'Cartão masculino – destaque'],
  ['COR_M_ACENTO', '#3FA7A0', 'Cartão masculino – detalhes'],
  ['API_PROVEDOR', 'NENHUM', 'NENHUM, EVOLUTION ou ZAPI'],
  ['API_URL', '', 'Evolution API: endereço do servidor'],
  ['API_INSTANCIA', '', 'Evolution: nome da instância | Z-API: ID da instância'],
  ['API_TOKEN', '', 'Evolution: apikey | Z-API: token da instância'],
  ['API_CLIENT_TOKEN', '', 'Z-API: Client-Token, se usar'],
  ['GRUPO_WHATSAPP_ID', '', 'ID do grupo (use "Listar grupos" no app)'],
  ['GRUPO_NOME', '', 'Nome do grupo'],
  ['GRUPO_LINK', '', 'Link de convite do grupo (modo manual)'],
  ['ENVIAR_PESSOAL', 'SIM', 'Envio automático no WhatsApp do aniversariante'],
  ['ENVIAR_GRUPO', 'SIM', 'Envio automático no grupo'],
  ['ENVIO_AUTOMATICO', 'NAO', 'Controlado pelo app'],
  ['HORA_ENVIO', '8', 'Hora do envio automático (0 a 23)'],
  ['EMAIL_RH', '', 'E-mail que recebe o resumo diário'],
  ['LOGO_ID', '', '(automático) logo / brasão'],
  ['MODELO_SLIDES_ID', '', '(automático) modelo antigo (versões 1 e 2)'],
  ['MODELOS_CARTAO', '{}', '(automático) modelos 9:16 gerados'],
  ['PASTA_MODELOS_ID', '', '(automático)'],
  ['BASE_916_ID', '', '(automático) apresentação base no formato 9:16'],
  ['PASTA_BACKUPS_ID', '', '(automático) pasta das cópias de segurança'],
  ['BACKUP_ULTIMO', '', '(automático) data da última cópia de segurança'],
  ['PASTA_RAIZ_ID', '', '(automático)'],
  ['PASTA_FOTOS_ID', '', '(automático)'],
  ['PASTA_CARTOES_ID', '', '(automático)'],
  ['PLANILHA_ID', '', '(automático) usado para detectar cópias da planilha'],
  ['VERSAO_ESTRUTURA', '', '(automático)']
];

const MSG_PADRAO = [
  ['PESSOAL', '🎉 Parabéns, {primeiro_nome}! 🎂\n\nHoje é um dia muito especial e toda a equipe da {empresa} se une para celebrar a sua vida. Desejamos muita saúde, paz, alegria e muitas conquistas neste novo ciclo.\n\nObrigado por fazer parte da nossa história. Feliz aniversário! 🥳'],
  ['PESSOAL', 'Feliz aniversário, {primeiro_nome}! 🎈\n\nQue este novo ano de vida venha cheio de bênçãos, realizações e momentos felizes ao lado de quem você ama. É uma alegria ter você em nossa equipe!\n\nCom carinho,\n{empresa} 💐'],
  ['PESSOAL', '{primeiro_nome}, hoje o dia é seu! 🎂✨\n\nReceba o nosso abraço e os votos de um aniversário maravilhoso. Que Deus abençoe sua caminhada com saúde, sabedoria e muitas alegrias.\n\nParabéns! 🎉\n{empresa}'],
  ['GRUPO', '🎉 *Hoje é dia de festa na {empresa}!* 🎂\n\nCelebramos o aniversário de *{nome}* ({cargo}). {primeiro_nome}, desejamos a você um novo ciclo repleto de saúde, paz e conquistas!\n\nDeixe também a sua mensagem de parabéns! 🥳👏'],
  ['GRUPO', '🎈 *Aniversariante do dia!* 🎈\n\nHoje quem completa mais um ano de vida é *{nome}*, do setor {setor}. Parabéns, {primeiro_nome}! Muitas felicidades e sucesso! 🎂🎉']
];

/* ======================= WEB APP ======================= */

function doGet() {
  let titulo = 'Aniversariantes';
  try { const n = getConfig_().INSTITUICAO; if (n) titulo += ' – ' + n; } catch (e) { }
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle(titulo)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(nome) { return HtmlService.createHtmlOutputFromFile(nome).getContent(); }

function onOpen() {
  SpreadsheetApp.getUi().createMenu('🎂 Aniversários')
    .addItem('Configurar / atualizar estrutura', 'configurarSistema')
    .addItem('Enviar aniversariantes de hoje agora', 'enviarAgoraMenu')
    .addItem('Abrir modelo do cartão (Slides)', 'abrirModeloMenu')
    .addSeparator()
    .addItem('Redefinir senha de um usuário', 'redefinirSenhaMenu')
    .addItem('Fazer cópia de segurança agora', 'backupMenu')
    .addItem('Importar dados de outra planilha (migração)', 'importarMenu')
    .addItem('Preparar para nova empresa (apaga os dados)', 'prepararNovaEmpresa')
    .addToUi();
}

/* ======================= ESTRUTURA ======================= */

function ss_() { return SpreadsheetApp.getActive(); }
function tz_() { return Session.getScriptTimeZone(); }

/** Cria/atualiza abas, colunas e configurações. Seguro para rodar várias vezes. */
function estruturaPlanilha_() {
  const s = ss_();
  s.setSpreadsheetTimeZone(tz_());

  const f = aba_(ABA.FUNC, CAB_FUNC);
  f.getRange('G:G').setNumberFormat('@');
  f.getRange('D:D').setNumberFormat('dd/mm/yyyy');
  formatarAbaFuncionarios_(f);

  const c = aba_(ABA.CFG, ['Chave', 'Valor', 'Descrição']);
  const existentes = c.getLastRow() > 1 ? c.getRange(2, 1, c.getLastRow() - 1, 1).getValues().flat() : [];
  const novas = CONFIG_PADRAO.filter(r => !existentes.includes(r[0]));
  if (novas.length) c.getRange(c.getLastRow() + 1, 1, novas.length, 3).setValues(novas);
  c.getRange('B:B').setNumberFormat('@');

  const m = aba_(ABA.MSG, ['Tipo', 'Texto']);
  if (m.getLastRow() < 2) m.getRange(2, 1, MSG_PADRAO.length, 2).setValues(MSG_PADRAO);

  aba_(ABA.LOG, CAB_LOG);
  aba_(ABA.USR, CAB_USR);
  CFG_CACHE = null;

  // Planilha copiada de outra empresa? Não reaproveita pastas/modelo/logo da original.
  const cfg = getConfig_();
  if (cfg.PLANILHA_ID && cfg.PLANILHA_ID !== s.getId()) {
    ['MODELO_SLIDES_ID', 'PASTA_RAIZ_ID', 'PASTA_FOTOS_ID', 'PASTA_CARTOES_ID', 'PASTA_MODELOS_ID', 'LOGO_ID'].forEach(k => setConfig_(k, ''));
    setConfig_('MODELOS_CARTAO', '{}');
  }
  setConfig_('PLANILHA_ID', s.getId());
  setConfig_('VERSAO_ESTRUTURA', VERSAO);
}

/** Atualiza a planilha automaticamente quando sai uma versão nova do código. */
function atualizarSeNecessario_() {
  try {
    if (getConfig_().VERSAO_ESTRUTURA !== VERSAO) { estruturaPlanilha_(); estruturaDrive_(); }
  } catch (e) { }
}

/** Garante as pastas no Drive e o modelo do cartão. */
/**
 * Garante as pastas no Drive e o modelo do cartão.
 * Tudo fica na MESMA PASTA DA PLANILHA (ex.: pasta "App"). Se a planilha estiver
 * solta no "Meu Drive", cria uma pasta "Aniversariantes – <empresa>".
 * Itens criados em outro lugar por versões anteriores são movidos para cá.
 */
function estruturaDrive_() {
  let cfg = getConfig_();
  const raiz = pastaDoSistema_(cfg);
  if (cfg.PASTA_RAIZ_ID !== raiz.getId()) setConfig_('PASTA_RAIZ_ID', raiz.getId());

  const pastasAntigas = {};
  const trazer = (id, ehPasta) => {
    if (!existe_(id)) return;
    const item = ehPasta ? DriveApp.getFolderById(id) : DriveApp.getFileById(id);
    const pais = item.getParents();
    let jaEsta = false;
    while (pais.hasNext()) {
      const p = pais.next();
      if (p.getId() === raiz.getId()) jaEsta = true; else pastasAntigas[p.getId()] = p;
    }
    if (!jaEsta) item.moveTo(raiz);
  };
  trazer(cfg.PASTA_FOTOS_ID, true);
  trazer(cfg.PASTA_CARTOES_ID, true);
  trazer(cfg.MODELO_SLIDES_ID, false);
  trazer(cfg.PASTA_MODELOS_ID, true);
  trazer(cfg.PASTA_BACKUPS_ID, true);
  trazer(cfg.LOGO_ID, false);

  // Pastas antigas criadas pelo sistema que ficaram vazias vão para a lixeira
  Object.keys(pastasAntigas).forEach(id => {
    const p = pastasAntigas[id];
    try {
      const raizDrive = DriveApp.getRootFolder().getId();
      if (id !== raizDrive && /^Aniversariantes/.test(p.getName()) && !p.getFiles().hasNext() && !p.getFolders().hasNext()) p.setTrashed(true);
    } catch (e) { }
  });

  if (!existe_(cfg.PASTA_FOTOS_ID)) setConfig_('PASTA_FOTOS_ID', raiz.createFolder('Fotos dos colaboradores').getId());
  if (!existe_(cfg.PASTA_CARTOES_ID)) setConfig_('PASTA_CARTOES_ID', raiz.createFolder('Cartões gerados').getId());
  cfg = getConfig_();
  pastaModelos_(cfg);
}

/** Pasta onde está a planilha (ou uma pasta própria, se a planilha estiver na raiz do Drive). */
function pastaDoSistema_(cfg) {
  const pais = DriveApp.getFileById(ss_().getId()).getParents();
  const raizDrive = DriveApp.getRootFolder().getId();
  if (pais.hasNext()) {
    const p = pais.next();
    if (p.getId() !== raizDrive) return p;
  }
  if (existe_(cfg.PASTA_RAIZ_ID) && cfg.PASTA_RAIZ_ID !== raizDrive) return DriveApp.getFolderById(cfg.PASTA_RAIZ_ID);
  return DriveApp.createFolder('Aniversariantes – ' + (cfg.INSTITUICAO || 'Empresa'));
}

function configurarSistema() {
  estruturaPlanilha_();
  estruturaDrive_();
  try {
    SpreadsheetApp.getUi().alert('✅ Estrutura pronta!\n\nPublique como App da Web (Implantar → Nova implantação) e abra o link para o primeiro acesso.');
  } catch (e) { }
}

function aba_(nome, cab) {
  const s = ss_();
  let sh = s.getSheetByName(nome);
  if (!sh) sh = s.insertSheet(nome);
  const atual = sh.getLastRow() ? sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0] : [];
  if (atual.length < cab.length || String(atual[0]) !== cab[0]) {
    sh.getRange(1, 1, 1, cab.length).setValues([cab])
      .setFontWeight('bold').setBackground('#0E2A5A').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Deixa a aba de colaboradores fácil de preencher direto na planilha. */
function formatarAbaFuncionarios_(f) {
  const notas = [
    'Gerado automaticamente. Não altere.',
    'Nome completo do colaborador. OBRIGATÓRIO.',
    'Como a pessoa é chamada (ex.: Zé, Dona Maria). Opcional: usado nas mensagens.',
    'Data de nascimento no formato dd/mm/aaaa. OBRIGATÓRIO.',
    'Cargo (ex.: Analista Administrativo).',
    'Setor / departamento.',
    'WhatsApp com DDD (ex.: 69 99999-1234). Necessário para enviar no WhatsApp.',
    'Usuário do Instagram (ex.: @maria.silva). Opcional.',
    'Usuário ou link do perfil do Facebook. Opcional.',
    'Preenchido pelo app ao enviar a foto. Também aceita o link de uma imagem do Google Drive.',
    'Opcional: mensagem só para esta pessoa (substitui a mensagem padrão).',
    'SIM = recebe mensagens / NAO = desativado (ex.: saiu da empresa).',
    'Miniatura da foto (uso interno do app).',
    'F = feminino, M = masculino. Define as cores e o "querida/querido" do cartão. Vazio = cores da empresa.',
    'Opcional: modelo de cartão só para esta pessoa (1 Polaroid, 2 Moderno, 3 Festa). Vazio = modelo padrão.',
    'Autorizou o uso da imagem (foto)? SIM, NAO ou vazio (pendente). Com NAO, o cartão sai sem a foto.',
    'Autorizou divulgar nome e aniversário (grupo, stories e redes)? SIM, NAO ou vazio (pendente). Só com SIM entra nos envios automáticos.',
    'Data em que o termo de autorização foi assinado (dd/mm/aaaa).',
    'Preenchido pelo app: termo assinado digitalmente (PDF na pasta "Termos assinados").'
  ];
  f.getRange(1, 1, 1, notas.length).setNotes([notas]);
  const larguras = [90, 260, 120, 110, 170, 150, 140, 140, 140, 110, 260, 70, 60, 60, 110, 120, 140, 120, 110];
  larguras.forEach((w, i) => f.setColumnWidth(i + 1, w));
  f.getRange(2, 1, f.getMaxRows() - 1, 1).setFontColor('#9AA5BC');

  const regraAtivo = SpreadsheetApp.newDataValidation().requireValueInList(['SIM', 'NAO'], true)
    .setAllowInvalid(false).setHelpText('Escolha SIM ou NAO').build();
  f.getRange(2, 12, f.getMaxRows() - 1, 1).setDataValidation(regraAtivo);
  f.getRange(2, 14, f.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['F', 'M'], true).setAllowInvalid(true).setHelpText('F = feminino, M = masculino').build());
  f.getRange(2, 16, f.getMaxRows() - 1, 2).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['SIM', 'NAO'], true).setAllowInvalid(true).setHelpText('SIM = autorizou, NAO = não autorizou, vazio = pendente').build());
  f.getRange(2, 18, f.getMaxRows() - 1, 1).setNumberFormat('dd/mm/yyyy');
  f.getRange(2, 15, f.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['1', '2', '3'], true).setAllowInvalid(true).setHelpText('1 Polaroid, 2 Moderno, 3 Festa (vazio = padrão)').build());
  const regraData = SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(true)
    .setHelpText('Digite a data no formato dd/mm/aaaa').build();
  f.getRange(2, 4, f.getMaxRows() - 1, 1).setDataValidation(regraData);

  const area = f.getRange(2, 1, f.getMaxRows() - 1, CAB_FUNC.length);
  const regras = f.getConditionalFormatRules().filter(r => !r.getRanges().some(g => g.getA1Notation() === area.getA1Notation()));
  regras.push(SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$L2="NAO"')
    .setFontColor('#9AA5BC').setBackground('#F3F4F6').setRanges([area]).build());
  regras.push(SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND($B2<>"",$D2="")')
    .setBackground('#FDECEC').setRanges([f.getRange(2, 4, f.getMaxRows() - 1, 1)]).build());
  f.setConditionalFormatRules(regras);
  try { f.hideColumns(13); } catch (e) { }
}

function existe_(id) {
  if (!id) return false;
  try { return !DriveApp.getFileById(id).isTrashed(); } catch (e) {
    try { return !DriveApp.getFolderById(id).isTrashed(); } catch (e2) { return false; }
  }
}

/** Menu: limpa colaboradores, usuários, histórico e vínculos para usar em outra empresa. */
function prepararNovaEmpresa() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.alert('Preparar para nova empresa',
    'Isto APAGA colaboradores, usuários, histórico, dados da empresa e configuração da API desta planilha.\n' +
    'Use numa CÓPIA da planilha. Continuar?', ui.ButtonSet.YES_NO);
  if (r !== ui.Button.YES) return;
  estruturaPlanilha_();
  [ABA.FUNC, ABA.LOG, ABA.USR].forEach(n => {
    const sh = ss_().getSheetByName(n);
    if (sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
  });
  configurarGatilho_(false);
  CONFIG_PADRAO.forEach(c => setConfig_(c[0], c[1]));
  setConfig_('PLANILHA_ID', ss_().getId());
  ui.alert('Pronto! Agora faça uma nova implantação (Implantar → Nova implantação → App da Web) e abra o link para cadastrar a nova empresa.');
}

/* ======================= CÓPIAS DE SEGURANÇA =======================
 * Uma cópia da planilha inteira (colaboradores, usuários, histórico,
 * configurações) vai para a pasta "Cópias de segurança", dentro da pasta
 * da planilha, na conta da instituição. Automático 1 vez por semana;
 * guarda as 12 mais recentes.
 * ==================================================================== */
function fazerBackupPlanilha_(forcar, preservarId) {
  const cfg = getConfig_();
  const ultimo = Number(cfg.BACKUP_ULTIMO || 0);
  if (!forcar && Date.now() - ultimo < 7 * 86400000) return null;
  let pasta = existe_(cfg.PASTA_BACKUPS_ID) ? DriveApp.getFolderById(cfg.PASTA_BACKUPS_ID) : null;
  if (!pasta) {
    pasta = pastaDoSistema_(cfg).createFolder('Cópias de segurança');
    setConfig_('PASTA_BACKUPS_ID', pasta.getId());
  }
  const nome = 'Cópia ' + ss_().getName() + ' – ' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH-mm');
  const copia = DriveApp.getFileById(ss_().getId()).makeCopy(nome, pasta);
  setConfig_('BACKUP_ULTIMO', String(Date.now()));
  const arqs = [];
  const it = pasta.getFiles();
  while (it.hasNext()) arqs.push(it.next());
  arqs.filter(f => f.getId() !== preservarId).sort((a, b) => b.getDateCreated() - a.getDateCreated()).slice(12).forEach(f => f.setTrashed(true));
  return copia;
}

function backupSemanal_() { try { fazerBackupPlanilha_(false); } catch (e) { } }

function backupMenu() {
  const c = fazerBackupPlanilha_(true);
  SpreadsheetApp.getUi().alert('Cópia de segurança criada: ' + c.getName() + '\n\nEla está na pasta "Cópias de segurança", junto da planilha.');
}

/* ======================= MIGRAÇÃO ENTRE CONTAS =======================
 * Traz TUDO de outra planilha do app (ex.: a da conta antiga):
 * colaboradores (com as fotos), mensagens, configurações, logo,
 * usuários (com as mesmas senhas) e histórico.
 * Antes de importar, faz uma cópia de segurança desta planilha.
 * A planilha antiga NÃO é alterada.
 * ===================================================================== */
function importarMenu() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Importar dados de outra planilha',
    'Cole o link da planilha ANTIGA do app.\n\n' +
    '• Ela precisa estar compartilhada com esta conta (' + Session.getEffectiveUser().getEmail() + ').\n' +
    '• Os dados DESTA planilha serão substituídos (antes é feita uma cópia de segurança).\n' +
    '• A planilha antiga não é alterada.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  try {
    const res = importarDeOutraPlanilha_(r.getResponseText());
    ui.alert('✅ Importação concluída', res.resumo, ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('Não foi possível importar', e.message, ui.ButtonSet.OK);
  }
}

function importarDeOutraPlanilha_(link) {
  const id = extrairId_(link);
  if (!id) throw new Error('Link inválido. Copie o endereço completo da planilha antiga.');
  if (id === ss_().getId()) throw new Error('Esse é o link desta mesma planilha. Cole o link da planilha antiga.');
  let origem;
  try { origem = SpreadsheetApp.openById(id); }
  catch (e) { throw new Error('Sem acesso à planilha antiga. Compartilhe-a com ' + Session.getEffectiveUser().getEmail() + ' e tente de novo.'); }
  const shFuncO = origem.getSheetByName(ABA.FUNC);
  if (!shFuncO) throw new Error('A planilha informada não parece ser do app (não tem a aba "' + ABA.FUNC + '").');

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    estruturaPlanilha_();
    estruturaDrive_();
    try { fazerBackupPlanilha_(true, id); } catch (e) { }
    let cfg = getConfig_();
    const resumo = [];

    // Lê uma aba da origem como lista de objetos {cabeçalho: valor}
    const lerAba = nome => {
      const sh = origem.getSheetByName(nome);
      if (!sh || sh.getLastRow() < 2) return [];
      const v = sh.getDataRange().getValues();
      const cab = v[0].map(c => String(c).trim());
      return v.slice(1).map(l => { const o = {}; cab.forEach((c, i) => o[c] = l[i]); return o; });
    };
    // Substitui o conteúdo de uma aba do destino
    const gravarAba = (nome, cab, linhas) => {
      const sh = ss_().getSheetByName(nome);
      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
      if (linhas.length) sh.getRange(2, 1, linhas.length, cab.length).setValues(linhas);
      return sh;
    };
    const copiarArquivo = (fid, nome, pastaId) => {
      if (!fid) return '';
      try { return DriveApp.getFileById(fid).makeCopy(nome, DriveApp.getFolderById(pastaId)).getId(); } catch (e) { return ''; }
    };

    // 1. Configurações (menos IDs internos e o que é desta conta)
    const cfgO = {};
    lerAba(ABA.CFG).forEach(o => { if (o.Chave) cfgO[String(o.Chave).trim()] = o.Valor; });
    const naoCopiar = CHAVES_INTERNAS.concat(['LOGO_ID', 'PLANILHA_ID']);
    let nCfg = 0;
    Object.keys(cfgO).forEach(k => {
      if (naoCopiar.includes(k) || !CONFIG_PADRAO.some(c => c[0] === k)) return;
      setConfig_(k, cfgO[k] == null ? '' : cfgO[k]); nCfg++;
    });
    resumo.push('• ' + nCfg + ' configurações');
    cfg = getConfig_();

    // 2. Logo / brasão
    const logoNovo = copiarArquivo(extrairId_(cfgO.LOGO_ID), 'logo.png', cfg.PASTA_RAIZ_ID);
    if (logoNovo) { setConfig_('LOGO_ID', logoNovo); resumo.push('• logo/brasão'); }
    else if (cfgO.LOGO_ID) resumo.push('• logo: não foi possível copiar (envie de novo em Ajustes → Empresa)');

    // 3. Colaboradores + fotos
    const funcs = lerAba(ABA.FUNC).filter(o => String(o.Nome || '').trim());
    let fotosOk = 0, fotosFalha = 0;
    const linhasF = funcs.map(o => {
      const linha = CAB_FUNC.map(c => o[c] == null ? '' : o[c]);
      if (!String(linha[0]).trim()) linha[0] = 'F' + Utilities.getUuid().slice(0, 8);
      const fotoAntiga = extrairId_(o.FotoID);
      if (fotoAntiga) {
        const nova = copiarArquivo(fotoAntiga, 'foto_' + linha[0] + '.jpg', cfg.PASTA_FOTOS_ID);
        if (nova) { linha[9] = nova; fotosOk++; } else { linha[9] = ''; fotosFalha++; }
      }
      return linha;
    });
    const shF = gravarAba(ABA.FUNC, CAB_FUNC, linhasF);
    if (linhasF.length) shF.getRange(2, 7, linhasF.length, 1).setNumberFormat('@');
    resumo.push('• ' + linhasF.length + ' colaboradores (' + fotosOk + ' fotos copiadas' + (fotosFalha ? ', ' + fotosFalha + ' fotos sem acesso' : '') + ')');

    // 4. Mensagens
    const msgs = lerAba(ABA.MSG).filter(o => String(o.Texto || '').trim()).map(o => [o.Tipo, o.Texto]);
    if (msgs.length) { gravarAba(ABA.MSG, ['Tipo', 'Texto'], msgs); resumo.push('• ' + msgs.length + ' modelos de mensagem'); }

    // 5. Usuários (as senhas continuam as mesmas)
    const usrs = lerAba(ABA.USR).filter(o => String(o.Usuario || '').trim()).map(o => CAB_USR.map(c => o[c] == null ? '' : o[c]));
    if (usrs.length) { gravarAba(ABA.USR, CAB_USR, usrs); resumo.push('• ' + usrs.length + ' usuários (mesmos logins e senhas)'); }

    // 6. Histórico
    const logs = lerAba(ABA.LOG).map(o => CAB_LOG.map(c => o[c] == null ? '' : o[c]));
    if (logs.length) { gravarAba(ABA.LOG, CAB_LOG, logs); resumo.push('• ' + logs.length + ' registros de histórico'); }

    // 7. Modelos do cartão são recriados nesta conta; envio automático religado se estava ativo
    recriarModelo_();
    CFG_CACHE = null;
    if (String(cfgO.ENVIO_AUTOMATICO).toUpperCase() === 'SIM' && apiAtiva_(getConfig_())) { configurarGatilho_(true); resumo.push('• envio automático religado'); }
    else configurarGatilho_(false);

    return { resumo: 'Foram importados:\n' + resumo.join('\n') + '\n\nA planilha antiga não foi alterada.' };
  } finally {
    lock.releaseLock();
  }
}

/** Menu: define nova senha para um usuário (caso alguém esqueça). */
function redefinirSenhaMenu() {
  const ui = SpreadsheetApp.getUi();
  const u = ui.prompt('Redefinir senha', 'Usuário (login):', ui.ButtonSet.OK_CANCEL);
  if (u.getSelectedButton() !== ui.Button.OK) return;
  const s = ui.prompt('Redefinir senha', 'Nova senha (mínimo 6 caracteres):', ui.ButtonSet.OK_CANCEL);
  if (s.getSelectedButton() !== ui.Button.OK) return;
  try {
    const usr = lerUsuarios_().find(x => x.usuario === String(u.getResponseText()).trim().toLowerCase());
    if (!usr) throw new Error('Usuário não encontrado.');
    gravarSenha_(usr, s.getResponseText());
    ui.alert('Senha redefinida para ' + usr.usuario + '.');
  } catch (e) { ui.alert('Erro: ' + e.message); }
}

/* ======================= CONFIG ======================= */

let CFG_CACHE = null;
function getConfig_() {
  if (CFG_CACHE) return CFG_CACHE;
  const sh = ss_().getSheetByName(ABA.CFG);
  if (!sh) throw new Error('NAO_CONFIGURADO');
  const cfg = {};
  CONFIG_PADRAO.forEach(r => cfg[r[0]] = String(r[1]));
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => {
      if (r[0]) cfg[String(r[0]).trim()] = String(r[1]).trim();
    });
  }
  ['API_PROVEDOR', 'ENVIAR_PESSOAL', 'ENVIAR_GRUPO', 'ENVIO_AUTOMATICO'].forEach(k => cfg[k] = (cfg[k] || '').toUpperCase());
  if (!/^#[0-9a-f]{6}$/i.test(cfg.COR_PRIMARIA)) cfg.COR_PRIMARIA = '#0E2A5A';
  if (!/^#[0-9a-f]{6}$/i.test(cfg.COR_DESTAQUE)) cfg.COR_DESTAQUE = '#F4C542';
  CFG_CACHE = cfg;
  return cfg;
}

function setConfig_(chave, valor) {
  const sh = ss_().getSheetByName(ABA.CFG);
  const n = sh.getLastRow();
  const chaves = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues().flat() : [];
  const i = chaves.indexOf(chave);
  if (i >= 0) sh.getRange(i + 2, 2).setValue(String(valor));
  else sh.appendRow([chave, String(valor), '']);
  CFG_CACHE = null;
}

function apiAtiva_(cfg) {
  if (cfg.API_PROVEDOR === 'EVOLUTION') return !!(cfg.API_URL && cfg.API_INSTANCIA && cfg.API_TOKEN);
  if (cfg.API_PROVEDOR === 'ZAPI') return !!(cfg.API_INSTANCIA && cfg.API_TOKEN);
  return false;
}

/* ======================= USUÁRIOS E SESSÃO ======================= */

function lerUsuarios_() {
  const sh = ss_().getSheetByName(ABA.USR);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, CAB_USR.length).getValues().map((r, i) => ({
    linha: i + 2, usuario: String(r[0]).trim().toLowerCase(), nome: String(r[1]).trim(),
    perfil: String(r[2]).trim().toUpperCase() === 'ADMIN' ? 'ADMIN' : 'OPERADOR',
    ativo: !/^(n|nao|não|false|0)$/i.test(String(r[3]).trim()),
    hash: String(r[4]), salt: String(r[5]),
    ultimo: r[7] instanceof Date ? Utilities.formatDate(r[7], tz_(), 'dd/MM/yyyy HH:mm') : ''
  })).filter(u => u.usuario);
}

function hashSenha_(senha, salt) {
  let h = salt + '|' + senha;
  for (let i = 0; i < 300; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h, Utilities.Charset.UTF_8));
  }
  return h;
}

function validarSenha_(s) {
  if (String(s || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
}

function gravarSenha_(u, senha) {
  validarSenha_(senha);
  const salt = Utilities.getUuid();
  ss_().getSheetByName(ABA.USR).getRange(u.linha, 5, 1, 2).setValues([[hashSenha_(senha, salt), salt]]);
}

function criarSessao_(u) {
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('s_' + token, JSON.stringify({ usuario: u.usuario }), SESSAO_SEG);
  return token;
}

/** Valida a sessão. Retorna o usuário atual. soAdmin = exige perfil ADMIN. */
function auth_(token, soAdmin) {
  if (!token) throw new Error('SESSAO_EXPIRADA');
  const cache = CacheService.getScriptCache();
  const v = cache.get('s_' + token);
  if (!v) throw new Error('SESSAO_EXPIRADA');
  const u = lerUsuarios_().find(x => x.usuario === JSON.parse(v).usuario);
  if (!u || !u.ativo) { cache.remove('s_' + token); throw new Error('SESSAO_EXPIRADA'); }
  cache.put('s_' + token, v, SESSAO_SEG); // renova
  if (soAdmin && u.perfil !== 'ADMIN') throw new Error('Apenas administradores podem fazer isso.');
  USUARIO_ATUAL = u.usuario;
  return u;
}
let USUARIO_ATUAL = '';

function publicoUsuario_(u) { return { usuario: u.usuario, nome: u.nome, perfil: u.perfil }; }

/* ======================= COLABORADORES ======================= */

function lerFuncionarios_() {
  const sh = ss_().getSheetByName(ABA.FUNC);
  const n = sh.getLastRow();
  if (n < 2) return [];
  const valores = sh.getRange(2, 1, n - 1, CAB_FUNC.length).getValues();
  completarLinhas_(sh, valores);
  return valores.map((r, i) => {
    const d = parseData_(r[3]);
    return {
      linha: i + 2,
      id: String(r[0]).trim(),
      nome: String(r[1]).trim(),
      apelido: String(r[2]).trim(),
      nascimento: d ? d.iso : '',
      diaMes: d ? pad_(d.d) + '/' + pad_(d.m) : '',
      dia: d ? d.d : null, mes: d ? d.m : null, ano: d ? d.y : null,
      cargo: String(r[4]).trim(),
      setor: String(r[5]).trim(),
      whatsapp: String(r[6]).trim(),
      instagram: limparUsuario_(r[7]),
      facebook: limparUsuario_(r[8]),
      fotoId: extrairId_(r[9]),
      msgCustom: String(r[10] || '').trim(),
      ativo: !/^(n|nao|não|false|0|inativo)$/i.test(String(r[11]).trim()),
      fotoMini: /^data:image\//.test(String(r[12])) ? String(r[12]) : '',
      sexo: normalizarSexo_(r[13]),
      modelo: NOMES_MODELOS[String(r[14]).trim()] ? String(r[14]).trim() : '',
      autImagem: normalizarAut_(r[15]), autDivulga: normalizarAut_(r[16]), autData: dataAut_(r[17]), termoId: extrairId_(r[18])
    };
  }).filter(f => f.id && f.nome);
}

/**
 * Linhas digitadas direto na planilha (só nome e data, por exemplo) ficam sem ID.
 * Aqui geramos o ID e marcamos "SIM" em Ativo, para o app reconhecer a pessoa.
 */
function completarLinhas_(sh, valores) {
  const base = Date.now();
  valores.forEach((r, i) => {
    if (!String(r[1]).trim()) return;
    let mudou = false;
    if (!String(r[0]).trim()) { r[0] = 'F' + (base + i).toString(36); mudou = true; }
    if (!String(r[11]).trim()) { r[11] = 'SIM'; mudou = true; }
    if (mudou) {
      sh.getRange(i + 2, 1).setValue(r[0]);
      sh.getRange(i + 2, 12).setValue(r[11]);
    }
  });
}

/** Gatilho simples: ao digitar um nome na aba Funcionarios, já cria o ID e marca Ativo. */
function onEdit(e) {
  try {
    const sh = e.range.getSheet();
    if (sh.getName() !== ABA.FUNC || e.range.getRow() < 2) return;
    const ini = e.range.getRow(), qtd = e.range.getNumRows();
    const vals = sh.getRange(ini, 1, qtd, CAB_FUNC.length).getValues();
    const base = Date.now();
    vals.forEach((r, i) => {
      if (!String(r[1]).trim()) return;
      if (!String(r[0]).trim()) sh.getRange(ini + i, 1).setValue('F' + (base + i).toString(36));
      if (!String(r[11]).trim()) sh.getRange(ini + i, 12).setValue('SIM');
    });
  } catch (err) { }
}

/** O que falta no cadastro (para o app destacar e ajudar a completar). */
function pendencias_(f) {
  const p = [];
  if (!f.fotoId) p.push('foto');
  if (!normalizarFone_(f.whatsapp)) p.push('WhatsApp');
  if (!f.cargo && !f.setor) p.push('cargo/setor');
  if (!f.dia) p.push('nascimento');
  if (!f.sexo) p.push('sexo');
  if (!f.autImagem || !f.autDivulga) p.push('autorização');
  return p;
}

/** Autorização de uso de imagem / divulgação: 'SIM', 'NAO' ou '' (pendente). */
function normalizarAut_(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  if (/^(s|sim|true|1|autoriz)/.test(s)) return 'SIM';
  if (/^(n|nao|não|false|0)/.test(s)) return 'NAO';
  return '';
}
/** Data da autorização no formato aaaa-mm-dd (ou vazio). */
function dataAut_(v) { const d = parseData_(v); return d ? d.iso : ''; }
/** Pode aparecer em publicações (grupo, stories, redes)? Só com a divulgação autorizada. */
function podeDivulgar_(f) { return f.autDivulga === 'SIM'; }

function normalizarSexo_(v) {
  const s = String(v || '').trim().toUpperCase();
  if (/^(F|FEM|FEMININO|MULHER)$/.test(s)) return 'F';
  if (/^(M|MASC|MASCULINO|HOMEM)$/.test(s)) return 'M';
  return '';
}

function buscarFunc_(id) {
  const f = lerFuncionarios_().find(x => x.id === String(id));
  if (!f) throw new Error('Colaborador não encontrado.');
  return f;
}

function resumo_(f) {
  return {
    id: f.id, nome: f.nome, apelido: f.apelido, nascimento: f.nascimento, diaMes: f.diaMes,
    cargo: f.cargo, setor: f.setor, whatsapp: f.whatsapp, whatsappNorm: normalizarFone_(f.whatsapp),
    instagram: f.instagram, facebook: f.facebook, temFoto: !!f.fotoId, fotoMini: f.fotoMini,
    msgCustom: f.msgCustom, ativo: f.ativo, sexo: f.sexo, modelo: f.modelo, pendencias: pendencias_(f),
    autImagem: f.autImagem || '', autDivulga: f.autDivulga || '', autData: f.autData || '', temTermo: !!f.termoId
  };
}

function parseData_(v) {
  if (!v) return null;
  if (v instanceof Date) {
    const iso = Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
    const p = iso.split('-').map(Number);
    return { y: p[0], m: p[1], d: p[2], iso: iso };
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return { y: +m[1], m: +m[2], d: +m[3], iso: m[1] + '-' + pad_(m[2]) + '-' + pad_(m[3]) };
  m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (m) {
    let y = m[3] ? +m[3] : null;
    if (y && y < 100) y += y > 30 ? 1900 : 2000;
    return { y: y, m: +m[2], d: +m[1], iso: y ? y + '-' + pad_(m[2]) + '-' + pad_(m[1]) : '' };
  }
  return null;
}

function pad_(n) { return ('0' + n).slice(-2); }

function limparUsuario_(v) {
  let s = String(v || '').trim();
  if (!s) return '';
  const pid = s.match(/profile\.php\?id=(\d+)/);
  if (pid) return pid[1];
  return s.replace(/^https?:\/\/(www\.|m\.|web\.)?(instagram\.com|facebook\.com|fb\.com|m\.me|ig\.me\/m)\//i, '')
    .replace(/^@/, '').replace(/[\/?#].*$/, '');
}

function extrairId_(v) {
  const m = String(v || '').trim().match(/[-\w]{25,}/);
  return m ? m[0] : '';
}

function normalizarFone_(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (!d) return '';
  d = d.replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d.length >= 12 ? d : '';
}

/** Salva foto (dataURL) no Drive e devolve o novo ID. Apaga a anterior. */
function salvarImagem_(dataUrl, nome, pastaId, idAnterior) {
  const m = String(dataUrl).match(/^data:(image\/[\w+.-]+);base64,(.+)$/);
  if (!m) throw new Error('Imagem inválida.');
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], nome);
  const novo = DriveApp.getFolderById(pastaId).createFile(blob);
  if (idAnterior) { try { DriveApp.getFileById(idAnterior).setTrashed(true); } catch (e) { } }
  return novo.getId();
}

/* ======================= DATAS ======================= */

function hojePartes_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd').split('-').map(Number); }
function bissexto_(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

/** Dias até o próximo aniversário (0 = hoje). 29/02 é comemorado em 28/02 nos anos não bissextos. */
function diasAte_(f) {
  if (!f.dia || !f.mes) return null;
  const [y, m, d] = hojePartes_();
  const hoje = Date.UTC(y, m - 1, d);
  const data = ano => Date.UTC(ano, f.mes - 1, (f.mes === 2 && f.dia === 29 && !bissexto_(ano)) ? 28 : f.dia);
  let alvo = data(y);
  if (alvo < hoje) alvo = data(y + 1);
  return Math.round((alvo - hoje) / 86400000);
}

function aniversariantesHoje_() { return lerFuncionarios_().filter(f => f.ativo && diasAte_(f) === 0); }

function dataExtenso_() {
  const [y, m, d] = hojePartes_();
  return d + ' de ' + MESES[m - 1] + ' de ' + y;
}

/* ======================= MENSAGENS ======================= */

function lerMensagens_() {
  const sh = ss_().getSheetByName(ABA.MSG);
  const out = { PESSOAL: [], GRUPO: [] };
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => {
    const t = String(r[0]).trim().toUpperCase(), txt = String(r[1]).trim();
    if (txt && out[t]) out[t].push(txt);
  });
  return out;
}

function hash_(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function montarMensagem_(f, tipo, cfg, modelos) {
  let txt;
  if (tipo === 'PESSOAL' && f.msgCustom) txt = f.msgCustom;
  else {
    const lista = (modelos || lerMensagens_())[tipo] || [];
    txt = lista.length ? lista[hash_(f.id + hojePartes_().join('')) % lista.length] : 'Feliz aniversário, {primeiro_nome}! 🎉';
  }
  return preencher_(txt, f, cfg);
}

function preencher_(txt, f, cfg) {
  const primeiro = f.apelido || f.nome.split(/\s+/)[0];
  const mapa = {
    '{nome}': f.nome, '{primeiro_nome}': primeiro, '{apelido}': primeiro,
    '{cargo}': f.cargo, '{setor}': f.setor, '{empresa}': cfg.INSTITUICAO, '{instituicao}': cfg.INSTITUICAO,
    '{cidade}': cfg.EMPRESA_CIDADE, '{data}': f.diaMes,
    '{querido}': f.sexo === 'F' ? 'querida' : f.sexo === 'M' ? 'querido' : 'querido(a)'
  };
  Object.keys(mapa).forEach(k => txt = txt.split(k).join(mapa[k] || ''));
  return txt.replace(/\(\s*\)/g, '').replace(/,?\s*do setor\s*([,.!])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ').replace(/ +([,.!])/g, '$1').trim();
}

/* ======================= CORES ======================= */

function hexRgb_(h) { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); }
function rgbHex_(a) { return '#' + a.map(v => ('0' + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2)).join('').toUpperCase(); }
function misturar_(a, b, t) { const x = hexRgb_(a), y = hexRgb_(b); return rgbHex_(x.map((v, i) => v + (y[i] - v) * t)); }
function luminancia_(h) { const [r, g, b] = hexRgb_(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }

/* ======================= CARTÃO 9:16 (Google Slides) =======================
 *  3 modelos (1 Polaroid, 2 Moderno, 3 Festa) × 3 variantes de cor:
 *  F = feminino, M = masculino, N = não informado (usa as cores da empresa).
 *  Os modelos ficam na pasta "Modelos do cartão" e são recriados sozinhos
 *  quando as cores ou a intensidade da foto de fundo mudam.
 * ========================================================================== */

const VERSAO_MODELOS = '4';
const NOMES_MODELOS = { '1': 'Polaroid', '2': 'Moderno', '3': 'Festa' };
const W916 = 540, H916 = 960;

function corValida_(c, padrao) { return /^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c).toUpperCase() : padrao; }

function paleta_(cfg, sexo) {
  let fundo, destaque, acento;
  if (sexo === 'F') {
    fundo = corValida_(cfg.COR_F_FUNDO, '#6B2D5C'); destaque = corValida_(cfg.COR_F_DESTAQUE, '#F6C1CF'); acento = corValida_(cfg.COR_F_ACENTO, '#E8B04B');
  } else if (sexo === 'M') {
    fundo = corValida_(cfg.COR_M_FUNDO, '#0F2744'); destaque = corValida_(cfg.COR_M_DESTAQUE, '#E3B23C'); acento = corValida_(cfg.COR_M_ACENTO, '#3FA7A0');
  } else {
    fundo = corValida_(cfg.COR_PRIMARIA, '#0E2A5A'); destaque = corValida_(cfg.COR_DESTAQUE, '#F4C542'); acento = misturar_(destaque, '#FFFFFF', 0.35);
  }
  const escuroFundo = luminancia_(fundo) < 0.6;
  return {
    fundo: fundo, destaque: destaque, acento: acento,
    escuro: misturar_(fundo, '#000000', 0.35),
    texto: escuroFundo ? '#FFFFFF' : '#1B2333',
    claro: misturar_(fundo, escuroFundo ? '#FFFFFF' : '#000000', 0.18)
  };
}

function intensidadeFundo_(cfg) {
  const v = parseInt(cfg.CARTAO_FOTO_FUNDO, 10);
  return isNaN(v) ? 28 : Math.max(0, Math.min(30, v));
}

/** Muda sempre que algo que afeta o desenho dos modelos muda. */
function assinaturaModelos_(cfg) {
  const k = ['COR_F_FUNDO', 'COR_F_DESTAQUE', 'COR_F_ACENTO', 'COR_M_FUNDO', 'COR_M_DESTAQUE', 'COR_M_ACENTO',
    'COR_PRIMARIA', 'COR_DESTAQUE', 'CARTAO_FOTO_FUNDO'].map(x => cfg[x]).join('|');
  return hash_(VERSAO_MODELOS + '|' + k).toString(36);
}

/** Devolve o ID do modelo (num + sexo), criando ou recriando quando preciso. */
function obterModelo_(cfg, num, sexo) {
  const sig = assinaturaModelos_(cfg);
  let mapa = {};
  try { mapa = JSON.parse(cfg.MODELOS_CARTAO || '{}'); } catch (e) { }
  if (mapa._sig !== sig) {
    Object.keys(mapa).forEach(k => { if (k !== '_sig' && existe_(mapa[k])) DriveApp.getFileById(mapa[k]).setTrashed(true); });
    mapa = { _sig: sig };
  }
  const chave = num + sexo;
  if (!existe_(mapa[chave])) {
    mapa[chave] = criarModeloVariante_(cfg, num, sexo);
    setConfig_('MODELOS_CARTAO', JSON.stringify(mapa));
    cfg.MODELOS_CARTAO = JSON.stringify(mapa);
  }
  return mapa[chave];
}

/** Apaga os modelos atuais para que sejam recriados (botão "Recriar modelos"). */
function recriarModelo_() {
  const cfg = getConfig_();
  let mapa = {};
  try { mapa = JSON.parse(cfg.MODELOS_CARTAO || '{}'); } catch (e) { }
  Object.keys(mapa).forEach(k => { if (k !== '_sig' && existe_(mapa[k])) DriveApp.getFileById(mapa[k]).setTrashed(true); });
  setConfig_('MODELOS_CARTAO', '{}');
}

/* ---------- Ferramentas de desenho (cada elemento recebe uma ordem "z") ---------- */

function desenho_(slide) {
  let z = 0;
  const marca = (el, titulo) => { el.setDescription('z:' + (++z)); if (titulo) el.setTitle(titulo); return el; };
  const forma = (tipo, x, y, w, h, cor, alfa, rot, titulo) => {
    const s = slide.insertShape(tipo, x, y, w, h);
    s.getFill().setSolidFill(cor, alfa == null ? 1 : alfa);
    s.getBorder().setTransparent();
    if (rot) s.setRotation(rot);
    return marca(s, titulo);
  };
  return {
    ret: (x, y, w, h, cor, alfa, rot, titulo) => forma(SlidesApp.ShapeType.RECTANGLE, x, y, w, h, cor, alfa, rot, titulo),
    arred: (x, y, w, h, cor, alfa, rot, titulo) => forma(SlidesApp.ShapeType.ROUND_RECTANGLE, x, y, w, h, cor, alfa, rot, titulo),
    elipse: (x, y, w, h, cor, alfa) => forma(SlidesApp.ShapeType.ELLIPSE, x, y, w, h, cor, alfa),
    texto: (txt, x, y, w, h, o) => {
      o = o || {};
      const tb = slide.insertTextBox(txt, x, y, w, h);
      const t = tb.getText();
      t.getTextStyle().setFontFamily(o.fonte || 'Montserrat').setFontSize(o.tam || 14)
        .setForegroundColor(o.cor || '#FFFFFF').setBold(!!o.negrito).setItalic(!!o.italico);
      t.getParagraphStyle().setParagraphAlignment(o.esq ? SlidesApp.ParagraphAlignment.START : SlidesApp.ParagraphAlignment.CENTER);
      if (o.linha) t.getParagraphStyle().setLineSpacing(o.linha);
      tb.setContentAlignment(o.topo ? SlidesApp.ContentAlignment.TOP : SlidesApp.ContentAlignment.MIDDLE);
      if (o.rot) tb.setRotation(o.rot);
      return marca(tb);
    },
    foto: (x, y, w, h, titulo, cor, rot) => {
      const s = forma(SlidesApp.ShapeType.RECTANGLE, x, y, w, h, cor || '#DDE3EE', 1, rot, titulo);
      s.getText().setText(titulo === 'FOTO_FUNDO' ? '' : 'FOTO');
      return s;
    }
  };
}

function confete_(d, p, n, seed, zona) {
  const cores = [p.destaque, p.acento, '#FFFFFF', '#FF7A8A'];
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < n; i++) {
    const x = rnd() * W916, y = rnd() * 840, t = 5 + rnd() * 9, r = rnd() * 90;
    if (zona && x > zona[0] && x < zona[2] && y > zona[1] && y < zona[3]) continue;
    if (i % 3 === 0) d.ret(x, y, t, t * 0.45, cores[i % 4], 0.9, r);
    else d.elipse(x, y, t, t, cores[i % 4], 0.9);
  }
}

function fundoComFoto_(d, p, cfg) {
  d.foto(0, 0, W916, H916, 'FOTO_FUNDO', p.fundo);                 // foto da pessoa em tela cheia
  d.ret(0, 0, W916, H916, p.fundo, 1 - intensidadeFundo_(cfg) / 100); // véu: deixa a foto com no máximo 30%
}

function rodape916_(d, p) {
  d.ret(0, 864, W916, 96, p.escuro, 0.92);
  d.arred(24, 885, 54, 54, '#FFFFFF', 1, 0, 'LOGO_FUNDO');
  d.ret(28, 889, 46, 46, '#FFFFFF', 1, 0, 'LOGO');
  d.texto('{{INSTITUICAO}}', 92, 880, 428, 32, { tam: 14, negrito: true });
  d.texto('{{DATA}}', 92, 910, 428, 24, { tam: 10.5, cor: misturar_(p.escuro, '#FFFFFF', 0.78) });
}

function modeloPolaroid_(d, p, cfg) {
  fundoComFoto_(d, p, cfg);
  confete_(d, p, 40, 3, [90, 150, 450, 700]);
  d.texto('{{TITULO}}', 20, 48, 500, 92, { fonte: 'Great Vibes', tam: 60, cor: p.destaque });
  d.ret(120, 160, 300, 360, '#FFFFFF', 1, -4);
  d.foto(133.9, 176.1, 268, 268, 'FOTO', '#DDE3EE', -4);
  d.texto('{{SAUDACAO}}', 129.5, 455.7, 300, 40, { fonte: 'Dancing Script', tam: 22, negrito: true, cor: '#333333', rot: -4 });
  d.texto('{{NOME}}', 20, 556, 500, 50, { tam: 28, negrito: true, cor: p.texto });
  d.texto('{{CARGO}}', 20, 604, 500, 26, { tam: 13, negrito: true, cor: p.destaque });
  d.ret(245, 642, 50, 3, p.destaque);
  d.texto('{{FRASE}}', 60, 656, 420, 100, { tam: 17, italico: true, cor: p.texto });
  rodape916_(d, p);
}

function modeloModerno_(d, p, cfg) {
  fundoComFoto_(d, p, cfg);
  d.foto(0, 0, W916, 520, 'FOTO');
  d.ret(-20, 440, 580, 150, p.fundo, 1, -7);
  d.ret(-20, 420, 580, 14, p.destaque, 1, -7);
  d.texto('{{TITULO_MAIUSCULO}}', 40, 522, 470, 150, { fonte: 'Oswald', tam: 58, negrito: true, cor: p.destaque, esq: true, topo: true, linha: 90 });
  d.texto('{{NOME}}', 40, 670, 470, 42, { tam: 26, negrito: true, cor: p.texto, esq: true });
  d.texto('{{CARGO}}', 40, 710, 470, 24, { tam: 13, negrito: true, cor: p.acento, esq: true });
  d.texto('{{SAUDACAO}} {{FRASE}}', 40, 742, 460, 104, { tam: 15, cor: p.texto, esq: true, topo: true });
  rodape916_(d, p);
}

function modeloFesta_(d, p, cfg) {
  fundoComFoto_(d, p, cfg);
  confete_(d, p, 50, 11, [110, 230, 430, 700]);
  [[28, 120, p.destaque, 70], [78, 70, p.acento, 56], [440, 96, p.destaque, 66], [392, 150, '#FF7A8A', 52]].forEach(b => {
    d.elipse(b[0], b[1], b[3], b[3] * 1.2, b[2], 0.95);
    d.ret(b[0] + b[3] / 2, b[1] + b[3] * 1.2, 1.5, 90, '#FFFFFF', 0.6);
  });
  d.texto('HOJE É DIA DE', 20, 54, 500, 30, { tam: 18, negrito: true, cor: p.texto });
  d.texto('Festa!', 20, 82, 500, 72, { fonte: 'Playfair Display', tam: 52, negrito: true, cor: p.destaque });
  d.arred(110, 220, 320, 320, '#FFFFFF');
  d.foto(122, 232, 296, 296, 'FOTO');
  d.texto('{{TITULO}}', 20, 552, 500, 76, { fonte: 'Great Vibes', tam: 50, cor: p.texto });
  d.texto('{{NOME}}', 20, 628, 500, 44, { tam: 27, negrito: true, cor: p.destaque });
  d.texto('{{CARGO}}', 20, 670, 500, 24, { tam: 13, negrito: true, cor: p.texto });
  d.texto('{{FRASE}}', 70, 702, 400, 100, { tam: 16, italico: true, cor: p.texto });
  rodape916_(d, p);
}

function criarModeloVariante_(cfg, num, sexo) {
  const nomeSexo = { F: 'Feminino', M: 'Masculino', N: 'Cores da empresa' }[sexo];
  const p = paleta_(cfg, sexo);
  const id = criarApresentacao916_(cfg, 'Cartão ' + num + ' – ' + NOMES_MODELOS[num] + ' – ' + nomeSexo, pastaModelos_(cfg));
  const pres = SlidesApp.openById(id);
  if (pres.getPageHeight() < pres.getPageWidth()) throw new Error('O modelo base não ficou em pé (9:16). Use "Recriar modelos" em Ajustes → Cartão.');
  const slide = pres.getSlides()[0] || pres.appendSlide(SlidesApp.PredefinedLayout.BLANK);
  slide.getPageElements().forEach(e => e.remove());
  slide.getBackground().setSolidFill(p.fundo);
  const d = desenho_(slide);
  ({ '1': modeloPolaroid_, '2': modeloModerno_, '3': modeloFesta_ }[num] || modeloPolaroid_)(d, p, cfg);
  pres.saveAndClose();
  return id;
}

/**
 * Cria uma apresentação já no formato 9:16. Na primeira vez converte o
 * PowerPoint em branco (Base916.gs) e guarda como base; depois só copia.
 */
function criarApresentacao916_(cfg, titulo, pastaId) {
  let base = cfg.BASE_916_ID;
  if (!existe_(base)) {
    const blob = Utilities.newBlob(Utilities.base64Decode(PPTX_916_B64),
      'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'base-9x16.pptx');
    const arq = Drive.Files.create({ name: 'Base 9x16 – não apague', mimeType: MimeType.GOOGLE_SLIDES, parents: [pastaId] }, blob);
    base = arq.id;
    setConfig_('BASE_916_ID', base);
    cfg.BASE_916_ID = base;
  }
  return DriveApp.getFileById(base).makeCopy(titulo, DriveApp.getFolderById(pastaId)).getId();
}

function pastaModelos_(cfg) {
  if (existe_(cfg.PASTA_MODELOS_ID)) return cfg.PASTA_MODELOS_ID;
  const id = DriveApp.getFolderById(cfg.PASTA_RAIZ_ID).createFolder('Modelos do cartão').getId();
  setConfig_('PASTA_MODELOS_ID', id);
  cfg.PASTA_MODELOS_ID = id;
  return id;
}

/** Recoloca os elementos na ordem original (a troca por imagem pode mudar a camada). */
function reordenar_(slide) {
  const z = e => { const m = String(e.getDescription() || '').match(/^z:(\d+)/); return m ? +m[1] : null; };
  const els = slide.getPageElements().filter(e => z(e) !== null);
  const ordem = els.map(z);
  if (ordem.every((v, i) => i === 0 || v > ordem[i - 1])) return;
  els.sort((a, b) => z(a) - z(b)).forEach(e => e.bringToFront());
}

function nomeCartao_(f) {
  if (f.nome.length <= 26) return f.nome;
  const p = f.nome.split(/\s+/);
  return p[0] + ' ' + p[p.length - 1];
}

function obterBlob_(id) {
  if (!id) return null;
  try { return DriveApp.getFileById(id).getBlob(); } catch (e) { return null; }
}

function sexoDe_(f) { return f.sexo === 'F' || f.sexo === 'M' ? f.sexo : 'N'; }
function modeloDe_(f, cfg) { return NOMES_MODELOS[f.modelo] ? f.modelo : (NOMES_MODELOS[cfg.CARTAO_MODELO] ? cfg.CARTAO_MODELO : '1'); }

/** Gera (ou reaproveita) o cartão JPG do dia. Retorna o arquivo do Drive. */
function gerarCartao_(f, cfg, forcar, sufixo) {
  const sexo = sexoDe_(f), num = modeloDe_(f, cfg);
  const modeloId = obterModelo_(cfg, num, sexo);
  const nomeArq = 'cartao_' + hojePartes_().map(pad_).join('') + '_' + f.id + '_' + num + sexo + '_' +
    assinaturaModelos_(cfg).slice(0, 5) + (sufixo || '') + '.jpg';
  const pasta = DriveApp.getFolderById(cfg.PASTA_CARTOES_ID);
  const it = pasta.getFilesByName(nomeArq);
  if (it.hasNext()) {
    const ex = it.next();
    if (!forcar) return ex;
    ex.setTrashed(true);
  }
  const copia = DriveApp.getFileById(modeloId).makeCopy('tmp_' + nomeArq, pasta);
  try {
    const pres = SlidesApp.openById(copia.getId());
    const slide = pres.getSlides()[0];
    const slideId = slide.getObjectId();
    const titulo = cfg.CARTAO_TITULO || 'Feliz Aniversário!';
    const trocas = {
      '{{TITULO_MAIUSCULO}}': titulo.toUpperCase(), '{{TITULO}}': titulo,
      '{{SAUDACAO}}': preencher_(cfg['SAUDACAO_' + sexo] || 'Parabéns, {primeiro_nome}!', f, cfg),
      '{{NOME}}': nomeCartao_(f), '{{CARGO}}': f.cargo || f.setor || '',
      '{{FRASE}}': cfg.FRASE_CARTAO || '', '{{INSTITUICAO}}': cfg.INSTITUICAO || '',
      '{{DATA}}': (cfg.EMPRESA_CIDADE ? cfg.EMPRESA_CIDADE + ', ' : '') + dataExtenso_(),
      '{{CIDADE}}': cfg.EMPRESA_CIDADE || '', '{{SETOR}}': f.setor || '',
      '{{PRIMEIRO_NOME}}': f.apelido || f.nome.split(/\s+/)[0],
      '{{SITE}}': cfg.EMPRESA_SITE || '', '{{TELEFONE}}': cfg.EMPRESA_TELEFONE || '', '{{INSTAGRAM}}': cfg.EMPRESA_INSTAGRAM || ''
    };
    Object.keys(trocas).forEach(k => pres.replaceAllText(k, trocas[k]));

    const porTitulo = t => slide.getPageElements().filter(e => e.getTitle() === t);
    const trocarPorImagem = (el, blob, recortar) => {
      const desc = el.getDescription(), tit = el.getTitle();
      const img = el.asShape().replaceWithImage(blob, recortar);
      img.setDescription(desc); img.setTitle(tit);
      return img;
    };
    const foto = f.autImagem === 'NAO' ? null : obterBlob_(f.fotoId); // sem autorização de imagem: cartão com as iniciais

    porTitulo('FOTO_FUNDO').forEach(el => { if (foto) trocarPorImagem(el, foto, true); else el.remove(); });
    porTitulo('FOTO').forEach(el => {
      if (foto) trocarPorImagem(el, foto, true);
      else {
        const ini = f.nome.split(/\s+/).filter(Boolean);
        const t = el.asShape().getText();
        t.setText((ini[0][0] + (ini.length > 1 ? ini[ini.length - 1][0] : '')).toUpperCase());
        t.getTextStyle().setFontFamily('Montserrat').setFontSize(96).setBold(true).setForegroundColor('#8A96AD');
        t.getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);
        el.asShape().setContentAlignment(SlidesApp.ContentAlignment.MIDDLE);
      }
    });
    const logo = obterBlob_(cfg.LOGO_ID);
    porTitulo('LOGO').forEach(el => { if (logo) trocarPorImagem(el, logo, false); else el.remove(); });
    if (!logo) porTitulo('LOGO_FUNDO').forEach(e => e.remove());

    reordenar_(slide);
    pres.saveAndClose();

    const thumb = Slides.Presentations.Pages.getThumbnail(copia.getId(), slideId, { 'thumbnailProperties.thumbnailSize': 'LARGE' });
    const png = UrlFetchApp.fetch(thumb.contentUrl).getBlob();
    return pasta.createFile(png.getAs('image/jpeg').setName(nomeArq));
  } finally {
    copia.setTrashed(true);
  }
}

function paraDataUrl_(blob) {
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

/* ======================= WHATSAPP (API) ======================= */

function enviarWhats_(cfg, destino, legenda, imagem) {
  const b64 = imagem ? Utilities.base64Encode(imagem.getBytes()) : null;
  const mime = imagem ? imagem.getContentType() : '';

  if (cfg.API_PROVEDOR === 'EVOLUTION') {
    const base = cfg.API_URL.replace(/\/+$/, '');
    const inst = encodeURIComponent(cfg.API_INSTANCIA);
    if (b64) {
      return post_(base + '/message/sendMedia/' + inst, {
        number: destino, mediatype: 'image', mimetype: mime, caption: legenda, media: b64, fileName: 'aniversario.jpg'
      }, { apikey: cfg.API_TOKEN });
    }
    return post_(base + '/message/sendText/' + inst, { number: destino, text: legenda }, { apikey: cfg.API_TOKEN });
  }
  if (cfg.API_PROVEDOR === 'ZAPI') {
    const base = 'https://api.z-api.io/instances/' + cfg.API_INSTANCIA + '/token/' + cfg.API_TOKEN;
    const h = cfg.API_CLIENT_TOKEN ? { 'Client-Token': cfg.API_CLIENT_TOKEN } : {};
    if (b64) return post_(base + '/send-image', { phone: destino, image: 'data:' + mime + ';base64,' + b64, caption: legenda }, h);
    return post_(base + '/send-text', { phone: destino, message: legenda }, h);
  }
  throw new Error('API do WhatsApp não configurada (Ajustes → WhatsApp).');
}

function post_(url, corpo, headers) {
  const r = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(corpo),
    headers: headers || {}, muteHttpExceptions: true
  });
  const code = r.getResponseCode(), txt = r.getContentText();
  if (code >= 300) throw new Error('API respondeu ' + code + ': ' + txt.slice(0, 300));
  try { return JSON.parse(txt); } catch (e) { return txt; }
}

function get_(url, headers) {
  const r = UrlFetchApp.fetch(url, { method: 'get', headers: headers || {}, muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) throw new Error('API respondeu ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText());
}

function enviarCanal_(f, canal, msg, imagem, cfg) {
  let destino;
  if (canal === 'GRUPO') {
    destino = cfg.GRUPO_WHATSAPP_ID;
    if (!destino) throw new Error('Informe o grupo do WhatsApp em Ajustes.');
  } else {
    destino = normalizarFone_(f.whatsapp);
    if (!destino) throw new Error(f.nome + ' não tem WhatsApp válido cadastrado.');
  }
  try {
    enviarWhats_(cfg, destino, msg, imagem);
    registrar_(f, canal, destino, 'ENVIADO', 'API');
  } catch (e) {
    registrar_(f, canal, destino, 'ERRO', e.message);
    throw e;
  }
}

/* ======================= LOG ======================= */

function registrar_(f, canal, destino, status, detalhe) {
  ss_().getSheetByName(ABA.LOG).appendRow([new Date(), f.id, f.nome, canal, String(destino || ''), status,
    String(detalhe || '').slice(0, 500), USUARIO_ATUAL || 'automático']);
}

function logHoje_() {
  const sh = ss_().getSheetByName(ABA.LOG);
  const out = {};
  const n = sh.getLastRow();
  if (n < 2) return out;
  const hoje = Utilities.formatDate(new Date(), tz_(), 'yyyyMMdd');
  const ini = Math.max(2, n - 500);
  sh.getRange(ini, 1, n - ini + 1, 7).getValues().forEach(r => {
    if (!(r[0] instanceof Date) || Utilities.formatDate(r[0], tz_(), 'yyyyMMdd') !== hoje) return;
    const id = String(r[1]), canal = String(r[3]), st = String(r[5]);
    out[id] = out[id] || {};
    if (out[id][canal] !== 'ENVIADO' && out[id][canal] !== 'MANUAL') out[id][canal] = st;
  });
  return out;
}

function jaEnviado_(log, id, canal) {
  const s = log[id] && log[id][canal];
  return s === 'ENVIADO' || s === 'MANUAL';
}

/* ======================= ENVIO AUTOMÁTICO ======================= */

function enviarAniversariantesDoDia() { processarDia_(false); }

function enviarAgoraMenu() {
  const r = processarDia_(true);
  try { SpreadsheetApp.getUi().alert(r.resumo); } catch (e) { }
}

function abrirModeloMenu() {
  const url = 'https://drive.google.com/drive/folders/' + pastaModelos_(getConfig_());
  const html = HtmlService.createHtmlOutput('<p><a href="' + url + '" target="_blank">Abrir a pasta dos modelos do cartão</a></p><p style="font:12px sans-serif">Os modelos são criados pelo app e recriados quando você muda as cores. Para personalizar, use Ajustes → Cartão no app.</p>').setWidth(380).setHeight(160);
  SpreadsheetApp.getUi().showModalDialog(html, 'Modelo do cartão');
}

function processarDia_(forcar) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { resumo: 'Outro envio já está em andamento.' };
  try {
    const cfg = getConfig_();
    if (!forcar && cfg.ENVIO_AUTOMATICO !== 'SIM') return { resumo: 'Envio automático desligado.' };
    if (!apiAtiva_(cfg)) return { resumo: 'API do WhatsApp não configurada. Nada foi enviado.' };

    const lista = aniversariantesHoje_();
    const log = logHoje_();
    const modelos = lerMensagens_();
    const linhas = [];
    lista.forEach(f => {
      try {
        const img = gerarCartao_(f, cfg, false).getBlob();
        if (cfg.ENVIAR_PESSOAL === 'SIM' && !jaEnviado_(log, f.id, 'WHATSAPP')) {
          if (normalizarFone_(f.whatsapp)) {
            try { enviarCanal_(f, 'WHATSAPP', montarMensagem_(f, 'PESSOAL', cfg, modelos), img, cfg); linhas.push('✅ ' + f.nome + ' – WhatsApp pessoal'); }
            catch (e) { linhas.push('❌ ' + f.nome + ' – WhatsApp: ' + e.message); }
          } else linhas.push('⚠️ ' + f.nome + ' – sem WhatsApp cadastrado');
        }
        if (cfg.ENVIAR_GRUPO === 'SIM' && cfg.GRUPO_WHATSAPP_ID && !jaEnviado_(log, f.id, 'GRUPO') && !podeDivulgar_(f)) {
          linhas.push('⏸️ ' + f.nome + ' – grupo não enviado: sem autorização de divulgação no cadastro');
        } else if (cfg.ENVIAR_GRUPO === 'SIM' && cfg.GRUPO_WHATSAPP_ID && !jaEnviado_(log, f.id, 'GRUPO')) {
          Utilities.sleep(3000);
          try { enviarCanal_(f, 'GRUPO', montarMensagem_(f, 'GRUPO', cfg, modelos), img, cfg); linhas.push('✅ ' + f.nome + ' – grupo'); }
          catch (e) { linhas.push('❌ ' + f.nome + ' – grupo: ' + e.message); }
        }
        Utilities.sleep(3000);
      } catch (e) {
        registrar_(f, 'CARTAO', '', 'ERRO', e.message);
        linhas.push('❌ ' + f.nome + ' – erro ao gerar cartão: ' + e.message);
      }
    });

    const resumo = lista.length ? 'Aniversariantes de hoje (' + lista.length + '):\n' + linhas.join('\n') : 'Nenhum aniversariante hoje.';
    if (cfg.EMAIL_RH && lista.length) MailApp.sendEmail(cfg.EMAIL_RH, '🎂 Aniversariantes de hoje – ' + cfg.INSTITUICAO, resumo);
    limparCartoesAntigos_(cfg);
    backupSemanal_();
    return { resumo: resumo, linhas: linhas, total: lista.length };
  } finally {
    lock.releaseLock();
  }
}

function limparCartoesAntigos_(cfg) {
  try {
    const limite = Date.now() - 60 * 86400000;
    const it = DriveApp.getFolderById(cfg.PASTA_CARTOES_ID).getFiles();
    while (it.hasNext()) { const f = it.next(); if (f.getDateCreated().getTime() < limite) f.setTrashed(true); }
  } catch (e) { }
}

function temGatilho_() {
  return ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'enviarAniversariantesDoDia');
}

function configurarGatilho_(ativar) {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'enviarAniversariantesDoDia')
    .forEach(t => ScriptApp.deleteTrigger(t));
  if (ativar) {
    const h = Math.min(23, Math.max(0, parseInt(getConfig_().HORA_ENVIO, 10) || 8));
    ScriptApp.newTrigger('enviarAniversariantesDoDia').timeBased().everyDays(1).atHour(h).nearMinute(0).create();
  }
  setConfig_('ENVIO_AUTOMATICO', ativar ? 'SIM' : 'NAO');
}

/* ============================================================
 *  API DO APP (chamada pelo navegador)
 * ============================================================ */

/** Público: o que a tela inicial precisa saber (sem dados sensíveis). */
function api_estado() {
  const s = ss_();
  const temCfg = !!s.getSheetByName(ABA.CFG);
  const temUsuarios = temCfg && !!s.getSheetByName(ABA.USR) && lerUsuarios_().length > 0;
  const cfg = temCfg ? getConfig_() : {};
  const logo = temCfg ? obterBlob_(cfg.LOGO_ID) : null;
  const out = {
    versao: VERSAO,
    temUsuarios: temUsuarios,
    empresa: {
      nome: cfg.INSTITUICAO || '', cidade: cfg.EMPRESA_CIDADE || '',
      corPrimaria: cfg.COR_PRIMARIA || '#0E2A5A', corDestaque: cfg.COR_DESTAQUE || '#F4C542',
      logo: logo ? paraDataUrl_(logo) : ''
    }
  };
  if (!temUsuarios && temCfg) {
    out.preencher = {};
    CHAVES_EMPRESA.forEach(k => out.preencher[k] = cfg[k] || '');
  }
  return out;
}

/** Público, mas só funciona enquanto não existe nenhum usuário. */
function api_primeiroAcesso(dados, logoDataUrl) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    estruturaPlanilha_();
    if (lerUsuarios_().length) throw new Error('O primeiro acesso já foi feito. Entre com usuário e senha.');
    if (!String(dados.INSTITUICAO || '').trim()) throw new Error('Informe o nome da empresa.');
    const usuario = String(dados.usuario || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) throw new Error('Usuário: 3 a 30 letras/números, sem espaços.');
    validarSenha_(dados.senha);

    CHAVES_EMPRESA.forEach(k => { if (dados[k] != null) setConfig_(k, String(dados[k]).trim()); });
    estruturaDrive_();
    let cfg = getConfig_();
    if (logoDataUrl) setConfig_('LOGO_ID', salvarImagem_(logoDataUrl, 'logo.png', cfg.PASTA_RAIZ_ID, cfg.LOGO_ID));

    const sh = ss_().getSheetByName(ABA.USR);
    const salt = Utilities.getUuid();
    sh.appendRow([usuario, String(dados.nome || usuario).trim(), 'ADMIN', 'SIM', hashSenha_(dados.senha, salt), salt, new Date(), new Date()]);
    const u = lerUsuarios_().find(x => x.usuario === usuario);
    return { token: criarSessao_(u), usuario: publicoUsuario_(u) };
  } finally {
    lock.releaseLock();
  }
}

function api_login(usuario, senha) {
  usuario = String(usuario || '').trim().toLowerCase();
  const cache = CacheService.getScriptCache();
  const kf = 'f_' + usuario;
  const falhas = +(cache.get(kf) || 0);
  if (falhas >= 5) throw new Error('Muitas tentativas erradas. Aguarde 15 minutos.');
  const u = lerUsuarios_().find(x => x.usuario === usuario);
  if (!u || !u.ativo || hashSenha_(String(senha || ''), u.salt) !== u.hash) {
    cache.put(kf, String(falhas + 1), 900);
    throw new Error('Usuário ou senha incorretos.');
  }
  cache.remove(kf);
  ss_().getSheetByName(ABA.USR).getRange(u.linha, 8).setValue(new Date());
  return { token: criarSessao_(u), usuario: publicoUsuario_(u) };
}

function api_logout(token) {
  if (token) CacheService.getScriptCache().remove('s_' + token);
  return { ok: true };
}

function api_eu(token) { return publicoUsuario_(auth_(token)); }

function api_trocarSenha(token, atual, nova) {
  const u = auth_(token);
  if (hashSenha_(String(atual || ''), u.salt) !== u.hash) throw new Error('Senha atual incorreta.');
  gravarSenha_(u, nova);
  return { ok: true };
}

function api_listarUsuarios(token) {
  const eu = auth_(token, true);
  return lerUsuarios_().map(u => ({ usuario: u.usuario, nome: u.nome, perfil: u.perfil, ativo: u.ativo, ultimo: u.ultimo, eu: u.usuario === eu.usuario }));
}

/** Garante que sempre sobre pelo menos um administrador ativo. */
function sobraAdmin_(lista, usuarioAlterado, novoPerfil, novoAtivo, excluir) {
  return lista.some(x => {
    if (x.usuario === usuarioAlterado) return !excluir && novoPerfil === 'ADMIN' && novoAtivo;
    return x.perfil === 'ADMIN' && x.ativo;
  });
}

/** Cria ou altera um usuário. d.editando = true para alterar. Senha em branco = mantém. */
function api_salvarUsuario(token, d) {
  const eu = auth_(token, true);
  const usuario = String(d.usuario || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) throw new Error('Login inválido: use de 3 a 30 letras minúsculas, números, ponto, traço ou sublinhado, sem espaços.');
  const perfil = d.perfil === 'ADMIN' ? 'ADMIN' : 'OPERADOR';
  const ativo = d.ativo !== false;
  const nome = String(d.nome || '').trim() || usuario;
  const lista = lerUsuarios_();
  const u = lista.find(x => x.usuario === usuario);
  const sh = ss_().getSheetByName(ABA.USR);

  if (u && !d.editando) throw new Error('Já existe um usuário com o login "' + usuario + '". Escolha outro.');
  if (!u && d.editando) throw new Error('Usuário não encontrado. Atualize a tela.');
  if (u) {
    if (u.usuario === eu.usuario && (perfil !== 'ADMIN' || !ativo)) throw new Error('Você não pode tirar o seu próprio acesso de administrador nem se desativar.');
    if (!sobraAdmin_(lista, u.usuario, perfil, ativo, false)) throw new Error('É preciso ter pelo menos um administrador ativo.');
    sh.getRange(u.linha, 2, 1, 3).setValues([[nome, perfil, ativo ? 'SIM' : 'NAO']]);
    if (d.senha) gravarSenha_(u, d.senha);
    return { ok: true, acao: 'alterado' };
  }
  validarSenha_(d.senha);
  const salt = Utilities.getUuid();
  sh.appendRow([usuario, nome, perfil, ativo ? 'SIM' : 'NAO', hashSenha_(d.senha, salt), salt, new Date(), '']);
  return { ok: true, acao: 'criado' };
}

/** Define uma nova senha para outro usuário (o administrador repassa a senha à pessoa). */
function api_redefinirSenha(token, usuario, senha) {
  auth_(token, true);
  const u = lerUsuarios_().find(x => x.usuario === usuario);
  if (!u) throw new Error('Usuário não encontrado.');
  gravarSenha_(u, senha);
  CacheService.getScriptCache().remove('f_' + usuario); // desbloqueia se estava bloqueado por tentativas
  return { ok: true };
}

function api_alternarUsuario(token, usuario, ativo) {
  const eu = auth_(token, true);
  const lista = lerUsuarios_();
  const u = lista.find(x => x.usuario === usuario);
  if (!u) throw new Error('Usuário não encontrado.');
  if (u.usuario === eu.usuario && !ativo) throw new Error('Você não pode desativar o próprio usuário.');
  if (!sobraAdmin_(lista, u.usuario, u.perfil, !!ativo, false)) throw new Error('É preciso ter pelo menos um administrador ativo.');
  ss_().getSheetByName(ABA.USR).getRange(u.linha, 4).setValue(ativo ? 'SIM' : 'NAO');
  return { ok: true };
}

function api_excluirUsuario(token, usuario) {
  const eu = auth_(token, true);
  if (usuario === eu.usuario) throw new Error('Você não pode excluir o próprio usuário.');
  const lista = lerUsuarios_();
  const u = lista.find(x => x.usuario === usuario);
  if (!u) throw new Error('Usuário não encontrado.');
  if (!sobraAdmin_(lista, u.usuario, u.perfil, u.ativo, true)) throw new Error('É preciso ter pelo menos um administrador ativo.');
  ss_().getSheetByName(ABA.USR).deleteRow(u.linha);
  return { ok: true };
}

/* ---------- Hoje / cartões / envios ---------- */

function api_inicio(token) {
  const eu = auth_(token);
  atualizarSeNecessario_();
  backupSemanal_();
  const cfg = getConfig_();
  const log = logHoje_();
  const modelos = lerMensagens_();
  const hoje = [], proximos = [];
  lerFuncionarios_().filter(f => f.ativo).forEach(f => {
    const d = diasAte_(f);
    if (d === null) return;
    if (d === 0) hoje.push(Object.assign(resumo_(f), {
      msgPessoal: montarMensagem_(f, 'PESSOAL', cfg, modelos),
      msgGrupo: montarMensagem_(f, 'GRUPO', cfg, modelos),
      enviados: log[f.id] || {}
    }));
    else if (d <= 31) proximos.push(Object.assign(resumo_(f), { dias: d }));
  });
  proximos.sort((a, b) => a.dias - b.dias);
  return {
    usuario: publicoUsuario_(eu),
    dataHoje: dataExtenso_(),
    apiAtiva: apiAtiva_(cfg),
    autoAtivo: cfg.ENVIO_AUTOMATICO === 'SIM' && temGatilho_(),
    horaEnvio: cfg.HORA_ENVIO,
    grupo: { nome: cfg.GRUPO_NOME, temId: !!cfg.GRUPO_WHATSAPP_ID, link: cfg.GRUPO_LINK },
    hoje: hoje, proximos: proximos
  };
}

function api_cartao(token, id, forcar) {
  auth_(token);
  const arq = gerarCartao_(buscarFunc_(id), getConfig_(), !!forcar);
  return { dataUrl: paraDataUrl_(arq.getBlob()), nome: arq.getName() };
}

function api_enviar(token, id, canal, mensagem) {
  auth_(token);
  const cfg = getConfig_();
  if (!apiAtiva_(cfg)) throw new Error('Configure a API do WhatsApp em Ajustes para enviar com um clique.');
  const f = buscarFunc_(id);
  const img = gerarCartao_(f, cfg, false).getBlob();
  enviarCanal_(f, canal, mensagem || montarMensagem_(f, canal === 'GRUPO' ? 'GRUPO' : 'PESSOAL', cfg), img, cfg);
  return { ok: true };
}

function api_registrarManual(token, id, canal) {
  auth_(token);
  registrar_(buscarFunc_(id), canal, '', 'MANUAL', 'Enviado pelo app (manual)');
  return { ok: true };
}

function api_enviarTodosAgora(token) {
  auth_(token);
  return processarDia_(true);
}

/* ---------- Colaboradores ---------- */

function api_listarFuncionarios(token) {
  auth_(token);
  return lerFuncionarios_().map(f => Object.assign(resumo_(f), { dias: diasAte_(f) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function api_foto(token, id) {
  auth_(token);
  const b = obterBlob_(buscarFunc_(id).fotoId);
  return b ? paraDataUrl_(b) : null;
}

function api_salvarFuncionario(token, d, fotoDataUrl, fotoMini, removerFoto) {
  auth_(token);
  if (!d.nome || !String(d.nome).trim()) throw new Error('Informe o nome.');
  if (!d.nascimento) throw new Error('Informe a data de nascimento.');
  const cfg = getConfig_();
  const sh = ss_().getSheetByName(ABA.FUNC);
  const atual = d.id ? lerFuncionarios_().find(f => f.id === d.id) : null;
  const id = atual ? atual.id : 'F' + Date.now().toString(36);
  let fotoId = atual ? atual.fotoId : '';
  let mini = atual ? atual.fotoMini : '';

  if (removerFoto && fotoId) { try { DriveApp.getFileById(fotoId).setTrashed(true); } catch (e) { } fotoId = ''; mini = ''; }
  if (fotoDataUrl) { fotoId = salvarImagem_(fotoDataUrl, 'foto_' + id + '.jpg', cfg.PASTA_FOTOS_ID, fotoId); mini = fotoMini || ''; }

  const p = String(d.nascimento).split('-').map(Number);
  const linha = [id, String(d.nome).trim(), String(d.apelido || '').trim(), new Date(p[0], p[1] - 1, p[2]),
    String(d.cargo || '').trim(), String(d.setor || '').trim(), String(d.whatsapp || '').trim(),
    String(d.instagram || '').trim(), String(d.facebook || '').trim(), fotoId,
    String(d.msgCustom || '').trim(), d.ativo === false ? 'NAO' : 'SIM', mini,
    normalizarSexo_(d.sexo), NOMES_MODELOS[d.modelo] ? d.modelo : '',
    normalizarAut_(d.autImagem), normalizarAut_(d.autDivulga), d.autData ? (q => new Date(q[0], q[1] - 1, q[2]))(String(d.autData).split('-').map(Number)) : '',
    atual ? atual.termoId || '' : ''];

  const nLinha = atual ? atual.linha : sh.getLastRow() + 1;
  sh.getRange(nLinha, 7).setNumberFormat('@');
  sh.getRange(nLinha, 1, 1, linha.length).setValues([linha]);
  return { ok: true, id: id };
}

/** Usado pela importação de fotos em lote. */
function api_salvarFoto(token, id, fotoDataUrl, fotoMini) {
  auth_(token);
  const cfg = getConfig_();
  const f = buscarFunc_(id);
  const novo = salvarImagem_(fotoDataUrl, 'foto_' + id + '.jpg', cfg.PASTA_FOTOS_ID, f.fotoId);
  ss_().getSheetByName(ABA.FUNC).getRange(f.linha, 10).setValue(novo);
  ss_().getSheetByName(ABA.FUNC).getRange(f.linha, 13).setValue(fotoMini || '');
  return { ok: true };
}

function api_alternarAtivo(token, id, ativo) {
  auth_(token);
  const f = buscarFunc_(id);
  ss_().getSheetByName(ABA.FUNC).getRange(f.linha, 12).setValue(ativo ? 'SIM' : 'NAO');
  return { ok: true, ativo: !!ativo };
}

/** Define o sexo (F/M) direto da tela Hoje. */
function api_definirSexo(token, id, sexo) {
  auth_(token);
  const f = buscarFunc_(id);
  ss_().getSheetByName(ABA.FUNC).getRange(f.linha, 14).setValue(normalizarSexo_(sexo));
  return { ok: true };
}

/** Dados da empresa para o termo de autorização de imagem (PDF gerado no navegador). */
function dadosTermo_(cfg, logo) {
  const redes = [];
  if (cfg.EMPRESA_INSTAGRAM) redes.push('Instagram ' + (/^@/.test(cfg.EMPRESA_INSTAGRAM) ? '' : '@') + String(cfg.EMPRESA_INSTAGRAM).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/$/, ''));
  if (cfg.EMPRESA_FACEBOOK) redes.push('Facebook');
  if (cfg.EMPRESA_TIKTOK) redes.push('TikTok');
  if (cfg.EMPRESA_SITE) redes.push('site ' + String(cfg.EMPRESA_SITE).replace(/^https?:\/\//i, '').replace(/\/$/, ''));
  return {
    nome: cfg.INSTITUICAO || '', cnpj: cfg.EMPRESA_CNPJ || '', endereco: cfg.EMPRESA_ENDERECO || '',
    cidade: cfg.EMPRESA_CIDADE || '', email: cfg.EMPRESA_EMAIL || '', telefone: cfg.EMPRESA_TELEFONE || '',
    redes: redes, temGrupo: !!(cfg.GRUPO_WHATSAPP_ID || cfg.GRUPO_LINK || cfg.GRUPO_NOME), logo: logo || ''
  };
}
function api_dadosTermo(token) {
  auth_(token);
  const cfg = getConfig_();
  const logo = obterBlob_(cfg.LOGO_ID);
  return dadosTermo_(cfg, logo ? paraDataUrl_(logo) : '');
}

/** Guarda o termo assinado digitalmente (PDF) na pasta "Termos assinados" e registra a escolha no cadastro. */
function pastaTermos_(cfg) {
  if (cfg.PASTA_TERMOS_ID && existe_(cfg.PASTA_TERMOS_ID)) return cfg.PASTA_TERMOS_ID;
  const raiz = cfg.PASTA_RAIZ_ID ? DriveApp.getFolderById(cfg.PASTA_RAIZ_ID) : DriveApp.getRootFolder();
  const id = raiz.createFolder('Termos assinados').getId();
  setConfig_('PASTA_TERMOS_ID', id);
  return id;
}
function api_salvarTermoAssinado(token, id, pdfDataUrl, imagem, divulga) {
  auth_(token);
  const m = /^data:application\/pdf;base64,(.+)$/.exec(String(pdfDataUrl || ''));
  if (!m) throw new Error('PDF do termo inválido.');
  const f = buscarFunc_(id);
  const cfg = getConfig_();
  const nome = 'Termo assinado - ' + f.nome + ' - ' + Utilities.formatDate(new Date(), tz_(), 'dd-MM-yyyy HH.mm') + '.pdf';
  const arq = DriveApp.getFolderById(pastaTermos_(cfg)).createFile(Utilities.newBlob(Utilities.base64Decode(m[1]), 'application/pdf', nome));
  ss_().getSheetByName(ABA.FUNC).getRange(f.linha, 16, 1, 4).setValues([[normalizarAut_(imagem), normalizarAut_(divulga), new Date(), arq.getId()]]);
  return { ok: true, termoId: arq.getId() };
}
function api_termoAssinado(token, id) {
  auth_(token);
  const b = obterBlob_(buscarFunc_(id).termoId);
  if (!b) throw new Error('Termo assinado não encontrado no Drive.');
  return paraDataUrl_(b);
}

function api_excluirFuncionario(token, id) {
  auth_(token);
  const f = buscarFunc_(id);
  ss_().getSheetByName(ABA.FUNC).deleteRow(f.linha);
  return { ok: true };
}

function api_historico(token) {
  auth_(token);
  const sh = ss_().getSheetByName(ABA.LOG);
  const n = sh.getLastRow();
  if (n < 2) return [];
  const ini = Math.max(2, n - 149);
  return sh.getRange(ini, 1, n - ini + 1, CAB_LOG.length).getValues().reverse().map(r => ({
    data: r[0] instanceof Date ? Utilities.formatDate(r[0], tz_(), 'dd/MM/yyyy HH:mm') : String(r[0]),
    nome: r[2], canal: r[3], status: r[5], detalhe: r[6], usuario: r[7]
  }));
}

/* ---------- Ajustes (somente ADMIN) ---------- */

function api_getAjustes(token) {
  auth_(token, true);
  const cfg = getConfig_();
  const config = {};
  CONFIG_PADRAO.forEach(r => {
    const k = r[0];
    if (CHAVES_INTERNAS.includes(k)) return;
    config[k] = SENSIVEIS.includes(k) ? { valor: '', temValor: !!cfg[k] } : { valor: cfg[k] || '' };
  });
  const logo = obterBlob_(cfg.LOGO_ID);
  return {
    config: config,
    logo: logo ? paraDataUrl_(logo) : '',
    mensagens: lerMensagens_(),
    modelosUrl: cfg.PASTA_MODELOS_ID ? 'https://drive.google.com/drive/folders/' + cfg.PASTA_MODELOS_ID : '',
    pastaUrl: cfg.PASTA_RAIZ_ID ? 'https://drive.google.com/drive/folders/' + cfg.PASTA_RAIZ_ID : '',
    backupsUrl: cfg.PASTA_BACKUPS_ID ? 'https://drive.google.com/drive/folders/' + cfg.PASTA_BACKUPS_ID : '',
    backupUltimo: cfg.BACKUP_ULTIMO ? Utilities.formatDate(new Date(Number(cfg.BACKUP_ULTIMO)), tz_(), 'dd/MM/yyyy HH:mm') : '',
    contaDados: Session.getEffectiveUser().getEmail(),
    planilhaUrl: ss_().getUrl(),
    autoAtivo: cfg.ENVIO_AUTOMATICO === 'SIM' && temGatilho_()
  };
}

function api_salvarAjustes(token, valores) {
  auth_(token, true);
  const permitidas = CONFIG_PADRAO.map(r => r[0]).filter(k => !CHAVES_INTERNAS.includes(k));
  const horaAntes = getConfig_().HORA_ENVIO;
  Object.keys(valores || {}).forEach(k => {
    if (!permitidas.includes(k)) return;
    let v = String(valores[k] == null ? '' : valores[k]).trim();
    if (SENSIVEIS.includes(k) && v === '') return;   // em branco = manter
    if (SENSIVEIS.includes(k) && v === '-') v = '';   // "-" = apagar
    if (/^COR_/.test(k) && !/^#[0-9a-f]{6}$/i.test(v)) return;
    if (k === 'CARTAO_FOTO_FUNDO') v = String(Math.max(0, Math.min(30, parseInt(v, 10) || 0)));
    if (k === 'CARTAO_MODELO' && !NOMES_MODELOS[v]) return;
    setConfig_(k, v);
  });
  const cfg = getConfig_();
  if (cfg.ENVIO_AUTOMATICO === 'SIM' && cfg.HORA_ENVIO !== horaAntes) configurarGatilho_(true);
  return { ok: true };
}

function api_salvarLogo(token, logoDataUrl, remover) {
  auth_(token, true);
  const cfg = getConfig_();
  if (remover) {
    if (cfg.LOGO_ID) { try { DriveApp.getFileById(cfg.LOGO_ID).setTrashed(true); } catch (e) { } }
    setConfig_('LOGO_ID', '');
    return { logo: '' };
  }
  setConfig_('LOGO_ID', salvarImagem_(logoDataUrl, 'logo.png', cfg.PASTA_RAIZ_ID, cfg.LOGO_ID));
  return { logo: logoDataUrl };
}

function api_salvarMensagens(token, msgs) {
  auth_(token, true);
  const linhas = [];
  ['PESSOAL', 'GRUPO'].forEach(t => (msgs[t] || []).forEach(txt => {
    if (String(txt).trim()) linhas.push([t, String(txt).trim()]);
  }));
  if (!linhas.some(l => l[0] === 'PESSOAL')) throw new Error('Mantenha ao menos uma mensagem pessoal.');
  const sh = ss_().getSheetByName(ABA.MSG);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();
  sh.getRange(2, 1, linhas.length, 2).setValues(linhas);
  return { ok: true };
}

function api_automatico(token, ativar) {
  auth_(token, true);
  if (ativar && !apiAtiva_(getConfig_())) throw new Error('Configure e teste a API do WhatsApp antes de ativar o envio automático.');
  configurarGatilho_(!!ativar);
  return { ativo: !!ativar };
}

function api_listarGrupos(token) {
  auth_(token, true);
  const cfg = getConfig_();
  if (cfg.API_PROVEDOR === 'EVOLUTION') {
    const base = cfg.API_URL.replace(/\/+$/, '');
    const arr = get_(base + '/group/fetchAllGroups/' + encodeURIComponent(cfg.API_INSTANCIA) + '?getParticipants=false', { apikey: cfg.API_TOKEN });
    return (arr || []).map(g => ({ id: g.id, nome: g.subject || g.id }));
  }
  if (cfg.API_PROVEDOR === 'ZAPI') {
    const base = 'https://api.z-api.io/instances/' + cfg.API_INSTANCIA + '/token/' + cfg.API_TOKEN;
    const arr = get_(base + '/groups?page=1&pageSize=200', cfg.API_CLIENT_TOKEN ? { 'Client-Token': cfg.API_CLIENT_TOKEN } : {});
    return (arr || []).map(g => ({ id: g.phone, nome: g.name || g.phone }));
  }
  throw new Error('Escolha e salve o provedor da API primeiro.');
}

function api_testarEnvio(token, numero) {
  auth_(token, true);
  const cfg = getConfig_();
  if (!apiAtiva_(cfg)) throw new Error('Preencha e salve os dados da API primeiro.');
  const destino = normalizarFone_(numero);
  if (!destino) throw new Error('Número inválido. Use DDD + número.');
  enviarWhats_(cfg, destino, '✅ Teste do sistema de aniversários – ' + cfg.INSTITUICAO + '. Está funcionando!', null);
  return { ok: true };
}

/** Cópia de segurança imediata (botão em Ajustes → Empresa). */
function api_backupAgora(token) {
  auth_(token, true);
  const c = fazerBackupPlanilha_(true);
  return { nome: c.getName(), pastaUrl: 'https://drive.google.com/drive/folders/' + getConfig_().PASTA_BACKUPS_ID };
}

/** Lista as cópias de segurança para restaurar pelo app (sem abrir o Drive). */
function api_listarCopias(token) {
  auth_(token, true);
  const cfg = getConfig_();
  if (!existe_(cfg.PASTA_BACKUPS_ID)) return [];
  const l = [];
  const it = DriveApp.getFolderById(cfg.PASTA_BACKUPS_ID).getFilesByType(MimeType.GOOGLE_SHEETS);
  while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) l.push({ id: f.getId(), nome: f.getName(), t: f.getDateCreated().getTime() }); }
  return l.sort((a, b) => b.t - a.t).map(x => ({ id: x.id, nome: x.nome, quando: Utilities.formatDate(new Date(x.t), tz_(), "dd/MM/yyyy 'às' HH:mm") }));
}

/** Restaura uma cópia da pasta de cópias de segurança (antes guarda o estado atual). */
function api_restaurarCopia(token, id) {
  auth_(token, true);
  if (!api_listarCopias(token).some(c => c.id === id)) throw new Error('Cópia não encontrada na pasta de cópias de segurança.');
  const r = importarDeOutraPlanilha_(id);
  return { resumo: 'Cópia restaurada. ' + String((r && r.resumo) || '').replace(/\n+/g, ' ').replace('A planilha antiga não foi alterada.', '') };
}

/** Força recriar os modelos (ex.: depois de trocar o logo ou se algum modelo foi apagado). */
function api_recriarModelo(token) {
  auth_(token, true);
  recriarModelo_();
  return { ok: true };
}

/** Gera um cartão de exemplo com o modelo e o sexo escolhidos (usa um colaborador real, se houver). */
function api_cartaoTeste(token, num, sexo) {
  auth_(token, true);
  const cfg = getConfig_();
  sexo = sexo === 'F' || sexo === 'M' ? sexo : 'N';
  const todos = lerFuncionarios_().filter(f => f.ativo);
  let f = todos.find(x => x.sexo === sexo && x.fotoId) || todos.find(x => x.fotoId) || todos[0];
  f = Object.assign({}, f || { id: 'TESTE', nome: sexo === 'F' ? 'Maria da Silva' : 'João da Silva', apelido: '', cargo: 'Cargo do colaborador', setor: '', fotoId: '' },
    { sexo: sexo, modelo: NOMES_MODELOS[num] ? num : '' });
  const arq = gerarCartao_(f, cfg, true, '_teste');
  return { dataUrl: paraDataUrl_(arq.getBlob()), nome: arq.getName(), usou: f.nome };
}
