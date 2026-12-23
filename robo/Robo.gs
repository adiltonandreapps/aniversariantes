/**
 * ============================================================================
 *  ANIVERSARIANTES – ROBÔ DOS STORIES
 *  Roda na conta Google do DESENVOLVEDOR (Apps Script, grátis).
 *
 *  • O app (navegador) prepara os cartões dos próximos dias e envia para cá.
 *  • De hora em hora, o robô publica os cartões do dia, no horário de cada
 *    empresa: story no Instagram (API oficial da Meta) e status no WhatsApp
 *    (Evolution API ou Z-API da própria empresa).
 *
 *  Nada de senha fica no código: as chaves da Meta ficam nas
 *  "Propriedades do script" (gravadas pelo Painel do desenvolvedor do app).
 *
 *  Primeira vez: rode a função  instalar  no editor e autorize.
 * ============================================================================
 */

const VERSAO_ROBO = '1.4';
const GRAPH = 'https://graph.facebook.com/v26.0';
const DIAS_JANELA = 45;           // o app prepara cartões para os próximos 45 dias
const MAX_TENTATIVAS = 3;         // tentativas por publicação (uma por hora)
const HORA_MANUTENCAO = 4;        // limpeza diária (horário do robô)
const NOME_DADOS = 'Aniversariantes – Robô dos stories (privado)';
const NOME_PASTA = 'Aniversariantes – Robô dos stories';
const NOME_LICENCAS = 'Aniversariantes – Licenças (privado)';
const CAB_FILA = ['Chave', 'EmpresaId', 'Data', 'PessoaId', 'Nome', 'Hash', 'ArquivoId', 'Legenda', 'Instagram', 'WhatsApp', 'TentIG', 'TentWA', 'Atualizado'];
const CAB_LOG = ['Quando', 'EmpresaId', 'Empresa', 'Tipo', 'Detalhe'];
const CAB_EMPRESAS = ['EmpresaId', 'Nome', 'Cidade', 'Dono', 'Aniversariantes', 'Ativos', 'Usuarios', 'Stories', 'CriadaEm', 'UltimoAcesso', 'UltimoUsuario'];
const CAB_PEDIDOS = ['Email', 'Nome', 'Empresa', 'Cidade', 'WhatsApp', 'PedidoEm', 'Situacao', 'AtualizadoEm'];

/* ----------------------------------------------------------------------------
 *  Instalação (rode uma vez no editor)
 * -------------------------------------------------------------------------- */
function instalar() {
  const P = props_();
  P.setProperty('DONO', String(Session.getEffectiveUser().getEmail() || '').toLowerCase());
  dados_(); pasta_();
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'rodarHora') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('rodarHora').timeBased().everyHours(1).create();
  if (!P.getProperty('LICENCAS_PRIV_ID')) {
    const it = DriveApp.getFilesByName(NOME_LICENCAS);
    if (it.hasNext()) P.setProperty('LICENCAS_PRIV_ID', it.next().getId());
  }
  const msg = 'Robô instalado. Ele vai rodar de hora em hora.\nEndereço (use no app da Meta como URI de redirecionamento):\n' + urlRobo_();
  Logger.log(msg);
  return msg;
}

/* ----------------------------------------------------------------------------
 *  Utilidades
 * -------------------------------------------------------------------------- */
