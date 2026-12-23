/* ==========================================================================
 *  Confete (antigo Aniversariantes) – versão online: telas de entrada e adaptações.
 *  Carregado DEPOIS do Script.html (que é o mesmo da versão Apps Script).
 *  Aqui substituímos só o que muda: login (Google + PIN), cadastro da
 *  empresa com escolha da pasta, equipe por e-mail e o "google.script.run".
 * ========================================================================== */

const CFG_LOJA = window.CONFIG_LOJA || {};
const ESCOPOS = 'https://www.googleapis.com/auth/drive.file openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile';
const LS = {
  ler(k) { try { return JSON.parse(localStorage.getItem('aniv_' + k) || 'null'); } catch (e) { return null; } },
  gravar(k, v) { try { localStorage.setItem('aniv_' + k, JSON.stringify(v)); } catch (e) { } },
  apagar(k) { try { localStorage.removeItem('aniv_' + k); } catch (e) { } }
};

/* ---------------- google.script.run → funções do navegador (servidor.js) ---------------- */
function instalarPonte() {
  window.google = window.google || {};
  const criar = () => {
    let ok = () => { }, falha = () => { };
    const p = new Proxy({}, {
      get(_, k) {
        if (k === 'withSuccessHandler') return f => { ok = f; return p; };
        if (k === 'withFailureHandler') return f => { falha = f; return p; };
        return (...args) => {
          const fn = SERV[k];
          if (!fn) { falha(new Error('Função não disponível na versão online.')); return; }
          Promise.resolve().then(() => fn(...args)).then(ok, e => {
            if (String(e && e.message).includes('SESSAO_GOOGLE')) avisarReconectar();
            if (String(e && e.message).includes('SESSAO_SENHA')) { fimSessaoSenha_(); return; }
            falha(e);
          });
        };
      }
    });
    return p;
  };
  Object.defineProperty(window.google, 'script', { configurable: true, value: { get run() { return criar(); } } });
}

/* ---------------- Google: login (token) e seletor de arquivos ---------------- */
let clienteToken = null, aoReceberToken = null;
function carregarScript(src) {
  return new Promise((ok, falha) => {
    if (document.querySelector('script[src="' + src + '"]')) return ok();
    const s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok;
    s.onerror = () => falha(new Error('Não foi possível carregar ' + src + '. Verifique a internet.'));
    document.head.appendChild(s);
  });
}
async function iniciarGoogle() {
  await carregarScript('https://accounts.google.com/gsi/client');
  clienteToken = google.accounts.oauth2.initTokenClient({
    client_id: CFG_LOJA.CLIENT_ID, scope: ESCOPOS,
    callback: r => aoReceberToken && aoReceberToken(r),
    error_callback: e => aoReceberToken && aoReceberToken({ error: (e && e.type) || 'erro' })
  });
  instalarPonte();
}
function pedirToken(prompt, dica) {
  return new Promise((ok, falha) => {
    aoReceberToken = r => {
      aoReceberToken = null;
      if (r.error) return falha(new Error(r.error === 'popup_closed' ? 'A janela do Google foi fechada antes de terminar.' :
        r.error === 'popup_failed_to_open' ? 'O navegador bloqueou a janela do Google. Permita pop-ups para este site.' : 'Não foi possível entrar com o Google (' + r.error + ').'));
      G.token = r.access_token; G.exp = Date.now() + (Number(r.expires_in) || 3600) * 1000;
      LS.gravar('token', { t: G.token, exp: G.exp });
      ok();
    };
    const opt = { prompt: prompt };
    if (dica) opt.login_hint = dica;
    clienteToken.requestAccessToken(opt);
  });
}
function tokenValido() {
  const t = LS.ler('token');
  if (t && t.t && t.exp > Date.now() + 60000) { G.token = t.t; G.exp = t.exp; return true; }
  return false;
}
async function garantirToken() {
  if (tokenValido()) return;
  const conta = LS.ler('conta');
  await pedirToken('', conta && conta.email);
}
function avisarReconectar() {
  toast('Sua conexão com o Google expirou. Nada foi perdido.', 'aviso', {
    rotulo: 'Reconectar', fn: async () => {
      try { await pedirToken('', G.email); toast('Reconectado! Repita a última ação.', 'ok'); } catch (e) { toast(msgErro(e), 'erro'); }
    }
  });
}

async function escolherNoDrive(tipo) {
  if (!CFG_LOJA.API_KEY) throw new Error('Seletor de arquivos não configurado (API_KEY em config-loja.js).');
  await garantirToken();
  await carregarScript('https://apis.google.com/js/api.js');
  await new Promise(ok => gapi.load('picker', ok));
  return new Promise(ok => {
    const P = google.picker;
    let views;
    if (tipo === 'pasta') {
      views = [new P.DocsView(P.ViewId.FOLDERS).setSelectFolderEnabled(true).setIncludeFolders(true).setMimeTypes('application/vnd.google-apps.folder').setParent('root'),
        new P.DocsView(P.ViewId.FOLDERS).setSelectFolderEnabled(true).setIncludeFolders(true).setMimeTypes('application/vnd.google-apps.folder').setOwnedByMe(false)];
    } else {
      views = [new P.DocsView(P.ViewId.SPREADSHEETS).setOwnedByMe(false), new P.DocsView(P.ViewId.SPREADSHEETS).setOwnedByMe(true)];
    }
    let b = new P.PickerBuilder().setOAuthToken(G.token).setDeveloperKey(CFG_LOJA.API_KEY).setLocale('pt-BR')
      .setTitle(tipo === 'pasta' ? 'Escolha a pasta onde os dados vão ficar' : 'Escolha a planilha "Aniversariantes – …"')
      .setCallback(d => {
        if (d.action === P.Action.PICKED) ok(d.docs[0]);
        else if (d.action === P.Action.CANCEL) ok(null);
      });
    if (CFG_LOJA.APP_ID) b = b.setAppId(CFG_LOJA.APP_ID);
    views.forEach(v => { b = b.addView(v); });
    b.build().setVisible(true);
  });
}

/* ---------------- Manuais / Ajuda ---------------- */
const APP_NOME = 'Confete';
window.JSPDF_LOCAL = 'vendor/jspdf.umd.min.js'; // gerador do termo em PDF, servido pelo próprio site
const APP_LEMA = 'Cada aniversário da equipe, celebrado no dia certo';
const MANUAIS = {
  liberacao: { arq: 'manual/liberacao.html', titulo: 'Primeiros passos', desc: 'Como começar a usar o Confete', icone: 'fa-rocket' },
  uso: { arq: 'manual/uso.html', titulo: 'Guia do app', desc: 'Todas as telas, passo a passo', icone: 'fa-book-open' }
};
// O Guia do app (uso) só aparece depois que a conta foi liberada ou já está numa empresa.
let LIBERADO_UI = false;
function linksAjuda(destaque) {
  return '<div class="links-ajuda">' + Object.keys(MANUAIS).filter(k => k !== 'uso' || LIBERADO_UI).map(k =>
    '<a href="' + MANUAIS[k].arq + '" target="_blank" rel="noopener" class="' + (k === destaque ? 'on' : '') + '"><i class="fa-solid ' + MANUAIS[k].icone + '"></i><span><b>' + MANUAIS[k].titulo + '</b><small>' + MANUAIS[k].desc + '</small></span><i class="fa-solid fa-arrow-up-right-from-square"></i></a>').join('') + '</div>';
}
function ligarAjuda() { }
function abrirAjuda() {
  abrirModal('Ajuda', '<p class="dica">Os guias mostram cada tela, passo a passo.</p>' + linksAjuda() +
    '<p class="dica" style="margin-top:14px">Dúvidas? Fale com o desenvolvedor' + (CFG_LOJA.DEV_CONTATO ? ': ' + esc(CFG_LOJA.DEV_CONTATO) : '') + '.</p>');
}
function instalarBotaoAjuda() {
  if ($('#btnAjuda')) return;
  const b = document.createElement('button');
  b.id = 'btnAjuda'; b.className = 'usuario-btn'; b.title = 'Ajuda e guias';
  b.innerHTML = '<i class="fa-solid fa-circle-question"></i> Ajuda';
  b.onclick = abrirAjuda;
  document.querySelector('.topo-dir').prepend(b);
}

/* Texto de ajuda da aba Usuários (versão online: conta Google + PIN) */
function ajustarTextoUsuarios() {
  const d = document.querySelector('#pUsuarios .dica');
  document.querySelectorAll('.dica').forEach(x => { if (/Envio automático ou/.test(x.innerHTML)) x.innerHTML = x.innerHTML.replace('Mensagens, Envio automático ou WhatsApp', 'Mensagens ou WhatsApp'); });
  if (d && /redefinir a senha/.test(d.innerHTML)) d.innerHTML = 'Cada pessoa entra com a <b>própria conta Google</b> e um <b>PIN</b>, ou com <b>usuário e senha</b> criados por você (sem Gmail). Use os botões para <b>editar</b>, <b>trocar a senha/PIN</b>, <b>bloquear/liberar</b> (interruptor) ou <b>remover</b>.<br><b>Administrador</b>: acesso total, inclusive criar contas. <b>Operador</b>: vê aniversariantes, envia mensagens e cadastra colaboradores, mas não acessa Ajustes.';
}
new MutationObserver(ajustarTextoUsuarios).observe(document.documentElement, { childList: true, subtree: true });

/* ---------------- Telas de entrada (usam a seção #tela-login) ---------------- */
/* Moldura das telas de entrada: vitrine (só na 1ª tela) + cartão + rodapé com os guias */
function telaEntrada(html, opc) {
  opc = opc || {};
  mostrarTela('login');
  if (/Carregando/.test($('#nomeEmpresa').textContent)) $('#nomeEmpresa').textContent = APP_LEMA;
  $('#seloAuto').hidden = true; $('#dataHoje').textContent = '';
  const links = Object.keys(MANUAIS).filter(k => k !== 'uso' || LIBERADO_UI).map(k =>
    '<a href="' + MANUAIS[k].arq + '" target="_blank" rel="noopener"' + (k === opc.destaque ? ' class="on"' : '') + '>' + MANUAIS[k].titulo + '</a>');
  links.push('<a href="privacidade.html" target="_blank" rel="noopener">Privacidade</a>');
  // #loginEmpresa e #logoLogin são usados pelo Script.html (aplicarMarca): ficam escondidos aqui
  $('#tela-login').innerHTML =
    '<div class="entrada' + (opc.hero ? ' com-vitrine' : '') + '">' +
      (opc.hero ? vitrineEntrada_() : '') +
      '<div class="entrada-col">' +
        '<div class="cartao-login">' +
          (opc.hero ? '' : '<div class="cartao-marca"><img src="icones/icone.svg" alt=""><span>' + APP_NOME + '</span></div>') +
          html +
          (opc.rodape ? '<div class="cartao-rodape">' + opc.rodape + '</div>' : '') +
        '</div>' +
        '<nav class="entrada-links">' + links.join('<span aria-hidden="true">·</span>') + '</nav>' +
        '<p class="entrada-assina">' + APP_NOME + ' · feito por Adilton Andre</p>' +
      '</div>' +
    '</div>' +
    '<span id="loginEmpresa" hidden></span><img id="logoLogin" alt="" hidden>';
}
function vitrineEntrada_() {
  const rec = [
    ['fa-solid fa-image-portrait', 'Cartão com a foto', 'Pronto sozinho, no formato dos stories'],
    ['fa-brands fa-whatsapp', 'WhatsApp e Instagram', 'Parabéns enviado em 1 toque'],
    ['fa-solid fa-wand-magic-sparkles', 'Stories automáticos', 'Publicados no horário, sem abrir o app'],
    ['fa-solid fa-shield-heart', 'Seus dados, seu Drive', 'Tudo fica na conta Google da empresa']
  ];
  const conf = ['#FDE047', '#5EEAD4', '#FFFFFF', '#A3E635', '#FB923C', '#F9A8D4'];
  let pedacos = '';
  for (let i = 0; i < 16; i++) pedacos += '<i style="--x:' + ((i * 37) % 100) + '%;--y:' + ((i * 61) % 100) + '%;--c:' + conf[i % conf.length] + ';--r:' + (i * 47 % 180) + 'deg;--d:' + (i % 5) + 's;--f:' + (i % 3) + '"></i>';
  return '<section class="vitrine">' +
    '<div class="vitrine-confete" aria-hidden="true">' + pedacos + '</div>' +
    '<div class="vitrine-marca"><img src="icones/icone.svg" alt=""><div><b>' + APP_NOME + '</b><small>aniversários da equipe</small></div></div>' +
    '<h1>Cada aniversário da sua equipe, <em>celebrado no dia certo.</em></h1>' +
    '<p class="vitrine-sub">Cartão com a foto da pessoa, mensagem pronta e envio em um toque. Ninguém fica sem parabéns.</p>' +
    '<ul class="vitrine-recursos">' + rec.map(r => '<li><span class="ic"><i class="' + r[0] + '"></i></span><div><b>' + r[1] + '</b><small>' + r[2] + '</small></div></li>').join('') + '</ul>' +
    '</section>';
}
// Só nas telas de entrada o topo some e o fundo vira a vitrine
(function () {
  const orig = mostrarTela;
  mostrarTela = function (nome) { document.body.classList.toggle('modo-entrada', nome === 'login'); return orig.apply(this, arguments); };
})();
const LOGO_GOOGLE = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
function botaoDev_(id) {
  return '<button class="btn-dev" id="' + id + '"><span class="ic"><i class="fa-solid fa-shield-halved"></i></span><span><b>Área do desenvolvedor</b><small>Clientes, liberações e robô</small></span><i class="fa-solid fa-chevron-right"></i></button>';
}
function marcaLogin() {
  const m = LS.ler('marca') || (ESTADO && ESTADO.empresa) || {};
  return (m.logo ? '<img src="' + m.logo + '" alt="">' : '<i class="fa-solid fa-cake-candles fa-2x" style="color:var(--ouro)"></i>');
}

function telaInicio(aviso) {
  LIBERADO_UI = false;
  telaEntrada(
    '<p class="cartao-sobre">Bem-vindo(a)</p>' +
    '<h2 class="cartao-titulo">Entre para começar</h2>' +
    '<p class="sub">Use a sua conta Google ou o usuário e a senha que o administrador da empresa criou para você.</p>' +
    '<button class="btn-google" id="btnGoogle">' + LOGO_GOOGLE + '<span>Continuar com o Google</span></button>' +
    '<div class="ou"><span>ou</span></div>' +
    '<button class="btn-senha" id="btnSenha"><i class="fa-solid fa-key"></i><span>Entrar com usuário e senha</span></button>' +
    '<div class="nota-segura"><i class="fa-solid fa-lock"></i><span>Os dados da empresa ficam <b>no seu Google Drive</b>. O app só abre os arquivos que ele mesmo cria ou que você escolher.</span></div>' +
    '<a class="primeira-vez" href="' + MANUAIS.liberacao.arq + '" target="_blank" rel="noopener"><i class="fa-solid fa-rocket"></i> Primeira vez aqui? <b>Veja como começar</b></a>',
    { hero: true });
  if (aviso) toast(aviso, 'aviso');
  $('#btnSenha').onclick = () => telaSenha();
  $('#btnGoogle').onclick = e => ocupado(e.currentTarget, async () => {
    try {
      await pedirToken('select_account');
      const c = await contaGoogle_();
      LS.gravar('conta', { email: c.email, nome: c.nome });
      await telaEmpresas();
    } catch (er) { toast(msgErro(er), 'erro'); }
  });
}

