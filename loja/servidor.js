/* ==========================================================================
 *  Aniversariantes – versão online (GitHub Pages)
 *  "Servidor" que roda no navegador: lê e grava na planilha e na pasta do
 *  CLIENTE (Google Drive dele), usando a conta Google com que ele entrou.
 *
 *  As funções puras (datas, mensagens, cores, telefone…) e as constantes
 *  (colunas, configurações padrão, mensagens padrão) vêm do Code.gs e são
 *  injetadas pelo build-loja.js, para as duas versões ficarem iguais.
 * ========================================================================== */

const API = {
  SHEETS: 'https://sheets.googleapis.com/v4/spreadsheets',
  DRIVE: 'https://www.googleapis.com/drive/v3/files',
  UPLOAD: 'https://www.googleapis.com/upload/drive/v3/files',
  USERINFO: 'https://www.googleapis.com/oauth2/v3/userinfo'
};
const PASTA_MIME = 'application/vnd.google-apps.folder';
const PLANILHA_MIME = 'application/vnd.google-apps.spreadsheet';

/* Estado da sessão (preenchido pela loja-ui.js) */
const G = { token: '', exp: 0, email: '', nome: '' };          // conta Google
const EMP = { id: '', sheetIds: {}, cfg: null, dono: '' };       // empresa (planilha) aberta
const SESSAO = { ok: false, usuario: null };                    // passou pelo PIN?
const CACHE_FOTOS = {};                                          // fotoId -> dataURL

/* ---------------- Datas no fuso do aparelho ---------------- */
function hojePartes_() { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()]; }
function tz_() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Porto_Velho'; } catch (e) { return 'America/Porto_Velho'; } }
function agoraTexto_() {
  const d = new Date();
  return pad_(d.getDate()) + '/' + pad_(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad_(d.getHours()) + ':' + pad_(d.getMinutes()) + ':' + pad_(d.getSeconds());
}
function hojeTexto_() { const p = hojePartes_(); return pad_(p[2]) + '/' + pad_(p[1]) + '/' + p[0]; }

/* ---------------- Chamadas ao Google ---------------- */
async function gfetch(url, opt) {
  opt = opt || {};
  if (modoSenha_()) return proxyFetch_(url, opt);   // entrou com usuário e senha: o robô fala com o Google
  if (!G.token || Date.now() > G.exp - 30000) throw new Error('SESSAO_GOOGLE');
  opt.headers = Object.assign({ Authorization: 'Bearer ' + G.token }, opt.headers || {});
  if (opt.json !== undefined) { opt.body = JSON.stringify(opt.json); opt.headers['Content-Type'] = 'application/json'; delete opt.json; }
  let r;
  try { r = await fetch(url, opt); } catch (e) { throw new Error('Sem conexão com a internet. Verifique e tente de novo.'); }
  if (r.status === 401) throw new Error('SESSAO_GOOGLE');
  if (!r.ok) {
    let msg = r.status + '';
    try { const j = await r.json(); msg = (j.error && (j.error.message || j.error)) || msg; } catch (e) { }
    if (r.status === 403 || r.status === 404) msg = 'Sem acesso a este arquivo no Google Drive (' + msg + ').';
    throw new Error(msg);
  }
  if (opt.bruto) return r;
  const ct = r.headers.get('content-type') || '';
  return ct.indexOf('json') >= 0 ? r.json() : r.text();
}

/* ---------------- Acesso com usuário e senha (sem conta Google) ----------------
 * Quem entra com senha não tem token do Google: cada chamada às Planilhas/Drive
 * vai para o robô, que confere a sessão e só abre os arquivos desta empresa. */
let SENHA = null;   // { sessao, empresaId, raiz, codigo, usuario: {usuario, nome, perfil}, exp }
function modoSenha_() { return !!(SENHA && SENHA.sessao); }
function b64ParaBytes_(b64) { const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; }
async function blobB64_(blob) { const u = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(blob); }); return String(u).split(',')[1] || ''; }
async function roboPost_(corpo) {
  if (!CFG_LOJA.ROBO_URL) throw new Error('O acesso com usuário e senha ainda não foi ativado pelo desenvolvedor do app.');
  let r;
  try { r = await fetch(CFG_LOJA.ROBO_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo) }); }
  catch (e) { throw new Error('Sem conexão com a internet. Verifique e tente de novo.'); }
  let j;
  try { j = await r.json(); } catch (e) { throw new Error('O servidor do app respondeu de um jeito inesperado (' + r.status + '). Tente de novo em instantes.'); }
  if (!j.ok) throw new Error(j.erro === 'Ação desconhecida.' ? 'O robô do app está desatualizado. Peça ao desenvolvedor para publicá-lo de novo.' : (j.erro || 'Erro no servidor do app.'));
  return j.r;
}
async function proxyFetch_(url, opt) {
  const corpo = { acao: 'p', sessao: SENHA.sessao, url: url, metodo: (opt.method || 'GET').toUpperCase() };
  if (opt.json !== undefined) { corpo.corpo = JSON.stringify(opt.json); corpo.ct = 'application/json'; }
  else if (typeof FormData !== 'undefined' && opt.body instanceof FormData) {
    const meta = JSON.parse(await opt.body.get('metadata').text()), arq = opt.body.get('file');
    corpo.upload = { meta: meta, mime: arq.type || 'application/octet-stream', b64: await blobB64_(arq) };
  } else if (typeof opt.body === 'string') { corpo.corpo = opt.body; corpo.ct = (opt.headers || {})['Content-Type'] || 'text/plain'; }
  const r = await roboPost_(corpo);
  if (r.s >= 400) {
    let msg = r.s + '';
    try { const j = JSON.parse(r.t); msg = (j.error && (j.error.message || j.error)) || msg; } catch (e) { }
    if (r.s === 403 || r.s === 404) msg = 'Sem acesso a este arquivo no Google Drive (' + msg + ').';
    throw new Error(msg);
  }
  if (opt.bruto) return new Response(r.b64 != null ? b64ParaBytes_(r.b64) : (r.t || ''), { status: 200, headers: { 'content-type': r.ct || 'application/octet-stream' } });
  if (/json/.test(r.ct || '')) return JSON.parse(r.t || '{}');
  return r.t || '';
}
/** Entra com o código da empresa + usuário + senha e abre a empresa. */
async function entrarComSenha_(codigo, usuario, senha) {
  const r = await roboPost_({ acao: 'senhaEntrar', codigo: codigo, usuario: usuario, senha: senha });
  SENHA = { sessao: r.sessao, empresaId: r.empresaId, raiz: r.raiz, codigo: r.codigo, usuario: r.usuario, empresa: r.empresa, exp: Date.now() + 11.5 * 3600000 };
  await retomarSenha_();
  return SENHA;
}
/** Abre a empresa com a sessão de senha já existente (ao entrar ou ao reabrir o app). */
async function retomarSenha_() {
  EMP.id = SENHA.empresaId; EMP.cfg = null; EMP.dono = '';
  await carregarEstruturaPlanilha_();
  SESSAO.ok = true; SESSAO.usuario = Object.assign({}, SENHA.usuario, { senha: true });
}
function sairSenha_() { SENHA = null; SESSAO.ok = false; SESSAO.usuario = null; EMP.id = ''; EMP.cfg = null; }

async function contaGoogle_() {
  const u = await gfetch(API.USERINFO);
  G.email = String(u.email || '').toLowerCase();
  G.nome = u.name || G.email;
  return { email: G.email, nome: G.nome, foto: u.picture || '' };
}

/* ---------------- Drive ---------------- */
async function criarPasta_(nome, paiId) {
  return gfetch(API.DRIVE + '?fields=id,name', { method: 'POST', json: { name: nome, mimeType: PASTA_MIME, parents: paiId ? [paiId] : undefined } });
}
async function infoArquivo_(id, campos) {
  return gfetch(API.DRIVE + '/' + id + '?supportsAllDrives=true&fields=' + encodeURIComponent(campos || 'id,name,mimeType,parents,trashed,owners(emailAddress),capabilities(canEdit)'));
}
async function existeArquivo_(id) {
  if (!id) return false;
  try { const f = await infoArquivo_(id, 'id,trashed'); return !f.trashed; } catch (e) { return false; }
}
async function moverPara_(id, paiId) {
  const f = await infoArquivo_(id, 'parents');
  const remover = (f.parents || []).filter(p => p !== paiId).join(',');
  return gfetch(API.DRIVE + '/' + id + '?supportsAllDrives=true&addParents=' + paiId + (remover ? '&removeParents=' + remover : '') + '&fields=id', { method: 'PATCH', json: {} });
}
async function lixeira_(id) {
  if (!id) return;
  try { await gfetch(API.DRIVE + '/' + id + '?supportsAllDrives=true', { method: 'PATCH', json: { trashed: true } }); } catch (e) { }
}
function dataUrlParaBlob_(dataUrl) {
  const m = String(dataUrl).match(/^data:([\w/+.-]+);base64,(.+)$/);
  if (!m) throw new Error('Imagem inválida.');
  const bin = atob(m[2]); const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: m[1] });
}
async function enviarImagem_(dataUrl, nome, paiId) {
  const blob = dataUrlParaBlob_(dataUrl);
  const corpo = new FormData();
  corpo.append('metadata', new Blob([JSON.stringify({ name: nome, parents: [paiId] })], { type: 'application/json' }));
  corpo.append('file', blob);
  const r = await gfetch(API.UPLOAD + '?uploadType=multipart&supportsAllDrives=true&fields=id', { method: 'POST', body: corpo });
  return r.id;
}
async function baixarDataUrl_(id) {
  if (!id) return '';
  if (CACHE_FOTOS[id]) return CACHE_FOTOS[id];
  try {
    const r = await gfetch(API.DRIVE + '/' + id + '?alt=media&supportsAllDrives=true', { bruto: true });
    const blob = await r.blob();
    const url = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(blob); });
    CACHE_FOTOS[id] = url;
    return url;
  } catch (e) { if (String(e.message).includes('SESSAO_GOOGLE')) throw e; return ''; }
}
async function compartilhar_(id, email, avisar, mensagem) {
  return gfetch(API.DRIVE + '/' + id + '/permissions?supportsAllDrives=true&sendNotificationEmail=' + (avisar ? 'true' : 'false') +
    (avisar && mensagem ? '&emailMessage=' + encodeURIComponent(mensagem) : ''), { method: 'POST', json: { role: 'writer', type: 'user', emailAddress: email } });
}
async function descompartilhar_(id, email) {
  try {
    const l = await gfetch(API.DRIVE + '/' + id + '/permissions?supportsAllDrives=true&fields=permissions(id,emailAddress,role)');
    const p = (l.permissions || []).find(x => String(x.emailAddress || '').toLowerCase() === email && x.role !== 'owner');
    if (p) await gfetch(API.DRIVE + '/' + id + '/permissions/' + p.id + '?supportsAllDrives=true', { method: 'DELETE' });
  } catch (e) { }
}