function props_() { return PropertiesService.getScriptProperties(); }
function prop_(k) { return props_().getProperty(k) || ''; }
function urlRobo_() { try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; } }
function json_(resp) { try { return JSON.parse(resp.getContentText()); } catch (e) { return {}; } }
function agoraTxt_() { return Utilities.formatDate(new Date(), 'America/Porto_Velho', 'dd/MM/yyyy HH:mm'); }
function hojeEm_(tz) { return Utilities.formatDate(new Date(), tz || 'America/Porto_Velho', 'yyyy-MM-dd'); }
function horaEm_(tz) { return Number(Utilities.formatDate(new Date(), tz || 'America/Porto_Velho', 'H')); }
function somarDias_(ymd, n) { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function ok_(s) { return /^OK/.test(String(s || '')); }
function erroTxt_(e) { return String((e && e.message) || e || 'erro').slice(0, 300); }

function dados_() {
  const P = props_();
  let id = P.getProperty('DADOS_ID'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(NOME_DADOS);
    const f = ss.getSheets()[0]; f.setName('Fila'); f.appendRow(CAB_FILA);
    ss.insertSheet('Log').appendRow(CAB_LOG);
    P.setProperty('DADOS_ID', ss.getId());
  }
  return ss;
}
/** Garante uma aba na planilha do robô (para versões antigas que ainda não a têm). */
function aba_(nome, cab) {
  const ss = dados_();
  let sh = ss.getSheetByName(nome);
  if (!sh) { sh = ss.insertSheet(nome); sh.appendRow(cab); }
  return sh;
}
function pasta_() {
  const P = props_();
  const id = P.getProperty('PASTA_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  const p = DriveApp.createFolder(NOME_PASTA);
  P.setProperty('PASTA_ID', p.getId());
  return p;
}
function log_(emp, tipo, detalhe) {
  try {
    const sh = dados_().getSheetByName('Log');
    sh.appendRow([agoraTxt_(), emp ? emp.id : '', emp ? emp.nome : '', tipo, String(detalhe || '').slice(0, 500)]);
    if (sh.getLastRow() > 3000) sh.deleteRows(2, 500);
  } catch (e) { }
}

/* ---------------- Empresas (Propriedades do script, uma por empresa) ---------------- */
function empresa_(id) {
  const s = prop_('EMP_' + id);
  return s ? JSON.parse(s) : null;
}
function salvarEmpresa_(emp) { props_().setProperty('EMP_' + emp.id, JSON.stringify(emp)); }
function empresas_() {
  const all = props_().getProperties();
  return Object.keys(all).filter(k => k.indexOf('EMP_') === 0).map(k => { try { return JSON.parse(all[k]); } catch (e) { return null; } }).filter(Boolean);
}

/* ---------------- Fila (planilha privada do robô) ---------------- */
function filaLer_() {
  const sh = dados_().getSheetByName('Fila');
  const v = sh.getDataRange().getValues();
  return v.slice(1).map((l, i) => ({
    linha: i + 2, chave: String(l[0]), empresaId: String(l[1]), data: String(l[2]).slice(0, 10), pessoaId: String(l[3]), nome: String(l[4]),
    hash: String(l[5]), arquivoId: String(l[6]), legenda: String(l[7]), ig: String(l[8]), wa: String(l[9]),
    tentIg: Number(l[10]) || 0, tentWa: Number(l[11]) || 0
  }));
}
function filaLinha_(r) { return [r.chave, r.empresaId, r.data, r.pessoaId, r.nome, r.hash, r.arquivoId, r.legenda, r.ig, r.wa, r.tentIg || 0, r.tentWa || 0, agoraTxt_()]; }
function filaGravar_(r) {
  const sh = dados_().getSheetByName('Fila');
  if (r.linha) sh.getRange(r.linha, 1, 1, CAB_FILA.length).setValues([filaLinha_(r)]);
  else { sh.appendRow(filaLinha_(r)); r.linha = sh.getLastRow(); }
}
function filaApagar_(linhas) {
  const sh = dados_().getSheetByName('Fila');
  linhas.sort((a, b) => b - a).forEach(n => sh.deleteRow(n));
}
function lixeira_(id) { if (!id) return; try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { } }

/* ----------------------------------------------------------------------------
 *  Licenças (mesma lista do Painel do desenvolvedor)
 * -------------------------------------------------------------------------- */
/** Situação da liberação de um e-mail, lida da planilha privada (a mesma do Painel). */
function idLicencas_() {
  let id = prop_('LICENCAS_PRIV_ID');
  if (!id) {   // a lista pode ter sido criada depois de instalar o robô: procura (no máximo a cada 5 min)
    const c0 = CacheService.getScriptCache();
    if (!c0.get('lic_busca')) {
      c0.put('lic_busca', '1', 300);
      const it = DriveApp.getFilesByName(NOME_LICENCAS);
      if (it.hasNext()) { id = it.next().getId(); props_().setProperty('LICENCAS_PRIV_ID', id); }
    }
  }
  return id;
}
function situacao_(email) {
  email = String(email || '').toLowerCase().trim();
  if (!email) return { ok: false, motivo: 'NAO_LIBERADO' };
  if (email === prop_('DONO')) return { ok: true, motivo: 'DEV', limite: 999 };
  const id = idLicencas_();
  if (!id) return { ok: false, motivo: 'SEM_CONFIG' };
  const v = SpreadsheetApp.openById(id).getSheets()[0].getDataRange().getValues();
  const l = v.slice(1).find(x => String(x[0]).trim().toLowerCase() === email);
  if (!l) return { ok: false, motivo: 'NAO_LIBERADO' };
  const status = String(l[3]).toUpperCase();
  const val = l[5] instanceof Date ? Utilities.formatDate(l[5], 'America/Porto_Velho', 'yyyy-MM-dd') : String(l[5] || '').trim();
  if (status === 'BLOQUEADO') return { ok: false, motivo: 'BLOQUEADO' };
  if (val && /^\d{4}-\d{2}-\d{2}$/.test(val) && hojeEm_() > val) return { ok: false, motivo: 'VENCIDO', validade: val };
  return { ok: status === 'ATIVO', motivo: status === 'ATIVO' ? 'ATIVO' : 'NAO_LIBERADO', limite: parseInt(l[4], 10) || 1, validade: val };
}
function licencaOk_(email) {
  email = String(email || '').toLowerCase();
  if (!email) return false;
  if (email === prop_('DONO')) return true;
  if (!idLicencas_()) return true;   // lista ainda não criada: não bloqueia a publicação
  const c = CacheService.getScriptCache(), k = 'lic_' + Utilities.base64EncodeWebSafe(email).slice(0, 200);
  const salvo = c.get(k); if (salvo) return salvo === 'S';
  let ok = false;
  try { ok = situacao_(email).ok; } catch (e) { ok = true; }
  c.put(k, ok ? 'S' : 'N', 60);
  return ok;
}

/* ----------------------------------------------------------------------------
 *  Quem está chamando? (token do Google do usuário do app)
 * -------------------------------------------------------------------------- */
function quem_(token) {
  if (!token) throw new Error('SESSAO_GOOGLE');
  const c = CacheService.getScriptCache();
  const k = 'tk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).slice(0, 40);
  const s = c.get(k); if (s) return JSON.parse(s);
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  const info = json_(r);
  if (r.getResponseCode() !== 200 || !info.email) throw new Error('SESSAO_GOOGLE');
  const cid = prop_('CLIENT_ID');
  if (cid && info.aud !== cid && info.azp !== cid) throw new Error('Acesso negado: este token não é do app Aniversariantes.');
  const q = { email: String(info.email).toLowerCase(), aud: info.aud || info.azp || '' };
  c.put(k, JSON.stringify(q), 300);
  return q;
}

/** Confere se a pessoa tem acesso à empresa (lendo a planilha dela com o token dela). */
function acesso_(token, empresaId, precisaAdmin) {
  const r = membro_(token, empresaId);
  if (precisaAdmin && r.perfil !== 'ADMIN') throw new Error('Só administradores podem mudar os stories automáticos.');
  if (!licencaOk_(r.dono)) throw new Error('A liberação desta empresa está suspensa. Fale com o desenvolvedor.');
  return r;
}

/** Confere se a pessoa faz parte da equipe da empresa (sem olhar a liberação). */
function membro_(token, empresaId) {
  if (SENHA_ATUAL) {
    if (SENHA_ATUAL.e !== empresaId) throw new Error('Você não tem acesso a esta empresa.');
    return { email: SENHA_ATUAL.u + '@senha', aud: '', perfil: SENHA_ATUAL.p, dono: SENHA_ATUAL.d, nomeArquivo: '' };
  }
  const q = quem_(token);
  if (!/^[\w-]{20,}$/.test(String(empresaId || ''))) throw new Error('Empresa inválida.');
  const c = CacheService.getScriptCache(), k = 'ac_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token + '|' + empresaId)).slice(0, 40);
  let a = c.get(k) ? JSON.parse(c.get(k)) : null;
  if (!a) {
    const h = { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
    const ru = UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/' + empresaId + '/values/' + encodeURIComponent('Usuarios!A:D'), h);
    if (ru.getResponseCode() !== 200) throw new Error('Você não tem acesso a esta empresa.');
    const linha = (json_(ru).values || []).slice(1).find(l => String(l[0] || '').trim().toLowerCase() === q.email);
    if (!linha || String(linha[3] || 'SIM').toUpperCase() === 'NAO') throw new Error('Você não faz parte da equipe desta empresa.');
    const rf = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + empresaId + '?fields=name,owners(emailAddress)&supportsAllDrives=true', h);
    const f = json_(rf);
    a = { perfil: String(linha[2] || '').toUpperCase(), dono: String(((f.owners || [])[0] || {}).emailAddress || q.email).toLowerCase(), nomeArquivo: f.name || '' };
    c.put(k, JSON.stringify(a), 300);
  }
  return { email: q.email, aud: q.aud, perfil: a.perfil, dono: a.dono, nomeArquivo: a.nomeArquivo };
}

function empresaOuNova_(id, quem, nome) {
  return empresa_(id) || { id: id, nome: nome || quem.nomeArquivo.replace(/^Aniversariantes\s*–\s*/, '') || 'Empresa', dono: quem.dono, ativo: false, hora: 8, tz: 'America/Porto_Velho', ig: { ativo: true }, wa: { ativo: false }, preparadoAte: '', avisos: {} };
}

/* ----------------------------------------------------------------------------
 *  Entrada pela internet
 * -------------------------------------------------------------------------- */
function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = { ok: true, r: acao_(req) };
  } catch (err) { out = { ok: false, erro: erroTxt_(err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p['hub.mode'] === 'subscribe') {   // verificação de webhook da Meta (se for pedida)
    if (p['hub.verify_token'] === (prop_('WEBHOOK_TOKEN') || 'aniversariantes')) return ContentService.createTextOutput(p['hub.challenge'] || '');
    return ContentService.createTextOutput('token inválido');
  }
  if (p.error) return pagina_('Conexão cancelada', 'O Instagram não foi conectado. Volte ao app e tente de novo quando quiser.', false);
  if (p.code && p.state) return finalizarInstagram_(p.code, p.state);
  return ContentService.createTextOutput(JSON.stringify({ ok: true, robo: 'Confete', versao: VERSAO_ROBO })).setMimeType(ContentService.MimeType.JSON);
}

function pagina_(titulo, texto, ok) {
  const html = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + titulo + '</title></head>' +
    '<body style="font-family:system-ui,Segoe UI,sans-serif;background:#F5F7FB;display:flex;align-items:center;justify-content:center;min-height:90vh;margin:0">' +
    '<div style="background:#fff;border-radius:18px;padding:28px;max-width:380px;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.08)">' +
    '<div style="font-size:48px">' + (ok ? '✅' : '⚠️') + '</div><h2 style="margin:8px 0">' + titulo + '</h2><p style="color:#5B6680;line-height:1.5">' + texto + '</p>' +
    '<p style="color:#5B6680;font-size:13px">Pode fechar esta aba e voltar ao Confete.</p></div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(titulo);
}

function acao_(req) {
  const a = req.acao;
  // Quem entrou com usuário e senha (sem conta Google) manda a sessão assinada pelo robô
  SENHA_ATUAL = null;
  if (req.sessao && !req.token && ['senhaEntrar', 'senhaAtivar', 'senhaDesativar'].indexOf(a) < 0) SENHA_ATUAL = validarSessao_(req.sessao);
  const lock = LockService.getScriptLock();
  const escreve = ['salvar', 'sincronizar', 'enviarCartao', 'desconectarInstagram', 'publicarHoje', 'devConfigurar', 'registrarEmpresa', 'registrarPedido', 'devPedido', 'devAvisarCliente'].indexOf(a) >= 0;
  if (escreve) lock.waitLock(25000);
  try {
    switch (a) {
      case 'status': return status_(req);
      case 'salvar': return salvar_(req);
      case 'conectarInstagram': return conectarInstagram_(req);
      case 'desconectarInstagram': return desconectarInstagram_(req);
      case 'testar': return testar_(req);
      case 'sincronizar': return sincronizar_(req);
      case 'enviarCartao': return enviarCartao_(req);
      case 'publicarHoje': return publicarHoje_(req);
      case 'devStatus': return devStatus_(req);
      case 'devConfigurar': return devConfigurar_(req);
      case 'registrarEmpresa': return registrarEmpresa_(req);
      case 'registrarPedido': return registrarPedido_(req);
      case 'devClientes': return devClientes_(req);
      case 'devPedido': return devPedido_(req);
      case 'licenca': return licenca_(req);
      case 'devAvisarCliente': return devAvisarCliente_(req);
      case 'senhaAtivar': return senhaAtivar_(req);
      case 'senhaDesativar': return senhaDesativar_(req);
      case 'senhaEntrar': return senhaEntrar_(req);
      case 'senhaTrocar': return senhaTrocar_(req);
      case 'senhaDefinir': return senhaDefinir_(req);
      case 'p': return proxy_(req);
      default: throw new Error('Ação desconhecida.');
    }
  } finally { if (escreve) lock.releaseLock(); }
}

/* ----------------------------------------------------------------------------
 *  Ações do app
 * -------------------------------------------------------------------------- */
function metaOk_() { return !!(prop_('META_APP_ID') && prop_('META_APP_SECRET') && prop_('META_CONFIG_ID')); }

function status_(req) {
  const q = acesso_(req.token, req.empresaId, false);
  const emp = empresaOuNova_(req.empresaId, q, req.nome);
  const hoje = hojeEm_(emp.tz);
  const fila = filaLer_().filter(r => r.empresaId === emp.id && r.data >= somarDias_(hoje, -1))
    .sort((x, y) => x.data < y.data ? -1 : x.data > y.data ? 1 : x.nome.localeCompare(y.nome))
    .slice(0, 60).map(r => ({ data: r.data, nome: r.nome, pessoaId: r.pessoaId, cartao: !!r.arquivoId, ig: r.ig, wa: r.wa }));
  return {
    metaOk: metaOk_(), hoje: hoje, ativo: !!emp.ativo, hora: emp.hora, tz: emp.tz, preparadoAte: emp.preparadoAte || '',
    ig: { ativo: emp.ig && emp.ig.ativo !== false, conectado: !!(emp.ig && emp.ig.token), usuario: (emp.ig && emp.ig.usuario) || '', contaId: (emp.ig && emp.ig.contaId) || '', contas: ((emp.ig && emp.ig.contas) || []).map(c => ({ id: c.id, username: c.username })), erro: (emp.ig && emp.ig.erro) || '' },
    wa: { ativo: !!(emp.wa && emp.wa.ativo), configurado: !!(emp.wa && emp.wa.provedor && emp.wa.token), provedor: (emp.wa && emp.wa.provedor) || '', erro: (emp.wa && emp.wa.erro) || '' },
    fila: fila
  };
}

function salvar_(req) {
  const q = acesso_(req.token, req.empresaId, true);
  const emp = empresaOuNova_(req.empresaId, q, req.nome);
  const d = req.dados || {};
  if (d.nome) emp.nome = String(d.nome).slice(0, 120);
  if ('ativo' in d) emp.ativo = !!d.ativo;
  if ('hora' in d) emp.hora = Math.max(0, Math.min(23, parseInt(d.hora, 10) || 0));
  if (d.tz) emp.tz = String(d.tz).slice(0, 60);
  if (d.avisarEmail) emp.avisarEmail = String(d.avisarEmail).toLowerCase();
  emp.ig = emp.ig || {}; emp.wa = emp.wa || {};
  if ('igAtivo' in d) emp.ig.ativo = !!d.igAtivo;
  if (d.igContaId) {
    const c = (emp.ig.contas || []).find(x => x.id === d.igContaId);
    if (c) { emp.ig.contaId = c.id; emp.ig.usuario = c.username; }
  }
  if ('waAtivo' in d) emp.wa.ativo = !!d.waAtivo;
  if (d.wa) {   // cópia das credenciais da API do WhatsApp da empresa
    const w = d.wa;
    emp.wa.provedor = String(w.provedor || '').toUpperCase();
    emp.wa.url = String(w.url || '').replace(/\/+$/, '');
    emp.wa.instancia = String(w.instancia || '');
    emp.wa.token = String(w.token || '');
    emp.wa.clientToken = String(w.clientToken || '');
    if (emp.wa.provedor !== 'EVOLUTION' && emp.wa.provedor !== 'ZAPI') { emp.wa.provedor = ''; emp.wa.token = ''; }
  }
  if (!emp.ativo) { emp.wa.token = ''; emp.wa.clientToken = ''; }   // desligado: apaga a chave do WhatsApp
  emp.dono = q.dono;
  emp.atualizadoPor = q.email; emp.atualizadoEm = agoraTxt_();
  salvarEmpresa_(emp);
  log_(emp, 'config', (emp.ativo ? 'ligado' : 'desligado') + ' por ' + q.email + ' (às ' + emp.hora + 'h; IG ' + (emp.ig.ativo ? 'sim' : 'não') + '; WA ' + (emp.wa.ativo ? 'sim' : 'não') + ')');
  return status_(req);
}

function conectarInstagram_(req) {
  const q = acesso_(req.token, req.empresaId, true);
  if (!metaOk_()) throw new Error('O desenvolvedor ainda não configurou o app da Meta no robô.');
  const emp = empresaOuNova_(req.empresaId, q, req.nome); salvarEmpresa_(emp);
  const state = Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('st_' + state, JSON.stringify({ empresaId: emp.id, email: q.email }), 1800);
  const url = 'https://www.facebook.com/v26.0/dialog/oauth?client_id=' + encodeURIComponent(prop_('META_APP_ID')) +
    '&config_id=' + encodeURIComponent(prop_('META_CONFIG_ID')) + '&redirect_uri=' + encodeURIComponent(urlRobo_()) +
    '&response_type=code&override_default_response_type=true&state=' + state;
  return { url: url };
}

function finalizarInstagram_(code, state) {
  const c = CacheService.getScriptCache();
  const st = c.get('st_' + state);
  if (!st) return pagina_('Link expirado', 'Este link de conexão expirou ou já foi usado. Volte ao app e toque em "Conectar Instagram" de novo.', false);
  c.remove('st_' + state);
  const s = JSON.parse(st);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const emp = empresa_(s.empresaId);
    if (!emp) return pagina_('Empresa não encontrada', 'Volte ao app e tente de novo.', false);
    const r = UrlFetchApp.fetch(GRAPH + '/oauth/access_token?client_id=' + encodeURIComponent(prop_('META_APP_ID')) +
      '&client_secret=' + encodeURIComponent(prop_('META_APP_SECRET')) + '&redirect_uri=' + encodeURIComponent(urlRobo_()) +
      '&code=' + encodeURIComponent(code), { muteHttpExceptions: true });
    const t = json_(r);
    if (!t.access_token) { log_(emp, 'instagram', 'troca do código falhou: ' + JSON.stringify(t).slice(0, 300)); return pagina_('Não deu certo', 'A Meta não confirmou a conexão (' + ((t.error && t.error.message) || 'erro') + '). Tente de novo.', false); }
    const contas = (json_(UrlFetchApp.fetch(GRAPH + '/me/assigned_instagram_accounts?fields=id,username&access_token=' + encodeURIComponent(t.access_token), { muteHttpExceptions: true })).data || []);
    if (!contas.length) return pagina_('Nenhuma conta do Instagram', 'A conexão foi feita, mas nenhuma conta profissional do Instagram foi compartilhada. Tente de novo e marque a conta da empresa.', false);
    emp.ig = emp.ig || {};
    const atual = contas.find(x => x.id === emp.ig.contaId) || contas[0];
    emp.ig.token = t.access_token;
    emp.ig.expira = t.expires_in ? Date.now() + Number(t.expires_in) * 1000 : 0;
    emp.ig.contas = contas.map(x => ({ id: x.id, username: x.username }));
    emp.ig.contaId = atual.id; emp.ig.usuario = atual.username; emp.ig.erro = ''; emp.ig.ativo = true;
    emp.ig.conectadoPor = s.email; emp.ig.conectadoEm = agoraTxt_();
    salvarEmpresa_(emp);
    log_(emp, 'instagram', 'conectado: @' + atual.username + ' por ' + s.email);
    return pagina_('Instagram conectado!', 'A conta <b>@' + atual.username + '</b> vai receber os stories de aniversário de <b>' + emp.nome + '</b>.', true);
  } finally { lock.releaseLock(); }
}

function desconectarInstagram_(req) {
  const q = acesso_(req.token, req.empresaId, true);
  const emp = empresa_(req.empresaId);
  if (emp && emp.ig) { emp.ig = { ativo: emp.ig.ativo }; salvarEmpresa_(emp); log_(emp, 'instagram', 'desconectado por ' + q.email); }
  return status_(req);
}

function testar_(req) {
  acesso_(req.token, req.empresaId, true);
  const emp = empresa_(req.empresaId) || {};
  const out = { instagram: 'não conectado', whatsapp: 'não configurado' };
  if (emp.ig && emp.ig.token && emp.ig.contaId) {
    const r = json_(UrlFetchApp.fetch(GRAPH + '/' + emp.ig.contaId + '?fields=username&access_token=' + encodeURIComponent(emp.ig.token), { muteHttpExceptions: true }));
    out.instagram = r.username ? 'OK: @' + r.username : 'ERRO: ' + ((r.error && r.error.message) || 'sem resposta');
  }
  if (emp.wa && emp.wa.provedor && emp.wa.token) {
    try {
      let r;
      if (emp.wa.provedor === 'EVOLUTION') r = UrlFetchApp.fetch(emp.wa.url + '/instance/connectionState/' + encodeURIComponent(emp.wa.instancia), { headers: { apikey: emp.wa.token }, muteHttpExceptions: true });
      else r = UrlFetchApp.fetch('https://api.z-api.io/instances/' + emp.wa.instancia + '/token/' + emp.wa.token + '/status', { headers: emp.wa.clientToken ? { 'Client-Token': emp.wa.clientToken } : {}, muteHttpExceptions: true });
      const j = json_(r), txt = JSON.stringify(j);
      out.whatsapp = r.getResponseCode() < 300 && /open|connected|true/i.test(txt) ? 'OK: conectado' : 'ERRO: ' + r.getResponseCode() + ' ' + txt.slice(0, 120);
    } catch (e) { out.whatsapp = 'ERRO: ' + erroTxt_(e); }
  }
  return out;
}

/** O app manda a lista de cartões dos próximos dias; o robô diz quais precisam ser enviados. */
function sincronizar_(req) {
  const q = acesso_(req.token, req.empresaId, false);
  const emp = empresaOuNova_(req.empresaId, q, req.nome);
  const hoje = hojeEm_(emp.tz), limite = somarDias_(hoje, DIAS_JANELA + 1);
  const itens = (req.itens || []).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x.data) && x.data >= hoje && x.data <= limite && x.pessoaId).slice(0, 400);
  const fila = filaLer_().filter(r => r.empresaId === emp.id);
  const porChave = {}; fila.forEach(r => porChave[r.chave] = r);
  const enviar = [], apagar = [];
  const novas = {};
  itens.forEach(x => {
    const chave = emp.id + '|' + x.data + '|' + x.pessoaId;
    novas[chave] = true;
    let r = porChave[chave];
    const legenda = String(x.legenda || '').slice(0, 1000);
    if (!r) { r = { chave: chave, empresaId: emp.id, data: x.data, pessoaId: String(x.pessoaId), nome: String(x.nome || ''), hash: '', arquivoId: '', legenda: legenda, ig: '', wa: '', tentIg: 0, tentWa: 0 }; filaGravar_(r); }
    else if (r.legenda !== legenda || r.nome !== String(x.nome || '')) { r.legenda = legenda; r.nome = String(x.nome || ''); filaGravar_(r); }
    if (r.hash !== x.hash || !r.arquivoId) enviar.push(chave);
  });
  // quem saiu da lista (excluído, desativado, data mudou) e ainda não foi publicado: sai da fila
  fila.forEach(r => {
    if (r.data >= hoje && !novas[r.chave] && !ok_(r.ig) && !ok_(r.wa)) { lixeira_(r.arquivoId); apagar.push(r.linha); }
  });
  if (apagar.length) filaApagar_(apagar);
  emp.preparadoAte = req.preparadoAte || emp.preparadoAte || '';
  emp.dono = q.dono;
  if (req.nome) emp.nome = String(req.nome).slice(0, 120);
  salvarEmpresa_(emp);
  return { enviar: enviar, removidos: apagar.length };
}

