/* ==========================================================================
 *  Licenças – controle do DESENVOLVEDOR sobre quem pode usar o app online.
 *
 *  Dois arquivos no Google Drive do desenvolvedor (criados pelo Painel do
 *  desenvolvedor, dentro do próprio app):
 *   • "Aniversariantes – Licenças (privado)": e-mails, nomes e observações.
 *     Só o desenvolvedor abre.
 *   • "Aniversariantes – Licenças (público)": só o HASH do e-mail, situação,
 *     limite de empresas e validade. Qualquer pessoa com o link pode LER
 *     (é assim que o app de cada cliente confere a liberação), mas ninguém
 *     descobre os e-mails e só o desenvolvedor consegue alterar.
 * ========================================================================== */

const ABA_LIC = 'Licencas';
const CAB_LIC_PRIV = ['Email', 'Nome', 'Empresa/Obs', 'Status', 'LimiteEmpresas', 'Validade', 'CriadoEm', 'AtualizadoEm', 'Hash', 'WhatsApp', 'Cidade', 'Notas'];
const CAB_LIC_PUB = ['Hash', 'Status', 'LimiteEmpresas', 'Validade', 'AtualizadoEm'];

function ehDesenvolvedor_(email) {
  const dev = String((window.CONFIG_LOJA || {}).DEV_EMAIL || '').trim().toLowerCase();
  return !!dev && String(email || '').toLowerCase() === dev;
}