/* ---------------- Entrar com usuário e senha (sem conta Google) ---------------- */
function telaSenha(aviso) {
  LIBERADO_UI = true;
  const codigo = LS.ler('codigo') || '';
  const m = LS.ler('marca'); if (m && codigo) aplicarMarca(m);
  telaEntrada(
    '<p class="cartao-sobre"><i class="fa-solid fa-key"></i> Usuário e senha</p>' +
    '<h2 class="cartao-titulo">Entrar na empresa</h2>' +
    '<p class="sub">Use o usuário e a senha que o administrador criou para você. Não precisa de Gmail.</p>' +
    '<div class="campos-senha">' +
    '<label for="sCodigo">Código da empresa</label><input id="sCodigo" autocapitalize="characters" autocomplete="organization" maxlength="12" placeholder="Ex.: K7M2QX" value="' + esc(codigo) + '">' +
    '<label for="sUsuario">Usuário</label><input id="sUsuario" autocapitalize="none" autocomplete="username" spellcheck="false" placeholder="Ex.: maria.rh" value="' + esc(LS.ler('ultimoUsuario') || '') + '">' +
    '<label for="sSenha">Senha</label><div class="senha-caixa"><input id="sSenha" type="password" autocomplete="current-password" placeholder="Sua senha">' +
    '<button type="button" class="ver-senha" id="sVer" aria-label="Mostrar a senha"><i class="fa-solid fa-eye"></i></button></div>' +
    '</div>' +
    '<button class="btn btn-prim" id="sEntrar" style="padding:13px"><i class="fa-solid fa-right-to-bracket"></i> Entrar</button>' +
    '<p class="campo-dica" style="text-align:left">Esqueceu a senha? Peça ao administrador da empresa para criar uma nova. O código da empresa também é passado por ele.</p>' +
    '<button class="btn btn-sec btn-peq" id="sVoltar"><i class="fa-solid fa-arrow-left"></i> Voltar</button>');
  if (aviso) toast(aviso, 'aviso');
  setTimeout(() => { const alvo = !codigo ? $('#sCodigo') : !$('#sUsuario').value ? $('#sUsuario') : $('#sSenha'); alvo && alvo.focus(); }, 60);
  $('#sVer').onclick = () => { const i = $('#sSenha'); i.type = i.type === 'password' ? 'text' : 'password'; $('#sVer').innerHTML = '<i class="fa-solid fa-eye' + (i.type === 'text' ? '-slash' : '') + '"></i>'; };
  $('#sVoltar').onclick = () => telaInicio();
  const entrar = () => {
    const c = $('#sCodigo').value.trim().toUpperCase(), u = $('#sUsuario').value.trim().toLowerCase(), pw = $('#sSenha').value;
    if (!c) return toast('Informe o código da empresa.', 'aviso');
    if (!u) return toast('Informe o seu usuário.', 'aviso');
    if (!pw) return toast('Informe a sua senha.', 'aviso');
    ocupado($('#sEntrar'), async () => {
      try {
        await entrarComSenha_(c, u, pw);
        LS.gravar('codigo', SENHA.codigo); LS.gravar('ultimoUsuario', u); LS.gravar('senha', SENHA);
        toast('Bem-vindo(a), ' + String(SENHA.usuario.nome || u).split(' ')[0] + '!', 'ok');
        await entrou();
      } catch (e) { sairSenha_(); toast(msgErro(e), 'erro'); $('#sSenha').value = ''; $('#sSenha').focus(); }
    });
  };
  $('#sEntrar').onclick = entrar;
  ['#sCodigo', '#sUsuario', '#sSenha'].forEach(q => $(q).addEventListener('keydown', e => { if (e.key === 'Enter') entrar(); }));
}
function fimSessaoSenha_(aviso) {
  LS.apagar('senha'); sairSenha_(); fecharModal();
  telaSenha(aviso || 'Sua sessão terminou. Entre de novo com o seu usuário e senha.');
}

async function telaEmpresas(forcarLista) {
  const conta = LS.ler('conta');
  telaEntrada('<div class="carregando"><div class="spin"></div>Procurando suas empresas…</div>');
  let lista = [];
  try { lista = await listarEmpresas_(); } catch (e) { if (String(e.message).includes('SESSAO_GOOGLE')) return telaInicio('Entre com o Google novamente.'); toast(msgErro(e), 'erro'); }
  let lic = { ok: false, motivo: 'NAO_LIBERADO' };
  try { lic = await situacaoLicenca_(conta.email, true); } catch (e) { toast(msgErro(e), 'erro'); }
  const dev = ehDesenvolvedor_(conta.email);
  const salva = LS.ler('emp');
  if (!forcarLista && salva && salva.id) return abrirEmpresa(salva.id);
  if (!forcarLista && lista.length === 1 && !dev) return abrirEmpresa(lista[0].id);
  LIBERADO_UI = !!(lic.ok || lista.length);
  if (!lista.length && !lic.ok) return telaSolicitar(lic);
  const minhas = lista.filter(e => String(e.dono).toLowerCase() === conta.email).length;
  const podeCriar = lic.ok && minhas < (lic.limite || 1);
  telaEntrada(
    '<h2 class="cartao-titulo">Olá, ' + esc((conta && conta.nome || '').split(' ')[0]) + '!</h2>' +
    '<p class="sub">' + esc(conta && conta.email) + '</p>' +
    (lista.length ? '<label style="text-align:left">Suas empresas</label>' + lista.map(e =>
      '<button class="linha" data-emp="' + esc(e.id) + '" style="width:100%;text-align:left"><i class="fa-solid fa-building"></i><div class="info"><b>' + esc(e.nome) + '</b><small>' + esc(e.dono) + '</small></div><i class="fa-solid fa-chevron-right"></i></button>').join('') : '') +

    (podeCriar ? '<button class="btn btn-prim" id="btnNovaEmp"><i class="fa-solid fa-plus"></i> Cadastrar ' + (lista.length ? 'outra' : 'a minha') + ' empresa</button>'
      : lic.ok ? '<p class="sub" style="font-size:.75rem">Sua liberação permite até ' + lic.limite + ' empresa(s). Para cadastrar outra, fale com o desenvolvedor.</p>'
      : '<button class="btn btn-sec" id="btnPedir"><i class="fa-solid fa-user-lock"></i> Solicitar liberação para cadastrar empresa</button>') +
    '<button class="btn btn-sec" id="btnEntrarEmp"><i class="fa-solid fa-user-group"></i> Entrar numa empresa que compartilharam comigo</button>' +
    '<p class="sub" style="font-size:.72rem;text-align:left">Foi convidado(a) pela sua empresa? Use o botão acima e escolha a planilha <b>"Aniversariantes – nome da empresa"</b> que foi compartilhada com você.</p>' +
    '<button class="btn btn-sec btn-peq" id="btnOutraConta"><i class="fa-solid fa-right-left"></i> Usar outra conta Google</button>',
    { rodape: dev ? botaoDev_('btnDev') : '' });
  document.querySelectorAll('[data-emp]').forEach(b => b.onclick = () => abrirEmpresa(b.dataset.emp));
  if ($('#btnNovaEmp')) $('#btnNovaEmp').onclick = () => mostrarSetup();
  if ($('#btnPedir')) $('#btnPedir').onclick = () => telaSolicitar(lic);
  if ($('#btnDev')) $('#btnDev').onclick = () => painelDev();
  $('#btnEntrarEmp').onclick = e => ocupado(e.currentTarget, async () => {
    try {
      const doc = await escolherNoDrive('planilha');
      if (doc) await abrirEmpresa(doc.id);
    } catch (er) { toast(msgErro(er), 'erro'); }
  });
  $('#btnOutraConta').onclick = trocarContaGoogle;
}

function trocarContaGoogle() {
  try { if (G.token) google.accounts.oauth2.revoke(G.token, () => { }); } catch (e) { }
  ['token', 'conta', 'emp', 'marca'].forEach(k => LS.apagar(k));
  G.token = ''; G.exp = 0; SESSAO.ok = false;
  telaInicio();
}

async function abrirEmpresa(id) {
  telaEntrada('<div class="carregando"><div class="spin"></div>Abrindo a empresa…</div>');
  try {
    await garantirToken();
    if (!G.email) await contaGoogle_();
    const r = await abrirEmpresa_(id);
    LS.gravar('emp', { id: id, nome: r.cfg.INSTITUICAO });
    const marca = { nome: r.cfg.INSTITUICAO, corPrimaria: r.cfg.COR_PRIMARIA, corDestaque: r.cfg.COR_DESTAQUE, cidade: r.cfg.EMPRESA_CIDADE, logo: await baixarDataUrl_(r.cfg.LOGO_ID) };
    LS.gravar('marca', marca); ESTADO = { empresa: marca }; aplicarMarca(marca);
    if (!r.usuario) {
      LS.apagar('emp');
      telaEntrada(marcaLogin() + '<h2>Sem acesso</h2><p class="sub">A conta <b>' + esc(G.email) + '</b> não está na equipe de <b>' + esc(r.cfg.INSTITUICAO) + '</b>.<br><br>Peça ao administrador para incluir o seu e-mail em Ajustes → Usuários.</p>' +
        '<button class="btn btn-sec" id="btnVoltar">Voltar</button>');
      $('#btnVoltar').onclick = () => telaEmpresas(true);
      return;
    }
    if (!r.usuario.ativo) { toast('Seu acesso a esta empresa está bloqueado. Fale com o administrador.', 'erro'); LS.apagar('emp'); return telaEmpresas(true); }
    if (!r.usuario.hash) return telaCriarPin();
    LS.gravar('pin_' + G.email + '_' + id, { hash: r.usuario.hash, salt: r.usuario.salt });
    telaPin();
  } catch (e) {
    if (String(e.message).includes('SESSAO_GOOGLE')) return telaInicio('Entre com o Google novamente.');
    if (String(e.message).startsWith('EMPRESA_SUSPENSA')) return telaSuspensa(e.message.split('|')[1]);
    LS.apagar('emp');
    toast(msgErro(e), 'erro');
    telaEmpresas(true);
  }
}

function campoPin(id, ph) {
  return '<input type="password" id="' + id + '" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" placeholder="' + ph + '" style="text-align:center;font-size:1.4rem;letter-spacing:8px">';
}

function telaPin(aviso) {
  LIBERADO_UI = true;
  const conta = LS.ler('conta') || {}, emp = LS.ler('emp') || {};
  if (!conta.email || !emp.id) return telaInicio();
  const m = LS.ler('marca'); if (m) aplicarMarca(m);
  telaEntrada(marcaLogin() +
    '<h2 class="cartao-titulo">' + esc(emp.nome || APP_NOME) + '</h2>' +
    '<p class="sub">' + esc(conta.nome || '') + '<br><small>' + esc(conta.email) + '</small></p>' +
    campoPin('pinEntrar', 'PIN') +
    '<button class="btn btn-prim" id="btnPin"><i class="fa-solid fa-unlock"></i> Entrar</button>' +
    '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
    '<button class="btn btn-sec btn-peq" id="btnEsqueci">Esqueci o PIN</button>' +
    '<button class="btn btn-sec btn-peq" id="btnTrocarEmp">Trocar de empresa / conta</button></div>');
  if (aviso) toast(aviso);
  setTimeout(() => $('#pinEntrar') && $('#pinEntrar').focus(), 60);
  const entrar = async () => {
    const pin = $('#pinEntrar').value.trim();
    if (!/^\d{4,8}$/.test(pin)) return toast('Digite o seu PIN (de 4 a 8 números).', 'aviso');
    const cache = LS.ler('pin_' + conta.email + '_' + emp.id);
    if (cache && cache.hash && (await hashPin_(pin, cache.salt)) !== cache.hash) { $('#pinEntrar').value = ''; return toast('PIN incorreto.', 'erro'); }
    await ocupado($('#btnPin'), async () => {
      try {
        await garantirToken();
        if (!G.email) await contaGoogle_();
        await abrirEmpresa_(emp.id);
        const r = await entrarComPin_(pin);
        LS.gravar('pin_' + conta.email + '_' + emp.id, { hash: r.hash, salt: r.salt });
        await entrou();
      } catch (e) {
        const m = msgErro(e);
        if (m.includes('SEM_PIN')) return telaCriarPin('O administrador pediu um PIN novo. Crie o seu.');
        if (m.startsWith('EMPRESA_SUSPENSA')) return telaSuspensa(m.split('|')[1]);
        if (m.includes('SESSAO_GOOGLE')) return toast('Não consegui falar com o Google. Tente de novo.', 'erro');
        toast(m, 'erro');
      }
    });
  };
  $('#btnPin').onclick = entrar;
  $('#pinEntrar').addEventListener('keydown', e => { if (e.key === 'Enter') entrar(); });
  $('#btnTrocarEmp').onclick = () => { LS.apagar('emp'); SESSAO.ok = false; ocupado($('#btnTrocarEmp'), async () => { try { await garantirToken(); await telaEmpresas(true); } catch (e) { telaInicio(); } }); };
  $('#btnEsqueci').onclick = async () => {
    if (!await confirmar('Esqueceu o PIN?', 'Para criar um PIN novo, confirme que é você entrando de novo com a conta Google ' + conta.email + '.', 'Confirmar com o Google')) return;
    try {
      await pedirToken('select_account', conta.email);
      const c = await contaGoogle_();
      if (c.email !== conta.email) { toast('Você entrou com outra conta (' + c.email + '). Use ' + conta.email + '.', 'erro'); return; }
      await abrirEmpresa_(emp.id);
      telaCriarPin();
    } catch (e) { toast(msgErro(e), 'erro'); }
  };
}

function telaCriarPin(aviso) {
  const emp = LS.ler('emp') || {};
  telaEntrada(marcaLogin() +
    '<h2>Crie o seu PIN</h2>' +
    '<p class="sub">Você vai usar este PIN para abrir o app de ' + esc(emp.nome || 'sua empresa') + ' neste e em outros aparelhos. Use de 4 a 8 números.</p>' +
    campoPin('pin1', 'Novo PIN') + campoPin('pin2', 'Repita o PIN') +
    '<button class="btn btn-prim" id="btnCriarPin"><i class="fa-solid fa-check"></i> Salvar PIN e entrar</button>');
  if (aviso) toast(aviso, 'aviso');
  $('#btnCriarPin').onclick = e => {
    const a = $('#pin1').value.trim(), b = $('#pin2').value.trim();
    if (!/^\d{4,8}$/.test(a)) return toast('O PIN deve ter de 4 a 8 números.', 'aviso');
    if (a !== b) return toast('Os PINs não conferem.', 'aviso');
    ocupado(e.currentTarget, async () => {
      try {
        const r = await criarPinPrimeiroAcesso_(a);
        LS.gravar('pin_' + G.email + '_' + emp.id, { hash: r.hash, salt: r.salt });
        toast('PIN criado! Bem-vindo(a).', 'ok');
        await entrou();
      } catch (er) { toast(msgErro(er), 'erro'); }
    });
  };
}

async function entrou() {
  LIBERADO_UI = true;
  TOKEN = 'online';
  ESTADO = await SERV.api_estado();
  aplicarMarca(ESTADO.empresa);
  LS.gravar('marca', ESTADO.empresa);
  await iniciar();
  // stories automáticos: prepara os cartões dos próximos dias em segundo plano
  setTimeout(() => { roboSincronizar_(false).catch(e => console.warn('robô:', e.message)); }, 5000);
  if (!modoSenha_()) setTimeout(() => { roboRegistrarEmpresa_().catch(e => console.warn('robô:', e.message)); }, 2500);
}


/* ==========================================================================
 *  LIBERAÇÃO PELO DESENVOLVEDOR
 * ========================================================================== */
const TEXTO_MOTIVO = {
  NAO_LIBERADO: 'Para usar o Confete, a sua conta precisa ser liberada pelo desenvolvedor.',
  BLOQUEADO: 'O acesso desta conta foi suspenso pelo desenvolvedor.',
  VENCIDO: 'A liberação desta conta venceu.',
  SEM_CONFIG: 'O app ainda está sendo configurado pelo desenvolvedor.',
  SEM_RESPOSTA: 'Não consegui conferir a liberação agora. Confira a internet e tente de novo em instantes.'
};