function enviarCartao_(req) {
  const q = acesso_(req.token, req.empresaId, false);
  const chave = req.empresaId + '|' + req.data + '|' + req.pessoaId;
  const r = filaLer_().find(x => x.chave === chave);
  if (!r) throw new Error('Cartão fora da fila: sincronize de novo.');
  const b64 = String(req.jpeg || '').replace(/^data:image\/\w+;base64,/, '');
  if (!b64 || b64.length > 8 * 1024 * 1024) throw new Error('Imagem inválida.');
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', 'story_' + req.data + '_' + req.pessoaId + '.jpg');
  const arq = pasta_().createFile(blob);
  lixeira_(r.arquivoId);
  r.arquivoId = arq.getId(); r.hash = String(req.hash || '');
  if (!ok_(r.ig)) { r.ig = ''; r.tentIg = 0; }
  if (!ok_(r.wa)) { r.wa = ''; r.tentWa = 0; }
  filaGravar_(r);
  return { ok: true, por: q.email };
}

function publicarHoje_(req) {
  acesso_(req.token, req.empresaId, true);
  const emp = empresa_(req.empresaId);
  if (!emp || !emp.ativo) throw new Error('Ligue os stories automáticos e salve antes.');
  const n = publicarEmpresa_(emp, hojeEm_(emp.tz), Date.now());
  return Object.assign({ publicados: n }, status_(req));
}

