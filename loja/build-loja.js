/* ==========================================================================
 *  build-loja.js – monta a versão online (site) a partir da versão Apps Script.
 *
 *  Uso (na pasta do projeto):   node loja/build-loja.js
 *  Saída: pasta docs/ (publicada pelo GitHub Pages)
 *
 *  - Telas: Index.html + Estilo.html + Script.html (os MESMOS da versão Apps Script)
 *  - Regras: constantes e funções puras copiadas do Code.gs
 *  - Google: loja/servidor.js, loja/cartao-canvas.js, loja/loja-ui.js
 *  O docs/config-loja.js existente é preservado (não é sobrescrito).
 * ========================================================================== */
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const LOJA = __dirname;
const SAIDA = path.join(RAIZ, 'docs');
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const lerLoja = f => fs.readFileSync(path.join(LOJA, f), 'utf8');

/* ---------- Extrai constantes e funções puras do Code.gs ---------- */
const code = ler('Code.gs');

function extrairConst(nome) {
  const ini = code.indexOf('\nconst ' + nome + ' = ');
  if (ini < 0) throw new Error('Constante não encontrada no Code.gs: ' + nome);
  let i = code.indexOf('=', ini) + 1, prof = 0, str = null;
  for (; i < code.length; i++) {
    const c = code[i];
    if (str) { if (c === '\\') { i++; continue; } if (c === str) str = null; continue; }
    if (c === "'" || c === '"' || c === '`') { str = c; continue; }
    if (c === '[' || c === '{' || c === '(') prof++;
    else if (c === ']' || c === '}' || c === ')') prof--;
    else if (c === ';' && prof === 0) break;
  }
  return code.slice(ini + 1, i + 1);
}
function extrairFuncao(nome) {
  const ini = code.indexOf('\nfunction ' + nome + '(');
  if (ini < 0) throw new Error('Função não encontrada no Code.gs: ' + nome);
  const fimLinha = code.indexOf('\n', ini + 1);
  const primeira = code.slice(ini + 1, fimLinha);
  if (/\}\s*$/.test(primeira)) return primeira + '\n';   // função de uma linha só
  const fim = code.indexOf('\n}\n', ini);
  return code.slice(ini + 1, fim + 2);
}

const CONSTANTES = ['VERSAO', 'ABA', 'CAB_FUNC', 'CAB_LOG', 'CAB_USR', 'SENSIVEIS', 'CHAVES_EMPRESA', 'CHAVES_INTERNAS',
  'MESES', 'CONFIG_PADRAO', 'MSG_PADRAO'];   // NOMES_MODELOS já existe no Script.html
const FUNCOES = ['pad_', 'parseData_', 'limparUsuario_', 'extrairId_', 'normalizarFone_', 'normalizarSexo_', 'bissexto_',
  'diasAte_', 'dataExtenso_', 'hash_', 'montarMensagem_', 'preencher_', 'pendencias_', 'normalizarAut_', 'podeDivulgar_', 'dadosTermo_', 'hexRgb_', 'rgbHex_', 'misturar_',
  'luminancia_', 'corValida_', 'paleta_', 'intensidadeFundo_', 'nomeCartao_', 'sexoDe_', 'modeloDe_', 'apiAtiva_'];

const regras = '/* ===== Copiado automaticamente do Code.gs (não edite aqui) ===== */\n' +
  CONSTANTES.map(extrairConst).join('\n') + '\n\n' + FUNCOES.map(extrairFuncao).join('\n') +
  '\nfunction lerMensagens_() { return { PESSOAL: [], GRUPO: [] }; }\n';

/* ---------- Telas (as mesmas da versão Apps Script) ---------- */
let script = ler('Script.html');
// a versão online tem a própria inicialização (loja-ui.js)
script = script.replace(/\nboot\(\);\s*\n<\/script>\s*$/, '\n</script>\n');
if (/\nboot\(\);/.test(script.slice(-200))) throw new Error('Não consegui remover o boot() do Script.html');