/* Planilhas do app que esta conta consegue abrir (criadas pelo app ou escolhidas no seletor) */
async function listarEmpresas_() {
  const q = "mimeType='" + PLANILHA_MIME + "' and trashed=false and appProperties has { key='aniversariantes' and value='planilha' }";
  const r = await gfetch(API.DRIVE + '?q=' + encodeURIComponent(q) + '&fields=files(id,name,owners(emailAddress))&pageSize=50&supportsAllDrives=true&includeItemsFromAllDrives=true');
  return (r.files || []).map(f => ({ id: f.id, nome: f.name.replace(/^Aniversariantes\s*[–-]\s*/, ''), dono: ((f.owners || [])[0] || {}).emailAddress || '' }));
}

/* ---------------- Planilha ---------------- */
const ABAS_APP = [ABA.FUNC, ABA.CFG, ABA.MSG, ABA.LOG, ABA.USR];
function intervalo_(aba, a1) { return encodeURIComponent("'" + aba + "'!" + (a1 || 'A:Z')); }
function celula_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v;   // evita fórmulas
  return v;
}

async function carregarEstruturaPlanilha_() {
  const r = await gfetch(API.SHEETS + '/' + EMP.id + '?fields=properties.title,sheets.properties(sheetId,title)');
  EMP.sheetIds = {};
  (r.sheets || []).forEach(s => EMP.sheetIds[s.properties.title] = s.properties.sheetId);
  EMP.titulo = r.properties.title;
  const faltam = ABAS_APP.filter(a => EMP.sheetIds[a] === undefined);
  if (faltam.length === ABAS_APP.length) throw new Error('Esta planilha não é do app Aniversariantes.');
  if (faltam.length) {
    const resp = await gfetch(API.SHEETS + '/' + EMP.id + ':batchUpdate', { method: 'POST', json: { requests: faltam.map(t => ({ addSheet: { properties: { title: t } } })) } });
    (resp.replies || []).forEach(rp => { const p = rp.addSheet.properties; EMP.sheetIds[p.title] = p.sheetId; });
    for (const t of faltam) await gravarCabecalho_(t);
  }
}
function cabecalhoDe_(aba) {
  return { [ABA.FUNC]: CAB_FUNC, [ABA.CFG]: ['Chave', 'Valor', 'Descrição'], [ABA.MSG]: ['Tipo', 'Texto'], [ABA.LOG]: CAB_LOG, [ABA.USR]: CAB_USR }[aba];
}
async function gravarCabecalho_(aba) {
  const cab = cabecalhoDe_(aba);
  await gfetch(API.SHEETS + '/' + EMP.id + '/values/' + intervalo_(aba, 'A1') + '?valueInputOption=RAW', { method: 'PUT', json: { values: [cab] } });
}
async function lerAba_(aba) {
  const r = await gfetch(API.SHEETS + '/' + EMP.id + '/values/' + intervalo_(aba) + '?valueRenderOption=FORMATTED_VALUE');
  return r.values || [];
}
async function gravarLinha_(aba, linha, valores) {
  return gfetch(API.SHEETS + '/' + EMP.id + '/values/' + intervalo_(aba, 'A' + linha) + '?valueInputOption=USER_ENTERED',
    { method: 'PUT', json: { values: [valores.map(celula_)] } });
}
async function gravarCelulas_(lista) { // lista: [{aba, a1, valor}]
  if (!lista.length) return;
  return gfetch(API.SHEETS + '/' + EMP.id + '/values:batchUpdate', {
    method: 'POST', json: { valueInputOption: 'USER_ENTERED', data: lista.map(c => ({ range: "'" + c.aba + "'!" + c.a1, values: [[celula_(c.valor)]] })) }
  });
}
async function anexar_(aba, valores) {
  return gfetch(API.SHEETS + '/' + EMP.id + '/values/' + intervalo_(aba, 'A1') + ':append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS',
    { method: 'POST', json: { values: [valores.map(celula_)] } });
}
async function excluirLinha_(aba, linha) {
  return gfetch(API.SHEETS + '/' + EMP.id + ':batchUpdate', {
    method: 'POST', json: { requests: [{ deleteDimension: { range: { sheetId: EMP.sheetIds[aba], dimension: 'ROWS', startIndex: linha - 1, endIndex: linha } } }] }
  });
}
async function substituirDados_(aba, linhas) {
  await gfetch(API.SHEETS + '/' + EMP.id + '/values/' + intervalo_(aba, 'A2:Z') + ':clear', { method: 'POST', json: {} });
  if (linhas.length) await gfetch(API.SHEETS + '/' + EMP.id + '/values/' + intervalo_(aba, 'A2') + '?valueInputOption=USER_ENTERED',
    { method: 'PUT', json: { values: linhas.map(l => l.map(celula_)) } });
}

/* ---------------- Configurações ---------------- */
async function getConfigAsync_(forcar) {
  if (EMP.cfg && !forcar) return EMP.cfg;
  const v = await lerAba_(ABA.CFG);
  const cfg = {}; const linhas = {};
  CONFIG_PADRAO.forEach(r => cfg[r[0]] = String(r[1]));
  v.slice(1).forEach((r, i) => { if (r[0]) { const k = String(r[0]).trim(); cfg[k] = String(r[1] == null ? '' : r[1]).trim(); linhas[k] = i + 2; } });
  ['API_PROVEDOR', 'ENVIAR_PESSOAL', 'ENVIAR_GRUPO', 'ENVIO_AUTOMATICO'].forEach(k => cfg[k] = (cfg[k] || '').toUpperCase());
  cfg.COR_PRIMARIA = corValida_(cfg.COR_PRIMARIA, '#0E2A5A');
  cfg.COR_DESTAQUE = corValida_(cfg.COR_DESTAQUE, '#F4C542');
  Object.defineProperty(cfg, '_linhas', { value: linhas, enumerable: false });
  EMP.cfg = cfg;
  return cfg;
}
async function setConfigs_(obj) {
  const cfg = await getConfigAsync_();
  const celulas = [], novos = [];
  Object.keys(obj).forEach(k => {
    const v = obj[k] == null ? '' : String(obj[k]);
    if (cfg._linhas[k]) celulas.push({ aba: ABA.CFG, a1: 'B' + cfg._linhas[k], valor: v });
    else { const d = (CONFIG_PADRAO.find(c => c[0] === k) || [])[2] || ''; novos.push([k, v, d]); }
  });
  await gravarCelulas_(celulas);
  for (const n of novos) await anexar_(ABA.CFG, n);
  EMP.cfg = null;
  return getConfigAsync_();
}

/* ---------------- Colaboradores ---------------- */
async function lerFuncionariosAsync_() {
  const v = await lerAba_(ABA.FUNC);
  // Planilha de versão anterior: completa o cabeçalho com as colunas novas (autorização etc.)
  if (v[0] && v[0].length < CAB_FUNC.length && String(v[0][0]).trim() === CAB_FUNC[0]) { try { await gravarCabecalho_(ABA.FUNC); } catch (e) { } }
  const lista = [];
  const correcoes = [];
  v.slice(1).forEach((r0, i) => {
    const r = CAB_FUNC.map((_, j) => r0[j] == null ? '' : r0[j]);
    if (!String(r[1]).trim()) return;
    if (!String(r[0]).trim()) { r[0] = 'F' + (Date.now() + i).toString(36); correcoes.push({ aba: ABA.FUNC, a1: 'A' + (i + 2), valor: r[0] }); }
    if (!String(r[11]).trim()) { r[11] = 'SIM'; correcoes.push({ aba: ABA.FUNC, a1: 'L' + (i + 2), valor: 'SIM' }); }
    const d = parseData_(r[3]);
    lista.push({
      linha: i + 2, id: String(r[0]).trim(), nome: String(r[1]).trim(), apelido: String(r[2]).trim(),
      nascimento: d ? d.iso : '', diaMes: d ? pad_(d.d) + '/' + pad_(d.m) : '',
      dia: d ? d.d : null, mes: d ? d.m : null, ano: d ? d.y : null,
      cargo: String(r[4]).trim(), setor: String(r[5]).trim(), whatsapp: String(r[6]).trim(),
      instagram: limparUsuario_(r[7]), facebook: limparUsuario_(r[8]), fotoId: extrairId_(r[9]),
      msgCustom: String(r[10] || '').trim(), ativo: !/^(n|nao|não|false|0|inativo)$/i.test(String(r[11]).trim()),
      fotoMini: /^data:image\//.test(String(r[12])) ? String(r[12]) : '',
      sexo: normalizarSexo_(r[13]), modelo: NOMES_MODELOS[String(r[14]).trim()] ? String(r[14]).trim() : '',
      autImagem: normalizarAut_(r[15]), autDivulga: normalizarAut_(r[16]), autData: (parseData_(r[17]) || {}).iso || '', termoId: extrairId_(r[18])
    });
  });
  if (correcoes.length) { try { await gravarCelulas_(correcoes); } catch (e) { } }
  return lista;
}
async function buscarFuncAsync_(id) {
  const f = (await lerFuncionariosAsync_()).find(x => x.id === String(id));
  if (!f) throw new Error('Colaborador não encontrado. Atualize a tela.');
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
async function lerMensagensAsync_() {
  const out = { PESSOAL: [], GRUPO: [] };
  (await lerAba_(ABA.MSG)).slice(1).forEach(r => {
    const t = String(r[0] || '').trim().toUpperCase(), txt = String(r[1] || '').trim();
    if (txt && out[t]) out[t].push(txt);
  });
  return out;
}

/* ---------------- Usuários (e-mail Google + PIN) ---------------- */
async function lerUsuariosAsync_() {
  return (await lerAba_(ABA.USR)).slice(1).map((r, i) => ({
    linha: i + 2, usuario: String(r[0] || '').trim().toLowerCase(), nome: String(r[1] || '').trim(),
    perfil: String(r[2] || '').trim().toUpperCase() === 'ADMIN' ? 'ADMIN' : 'OPERADOR',
    ativo: !/^(n|nao|não|false|0)$/i.test(String(r[3] || '').trim()),
    hash: String(r[4] || ''), salt: String(r[5] || ''), ultimo: String(r[7] || '')
  })).filter(u => u.usuario);
}
async function hashPin_(pin, salt) {
  const enc = new TextEncoder();
  const chave = await crypto.subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' }, chave, 256);
  return 'p2$' + btoa(String.fromCharCode.apply(null, new Uint8Array(bits)));
}
function novoSalt_() { const a = new Uint8Array(16); crypto.getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); }
function validarPin_(pin) { if (!/^\d{4,8}$/.test(String(pin || ''))) throw new Error('O PIN deve ter de 4 a 8 números.'); }
async function gravarPin_(u, pin) {
  validarPin_(pin);
  const salt = novoSalt_();
  const h = await hashPin_(pin, salt);
  await gravarCelulas_([{ aba: ABA.USR, a1: 'E' + u.linha, valor: h }, { aba: ABA.USR, a1: 'F' + u.linha, valor: salt }]);
  return { hash: h, salt: salt };
}
function exigir_(admin) {
  if (!SESSAO.ok || !SESSAO.usuario) throw new Error('SESSAO_EXPIRADA');
  if (admin && SESSAO.usuario.perfil !== 'ADMIN') throw new Error('Apenas administradores podem fazer isso.');
  return SESSAO.usuario;
}