/* ----------------------------------------------------------------------------
 *  Publicação
 * -------------------------------------------------------------------------- */
function rodarHora() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  const inicio = Date.now();
  try {
    empresas_().forEach(emp => {
      if (Date.now() - inicio > 4.5 * 60000) return;   // deixa o resto para a próxima hora
      try {
        if (!emp.ativo) return;
        if (!licencaOk_(emp.dono)) return;
        const hoje = hojeEm_(emp.tz);
        if (horaEm_(emp.tz) >= (emp.hora == null ? 8 : emp.hora)) publicarEmpresa_(emp, hoje, inicio);
        avisos_(emp, hoje);
      } catch (e) { log_(emp, 'erro', erroTxt_(e)); }
    });
    if (new Date().getHours() === HORA_MANUTENCAO) limpeza_();
  } finally { lock.releaseLock(); }
}

function publicarEmpresa_(emp, hoje, inicio) {
  let n = 0;
  const fila = filaLer_().filter(r => r.empresaId === emp.id && r.data === hoje && r.arquivoId);
  for (const r of fila) {
    if (Date.now() - inicio > 5 * 60000) break;
    let mudou = false;
    const querIg = emp.ig && emp.ig.ativo !== false && emp.ig.token && emp.ig.contaId;
    const querWa = emp.wa && emp.wa.ativo && emp.wa.provedor && emp.wa.token;
    if (querIg && !ok_(r.ig) && r.tentIg < MAX_TENTATIVAS) {
      mudou = true;
      try { const id = publicarInstagram_(emp, r.arquivoId); r.ig = 'OK ' + agoraTxt_() + ' ' + id; n++; emp.ig.erro = ''; log_(emp, 'instagram', 'story publicado: ' + r.nome); }
      catch (e) {
        r.tentIg++; r.ig = 'ERRO ' + erroTxt_(e);
        log_(emp, 'instagram', 'falhou (' + r.nome + '): ' + erroTxt_(e));
        if (/token|session|OAuth|expired|190/i.test(erroTxt_(e))) { emp.ig.erro = 'Reconecte o Instagram: o acesso expirou ou foi removido.'; avisarEmail_(emp, 'ig', 'Reconecte o Instagram no Confete', 'O robô não conseguiu publicar o story de aniversário de ' + r.nome + ' no Instagram porque o acesso expirou ou foi removido.\n\nAbra o app → Ajustes → Redes sociais → Conectar Instagram.'); }
      }
    }
    if (querWa && !ok_(r.wa) && r.tentWa < MAX_TENTATIVAS) {
      mudou = true;
      try { publicarStatusWhats_(emp, r.arquivoId, r.legenda); r.wa = 'OK ' + agoraTxt_(); n++; emp.wa.erro = ''; log_(emp, 'whatsapp', 'status publicado: ' + r.nome); }
      catch (e) { r.tentWa++; r.wa = 'ERRO ' + erroTxt_(e); emp.wa.erro = erroTxt_(e); log_(emp, 'whatsapp', 'falhou (' + r.nome + '): ' + erroTxt_(e)); }
    }
    if (mudou) filaGravar_(r);
  }
  salvarEmpresa_(Object.assign(empresa_(emp.id) || emp, { ig: emp.ig, wa: emp.wa, avisos: emp.avisos }));
  return n;
}