let vigiaLiberacao = null;
function telaSolicitar(lic) {
  const conta = LS.ler('conta') || {};
  const c = CFG_LOJA;
  const salvo = LS.ler('pedido') || {};
  clearInterval(vigiaLiberacao);
  const jaEnviou = salvo.enviadoEm && salvo.email === conta.email;
  telaEntrada('<i class="fa-solid fa-paper-plane fa-2x" style="color:var(--azul2)"></i>' +
    '<h2>' + (lic.motivo === 'BLOQUEADO' ? 'Acesso suspenso' : lic.motivo === 'VENCIDO' ? 'Liberação vencida' : 'Peça a liberação do app') + '</h2>' +
    '<p class="sub">' + esc(TEXTO_MOTIVO[lic.motivo] || TEXTO_MOTIVO.NAO_LIBERADO) + ' É rápido: preencha e toque em <b>Enviar pedido</b>.</p>' +
    '<div class="passos-mini"><span class="on">1 Preencher</span><span class="' + (jaEnviou ? 'on' : '') + '">2 Enviar</span><span>3 Liberado</span></div>' +
    '<label>Seu nome</label><input id="solNome" value="' + esc(salvo.nome || conta.nome || '') + '">' +
    '<label>Nome da empresa / instituição *</label><input id="solEmpresa" value="' + esc(salvo.empresa || '') + '" placeholder="Ex.: Prefeitura de Exemplo">' +
    '<label>Cidade – UF *</label><input id="solCidade" value="' + esc(salvo.cidade || '') + '" placeholder="Ex.: Ji-Paraná – RO">' +
    '<label>Seu WhatsApp *</label><input id="solFone" inputmode="tel" value="' + esc(salvo.whatsapp || '') + '" placeholder="69 99999-9999">' +
    '<p class="campo-dica" style="text-align:left">Conta Google que será liberada: <b>' + esc(conta.email || G.email) + '</b></p>' +
    '<button class="btn btn-whats" id="solEnviar" style="padding:14px;font-size:.95rem"><i class="fa-' + (c.DEV_WHATSAPP ? 'brands fa-whatsapp' : 'solid fa-envelope') + '"></i> Enviar pedido</button>' +
    (c.DEV_WHATSAPP && c.DEV_CONTATO ? '<button class="btn btn-sec btn-peq" id="solEmail"><i class="fa-solid fa-envelope"></i> Prefiro enviar por e-mail</button>' : '') +
    '<div id="solStatus">' + (jaEnviou ? '<div class="aguardando"><div class="spin"></div><span>Pedido enviado em ' + esc(salvo.enviadoEm) + '. Assim que for liberado, esta tela muda sozinha.</span></div>' : '') + '</div>' +
    '<button class="btn btn-sec" id="solVerificar"><i class="fa-solid fa-rotate"></i> Já fui liberado(a): verificar</button>' +
    '<details class="sol-mais"><summary>Fui convidado(a) por uma empresa</summary><p class="sub" style="font-size:.75rem">Se a sua empresa já usa o app e o administrador adicionou o seu e-mail, você não precisa de liberação:</p>' +
    '<button class="btn btn-sec btn-peq" id="solCompart"><i class="fa-solid fa-user-group"></i> Entrar na empresa que me convidou</button></details>' +
    '<button class="btn btn-sec btn-peq" id="solOutra"><i class="fa-solid fa-right-left"></i> Usar outra conta Google</button>',
    { destaque: 'liberacao' });

  const dados = () => ({ nome: $('#solNome').value.trim(), empresa: $('#solEmpresa').value.trim(), cidade: $('#solCidade').value.trim(), whatsapp: $('#solFone').value.trim(), email: conta.email || G.email });
  const valido = d => {
    if (!d.empresa) { toast('Informe o nome da empresa.', 'aviso'); $('#solEmpresa').focus(); return false; }
    if (!d.cidade) { toast('Informe a cidade.', 'aviso'); $('#solCidade').focus(); return false; }
    if (d.whatsapp.replace(/\D/g, '').length < 10) { toast('Informe o seu WhatsApp com DDD, para o desenvolvedor avisar quando liberar.', 'aviso'); $('#solFone').focus(); return false; }
    return true;
  };
  const texto = (d, comLink) => 'Olá! Quero usar o app *Confete* 🎉.\n\n' +
    '👤 ' + d.nome + '\n🏢 ' + d.empresa + '\n📍 ' + d.cidade + '\n📱 ' + d.whatsapp + '\n✉️ ' + d.email +
    (comLink ? '\n\nPara liberar, toque aqui:\n' + linkLiberacao_({ e: d.email, n: d.nome, emp: d.empresa, c: d.cidade, w: d.whatsapp }) : '');
  const registrar = d => {
    LS.gravar('pedido', Object.assign(d, { enviadoEm: new Date().toLocaleString('pt-BR').slice(0, 17) }));
    // guarda o pedido também no painel do desenvolvedor (se o robô estiver publicado)
    if (CFG_LOJA.ROBO_URL) roboChamar_('registrarPedido', { dados: { nome: d.nome, empresa: d.empresa, cidade: d.cidade, whatsapp: d.whatsapp } }).catch(e => console.warn('pedido:', e.message));
    $('#solStatus').innerHTML = '<div class="aguardando"><div class="spin"></div><span>Pedido enviado! Assim que o desenvolvedor liberar, esta tela muda sozinha. Pode fechar o app e voltar depois.</span></div>';
    document.querySelectorAll('.passos-mini span')[1].classList.add('on');
    vigiar();
  };
  const porEmail = d => { location.href = 'mailto:' + c.DEV_CONTATO + '?subject=' + encodeURIComponent('Liberação do app Confete – ' + d.empresa) + '&body=' + encodeURIComponent(texto(d, true).replace(/\*/g, '')); };
  $('#solEnviar').onclick = () => {
    const d = dados(); if (!valido(d)) return;
    if (c.DEV_WHATSAPP) abrir('https://wa.me/' + c.DEV_WHATSAPP.replace(/\D/g, '') + '?text=' + encodeURIComponent(texto(d, true)));
    else porEmail(d);
    registrar(d);
    toast('Seu pedido está pronto. É só tocar em enviar no ' + (c.DEV_WHATSAPP ? 'WhatsApp' : 'e-mail') + '.', 'ok');
  };
  if ($('#solEmail')) $('#solEmail').onclick = () => { const d = dados(); if (!valido(d)) return; porEmail(d); registrar(d); };
  const verificar = async (silencioso) => {
    try {
      await garantirToken();
      const l = await situacaoLicenca_(conta.email || G.email, true);
      if (l.ok) {
        clearInterval(vigiaLiberacao); LS.apagar('pedido');
        document.querySelectorAll('.passos-mini span').forEach(x => x.classList.add('on'));
        toast('Sua conta foi liberada! Agora cadastre a sua empresa.', 'ok');
        setTimeout(() => telaEmpresas(true), 900);
      } else if (!silencioso) toast(TEXTO_MOTIVO[l.motivo] || 'Ainda não foi liberada. Aguarde o desenvolvedor.', 'aviso');
    } catch (er) { if (!silencioso) toast(msgErro(er), 'erro'); }
  };
  const vigiar = () => { clearInterval(vigiaLiberacao); vigiaLiberacao = setInterval(() => { if (!$('#solStatus')) return clearInterval(vigiaLiberacao); verificar(true); }, 30000); };
  if (jaEnviou) vigiar();
  $('#solVerificar').onclick = e => ocupado(e.currentTarget, () => verificar(false));
  $('#solCompart').onclick = e => ocupado(e.currentTarget, async () => {
    try { const doc = await escolherNoDrive('planilha'); if (doc) await abrirEmpresa(doc.id); } catch (er) { toast(msgErro(er), 'erro'); }
  });
  $('#solOutra').onclick = () => { clearInterval(vigiaLiberacao); trocarContaGoogle(); };
  ligarAjuda();
}

function telaSuspensa(motivo) {
  LS.apagar('emp');
  const c = CFG_LOJA;
  telaEntrada('<i class="fa-solid fa-circle-pause fa-2x" style="color:var(--vermelho)"></i><h2>Empresa indisponível</h2>' +
    '<p class="sub">' + (motivo === 'VENCIDO' ? 'A liberação desta empresa venceu.' : motivo === 'SEM_CONFIG' ? 'O app ainda está sendo configurado pelo desenvolvedor.' : 'O uso do app por esta empresa foi suspenso pelo desenvolvedor.') +
    '<br><br>Os dados continuam guardados no Google Drive da empresa. Fale com o desenvolvedor' + (c.DEV_CONTATO ? ' (' + esc(c.DEV_CONTATO) + ')' : '') + '.</p>' +
    '<button class="btn btn-sec" id="btnVoltarSusp">Voltar</button>');
  $('#btnVoltarSusp').onclick = () => telaEmpresas(true);
}

/* ---------------- Painel do desenvolvedor ---------------- */
function garantirTelaDev() {
  if ($('#tela-dev')) return;
  const s = document.createElement('section');
  s.id = 'tela-dev'; s.className = 'tela'; s.hidden = true;
  document.querySelector('main').appendChild(s);
}

/* ==========================================================================
 *  PAINEL DO DESENVOLVEDOR – central de clientes (só a conta DEV_EMAIL)
 *  Clientes (liberações) · Pedidos · Empresas · Robô · Configuração
 * ========================================================================== */
