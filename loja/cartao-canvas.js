/* ==========================================================================
 *  Cartão 9:16 desenhado no navegador (versão online).
 *  Mesmas medidas dos modelos do Google Slides da versão Apps Script:
 *  página 540 × 960, exportada em 1080 × 1920 (JPG).
 * ========================================================================== */

const FONTES_CARTAO = ['400 60px "Great Vibes"', '700 40px "Oswald"', '700 40px "Playfair Display"', '700 30px "Dancing Script"',
  '400 20px "Montserrat"', '700 20px "Montserrat"', 'italic 400 20px "Montserrat"'];

async function carregarFontesCartao() {
  try { await Promise.all(FONTES_CARTAO.map(f => document.fonts.load(f))); } catch (e) { }
}

function carregarImg(src) {
  return new Promise(ok => {
    if (!src) return ok(null);
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });
}

function hexRgbC(h) { h = String(h).replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); }
function misturarC(a, b, t) { const x = hexRgbC(a), y = hexRgbC(b); return '#' + x.map((v, i) => ('0' + Math.round(v + (y[i] - v) * t).toString(16)).slice(-2)).join(''); }
function lumC(h) { const c = hexRgbC(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }

/**
 * o = { num, sexo, cores:{fundo,destaque,acento}, intensidade(0-30), titulo, saudacao, frase,
 *       empresa, data, nome, cargo, foto(dataURL|''), logo(dataURL|'') }
 * Retorna dataURL JPEG 1080×1920.
 */
async function desenharCartao(o) {
  await carregarFontesCartao();
  const [foto, logo] = await Promise.all([carregarImg(o.foto), carregarImg(o.logo)]);
  const E = 2, W = 540, H = 960;
  const cv = document.createElement('canvas'); cv.width = W * E; cv.height = H * E;
  const ctx = cv.getContext('2d');
  ctx.scale(E, E);
  ctx.textBaseline = 'alphabetic';

  const escuroFundo = lumC(o.cores.fundo) < 0.6;
  const p = {
    fundo: o.cores.fundo, destaque: o.cores.destaque, acento: o.cores.acento,
    escuro: misturarC(o.cores.fundo, '#000000', 0.35), texto: escuroFundo ? '#FFFFFF' : '#1B2333'
  };

  /* ---- primitivas (rotação em graus, em torno do centro, como no Slides) ---- */
  const girar = (x, y, w, h, rot, fn) => {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    if (rot) ctx.rotate(rot * Math.PI / 180);
    fn(-w / 2, -h / 2);
    ctx.restore();
  };
  const caminhoArred = (x, y, w, h, r) => {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };
  const R = (x, y, w, h, cor, alfa, rot, raio) => girar(x, y, w, h, rot, (a, b) => {
    ctx.globalAlpha = alfa == null ? 1 : alfa; ctx.fillStyle = cor;
    if (raio) { caminhoArred(a, b, w, h, raio); ctx.fill(); } else ctx.fillRect(a, b, w, h);
    ctx.globalAlpha = 1;
  });
  const EL = (x, y, w, h, cor, alfa) => {
    ctx.globalAlpha = alfa == null ? 1 : alfa; ctx.fillStyle = cor;
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  };
  const cobrir = (img, x, y, w, h) => { // desenha "cover" (recorta para preencher)
    const r = Math.max(w / img.width, h / img.height);
    const sw = w / r, sh = h / r;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  };
  const conter = (img, x, y, w, h) => { // desenha "contain" (logo)
    const r = Math.min(w / img.width, h / img.height);
    const dw = img.width * r, dh = img.height * r;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  };
  const iniciais = String(o.nome || '?').trim().split(/\s+/).filter(Boolean);
  const textoIniciais = ((iniciais[0] || '?')[0] + (iniciais.length > 1 ? iniciais[iniciais.length - 1][0] : '')).toUpperCase();
  const FOTO = (x, y, w, h, rot) => girar(x, y, w, h, rot, (a, b) => {
    if (foto) { ctx.save(); ctx.beginPath(); ctx.rect(a, b, w, h); ctx.clip(); cobrir(foto, a, b, w, h); ctx.restore(); }
    else {
      ctx.fillStyle = '#DDE3EE'; ctx.fillRect(a, b, w, h);
      ctx.fillStyle = '#8A96AD'; ctx.font = '700 96px "Montserrat"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(textoIniciais, a + w / 2, b + h / 2 + 4); ctx.textBaseline = 'alphabetic';
    }
  });
  /* Texto com quebra de linha dentro de uma caixa (centralizado ou à esquerda) */
  const T = (txt, x, y, w, h, e) => girar(x, y, w, h, e.rot, (a, b) => {
    txt = String(txt || ''); if (!txt) return;
    const fam = e.f || 'Montserrat';
    ctx.font = (e.i ? 'italic ' : '') + (e.b ? '700 ' : '400 ') + e.t + 'px "' + fam + '"';
    ctx.fillStyle = e.c; ctx.textAlign = e.esq ? 'left' : 'center';
    const linhas = [];
    String(txt).split('\n').forEach(par => {
      let atual = '';
      par.split(/\s+/).forEach(pal => {
        const teste = atual ? atual + ' ' + pal : pal;
        if (ctx.measureText(teste).width > w - 6 && atual) { linhas.push(atual); atual = pal; } else atual = teste;
      });
      linhas.push(atual);
    });
    const lh = e.t * (e.lh || 1.25);
    const total = linhas.length * lh;
    let y0 = e.topo ? b + e.t * 0.95 : b + (h - total) / 2 + e.t * 0.9;
    linhas.forEach((l, i) => ctx.fillText(l, e.esq ? a + 2 : a + w / 2, y0 + i * lh));
  });
  const confete = (n, seed, zona) => {
    const cores = [p.destaque, p.acento, '#FFFFFF', '#FF7A8A']; let s = seed;
    const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let i = 0; i < n; i++) {
      const x = rnd() * 540, y = rnd() * 840, t = 5 + rnd() * 9, r = rnd() * 90;
      if (zona && x > zona[0] && x < zona[2] && y > zona[1] && y < zona[3]) continue;
      if (i % 3 === 0) R(x, y, t, t * 0.45, cores[i % 4], 0.9, r); else EL(x, y, t, t, cores[i % 4], 0.9);
    }
  };

  /* ---- fundo: cor + foto ampliada com véu (foto aparece no máximo 30%) ---- */
  ctx.fillStyle = p.fundo; ctx.fillRect(0, 0, W, H);
  if (foto) { cobrir(foto, 0, 0, W, H); R(0, 0, W, H, p.fundo, 1 - (o.intensidade || 0) / 100); }

  const rodape = () => {
    R(0, 864, 540, 96, p.escuro, 0.92);
    if (logo) { R(24, 885, 54, 54, '#FFFFFF', 1, 0, 10); conter(logo, 28, 889, 46, 46); }
    T(o.empresa, 92, 880, 428, 32, { t: 14, b: 1, c: '#FFFFFF' });
    T(o.data, 92, 910, 428, 24, { t: 10.5, c: misturarC(p.escuro, '#FFFFFF', 0.78) });
  };

  if (o.num === '2') {             // Moderno
    FOTO(0, 0, 540, 520);
    R(-20, 440, 580, 150, p.fundo, 1, -7);
    R(-20, 420, 580, 14, p.destaque, 1, -7);
    T(String(o.titulo).toUpperCase(), 40, 522, 470, 150, { f: 'Oswald', t: 58, b: 1, c: p.destaque, esq: 1, topo: 1, lh: 1.05 });
    T(o.nome, 40, 670, 470, 42, { t: 26, b: 1, c: p.texto, esq: 1 });
    T(o.cargo, 40, 710, 470, 24, { t: 13, b: 1, c: p.acento, esq: 1 });
    T(o.saudacao + ' ' + o.frase, 40, 742, 460, 104, { t: 15, c: p.texto, esq: 1, topo: 1, lh: 1.45 });
  } else if (o.num === '3') {      // Festa
    confete(50, 11, [110, 230, 430, 700]);
    [[28, 120, p.destaque, 70], [78, 70, p.acento, 56], [440, 96, p.destaque, 66], [392, 150, '#FF7A8A', 52]].forEach(b => {
      EL(b[0], b[1], b[3], b[3] * 1.2, b[2], 0.95);
      R(b[0] + b[3] / 2, b[1] + b[3] * 1.2, 1.5, 90, '#FFFFFF', 0.6);
    });
    T('HOJE É DIA DE', 20, 54, 500, 30, { t: 18, b: 1, c: p.texto });
    T('Festa!', 20, 82, 500, 72, { f: 'Playfair Display', t: 52, b: 1, c: p.destaque });
    R(110, 220, 320, 320, '#FFFFFF', 1, 0, 36);
    FOTO(122, 232, 296, 296);
    T(o.titulo, 20, 552, 500, 76, { f: 'Great Vibes', t: 50, c: p.texto });
    T(o.nome, 20, 628, 500, 44, { t: 27, b: 1, c: p.destaque });
    T(o.cargo, 20, 670, 500, 24, { t: 13, b: 1, c: p.texto });
    T(o.frase, 70, 702, 400, 100, { t: 16, i: 1, c: p.texto, lh: 1.45 });
  } else {                          // 1 – Polaroid
    confete(40, 3, [90, 150, 450, 700]);
    T(o.titulo, 20, 48, 500, 92, { f: 'Great Vibes', t: 60, c: p.destaque });
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    R(120, 160, 300, 360, '#FFFFFF', 1, -4); ctx.restore();
    FOTO(133.9, 176.1, 268, 268, -4);
    T(o.saudacao, 129.5, 455.7, 300, 40, { f: 'Dancing Script', t: 22, b: 1, c: '#333333', rot: -4 });
    T(o.nome, 20, 556, 500, 50, { t: 28, b: 1, c: p.texto });
    T(o.cargo, 20, 604, 500, 26, { t: 13, b: 1, c: p.destaque });
    R(245, 642, 50, 3, p.destaque);
    T(o.frase, 60, 656, 420, 100, { t: 17, i: 1, c: p.texto, lh: 1.45 });
  }
  rodape();
  return cv.toDataURL('image/jpeg', 0.9);
}