function publicarInstagram_(emp, arquivoId) {
  const arq = DriveApp.getFileById(arquivoId);
  const tk = emp.ig.token, conta = emp.ig.contaId;
  arq.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);   // a Meta baixa a imagem por um link público
  try {
    const urls = ['https://lh3.googleusercontent.com/d/' + arquivoId, 'https://drive.google.com/uc?export=download&id=' + arquivoId];
    let ultimo = 'sem resposta';
    for (const url of urls) {
      const c = json_(UrlFetchApp.fetch(GRAPH + '/' + conta + '/media', { method: 'post', payload: { media_type: 'STORIES', image_url: url, access_token: tk }, muteHttpExceptions: true }));
      if (!c.id) { ultimo = (c.error && (c.error.message + ' (' + c.error.code + ')')) || JSON.stringify(c).slice(0, 200); if (c.error && c.error.code === 190) break; continue; }
      let st = 'IN_PROGRESS';
      for (let i = 0; i < 15 && st === 'IN_PROGRESS'; i++) {
        Utilities.sleep(2000);
        st = json_(UrlFetchApp.fetch(GRAPH + '/' + c.id + '?fields=status_code&access_token=' + encodeURIComponent(tk), { muteHttpExceptions: true })).status_code || 'IN_PROGRESS';
      }
      if (st !== 'FINISHED') { ultimo = 'o Instagram não aceitou a imagem (' + st + ')'; continue; }
      const p = json_(UrlFetchApp.fetch(GRAPH + '/' + conta + '/media_publish', { method: 'post', payload: { creation_id: c.id, access_token: tk }, muteHttpExceptions: true }));
      if (!p.id) throw new Error((p.error && (p.error.message + ' (' + p.error.code + ')')) || 'publicação recusada');
      return p.id;
    }
    throw new Error(ultimo);
  } finally {
    try { arq.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (e) { }
  }
}

function publicarStatusWhats_(emp, arquivoId, legenda) {
  const w = emp.wa;
  const b64 = Utilities.base64Encode(DriveApp.getFileById(arquivoId).getBlob().getBytes());
  let r;
  if (w.provedor === 'EVOLUTION') {
    const url = w.url + '/message/sendStatus/' + encodeURIComponent(w.instancia);
    const corpo = { type: 'image', content: b64, caption: legenda || '', allContacts: true };
    r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { apikey: w.token }, payload: JSON.stringify(corpo), muteHttpExceptions: true });
    if (r.getResponseCode() === 400) {   // versões antigas da Evolution usam "statusMessage"
      r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { apikey: w.token }, payload: JSON.stringify({ statusMessage: corpo }), muteHttpExceptions: true });
    }
  } else if (w.provedor === 'ZAPI') {
    const h = w.clientToken ? { 'Client-Token': w.clientToken } : {};
    r = UrlFetchApp.fetch('https://api.z-api.io/instances/' + w.instancia + '/token/' + w.token + '/send-image-status',
      { method: 'post', contentType: 'application/json', headers: h, payload: JSON.stringify({ image: 'data:image/jpeg;base64,' + b64, caption: legenda || '' }), muteHttpExceptions: true });
  } else throw new Error('API do WhatsApp não configurada.');
  if (r.getResponseCode() >= 300) throw new Error('API do WhatsApp respondeu ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
}

/* ---------------- Avisos por e-mail ---------------- */
function avisarEmail_(emp, tipo, assunto, corpo) {
  emp.avisos = emp.avisos || {};
  const ult = Number(emp.avisos[tipo] || 0);
  if (Date.now() - ult < 3 * 86400000) return;   // no máximo a cada 3 dias
  const para = [emp.dono, emp.avisarEmail].filter((x, i, a) => x && a.indexOf(x) === i).join(',');
  if (!para) return;
  try { MailApp.sendEmail(para, assunto, corpo + '\n\n— Robô do Confete'); emp.avisos[tipo] = Date.now(); log_(emp, 'aviso', assunto); } catch (e) { }
}

function avisos_(emp, hoje) {
  if (!emp.preparadoAte || emp.preparadoAte < somarDias_(hoje, 5)) {
    avisarEmail_(emp, 'preparo', 'Abra o Confete para preparar os próximos stories',
      'Os cartões dos stories automáticos de "' + emp.nome + '" estão preparados só até ' + (emp.preparadoAte ? emp.preparadoAte.split('-').reverse().join('/') : '(nunca preparados)') +
      '.\n\nPara o robô continuar publicando sozinho, basta alguém da equipe abrir o app (ele prepara os próximos 45 dias automaticamente).');
    salvarEmpresa_(Object.assign(empresa_(emp.id) || emp, { avisos: emp.avisos }));
  }
  if (emp.ig && emp.ig.expira && emp.ig.expira - Date.now() < 10 * 86400000) {
    avisarEmail_(emp, 'expira', 'O acesso ao Instagram vai expirar', 'O acesso do robô ao Instagram de "' + emp.nome + '" vence em poucos dias. Abra o app → Ajustes → Redes sociais e toque em "Trocar conta / reconectar".');
    salvarEmpresa_(Object.assign(empresa_(emp.id) || emp, { avisos: emp.avisos }));
  }
}

/* ---------------- Limpeza diária ---------------- */
function limpeza_() {
  const fila = filaLer_();
  const corte = somarDias_(hojeEm_(), -7);
  const velhas = fila.filter(r => r.data < corte);
  velhas.forEach(r => lixeira_(r.arquivoId));
  if (velhas.length) filaApagar_(velhas.map(r => r.linha));
}

/* ----------------------------------------------------------------------------
 *  Desenvolvedor
 * -------------------------------------------------------------------------- */
function exigirDono_(req) {
  const q = quem_(req.token);
  const dono = prop_('DONO');
  if (!dono) throw new Error('Rode a função "instalar" no editor do robô primeiro.');
  if (q.email !== dono) throw new Error('Só o desenvolvedor.');
  return q;
}

function devStatus_(req) {
  exigirDono_(req);
  const fila = filaLer_();
  const hoje = hojeEm_();
  return {
    versao: VERSAO_ROBO, redirect: urlRobo_(), metaOk: metaOk_(), appId: prop_('META_APP_ID'), configId: prop_('META_CONFIG_ID'), temSecret: !!prop_('META_APP_SECRET'),
    gatilho: ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'rodarHora'),
    empresas: empresas_().map(e => ({
      nome: e.nome, dono: e.dono, ativo: !!e.ativo, hora: e.hora, instagram: e.ig && e.ig.usuario ? '@' + e.ig.usuario : '', whatsapp: e.wa && e.wa.ativo ? (e.wa.provedor || '?') : '',
      preparadoAte: e.preparadoAte || '', erro: (e.ig && e.ig.erro) || (e.wa && e.wa.erro) || '',
      hoje: fila.filter(r => r.empresaId === e.id && r.data === hoje).length
    }))
  };
}

function devConfigurar_(req) {
  const q = exigirDono_(req);
  const P = props_(), d = req.dados || {};
  if (d.appId != null) P.setProperty('META_APP_ID', String(d.appId).trim());
  if (d.configId != null) P.setProperty('META_CONFIG_ID', String(d.configId).trim());
  if (d.secret) P.setProperty('META_APP_SECRET', String(d.secret).trim());
  if (q.aud) P.setProperty('CLIENT_ID', q.aud);   // só aceita tokens do app Aniversariantes
  return devStatus_(req);
}