const DEV = { aba: 'clientes', filtro: 'todos', ordem: 'recentes', busca: '', buscaEmp: '', dados: null };
function dataBr_(ymd) { return ymd ? String(ymd).split('-').reverse().join('/') : ''; }
function diasAteData_(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd || '')) return null;
  const h = new Date(); h.setHours(0, 0, 0, 0);
  return Math.round((new Date(ymd + 'T00:00:00') - h) / 86400000);
}
function situacaoCliente_(x) {
  if (x.status !== 'ATIVO') return { k: 'bloqueado', txt: 'Bloqueado', cls: 'erro' };
  const d = diasAteData_(x.validade);
  if (d != null && d < 0) return { k: 'vencido', txt: 'Vencido', cls: 'erro' };
  if (d != null && d <= 30) return { k: 'vencendo', txt: d === 0 ? 'Vence hoje' : 'Vence em ' + d + ' dia' + (d > 1 ? 's' : ''), cls: 'aviso' };
  return { k: 'ativo', txt: 'Liberado', cls: 'ok' };
}
function tsTexto_(t) {
  const m = String(t || '').match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  return m ? new Date(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime() : 0;
}
function foneWa_(f) { const d = String(f || '').replace(/\D/g, ''); return d.length <= 11 ? '55' + d : d; }

async function painelDev(aba) {
  garantirTelaDev();
  fecharModal();
  mostrarTela('dev');
  $('#menu').hidden = true; $('#btnUsuario').hidden = true; if ($('#fabNovo')) $('#fabNovo').hidden = true;
  if (typeof aba === 'string') DEV.aba = aba;
  const box = $('#tela-dev');
  box.innerHTML = '<div class="carregando"><div class="spin"></div>Abrindo o painel…</div>';
  try {
    await garantirToken();
    if (!ehDesenvolvedor_(G.email)) { box.innerHTML = '<div class="vazio">Somente o desenvolvedor.</div>'; return; }
    const lic = await devListar_();
    const rob = CFG_LOJA.ROBO_URL
      ? await roboChamar_('devClientes', { appUrl: location.origin + location.pathname, licencasPrivId: lic.ids.privado }).catch(e => ({ erro: msgErro(e) }))
      : { semRobo: true };
    DEV.dados = { lic: lic, rob: rob };
    desenharPainelDev();
    const pedido = lerPedidoDoLink_();
    if (pedido) {
      const ja = lic.lista.find(x => x.email === String(pedido.e || '').toLowerCase());
      formDev(ja || null, pedido);
    }
  } catch (e) { box.innerHTML = '<div class="vazio"><i class="fa-solid fa-triangle-exclamation"></i>' + esc(msgErro(e)) + '</div>'; }
}

function desenharPainelDev() {
  const box = $('#tela-dev');
  const { lic, rob } = DEV.dados;
  const lista = lic.lista, empresas = (rob && rob.empresas) || [];
  const comLic = new Set(lista.map(x => x.email));
  const pedidos = ((rob && rob.pedidos) || []).filter(p => p.situacao === 'PENDENTE' && !comLic.has(p.email));
  const n = { ativo: 0, vencendo: 0, vencido: 0, bloqueado: 0 };
  lista.forEach(x => n[situacaoCliente_(x).k]++);
  const pelaLista = CFG_LOJA.LICENCAS_ID === lic.ids.publico, peloRobo = !CFG_LOJA.LICENCAS_ID && CFG_LOJA.ROBO_URL && rob && !rob.erro;
  const configurado = pelaLista || peloRobo;
  const num = (v, rot, ic, alvo, cls) => '<button type="button" class="dev-num ' + (cls || '') + '" data-ir="' + alvo + '"><i class="' + ic + '"></i><b>' + v + '</b><span>' + rot + '</span></button>';
  box.innerHTML =
    '<div class="barra"><button class="btn btn-sec" id="devVoltar"><i class="fa-solid fa-arrow-left"></i> Voltar</button>' +
    '<a class="btn btn-sec" href="manual/desenvolvedor.html" target="_blank" rel="noopener" title="Guia do desenvolvedor" style="margin-left:auto"><i class="fa-solid fa-book"></i> Guia</a>' +
    '<button class="btn btn-prim" id="devNovo"><i class="fa-solid fa-user-plus"></i> Novo cliente</button></div>' +
    '<h2 class="titulo"><i class="fa-solid fa-shield-halved"></i> Painel do desenvolvedor</h2>' +
    (configurado ? '' : CFG_LOJA.ROBO_URL && !CFG_LOJA.LICENCAS_ID
      ? '<div class="aviso-linha" style="display:block;margin-bottom:10px"><b>O robô não respondeu</b> e é ele que confere a liberação dos clientes: ' + esc((rob && rob.erro) || '') + '<br>Toque em <b>Atualizar</b> daqui a pouco. Se continuar, veja a aba <b>Robô</b>.' +
        '<br><button class="btn btn-sec btn-peq" id="devRecarregar" style="margin-top:6px"><i class="fa-solid fa-rotate"></i> Atualizar</button></div>'
      : '<div class="aviso-linha" style="display:block;margin-bottom:10px"><b>Falta 1 passo para a liberação funcionar.</b> O jeito mais fácil: publique o robô uma vez (<code>.\\publicar.ps1 -Robo</code>) e pronto, não precisa de mais nada. ' +
        'Ou copie o ID abaixo para <code>LICENCAS_ID</code> no <code>docs\\config-loja.js</code> e publique (<code>.\\publicar.ps1 -Loja</code>).' +
        '<br><input readonly id="devIdPub" value="' + esc(lic.ids.publico) + '" style="margin-top:8px"><button class="btn btn-sec btn-peq" id="devCopiar" style="margin-top:6px"><i class="fa-solid fa-copy"></i> Copiar ID</button></div>') +
    '<div class="dev-nums">' +
    num(n.ativo + n.vencendo, 'clientes ativos', 'fa-solid fa-user-check', 'clientes:ativos', 'ok') +
    num(n.vencendo, 'vencem em 30 dias', 'fa-solid fa-hourglass-half', 'clientes:vencendo', n.vencendo ? 'aviso' : '') +
    num(n.vencido, 'vencidos', 'fa-solid fa-calendar-xmark', 'clientes:vencidos', n.vencido ? 'erro' : '') +
    num(n.bloqueado, 'bloqueados', 'fa-solid fa-ban', 'clientes:bloqueados', '') +
    num(pedidos.length, 'pedidos aguardando', 'fa-solid fa-inbox', 'pedidos', pedidos.length ? 'aviso' : '') +
    num(empresas.length, 'empresas', 'fa-solid fa-building', 'empresas', '') + '</div>' +
    '<div class="abas-aj dev-abas" role="tablist">' + [['clientes', 'Clientes (' + lista.length + ')', 'fa-solid fa-users'], ['pedidos', 'Pedidos' + (pedidos.length ? ' (' + pedidos.length + ')' : ''), 'fa-solid fa-inbox'],
      ['empresas', 'Empresas', 'fa-solid fa-building'], ['robo', 'Robô', 'fa-solid fa-robot'], ['config', 'Configuração', 'fa-solid fa-gear']]
      .map(a => '<button type="button" role="tab" data-dev-aba="' + a[0] + '" class="' + (DEV.aba === a[0] ? 'on' : '') + '"><i class="' + a[2] + '"></i><span>' + a[1] + '</span></button>').join('') + '</div>' +
    '<div id="devConteudo"></div>';
  $('#devVoltar').onclick = () => { if (SESSAO.ok) iniciar(); else telaEmpresas(true); };
  $('#devNovo').onclick = () => formDev(null);
  if ($('#devRecarregar')) $('#devRecarregar').onclick = () => painelDev();
  if ($('#devCopiar')) $('#devCopiar').onclick = () => { copiarTexto(lic.ids.publico); toast('ID copiado. Cole em LICENCAS_ID no config-loja.js.', 'ok'); };
  box.querySelectorAll('[data-dev-aba]').forEach(b => b.onclick = () => { DEV.aba = b.dataset.devAba; desenharPainelDev(); });
  box.querySelectorAll('.dev-num').forEach(b => b.onclick = () => {
    const [aba, filtro] = b.dataset.ir.split(':');
    DEV.aba = aba; if (filtro) DEV.filtro = filtro;
    desenharPainelDev();
  });
  const c = $('#devConteudo');
  if (DEV.aba === 'pedidos') devAbaPedidos(c, pedidos, rob);
  else if (DEV.aba === 'empresas') devAbaEmpresas(c, empresas, lista, rob);
  else if (DEV.aba === 'robo') painelRoboDev(c);
  else if (DEV.aba === 'config') devAbaConfig(c, lic, rob);
  else devAbaClientes(c, lista, empresas);
}

function devAbaClientes(c, lista, empresas) {
  const filtros = [['todos', 'Todos'], ['ativos', 'Ativos'], ['vencendo', 'Vencendo'], ['vencidos', 'Vencidos'], ['bloqueados', 'Bloqueados']];
  c.innerHTML =
    '<div class="dev-ferramentas"><input type="search" id="devBusca" placeholder="🔍 Nome, e-mail, empresa, cidade ou WhatsApp" value="' + esc(DEV.busca) + '">' +
    '<select id="devOrdem">' + [['recentes', 'Mais recentes'], ['nome', 'Nome (A–Z)'], ['validade', 'Vencimento'], ['empresas', 'Mais empresas']]
      .map(o => '<option value="' + o[0] + '"' + (DEV.ordem === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
    '<div class="filtros">' + filtros.map(f => '<button type="button" data-filtro="' + f[0] + '" class="' + (DEV.filtro === f[0] ? 'on' : '') + '">' + f[1] + '</button>').join('') + '</div>' +
    '<div id="devLista"></div>';
  const empsDe = email => empresas.filter(e => e.dono === email);
  const desenhar = () => {
    const q = normalizar(DEV.busca);
    let l = lista.filter(x => {
      const k = situacaoCliente_(x).k;
      if (DEV.filtro === 'ativos' && !(k === 'ativo' || k === 'vencendo')) return false;
      if (DEV.filtro === 'vencendo' && k !== 'vencendo') return false;
      if (DEV.filtro === 'vencidos' && k !== 'vencido') return false;
      if (DEV.filtro === 'bloqueados' && k !== 'bloqueado') return false;
      return !q || normalizar([x.email, x.nome, x.obs, x.cidade, x.whatsapp, x.notas, empsDe(x.email).map(e => e.nome).join(' ')].join(' ')).includes(q);
    });
    const ord = {
      recentes: (a, b) => tsTexto_(b.criado) - tsTexto_(a.criado),
      nome: (a, b) => (a.nome || a.email).localeCompare(b.nome || b.email, 'pt-BR'),
      validade: (a, b) => (a.validade || '9999') < (b.validade || '9999') ? -1 : 1,
      empresas: (a, b) => empsDe(b.email).length - empsDe(a.email).length
    }[DEV.ordem];
    l = l.slice().sort(ord);
    $('#devLista').innerHTML = l.length ? l.map(x => {
      const st = situacaoCliente_(x), emps = empsDe(x.email);
      return '<div class="usuario-item dev-cliente ' + st.k + '" data-email="' + esc(x.email) + '"><div class="usuario-cab"><div class="avatar">' + esc(iniciais(x.nome || x.email)) + '</div>' +
        '<div class="info"><b>' + esc(x.nome || x.email) + '</b><small>' + esc(x.email) + '</small></div><span class="chip ' + st.cls + '">' + esc(st.txt) + '</span></div>' +
        '<div class="dev-detalhes">' +
        (x.obs ? '<span><i class="fa-solid fa-building"></i> ' + esc(x.obs) + '</span>' : '') +
        (x.cidade ? '<span><i class="fa-solid fa-location-dot"></i> ' + esc(x.cidade) + '</span>' : '') +
        (x.whatsapp ? '<span><i class="fa-brands fa-whatsapp"></i> ' + esc(x.whatsapp) + '</span>' : '') +
        '<span><i class="fa-solid fa-layer-group"></i> usa ' + emps.length + ' de ' + x.limite + ' empresa' + (x.limite > 1 ? 's' : '') + '</span>' +
        '<span><i class="fa-solid fa-calendar-check"></i> ' + (x.validade ? 'válido até ' + dataBr_(x.validade) : 'sem vencimento') + '</span>' +
        (x.criado ? '<span><i class="fa-regular fa-clock"></i> cliente desde ' + esc(String(x.criado).slice(0, 10)) + '</span>' : '') + '</div>' +
        (emps.length ? '<div class="dev-emps">' + emps.map(e => '<div><i class="fa-solid fa-building"></i> <b>' + esc(e.nome) + '</b><small>' + esc([e.cidade, e.ativos + ' aniversariantes', e.usuarios + ' usuário(s)', 'último acesso ' + String(e.ultimoAcesso).slice(0, 10)].filter(Boolean).join(' · ')) +
          (e.stories ? ' · <i class="fa-solid fa-robot"></i> stories' : '') + '</small></div>').join('') + '</div>' : '') +
        (x.notas ? '<div class="dev-notas"><i class="fa-solid fa-note-sticky"></i> ' + esc(x.notas) + '</div>' : '') +
        '<div class="usuario-acoes">' +
        '<button class="btn btn-sec btn-peq" data-acao="editar"><i class="fa-solid fa-pen"></i> Editar</button>' +
        '<button class="btn btn-sec btn-peq" data-acao="renovar"><i class="fa-solid fa-calendar-plus"></i> Renovar</button>' +
        (x.whatsapp ? '<button class="btn btn-sec btn-peq" data-acao="whats"><i class="fa-brands fa-whatsapp"></i> WhatsApp</button>' : '') +
        '<button class="btn btn-sec btn-peq" data-acao="email"><i class="fa-solid fa-envelope"></i> E-mail</button>' +
        (x.status === 'ATIVO' ? '<button class="btn btn-sec btn-peq" data-acao="avisar"><i class="fa-solid fa-bullhorn"></i> Reenviar acesso</button>' : '') +
        '<button class="btn ' + (x.status === 'ATIVO' ? 'btn-perigo' : 'btn-sec') + ' btn-peq" data-acao="bloquear">' + (x.status === 'ATIVO' ? '<i class="fa-solid fa-ban"></i> Bloquear' : '<i class="fa-solid fa-check"></i> Liberar de novo') + '</button>' +
        '<button class="btn btn-perigo btn-peq" data-acao="remover"><i class="fa-solid fa-trash"></i> Remover</button></div></div>';
    }).join('') : '<div class="vazio"><i class="fa-solid fa-inbox"></i>' + (lista.length ? 'Ninguém encontrado com esse filtro ou busca.' : 'Nenhum cliente ainda. Toque em <b>Novo cliente</b> ou libere um pedido.') + '</div>';
    $('#devLista').querySelectorAll('[data-acao]').forEach(b => b.onclick = () => acaoCliente(b, lista.find(y => y.email === b.closest('[data-email]').dataset.email)));
  };
  desenhar();
  $('#devBusca').oninput = e => { DEV.busca = e.target.value; desenhar(); };
  $('#devOrdem').onchange = e => { DEV.ordem = e.target.value; desenhar(); };
  c.querySelectorAll('[data-filtro]').forEach(b => b.onclick = () => { DEV.filtro = b.dataset.filtro; c.querySelectorAll('[data-filtro]').forEach(y => y.classList.toggle('on', y === b)); desenhar(); });
}

async function acaoCliente(b, x) {
  const a = b.dataset.acao;
  if (a === 'editar') return formDev(x);
  if (a === 'renovar') return renovarCliente(x);
  if (a === 'whats') return abrir('https://wa.me/' + foneWa_(x.whatsapp) + '?text=' + encodeURIComponent('Olá' + (x.nome ? ', ' + x.nome.split(' ')[0] : '') + '! Aqui é do app Confete.'));
  if (a === 'email') { location.href = 'mailto:' + x.email + '?subject=' + encodeURIComponent('App Confete'); return; }
  if (a === 'avisar') return avisoLiberado(x);
  if (a === 'bloquear') {
    const bloquear = x.status === 'ATIVO';
    if (bloquear && !await confirmar('Bloquear ' + (x.nome || x.email) + '?', 'As empresas desta conta deixam de abrir para todos da equipe até você liberar de novo. Nenhum dado é apagado.', 'Bloquear', true)) return;
    return ocupado(b, async () => { try { await devSalvar_(Object.assign({}, x, { status: bloquear ? 'BLOQUEADO' : 'ATIVO' })); toast((x.nome || x.email) + (bloquear ? ' foi bloqueado(a).' : ' foi liberado(a) de novo.'), 'ok'); painelDev(); } catch (er) { toast(msgErro(er), 'erro'); } });
  }
  if (a === 'remover') {
    if (!await confirmar('Remover ' + (x.nome || x.email) + '?', 'A conta perde a liberação e as empresas dela deixam de abrir. Os dados do cliente no Drive dele não são apagados. Para só pausar, prefira BLOQUEAR.', 'Remover', true)) return;
    return ocupado(b, async () => { try { await devExcluir_(x.email); toast('Cliente removido da lista.', 'ok'); painelDev(); } catch (er) { toast(msgErro(er), 'erro'); } });
  }
}

function renovarCliente(x) {
  const hoje = new Date(); hoje.setHours(12, 0, 0, 0);
  const atual = x.validade ? new Date(x.validade + 'T12:00:00') : null;
  const base = atual && atual > hoje ? atual : hoje;
  const mais = m => { const d = new Date(base); d.setMonth(d.getMonth() + m); return ymdLocal_(d); };
  const ops = [['+1 mês', mais(1)], ['+3 meses', mais(3)], ['+6 meses', mais(6)], ['+1 ano', mais(12)], ['Sem vencimento', '']];
  abrirModal('Renovar ' + (x.nome || x.email),
    '<p class="dica">Hoje: <b>' + (x.validade ? 'válido até ' + dataBr_(x.validade) : 'sem vencimento') + '</b>' + (x.status !== 'ATIVO' ? ' (bloqueado)' : '') +
    '. O prazo novo conta a partir ' + (base === hoje ? 'de <b>hoje</b>' : 'do <b>vencimento atual</b>') + '. Renovar também libera a conta, se estiver bloqueada.</p>' +
    '<div class="dev-renovar">' + ops.map(o => '<button class="btn btn-sec" data-val="' + o[1] + '"><b>' + o[0] + '</b><small>' + (o[1] ? 'até ' + dataBr_(o[1]) : 'nunca vence') + '</small></button>').join('') + '</div>');
  document.querySelectorAll('.dev-renovar [data-val]').forEach(b => b.onclick = () => ocupado(b, async () => {
    try {
      await devSalvar_(Object.assign({}, x, { validade: b.dataset.val, status: 'ATIVO' }));
      toast('Renovado: ' + (b.dataset.val ? 'válido até ' + dataBr_(b.dataset.val) : 'sem vencimento') + ' ✅', 'ok');
      painelDev();
    } catch (er) { toast(msgErro(er), 'erro'); }
  }));
}

function devAbaPedidos(c, pedidos, rob) {
  if (rob && rob.semRobo) {
    c.innerHTML = '<p class="dica"><i class="fa-solid fa-circle-info"></i> Os pedidos chegam pelo seu WhatsApp (ou e-mail). Para guardá-los também aqui, publique o robô: <code>.\\publicar.ps1 -Robo</code>.</p>';
    return;
  }
  c.innerHTML = (rob && rob.erro ? '<div class="aviso-linha" style="display:block"><i class="fa-solid fa-triangle-exclamation"></i> Não consegui falar com o robô: ' + esc(rob.erro) + '</div>' : '') +
    '<p class="dica">Pedidos feitos pelo app que ainda não foram liberados. Eles também chegam pelo seu WhatsApp.</p>' +
    (pedidos.length ? pedidos.slice().sort((a, b) => tsTexto_(b.quando) - tsTexto_(a.quando)).map(p =>
      '<div class="usuario-item" data-email="' + esc(p.email) + '"><div class="usuario-cab"><div class="avatar">' + esc(iniciais(p.nome || p.email)) + '</div>' +
      '<div class="info"><b>' + esc(p.nome || p.email) + '</b><small>' + esc(p.email) + '</small></div><span class="chip aviso">' + esc(String(p.quando).slice(0, 10)) + '</span></div>' +
      '<div class="dev-detalhes">' + (p.empresa ? '<span><i class="fa-solid fa-building"></i> ' + esc(p.empresa) + '</span>' : '') + (p.cidade ? '<span><i class="fa-solid fa-location-dot"></i> ' + esc(p.cidade) + '</span>' : '') +
      (p.whatsapp ? '<span><i class="fa-brands fa-whatsapp"></i> ' + esc(p.whatsapp) + '</span>' : '') + '</div>' +
      '<div class="usuario-acoes"><button class="btn btn-whats btn-peq" data-p="liberar"><i class="fa-solid fa-check"></i> Liberar</button>' +
      (p.whatsapp ? '<button class="btn btn-sec btn-peq" data-p="whats"><i class="fa-brands fa-whatsapp"></i> WhatsApp</button>' : '') +
      '<button class="btn btn-perigo btn-peq" data-p="descartar"><i class="fa-solid fa-xmark"></i> Descartar</button></div></div>').join('')
      : '<div class="vazio"><i class="fa-solid fa-inbox"></i>Nenhum pedido aguardando.</div>');
  c.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => {
    const p = pedidos.find(y => y.email === b.closest('[data-email]').dataset.email);
    if (b.dataset.p === 'liberar') return formDev(null, { e: p.email, n: p.nome, emp: p.empresa, c: p.cidade, w: p.whatsapp });
    if (b.dataset.p === 'whats') return abrir('https://wa.me/' + foneWa_(p.whatsapp));
    if (!await confirmar('Descartar o pedido de ' + (p.nome || p.email) + '?', 'O pedido sai da lista. Se a pessoa pedir de novo, ele volta a aparecer.', 'Descartar', true)) return;
    ocupado(b, async () => { try { await roboChamar_('devPedido', { email: p.email, situacao: 'DESCARTADO' }); toast('Pedido descartado.', 'ok'); painelDev(); } catch (er) { toast(msgErro(er), 'erro'); } });
  });
}

function devAbaEmpresas(c, empresas, lista, rob) {
  if (rob && rob.semRobo) {
    c.innerHTML = '<p class="dica"><i class="fa-solid fa-circle-info"></i> As empresas dos clientes ficam no Google Drive de cada um. Para ver aqui a lista de empresas (nome, cidade, número de aniversariantes e último acesso), publique o robô: <code>.\\publicar.ps1 -Robo</code>.</p>';
    return;
  }
  c.innerHTML = (rob && rob.erro ? '<div class="aviso-linha" style="display:block"><i class="fa-solid fa-triangle-exclamation"></i> Não consegui falar com o robô: ' + esc(rob.erro) + '</div>' : '') +
    '<input type="search" id="devBuscaEmp" placeholder="🔍 Empresa, cidade ou cliente" value="' + esc(DEV.buscaEmp) + '" style="margin-bottom:10px">' +
    '<div id="devListaEmp"></div>' +
    '<p class="dica"><i class="fa-solid fa-circle-info"></i> Cada empresa aparece (e é atualizada) quando alguém da equipe dela abre o app. Os dados das pessoas continuam só no Drive do cliente; aqui ficam apenas o nome, a cidade e os números.</p>';
  const desenhar = () => {
    const q = normalizar(DEV.buscaEmp);
    const nomeDono = e => { const x = lista.find(y => y.email === e.dono); return x ? (x.nome || x.email) : e.dono; };
    const l = empresas.filter(e => !q || normalizar([e.nome, e.cidade, e.dono, nomeDono(e)].join(' ')).includes(q)).sort((a, b) => tsTexto_(b.ultimoAcesso) - tsTexto_(a.ultimoAcesso));
    $('#devListaEmp').innerHTML = l.length ? l.map(e => {
      const x = lista.find(y => y.email === e.dono), st = x ? situacaoCliente_(x) : { txt: 'sem liberação', cls: 'erro' };
      return '<div class="usuario-item"><div class="usuario-cab"><div class="avatar"><i class="fa-solid fa-building"></i></div>' +
        '<div class="info"><b>' + esc(e.nome || '(sem nome)') + '</b><small>' + esc(e.cidade || '') + '</small></div>' + (e.stories ? '<span class="chip ok"><i class="fa-solid fa-robot"></i> stories</span>' : '') + '</div>' +
        '<div class="dev-detalhes"><span><i class="fa-solid fa-user-tie"></i> ' + esc(nomeDono(e)) + ' <span class="chip ' + st.cls + '" style="font-size:.62rem">' + esc(st.txt) + '</span></span>' +
        '<span><i class="fa-solid fa-cake-candles"></i> ' + e.ativos + ' aniversariantes ativos (' + e.aniversariantes + ' no total)</span>' +
        '<span><i class="fa-solid fa-users-gear"></i> ' + e.usuarios + ' usuário(s)</span>' +
        '<span><i class="fa-regular fa-clock"></i> último acesso ' + esc(String(e.ultimoAcesso).slice(0, 16)) + (e.ultimoUsuario ? ' por ' + esc(e.ultimoUsuario) : '') + '</span>' +
        (e.criada ? '<span><i class="fa-solid fa-flag"></i> desde ' + esc(String(e.criada).slice(0, 10)) + '</span>' : '') + '</div></div>';
    }).join('') : '<div class="vazio"><i class="fa-solid fa-building"></i>' + (empresas.length ? 'Nenhuma empresa com essa busca.' : 'Nenhuma empresa registrada ainda.') + '</div>';
  };
  desenhar();
  $('#devBuscaEmp').oninput = e => { DEV.buscaEmp = e.target.value; desenhar(); };
}

function devAbaConfig(c, lic, rob) {
  const link = location.origin + location.pathname;
  c.innerHTML = '<div class="painel">' +
    '<h3><i class="fa-solid fa-link"></i> Link do app</h3><p class="dica">Mande este link para os clientes.</p>' +
    '<div style="display:flex;gap:6px"><input readonly value="' + esc(link) + '"><button class="btn btn-sec btn-peq" id="cfgLink"><i class="fa-solid fa-copy"></i></button></div>' +
    '<h3 style="margin-top:16px"><i class="fa-solid fa-key"></i> Lista de liberação</h3>' +
    (CFG_LOJA.LICENCAS_ID === lic.ids.publico ? '<p><span class="chip ok"><i class="fa-solid fa-check"></i> ativa (lista pública)</span></p>'
      : CFG_LOJA.ROBO_URL && !CFG_LOJA.LICENCAS_ID ? '<p>' + (rob && !rob.erro ? '<span class="chip ok"><i class="fa-solid fa-check"></i> ativa pelo robô</span>' : '<span class="chip erro">robô sem resposta</span>') + ' <span class="sub">(não precisa do LICENCAS_ID)</span></p>'
      : '<p class="aviso-linha" style="display:block">Ainda não ativa: publique o robô (<code>.\\publicar.ps1 -Robo</code>) ou copie o ID público para <code>LICENCAS_ID</code> e publique.</p>') +
    '<p class="sub">ID público: <code>' + esc(lic.ids.publico) + '</code></p>' +
    '<p class="dica"><a href="https://docs.google.com/spreadsheets/d/' + esc(lic.ids.privado) + '/edit" target="_blank">Planilha privada (e-mails)</a> · ' +
    '<a href="https://docs.google.com/spreadsheets/d/' + esc(lic.ids.publico) + '/edit" target="_blank">Planilha pública (só códigos)</a></p>' +
    '<h3 style="margin-top:16px"><i class="fa-solid fa-robot"></i> Robô</h3>' +
    '<p>' + (CFG_LOJA.ROBO_URL ? (rob && rob.erro ? '<span class="chip erro">sem resposta</span> ' + esc(rob.erro) : '<span class="chip ok">no ar</span>') : '<span class="chip">não publicado</span> rode <code>.\\publicar.ps1 -Robo</code>') + '</p>' +
    '<h3 style="margin-top:16px"><i class="fa-solid fa-book"></i> Manuais</h3>' +
    '<p class="dica"><a href="manual/desenvolvedor.html" target="_blank">Guia do desenvolvedor</a> · <a href="manual/liberacao.html" target="_blank">Primeiros passos</a> · <a href="manual/uso.html" target="_blank">Guia do app</a> · <a href="privacidade.html" target="_blank">Privacidade</a></p></div>';
  $('#cfgLink').onclick = () => { copiarTexto(link); toast('Link copiado.', 'ok'); };
}

function formDev(x, pedido) {
  const novo = !x;
  x = x || { status: 'ATIVO', limite: 1 };
  if (pedido) x = Object.assign({}, x, { email: pedido.e || x.email, nome: pedido.n || x.nome, obs: pedido.emp || x.obs, cidade: pedido.c || x.cidade, whatsapp: pedido.w || x.whatsapp });
  const hoje = new Date(); hoje.setHours(12, 0, 0, 0);
  const daqui = m => { const d = new Date(hoje); d.setMonth(d.getMonth() + m); return ymdLocal_(d); };
  abrirModal(novo ? (pedido ? 'Pedido de liberação' : 'Novo cliente') : 'Editar cliente',
    (pedido ? '<p class="dica"><i class="fa-solid fa-envelope-open-text"></i> Dados vindos do pedido. Confira e toque em <b>Liberar</b>.</p>' : novo ? '<p class="dica">Informe a <b>conta Google</b> (Gmail) do cliente. Ela poderá cadastrar empresas no app.</p>' : '') +
    '<label>E-mail Google <span class="obrig">*</span></label><input id="dvEmail" type="email" autocapitalize="none" value="' + esc(x.email || '') + '"' + (novo ? '' : ' disabled') + ' placeholder="cliente@gmail.com">' +
    '<div class="grade2"><div><label>Nome</label><input id="dvNome" value="' + esc(x.nome || '') + '"></div>' +
    '<div><label>WhatsApp</label><input id="dvWhats" inputmode="tel" value="' + esc(x.whatsapp || '') + '" placeholder="69 99999-9999"></div></div>' +
    '<div class="grade2"><div><label>Empresa</label><input id="dvObs" value="' + esc(x.obs || '') + '" placeholder="Ex.: Prefeitura de Exemplo"></div>' +
    '<div><label>Cidade – UF</label><input id="dvCidade" value="' + esc(x.cidade || '') + '" placeholder="Ex.: Cacoal – RO"></div></div>' +
    '<div class="grade2"><div><label>Pode criar até</label><input id="dvLimite" type="number" min="1" max="99" value="' + esc(x.limite) + '"><div class="campo-dica">empresa(s)</div></div>' +
    '<div><label>Válido até</label><input id="dvValidade" type="date" value="' + esc(x.validade || '') + '"><div class="campo-dica">Vazio = sem vencimento</div></div></div>' +
    '<div class="dev-prazos">' + [['+1 mês', daqui(1)], ['+6 meses', daqui(6)], ['+1 ano', daqui(12)], ['Sem vencimento', '']].map(o => '<button type="button" class="btn btn-sec btn-peq" data-prazo="' + o[1] + '">' + o[0] + '</button>').join('') + '</div>' +
    (novo ? '<input type="hidden" id="dvStatus" value="ATIVO">' : '<label>Situação</label><select id="dvStatus"><option value="ATIVO"' + (x.status === 'ATIVO' ? ' selected' : '') + '>Liberado</option><option value="BLOQUEADO"' + (x.status === 'BLOQUEADO' ? ' selected' : '') + '>Bloqueado</option></select>') +
    '<label>Anotações (só você vê)</label><textarea id="dvNotas" rows="3" placeholder="Ex.: plano anual pago em 12/2026; contato do financeiro…">' + esc(x.notas || '') + '</textarea>' +
    '<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-sec" id="dvCancelar">Cancelar</button>' +
    '<button class="btn btn-whats" id="dvSalvar" style="flex:1;padding:13px"><i class="fa-solid fa-check"></i> ' + (novo ? 'Liberar' : 'Salvar') + '</button></div>');
  document.querySelectorAll('.dev-prazos [data-prazo]').forEach(b => b.onclick = () => { $('#dvValidade').value = b.dataset.prazo; });
  $('#dvCancelar').onclick = fecharModal;
  $('#dvSalvar').onclick = e => ocupado(e.currentTarget, async () => {
    try {
      const d = { email: $('#dvEmail').value, nome: $('#dvNome').value, whatsapp: $('#dvWhats').value, obs: $('#dvObs').value, cidade: $('#dvCidade').value,
        limite: $('#dvLimite').value, validade: $('#dvValidade').value, status: $('#dvStatus').value, notas: $('#dvNotas').value };
      const r = await devSalvar_(d);
      if (pedido) history.replaceState(null, '', location.pathname);
      if ((pedido || r.novo) && CFG_LOJA.ROBO_URL) roboChamar_('devPedido', { email: String(d.email).trim().toLowerCase(), situacao: 'LIBERADO' }).catch(() => { });
      if (r.novo || pedido) return avisoLiberado(d, true);
      toast('Cliente atualizado.', 'ok'); fecharModal(); painelDev();
    } catch (er) { toast(msgErro(er), 'erro'); }
  });
}

/** Depois de liberar: um toque para avisar o cliente. */
function avisoLiberado(d, novo) {
  const link = location.origin + location.pathname;
  const msg = 'Olá' + (d.nome ? ', ' + d.nome.split(' ')[0] : '') + '! ✅ Sua conta (' + d.email + ') foi *liberada* no app *Confete* 🎉.\n\n' +
    'Abra ' + link + ' , entre com o Google e cadastre a sua empresa.\nGuia do app: ' + link + 'manual/uso.html';
  const fone = String(d.whatsapp || '').replace(/\D/g, '');
  const porRobo = !!CFG_LOJA.ROBO_URL;
  abrirModal(novo ? 'Conta liberada!' : 'Reenviar acesso', '<div style="text-align:center"><i class="fa-solid fa-circle-check fa-3x" style="color:#22A55A"></i>' +
    '<p><b>' + esc(d.email) + '</b> já pode cadastrar ' + (parseInt(d.limite, 10) > 1 ? 'até ' + esc(d.limite) + ' empresas' : '1 empresa') + '.</p>' +
    (novo && porRobo ? '<p id="avStatusEmail" class="sub"><i class="fa-solid fa-spinner fa-spin"></i> Enviando e-mail de aviso ao cliente…</p>' : '') +
    (novo ? '<p class="sub">Se a tela de pedido do cliente estiver aberta, ela muda sozinha em até 30 segundos.</p>' : '') + '</div>' +
    (fone ? '<button class="btn btn-whats" id="avWhats" style="width:100%;padding:13px"><i class="fa-brands fa-whatsapp"></i> Avisar o cliente pelo WhatsApp</button>' : '') +
    '<button class="btn btn-sec" id="avEmail" style="width:100%;margin-top:8px"><i class="fa-solid fa-envelope"></i> ' + (novo && porRobo ? 'Mandar o e-mail de novo' : 'Avisar por e-mail') + '</button>' +
    '<button class="btn btn-sec" id="avFechar" style="width:100%;margin-top:8px">Fechar</button>');
  if ($('#avWhats')) $('#avWhats').onclick = () => abrir('https://wa.me/' + (fone.length <= 11 ? '55' + fone : fone) + '?text=' + encodeURIComponent(msg));
  const enviarEmail = async () => {
    if (!porRobo) { location.href = 'mailto:' + d.email + '?subject=' + encodeURIComponent('Sua conta no Confete foi liberada') + '&body=' + encodeURIComponent(msg.replace(/\*/g, '')); return; }
    try {
      await roboChamar_('devAvisarCliente', { email: String(d.email).trim().toLowerCase(), nome: d.nome || '' });
      if ($('#avStatusEmail')) $('#avStatusEmail').innerHTML = '<i class="fa-solid fa-envelope-circle-check" style="color:#22A55A"></i> E-mail de aviso enviado para o cliente.';
      else toast('E-mail enviado para ' + d.email + '.', 'ok');
    } catch (er) {
      if ($('#avStatusEmail')) $('#avStatusEmail').innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Não consegui mandar o e-mail (' + esc(msgErro(er)) + '). Use o WhatsApp.';
      else toast(msgErro(er), 'erro');
    }
  };
  $('#avEmail').onclick = e => ocupado(e.currentTarget, enviarEmail);
  $('#avFechar').onclick = () => { fecharModal(); painelDev(); };
  if (novo && porRobo) enviarEmail();
}

/* ---------------- Cadastro da empresa (substitui o "Primeiro acesso") ---------------- */
mostrarSetup = async function () {
  const contaL = LS.ler('conta') || {};
  try {
    const lic = await situacaoLicenca_(contaL.email, true);
    if (!lic.ok) return telaSolicitar(lic);
  } catch (e) { return toast(msgErro(e), 'erro'); }
  mostrarTela('setup');
  const conta = LS.ler('conta') || {};
  let logo = '', pasta = null;
  ESTADO = ESTADO || { empresa: {} };
  $('#setupForm').innerHTML =
    '<h4 class="sec">1. Empresa</h4>' + blocoLogo('sLogo', '') + camposEmpresa({}) +
    '<h4 class="sec">2. Onde guardar os dados (no seu Google Drive)</h4>' +
    '<label class="opcao-pasta"><input type="radio" name="ondePasta" value="nova" checked> <span><b>Criar a pasta "Aniversariantes – nome da empresa" no Meu Drive</b><br><small class="sub">Recomendado.</small></span></label>' +
    '<label class="opcao-pasta"><input type="radio" name="ondePasta" value="escolher"> <span><b>Criar dentro de uma pasta que eu escolher</b><br><small class="sub" id="pastaEscolhida">Nenhuma pasta escolhida.</small></span></label>' +
    '<p class="campo-dica">Lá ficam a planilha, as fotos dos colaboradores, o logo e as cópias de segurança. Os dados são seus: o desenvolvedor do app não tem acesso.</p>' +
    '<h4 class="sec">3. Você (administrador)</h4>' +
    '<div class="grade2"><div><label>Seu nome</label><input id="sNome" value="' + esc(conta.nome || '') + '"></div>' +
    '<div><label>Conta Google</label><input value="' + esc(conta.email || '') + '" disabled></div></div>' +
    '<div class="grade2"><div><label>Crie um PIN (4 a 8 números) *</label>' + campoPin('sPin', '••••') + '</div>' +
    '<div><label>Repita o PIN *</label>' + campoPin('sPin2', '••••') + '</div></div>' +
    '<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-sec" id="sVoltar">Voltar</button>' +
    '<button class="btn btn-prim" id="sSalvar" style="flex:1;padding:14px"><i class="fa-solid fa-check"></i> Criar empresa e entrar</button></div>' +
    '<p class="dica" style="text-align:center">Leva uns 10 segundos.</p>';
  const palS = $('#setupForm [data-paleta]');
  ligarLogo('sLogo', (u) => { logo = u; montarPaleta(palS, u, 'data-e', !!u); });
  montarPaleta(palS, '', 'data-e', false);
  document.querySelectorAll('[name=ondePasta]').forEach(r => r.onchange = async () => {
    if (r.value !== 'escolher' || !r.checked) return;
    try {
      const doc = await escolherNoDrive('pasta');
      if (doc) { pasta = doc; $('#pastaEscolhida').innerHTML = '<i class="fa-solid fa-folder"></i> ' + esc(doc.name); }
      else if (!pasta) document.querySelector('[name=ondePasta][value=nova]').checked = true;
    } catch (e) { toast(msgErro(e), 'erro'); document.querySelector('[name=ondePasta][value=nova]').checked = true; }
  });
  $('#sVoltar').onclick = () => telaEmpresas(true);
  $('#sSalvar').onclick = e => {
    const d = Object.assign(lerCamposEmpresa($('#setupForm')), { nome: $('#sNome').value });
    if (!String(d.INSTITUICAO || '').trim()) return toast('Informe o nome da empresa.', 'aviso');
    const pin = $('#sPin').value.trim();
    if (!/^\d{4,8}$/.test(pin)) return toast('O PIN deve ter de 4 a 8 números.', 'aviso');
    if (pin !== $('#sPin2').value.trim()) return toast('Os PINs não conferem.', 'aviso');
    const escolher = document.querySelector('[name=ondePasta]:checked').value === 'escolher';
    if (escolher && !pasta) return toast('Escolha a pasta ou marque a primeira opção.', 'aviso');
    ocupado(e.currentTarget, async () => {
      try {
        await garantirToken();
        const r = await criarEmpresa_(d, escolher ? pasta.id : '', logo || null, pin);
        LS.gravar('emp', { id: r.id, nome: r.nome });
        const u = await entrarComPin_(pin);
        LS.gravar('pin_' + G.email + '_' + r.id, { hash: u.hash, salt: u.salt });
        toast('Empresa criada no seu Google Drive! Bem-vindo(a).', 'ok');
        await entrou();
      } catch (er) { toast(msgErro(er), 'erro'); }
    });
  };
};

/* ---------------- Substituições de telas do Script.html ---------------- */
mostrarLogin = function (aviso) { if (modoSenha_()) return fimSessaoSenha_(aviso); SESSAO.ok = false; telaPin(aviso); };
sair = function () {
  if (modoSenha_()) { LS.apagar('senha'); sairSenha_(); fecharModal(); return telaSenha('Você saiu. Até logo!'); }
  SESSAO.ok = false; fecharModal(); telaPin('App bloqueado. Digite o PIN para voltar.');
};

function minhaContaSenha_() {
  abrirModal('Minha conta',
    '<p><b>' + esc(EU.nome) + '</b> <span class="perfil">' + (EU.perfil === 'ADMIN' ? 'Administrador' : 'Operador') + '</span><br><span class="sub"><i class="fa-solid fa-key"></i> Usuário: ' + esc(EU.usuario) + ' · empresa ' + esc(SENHA.codigo) + '</span></p>' +
    (EU.perfil === 'ADMIN' ? '<button class="btn btn-prim" id="mUsuarios" style="width:100%"><i class="fa-solid fa-users-gear"></i> Gerenciar equipe</button>' : '') +
    '<h4 class="sec">Trocar senha</h4>' +
    '<label>Senha atual</label><input type="password" id="mAtual" autocomplete="current-password">' +
    '<div class="grade2"><div><label>Nova senha</label><input type="password" id="mNova" autocomplete="new-password" placeholder="mínimo 6 caracteres"></div>' +
    '<div><label>Repita</label><input type="password" id="mNova2" autocomplete="new-password"></div></div>' +
    '<button class="btn btn-sec" id="mSalvar" style="width:100%;margin-top:8px"><i class="fa-solid fa-key"></i> Salvar nova senha</button>' +
    '<h4 class="sec">Sessão</h4>' +
    '<button class="btn btn-perigo" id="mSairSenha" style="width:100%"><i class="fa-solid fa-right-from-bracket"></i> Sair</button>' +
    '<p style="margin-top:14px"><a href="#" id="mAjuda" class="sub"><i class="fa-solid fa-circle-question"></i> Guias do app</a></p>');
  $('#mAjuda').onclick = e => { e.preventDefault(); abrirAjuda(); };
  if ($('#mUsuarios')) $('#mUsuarios').onclick = () => irParaAjustes('usuarios');
  $('#mSairSenha').onclick = sair;
  $('#mSalvar').onclick = e => {
    const a = $('#mAtual').value, n = $('#mNova').value;
    if (n.length < 6) return toast('A nova senha precisa ter pelo menos 6 caracteres.', 'aviso');
    if (n !== $('#mNova2').value) return toast('As senhas novas não conferem.', 'aviso');
    ocupado(e.currentTarget, async () => {
      try { await run('api_trocarSenha', a, n); toast('Senha alterada!', 'ok'); fecharModal(); } catch (er) { toast(msgErro(er), 'erro'); }
    });
  };
}

minhaConta = function () {
  if (modoSenha_()) return minhaContaSenha_();
  abrirModal('Minha conta',
    '<p><b>' + esc(EU.nome) + '</b> <span class="perfil">' + (EU.perfil === 'ADMIN' ? 'Administrador' : 'Operador') + '</span><br><span class="sub">' + esc(EU.usuario) + '</span></p>' +
    (EU.perfil === 'ADMIN' ? '<button class="btn btn-prim" id="mUsuarios" style="width:100%"><i class="fa-solid fa-users-gear"></i> Gerenciar equipe</button>' : '') +

    '<h4 class="sec">Trocar PIN</h4>' +
    '<div class="grade2"><div><label>PIN atual</label>' + campoPin('mAtual', '••••') + '</div><div><label>Novo PIN</label>' + campoPin('mNova', '••••') + '</div></div>' +
    '<button class="btn btn-sec" id="mSalvar" style="width:100%;margin-top:8px"><i class="fa-solid fa-key"></i> Salvar novo PIN</button>' +
    '<h4 class="sec">Sessão</h4>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-sec" id="mBloquear"><i class="fa-solid fa-lock"></i> Bloquear app</button>' +
    '<button class="btn btn-sec" id="mEmpresa"><i class="fa-solid fa-building"></i> Trocar de empresa</button>' +
    '<button class="btn btn-perigo" id="mSairGoogle"><i class="fa-solid fa-right-from-bracket"></i> Sair da conta Google</button></div>' +
    '<p style="margin-top:14px"><a href="#" id="mAjuda" class="sub"><i class="fa-solid fa-circle-question"></i> Guias do app</a></p>' +
    (ehDesenvolvedor_(G.email) ? '<div class="cartao-rodape">' + botaoDev_('mDev') + '</div>' : ''));
  $('#mAjuda').onclick = e => { e.preventDefault(); abrirAjuda(); };
  if ($('#mUsuarios')) $('#mUsuarios').onclick = () => irParaAjustes('usuarios');
  if ($('#mDev')) $('#mDev').onclick = () => painelDev();
  $('#mBloquear').onclick = sair;
  $('#mEmpresa').onclick = () => { fecharModal(); SESSAO.ok = false; LS.apagar('emp'); telaEmpresas(true); };
  $('#mSairGoogle').onclick = () => { fecharModal(); trocarContaGoogle(); };
  $('#mSalvar').onclick = e => ocupado(e.currentTarget, async () => {
    try {
      const r = await run('api_trocarSenha', $('#mAtual').value.trim(), $('#mNova').value.trim());
      const emp = LS.ler('emp') || {};
      LS.gravar('pin_' + G.email + '_' + emp.id, { hash: r.hash, salt: r.salt });
      toast('PIN alterado!', 'ok'); fecharModal();
    } catch (er) { toast(msgErro(er), 'erro'); }
  });
};

/* Equipe: na versão online cada pessoa entra com a PRÓPRIA conta Google (e-mail) e cria o próprio PIN */
let SENHA_ST = null;
function caixaAcessoSenha_(st) {
  if (!st.robo) return '<div class="caixa-senha"><b><i class="fa-solid fa-key"></i> Acesso com usuário e senha</b><p class="sub">Ainda não disponível: o desenvolvedor precisa publicar o robô do app.</p></div>';
  if (!st.ativo) return '<div class="caixa-senha"><b><i class="fa-solid fa-key"></i> Acesso com usuário e senha (sem Gmail)</b>' +
    '<p class="sub">Crie contas com usuário e senha para quem não tem ou não quer usar uma conta Google (RH, diretoria…). Cada pessoa entra com o código da empresa, o usuário e a senha.</p>' +
    (st.podeMudar ? '<button class="btn btn-prim btn-peq" id="senhaLigar"><i class="fa-solid fa-toggle-on"></i> Ligar o acesso com senha</button>' : '<p class="sub">Peça a um administrador com conta Google para ligar.</p>') + '</div>';
  return '<div class="caixa-senha on"><b><i class="fa-solid fa-key"></i> Acesso com usuário e senha: ligado</b>' +
    '<div class="codigo-emp"><span>Código da empresa</span><strong id="senhaCodigo">' + esc(st.codigo) + '</strong></div>' +
    '<label>Link de entrada da equipe (já leva o código)</label>' +
    '<div style="display:flex;gap:6px"><input readonly id="senhaLink" value="' + esc(st.link) + '"><button class="btn btn-sec btn-peq" id="senhaCopiar" title="Copiar o link"><i class="fa-solid fa-copy"></i></button>' +
    '<button class="btn btn-whats btn-peq" id="senhaWhats" title="Enviar pelo WhatsApp"><i class="fa-brands fa-whatsapp"></i></button></div>' +
    '<p class="campo-dica">Para criar uma conta, toque em <b>Adicionar pessoa</b> e escolha <b>Usuário e senha</b>.</p>' +
    (st.podeMudar ? '<button class="btn btn-sec btn-peq" id="senhaDesligar"><i class="fa-solid fa-toggle-off"></i> Desligar o acesso com senha</button>' : '') + '</div>';
}
function ligarCaixaSenha_() {
  if ($('#senhaLigar')) $('#senhaLigar').onclick = async e => {
    const b = e.currentTarget;
    if (!await confirmar('Ligar o acesso com usuário e senha?', 'Quem entra com senha não usa conta Google, então o robô do app abre os dados por essa pessoa. Para isso, a pasta da empresa no seu Drive será compartilhada com a conta do desenvolvedor do app (' + (SENHA_ST.conta || 'desenvolvedor') + '). O robô só deixa cada pessoa chegar aos dados desta empresa. Você pode desligar quando quiser.', 'Ligar')) return;
    ocupado(b, async () => { try { await run('api_senhaAtivar'); toast('Acesso com senha ligado. Agora crie as contas da equipe.', 'ok'); carregarUsuarios(); } catch (er) { toast(msgErro(er), 'erro'); } });
  };
  if ($('#senhaDesligar')) $('#senhaDesligar').onclick = async e => {
    const b = e.currentTarget;
    if (!await confirmar('Desligar o acesso com senha?', 'Ninguém mais consegue entrar com usuário e senha (as contas continuam guardadas e voltam a funcionar se você ligar de novo). A pasta deixa de ser compartilhada com a conta do desenvolvedor.', 'Desligar', true)) return;
    ocupado(b, async () => { try { await run('api_senhaDesativar'); toast('Acesso com senha desligado.', 'ok'); carregarUsuarios(); } catch (er) { toast(msgErro(er), 'erro'); } });
  };
  if ($('#senhaCopiar')) $('#senhaCopiar').onclick = () => { $('#senhaLink').select(); try { navigator.clipboard.writeText(SENHA_ST.link); } catch (er) { document.execCommand('copy'); } toast('Link copiado.', 'ok'); };
  if ($('#senhaWhats')) $('#senhaWhats').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent('Para entrar no app Confete da nossa empresa, abra: ' + SENHA_ST.link + '\nCódigo da empresa: ' + SENHA_ST.codigo + '\nUse o usuário e a senha que eu te passar.'), '_blank');
}

carregarUsuarios = async function () {
  const box = $('#listaUsuarios');
  try {
    const [lista, st] = await Promise.all([run('api_listarUsuarios'), run('api_senhaStatus').catch(() => ({ robo: false }))]);
    USUARIOS = lista; SENHA_ST = st;
    const admins = USUARIOS.filter(u => u.perfil === 'ADMIN' && u.ativo).length;
    box.innerHTML = caixaAcessoSenha_(st) + '<p class="sub">' + USUARIOS.length + ' pessoa(s) · ' + admins + ' administrador(es) ativo(s)</p>' +
      USUARIOS.map(u =>
        '<div class="usuario-item' + (u.ativo ? '' : ' inativo') + '" data-u="' + esc(u.usuario) + '">' +
        '<div class="usuario-cab"><div class="avatar">' + esc(iniciais(u.nome)) + '</div>' +
        '<div class="info"><b>' + esc(u.nome) + (u.eu ? ' <span class="perfil" style="background:#E7F8EE;color:#11793F">você</span>' : '') + '</b>' +
        '<small>' + (u.tipo === 'senha' ? '<i class="fa-solid fa-key"></i> ' : '<i class="fa-brands fa-google"></i> ') + esc(u.usuario) + ' · <span class="perfil">' + (u.perfil === 'ADMIN' ? 'Administrador' : 'Operador') + '</span></small>' +
        '<small>' + (u.tipo === 'senha' ? (u.semPin ? '⏳ Sem senha definida' : (u.ultimo ? 'Último acesso: ' + esc(u.ultimo) : 'Ainda não entrou')) : (u.semPin ? '⏳ Ainda não criou o PIN' : (u.ultimo ? 'Último acesso: ' + esc(u.ultimo) : 'Ainda não entrou'))) + '</small></div>' +
        (u.eu ? '' : '<div><label class="sw"><input type="checkbox" data-uativo' + (u.ativo ? ' checked' : '') + '><span></span></label><div class="sw-rot">' + (u.ativo ? 'Ativo' : 'Bloqueado') + '</div></div>') + '</div>' +
        '<div class="usuario-acoes">' +
        '<button class="btn btn-sec btn-peq" data-uacao="editar"><i class="fa-solid fa-pen"></i> Editar</button>' +
        (u.eu ? '<button class="btn btn-sec btn-peq" data-uacao="pin"><i class="fa-solid fa-key"></i> ' + (u.tipo === 'senha' ? 'Trocar minha senha' : 'Trocar meu PIN') + '</button>'
          : u.tipo === 'senha' ? '<button class="btn btn-sec btn-peq" data-uacao="novasenha"><i class="fa-solid fa-key"></i> Nova senha</button>'
          : '<button class="btn btn-sec btn-peq" data-uacao="reset"><i class="fa-solid fa-rotate"></i> Pedir PIN novo</button>') +
        (u.eu ? '' : '<button class="btn btn-perigo btn-peq" data-uacao="excluir"><i class="fa-solid fa-trash"></i> Remover</button>') +
        '</div></div>').join('');
    box.querySelectorAll('[data-u]').forEach(el => {
      const u = USUARIOS.find(x => x.usuario === el.dataset.u);
      el.querySelectorAll('[data-uacao]').forEach(b => b.onclick = async () => {
        const a = b.dataset.uacao;
        if (a === 'editar') editarUsuario(u);
        if (a === 'pin') minhaConta();
        if (a === 'novasenha') novaSenhaUsuario_(u);
        if (a === 'reset') {
          if (!await confirmar('Pedir PIN novo para ' + u.nome + '?', 'O PIN atual deixa de valer. No próximo acesso, a pessoa entra com a conta Google dela e cria um PIN novo.', 'Pedir PIN novo')) return;
          ocupado(b, async () => { try { await run('api_redefinirSenha', u.usuario); toast('Pronto. ' + u.nome + ' vai criar um PIN novo no próximo acesso.', 'ok'); carregarUsuarios(); } catch (er) { toast(msgErro(er), 'erro'); } });
        }
        if (a === 'excluir') {
          if (!await confirmar('Remover ' + u.nome + ' da equipe?', u.tipo === 'senha' ? 'A conta de usuário e senha é apagada e a pessoa não consegue mais entrar.' : 'A pessoa perde o acesso ao app e à pasta desta empresa no Google Drive.', 'Remover', true)) return;
          ocupado(b, async () => { try { await run('api_excluirUsuario', u.usuario); toast(u.nome + ' foi removido(a) da equipe.', 'ok'); carregarUsuarios(); } catch (er) { toast(msgErro(er), 'erro'); } });
        }
      });
      const sw = el.querySelector('[data-uativo]');
      if (sw) sw.onchange = async () => {
        if (!sw.checked && !await confirmar('Bloquear ' + u.nome + '?', 'A pessoa não conseguirá entrar até você liberar de novo. Nada é apagado.', 'Bloquear', true)) { sw.checked = true; return; }
        sw.disabled = true;
        try { await run('api_alternarUsuario', u.usuario, sw.checked); toast(u.nome + (sw.checked ? ' pode entrar novamente.' : ' foi bloqueado(a).'), 'ok'); carregarUsuarios(); }
        catch (er) { sw.checked = !sw.checked; sw.disabled = false; toast(msgErro(er), 'erro'); }
      };
    });
    ligarCaixaSenha_();
  } catch (e) { box.innerHTML = '<p class="dica">' + esc(msgErro(e)) + '</p>'; }
};

function novaSenhaUsuario_(u) {
  abrirModal('Nova senha para ' + u.nome,
    '<p class="dica">A senha atual de <b>' + esc(u.usuario) + '</b> deixa de valer. Passe a nova senha para a pessoa; ela pode trocar depois em <b>Minha conta</b>.</p>' +
    '<div class="grade2"><div><label>Nova senha</label><input type="text" id="nsSenha" autocomplete="off" placeholder="mínimo 6 caracteres"></div>' +
    '<div><label>&nbsp;</label><button class="btn btn-sec" id="nsGerar" style="width:100%"><i class="fa-solid fa-dice"></i> Gerar uma</button></div></div>' +
    '<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-sec" id="nsCancelar">Cancelar</button><button class="btn btn-prim" id="nsSalvar" style="flex:1"><i class="fa-solid fa-key"></i> Salvar nova senha</button></div>');
  $('#nsGerar').onclick = () => { $('#nsSenha').value = senhaAleatoria_(); };
  $('#nsCancelar').onclick = fecharModal;
  $('#nsSalvar').onclick = e => {
    const pw = $('#nsSenha').value;
    if (pw.length < 6) return toast('A senha precisa ter pelo menos 6 caracteres.', 'aviso');
    ocupado(e.currentTarget, async () => {
      try { await run('api_definirSenhaUsuario', u.usuario, pw); fecharModal(); toast('Nova senha de ' + u.nome + ' salva. Passe para a pessoa: ' + pw, 'ok'); carregarUsuarios(); }
      catch (er) { toast(msgErro(er), 'erro'); }
    });
  };
}
function senhaAleatoria_() {
  const L = 'abcdefghjkmnpqrstuvwxyz23456789'; const a = new Uint8Array(8); crypto.getRandomValues(a);
  return Array.from(a, b => L[b % L.length]).join('');
}

editarUsuario = function (u) {
  const novo = !u;
  u = u || { perfil: 'OPERADOR', ativo: true, tipo: '' };
  const senhaLigada = !!(SENHA_ST && SENHA_ST.ativo);
  const soSenha = modoSenha_();
  let tipo = novo ? (soSenha || (senhaLigada && !SENHA_ST.podeMudar) ? 'senha' : (senhaLigada ? 'senha' : 'google')) : u.tipo;
  const escolhaTipo = novo && senhaLigada && !soSenha;
  abrirModal(novo ? 'Adicionar pessoa à equipe' : 'Editar pessoa',
    (escolhaTipo ? '<label>Como a pessoa vai entrar</label><div class="tipo-acesso">' +
      '<label><input type="radio" name="uTipo" value="senha"' + (tipo === 'senha' ? ' checked' : '') + '><span><i class="fa-solid fa-key"></i><b>Usuário e senha</b><small>Sem Gmail. Você cria a senha.</small></span></label>' +
      '<label><input type="radio" name="uTipo" value="google"' + (tipo === 'google' ? ' checked' : '') + '><span><i class="fa-brands fa-google"></i><b>Conta Google</b><small>A pessoa entra com o Gmail dela e um PIN.</small></span></label></div>' : '') +
    (novo && !senhaLigada && !soSenha ? '<p class="dica">Informe a <b>conta Google</b> (Gmail) da pessoa. O app compartilha a pasta da empresa com ela e o Google envia um e-mail com o link do app. Quer criar contas <b>com usuário e senha</b>, sem Gmail? Ligue o acesso com senha no alto da tela Equipe.</p>' : '') +
    '<label>Nome</label><input id="uNome" value="' + esc(u.nome) + '" placeholder="Ex.: Maria Souza">' +
    '<div id="uCampoGoogle"><label>E-mail Google <span class="obrig">*</span></label><input id="uLogin" type="email" autocapitalize="none" value="' + esc(u.tipo !== 'senha' ? (u.usuario || '') : '') + '"' + (novo ? '' : ' disabled') + ' placeholder="maria@gmail.com"></div>' +
    '<div id="uCampoSenha"><label>Usuário (para entrar) <span class="obrig">*</span></label><input id="uLoginS" autocapitalize="none" spellcheck="false" value="' + esc(u.tipo === 'senha' ? u.usuario : '') + '"' + (novo ? '' : ' disabled') + ' placeholder="Ex.: maria.rh">' +
    (novo ? '<div class="campo-dica">Letras minúsculas, números, ponto ou hífen. Sem espaços nem acentos.</div>' : '') +
    '<div class="grade2"><div><label>' + (novo ? 'Senha <span class="obrig">*</span>' : 'Nova senha (opcional)') + '</label><input id="uSenha" type="text" autocomplete="off" placeholder="mínimo 6 caracteres"></div>' +
    '<div><label>&nbsp;</label><button class="btn btn-sec" id="uGerar" style="width:100%" type="button"><i class="fa-solid fa-dice"></i> Gerar uma</button></div></div></div>' +
    '<label>Perfil</label><select id="uPerfil"' + (u.eu ? ' disabled' : '') + '>' +
    '<option value="OPERADOR"' + (u.perfil === 'OPERADOR' ? ' selected' : '') + '>Operador – envia mensagens e cadastra colaboradores</option>' +
    '<option value="ADMIN"' + (u.perfil === 'ADMIN' ? ' selected' : '') + '>Administrador – acesso total, inclusive criar contas</option></select>' +
    (u.eu ? '' : '<div class="switch-linha"><span><b>Ativo</b></span><label class="sw"><input type="checkbox" id="uAtivo"' + (u.ativo ? ' checked' : '') + '><span></span></label></div>') +
    '<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-sec" id="uCancelar">Cancelar</button>' +
    '<button class="btn btn-prim" id="uSalvar" style="flex:1"><i class="fa-solid fa-floppy-disk"></i> <span id="uSalvarTxt"></span></button></div>');
  const mostrar = () => {
    $('#uCampoGoogle').hidden = tipo !== 'google'; $('#uCampoSenha').hidden = tipo !== 'senha';
    $('#uSalvarTxt').textContent = !novo ? 'Salvar' : tipo === 'senha' ? 'Criar conta' : 'Adicionar e enviar convite';
  };
  document.querySelectorAll('[name=uTipo]').forEach(r => r.onchange = () => { tipo = r.value; mostrar(); });
  mostrar();
  $('#uGerar').onclick = () => { $('#uSenha').value = senhaAleatoria_(); };
  $('#uCancelar').onclick = fecharModal;
  $('#uSalvar').onclick = e => {
    const d = { editando: !novo, tipo: tipo, nome: $('#uNome').value, perfil: u.eu ? u.perfil : $('#uPerfil').value, ativo: u.eu ? true : $('#uAtivo').checked };
    if (tipo === 'senha') {
      d.usuario = $('#uLoginS').value.trim().toLowerCase(); d.senha = $('#uSenha').value;
      if (!/^[a-z0-9._-]{3,30}$/.test(d.usuario)) return toast('Usuário: de 3 a 30 letras minúsculas, números, ponto ou hífen, sem espaços.', 'aviso');
      if (novo && d.senha.length < 6) return toast('A senha precisa ter pelo menos 6 caracteres.', 'aviso');
      if (!novo && d.senha && d.senha.length < 6) return toast('A nova senha precisa ter pelo menos 6 caracteres.', 'aviso');
    } else {
      d.usuario = $('#uLogin').value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.usuario)) return toast('Informe um e-mail válido.', 'aviso');
    }
    ocupado(e.currentTarget, async () => {
      try {
        const r = await run('api_salvarUsuario', d);
        fecharModal(); carregarUsuarios();
        if (tipo === 'senha' && novo) return contaCriada_(d, r);
        toast(novo ? (r.aviso || d.usuario + ' foi adicionado(a). O Google enviou o convite por e-mail.') : (d.senha ? 'Alterações e nova senha salvas.' : 'Alterações salvas.'), r.aviso ? 'aviso' : 'ok');
      } catch (er) { toast(msgErro(er), 'erro'); }
    });
  };
};
/** Mostra os dados de acesso da conta criada, prontos para passar à pessoa. */
function contaCriada_(d, r) {
  const txt = 'Seu acesso ao app Confete:\n' + r.link + '\nCódigo da empresa: ' + r.codigo + '\nUsuário: ' + d.usuario + '\nSenha: ' + d.senha + '\n(troque a senha em Minha conta depois de entrar)';
  abrirModal('Conta criada ✅',
    '<p>Passe estes dados para <b>' + esc(d.nome || d.usuario) + '</b>:</p>' +
    '<div class="dados-acesso"><div><span>Link</span><b>' + esc(r.link) + '</b></div><div><span>Código da empresa</span><b>' + esc(r.codigo) + '</b></div>' +
    '<div><span>Usuário</span><b>' + esc(d.usuario) + '</b></div><div><span>Senha</span><b>' + esc(d.senha) + '</b></div></div>' +
    '<p class="campo-dica">Por segurança, o app não mostra esta senha de novo. Se a pessoa esquecer, use <b>Nova senha</b>.</p>' +
    '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn btn-sec" id="ccCopiar"><i class="fa-solid fa-copy"></i> Copiar</button>' +
    '<button class="btn btn-whats" id="ccWhats" style="flex:1"><i class="fa-brands fa-whatsapp"></i> Enviar pelo WhatsApp</button></div>');
  $('#ccCopiar').onclick = () => { try { navigator.clipboard.writeText(txt); toast('Dados copiados.', 'ok'); } catch (e) { toast('Não consegui copiar. Selecione e copie à mão.', 'aviso'); } };
  $('#ccWhats').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
}

