/**
 * ============================================================
 *  ANIVERSARIANTES – mensagens de aniversário para empresas
 *  Google Sheets + Apps Script (Web App)  •  versão 2.2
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
 * ============================================================
 */

const VERSAO = '2.2';
const ABA = { FUNC: 'Funcionarios', CFG: 'Config', MSG: 'Mensagens', LOG: 'Log', USR: 'Usuarios' };
const CAB_FUNC = ['ID', 'Nome', 'Apelido', 'Nascimento', 'Cargo', 'Setor', 'WhatsApp',
  'Instagram', 'Facebook', 'FotoID', 'MensagemPersonalizada', 'Ativo', 'FotoMini'];
const CAB_LOG = ['DataHora', 'FuncionarioID', 'Nome', 'Canal', 'Destino', 'Status', 'Detalhe', 'Usuario'];
const CAB_USR = ['Usuario', 'Nome', 'Perfil', 'Ativo', 'Hash', 'Salt', 'CriadoEm', 'UltimoAcesso'];
const SENSIVEIS = ['API_TOKEN', 'API_CLIENT_TOKEN'];
const CHAVES_EMPRESA = ['INSTITUICAO', 'EMPRESA_CNPJ', 'EMPRESA_ENDERECO', 'EMPRESA_CIDADE', 'EMPRESA_TELEFONE',
  'EMPRESA_EMAIL', 'EMPRESA_SITE', 'EMPRESA_INSTAGRAM', 'COR_PRIMARIA', 'COR_DESTAQUE'];
const CHAVES_INTERNAS = ['VERSAO_ESTRUTURA', 'MODELO_SLIDES_ID', 'PASTA_RAIZ_ID', 'PASTA_FOTOS_ID', 'PASTA_CARTOES_ID', 'LOGO_ID', 'PLANILHA_ID', 'ENVIO_AUTOMATICO'];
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
  ['COR_PRIMARIA', '#0E2A5A', 'Cor principal (fundo do cartão e do app)'],
  ['COR_DESTAQUE', '#F4C542', 'Cor de destaque (títulos e detalhes)'],
  ['FRASE_CARTAO', 'Que seu novo ciclo seja repleto de saúde, paz e muitas conquistas!', 'Frase curta impressa no cartão'],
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
  ['MODELO_SLIDES_ID', '', '(automático) modelo do cartão'],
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
    ['MODELO_SLIDES_ID', 'PASTA_RAIZ_ID', 'PASTA_FOTOS_ID', 'PASTA_CARTOES_ID', 'LOGO_ID'].forEach(k => setConfig_(k, ''));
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
  if (!existe_(cfg.MODELO_SLIDES_ID)) setConfig_('MODELO_SLIDES_ID', criarModeloCartao_(raiz, cfg));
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
    'Cargo (ex.: Assessor Parlamentar).',
    'Setor / departamento.',
    'WhatsApp com DDD (ex.: 69 99999-1234). Necessário para enviar no WhatsApp.',
    'Usuário do Instagram (ex.: @maria.silva). Opcional.',
    'Usuário ou link do perfil do Facebook. Opcional.',
    'Preenchido pelo app ao enviar a foto. Também aceita o link de uma imagem do Google Drive.',
    'Opcional: mensagem só para esta pessoa (substitui a mensagem padrão).',
    'SIM = recebe mensagens / NAO = desativado (ex.: saiu da empresa).',
    'Miniatura da foto (uso interno do app).'
  ];
  f.getRange(1, 1, 1, notas.length).setNotes([notas]);
  const larguras = [90, 260, 120, 110, 170, 150, 140, 140, 140, 110, 260, 70, 60];
  larguras.forEach((w, i) => f.setColumnWidth(i + 1, w));
  f.getRange(2, 1, f.getMaxRows() - 1, 1).setFontColor('#9AA5BC');

  const regraAtivo = SpreadsheetApp.newDataValidation().requireValueInList(['SIM', 'NAO'], true)
    .setAllowInvalid(false).setHelpText('Escolha SIM ou NAO').build();
  f.getRange(2, 12, f.getMaxRows() - 1, 1).setDataValidation(regraAtivo);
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
      fotoMini: /^data:image\//.test(String(r[12])) ? String(r[12]) : ''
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
  return p;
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
    msgCustom: f.msgCustom, ativo: f.ativo, pendencias: pendencias_(f)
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
    '{cidade}': cfg.EMPRESA_CIDADE, '{data}': f.diaMes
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

