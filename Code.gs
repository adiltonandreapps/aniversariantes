/**
 * ============================================================
 *  ANIVERSARIANTES – Câmara Municipal de Presidente Médici
 *  Google Sheets + Apps Script (Web App)
 *  Desenvolvido por Adilton Andre
 * ============================================================
 *  Arquivos do projeto: Code.gs, Index.html, Estilo.html,
 *  Script.html e appsscript.json (com o serviço avançado Slides).
 *  Primeiro uso: rode a função configurarSistema() uma vez.
 * ============================================================
 */

const ABA = { FUNC: 'Funcionarios', CFG: 'Config', MSG: 'Mensagens', LOG: 'Log' };
const CAB_FUNC = ['ID', 'Nome', 'Apelido', 'Nascimento', 'Cargo', 'Setor', 'WhatsApp',
  'Instagram', 'Facebook', 'FotoID', 'MensagemPersonalizada', 'Ativo'];
const CAB_LOG = ['DataHora', 'FuncionarioID', 'Nome', 'Canal', 'Destino', 'Status', 'Detalhe'];
const SENSIVEIS = ['API_TOKEN', 'API_CLIENT_TOKEN', 'SENHA_ACESSO'];
const NOME_PASTA = 'Aniversariantes – Câmara';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const CONFIG_PADRAO = [
  ['INSTITUICAO', 'Câmara Municipal de Presidente Médici', 'Nome que aparece no cartão e nas mensagens'],
  ['SENHA_ACESSO', '', 'Senha para abrir o app (vazio = não pede senha)'],
  ['FRASE_CARTAO', 'Que seu novo ciclo seja repleto de saúde, paz e muitas conquistas!', 'Frase curta impressa no cartão'],
  ['API_PROVEDOR', 'NENHUM', 'NENHUM, EVOLUTION ou ZAPI'],
  ['API_URL', '', 'Evolution API: endereço do servidor (ex.: https://api.seudominio.com.br)'],
  ['API_INSTANCIA', '', 'Evolution: nome da instância | Z-API: ID da instância'],
  ['API_TOKEN', '', 'Evolution: apikey | Z-API: token da instância'],
  ['API_CLIENT_TOKEN', '', 'Z-API: Client-Token (token de segurança da conta), se usar'],
  ['GRUPO_WHATSAPP_ID', '', 'ID do grupo da Câmara (use "Listar grupos" no app)'],
  ['GRUPO_NOME', '', 'Nome do grupo (só para exibição)'],
  ['GRUPO_LINK', '', 'Link de convite do grupo (usado no envio manual)'],
  ['ENVIAR_PESSOAL', 'SIM', 'Envio automático no WhatsApp do aniversariante (SIM/NAO)'],
  ['ENVIAR_GRUPO', 'SIM', 'Envio automático no grupo (SIM/NAO)'],
  ['ENVIO_AUTOMATICO', 'NAO', 'Controlado pelo botão no app'],
  ['HORA_ENVIO', '8', 'Hora do envio automático (0 a 23)'],
  ['EMAIL_RH', '', 'E-mail que recebe o resumo diário (opcional)'],
  ['MODELO_SLIDES_ID', '', '(automático) Modelo do cartão no Google Slides'],
  ['PASTA_FOTOS_ID', '', '(automático)'],
  ['PASTA_CARTOES_ID', '', '(automático)']
];

const MSG_PADRAO = [
  ['PESSOAL', '🎉 Parabéns, {primeiro_nome}! 🎂\n\nHoje é um dia muito especial e toda a equipe da {instituicao} se une para celebrar a sua vida. Desejamos muita saúde, paz, alegria e muitas conquistas neste novo ciclo.\n\nObrigado por fazer parte da nossa história. Feliz aniversário! 🥳'],
  ['PESSOAL', 'Feliz aniversário, {primeiro_nome}! 🎈\n\nQue este novo ano de vida venha cheio de bênçãos, realizações e momentos felizes ao lado de quem você ama. É uma alegria ter você em nossa equipe!\n\nCom carinho,\n{instituicao} 💐'],
  ['PESSOAL', '{primeiro_nome}, hoje o dia é seu! 🎂✨\n\nReceba o nosso abraço e os votos de um aniversário maravilhoso. Que Deus abençoe sua caminhada com saúde, sabedoria e muitas alegrias.\n\nParabéns! 🎉\n{instituicao}'],
  ['GRUPO', '🎉 *Hoje é dia de festa na {instituicao}!* 🎂\n\nCelebramos o aniversário de *{nome}* ({cargo}). {primeiro_nome}, desejamos a você um novo ciclo repleto de saúde, paz e conquistas!\n\nDeixe também a sua mensagem de parabéns! 🥳👏'],
  ['GRUPO', '🎈 *Aniversariante do dia!* 🎈\n\nHoje quem completa mais um ano de vida é *{nome}*, do setor {setor}. Parabéns, {primeiro_nome}! Muitas felicidades e sucesso! 🎂🎉']
];