/* Ajustes: tira o que não existe na versão online e acrescenta a importação */
const renderAjustesOriginal = renderAjustes;
renderAjustes = function () {
  renderAjustesOriginal();
  const auto = document.querySelector('#ajustes [data-aba=automatico]');
  if (auto) auto.innerHTML = '<h3><i class="fa-solid fa-robot"></i> Envio automático</h3>' +
    '<p class="dica">A versão online roda no seu navegador e não tem servidor, então <b>não envia sozinha</b> num horário. ' +
    'No dia, abra o app e use o botão <b>"Enviar para todos os aniversariantes de hoje"</b> (com a API do WhatsApp configurada) ou os botões de cada pessoa.</p>' +
    '<div class="grade2">' + sel('ENVIAR_PESSOAL', 'No "Enviar para todos": WhatsApp do aniversariante', [['SIM', 'Sim'], ['NAO', 'Não']]) +
    sel('ENVIAR_GRUPO', 'No "Enviar para todos": grupo', [['SIM', 'Sim'], ['NAO', 'Não']]) + '</div>';
  const nomeAba = document.querySelector('.abas-aj [data-ir=automatico] span');
  if (nomeAba) nomeAba.textContent = 'Envio';
  const rec = $('#btnRecriar'); if (rec) rec.hidden = true;
  const pc = $('#pCartao');
  if (pc) pc.querySelectorAll('.dica, .campo-dica').forEach(d => {
    d.innerHTML = d.innerHTML.replace('Salve e gere um cartão de verdade (feito no Google Slides, como o que será enviado).', 'Salve e gere um cartão de verdade, igual ao que será enviado.')
      .replace('Os modelos são recriados sozinhos quando você muda cores ou a foto do fundo. ', '');
  });
  const wa = document.querySelector('#ajustes [data-aba=whatsapp] .dica');
  if (wa) wa.insertAdjacentHTML('afterend', '<p class="dica"><i class="fa-solid fa-circle-info"></i> Na versão online, a API é chamada direto do navegador: no painel da Evolution API, libere o endereço deste app (CORS). Se der erro, use o envio manual.</p>');
  const emp = $('#pEmpresa');
  if (emp) {
    emp.insertAdjacentHTML('beforeend', '<h4 class="sec"><i class="fa-solid fa-file-import"></i> Trazer dados de uma planilha antiga</h4>' +
      '<p class="dica">Tem uma planilha da versão anterior do app (ou de outra conta)? Escolha-a no Google Drive e o app copia colaboradores, mensagens, configurações e histórico para esta empresa. Antes, faz uma cópia de segurança. As fotos precisam ser reenviadas.</p>' +
      '<button type="button" class="btn btn-sec btn-peq" id="btnImportar"><i class="fa-solid fa-file-import"></i> Escolher planilha antiga</button>');
    $('#btnImportar').onclick = e => ocupado(e.currentTarget, async () => {
      try {
        const doc = await escolherNoDrive('planilha');
        if (!doc) return;
        if (!await confirmar('Importar "' + doc.name + '"?', 'Os colaboradores, mensagens e histórico DESTA empresa serão substituídos pelos da planilha escolhida. Antes é feita uma cópia de segurança.', 'Importar', true)) return;
        const r = await SERV.importarPlanilha(doc.id);
        toast(r.resumo, 'ok');
        carregarAjustes(); recarregarDados();
      } catch (er) { toast(msgErro(er), 'erro'); }
    });
  }
};