/* ======================= CARTÃO (Google Slides) ======================= */

function criarModeloCartao_(pasta, cfg) {
  const W = 540, H = 675; // 4:5 (ideal para WhatsApp e Instagram)
  const P = cfg.COR_PRIMARIA, D = cfg.COR_DESTAQUE;
  const escuro = luminancia_(P) < 0.6;
  const texto = escuro ? '#FFFFFF' : '#1B2333';
  const texto2 = escuro ? misturar_(P, '#FFFFFF', 0.75) : misturar_(P, '#000000', 0.6);
  const claro = misturar_(P, escuro ? '#FFFFFF' : '#000000', 0.18);
  const rodape = misturar_(P, '#000000', 0.35);

  const p = Slides.Presentations.create({
    title: 'Modelo – Cartão de Aniversário – ' + (cfg.INSTITUICAO || 'Empresa'),
    pageSize: { width: { magnitude: W, unit: 'PT' }, height: { magnitude: H, unit: 'PT' } }
  });
  const id = p.presentationId;
  const pres = SlidesApp.openById(id);
  const slide = pres.getSlides()[0] || pres.appendSlide(SlidesApp.PredefinedLayout.BLANK);
  slide.getPageElements().forEach(e => e.remove());
  slide.getBackground().setSolidFill(P);

  const circ = (x, y, s, cor, a) => {
    const c = slide.insertShape(SlidesApp.ShapeType.ELLIPSE, x, y, s, s);
    c.getFill().setSolidFill(cor, a); c.getBorder().setTransparent();
  };
  circ(-120, -120, 320, claro, 0.6);
  circ(380, -80, 260, D, 0.18);
  circ(-90, 500, 240, D, 0.14);
  circ(400, 470, 300, claro, 0.55);

  const cores = [D, '#FF6B6B', '#4ECDC4', '#FFFFFF', '#A78BFA'];
  let seed = 7;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let i = 0; i < 36; i++) {
    const x = i % 2 ? rnd() * 105 : 432 + rnd() * 95;
    const y = 15 + rnd() * 570;
    const t = 4 + rnd() * 8;
    const ret = i % 3 === 0;
    const c = slide.insertShape(ret ? SlidesApp.ShapeType.RECTANGLE : SlidesApp.ShapeType.ELLIPSE, x, y, t, ret ? t * 0.5 : t);
    c.getFill().setSolidFill(cores[i % cores.length], 0.85); c.getBorder().setTransparent();
    if (ret) c.setRotation(rnd() * 90);
  }

  caixa_(slide, 'Feliz Aniversário!', 20, 26, 500, 74, { font: 'Great Vibes', size: 48, cor: D });

  const moldura = slide.insertShape(SlidesApp.ShapeType.ROUND_RECTANGLE, 122, 108, 296, 296);
  moldura.getFill().setSolidFill('#FFFFFF'); moldura.getBorder().setTransparent();

  const foto = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 132, 118, 276, 276);
  foto.getFill().setSolidFill(misturar_(P, '#FFFFFF', 0.85)); foto.getBorder().setTransparent();
  foto.setTitle('FOTO');
  foto.setDescription('Não apague: a foto do aniversariante entra aqui.');
  foto.getText().setText('FOTO');
  foto.getText().getTextStyle().setFontFamily('Montserrat').setFontSize(28).setForegroundColor(P).setBold(true);
  foto.getText().getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);
  foto.setContentAlignment(SlidesApp.ContentAlignment.MIDDLE);

  caixa_(slide, '{{NOME}}', 20, 416, 500, 54, { size: 26, bold: true, cor: texto });
  caixa_(slide, '{{CARGO}}', 20, 468, 500, 26, { size: 13, cor: D, bold: true });
  const linha = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 245, 500, 50, 3);
  linha.getFill().setSolidFill(D); linha.getBorder().setTransparent();
  caixa_(slide, '{{FRASE}}', 50, 508, 440, 84, { size: 14, italic: true, cor: texto });

  const rod = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 0, 600, W, 75);
  rod.getFill().setSolidFill(rodape); rod.getBorder().setTransparent();

  // Logo / brasão: selo branco à esquerda do rodapé
  const selo = slide.insertShape(SlidesApp.ShapeType.ROUND_RECTANGLE, 16, 607, 62, 62);
  selo.getFill().setSolidFill('#FFFFFF'); selo.getBorder().setTransparent();
  selo.setTitle('LOGO_FUNDO');
  const logo = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 20, 611, 54, 54);
  logo.getFill().setSolidFill('#FFFFFF'); logo.getBorder().setTransparent();
  logo.setTitle('LOGO');
  logo.setDescription('Não apague: o logo/brasão da empresa entra aqui.');

  caixa_(slide, '{{INSTITUICAO}}', 86, 610, 368, 30, { size: 13, bold: true, cor: '#FFFFFF' });
  caixa_(slide, '{{DATA}}', 86, 638, 368, 24, { size: 10.5, cor: misturar_(rodape, '#FFFFFF', 0.75) });

  pres.saveAndClose();
  DriveApp.getFileById(id).moveTo(pasta);
  return id;
}