/* ======================= WEB APP ======================= */

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Aniversariantes – Câmara')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(nome) {
  return HtmlService.createHtmlOutputFromFile(nome).getContent();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('🎂 Aniversários')
    .addItem('1. Configurar sistema (primeiro uso)', 'configurarSistema')
    .addItem('Enviar aniversariantes de hoje agora', 'enviarAgoraMenu')
    .addItem('Abrir modelo do cartão (Slides)', 'abrirModeloMenu')
    .addToUi();
}

/* ======================= CONFIGURAÇÃO INICIAL ======================= */

function configurarSistema() {
  const s = ss_();
  s.setSpreadsheetTimeZone(Session.getScriptTimeZone());

  const f = aba_(ABA.FUNC, CAB_FUNC);
  f.getRange('G:G').setNumberFormat('@');
  f.getRange('D:D').setNumberFormat('dd/mm/yyyy');

  const c = aba_(ABA.CFG, ['Chave', 'Valor', 'Descrição']);
  const existentes = c.getLastRow() > 1 ? c.getRange(2, 1, c.getLastRow() - 1, 1).getValues().flat() : [];
  CONFIG_PADRAO.forEach(r => { if (!existentes.includes(r[0])) c.appendRow(r); });
  c.getRange('B:B').setNumberFormat('@');
  c.setColumnWidth(2, 320); c.setColumnWidth(3, 420);

  const m = aba_(ABA.MSG, ['Tipo', 'Texto']);
  if (m.getLastRow() < 2) MSG_PADRAO.forEach(r => m.appendRow(r));
  m.setColumnWidth(2, 600);

  aba_(ABA.LOG, CAB_LOG);
  CFG_CACHE = null;

  let cfg = getConfig_();
  let raiz = null;
  const pastaRaiz = () => {
    if (raiz) return raiz;
    const it = DriveApp.getFoldersByName(NOME_PASTA);
    raiz = it.hasNext() ? it.next() : DriveApp.createFolder(NOME_PASTA);
    return raiz;
  };
  if (!existe_(cfg.PASTA_FOTOS_ID)) setConfig_('PASTA_FOTOS_ID', pastaRaiz().createFolder('Fotos').getId());
  if (!existe_(cfg.PASTA_CARTOES_ID)) setConfig_('PASTA_CARTOES_ID', pastaRaiz().createFolder('Cartões gerados').getId());
  if (!existe_(cfg.MODELO_SLIDES_ID)) setConfig_('MODELO_SLIDES_ID', criarModeloCartao_(pastaRaiz()));

  // Exemplo para facilitar o teste
  if (f.getLastRow() < 2) {
    const hoje = new Date();
    f.appendRow(['F' + Date.now().toString(36), 'Funcionário Exemplo', 'Exemplo',
      new Date(1990, hoje.getMonth(), hoje.getDate()), 'Assessor', 'Recursos Humanos', '', '', '', '', '', 'SIM']);
  }
  try {
    SpreadsheetApp.getUi().alert('✅ Sistema configurado!\n\nAgora publique como App da Web: Implantar → Nova implantação → App da Web.');
  } catch (e) { /* executado fora da planilha */ }
}

function aba_(nome, cab) {
  const s = ss_();
  let sh = s.getSheetByName(nome);
  if (!sh) sh = s.insertSheet(nome);
  if (sh.getLastRow() === 0) {
    sh.appendRow(cab);
    sh.getRange(1, 1, 1, cab.length).setFontWeight('bold').setBackground('#0E2A5A').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  }
  return sh;
}