/* ---------------- Início ---------------- */
$('#btnUsuario').onclick = () => minhaConta();   // o Script.html guardou a versão antiga

boot = async function () {
  mostrarTela('carregando');
  if (!CFG_LOJA.CLIENT_ID) {
    $('#tela-carregando').innerHTML = '<div class="vazio"><i class="fa-solid fa-gear"></i><b>Configuração pendente</b><br>Informe o CLIENT_ID do Google em <code>config-loja.js</code> (veja o guia PUBLICAR-ONLINE.md).</div>';
    return;
  }
  try { await iniciarGoogle(); }
  catch (e) { $('#tela-carregando').innerHTML = '<div class="vazio"><i class="fa-solid fa-wifi"></i>' + esc(msgErro(e)) + '</div>'; return; }
  instalarBotaoAjuda();
  const m = LS.ler('marca'); if (m) aplicarMarca(m);
  const conta = LS.ler('conta'), emp = LS.ler('emp');
  // Link de pedido de liberação (chega para o desenvolvedor pelo WhatsApp/e-mail)
  if (lerPedidoDoLink_()) {
    if (conta && conta.email && ehDesenvolvedor_(conta.email) && tokenValido()) { G.email = conta.email; return painelDev(); }
    telaEntrada('<i class="fa-solid fa-shield-halved fa-2x" style="color:#3B2A6B"></i><h2>Pedido de liberação</h2>' +
      '<p class="sub">Entre com a conta do desenvolvedor para liberar este pedido.</p>' +
      '<button class="btn btn-prim" id="btnGoogleDev"><i class="fa-brands fa-google"></i> Entrar com Google</button>');
    $('#btnGoogleDev').onclick = e => ocupado(e.currentTarget, async () => {
      try {
        await pedirToken('select_account', CFG_LOJA.DEV_EMAIL);
        const c = await contaGoogle_();
        LS.gravar('conta', { email: c.email, nome: c.nome });
        if (!ehDesenvolvedor_(c.email)) { history.replaceState(null, '', location.pathname); toast('Só o desenvolvedor abre pedidos de liberação.', 'erro'); return telaEmpresas(); }
        painelDev();
      } catch (er) { toast(msgErro(er), 'erro'); }
    });
    return;
  }
  // Link de entrada da equipe (#equipe=CODIGO): leva direto ao login com usuário e senha
  const mEq = /#equipe=([A-Za-z0-9]{4,12})/.exec(location.hash);
  if (mEq) { LS.gravar('codigo', mEq[1].toUpperCase()); history.replaceState(null, '', location.pathname); LS.apagar('senha'); return telaSenha(); }
  // Sessão de usuário e senha ainda válida neste aparelho: entra direto
  const ss = LS.ler('senha');
  if (ss && ss.sessao && ss.exp > Date.now()) {
    try { SENHA = ss; await retomarSenha_(); return await entrou(); }
    catch (e) { LS.apagar('senha'); sairSenha_(); return telaSenha(String(e.message).includes('SESSAO_SENHA') ? 'Sua sessão terminou. Entre de novo.' : msgErro(e)); }
  }
  if (ss) LS.apagar('senha');
  if (conta && conta.email && emp && emp.id) { G.email = conta.email; G.nome = conta.nome; return telaPin(); }
  if (conta && conta.email && tokenValido()) { G.email = conta.email; return telaEmpresas(); }
  telaInicio();
};

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
}
boot();