/* ----------------------------------------------------------------------------
 *  Central de clientes (Painel do desenvolvedor)
 *  O app de cada cliente avisa o robô quando uma empresa é aberta (resumo, sem
 *  dados das pessoas) e quando alguém pede liberação.
 * -------------------------------------------------------------------------- */
function txt_(v, n) { return String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, n || 120); }

function registrarEmpresa_(req) {
  const q = acesso_(req.token, req.empresaId, false);
  const d = req.dados || {};
  const sh = aba_('Empresas', CAB_EMPRESAS);
  const v = sh.getDataRange().getValues();
  const i = v.findIndex((l, k) => k > 0 && String(l[0]) === req.empresaId);
  const linha = [req.empresaId, txt_(d.nome), txt_(d.cidade, 80), q.dono, Number(d.aniversariantes) || 0, Number(d.ativos) || 0, Number(d.usuarios) || 0,
    d.stories ? 'SIM' : 'NAO', i > 0 ? v[i][8] : agoraTxt_(), agoraTxt_(), q.email];
  if (i > 0) sh.getRange(i + 1, 1, 1, CAB_EMPRESAS.length).setValues([linha]); else sh.appendRow(linha);
  return { ok: true };
}

function registrarPedido_(req) {
  const q = quem_(req.token);
  const d = req.dados || {};
  const sh = aba_('Pedidos', CAB_PEDIDOS);
  const v = sh.getDataRange().getValues();
  const i = v.findIndex((l, k) => k > 0 && String(l[0]).toLowerCase() === q.email);
  if (i < 0 && v.length > 1000) throw new Error('Muitos pedidos. Tente pelo WhatsApp.');
  const linha = [q.email, txt_(d.nome), txt_(d.empresa), txt_(d.cidade, 80), txt_(d.whatsapp, 30), agoraTxt_(), 'PENDENTE', agoraTxt_()];
  if (i > 0) sh.getRange(i + 1, 1, 1, CAB_PEDIDOS.length).setValues([linha]); else sh.appendRow(linha);
  if (!situacao_(q.email).ok) avisarDevPedido_(q.email, linha);
  return { ok: true };
}

function devClientes_(req) {
  exigirDono_(req);
  if (/^https?:\/\/[\w.:-]+\/[\w\/.-]*$/.test(String(req.appUrl || '')) && prop_('APP_URL') !== req.appUrl) props_().setProperty('APP_URL', req.appUrl);
  if (/^[\w-]{20,}$/.test(String(req.licencasPrivId || '')) && prop_('LICENCAS_PRIV_ID') !== req.licencasPrivId) props_().setProperty('LICENCAS_PRIV_ID', req.licencasPrivId);
  const ler = (nome, cab) => aba_(nome, cab).getDataRange().getValues().slice(1);
  const emps = ler('Empresas', CAB_EMPRESAS).filter(l => l[0]).map(l => ({
    id: String(l[0]), nome: String(l[1]), cidade: String(l[2]), dono: String(l[3]).toLowerCase(), aniversariantes: Number(l[4]) || 0,
    ativos: Number(l[5]) || 0, usuarios: Number(l[6]) || 0, stories: String(l[7]) === 'SIM', criada: String(l[8]), ultimoAcesso: String(l[9]), ultimoUsuario: String(l[10])
  }));
  const pedidos = ler('Pedidos', CAB_PEDIDOS).filter(l => l[0]).map(l => ({
    email: String(l[0]).toLowerCase(), nome: String(l[1]), empresa: String(l[2]), cidade: String(l[3]), whatsapp: String(l[4]), quando: String(l[5]), situacao: String(l[6] || 'PENDENTE')
  }));
  return { empresas: emps, pedidos: pedidos };
}

function devPedido_(req) {
  exigirDono_(req);
  const email = String(req.email || '').toLowerCase();
  const sit = ['PENDENTE', 'LIBERADO', 'DESCARTADO'].indexOf(req.situacao) >= 0 ? req.situacao : 'DESCARTADO';
  const sh = aba_('Pedidos', CAB_PEDIDOS);
  const v = sh.getDataRange().getValues();
  const i = v.findIndex((l, k) => k > 0 && String(l[0]).toLowerCase() === email);
  if (i > 0) { v[i][6] = sit; v[i][7] = agoraTxt_(); sh.getRange(i + 1, 1, 1, CAB_PEDIDOS.length).setValues([v[i].slice(0, CAB_PEDIDOS.length)]); }
  return { ok: true };
}

/* ----------------------------------------------------------------------------
 *  Liberação pelo robô (dispensa o LICENCAS_ID no site) e avisos por e-mail
 * -------------------------------------------------------------------------- */
function licenca_(req) {
  const q = quem_(req.token);
  const email = String(req.email || q.email).toLowerCase().trim();
  if (email !== q.email) {   // só pode consultar o DONO de uma empresa da qual participa
    if (!req.empresaId) throw new Error('Acesso negado.');
    const m = membro_(req.token, req.empresaId);
    if (m.dono !== email) throw new Error('Acesso negado.');
  }
  return situacao_(email);
}

function base64Url_(txt) { return Utilities.base64Encode(txt, Utilities.Charset.UTF_8).replace(/=+$/, ''); }

function avisarDevPedido_(email, l) {
  const dono = prop_('DONO'), app = prop_('APP_URL');
  if (!dono) return;
  const c = CacheService.getScriptCache(), k = 'avp_' + Utilities.base64EncodeWebSafe(email).slice(0, 200);
  if (c.get(k)) return;   // no máximo 1 e-mail por pedido a cada 6 horas
  c.put(k, '1', 21600);
  const link = app ? app + '#liberar=' + base64Url_(JSON.stringify({ e: email, n: l[1], emp: l[2], c: l[3], w: l[4] })) : '';
  const linhas = [['Nome', l[1]], ['Empresa', l[2]], ['Cidade', l[3]], ['WhatsApp', l[4]], ['E-mail', email]].filter(x => x[1]);
  const html = '<div style="font-family:Arial,sans-serif;max-width:480px">' + cabecalhoEmail_(app) +
    '<h2 style="color:#4C1D95;margin:0 0 10px">Novo pedido de liberação</h2>' +
    '<table style="border-collapse:collapse;font-size:14px">' + linhas.map(x => '<tr><td style="padding:4px 12px 4px 0;color:#5B6680">' + x[0] + '</td><td style="padding:4px 0"><b>' + x[1] + '</b></td></tr>').join('') + '</table>' +
    (link ? '<p style="margin:22px 0"><a href="' + link + '" style="background:#1F8A4C;color:#fff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:bold;display:inline-block">Abrir e liberar</a></p>' +
      '<p style="color:#5B6680;font-size:12px">O botão abre o painel do desenvolvedor já preenchido. Entre com a sua conta e toque em Liberar.</p>'
      : '<p>Abra o app → painel do desenvolvedor → aba Pedidos.</p>') + '</div>';
  try {
    MailApp.sendEmail({ to: dono, subject: 'Confete: pedido de ' + (l[1] || email) + (l[2] ? ' – ' + l[2] : ''), htmlBody: html,
      body: 'Novo pedido de liberação\n' + linhas.map(x => x[0] + ': ' + x[1]).join('\n') + (link ? '\n\nLiberar: ' + link : '') });
  } catch (e) { }
}

// Logo do app no topo dos e-mails (usa o ícone publicado no site, se o endereço do app for conhecido)
function cabecalhoEmail_(app) {
  return '<table style="margin:0 0 16px"><tr>' + (app ? '<td style="padding-right:10px"><img src="' + app + 'icones/icone-192.png" width="40" height="40" alt="" style="border-radius:10px;display:block"></td>' : '') +
    '<td style="font-size:20px;font-weight:bold;color:#3B0764">Confete</td></tr></table>';
}