function ss_() { return SpreadsheetApp.getActive(); }
function tz_() { return Session.getScriptTimeZone(); }
function existe_(id) {
  if (!id) return false;
  try { const f = DriveApp.getFileById(id); return !f.isTrashed(); } catch (e) {
    try { const p = DriveApp.getFolderById(id); return !p.isTrashed(); } catch (e2) { return false; }
  }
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

function auth_(pin) {
  const senha = getConfig_().SENHA_ACESSO;
  if (senha && String(pin || '') !== senha) throw new Error('SENHA_INVALIDA');
}

function apiAtiva_(cfg) {
  if (cfg.API_PROVEDOR === 'EVOLUTION') return !!(cfg.API_URL && cfg.API_INSTANCIA && cfg.API_TOKEN);
  if (cfg.API_PROVEDOR === 'ZAPI') return !!(cfg.API_INSTANCIA && cfg.API_TOKEN);
  return false;
}

/* ======================= FUNCIONÁRIOS ======================= */

function lerFuncionarios_() {
  const sh = ss_().getSheetByName(ABA.FUNC);
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, CAB_FUNC.length).getValues().map((r, i) => {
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
      ativo: !/^(n|nao|não|false|0|inativo)$/i.test(String(r[11]).trim())
    };
  }).filter(f => f.id && f.nome);
}

function buscarFunc_(id) {
  const f = lerFuncionarios_().find(x => x.id === String(id));
  if (!f) throw new Error('Funcionário não encontrado.');
  return f;
}

function resumo_(f) {
  return {
    id: f.id, nome: f.nome, apelido: f.apelido, nascimento: f.nascimento, diaMes: f.diaMes,
    cargo: f.cargo, setor: f.setor, whatsapp: f.whatsapp, whatsappNorm: normalizarFone_(f.whatsapp),
    instagram: f.instagram, facebook: f.facebook, temFoto: !!f.fotoId, msgCustom: f.msgCustom, ativo: f.ativo
  };
}

function parseData_(v) {
  if (!v) return null;
  if (v instanceof Date) {
    const p = Utilities.formatDate(v, tz_(), 'yyyy-MM-dd').split('-').map(Number);
    return { y: p[0], m: p[1], d: p[2], iso: Utilities.formatDate(v, tz_(), 'yyyy-MM-dd') };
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
  const s = String(v || '').trim();
  const m = s.match(/[-\w]{25,}/);
  return m ? m[0] : '';
}

function normalizarFone_(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (!d) return '';
  d = d.replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d.length >= 12 ? d : '';
}

/* ======================= DATAS ======================= */

function hojePartes_() {
  return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd').split('-').map(Number);
}
function bissexto_(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

/** Dias até o próximo aniversário (0 = hoje). 29/02 é comemorado em 28/02 nos anos não bissextos. */
function diasAte_(f) {
  if (!f.dia || !f.mes) return null;
  const [y, m, d] = hojePartes_();
  const hoje = Date.UTC(y, m - 1, d);
  const data = ano => {
    const dia = (f.mes === 2 && f.dia === 29 && !bissexto_(ano)) ? 28 : f.dia;
    return Date.UTC(ano, f.mes - 1, dia);
  };
  let alvo = data(y);
  if (alvo < hoje) alvo = data(y + 1);
  return Math.round((alvo - hoje) / 86400000);
}

function aniversariantesHoje_() {
  return lerFuncionarios_().filter(f => f.ativo && diasAte_(f) === 0);
}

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
    const t = String(r[0]).trim().toUpperCase();
    const txt = String(r[1]).trim();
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
    // Escolhe um modelo por pessoa/dia (varia de um ano para o outro)
    txt = lista.length ? lista[hash_(f.id + hojePartes_().join('')) % lista.length]
      : 'Feliz aniversário, {primeiro_nome}! 🎉';
  }
  return preencher_(txt, f, cfg);
}