/* ==========================================================================
 *  AJUSTES › REDES SOCIAIS (perfis da empresa + stories automáticos)
 * ========================================================================== */
const renderAjustesSemRedes = renderAjustes;
renderAjustes = function () {
  renderAjustesSemRedes();
  const abas = document.querySelector('#ajustes .abas-aj'), salvar = $('#btnSalvarAj');
  if (!abas || !salvar || document.querySelector('#ajustes [data-aba=redes]')) return;
  abas.insertAdjacentHTML('beforeend', '<button type="button" role="tab" data-ir="redes"><i class="fa-solid fa-share-nodes"></i><span>Redes sociais</span></button>');
  abas.querySelector('[data-ir=redes]').onclick = () => { abrirAbaAjustes('redes'); carregarRobo(); };
  salvar.insertAdjacentHTML('beforebegin',
    '<div class="painel" data-aba="redes" hidden><h3><i class="fa-solid fa-share-nodes"></i> Redes sociais da empresa</h3>' +
    '<p class="dica">Cadastre os perfis oficiais da empresa. O <b>Instagram</b> e o <b>WhatsApp</b> podem receber os <b>stories de aniversário automaticamente</b> (logo abaixo). Depois de alterar os perfis, toque em <b>Salvar ajustes</b>.</p>' +
    '<div class="redes-campos"></div>' +
    '<div class="grade2"><div>' + campo('EMPRESA_FACEBOOK', '<i class="fa-brands fa-facebook" style="color:#1877F2"></i> Facebook (página)', { ph: 'facebook.com/suaempresa' }) + '</div>' +
    '<div>' + campo('EMPRESA_WHATSAPP', '<i class="fa-brands fa-whatsapp" style="color:#25D366"></i> WhatsApp da empresa', { ph: '(69) 99999-9999', tipo: 'tel' }) + '</div></div>' +
    '<div class="grade2"><div>' + campo('EMPRESA_TIKTOK', '<i class="fa-brands fa-tiktok"></i> TikTok', { ph: '@suaempresa' }) + '</div><div></div></div>' +
    '<p class="campo-dica"><i class="fa-brands fa-tiktok"></i> O TikTok não permite publicar stories por aplicativos; o perfil fica só no cadastro.</p></div>' +
    '<div class="painel" data-aba="redes" hidden><h3><i class="fa-solid fa-robot"></i> Stories automáticos</h3><div id="roboBox"></div></div>');
  // Site e Instagram saem da aba Empresa e vêm para cá (um campo só para cada)
  const insta = document.querySelector('#ajustes [data-aba=empresa] [data-k=EMPRESA_INSTAGRAM]');
  const grade = insta && insta.closest('.grade2');
  if (grade) {
    const lab = grade.querySelector('[data-k=EMPRESA_INSTAGRAM]').previousElementSibling;
    if (lab) lab.innerHTML = '<i class="fa-brands fa-instagram" style="color:#C13584"></i> Instagram';
    const labSite = grade.querySelector('[data-k=EMPRESA_SITE]'); if (labSite && labSite.previousElementSibling) labSite.previousElementSibling.innerHTML = '<i class="fa-solid fa-globe"></i> Site';
    document.querySelector('#ajustes .redes-campos').appendChild(grade);
  }
  if (ABA_AJ_ATUAL === 'redes') { abrirAbaAjustes('redes'); carregarRobo(); }
};

let ROBO_ST = null, ROBO_VIGIA = null;
function roboDataTxt_(ymd, hoje) {
  if (ymd === hoje) return 'Hoje';
  const d = new Date(ymd + 'T12:00:00'), h = new Date(hoje + 'T12:00:00');
  const dif = Math.round((d - h) / 86400000);
  if (dif === 1) return 'Amanhã';
  if (dif === -1) return 'Ontem';
  return ymd.slice(8, 10) + '/' + ymd.slice(5, 7);
}
function roboChip_(s, rede, st, x) {
  const ic = rede === 'ig' ? 'fa-brands fa-instagram' : 'fa-brands fa-whatsapp';
  if (/^OK/.test(s || '')) return '<span class="chip ok"><i class="' + ic + '"></i> publicado ' + esc((s.match(/\d{2}:\d{2}/) || [''])[0]) + '</span>';
  if (/^ERRO/.test(s || '')) return '<button type="button" class="chip erro" data-motivo="' + esc(s.replace(/^ERRO\s*/, '')) + '" title="Toque para ver o motivo"><i class="' + ic + '"></i> erro <i class="fa-solid fa-circle-info"></i></button>';
  if (!x.cartao) return '<span class="chip"><i class="' + ic + '"></i> preparando</span>';
  return '<span class="chip"><i class="' + ic + '"></i> às ' + esc(st.hora) + 'h</span>';
}