/* ---------------- Histórico ---------------- */
async function registrar_(f, canal, destino, status, detalhe) {
  try { await anexar_(ABA.LOG, [agoraTexto_(), f.id, f.nome, canal, String(destino || ''), status, String(detalhe || '').slice(0, 500), (SESSAO.usuario || {}).usuario || '']); } catch (e) { }
}
async function logHojeAsync_() {
  const out = {}; const hoje = hojeTexto_();
  (await lerAba_(ABA.LOG)).slice(1).forEach(r => {
    if (String(r[0] || '').slice(0, 10) !== hoje) return;
    const id = String(r[1]), canal = String(r[3]), st = String(r[5]);
    out[id] = out[id] || {};
    if (out[id][canal] !== 'ENVIADO' && out[id][canal] !== 'MANUAL') out[id][canal] = st;
  });
  return out;
}

/* ---------------- WhatsApp (API chamada direto do navegador) ---------------- */
async function enviarWhatsAsync_(cfg, destino, legenda, dataUrlImagem) {
  const b64 = dataUrlImagem ? String(dataUrlImagem).split(',')[1] : null;
  const mime = dataUrlImagem ? String(dataUrlImagem).slice(5, String(dataUrlImagem).indexOf(';')) : '';
  let url, corpo, headers = { 'Content-Type': 'application/json' };
  if (cfg.API_PROVEDOR === 'EVOLUTION') {
    const base = cfg.API_URL.replace(/\/+$/, ''), inst = encodeURIComponent(cfg.API_INSTANCIA);
    headers.apikey = cfg.API_TOKEN;
    if (b64) { url = base + '/message/sendMedia/' + inst; corpo = { number: destino, mediatype: 'image', mimetype: mime, caption: legenda, media: b64, fileName: 'aniversario.jpg' }; }
    else { url = base + '/message/sendText/' + inst; corpo = { number: destino, text: legenda }; }
  } else if (cfg.API_PROVEDOR === 'ZAPI') {
    const base = 'https://api.z-api.io/instances/' + cfg.API_INSTANCIA + '/token/' + cfg.API_TOKEN;
    if (cfg.API_CLIENT_TOKEN) headers['Client-Token'] = cfg.API_CLIENT_TOKEN;
    if (b64) { url = base + '/send-image'; corpo = { phone: destino, image: dataUrlImagem, caption: legenda }; }
    else { url = base + '/send-text'; corpo = { phone: destino, message: legenda }; }
  } else throw new Error('API do WhatsApp não configurada (Ajustes → WhatsApp).');
  let r;
  try { r = await fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(corpo) }); }
  catch (e) { throw new Error('O servidor da API do WhatsApp não aceitou a conexão a partir do navegador (CORS). Libere o endereço deste app na configuração da API ou use o envio manual.'); }
  if (!r.ok) throw new Error('API respondeu ' + r.status + ': ' + (await r.text()).slice(0, 300));
  return true;
}

/* ---------------- Cópia de segurança (no Drive do cliente) ---------------- */
async function fazerBackupAsync_(forcar, preservarId) {
  const cfg = await getConfigAsync_();
  const ultimo = Number(cfg.BACKUP_ULTIMO || 0);
  if (!forcar && Date.now() - ultimo < 7 * 86400000) return null;
  let pasta = cfg.PASTA_BACKUPS_ID;
  if (!(await existeArquivo_(pasta))) { pasta = (await criarPasta_('Cópias de segurança', cfg.PASTA_RAIZ_ID)).id; }
  const agora = new Date();
  const nome = 'Cópia ' + (EMP.titulo || 'Aniversariantes') + ' – ' + pad_(agora.getDate()) + '-' + pad_(agora.getMonth() + 1) + '-' + agora.getFullYear() + ' ' + pad_(agora.getHours()) + 'h' + pad_(agora.getMinutes());
  const copia = await gfetch(API.DRIVE + '/' + EMP.id + '/copy?supportsAllDrives=true&fields=id,name', { method: 'POST', json: { name: nome, parents: [pasta] } });
  await setConfigs_({ PASTA_BACKUPS_ID: pasta, BACKUP_ULTIMO: String(Date.now()) });
  try {
    const l = await gfetch(API.DRIVE + '?q=' + encodeURIComponent("'" + pasta + "' in parents and trashed=false") + '&orderBy=createdTime desc&fields=files(id)&pageSize=100&supportsAllDrives=true&includeItemsFromAllDrives=true');
    for (const f of (l.files || []).filter(x => x.id !== preservarId).slice(12)) await lixeira_(f.id);
  } catch (e) { }
  return copia;
}

/* ---------------- Cartão (desenhado no navegador: cartao-canvas.js) ---------------- */
async function gerarCartaoAsync_(f, cfg, quando) {
  const sexo = sexoDe_(f), num = modeloDe_(f, cfg);
  const p = paleta_(cfg, sexo);
  const titulo = cfg.CARTAO_TITULO || 'Feliz Aniversário!';
  const dataUrl = await desenharCartao({
    num: num, sexo: sexo, cores: { fundo: p.fundo, destaque: p.destaque, acento: p.acento },
    intensidade: intensidadeFundo_(cfg), titulo: titulo,
    saudacao: preencher_(cfg['SAUDACAO_' + sexo] || 'Parabéns, {primeiro_nome}!', f, cfg),
    frase: cfg.FRASE_CARTAO || '', empresa: cfg.INSTITUICAO || '', cidade: cfg.EMPRESA_CIDADE || '',
    data: (cfg.EMPRESA_CIDADE ? cfg.EMPRESA_CIDADE + ', ' : '') + (quando ? quando.getDate() + ' de ' + MESES[quando.getMonth()] + ' de ' + quando.getFullYear() : dataExtenso_()),
    nome: nomeCartao_(f), cargo: f.cargo || f.setor || '',
    foto: f.autImagem === 'NAO' ? null : await baixarDataUrl_(f.fotoId), logo: await baixarDataUrl_(cfg.LOGO_ID)
  });
  return { dataUrl: dataUrl, nome: 'cartao_' + hojePartes_().map(pad_).join('') + '_' + f.id + '.jpg' };
}

/* ==========================================================================
 *  FUNÇÕES CHAMADAS PELAS TELAS (mesmos nomes e respostas da versão Apps Script)
 *  O primeiro argumento (token) é ignorado: a sessão é a do PIN.
 * ========================================================================== */
const SERV = {};

SERV.api_estado = async function () {
  const cfg = await getConfigAsync_();
  return {
    versao: 'online', temUsuarios: true,
    empresa: { nome: cfg.INSTITUICAO || '', cidade: cfg.EMPRESA_CIDADE || '', corPrimaria: cfg.COR_PRIMARIA, corDestaque: cfg.COR_DESTAQUE, logo: await baixarDataUrl_(cfg.LOGO_ID) }
  };
};

SERV.api_logout = async function () { SESSAO.ok = false; return { ok: true }; };
SERV.api_eu = async function () { const u = exigir_(); return { usuario: u.usuario, nome: u.nome, perfil: u.perfil }; };

SERV.api_inicio = async function () {
  const eu = exigir_();
  const [cfg, funcs, log, modelos] = await Promise.all([getConfigAsync_(), lerFuncionariosAsync_(), logHojeAsync_(), lerMensagensAsync_()]);
  const hoje = [], proximos = [];
  funcs.filter(f => f.ativo).forEach(f => {
    const d = diasAte_(f);
    if (d === null) return;
    if (d === 0) hoje.push(Object.assign(resumo_(f), { msgPessoal: montarMensagem_(f, 'PESSOAL', cfg, modelos), msgGrupo: montarMensagem_(f, 'GRUPO', cfg, modelos), enviados: log[f.id] || {} }));
    else if (d <= 31) proximos.push(Object.assign(resumo_(f), { dias: d }));
  });
  proximos.sort((a, b) => a.dias - b.dias);
  fazerBackupAsync_(false).catch(() => { });
  return {
    usuario: { usuario: eu.usuario, nome: eu.nome, perfil: eu.perfil }, dataHoje: dataExtenso_(),
    apiAtiva: apiAtiva_(cfg), autoAtivo: false, horaEnvio: cfg.HORA_ENVIO,
    grupo: { nome: cfg.GRUPO_NOME, temId: !!cfg.GRUPO_WHATSAPP_ID, link: cfg.GRUPO_LINK }, hoje: hoje, proximos: proximos
  };
};

SERV.api_cartao = async function (t, id) { exigir_(); return gerarCartaoAsync_(await buscarFuncAsync_(id), await getConfigAsync_()); };