function devAvisarCliente_(req) {
  exigirDono_(req);
  const email = String(req.email || '').toLowerCase().trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('E-mail inválido.');
  const app = prop_('APP_URL') || '';
  const nome = txt_(req.nome).split(' ')[0];
  const html = '<div style="font-family:Arial,sans-serif;max-width:480px">' + cabecalhoEmail_(app) +
    '<h2 style="color:#1F8A4C;margin:0 0 10px">✅ Sua conta foi liberada!</h2>' +
    '<p>Olá' + (nome ? ', ' + nome : '') + '! A conta <b>' + email + '</b> já pode usar o <b>Confete</b> 🎉.</p>' +
    (app ? '<p style="margin:22px 0"><a href="' + app + '" style="background:#6D28D9;color:#fff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:bold;display:inline-block">Abrir o Confete e cadastrar a empresa</a></p>' +
      '<p style="font-size:13px">Passo a passo: <a href="' + app + 'manual/uso.html">Guia do app</a></p>' : '') +
    '<p style="color:#5B6680;font-size:12px">Entre com a mesma conta Google (' + email + ').</p></div>';
  MailApp.sendEmail({ to: email, subject: 'Sua conta no Confete foi liberada 🎉', htmlBody: html,
    body: 'Sua conta ' + email + ' foi liberada no Confete.' + (app ? '\nAbra: ' + app + '\nGuia do app: ' + app + 'manual/uso.html' : '') });
  return { ok: true };
}


/* ============================================================================
 *  ACESSO COM USUÁRIO E SENHA (sem conta Google)
 *  O administrador ativa na empresa dele: o app compartilha a pasta da empresa
 *  com a conta do desenvolvedor (dona do robô). Quem entra com senha conversa
 *  só com o robô, que abre os dados no lugar da pessoa, sempre conferindo a
 *  sessão e deixando chegar SÓ aos arquivos daquela empresa.
 * ========================================================================== */
var SENHA_ATUAL = null;
const SESSAO_HORAS = 12;
const ITER_SENHA = 4000;

function segredo_() {
  let s = prop_('SEGREDO_SESSAO');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props_().setProperty('SEGREDO_SESSAO', s); }
  return s;
}
function b64u_(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }
function assinar_(txt) { return b64u_(Utilities.computeHmacSha256Signature(txt, segredo_())); }
function criarSessao_(d) {
  const corpo = b64u_(Utilities.newBlob(JSON.stringify(Object.assign({}, d, { x: Date.now() + SESSAO_HORAS * 3600000 }))).getBytes());
  return corpo + '.' + assinar_(corpo);
}
function validarSessao_(tk) {
  const p = String(tk || '').split('.');
  if (p.length !== 2 || assinar_(p[0]) !== p[1]) throw new Error('SESSAO_SENHA');
  let d;
  try { d = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(p[0] + '==='.slice((p[0].length + 3) % 4))).getDataAsString()); } catch (e) { throw new Error('SESSAO_SENHA'); }
  if (!d.x || d.x < Date.now()) throw new Error('SESSAO_SENHA');
  const cfg = senhaEmpresa_(d.e);
  if (!cfg || cfg.r !== d.r) throw new Error('SESSAO_SENHA');        // acesso por senha desligado
  // a cada 5 minutos confere se a pessoa continua ativa e com o mesmo perfil
  const c = CacheService.getScriptCache(), k = 'ss_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, d.e + '|' + d.u)).slice(0, 40);
  let st = c.get(k);
  if (!st) {
    const u = usuarioSenha_(d.e, d.u);
    st = u && u.ativo ? u.perfil : 'X';
    c.put(k, st, 300);
  }
  if (st === 'X') throw new Error('SESSAO_SENHA');
  d.p = st;
  if (!licencaOk_(d.d)) throw new Error('A liberação desta empresa está suspensa. Fale com o desenvolvedor.');
  return d;
}

function senhaEmpresa_(empresaId) { const c = prop_('SENHAEMP_' + empresaId); return c ? JSON.parse(c) : null; }
function codigoNovo_() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let t = 0; t < 50; t++) {
    let c = ''; for (let i = 0; i < 6; i++) c += L.charAt(Math.floor(Math.random() * L.length));
    if (!prop_('SENHACOD_' + c)) return c;
  }
  throw new Error('Não consegui gerar o código da empresa. Tente de novo.');
}

/** Lê um usuário da aba Usuarios da empresa (com a conta do robô). */
function usuarioSenha_(empresaId, usuario) {
  const sh = SpreadsheetApp.openById(empresaId).getSheetByName('Usuarios');
  if (!sh) return null;
  const v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0] || '').trim().toLowerCase() === usuario) {
      return { linha: i + 1, usuario: usuario, nome: String(v[i][1] || usuario), perfil: String(v[i][2] || '').toUpperCase() === 'ADMIN' ? 'ADMIN' : 'OPERADOR',
        ativo: !/^(n|nao|não|false|0)$/i.test(String(v[i][3] || '').trim()), hash: String(v[i][4] || ''), salt: String(v[i][5] || '') };
    }
  }
  return null;
}