let html = ler('Index.html');
html = html.replace('<base target="_top">', '');
html = html.replace(/<\?!= include\('Estilo'\); \?>/, () => ler('Estilo.html') + '\n<style>\n' + lerLoja('loja.css') + '</style>');
html = html.replace('</head>',
  '  <link rel="manifest" href="manifest.json">\n' +
  '  <meta name="theme-color" content="#6D28D9">\n' +
  '  <meta name="apple-mobile-web-app-capable" content="yes">\n' +
  '  <meta name="apple-mobile-web-app-title" content="Confete">\n' +
  '  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n' +
  '  <link rel="apple-touch-icon" href="icones/apple-180.png">\n' +
  '  <link rel="icon" type="image/svg+xml" href="icones/icone.svg">\n' +
  '  <link rel="icon" type="image/png" sizes="32x32" href="icones/favicon-32.png">\n' +
  '  <meta name="description" content="Mensagens e cartões de aniversário para a sua equipe. Os dados ficam no seu Google Drive.">\n' +
  '</head>');
html = html.replace(/<\?!= include\('Script'\); \?>/, () =>
  '<script src="config-loja.js"></script>\n<script>\n' + regras + '\n' + lerLoja('servidor.js') + '\n' + lerLoja('licencas.js') + '\n' + lerLoja('cartao-canvas.js') + '\n</script>\n' +
  script + '\n<script>\n' + lerLoja('loja-ui.js') + '\n</script>');
html = html.replace(/<title>.*?<\/title>/, '');
html = html.replace('<head>', '<head>\n  <title>Confete – aniversários da equipe</title>');
// no site, o topo usa o ícone colorido do app
html = html.replace('<i class="fa-solid fa-champagne-glasses" id="icoMarca"></i>', '<img src="icones/icone.svg" class="ico-marca" alt="">');
if (html.includes('<?')) throw new Error('Sobrou marcação do Apps Script no index.html');

/* ---------- Grava docs/ ---------- */
fs.mkdirSync(path.join(SAIDA, 'icones'), { recursive: true });
fs.writeFileSync(path.join(SAIDA, 'index.html'), html);
fs.writeFileSync(path.join(SAIDA, '.nojekyll'), '');
const cfgDestino = path.join(SAIDA, 'config-loja.js');
if (!fs.existsSync(cfgDestino)) fs.copyFileSync(path.join(LOJA, 'config-loja.js'), cfgDestino);
else {
  // Mantém os valores que você já preencheu e acrescenta os campos novos do modelo
  const vm = require('vm');
  const caixa = { window: {} };
  try { vm.runInNewContext(fs.readFileSync(cfgDestino, 'utf8'), caixa); } catch (e) { throw new Error('docs/config-loja.js com erro de digitação: ' + e.message); }
  const atual = caixa.window.CONFIG_LOJA || {};
  const aspas = v => "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  let novo = lerLoja('config-loja.js').replace(/^(\s{2})([A-Z_]+):\s*'[^']*'/gm, (m, esp, k) => k in atual ? esp + k + ': ' + aspas(atual[k]) : m);
  if (novo !== fs.readFileSync(cfgDestino, 'utf8')) { fs.writeFileSync(cfgDestino, novo); console.log('config-loja.js atualizado (seus valores foram mantidos)'); }
}
fs.copyFileSync(path.join(LOJA, 'manifest.json'), path.join(SAIDA, 'manifest.json'));
fs.readdirSync(path.join(LOJA, 'icones')).forEach(f => fs.copyFileSync(path.join(LOJA, 'icones', f), path.join(SAIDA, 'icones', f)));
const versao = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
fs.writeFileSync(path.join(SAIDA, 'sw.js'), lerLoja('sw.template.js').replace('__VERSAO__', versao));
fs.writeFileSync(path.join(SAIDA, 'privacidade.html'), lerLoja('privacidade.html'));
// Manuais (páginas + prints)
function copiarPasta(de, para) {
  fs.rmSync(para, { recursive: true, force: true });
  fs.mkdirSync(para, { recursive: true });
  fs.readdirSync(de, { withFileTypes: true }).forEach(e => e.isDirectory() ? copiarPasta(path.join(de, e.name), path.join(para, e.name)) : fs.copyFileSync(path.join(de, e.name), path.join(para, e.name)));
}
if (fs.existsSync(path.join(LOJA, 'manual'))) copiarPasta(path.join(LOJA, 'manual'), path.join(SAIDA, 'manual'));
if (fs.existsSync(path.join(LOJA, 'vendor'))) copiarPasta(path.join(LOJA, 'vendor'), path.join(SAIDA, 'vendor'));

console.log('Versão online gerada em docs/ (' + Math.round(html.length / 1024) + ' KB, versão ' + versao + ')');