function preencher_(txt, f, cfg) {
  const primeiro = f.apelido || f.nome.split(/\s+/)[0];
  const mapa = {
    '{nome}': f.nome, '{primeiro_nome}': primeiro, '{apelido}': primeiro,
    '{cargo}': f.cargo, '{setor}': f.setor, '{instituicao}': cfg.INSTITUICAO,
    '{data}': f.diaMes
  };
  Object.keys(mapa).forEach(k => txt = txt.split(k).join(mapa[k] || ''));
  return txt.replace(/\(\s*\)/g, '').replace(/,?\s*do setor\s*([,.!])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ').replace(/ +([,.!])/g, '$1').trim();
}

/* ======================= CARTÃO (Google Slides) ======================= */

function criarModeloCartao_(pasta) {
  const W = 540, H = 675; // proporção 4:5 (ideal para WhatsApp e Instagram)
  const p = Slides.Presentations.create({
    title: 'Modelo – Cartão de Aniversário',
    pageSize: { width: { magnitude: W, unit: 'PT' }, height: { magnitude: H, unit: 'PT' } }
  });
  const id = p.presentationId;
  const pres = SlidesApp.openById(id);
  let slide = pres.getSlides()[0] || pres.appendSlide(SlidesApp.PredefinedLayout.BLANK);
  slide.getPageElements().forEach(e => e.remove());
  slide.getBackground().setSolidFill('#0E2A5A');

  const circ = (x, y, s, cor, a) => {
    const c = slide.insertShape(SlidesApp.ShapeType.ELLIPSE, x, y, s, s);
    c.getFill().setSolidFill(cor, a); c.getBorder().setTransparent();
  };
  circ(-120, -120, 320, '#1E4FA3', 0.55);
  circ(380, -80, 260, '#F4C542', 0.18);
  circ(-90, 500, 240, '#F4C542', 0.14);
  circ(400, 480, 300, '#1E4FA3', 0.5);

  // Confete
  const cores = ['#F4C542', '#FF6B6B', '#4ECDC4', '#FFFFFF', '#A78BFA'];
  let seed = 7;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let i = 0; i < 36; i++) {
    const x = i % 2 ? rnd() * 105 : 432 + rnd() * 95;
    const y = 15 + rnd() * 580;
    const t = 4 + rnd() * 8;
    const retangulo = i % 3 === 0;
    const c = slide.insertShape(retangulo ? SlidesApp.ShapeType.RECTANGLE : SlidesApp.ShapeType.ELLIPSE,
      x, y, t, retangulo ? t * 0.5 : t);
    c.getFill().setSolidFill(cores[i % cores.length], 0.85); c.getBorder().setTransparent();
    if (retangulo) c.setRotation(rnd() * 90);
  }

  caixa_(slide, 'Feliz Aniversário!', 20, 26, 500, 74, { font: 'Great Vibes', size: 48, cor: '#F4C542' });

  const moldura = slide.insertShape(SlidesApp.ShapeType.ROUND_RECTANGLE, 122, 108, 296, 296);
  moldura.getFill().setSolidFill('#FFFFFF'); moldura.getBorder().setTransparent();

  const foto = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 132, 118, 276, 276);
  foto.getFill().setSolidFill('#DCE6F5'); foto.getBorder().setTransparent();
  foto.setTitle('FOTO');
  foto.setDescription('Não apague nem renomeie: a foto do aniversariante entra aqui.');
  foto.getText().setText('FOTO');
  foto.getText().getTextStyle().setFontFamily('Montserrat').setFontSize(28).setForegroundColor('#0E2A5A').setBold(true);
  foto.getText().getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);
  foto.setContentAlignment(SlidesApp.ContentAlignment.MIDDLE);

  caixa_(slide, '{{NOME}}', 20, 416, 500, 54, { size: 26, bold: true });
  caixa_(slide, '{{CARGO}}', 20, 468, 500, 26, { size: 13, cor: '#F4C542', bold: true });
  const linha = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 245, 500, 50, 3);
  linha.getFill().setSolidFill('#F4C542'); linha.getBorder().setTransparent();
  caixa_(slide, '{{FRASE}}', 50, 508, 440, 84, { size: 14, italic: true });

  const rod = slide.insertShape(SlidesApp.ShapeType.RECTANGLE, 0, 605, W, 70);
  rod.getFill().setSolidFill('#081B3D'); rod.getBorder().setTransparent();
  caixa_(slide, '{{INSTITUICAO}}', 20, 612, 500, 30, { size: 13, bold: true });
  caixa_(slide, '{{DATA}}', 20, 640, 500, 24, { size: 11, cor: '#C9D6EE' });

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