/** PBKDF2-HMAC-SHA256 (um bloco de 32 bytes), igual ao WebCrypto do app. */
function pbkdf2_(senha, salt, iter) {
  const chave = Utilities.newBlob(String(senha)).getBytes();
  let u = Utilities.computeHmacSignature(Utilities.MacAlgorithm.HMAC_SHA_256, Utilities.newBlob(String(salt)).getBytes().concat([0, 0, 0, 1]), chave);
  const t = u.slice();
  for (let i = 1; i < iter; i++) {
    u = Utilities.computeHmacSignature(Utilities.MacAlgorithm.HMAC_SHA_256, u, chave);
    for (let j = 0; j < t.length; j++) t[j] ^= u[j];
  }
  return Utilities.base64Encode(t);
}
function hashSenha_(senha, salt) { return 'k2$' + ITER_SENHA + '$' + pbkdf2_(senha, salt, ITER_SENHA); }
function confereSenha_(senha, u) {
  const m = /^k2\$(\d+)\$(.+)$/.exec(u.hash || '');
  if (!m) return false;
  return pbkdf2_(senha, u.salt, Math.min(20000, Number(m[1]))) === m[2];
}
function validarSenhaNova_(s) {
  s = String(s || '');
  if (s.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
  if (s.length > 64) throw new Error('A senha é longa demais.');
}

/** O administrador (com conta Google) liga o acesso por senha da empresa dele. */
function senhaAtivar_(req) {
  const q = acesso_(req.token, req.empresaId, true);
  const raiz = String(req.raiz || '');
  if (!/^[\w-]{10,}$/.test(raiz)) throw new Error('Pasta da empresa inválida.');
  try { DriveApp.getFolderById(raiz).getName(); SpreadsheetApp.openById(req.empresaId).getName(); }
  catch (e) { throw new Error('O robô ainda não consegue abrir a pasta da empresa. Confira se ela foi compartilhada com ' + prop_('DONO') + ' e tente de novo.'); }
  if (!dentroDe_(raiz, req.empresaId)) throw new Error('A planilha da empresa não está dentro da pasta informada.');
  const atual = senhaEmpresa_(req.empresaId);
  const codigo = (atual && atual.c) || codigoNovo_();
  props_().setProperty('SENHAEMP_' + req.empresaId, JSON.stringify({ c: codigo, r: raiz, d: q.dono, n: txt_(req.nome, 80) }));
  props_().setProperty('SENHACOD_' + codigo, req.empresaId);
  return { codigo: codigo };
}
function senhaDesativar_(req) {
  acesso_(req.token, req.empresaId, true);
  const atual = senhaEmpresa_(req.empresaId);
  if (atual) { props_().deleteProperty('SENHACOD_' + atual.c); props_().deleteProperty('SENHAEMP_' + req.empresaId); }
  return { ok: true };
}

/** Entrar com código da empresa + usuário + senha. */
function senhaEntrar_(req) {
  const codigo = String(req.codigo || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const usuario = String(req.usuario || '').trim().toLowerCase();
  if (!codigo || !usuario || !req.senha) throw new Error('Preencha o código da empresa, o usuário e a senha.');
  const c = CacheService.getScriptCache(), kb = 'sb_' + Utilities.base64EncodeWebSafe(codigo + '|' + usuario).slice(0, 80);
  const erros = Number(c.get(kb) || 0);
  if (erros >= 5) throw new Error('Muitas tentativas erradas. Espere 15 minutos e tente de novo.');
  const falhou = () => { c.put(kb, String(erros + 1), 900); return new Error('Usuário ou senha incorretos.'); };
  const empresaId = prop_('SENHACOD_' + codigo);
  if (!empresaId) throw new Error('Código da empresa não encontrado. Confira com o administrador.');
  const cfg = senhaEmpresa_(empresaId);
  if (!cfg) throw new Error('O acesso com senha desta empresa está desligado.');
  if (!licencaOk_(cfg.d)) throw new Error('A liberação desta empresa está suspensa. Fale com o desenvolvedor.');
  let u;
  try { u = usuarioSenha_(empresaId, usuario); } catch (e) { throw new Error('O robô não conseguiu abrir os dados da empresa. Peça ao administrador para ativar de novo o acesso com senha.'); }
  if (!u || !u.hash || !confereSenha_(req.senha, u)) throw falhou();
  if (!u.ativo) throw new Error('Seu acesso está bloqueado. Fale com o administrador.');
  c.remove(kb);
  try { SpreadsheetApp.openById(empresaId).getSheetByName('Usuarios').getRange(u.linha, 8).setValue(Utilities.formatDate(new Date(), 'America/Porto_Velho', 'dd/MM/yyyy HH:mm')); } catch (e) { }
  return {
    sessao: criarSessao_({ e: empresaId, r: cfg.r, u: u.usuario, d: cfg.d }), empresaId: empresaId, raiz: cfg.r, codigo: codigo,
    usuario: { usuario: u.usuario, nome: u.nome, perfil: u.perfil }, empresa: cfg.n || ''
  };
}

/** Troca a própria senha (quem entrou com senha). */
function senhaTrocar_(req) {
  const S = SENHA_ATUAL || validarSessao_(req.sessao);
  const u = usuarioSenha_(S.e, S.u);
  if (!u || !confereSenha_(req.atual, u)) throw new Error('Senha atual incorreta.');
  validarSenhaNova_(req.nova);
  gravarSenha_(S.e, u.linha, req.nova);
  return { ok: true };
}
/** Um administrador define a senha de alguém da equipe (cria ou redefine). */
function senhaDefinir_(req) {
  let empresaId;
  if (SENHA_ATUAL) { if (SENHA_ATUAL.p !== 'ADMIN') throw new Error('Apenas administradores podem fazer isso.'); empresaId = SENHA_ATUAL.e; }
  else { acesso_(req.token, req.empresaId, true); empresaId = req.empresaId; if (!senhaEmpresa_(empresaId)) throw new Error('Ative primeiro o acesso com usuário e senha.'); }
  const usuario = String(req.usuario || '').trim().toLowerCase();
  validarSenhaNova_(req.senha);
  const u = usuarioSenha_(empresaId, usuario);
  if (!u) throw new Error('Usuário não encontrado. Atualize a tela.');
  gravarSenha_(empresaId, u.linha, req.senha);
  CacheService.getScriptCache().remove('ss_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, empresaId + '|' + usuario)).slice(0, 40));
  return { ok: true };
}
function gravarSenha_(empresaId, linha, senha) {
  const salt = Utilities.getUuid().replace(/-/g, '');
  SpreadsheetApp.openById(empresaId).getSheetByName('Usuarios').getRange(linha, 5, 1, 2).setValues([[hashSenha_(senha, salt), salt]]);
}

/** O arquivo/pasta "id" está dentro da pasta "raiz"? (sobe até 8 níveis; guarda a resposta por 6 h) */
function dentroDe_(raiz, id) {
  if (!id) return false;
  if (id === raiz) return true;
  const c = CacheService.getScriptCache(), k = 'dt_' + raiz.slice(-12) + '_' + id;
  const s = c.get(k); if (s) return s === 'S';
  let ok = false;
  try {
    let atuais = [id];
    for (let n = 0; n < 8 && atuais.length && !ok; n++) {
      const prox = [];
      atuais.forEach(x => {
        let it;
        try { it = DriveApp.getFileById(x).getParents(); } catch (e) { try { it = DriveApp.getFolderById(x).getParents(); } catch (e2) { it = null; } }
        while (it && it.hasNext()) { const p = it.next().getId(); if (p === raiz) ok = true; else prox.push(p); }
      });
      atuais = prox;
    }
  } catch (e) { ok = false; }
  c.put(k, ok ? 'S' : 'N', 21600);
  return ok;
}

/** Chamadas do app (Planilhas e Drive) feitas pelo robô para quem entrou com senha. */
function proxy_(req) {
  const S = SENHA_ATUAL || validarSessao_(req.sessao);
  const url = String(req.url || ''), metodo = String(req.metodo || 'GET').toUpperCase();
  const corpo = req.corpo == null ? '' : String(req.corpo);
  permitirProxy_(S, url, metodo, corpo, req.upload);
  const op = { method: metodo.toLowerCase(), muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } };
  if (req.upload) {
    const fronteira = 'confete' + Date.now();
    const ini = Utilities.newBlob('--' + fronteira + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(req.upload.meta) +
      '\r\n--' + fronteira + '\r\nContent-Type: ' + (req.upload.mime || 'application/octet-stream') + '\r\n\r\n').getBytes();
    const fim = Utilities.newBlob('\r\n--' + fronteira + '--').getBytes();
    op.payload = ini.concat(Utilities.base64Decode(req.upload.b64), fim);
    op.contentType = 'multipart/related; boundary=' + fronteira;
  } else if (metodo !== 'GET' && metodo !== 'DELETE') {
    op.payload = corpo; op.contentType = req.ct || 'application/json';
  }
  const r = UrlFetchApp.fetch(url, op);
  const ct = String(r.getHeaders()['Content-Type'] || r.getHeaders()['content-type'] || '');
  const out = { s: r.getResponseCode(), ct: ct };
  if (/json|text|xml/i.test(ct) || !ct) out.t = r.getContentText(); else out.b64 = Utilities.base64Encode(r.getContent());
  return out;
}
function param_(url, nome) {
  const m = new RegExp('[?&]' + nome + '=([^&]*)').exec(url);
  return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
}
function permitirProxy_(S, url, metodo, corpo, upload) {
  const negar = () => { throw new Error('Acesso negado a este arquivo.'); };
  const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets/', DRIVE = 'https://www.googleapis.com/drive/v3/files', UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
  const dentro = id => id === S.e || dentroDe_(S.r, id);
  const textoTodo = (function () { try { return decodeURIComponent(url) + ' ' + corpo; } catch (e) { return url + ' ' + corpo; } })();
  if (url.indexOf(SHEETS) === 0) {
    const id = url.slice(SHEETS.length).split(/[/?:]/)[0];
    if (id !== S.e) negar();
    if (S.p !== 'ADMIN' && /Usuarios/i.test(textoTodo)) negar();   // a lista de usuários (com as senhas) é só para administradores
    return;
  }
  if (url.indexOf(UPLOAD) === 0) {
    const pais = (upload && upload.meta && upload.meta.parents) || [];
    if (!pais.length || !pais.every(dentro)) negar();
    return;
  }
  if (url.indexOf(DRIVE) === 0) {
    const resto = url.slice(DRIVE.length);
    if (/^\/[\w-]+\/permissions/.test(resto)) negar();                 // compartilhar continua só com conta Google
    if (/^\/[\w-]+/.test(resto)) {
      const id = resto.slice(1).split(/[/?]/)[0];
      if (!dentro(id)) negar();
      const add = param_(url, 'addParents');
      if (add && !add.split(',').every(dentro)) negar();
      if (/\/copy/.test(resto)) { let b = {}; try { b = JSON.parse(corpo || '{}'); } catch (e) { } if (b.parents && !b.parents.every(dentro)) negar(); }
      return;
    }
    if (metodo === 'GET') {                                            // listagem: só dentro de pastas da empresa
      const ids = []; const q = param_(url, 'q'); const re = /'([\w-]+)'\s+in\s+parents/g; let m;
      while ((m = re.exec(q))) ids.push(m[1]);
      if (!ids.length || !ids.every(dentro)) negar();
      return;
    }
    if (metodo === 'POST') {                                           // criar pasta/arquivo
      let b = {}; try { b = JSON.parse(corpo || '{}'); } catch (e) { }
      if (!b.parents || !b.parents.length || !b.parents.every(dentro)) negar();
      return;
    }
  }
  negar();
}