SERV.api_cartaoTeste = async function (t, num, sexo) {
  exigir_(true);
  const cfg = await getConfigAsync_();
  sexo = sexo === 'F' || sexo === 'M' ? sexo : 'N';
  const todos = (await lerFuncionariosAsync_()).filter(f => f.ativo);
  let f = todos.find(x => x.sexo === sexo && x.fotoId) || todos.find(x => x.fotoId) || todos[0];
  f = Object.assign({}, f || { id: 'TESTE', nome: sexo === 'F' ? 'Maria da Silva' : 'João da Silva', apelido: '', cargo: 'Cargo do colaborador', setor: '', fotoId: '' },
    { sexo: sexo, modelo: NOMES_MODELOS[num] ? num : '' });
  const r = await gerarCartaoAsync_(f, cfg);
  return { dataUrl: r.dataUrl, nome: r.nome, usou: f.nome };
};

SERV.api_enviar = async function (t, id, canal, mensagem) {
  exigir_();
  const cfg = await getConfigAsync_();
  if (!apiAtiva_(cfg)) throw new Error('Configure a API do WhatsApp em Ajustes para enviar com um clique.');
  const f = await buscarFuncAsync_(id);
  const destino = canal === 'GRUPO' ? cfg.GRUPO_WHATSAPP_ID : normalizarFone_(f.whatsapp);
  if (!destino) throw new Error(canal === 'GRUPO' ? 'Informe o grupo do WhatsApp em Ajustes.' : f.nome + ' não tem WhatsApp válido cadastrado.');
  const img = (await gerarCartaoAsync_(f, cfg)).dataUrl;
  try {
    await enviarWhatsAsync_(cfg, destino, mensagem || montarMensagem_(f, canal === 'GRUPO' ? 'GRUPO' : 'PESSOAL', cfg, await lerMensagensAsync_()), img);
    await registrar_(f, canal, destino, 'ENVIADO', 'API');
  } catch (e) { await registrar_(f, canal, destino, 'ERRO', e.message); throw e; }
  return { ok: true };
};

SERV.api_registrarManual = async function (t, id, canal) {
  exigir_();
  await registrar_(await buscarFuncAsync_(id), canal, '', 'MANUAL', 'Enviado pelo app (manual)');
  return { ok: true };
};

SERV.api_enviarTodosAgora = async function () {
  exigir_();
  const cfg = await getConfigAsync_();
  if (!apiAtiva_(cfg)) return { resumo: 'API do WhatsApp não configurada. Nada foi enviado.' };
  const [funcs, log, modelos] = await Promise.all([lerFuncionariosAsync_(), logHojeAsync_(), lerMensagensAsync_()]);
  const lista = funcs.filter(f => f.ativo && diasAte_(f) === 0);
  const linhas = [];
  for (const f of lista) {
    let img;
    try { img = (await gerarCartaoAsync_(f, cfg)).dataUrl; } catch (e) { linhas.push('❌ ' + f.nome + ' – cartão: ' + e.message); continue; }
    const tentar = async (canal, destino, msg) => {
      try { await enviarWhatsAsync_(cfg, destino, msg, img); await registrar_(f, canal, destino, 'ENVIADO', 'API'); linhas.push('✅ ' + f.nome + ' – ' + (canal === 'GRUPO' ? 'grupo' : 'WhatsApp')); }
      catch (e) { await registrar_(f, canal, destino, 'ERRO', e.message); linhas.push('❌ ' + f.nome + ' – ' + e.message); }
    };
    const jaFoi = c => log[f.id] && (log[f.id][c] === 'ENVIADO' || log[f.id][c] === 'MANUAL');
    if (cfg.ENVIAR_PESSOAL === 'SIM' && !jaFoi('WHATSAPP') && normalizarFone_(f.whatsapp)) await tentar('WHATSAPP', normalizarFone_(f.whatsapp), montarMensagem_(f, 'PESSOAL', cfg, modelos));
    if (cfg.ENVIAR_GRUPO === 'SIM' && cfg.GRUPO_WHATSAPP_ID && !jaFoi('GRUPO')) await tentar('GRUPO', cfg.GRUPO_WHATSAPP_ID, montarMensagem_(f, 'GRUPO', cfg, modelos));
  }
  return { resumo: lista.length ? 'Aniversariantes de hoje (' + lista.length + '):\n' + linhas.join('\n') : 'Nenhum aniversariante hoje.', linhas: linhas, total: lista.length };
};