/** Gera (ou reaproveita) o cartão JPG do dia para o funcionário. Retorna o arquivo do Drive. */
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
      '{{DATA}}': dataExtenso_(), '{{SETOR}}': f.setor || '',
      '{{PRIMEIRO_NOME}}': f.apelido || f.nome.split(/\s+/)[0]
    };
    Object.keys(trocas).forEach(k => pres.replaceAllText(k, trocas[k]));

    const ph = slide.getPageElements().find(e => e.getTitle && e.getTitle() === 'FOTO');
    if (ph) {
      const foto = obterFotoBlob_(f);
      if (foto) ph.asShape().replaceWithImage(foto, true);
      else {
        const ini = f.nome.split(/\s+/).filter(Boolean);
        ph.asShape().getText().setText((ini[0][0] + (ini.length > 1 ? ini[ini.length - 1][0] : '')).toUpperCase());
        ph.asShape().getText().getTextStyle().setFontSize(96);
      }
    }
    pres.saveAndClose();

    const thumb = Slides.Presentations.Pages.getThumbnail(copia.getId(), slideId,
      { 'thumbnailProperties.thumbnailSize': 'LARGE' });
    const png = UrlFetchApp.fetch(thumb.contentUrl).getBlob();
    const jpg = png.getAs('image/jpeg').setName(nomeArq);
    return pasta.createFile(jpg);
  } finally {
    copia.setTrashed(true);
  }
}

function obterFotoBlob_(f) {
  if (!f.fotoId) return null;
  try { return DriveApp.getFileById(f.fotoId).getBlob(); } catch (e) { return null; }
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
        number: destino, mediatype: 'image', mimetype: mime, caption: legenda,
        media: b64, fileName: 'aniversario.jpg'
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
  const code = r.getResponseCode();
  const txt = r.getContentText();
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
  ss_().getSheetByName(ABA.LOG).appendRow([new Date(), f.id, f.nome, canal, String(destino || ''), status, String(detalhe || '').slice(0, 500)]);
}

/** { idFuncionario: { WHATSAPP: 'ENVIADO', GRUPO: 'MANUAL', ... } } apenas de hoje */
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

/** Função chamada pelo gatilho diário. */
function enviarAniversariantesDoDia() { processarDia_(false); }

/** Menu da planilha: envia agora, mesmo com o automático desligado. */
function enviarAgoraMenu() {
  const r = processarDia_(true);
  try { SpreadsheetApp.getUi().alert(r.resumo); } catch (e) { }
}

function abrirModeloMenu() {
  const url = 'https://docs.google.com/presentation/d/' + getConfig_().MODELO_SLIDES_ID + '/edit';
  const html = HtmlService.createHtmlOutput('<p><a href="' + url + '" target="_blank">Abrir modelo do cartão</a></p><p style="font:12px sans-serif">Edite cores, fundo e logotipo à vontade. Mantenha os textos {{NOME}}, {{CARGO}}, {{FRASE}}, {{INSTITUICAO}}, {{DATA}} e a caixa com texto alternativo "FOTO".</p>').setWidth(380).setHeight(160);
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
          Utilities.sleep(3000); // intervalo entre mensagens
          try { enviarCanal_(f, 'GRUPO', montarMensagem_(f, 'GRUPO', cfg, modelos), img, cfg); linhas.push('✅ ' + f.nome + ' – grupo'); }
          catch (e) { linhas.push('❌ ' + f.nome + ' – grupo: ' + e.message); }
        }
        Utilities.sleep(3000);
      } catch (e) {
        registrar_(f, 'CARTAO', '', 'ERRO', e.message);
        linhas.push('❌ ' + f.nome + ' – erro ao gerar cartão: ' + e.message);
      }
    });

    const resumo = lista.length ? 'Aniversariantes de hoje (' + lista.length + '):\n' + linhas.join('\n')
      : 'Nenhum aniversariante hoje.';
    if (cfg.EMAIL_RH && lista.length) {
      MailApp.sendEmail(cfg.EMAIL_RH, '🎂 Aniversariantes de hoje – ' + cfg.INSTITUICAO, resumo);
    }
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

/* ======================= API DO APP (chamada pelo navegador) ======================= */