async function carregarRobo(st) {
  const box = $('#roboBox'); if (!box) return;
  clearInterval(ROBO_VIGIA);
  if (!st) {
    box.innerHTML = '<div class="carregando"><div class="spin"></div>Conferindo o robô dos stories…</div>';
    try { st = await SERV.api_roboStatus(); }
    catch (e) {
      box.innerHTML = '<div class="aviso-linha" style="display:block"><i class="fa-solid fa-triangle-exclamation"></i> ' + esc(msgErro(e)) + '<br><button class="btn btn-sec btn-peq" id="roboTentar" style="margin-top:8px"><i class="fa-solid fa-rotate"></i> Tentar de novo</button></div>';
      $('#roboTentar').onclick = () => carregarRobo(); return;
    }
  }
  ROBO_ST = st;
  if (st.semRobo) {
    box.innerHTML = '<p class="dica"><i class="fa-solid fa-hourglass-half"></i> Os stories automáticos ainda não foram ativados pelo desenvolvedor do app. Enquanto isso, use os botões de envio da tela <b>Hoje</b>.</p>';
    return;
  }
  const horas = []; for (let h = 5; h <= 22; h++) horas.push(h);
  const ig = st.ig || {}, wa = st.wa || {};
  const contas = (ig.contas || []);
  const fila = (st.fila || []).filter(x => x.data >= st.hoje).slice(0, 15);
  box.innerHTML =
    '<div class="robo-liga"><label class="sw"><input type="checkbox" id="roboAtivo"' + (st.ativo ? ' checked' : '') + '><span></span></label>' +
    '<div><b>Publicar os stories de aniversário sozinho</b><br><small class="sub">' + (st.ativo ? 'Ligado: o robô publica todo dia, no horário abaixo.' : 'Desligado.') + '</small></div></div>' +
    '<label>Horário da publicação</label><select id="roboHora">' + horas.map(h => '<option value="' + h + '"' + (h === Number(st.hora) ? ' selected' : '') + '>às ' + h + 'h</option>').join('') + '</select>' +
    '<div class="campo-dica">Todo dia, nesse horário, o robô publica o cartão de cada aniversariante do dia.</div>' +

    '<div class="robo-rede"><div class="robo-rede-cab"><i class="fa-brands fa-instagram" style="color:#C13584"></i> <b>Instagram</b> <small class="sub">story</small>' +
    (ig.conectado ? '<span class="chip ok" style="margin-left:auto"><i class="fa-solid fa-link"></i> conectado</span>' : '<span class="chip" style="margin-left:auto">não conectado</span>') + '</div>' +
    (ig.conectado
      ? (contas.length > 1 ? '<label>Conta que recebe os stories</label><select id="roboConta">' + contas.map(c => '<option value="' + esc(c.id) + '"' + (c.id === ig.contaId ? ' selected' : '') + '>@' + esc(c.username) + '</option>').join('') + '</select>'
        : '<p style="margin:6px 0"><b>@' + esc(ig.usuario) + '</b></p>') +
      '<div class="switch-linha"><span>Publicar story no Instagram</span><label class="sw"><input type="checkbox" id="roboIgAtivo"' + (ig.ativo ? ' checked' : '') + '><span></span></label></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-sec btn-peq" id="roboIG"><i class="fa-solid fa-rotate"></i> Trocar conta / reconectar</button>' +
      '<button class="btn btn-perigo btn-peq" id="roboIGsair"><i class="fa-solid fa-link-slash"></i> Desconectar</button></div>'
      : (st.metaOk
        ? '<button class="btn btn-prim" id="roboIG" style="width:100%"><i class="fa-brands fa-instagram"></i> Conectar o Instagram da empresa</button>' +
          '<p class="campo-dica">Abre o login da Meta (Facebook/Instagram). Você escolhe a conta da empresa e autoriza; não digita senha aqui.</p>'
        : '<p class="dica">A conexão com o Instagram está sendo liberada pelo desenvolvedor do app. Em breve aparece aqui o botão <b>Conectar Instagram</b>.</p>')) +
    (ig.erro ? '<div class="aviso-linha" style="display:block"><i class="fa-solid fa-triangle-exclamation"></i> ' + esc(ig.erro) + '</div>' : '') +
    '<p class="campo-dica">Precisa ser uma conta <b>profissional (comercial)</b> do Instagram, ligada a um portfólio empresarial da Meta.</p></div>' +

    '<div class="robo-rede"><div class="robo-rede-cab"><i class="fa-brands fa-whatsapp" style="color:#25D366"></i> <b>WhatsApp</b> <small class="sub">status</small>' +
    (st.waApp ? '<span class="chip ok" style="margin-left:auto">API ' + (st.waProvedor === 'ZAPI' ? 'Z-API' : 'Evolution') + '</span>' : '<span class="chip" style="margin-left:auto">sem API</span>') + '</div>' +
    (st.waApp
      ? '<div class="switch-linha"><span>Publicar no status do WhatsApp</span><label class="sw"><input type="checkbox" id="roboWaAtivo"' + (wa.ativo ? ' checked' : '') + '><span></span></label></div>' +
        '<p class="campo-dica">O status aparece para os contatos que têm o número da empresa salvo. Usa a mesma API da aba WhatsApp.</p>'
      : '<p class="dica">Para publicar no status, primeiro configure a API do WhatsApp na aba <a href="#" id="roboIrWa">WhatsApp</a> e salve.</p>') +
    (wa.erro && wa.ativo ? '<div class="aviso-linha" style="display:block"><i class="fa-solid fa-triangle-exclamation"></i> Última falha: ' + esc(wa.erro) + '</div>' : '') + '</div>' +

    '<button class="btn btn-prim" id="roboSalvar" style="width:100%;margin-top:6px"><i class="fa-solid fa-floppy-disk"></i> Salvar stories automáticos</button>' +
    (st.ativo ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-sec btn-peq" id="roboTestar"><i class="fa-solid fa-plug-circle-check"></i> Testar conexões</button>' +
      '<button class="btn btn-sec btn-peq" id="roboAgora"><i class="fa-solid fa-paper-plane"></i> Publicar os de hoje agora</button>' +
      '<button class="btn btn-sec btn-peq" id="roboPreparar"><i class="fa-solid fa-wand-magic-sparkles"></i> Preparar cartões agora</button></div>' : '') +

    (st.ativo ? '<h4 class="sec"><i class="fa-solid fa-calendar-check"></i> Próximas publicações</h4>' +
      (fila.length ? fila.map(x => '<div class="linha robo-item"><div class="info"><b>' + esc(x.nome) + '</b><small>' + roboDataTxt_(x.data, st.hoje) + '</small>' +
        '<div class="robo-chips">' + (ig.conectado && ig.ativo ? roboChip_(x.ig, 'ig', st, x) : '') + (wa.ativo ? roboChip_(x.wa, 'wa', st, x) : '') + '</div></div></div>').join('')
        : '<div class="vazio" style="padding:14px"><i class="fa-regular fa-calendar"></i>Nenhum aniversário nos próximos 45 dias.</div>') +
      '<p class="dica"><i class="fa-solid fa-circle-info"></i> Os cartões dos próximos 45 dias são preparados sozinhos sempre que alguém da equipe abre o app' +
      (st.preparadoAte ? ' (preparados até ' + esc(st.preparadoAte.split('-').reverse().join('/')) + ')' : '') + '. Se ninguém abrir o app por muito tempo, o robô avisa por e-mail.</p>' : '') +
    '<p class="dica"><i class="fa-solid fa-lock"></i> Para publicar sozinho, o robô do desenvolvedor do app guarda o acesso ao Instagram e à API do WhatsApp desta empresa. Ao desligar ou desconectar, esse acesso é apagado do robô.</p>';

  if ($('#roboIrWa')) $('#roboIrWa').onclick = e => { e.preventDefault(); abrirAbaAjustes('whatsapp'); };
  box.querySelectorAll('[data-motivo]').forEach(b => b.onclick = () => abrirModal('Por que não publicou?', '<p>' + esc(b.dataset.motivo) + '</p><p class="dica">O robô tenta de novo nas próximas horas (até 3 vezes). Se o problema for o acesso, use <b>Trocar conta / reconectar</b> ou confira a API na aba WhatsApp.</p>'));
  $('#roboSalvar').onclick = e => ocupado(e.currentTarget, async () => {
    const d = { ativo: $('#roboAtivo').checked, hora: $('#roboHora').value, igAtivo: $('#roboIgAtivo') ? $('#roboIgAtivo').checked : true, waAtivo: $('#roboWaAtivo') ? $('#roboWaAtivo').checked : false, igContaId: $('#roboConta') ? $('#roboConta').value : '' };
    if (!d.ativo && st.ativo && !await confirmar('Desligar os stories automáticos?', 'O robô para de publicar e apaga a chave do WhatsApp desta empresa. O Instagram continua conectado (use Desconectar para apagar também).', 'Desligar', true)) return;
    if (d.ativo && !ig.conectado && !d.waAtivo) toast('Ligado, mas ainda falta conectar o Instagram ou ligar o WhatsApp.', 'aviso');
    try {
      const r = await SERV.api_roboSalvar(TOKEN, d);
      toast(d.ativo ? 'Stories automáticos ligados ✅ Os cartões dos próximos dias já foram preparados.' : 'Stories automáticos desligados.', 'ok');
      carregarRobo(r);
    } catch (er) { toast(msgErro(er), 'erro'); }
  });
  if ($('#roboIG')) $('#roboIG').onclick = e => ocupado(e.currentTarget, async () => {
    try {
      const r = await SERV.api_roboConectarIG();
      const jan = window.open(r.url, '_blank');
      if (!jan) { location.href = r.url; return; }
      toast('Conclua o login da Meta na janela que abriu. Esta tela atualiza sozinha.', 'ok');
      let n = 0;
      ROBO_VIGIA = setInterval(async () => {
        if (++n > 60 || !$('#roboBox')) return clearInterval(ROBO_VIGIA);
        try { const s2 = await SERV.api_roboStatus(); if (s2.ig && s2.ig.conectado && (!ig.conectado || s2.ig.usuario !== ig.usuario || ig.erro)) { clearInterval(ROBO_VIGIA); toast('Instagram conectado: @' + s2.ig.usuario + ' ✅', 'ok'); carregarRobo(s2); } } catch (er) { }
      }, 4000);
    } catch (er) { toast(msgErro(er), 'erro'); }
  });
  if ($('#roboIGsair')) $('#roboIGsair').onclick = async () => {
    if (!await confirmar('Desconectar o Instagram?', 'O robô deixa de publicar stories em @' + ig.usuario + ' e o acesso é apagado. Você pode conectar de novo depois.', 'Desconectar', true)) return;
    try { const r = await SERV.api_roboDesconectarIG(); toast('Instagram desconectado.', 'ok'); carregarRobo(Object.assign({}, st, r)); } catch (er) { toast(msgErro(er), 'erro'); }
  };
  if ($('#roboTestar')) $('#roboTestar').onclick = e => ocupado(e.currentTarget, async () => {
    try {
      const r = await SERV.api_roboTestar();
      const lin = (n, v) => '<p><b>' + n + ':</b> ' + (/^OK/.test(v) ? '✅ ' : /^ERRO/.test(v) ? '⚠️ ' : '➖ ') + esc(v.replace(/^(OK|ERRO):?\s*/, '')) + '</p>';
      abrirModal('Teste das conexões', lin('Instagram', r.instagram) + lin('WhatsApp', r.whatsapp) + '<p class="dica">O teste só confere o acesso; nada é publicado.</p>');
    } catch (er) { toast(msgErro(er), 'erro'); }
  });
  if ($('#roboAgora')) $('#roboAgora').onclick = async e => {
    const btn = e.currentTarget;
    if (!await confirmar('Publicar agora os stories de hoje?', 'O robô publica agora os cartões dos aniversariantes de hoje que ainda não foram publicados (sem esperar o horário).', 'Publicar agora', false)) return;
    ocupado(btn, async () => {
      try { const r = await SERV.api_roboPublicarHoje(); toast(r.publicados ? r.publicados + ' publicação(ões) feita(s) ✅' : 'Nada novo para publicar hoje.', 'ok'); carregarRobo(Object.assign({ waApp: st.waApp, waProvedor: st.waProvedor }, r)); }
      catch (er) { toast(msgErro(er), 'erro'); }
    });
  };
  if ($('#roboPreparar')) $('#roboPreparar').onclick = e => ocupado(e.currentTarget, async () => {
    try { const r = await SERV.api_roboSincronizar(); toast('Cartões preparados: ' + ((r && r.cartoes) || 0) + ' (enviados ' + ((r && r.enviados) || 0) + ' novos).', 'ok'); carregarRobo(); }
    catch (er) { toast(msgErro(er), 'erro'); }
  });
}

/* ---------------- Painel do desenvolvedor › Robô dos stories ---------------- */
async function painelRoboDev(alvo) {
  if (!alvo) return;
  alvo.innerHTML = ('<div class="painel" id="devRobo"><h3><i class="fa-solid fa-robot"></i> Robô dos stories</h3><div id="devRoboBox"><div class="carregando"><div class="spin"></div>Conferindo o robô…</div></div></div>');
  const box = $('#devRoboBox');
  if (!CFG_LOJA.ROBO_URL) {
    box.innerHTML = '<p class="dica">O robô ainda não foi publicado. No PowerShell, rode <code>.\\publicar.ps1 -Robo</code> e siga o <a href="manual/desenvolvedor.html#robo" target="_blank">Guia do desenvolvedor</a>.</p>';
    return;
  }
  let r;
  try { r = await roboChamar_('devStatus'); }
  catch (e) {
    box.innerHTML = '<div class="aviso-linha" style="display:block"><i class="fa-solid fa-triangle-exclamation"></i> ' + esc(msgErro(e)) +
      (/instalar/.test(e.message) ? '<br>Abra o robô no editor do Apps Script e rode a função <b>instalar</b> uma vez.' : '') + '</div>';
    return;
  }
  box.innerHTML =
    '<p>' + (r.gatilho ? '<span class="chip ok"><i class="fa-solid fa-clock"></i> rodando de hora em hora</span>' : '<span class="chip erro">gatilho não instalado: rode "instalar"</span>') + ' ' +
    (r.metaOk ? '<span class="chip ok"><i class="fa-brands fa-meta"></i> app da Meta configurado</span>' : '<span class="chip erro">falta configurar o app da Meta</span>') + ' <span class="chip">versão ' + esc(r.versao) + '</span></p>' +
    '<label>Endereço do robô (cole no app da Meta em "URIs de redirecionamento")</label>' +
    '<div style="display:flex;gap:6px"><input readonly id="devRoboUrl" value="' + esc(r.redirect) + '"><button class="btn btn-sec btn-peq" id="devRoboCopiar"><i class="fa-solid fa-copy"></i></button></div>' +
    '<div class="grade2"><div><label>ID do app da Meta</label><input id="devMetaApp" value="' + esc(r.appId || '') + '" placeholder="Ex.: 1234567890123456"></div>' +
    '<div><label>ID da configuração (config_id)</label><input id="devMetaConfig" value="' + esc(r.configId || '') + '" placeholder="Ex.: 987654321098765"></div></div>' +
    '<label>Chave secreta do app (App Secret)</label><input id="devMetaSecret" type="password" placeholder="' + (r.temSecret ? '(guardada no robô — deixe em branco para manter)' : 'cole aqui a chave secreta') + '">' +
    '<p class="campo-dica">A chave secreta fica só no robô (Propriedades do script) e nunca volta para o navegador nem vai para o GitHub.</p>' +
    '<button class="btn btn-prim" id="devMetaSalvar"><i class="fa-solid fa-floppy-disk"></i> Salvar dados da Meta</button>' +
    '<h4 class="sec">Empresas com stories automáticos (' + r.empresas.length + ')</h4>' +
    (r.empresas.length ? r.empresas.map(e => '<div class="linha"><div class="info"><b>' + esc(e.nome) + '</b><small>' + esc(e.dono || '') + ' · às ' + esc(e.hora) + 'h' +
      (e.instagram ? ' · ' + esc(e.instagram) : '') + (e.whatsapp ? ' · WhatsApp' : '') + (e.preparadoAte ? ' · cartões até ' + esc(e.preparadoAte.split('-').reverse().join('/')) : '') + '</small>' +
      (e.erro ? '<small style="color:#C0392B">⚠ ' + esc(e.erro) + '</small>' : '') + '</div><span class="chip ' + (e.ativo ? 'ok' : '') + '">' + (e.ativo ? 'ligado' : 'desligado') + '</span></div>').join('')
      : '<p class="sub">Nenhuma empresa ligou os stories automáticos ainda.</p>');
  $('#devRoboCopiar').onclick = () => { $('#devRoboUrl').select(); try { navigator.clipboard.writeText(r.redirect); } catch (e) { document.execCommand('copy'); } toast('Endereço copiado.', 'ok'); };
  $('#devMetaSalvar').onclick = e => ocupado(e.currentTarget, async () => {
    try {
      await roboChamar_('devConfigurar', { dados: { appId: $('#devMetaApp').value, configId: $('#devMetaConfig').value, secret: $('#devMetaSecret').value } });
      toast('Dados da Meta salvos no robô ✅', 'ok');
      painelRoboDev(alvo);
    } catch (er) { toast(msgErro(er), 'erro'); }
  });
}