SERV.api_listarFuncionarios = async function () {
  exigir_();
  return (await lerFuncionariosAsync_()).map(f => Object.assign(resumo_(f), { dias: diasAte_(f) })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
};

SERV.api_foto = async function (t, id) { exigir_(); return (await baixarDataUrl_((await buscarFuncAsync_(id)).fotoId)) || null; };

SERV.api_salvarFuncionario = async function (t, d, fotoDataUrl, fotoMini, removerFoto) {
  exigir_();
  if (!d.nome || !String(d.nome).trim()) throw new Error('Informe o nome.');
  if (!d.nascimento) throw new Error('Informe a data de nascimento.');
  const cfg = await getConfigAsync_();
  const atual = d.id ? (await lerFuncionariosAsync_()).find(f => f.id === d.id) : null;
  const id = atual ? atual.id : 'F' + Date.now().toString(36);
  let fotoId = atual ? atual.fotoId : '', mini = atual ? atual.fotoMini : '';
  if (removerFoto && fotoId) { await lixeira_(fotoId); fotoId = ''; mini = ''; }
  if (fotoDataUrl) {
    const novo = await enviarImagem_(fotoDataUrl, 'foto_' + id + '.jpg', cfg.PASTA_FOTOS_ID);
    if (fotoId) await lixeira_(fotoId);
    fotoId = novo; mini = fotoMini || ''; CACHE_FOTOS[novo] = fotoDataUrl;
  }
  const p = String(d.nascimento).split('-');
  const linha = [id, String(d.nome).trim(), String(d.apelido || '').trim(), p[2] + '/' + p[1] + '/' + p[0],
    String(d.cargo || '').trim(), String(d.setor || '').trim(), String(d.whatsapp || '').trim(),
    String(d.instagram || '').trim(), String(d.facebook || '').trim(), fotoId, String(d.msgCustom || '').trim(),
    d.ativo === false ? 'NAO' : 'SIM', mini, normalizarSexo_(d.sexo), NOMES_MODELOS[d.modelo] ? d.modelo : '',
    normalizarAut_(d.autImagem), normalizarAut_(d.autDivulga), d.autData ? String(d.autData).split('-').reverse().join('/') : '',
    atual ? atual.termoId || '' : ''];
  if (atual) await gravarLinha_(ABA.FUNC, atual.linha, linha); else await anexar_(ABA.FUNC, linha);
  return { ok: true, id: id };
};

async function pastaTermosAsync_(cfg) {
  if (cfg.PASTA_TERMOS_ID && await existeArquivo_(cfg.PASTA_TERMOS_ID)) return cfg.PASTA_TERMOS_ID;
  const p = await criarPasta_('Termos assinados', cfg.PASTA_RAIZ_ID);
  await setConfigs_({ PASTA_TERMOS_ID: p.id });
  return p.id;
}
/** Guarda o termo assinado digitalmente (PDF) na pasta "Termos assinados" da empresa e registra a escolha no cadastro. */
SERV.api_salvarTermoAssinado = async function (t, id, pdfDataUrl, imagem, divulga) {
  exigir_();
  if (!/^data:application\/pdf;base64,/.test(String(pdfDataUrl || ''))) throw new Error('PDF do termo inválido.');
  const f = await buscarFuncAsync_(id);
  const cfg = await getConfigAsync_();
  const agora = new Date();
  const nome = 'Termo assinado - ' + f.nome + ' - ' + pad_(agora.getDate()) + '-' + pad_(agora.getMonth() + 1) + '-' + agora.getFullYear() + ' ' + pad_(agora.getHours()) + '.' + pad_(agora.getMinutes()) + '.pdf';
  const arq = await enviarImagem_(pdfDataUrl, nome, await pastaTermosAsync_(cfg));
  await gravarCelulas_([{ aba: ABA.FUNC, a1: 'P' + f.linha, valor: normalizarAut_(imagem) }, { aba: ABA.FUNC, a1: 'Q' + f.linha, valor: normalizarAut_(divulga) },
    { aba: ABA.FUNC, a1: 'R' + f.linha, valor: hojeTexto_() }, { aba: ABA.FUNC, a1: 'S' + f.linha, valor: arq }]);
  return { ok: true, termoId: arq };
};
SERV.api_termoAssinado = async function (t, id) {
  exigir_();
  const u = await baixarDataUrl_((await buscarFuncAsync_(id)).termoId);
  if (!u) throw new Error('Termo assinado não encontrado no Drive.');
  return u;
};

SERV.api_dadosTermo = async function () {
  exigir_();
  const cfg = await getConfigAsync_();
  return dadosTermo_(cfg, await baixarDataUrl_(cfg.LOGO_ID));
};

SERV.api_salvarFoto = async function (t, id, fotoDataUrl, fotoMini) {
  exigir_();
  const cfg = await getConfigAsync_();
  const f = await buscarFuncAsync_(id);
  const novo = await enviarImagem_(fotoDataUrl, 'foto_' + id + '.jpg', cfg.PASTA_FOTOS_ID);
  if (f.fotoId) await lixeira_(f.fotoId);
  CACHE_FOTOS[novo] = fotoDataUrl;
  await gravarCelulas_([{ aba: ABA.FUNC, a1: 'J' + f.linha, valor: novo }, { aba: ABA.FUNC, a1: 'M' + f.linha, valor: fotoMini || '' }]);
  return { ok: true };
};

SERV.api_alternarAtivo = async function (t, id, ativo) {
  exigir_();
  const f = await buscarFuncAsync_(id);
  await gravarCelulas_([{ aba: ABA.FUNC, a1: 'L' + f.linha, valor: ativo ? 'SIM' : 'NAO' }]);
  return { ok: true, ativo: !!ativo };
};

SERV.api_definirSexo = async function (t, id, sexo) {
  exigir_();
  const f = await buscarFuncAsync_(id);
  await gravarCelulas_([{ aba: ABA.FUNC, a1: 'N' + f.linha, valor: normalizarSexo_(sexo) }]);
  return { ok: true };
};

SERV.api_excluirFuncionario = async function (t, id) {
  exigir_();
  const f = await buscarFuncAsync_(id);
  await excluirLinha_(ABA.FUNC, f.linha);
  return { ok: true };
};

SERV.api_historico = async function () {
  exigir_();
  return (await lerAba_(ABA.LOG)).slice(1).slice(-150).reverse().map(r => ({
    data: String(r[0] || '').slice(0, 16), nome: r[2] || '', canal: r[3] || '', status: r[5] || '', detalhe: r[6] || '', usuario: r[7] || ''
  }));
};

/* ---------- Ajustes ---------- */
SERV.api_getAjustes = async function () {
  exigir_(true);
  const cfg = await getConfigAsync_(true);
  const config = {};
  CONFIG_PADRAO.forEach(r => {
    const k = r[0];
    if (CHAVES_INTERNAS.includes(k)) return;
    config[k] = SENSIVEIS.includes(k) ? { valor: '', temValor: !!cfg[k] } : { valor: cfg[k] || '' };
  });
  let dono = EMP.dono;
  if (!dono) { try { dono = (((await infoArquivo_(EMP.id, 'owners(emailAddress)')).owners || [])[0] || {}).emailAddress || ''; EMP.dono = dono; } catch (e) { } }
  return {
    config: config, logo: await baixarDataUrl_(cfg.LOGO_ID), mensagens: await lerMensagensAsync_(),
    modelosUrl: '', pastaUrl: '', backupsUrl: '',   // o cliente não recebe links da planilha/pasta: tudo é feito pelo app
    backupUltimo: cfg.BACKUP_ULTIMO ? new Date(Number(cfg.BACKUP_ULTIMO)).toLocaleString('pt-BR').slice(0, 17) : '',
    contaDados: dono || G.email, planilhaUrl: '', autoAtivo: false
  };
};

SERV.api_salvarAjustes = async function (t, valores) {
  exigir_(true);
  const permitidas = CONFIG_PADRAO.map(r => r[0]).filter(k => !CHAVES_INTERNAS.includes(k));
  const mudar = {};
  Object.keys(valores || {}).forEach(k => {
    if (!permitidas.includes(k)) return;
    let v = String(valores[k] == null ? '' : valores[k]).trim();
    if (SENSIVEIS.includes(k) && v === '') return;
    if (SENSIVEIS.includes(k) && v === '-') v = '';
    if (/^COR_/.test(k) && !/^#[0-9a-f]{6}$/i.test(v)) return;
    if (k === 'CARTAO_FOTO_FUNDO') v = String(Math.max(0, Math.min(30, parseInt(v, 10) || 0)));
    if (k === 'CARTAO_MODELO' && !NOMES_MODELOS[v]) return;
    mudar[k] = v;
  });
  await setConfigs_(mudar);
  return { ok: true };
};

SERV.api_salvarLogo = async function (t, logoDataUrl, remover) {
  exigir_(true);
  const cfg = await getConfigAsync_();
  if (remover) { await lixeira_(cfg.LOGO_ID); await setConfigs_({ LOGO_ID: '' }); return { logo: '' }; }
  const id = await enviarImagem_(logoDataUrl, 'logo.png', cfg.PASTA_RAIZ_ID);
  if (cfg.LOGO_ID) await lixeira_(cfg.LOGO_ID);
  CACHE_FOTOS[id] = logoDataUrl;
  await setConfigs_({ LOGO_ID: id });
  return { logo: logoDataUrl };
};

SERV.api_salvarMensagens = async function (t, msgs) {
  exigir_(true);
  const linhas = [];
  ['PESSOAL', 'GRUPO'].forEach(tp => (msgs[tp] || []).forEach(txt => { if (String(txt).trim()) linhas.push([tp, String(txt).trim()]); }));
  if (!linhas.some(l => l[0] === 'PESSOAL')) throw new Error('Mantenha ao menos uma mensagem pessoal.');
  await substituirDados_(ABA.MSG, linhas);
  return { ok: true };
};

SERV.api_automatico = async function () {
  throw new Error('Na versão online não existe envio automático, porque ela não tem servidor. Use o botão "Enviar para todos" na tela Hoje.');
};

SERV.api_listarGrupos = async function () {
  exigir_(true);
  const cfg = await getConfigAsync_();
  let url, headers = {};
  if (cfg.API_PROVEDOR === 'EVOLUTION') { url = cfg.API_URL.replace(/\/+$/, '') + '/group/fetchAllGroups/' + encodeURIComponent(cfg.API_INSTANCIA) + '?getParticipants=false'; headers.apikey = cfg.API_TOKEN; }
  else if (cfg.API_PROVEDOR === 'ZAPI') { url = 'https://api.z-api.io/instances/' + cfg.API_INSTANCIA + '/token/' + cfg.API_TOKEN + '/groups?page=1&pageSize=200'; if (cfg.API_CLIENT_TOKEN) headers['Client-Token'] = cfg.API_CLIENT_TOKEN; }
  else throw new Error('Escolha e salve o provedor da API primeiro.');
  let r;
  try { r = await fetch(url, { headers: headers }); } catch (e) { throw new Error('O servidor da API não aceitou a conexão a partir do navegador (CORS).'); }
  if (!r.ok) throw new Error('API respondeu ' + r.status);
  const arr = await r.json();
  return (arr || []).map(g => cfg.API_PROVEDOR === 'ZAPI' ? { id: g.phone, nome: g.name || g.phone } : { id: g.id, nome: g.subject || g.id });
};

SERV.api_testarEnvio = async function (t, numero) {
  exigir_(true);
  const cfg = await getConfigAsync_();
  if (!apiAtiva_(cfg)) throw new Error('Preencha e salve os dados da API primeiro.');
  const destino = normalizarFone_(numero);
  if (!destino) throw new Error('Número inválido. Use DDD + número.');
  await enviarWhatsAsync_(cfg, destino, '✅ Teste do app Aniversariantes – ' + cfg.INSTITUICAO + '. Está funcionando!', null);
  return { ok: true };
};

SERV.api_recriarModelo = async function () { exigir_(true); return { ok: true }; };

SERV.api_backupAgora = async function () {
  exigir_(true);
  const c = await fazerBackupAsync_(true);
  return { nome: c.name };
};

/** Lista as cópias de segurança (mais recentes primeiro), para restaurar sem abrir o Drive. */
SERV.api_listarCopias = async function () {
  exigir_(true);
  const cfg = await getConfigAsync_();
  if (!cfg.PASTA_BACKUPS_ID) return [];
  const l = await gfetch(API.DRIVE + '?q=' + encodeURIComponent("'" + cfg.PASTA_BACKUPS_ID + "' in parents and trashed=false and mimeType='application/vnd.google-apps.spreadsheet'") +
    '&orderBy=createdTime desc&fields=files(id,name,createdTime)&pageSize=50&supportsAllDrives=true&includeItemsFromAllDrives=true');
  return (l.files || []).map(f => ({ id: f.id, nome: f.name, quando: f.createdTime ? new Date(f.createdTime).toLocaleString('pt-BR').slice(0, 17).replace(',', ' às') : '' }));
};

/** Restaura uma cópia da pasta "Cópias de segurança" (antes guarda o estado atual). */
SERV.api_restaurarCopia = async function (t, id) {
  exigir_(true);
  const lista = await SERV.api_listarCopias();
  if (!lista.some(c => c.id === id)) throw new Error('Cópia não encontrada na pasta de cópias de segurança.');
  const r = await SERV.importarPlanilha(id);
  return { resumo: r.resumo.replace(/^Importados:/, 'Cópia restaurada:') };
};

/* ---------- Usuários (por e-mail) ---------- */
SERV.api_listarUsuarios = async function () {
  const eu = exigir_(true);
  return (await lerUsuariosAsync_()).map(u => ({ usuario: u.usuario, nome: u.nome, perfil: u.perfil, ativo: u.ativo, ultimo: u.ultimo, eu: u.usuario === eu.usuario,
    tipo: ehLoginSenha_(u.usuario) ? 'senha' : 'google', semPin: !u.hash }));
};
function ehLoginSenha_(u) { return String(u || '').indexOf('@') < 0; }
function validarLogin_(u) { if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw new Error('Usuário: de 3 a 30 letras minúsculas, números, ponto, hífen ou sublinhado, sem espaços nem acentos.'); }
function validarSenhaApp_(s) { if (String(s || '').length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.'); }

/* Acesso com usuário e senha: ligar, desligar e ver o código da empresa */
SERV.api_senhaStatus = async function () {
  exigir_(true);
  const cfg = await getConfigAsync_();
  return { ativo: !!cfg.SENHA_CODIGO, codigo: cfg.SENHA_CODIGO || '', link: cfg.SENHA_CODIGO ? linkEquipe_(cfg.SENHA_CODIGO) : '', robo: !!CFG_LOJA.ROBO_URL, conta: CFG_LOJA.DEV_EMAIL || '', podeMudar: !modoSenha_() };
};
function linkEquipe_(codigo) { return location.origin + location.pathname + '#equipe=' + codigo; }
SERV.api_senhaAtivar = async function () {
  exigir_(true);
  if (modoSenha_()) throw new Error('Para ligar este acesso, entre com a conta Google do administrador.');
  if (!CFG_LOJA.ROBO_URL) throw new Error('O robô do app ainda não foi publicado pelo desenvolvedor.');
  const cfg = await getConfigAsync_();
  if (!cfg.PASTA_RAIZ_ID) throw new Error('Pasta da empresa não encontrada.');
  const dev = String(CFG_LOJA.DEV_EMAIL || '').toLowerCase();
  if (dev && dev !== String(G.email || '').toLowerCase()) await compartilhar_(cfg.PASTA_RAIZ_ID, dev, false);
  const r = await roboChamar_('senhaAtivar', { raiz: cfg.PASTA_RAIZ_ID, nome: cfg.INSTITUICAO || '' });
  await setConfigs_({ SENHA_CODIGO: r.codigo });
  return { ativo: true, codigo: r.codigo, link: linkEquipe_(r.codigo) };
};
SERV.api_senhaDesativar = async function () {
  exigir_(true);
  if (modoSenha_()) throw new Error('Para desligar este acesso, entre com a conta Google do administrador.');
  await roboChamar_('senhaDesativar');
  const cfg = await getConfigAsync_();
  await setConfigs_({ SENHA_CODIGO: '' });
  const dev = String(CFG_LOJA.DEV_EMAIL || '').toLowerCase();
  const naEquipe = (await lerUsuariosAsync_()).some(u => u.usuario === dev);
  if (dev && !naEquipe && dev !== String(G.email || '').toLowerCase()) await descompartilhar_(cfg.PASTA_RAIZ_ID, dev);
  return { ativo: false };
};
/** Define (cria ou troca) a senha de alguém da equipe que entra com usuário e senha. */
SERV.api_definirSenhaUsuario = async function (t, usuario, senha) {
  exigir_(true);
  validarSenhaApp_(senha);
  await roboChamar_('senhaDefinir', { usuario: usuario, senha: senha });
  return { ok: true };
};

function sobraAdmin_(lista, alterado, perfil, ativo, excluir) {
  return lista.some(x => x.usuario === alterado ? (!excluir && perfil === 'ADMIN' && ativo) : (x.perfil === 'ADMIN' && x.ativo));
}

SERV.api_salvarUsuario = async function (t, d) {
  const eu = exigir_(true);
  const email = String(d.usuario || '').trim().toLowerCase();
  const senhaTipo = d.tipo === 'senha' || (d.editando && ehLoginSenha_(email));
  if (senhaTipo) return salvarUsuarioSenha_(eu, email, d);
  if (modoSenha_()) throw new Error('Quem entrou com usuário e senha só pode criar contas do tipo usuário e senha.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Informe um e-mail válido (a conta Google da pessoa).');
  const perfil = d.perfil === 'ADMIN' ? 'ADMIN' : 'OPERADOR', ativo = d.ativo !== false;
  const nome = String(d.nome || '').trim() || email;
  const lista = await lerUsuariosAsync_();
  const u = lista.find(x => x.usuario === email);
  if (u && !d.editando) throw new Error('Esse e-mail já está na equipe.');
  if (!u && d.editando) throw new Error('Usuário não encontrado. Atualize a tela.');
  const cfg = await getConfigAsync_();
  if (u) {
    if (u.usuario === eu.usuario && (perfil !== 'ADMIN' || !ativo)) throw new Error('Você não pode tirar o seu próprio acesso de administrador nem se desativar.');
    if (!sobraAdmin_(lista, u.usuario, perfil, ativo, false)) throw new Error('É preciso ter pelo menos um administrador ativo.');
    await gravarCelulas_([{ aba: ABA.USR, a1: 'B' + u.linha, valor: nome }, { aba: ABA.USR, a1: 'C' + u.linha, valor: perfil }, { aba: ABA.USR, a1: 'D' + u.linha, valor: ativo ? 'SIM' : 'NAO' }]);
    if (u.ativo !== ativo) { if (ativo) await compartilhar_(cfg.PASTA_RAIZ_ID, email, false); else await descompartilhar_(cfg.PASTA_RAIZ_ID, email); }
    return { ok: true, acao: 'alterado' };
  }
  await anexar_(ABA.USR, [email, nome, perfil, ativo ? 'SIM' : 'NAO', '', '', agoraTexto_(), '']);
  let aviso = '';
  try {
    await compartilhar_(cfg.PASTA_RAIZ_ID, email, true, 'Você foi adicionado(a) à equipe do app Aniversariantes de ' + (cfg.INSTITUICAO || 'sua empresa') + '. Abra ' + location.origin + location.pathname + ' , entre com esta conta Google e escolha "Entrar numa empresa que compartilharam comigo".');
  } catch (e) { aviso = 'Não consegui compartilhar a pasta automaticamente: ' + e.message; }
  return { ok: true, acao: 'criado', aviso: aviso };
};

async function salvarUsuarioSenha_(eu, login, d) {
  validarLogin_(login);
  const perfil = d.perfil === 'ADMIN' ? 'ADMIN' : 'OPERADOR', ativo = d.ativo !== false;
  const nome = String(d.nome || '').trim() || login;
  const cfg = await getConfigAsync_();
  if (!cfg.SENHA_CODIGO) throw new Error('Ligue primeiro o "Acesso com usuário e senha" (no alto desta tela).');
  const lista = await lerUsuariosAsync_();
  const u = lista.find(x => x.usuario === login);
  if (u && !d.editando) throw new Error('Já existe alguém com o usuário "' + login + '". Escolha outro.');
  if (!u && d.editando) throw new Error('Usuário não encontrado. Atualize a tela.');
  if (u) {
    if (u.usuario === eu.usuario && (perfil !== 'ADMIN' || !ativo)) throw new Error('Você não pode tirar o seu próprio acesso de administrador nem se desativar.');
    if (!sobraAdmin_(lista, u.usuario, perfil, ativo, false)) throw new Error('É preciso ter pelo menos um administrador ativo.');
    await gravarCelulas_([{ aba: ABA.USR, a1: 'B' + u.linha, valor: nome }, { aba: ABA.USR, a1: 'C' + u.linha, valor: perfil }, { aba: ABA.USR, a1: 'D' + u.linha, valor: ativo ? 'SIM' : 'NAO' }]);
    if (d.senha) { validarSenhaApp_(d.senha); await roboChamar_('senhaDefinir', { usuario: login, senha: d.senha }); }
    return { ok: true, acao: 'alterado' };
  }
  validarSenhaApp_(d.senha);
  await anexar_(ABA.USR, [login, nome, perfil, ativo ? 'SIM' : 'NAO', '', '', agoraTexto_(), '']);
  try { await roboChamar_('senhaDefinir', { usuario: login, senha: d.senha }); }
  catch (e) { const l = (await lerUsuariosAsync_()).find(x => x.usuario === login); if (l) await excluirLinha_(ABA.USR, l.linha); throw e; }
  return { ok: true, acao: 'criado', codigo: cfg.SENHA_CODIGO, link: linkEquipe_(cfg.SENHA_CODIGO) };
}

SERV.api_redefinirSenha = async function (t, email) { // redefine o PIN: a pessoa cria um novo no próximo acesso
  exigir_(true);
  const u = (await lerUsuariosAsync_()).find(x => x.usuario === email);
  if (!u) throw new Error('Usuário não encontrado.');
  await gravarCelulas_([{ aba: ABA.USR, a1: 'E' + u.linha, valor: '' }, { aba: ABA.USR, a1: 'F' + u.linha, valor: '' }]);
  return { ok: true };
};

SERV.api_alternarUsuario = async function (t, email, ativo) {
  const eu = exigir_(true);
  const lista = await lerUsuariosAsync_();
  const u = lista.find(x => x.usuario === email);
  if (!u) throw new Error('Usuário não encontrado.');
  if (u.usuario === eu.usuario && !ativo) throw new Error('Você não pode desativar o próprio usuário.');
  if (!sobraAdmin_(lista, u.usuario, u.perfil, !!ativo, false)) throw new Error('É preciso ter pelo menos um administrador ativo.');
  await gravarCelulas_([{ aba: ABA.USR, a1: 'D' + u.linha, valor: ativo ? 'SIM' : 'NAO' }]);
  if (ehLoginSenha_(email)) return { ok: true };
  const cfg = await getConfigAsync_();
  if (ativo) await compartilhar_(cfg.PASTA_RAIZ_ID, email, false).catch(() => { }); else await descompartilhar_(cfg.PASTA_RAIZ_ID, email);
  return { ok: true };
};

SERV.api_excluirUsuario = async function (t, email) {
  const eu = exigir_(true);
  if (email === eu.usuario) throw new Error('Você não pode excluir o próprio usuário.');
  const lista = await lerUsuariosAsync_();
  const u = lista.find(x => x.usuario === email);
  if (!u) throw new Error('Usuário não encontrado.');
  if (!sobraAdmin_(lista, u.usuario, u.perfil, u.ativo, true)) throw new Error('É preciso ter pelo menos um administrador ativo.');
  await excluirLinha_(ABA.USR, u.linha);
  if (ehLoginSenha_(email)) return { ok: true };
  const cfg = await getConfigAsync_();
  await descompartilhar_(cfg.PASTA_RAIZ_ID, email);
  return { ok: true };
};

/* ==========================================================================
 *  EMPRESA: criar, abrir, entrar e importar
 * ========================================================================== */

/** Cria a empresa no Drive do cliente: pasta (escolhida ou nova), planilha, subpastas e o administrador. */
async function criarEmpresa_(dados, pastaEscolhidaId, logoDataUrl, pin) {
  const nome = String(dados.INSTITUICAO || '').trim();
  if (!nome) throw new Error('Informe o nome da empresa.');
  validarPin_(pin);
  // Só o desenvolvedor autoriza novas empresas (licenca.js)
  const lic = await situacaoLicenca_(G.email, true);
  if (!lic.ok) throw new Error('Sua conta ainda não foi liberada pelo desenvolvedor para cadastrar empresas.');
  if ((await contarEmpresasDe_(G.email)) >= lic.limite) throw new Error('Sua liberação permite até ' + lic.limite + ' empresa(s). Fale com o desenvolvedor para aumentar.');
  // Sempre cria a pasta "Aniversariantes – <empresa>": no Meu Drive ou dentro da pasta escolhida pelo cliente
  const raiz = (await criarPasta_('Aniversariantes – ' + nome, pastaEscolhidaId || undefined)).id;

  const sp = await gfetch(API.SHEETS, {
    method: 'POST', json: {
      properties: { title: 'Aniversariantes – ' + nome, locale: 'pt_BR', timeZone: tz_() },
      sheets: ABAS_APP.map(t => ({ properties: { title: t, gridProperties: { frozenRowCount: 1 } } }))
    }
  });
  EMP.id = sp.spreadsheetId; EMP.cfg = null; EMP.dono = G.email;
  EMP.sheetIds = {}; sp.sheets.forEach(s => EMP.sheetIds[s.properties.title] = s.properties.sheetId);
  EMP.titulo = sp.properties.title;
  await moverPara_(EMP.id, raiz);
  await gfetch(API.DRIVE + '/' + EMP.id + '?supportsAllDrives=true', { method: 'PATCH', json: { appProperties: { aniversariantes: 'planilha' } } });

  // Cabeçalhos, formato de texto no WhatsApp e cabeçalho em destaque
  await gfetch(API.SHEETS + '/' + EMP.id + '/values:batchUpdate', {
    method: 'POST', json: { valueInputOption: 'RAW', data: ABAS_APP.map(a => ({ range: "'" + a + "'!A1", values: [cabecalhoDe_(a)] })) }
  });
  const fId = EMP.sheetIds[ABA.FUNC];
  await gfetch(API.SHEETS + '/' + EMP.id + ':batchUpdate', {
    method: 'POST', json: {
      requests: [
        { repeatCell: { range: { sheetId: fId, startColumnIndex: 6, endColumnIndex: 7, startRowIndex: 1 }, cell: { userEnteredFormat: { numberFormat: { type: 'TEXT' } } }, fields: 'userEnteredFormat.numberFormat' } },
        { repeatCell: { range: { sheetId: fId, startColumnIndex: 3, endColumnIndex: 4, startRowIndex: 1 }, cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'dd/mm/yyyy' } } }, fields: 'userEnteredFormat.numberFormat' } }
      ].concat(ABAS_APP.map(a => ({ repeatCell: { range: { sheetId: EMP.sheetIds[a], startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } }, backgroundColor: { red: 0.055, green: 0.165, blue: 0.353 } } }, fields: 'userEnteredFormat(textFormat,backgroundColor)' } })))
    }
  });

  const fotos = await criarPasta_('Fotos dos colaboradores', raiz);
  const cfgLinhas = CONFIG_PADRAO.map(c => {
    let v = c[1];
    if (dados[c[0]] != null && CHAVES_EMPRESA.includes(c[0])) v = String(dados[c[0]]).trim();
    if (c[0] === 'PASTA_RAIZ_ID') v = raiz;
    if (c[0] === 'PASTA_FOTOS_ID') v = fotos.id;
    if (c[0] === 'PLANILHA_ID') v = EMP.id;
    if (c[0] === 'VERSAO_ESTRUTURA') v = 'online';
    return [c[0], v, c[2]];
  });
  await substituirDados_(ABA.CFG, cfgLinhas);
  await substituirDados_(ABA.MSG, MSG_PADRAO);
  const salt = novoSalt_();
  await substituirDados_(ABA.USR, [[G.email, String(dados.nome || G.nome).trim(), 'ADMIN', 'SIM', await hashPin_(pin, salt), salt, agoraTexto_(), agoraTexto_()]]);
  EMP.cfg = null;
  if (logoDataUrl) {
    const lid = await enviarImagem_(logoDataUrl, 'logo.png', raiz);
    CACHE_FOTOS[lid] = logoDataUrl;
    await setConfigs_({ LOGO_ID: lid });
  }
  await protegerPlanilha_();
  return { id: EMP.id, nome: nome };
}