function api_inicio(pin) {
  auth_(pin);
  const cfg = getConfig_();
  const funcs = lerFuncionarios_().filter(f => f.ativo);
  const log = logHoje_();
  const modelos = lerMensagens_();
  const hoje = [], proximos = [];
  funcs.forEach(f => {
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
    instituicao: cfg.INSTITUICAO,
    dataHoje: dataExtenso_(),
    apiAtiva: apiAtiva_(cfg),
    autoAtivo: cfg.ENVIO_AUTOMATICO === 'SIM' && temGatilho_(),
    horaEnvio: cfg.HORA_ENVIO,
    grupo: { nome: cfg.GRUPO_NOME, temId: !!cfg.GRUPO_WHATSAPP_ID, link: cfg.GRUPO_LINK },
    hoje: hoje, proximos: proximos
  };
}

function api_cartao(pin, id, forcar) {
  auth_(pin);
  const cfg = getConfig_();
  const arq = gerarCartao_(buscarFunc_(id), cfg, !!forcar);
  return { dataUrl: paraDataUrl_(arq.getBlob()), nome: arq.getName() };
}

function api_enviar(pin, id, canal, mensagem) {
  auth_(pin);
  const cfg = getConfig_();
  if (!apiAtiva_(cfg)) throw new Error('Configure a API do WhatsApp em Ajustes para enviar com um clique.');
  const f = buscarFunc_(id);
  const img = gerarCartao_(f, cfg, false).getBlob();
  const msg = mensagem || montarMensagem_(f, canal === 'GRUPO' ? 'GRUPO' : 'PESSOAL', cfg);
  enviarCanal_(f, canal, msg, img, cfg);
  return { ok: true };
}

function api_registrarManual(pin, id, canal) {
  auth_(pin);
  const f = buscarFunc_(id);
  registrar_(f, canal, '', 'MANUAL', 'Enviado pelo app (manual)');
  return { ok: true };
}

function api_enviarTodosAgora(pin) {
  auth_(pin);
  return processarDia_(true);
}

function api_listarFuncionarios(pin) {
  auth_(pin);
  return lerFuncionarios_().map(f => Object.assign(resumo_(f), { dias: diasAte_(f) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function api_foto(pin, id) {
  auth_(pin);
  const b = obterFotoBlob_(buscarFunc_(id));
  return b ? paraDataUrl_(b) : null;
}

function api_salvarFuncionario(pin, d, fotoDataUrl, removerFoto) {
  auth_(pin);
  if (!d.nome || !String(d.nome).trim()) throw new Error('Informe o nome.');
  if (!d.nascimento) throw new Error('Informe a data de nascimento.');
  const cfg = getConfig_();
  const sh = ss_().getSheetByName(ABA.FUNC);
  let atual = d.id ? lerFuncionarios_().find(f => f.id === d.id) : null;
  const id = atual ? atual.id : 'F' + Date.now().toString(36);
  let fotoId = atual ? atual.fotoId : '';

  if (removerFoto && fotoId) { try { DriveApp.getFileById(fotoId).setTrashed(true); } catch (e) { } fotoId = ''; }
  if (fotoDataUrl) {
    const m = fotoDataUrl.match(/^data:(image\/[\w+.-]+);base64,(.+)$/);
    if (!m) throw new Error('Imagem inválida.');
    const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'foto_' + id + '.jpg');
    const novo = DriveApp.getFolderById(cfg.PASTA_FOTOS_ID).createFile(blob);
    if (fotoId) { try { DriveApp.getFileById(fotoId).setTrashed(true); } catch (e) { } }
    fotoId = novo.getId();
  }

  const p = String(d.nascimento).split('-').map(Number);
  const linha = [id, String(d.nome).trim(), String(d.apelido || '').trim(), new Date(p[0], p[1] - 1, p[2]),
    String(d.cargo || '').trim(), String(d.setor || '').trim(), String(d.whatsapp || '').trim(),
    String(d.instagram || '').trim(), String(d.facebook || '').trim(), fotoId,
    String(d.msgCustom || '').trim(), d.ativo === false ? 'NAO' : 'SIM'];

  if (atual) sh.getRange(atual.linha, 1, 1, linha.length).setValues([linha]);
  else sh.appendRow(linha);
  sh.getRange(atual ? atual.linha : sh.getLastRow(), 7).setNumberFormat('@').setValue(linha[6]);
  return { ok: true, id: id };
}

function api_excluirFuncionario(pin, id) {
  auth_(pin);
  const f = buscarFunc_(id);
  ss_().getSheetByName(ABA.FUNC).deleteRow(f.linha);
  return { ok: true };
}

function api_historico(pin) {
  auth_(pin);
  const sh = ss_().getSheetByName(ABA.LOG);
  const n = sh.getLastRow();
  if (n < 2) return [];
  const ini = Math.max(2, n - 149);
  return sh.getRange(ini, 1, n - ini + 1, 7).getValues().reverse().map(r => ({
    data: r[0] instanceof Date ? Utilities.formatDate(r[0], tz_(), 'dd/MM/yyyy HH:mm') : String(r[0]),
    nome: r[2], canal: r[3], status: r[5], detalhe: r[6]
  }));
}

function api_getAjustes(pin) {
  auth_(pin);
  const cfg = getConfig_();
  const config = {};
  CONFIG_PADRAO.forEach(r => {
    const k = r[0];
    config[k] = SENSIVEIS.includes(k) ? { valor: '', temValor: !!cfg[k] } : { valor: cfg[k] || '' };
  });
  return {
    config: config,
    mensagens: lerMensagens_(),
    modeloUrl: cfg.MODELO_SLIDES_ID ? 'https://docs.google.com/presentation/d/' + cfg.MODELO_SLIDES_ID + '/edit' : '',
    planilhaUrl: ss_().getUrl(),
    autoAtivo: cfg.ENVIO_AUTOMATICO === 'SIM' && temGatilho_()
  };
}

function api_salvarAjustes(pin, valores) {
  auth_(pin);
  const permitidas = CONFIG_PADRAO.map(r => r[0]).filter(k => !/_ID$/.test(k) || k === 'GRUPO_WHATSAPP_ID')
    .filter(k => k !== 'ENVIO_AUTOMATICO');
  const horaAntes = getConfig_().HORA_ENVIO;
  Object.keys(valores || {}).forEach(k => {
    if (!permitidas.includes(k)) return;
    let v = String(valores[k] == null ? '' : valores[k]).trim();
    if (SENSIVEIS.includes(k) && v === '') return;        // em branco = manter
    if (SENSIVEIS.includes(k) && v === '-') v = '';        // "-" = apagar
    setConfig_(k, v);
  });
  const cfg = getConfig_();
  if (cfg.ENVIO_AUTOMATICO === 'SIM' && cfg.HORA_ENVIO !== horaAntes) configurarGatilho_(true);
  return { ok: true, senhaAtiva: !!cfg.SENHA_ACESSO };
}

function api_salvarMensagens(pin, msgs) {
  auth_(pin);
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

function api_automatico(pin, ativar) {
  auth_(pin);
  if (ativar && !apiAtiva_(getConfig_())) throw new Error('Configure e teste a API do WhatsApp antes de ativar o envio automático.');
  configurarGatilho_(!!ativar);
  return { ativo: !!ativar };
}

function api_listarGrupos(pin) {
  auth_(pin);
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

function api_testarEnvio(pin, numero) {
  auth_(pin);
  const cfg = getConfig_();
  if (!apiAtiva_(cfg)) throw new Error('Preencha e salve os dados da API primeiro.');
  const destino = normalizarFone_(numero);
  if (!destino) throw new Error('Número inválido. Use DDD + número.');
  enviarWhats_(cfg, destino, '✅ Teste do sistema de aniversários – ' + cfg.INSTITUICAO + '. Está funcionando!', null);
  return { ok: true };
}

function api_recriarModelo(pin) {
  auth_(pin);
  const cfg = getConfig_();
  const pastaCartoes = DriveApp.getFolderById(cfg.PASTA_CARTOES_ID);
  const raiz = pastaCartoes.getParents().hasNext() ? pastaCartoes.getParents().next() : DriveApp.getRootFolder();
  if (existe_(cfg.MODELO_SLIDES_ID)) DriveApp.getFileById(cfg.MODELO_SLIDES_ID).setName('Modelo antigo – Cartão de Aniversário');
  const id = criarModeloCartao_(raiz);
  setConfig_('MODELO_SLIDES_ID', id);
  return { url: 'https://docs.google.com/presentation/d/' + id + '/edit' };
}