function caixa_(slide, txt, x, y, w, h, o) {
  const tb = slide.insertTextBox(txt, x, y, w, h);
  const t = tb.getText();
  t.getTextStyle().setFontFamily(o.font || 'Montserrat').setFontSize(o.size || 14)
    .setForegroundColor(o.cor || '#FFFFFF').setBold(!!o.bold).setItalic(!!o.italic);
  t.getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);
  tb.setContentAlignment(SlidesApp.ContentAlignment.MIDDLE);
  return tb;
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

/** Gera (ou reaproveita) o cartão JPG do dia. Retorna o arquivo do Drive. */
function gerarCartao_(f, cfg, forcar) {
  const nomeArq = 'cartao_' + hojePartes_().map(pad_).join('') + '_' + f.id + '.jpg';
  const pasta = DriveApp.getFolderById(cfg.PASTA_CARTOES_ID);
  const it = pasta.getFilesByName(nomeArq);
  if (it.hasNext()) {
    const ex = it.next();
    if (!forcar) return ex;
    ex.setTrashed(true);
  }
  const copia = DriveApp.getFileById(cfg.MODELO_SLIDES_ID).makeCopy('tmp_' + nomeArq, pasta);
  try {
    const pres = SlidesApp.openById(copia.getId());
    const slide = pres.getSlides()[0];
    const slideId = slide.getObjectId();
    const trocas = {
      '{{NOME}}': nomeCartao_(f), '{{CARGO}}': f.cargo || f.setor || '',
      '{{FRASE}}': cfg.FRASE_CARTAO || '', '{{INSTITUICAO}}': cfg.INSTITUICAO || '',
      '{{DATA}}': (cfg.EMPRESA_CIDADE ? cfg.EMPRESA_CIDADE + ', ' : '') + dataExtenso_(),
      '{{CIDADE}}': cfg.EMPRESA_CIDADE || '', '{{SETOR}}': f.setor || '',
      '{{PRIMEIRO_NOME}}': f.apelido || f.nome.split(/\s+/)[0],
      '{{SITE}}': cfg.EMPRESA_SITE || '', '{{TELEFONE}}': cfg.EMPRESA_TELEFONE || '',
      '{{INSTAGRAM}}': cfg.EMPRESA_INSTAGRAM || ''
    };
    Object.keys(trocas).forEach(k => pres.replaceAllText(k, trocas[k]));

    const porTitulo = t => slide.getPageElements().filter(e => e.getTitle && e.getTitle() === t);

    porTitulo('FOTO').forEach(ph => {
      const foto = obterBlob_(f.fotoId);
      if (foto) ph.asShape().replaceWithImage(foto, true);
      else {
        const ini = f.nome.split(/\s+/).filter(Boolean);
        const sh = ph.asShape();
        sh.getText().setText((ini[0][0] + (ini.length > 1 ? ini[ini.length - 1][0] : '')).toUpperCase());
        sh.getText().getTextStyle().setFontSize(96);
      }
    });

    const logo = obterBlob_(cfg.LOGO_ID);
    porTitulo('LOGO').forEach(ph => { if (logo) ph.asShape().replaceWithImage(logo, false); else ph.remove(); });
    if (!logo) porTitulo('LOGO_FUNDO').forEach(e => e.remove());

    pres.saveAndClose();

    const thumb = Slides.Presentations.Pages.getThumbnail(copia.getId(), slideId,
      { 'thumbnailProperties.thumbnailSize': 'LARGE' });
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
  const url = 'https://docs.google.com/presentation/d/' + getConfig_().MODELO_SLIDES_ID + '/edit';
  const html = HtmlService.createHtmlOutput('<p><a href="' + url + '" target="_blank">Abrir modelo do cartão</a></p><p style="font:12px sans-serif">Mantenha os textos {{NOME}}, {{CARGO}}, {{FRASE}}, {{INSTITUICAO}}, {{DATA}} e as caixas com texto alternativo "FOTO" e "LOGO".</p>').setWidth(380).setHeight(160);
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
        if (cfg.ENVIAR_GRUPO === 'SIM' && cfg.GRUPO_WHATSAPP_ID && !jaEnviado_(log, f.id, 'GRUPO')) {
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
    const modeloAntigo = getConfig_().MODELO_SLIDES_ID;
    estruturaDrive_();
    let cfg = getConfig_();
    if (logoDataUrl) setConfig_('LOGO_ID', salvarImagem_(logoDataUrl, 'logo.png', cfg.PASTA_RAIZ_ID, cfg.LOGO_ID));
    // Instalação vinda da versão 1: recria o modelo com logo e cores
    if (modeloAntigo && modeloAntigo === getConfig_().MODELO_SLIDES_ID) recriarModelo_();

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
  auth_(token, true);
  return lerUsuarios_().map(u => ({ usuario: u.usuario, nome: u.nome, perfil: u.perfil, ativo: u.ativo, ultimo: u.ultimo }));
}

function api_salvarUsuario(token, d) {
  const eu = auth_(token, true);
  const usuario = String(d.usuario || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) throw new Error('Usuário: 3 a 30 letras/números, sem espaços.');
  const perfil = d.perfil === 'ADMIN' ? 'ADMIN' : 'OPERADOR';
  const ativo = d.ativo !== false;
  const lista = lerUsuarios_();
  const u = lista.find(x => x.usuario === usuario);
  const sh = ss_().getSheetByName(ABA.USR);

  if (u && !d.editando) throw new Error('Já existe um usuário com esse login.');
  if (u) {
    if (u.usuario === eu.usuario && (perfil !== 'ADMIN' || !ativo)) throw new Error('Você não pode remover seu próprio acesso de administrador.');
    sh.getRange(u.linha, 2, 1, 3).setValues([[String(d.nome || usuario).trim(), perfil, ativo ? 'SIM' : 'NAO']]);
    if (d.senha) gravarSenha_(u, d.senha);
  } else {
    validarSenha_(d.senha);
    const salt = Utilities.getUuid();
    sh.appendRow([usuario, String(d.nome || usuario).trim(), perfil, ativo ? 'SIM' : 'NAO', hashSenha_(d.senha, salt), salt, new Date(), '']);
  }
  return { ok: true };
}

function api_excluirUsuario(token, usuario) {
  const eu = auth_(token, true);
  if (usuario === eu.usuario) throw new Error('Você não pode excluir o próprio usuário.');
  const u = lerUsuarios_().find(x => x.usuario === usuario);
  if (!u) throw new Error('Usuário não encontrado.');
  ss_().getSheetByName(ABA.USR).deleteRow(u.linha);
  return { ok: true };
}

/* ---------- Hoje / cartões / envios ---------- */

function api_inicio(token) {
  const eu = auth_(token);
  atualizarSeNecessario_();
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
    String(d.msgCustom || '').trim(), d.ativo === false ? 'NAO' : 'SIM', mini];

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
    modeloUrl: cfg.MODELO_SLIDES_ID ? 'https://docs.google.com/presentation/d/' + cfg.MODELO_SLIDES_ID + '/edit' : '',
    pastaUrl: cfg.PASTA_RAIZ_ID ? 'https://drive.google.com/drive/folders/' + cfg.PASTA_RAIZ_ID : '',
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
    if ((k === 'COR_PRIMARIA' || k === 'COR_DESTAQUE') && !/^#[0-9a-f]{6}$/i.test(v)) return;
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

function recriarModelo_() {
  const cfg = getConfig_();
  const raiz = DriveApp.getFolderById(cfg.PASTA_RAIZ_ID);
  if (existe_(cfg.MODELO_SLIDES_ID)) DriveApp.getFileById(cfg.MODELO_SLIDES_ID).setName('Modelo antigo – Cartão de Aniversário');
  const id = criarModeloCartao_(raiz, cfg);
  setConfig_('MODELO_SLIDES_ID', id);
  return id;
}

/** Recria o modelo do cartão com as cores atuais (o logo entra sozinho). */
function api_recriarModelo(token) {
  auth_(token, true);
  const id = recriarModelo_();
  return { url: 'https://docs.google.com/presentation/d/' + id + '/edit' };
}