/** Abre uma empresa (planilha) e devolve o usuário desta conta Google nela. */
/**
 * Protege a planilha contra edição manual: cada aba ganha uma proteção "só aviso"
 * (quem tentar editar direto no Google Planilhas vê um alerta para usar o app)
 * e as abas internas ficam ocultas. O app continua lendo e gravando normalmente.
 */
async function protegerPlanilha_() {
  try {
    const r = await gfetch(API.SHEETS + '/' + EMP.id + '?fields=sheets(properties(sheetId,title,hidden),protectedRanges(protectedRangeId))');
    const req = [];
    (r.sheets || []).forEach(sh => {
      const p = sh.properties;
      if (!(sh.protectedRanges || []).length) req.push({ addProtectedRange: { protectedRange: { range: { sheetId: p.sheetId }, warningOnly: true,
        description: '⚠️ Não altere esta planilha: use o app Aniversariantes. Mudanças feitas aqui podem estragar o app.' } } });
      if (p.title !== ABA.FUNC && ABAS_APP.includes(p.title) && !p.hidden) req.push({ updateSheetProperties: { properties: { sheetId: p.sheetId, hidden: true }, fields: 'hidden' } });
    });
    if (req.length) await gfetch(API.SHEETS + '/' + EMP.id + ':batchUpdate', { method: 'POST', json: { requests: req } });
  } catch (e) { if (String(e.message).includes('SESSAO_GOOGLE')) throw e; }
}