async function hashEmail_(email) {
  const dados = new TextEncoder().encode('aniversariantes|' + String(email || '').trim().toLowerCase());
  const h = await crypto.subtle.digest('SHA-256', dados);
  return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- Leitura pública (qualquer conta): usa a chave de API, sem login ---------- */
let CACHE_LIC = null;
async function lerLicencasPublicas_(forcar) {
  const c = window.CONFIG_LOJA || {};
  if (!c.LICENCAS_ID) return null;   // ainda não configurado
  if (CACHE_LIC && !forcar && Date.now() - CACHE_LIC.t < 60000) return CACHE_LIC.mapa;
  const url = API.SHEETS + '/' + c.LICENCAS_ID + '/values/' + encodeURIComponent(ABA_LIC + '!A:E') + '?key=' + encodeURIComponent(c.API_KEY || '');
  let r;
  try { r = await fetch(url); } catch (e) { throw new Error('Sem conexão para conferir a liberação do app. Verifique a internet.'); }
  if (!r.ok) throw new Error('Não foi possível conferir a liberação do app (código ' + r.status + '). Avise o desenvolvedor.');
  const v = (await r.json()).values || [];
  const mapa = {};
  v.slice(1).forEach(l => { if (l[0]) mapa[String(l[0]).trim()] = { status: String(l[1] || '').toUpperCase(), limite: parseInt(l[2], 10) || 1, validade: String(l[3] || '') }; });
  CACHE_LIC = { t: Date.now(), mapa: mapa };
  return mapa;
}

/**
 * Situação de uma conta: { ok, motivo, limite, validade }
 *  motivo: 'DEV' | 'ATIVO' | 'SEM_CONFIG' | 'NAO_LIBERADO' | 'BLOQUEADO' | 'VENCIDO'
 */
async function situacaoLicenca_(email, forcar, empresaId) {
  if (ehDesenvolvedor_(email)) return { ok: true, motivo: 'DEV', limite: 999 };
  // Sem LICENCAS_ID no site: quem responde é o robô (ele lê a planilha privada, sempre atualizada)
  if (!CFG_LOJA.LICENCAS_ID && CFG_LOJA.ROBO_URL) return licencaPeloRobo_(email, forcar, empresaId);
  const mapa = await lerLicencasPublicas_(forcar);
  if (!mapa) return { ok: false, motivo: 'SEM_CONFIG' };
  const l = mapa[await hashEmail_(email)];
  if (!l) return { ok: false, motivo: 'NAO_LIBERADO' };
  if (l.status === 'BLOQUEADO') return { ok: false, motivo: 'BLOQUEADO' };
  if (l.validade && /^\d{4}-\d{2}-\d{2}$/.test(l.validade)) {
    const p = hojePartes_(), hoje = p[0] + '-' + pad_(p[1]) + '-' + pad_(p[2]);
    if (hoje > l.validade) return { ok: false, motivo: 'VENCIDO', validade: l.validade };
  }
  return { ok: l.status === 'ATIVO', motivo: l.status === 'ATIVO' ? 'ATIVO' : 'NAO_LIBERADO', limite: l.limite, validade: l.validade };
}

/** Uma empresa só abre se a conta DONA dela estiver liberada (o desenvolvedor pode suspender). */
async function situacaoEmpresa_(idPlanilha) {
  let dono = '';
  try { dono = ((((await infoArquivo_(idPlanilha, 'owners(emailAddress)')).owners) || [])[0] || {}).emailAddress || ''; } catch (e) { }
  if (!dono) return { ok: true, motivo: 'SEM_DONO' };   // Drive compartilhado: não dá para conferir
  const s = await situacaoLicenca_(dono, false, idPlanilha);
  if (s.motivo === 'SEM_RESPOSTA') return { ok: true, motivo: 'SEM_RESPOSTA', dono: dono.toLowerCase() };   // robô fora do ar: não tranca quem já usa
  return Object.assign(s, { dono: dono.toLowerCase() });
}

async function contarEmpresasDe_(email) {
  try { return (await listarEmpresas_()).filter(e => String(e.dono).toLowerCase() === String(email).toLowerCase()).length; } catch (e) { return 0; }
}

/* ---------- Painel do desenvolvedor (só funciona com a conta do desenvolvedor) ---------- */
function exigirDev_() { if (!ehDesenvolvedor_(G.email)) throw new Error('Somente o desenvolvedor pode fazer isso.'); }

async function acharArquivosLicenca_() {
  const q = "trashed=false and appProperties has { key='aniversariantes' and value='licencas' }";
  const r = await gfetch(API.DRIVE + '?q=' + encodeURIComponent(q) + '&fields=files(id,name,appProperties)&pageSize=10');
  const out = {};
  (r.files || []).forEach(f => { const t = (f.appProperties || {}).tipo; if (t === 'privado' || t === 'publico') out[t] = f.id; });
  return out;
}

async function criarPlanilhaLicenca_(titulo, cabecalho, tipo) {
  const sp = await gfetch(API.SHEETS, { method: 'POST', json: { properties: { title: titulo, locale: 'pt_BR', timeZone: tz_() }, sheets: [{ properties: { title: ABA_LIC, gridProperties: { frozenRowCount: 1 } } }] } });
  await gfetch(API.SHEETS + '/' + sp.spreadsheetId + '/values/' + encodeURIComponent(ABA_LIC + '!A1') + '?valueInputOption=RAW', { method: 'PUT', json: { values: [cabecalho] } });
  await gfetch(API.DRIVE + '/' + sp.spreadsheetId, { method: 'PATCH', json: { appProperties: { aniversariantes: 'licencas', tipo: tipo } } });
  return sp.spreadsheetId;
}

/** Cria (ou encontra) os dois arquivos de licença. Devolve os IDs. */
async function devPrepararLicencas_() {
  exigirDev_();
  const achados = await acharArquivosLicenca_();
  if (!achados.privado) achados.privado = await criarPlanilhaLicenca_('Aniversariantes – Licenças (privado)', CAB_LIC_PRIV, 'privado');
  if (!achados.publico) {
    achados.publico = await criarPlanilhaLicenca_('Aniversariantes – Licenças (público)', CAB_LIC_PUB, 'publico');
    // qualquer pessoa com o link pode LER (só hashes); só o desenvolvedor altera
    await gfetch(API.DRIVE + '/' + achados.publico + '/permissions', { method: 'POST', json: { role: 'reader', type: 'anyone' } });
  }
  return achados;
}

async function lerAbaDe_(id) {
  const r = await gfetch(API.SHEETS + '/' + id + '/values/' + encodeURIComponent(ABA_LIC + '!A:L'));
  return r.values || [];
}
async function gravarLinhaDe_(id, linha, valores) {
  return gfetch(API.SHEETS + '/' + id + '/values/' + encodeURIComponent(ABA_LIC + '!A' + linha) + '?valueInputOption=RAW', { method: 'PUT', json: { values: [valores] } });
}
async function anexarDe_(id, valores) {
  return gfetch(API.SHEETS + '/' + id + '/values/' + encodeURIComponent(ABA_LIC + '!A1') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { method: 'POST', json: { values: [valores] } });
}
async function excluirLinhaDe_(id, linha) {
  const info = await gfetch(API.SHEETS + '/' + id + '?fields=sheets.properties(sheetId,title)');
  const sid = info.sheets.find(s => s.properties.title === ABA_LIC).properties.sheetId;
  return gfetch(API.SHEETS + '/' + id + ':batchUpdate', { method: 'POST', json: { requests: [{ deleteDimension: { range: { sheetId: sid, dimension: 'ROWS', startIndex: linha - 1, endIndex: linha } } }] } });
}

async function devListar_() {
  exigirDev_();
  const ids = await devPrepararLicencas_();
  const v = await lerAbaDe_(ids.privado);
  if (v[0] && v[0].length < CAB_LIC_PRIV.length) await gravarLinhaDe_(ids.privado, 1, CAB_LIC_PRIV);   // planilhas antigas: acrescenta colunas
  return {
    ids: ids,
    lista: v.slice(1).map((l, i) => ({
      linha: i + 2, email: String(l[0] || '').toLowerCase(), nome: l[1] || '', obs: l[2] || '', status: String(l[3] || 'ATIVO').toUpperCase(),
      limite: parseInt(l[4], 10) || 1, validade: l[5] || '', criado: l[6] || '', atualizado: l[7] || '', whatsapp: l[9] || '', cidade: l[10] || '', notas: l[11] || ''
    })).filter(x => x.email)
  };
}

/** Libera / altera uma conta. d = { email, nome, obs (empresa), status, limite, validade, whatsapp, cidade, notas } */
async function devSalvar_(d) {
  exigirDev_();
  const email = String(d.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Informe um e-mail válido.');
  const status = d.status === 'BLOQUEADO' ? 'BLOQUEADO' : 'ATIVO';
  const limite = Math.max(1, Math.min(99, parseInt(d.limite, 10) || 1));
  const validade = /^\d{4}-\d{2}-\d{2}$/.test(d.validade || '') ? d.validade : '';
  const agora = agoraTexto_();
  const h = await hashEmail_(email);
  const { ids, lista } = await devListar_();
  const atual = lista.find(x => x.email === email);
  const priv = [email, d.nome || '', d.obs || '', status, String(limite), validade, atual ? atual.criado : agora, agora, h, String(d.whatsapp || '').replace(/[^\d+ ()-]/g, ''),
    String(d.cidade || '').slice(0, 80), String(d.notas || '').slice(0, 1000)];
  if (atual) await gravarLinhaDe_(ids.privado, atual.linha, priv); else await anexarDe_(ids.privado, priv);
  const pub = await lerAbaDe_(ids.publico);
  const iPub = pub.findIndex((l, i) => i > 0 && l[0] === h);
  const linhaPub = [h, status, String(limite), validade, agora];
  if (iPub > 0) await gravarLinhaDe_(ids.publico, iPub + 1, linhaPub); else await anexarDe_(ids.publico, linhaPub);
  CACHE_LIC = null;
  return { ok: true, novo: !atual };
}

async function devExcluir_(email) {
  exigirDev_();
  const { ids, lista } = await devListar_();
  const atual = lista.find(x => x.email === email);
  if (!atual) throw new Error('Conta não encontrada.');
  const h = await hashEmail_(email);
  const pub = await lerAbaDe_(ids.publico);
  const iPub = pub.findIndex((l, i) => i > 0 && l[0] === h);
  if (iPub > 0) await excluirLinhaDe_(ids.publico, iPub + 1);
  await excluirLinhaDe_(ids.privado, atual.linha);
  CACHE_LIC = null;
  return { ok: true };
}

/* ---------- Pedido de liberação: link que abre o Painel do desenvolvedor já preenchido ---------- */
function linkLiberacao_(p) {
  const dados = btoa(unescape(encodeURIComponent(JSON.stringify(p)))).replace(/=+$/, '');
  return location.origin + location.pathname + '#liberar=' + dados;
}
function lerPedidoDoLink_() {
  const m = location.hash.match(/liberar=([A-Za-z0-9+/_-]+)/);
  if (!m) return null;
  try { return JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; }
}

/* ---------- Liberação consultada no robô (dispensa o LICENCAS_ID) ---------- */
const CACHE_LIC_ROBO = {};
async function licencaPeloRobo_(email, forcar, empresaId) {
  const k = String(email || '').toLowerCase() + '|' + (empresaId || '');
  const c = CACHE_LIC_ROBO[k];
  if (!forcar && c && Date.now() - c.t < 60000) return c.v;
  let v;
  try {
    await garantirToken();
    const corpo = { acao: 'licenca', token: G.token, email: String(email || '').toLowerCase() };
    if (empresaId) corpo.empresaId = empresaId;
    const r = await fetch(CFG_LOJA.ROBO_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo) });
    const j = await r.json();
    if (!j.ok) { if (j.erro === 'SESSAO_GOOGLE') throw new Error('SESSAO_GOOGLE'); throw new Error(j.erro || 'erro'); }
    v = j.r;
  } catch (e) {
    if (e.message === 'SESSAO_GOOGLE') throw e;
    return { ok: false, motivo: 'SEM_RESPOSTA', erro: e.message };
  }
  CACHE_LIC_ROBO[k] = { t: Date.now(), v: v };
  return v;
}