async function abrirEmpresa_(id) {
  EMP.id = id; EMP.cfg = null; EMP.dono = '';
  const lic = await situacaoEmpresa_(id);
  if (!lic.ok) { EMP.id = ''; throw new Error('EMPRESA_SUSPENSA|' + lic.motivo); }
  await carregarEstruturaPlanilha_();
  protegerPlanilha_();   // em segundo plano
  const cfg = await getConfigAsync_();
  const u = (await lerUsuariosAsync_()).find(x => x.usuario === G.email);
  return { cfg: cfg, usuario: u || null };
}

/** Confere o PIN e abre a sessão. */
async function entrarComPin_(pin) {
  const u = (await lerUsuariosAsync_()).find(x => x.usuario === G.email);
  if (!u) throw new Error('Sua conta (' + G.email + ') não faz parte da equipe desta empresa. Peça ao administrador para incluir o seu e-mail.');
  if (!u.ativo) throw new Error('Seu acesso a esta empresa está bloqueado. Fale com o administrador.');
  if (!u.hash) throw new Error('SEM_PIN');
  if ((await hashPin_(pin, u.salt)) !== u.hash) throw new Error('PIN incorreto.');
  SESSAO.ok = true; SESSAO.usuario = { usuario: u.usuario, nome: u.nome, perfil: u.perfil };
  gravarCelulas_([{ aba: ABA.USR, a1: 'H' + u.linha, valor: agoraTexto_() }]).catch(() => { });
  return { hash: u.hash, salt: u.salt, usuario: SESSAO.usuario };
}

async function criarPinPrimeiroAcesso_(pin) {
  const u = (await lerUsuariosAsync_()).find(x => x.usuario === G.email);
  if (!u) throw new Error('Sua conta (' + G.email + ') não faz parte da equipe desta empresa.');
  if (!u.ativo) throw new Error('Seu acesso a esta empresa está bloqueado.');
  const r = await gravarPin_(u, pin);
  SESSAO.ok = true; SESSAO.usuario = { usuario: u.usuario, nome: u.nome, perfil: u.perfil };
  return Object.assign(r, { usuario: SESSAO.usuario });
}

SERV.api_trocarSenha = async function (t, atual, novo) { // troca o próprio PIN (ou a senha, para quem entrou com senha)
  const eu = exigir_();
  if (modoSenha_()) { validarSenhaApp_(novo); await roboChamar_('senhaTrocar', { atual: atual, nova: novo }); return { ok: true }; }
  const u = (await lerUsuariosAsync_()).find(x => x.usuario === eu.usuario);
  if ((await hashPin_(atual, u.salt)) !== u.hash) throw new Error('PIN atual incorreto.');
  const r = await gravarPin_(u, novo);
  return Object.assign({ ok: true }, r);
};

/** Importa os dados de uma planilha antiga do app (versão Apps Script ou online). */
SERV.importarPlanilha = async function (idOrigem) {
  exigir_(true);
  if (idOrigem === EMP.id) throw new Error('Essa é a planilha atual. Escolha a planilha antiga.');
  const ler = async aba => {
    try {
      const r = await gfetch(API.SHEETS + '/' + idOrigem + '/values/' + intervalo_(aba) + '?valueRenderOption=FORMATTED_VALUE');
      const v = r.values || []; if (!v.length) return [];
      const cab = v[0].map(c => String(c).trim());
      return v.slice(1).map(l => { const o = {}; cab.forEach((c, i) => o[c] = l[i] == null ? '' : l[i]); return o; });
    } catch (e) { if (String(e.message).includes('SESSAO_GOOGLE')) throw e; return null; }
  };
  const funcs = await ler(ABA.FUNC);
  if (funcs === null) throw new Error('Não consegui ler a planilha escolhida. Ela é do app Aniversariantes?');
  await fazerBackupAsync_(true, idOrigem).catch(() => { });
  const resumo = [];
  const cfgO = {};
  ((await ler(ABA.CFG)) || []).forEach(o => { if (o.Chave) cfgO[String(o.Chave).trim()] = o.Valor; });
  const naoCopiar = CHAVES_INTERNAS.concat(['LOGO_ID', 'PLANILHA_ID', 'PASTA_RAIZ_ID', 'PASTA_FOTOS_ID', 'PASTA_CARTOES_ID']);
  const mudar = {};
  Object.keys(cfgO).forEach(k => { if (!naoCopiar.includes(k) && CONFIG_PADRAO.some(c => c[0] === k)) mudar[k] = cfgO[k]; });
  await setConfigs_(mudar);
  resumo.push(Object.keys(mudar).length + ' configurações');
  const linhasF = funcs.filter(o => String(o.Nome || '').trim()).map(o => {
    const l = CAB_FUNC.map(c => o[c] == null ? '' : o[c]);
    if (!String(l[0]).trim()) l[0] = 'F' + Math.random().toString(36).slice(2, 10);
    return l;
  });
  // Fotos: mantém as que este app consegue abrir (ex.: cópia de segurança da mesma empresa);
  // as que ficaram no Drive de outra conta precisam ser reenviadas.
  let fotosMantidas = 0, fotosPerdidas = 0;
  for (let i = 0; i < linhasF.length; i += 8) {
    await Promise.all(linhasF.slice(i, i + 8).map(async l => {
      const id = extrairId_(l[9]); if (!id) return;
      try { const f = await gfetch(API.DRIVE + '/' + encodeURIComponent(id) + '?fields=id,trashed'); if (f && !f.trashed) { fotosMantidas++; return; } } catch (e) { if (String(e.message).includes('SESSAO_GOOGLE')) throw e; }
      l[9] = ''; fotosPerdidas++;
    }));
  }
  await substituirDados_(ABA.FUNC, linhasF);
  resumo.push(linhasF.length + ' colaboradores');
  const msgs = ((await ler(ABA.MSG)) || []).filter(o => String(o.Texto || '').trim()).map(o => [o.Tipo, o.Texto]);
  if (msgs.length) { await substituirDados_(ABA.MSG, msgs); resumo.push(msgs.length + ' mensagens'); }
  const logs = ((await ler(ABA.LOG)) || []).map(o => CAB_LOG.map(c => o[c] == null ? '' : o[c]));
  if (logs.length) { await substituirDados_(ABA.LOG, logs); resumo.push(logs.length + ' registros de histórico'); }
  EMP.cfg = null;
  if (fotosMantidas) resumo.push(fotosMantidas + ' fotos');
  return { resumo: 'Importados: ' + resumo.join(', ') + '.' + (fotosPerdidas ? ' ' + fotosPerdidas + ' foto(s) ficaram no Drive de outra conta: reenvie em Equipe → "Selecionar fotos".' : '') + ' A equipe (usuários) desta empresa foi mantida.' };
};

/* ==========================================================================
 *  STORIES AUTOMÁTICOS – conversa com o robô do desenvolvedor (Apps Script)
 *  O app prepara os cartões dos próximos 45 dias e manda para o robô, que
 *  publica no horário: story no Instagram e status no WhatsApp da empresa.
 * ========================================================================== */
const ROBO_DIAS = 45;
let SINC_ROBO = null, SINC_ROBO_TIMER = null;

function ymdLocal_(d) { return d.getFullYear() + '-' + pad_(d.getMonth() + 1) + '-' + pad_(d.getDate()); }
async function sha256Hex_(txt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
}
function credenciaisWa_(cfg) {
  return { provedor: cfg.API_PROVEDOR || '', url: cfg.API_URL || '', instancia: cfg.API_INSTANCIA || '', token: cfg.API_TOKEN || '', clientToken: cfg.API_CLIENT_TOKEN || '' };
}
function fusoHorario_() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Porto_Velho'; } catch (e) { return 'America/Porto_Velho'; } }

async function roboChamar_(acao, dados) {
  if (!CFG_LOJA.ROBO_URL) throw new Error('O robô dos stories ainda não foi ativado pelo desenvolvedor do app.');
  if (modoSenha_()) return roboPost_(Object.assign({ acao: acao, sessao: SENHA.sessao }, (EMP && EMP.id) ? { empresaId: EMP.id } : {}, dados || {}));
  await garantirToken();
  const corpo = Object.assign({ acao: acao, token: G.token }, (EMP && EMP.id) ? { empresaId: EMP.id } : {}, dados || {});
  let r;
  try { r = await fetch(CFG_LOJA.ROBO_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo) }); }
  catch (e) { throw new Error('Não foi possível falar com o robô dos stories. Confira a internet e tente de novo.'); }
  let j;
  try { j = await r.json(); } catch (e) { throw new Error('O robô dos stories respondeu de um jeito inesperado (' + r.status + '). Tente de novo em instantes.'); }
  if (!j.ok) throw new Error(j.erro === 'SESSAO_GOOGLE' ? 'SESSAO_GOOGLE' : j.erro || 'Erro no robô dos stories.');
  return j.r;
}

/** Prepara os cartões dos próximos dias e manda ao robô só o que mudou. */
async function roboSincronizar_(forcar) {
  if (!CFG_LOJA.ROBO_URL || !EMP || !EMP.id) return null;
  const cfg = await getConfigAsync_();
  if (cfg.STORIES_AUTO !== 'SIM') return null;
  const chave = 'aniv_robo_sinc_' + EMP.id;
  if (!forcar) { try { const u = Number(localStorage.getItem(chave) || 0); if (Date.now() - u < 6 * 3600000) return null; } catch (e) { } }
  if (SINC_ROBO) return SINC_ROBO;
  SINC_ROBO = (async () => {
    const [funcs, modelos] = await Promise.all([lerFuncionariosAsync_(), lerMensagensAsync_()]);
    const hoje0 = new Date(); hoje0.setHours(12, 0, 0, 0);
    const itens = [], cartoes = {};
    for (const f of funcs.filter(x => x.ativo && podeDivulgar_(x))) { // stories só de quem autorizou a divulgação
      const dias = diasAte_(f);
      if (dias == null || dias < 0 || dias > ROBO_DIAS) continue;
      const quando = new Date(hoje0); quando.setDate(quando.getDate() + dias);
      const c = await gerarCartaoAsync_(f, cfg, quando);
      const hash = (await sha256Hex_(c.dataUrl)).slice(0, 24), data = ymdLocal_(quando);
      itens.push({ data: data, pessoaId: f.id, nome: f.nome, hash: hash, legenda: montarMensagem_(f, 'GRUPO', cfg, modelos) });
      cartoes[EMP.id + '|' + data + '|' + f.id] = { dataUrl: c.dataUrl, hash: hash };
    }
    const fim = new Date(hoje0); fim.setDate(fim.getDate() + ROBO_DIAS);
    const r = await roboChamar_('sincronizar', { itens: itens, preparadoAte: ymdLocal_(fim), nome: cfg.INSTITUICAO || '' });
    for (const ch of (r.enviar || [])) {
      const c = cartoes[ch]; if (!c) continue;
      const [, data, pid] = ch.split('|');
      await roboChamar_('enviarCartao', { data: data, pessoaId: pid, hash: c.hash, jpeg: c.dataUrl });
    }
    try { localStorage.setItem(chave, String(Date.now())); } catch (e) { }
    return { cartoes: itens.length, enviados: (r.enviar || []).length, removidos: r.removidos || 0 };
  })().finally(() => { SINC_ROBO = null; });
  return SINC_ROBO;
}
/** Depois de mudar cadastros, fotos, mensagens ou cores: prepara de novo (em segundo plano). */
function roboSincronizarDepois_() {
  clearTimeout(SINC_ROBO_TIMER);
  SINC_ROBO_TIMER = setTimeout(() => { roboSincronizar_(true).catch(e => console.warn('robô:', e.message)); }, 6000);
}

SERV.api_roboStatus = async function () {
  exigir_();
  const cfg = await getConfigAsync_();
  const base = { semRobo: !CFG_LOJA.ROBO_URL, waApp: !!cfg.API_PROVEDOR && cfg.API_PROVEDOR !== 'NENHUM', waProvedor: cfg.API_PROVEDOR || '' };
  if (base.semRobo) return base;
  return Object.assign(base, await roboChamar_('status', { nome: cfg.INSTITUICAO || '' }));
};
SERV.api_roboSalvar = async function (t, d) {
  exigir_(true);
  const cfg = await getConfigAsync_();
  d = d || {};
  const dados = { ativo: !!d.ativo, hora: d.hora, tz: fusoHorario_(), igAtivo: !!d.igAtivo, waAtivo: !!d.waAtivo, avisarEmail: modoSenha_() ? '' : G.email, nome: cfg.INSTITUICAO || '' };
  if (d.igContaId) dados.igContaId = d.igContaId;
  dados.wa = d.waAtivo ? credenciaisWa_(cfg) : { provedor: '' };   // a chave do WhatsApp só vai para o robô se for usada
  const st = await roboChamar_('salvar', { dados: dados });
  await setConfigs_({ STORIES_AUTO: d.ativo ? 'SIM' : 'NAO' });
  if (d.ativo) await roboSincronizar_(true);
  return Object.assign({ waApp: !!cfg.API_PROVEDOR && cfg.API_PROVEDOR !== 'NENHUM', waProvedor: cfg.API_PROVEDOR || '' }, await roboChamar_('status', { nome: cfg.INSTITUICAO || '' }), { salvo: true, st: st.ativo });
};
SERV.api_roboConectarIG = async function () { exigir_(true); return roboChamar_('conectarInstagram', { nome: (await getConfigAsync_()).INSTITUICAO || '' }); };
SERV.api_roboDesconectarIG = async function () { exigir_(true); return roboChamar_('desconectarInstagram'); };
SERV.api_roboTestar = async function () { exigir_(true); return roboChamar_('testar'); };
SERV.api_roboPublicarHoje = async function () { exigir_(true); await roboSincronizar_(true); return roboChamar_('publicarHoje'); };
SERV.api_roboSincronizar = async function () { exigir_(); return roboSincronizar_(true); };

// Mudanças que alteram os cartões: prepara de novo depois (se os stories automáticos estiverem ligados)
['api_salvarFuncionario', 'api_salvarTermoAssinado', 'api_excluirFuncionario', 'api_alternarAtivo', 'api_salvarFoto', 'api_definirSexo', 'api_salvarLogo',
  'api_salvarMensagens', 'api_restaurarCopia'].forEach(n => {
  const orig = SERV[n]; if (!orig) return;
  SERV[n] = async function () { const r = await orig.apply(this, arguments); roboSincronizarDepois_(); return r; };
});
(function () {
  const orig = SERV.api_salvarAjustes;
  SERV.api_salvarAjustes = async function (t, valores) {
    const r = await orig.apply(this, arguments);
    roboSincronizarDepois_();
    // mudou a API do WhatsApp? atualiza a cópia que o robô usa
    if (CFG_LOJA.ROBO_URL && Object.keys(valores || {}).some(k => /^API_/.test(k))) {
      (async () => {
        const cfg = await getConfigAsync_();
        if (cfg.STORIES_AUTO !== 'SIM') return;
        const st = await roboChamar_('status');
        if (st.wa && st.wa.ativo) await roboChamar_('salvar', { dados: { wa: credenciaisWa_(cfg) } });
      })().catch(e => console.warn('robô:', e.message));
    }
    return r;
  };
})();
(function () {
  const orig = SERV.importarPlanilha;
  if (orig) SERV.importarPlanilha = async function () { const r = await orig.apply(this, arguments); roboSincronizarDepois_(); return r; };
})();

/** Resumo da empresa para o painel do desenvolvedor (nome, cidade e números; nada das pessoas). */
async function roboRegistrarEmpresa_(forcar) {
  if (!CFG_LOJA.ROBO_URL || !EMP || !EMP.id) return null;
  const chave = 'aniv_robo_emp_' + EMP.id;
  if (!forcar) { try { if (Date.now() - Number(localStorage.getItem(chave) || 0) < 12 * 3600000) return null; } catch (e) { } }
  const [cfg, funcs, usuarios] = await Promise.all([getConfigAsync_(), lerFuncionariosAsync_(), lerUsuariosAsync_()]);
  await roboChamar_('registrarEmpresa', { dados: {
    nome: cfg.INSTITUICAO || '', cidade: cfg.EMPRESA_CIDADE || '', aniversariantes: funcs.length, ativos: funcs.filter(f => f.ativo).length,
    usuarios: usuarios.length, stories: cfg.STORIES_AUTO === 'SIM' } });
  try { localStorage.setItem(chave, String(Date.now())); } catch (e) { }
  return true;
}
