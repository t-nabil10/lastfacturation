import { getAffichage, getZones, filterEmitter } from './affichage.js';
// Générateur PDF sans dépendance (Helvetica standard, A4, logo JPEG optionnel). Fonctionne hors ligne.
// Mise en page calquée sur le modèle de facture fourni par l'utilisateur.
import { fmtPlain, fmtDate, montantEnLettres, solde, blTotal, blPaid } from './invoice-logic.js';
import { code128 } from './barcode.js';
import { qrMatrix } from './qrcode.js';
const W = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const CP = { '’':0x92,'‘':0x91,'“':0x93,'”':0x94,'–':0x96,'—':0x97,'…':0x85,'€':0x80,'œ':0x9c,'Œ':0x8c };
const WB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]; // largeurs réelles Helvetica-Bold
const tw = (s, size, bold) => { let w = 0; const T = bold ? WB : W; for (const ch of s) { const c = ch.charCodeAt(0); w += c >= 32 && c <= 126 ? T[c - 32] : ('îïìíÎÏ'.includes(ch) ? 278 : ch === 'ç' ? (bold ? 556 : 500) : bold ? (c >= 0xC0 && c <= 0xDF ? 700 : 580) : 556); } return w * size / 1000; };
const enc = s => { let o = ''; for (const ch of s.replace(/[\u202f\u00a0]/g, ' ')) { const c = ch.charCodeAt(0); o += c < 256 ? ch : (CP[ch] !== undefined ? String.fromCharCode(CP[ch]) : '?'); } return o.replace(/[\\()]/g, m => '\\' + m); };

// ---- logo JPEG (chargé une fois au démarrage par app.js) ----
const LOGOS = {};
// Contexte de rendu (rempli par pdf-branding.js avant chaque PDF) : filigrane de paiement, factures (pour les avoirs), cachets et signatures.
const CTX = { wm: 'off', all: [], stamps: {}, withStamps: true, duplicata: null };
export function setRenderContext({ wm, all, stamps, withStamps, duplicata, units } = {}) {
  if (units !== undefined) CTX.units = units;
  if (duplicata !== undefined) CTX.duplicata = duplicata; // { n, date } ou null
  if (wm) CTX.wm = wm; if (all) CTX.all = all; if (typeof withStamps === 'boolean') CTX.withStamps = withStamps;
  if (stamps) {
    for (const k of Object.keys(LOGOS)) if (k.startsWith('stamp:')) delete LOGOS[k]; CTX.stamps = {};
    for (const [eid, st] of Object.entries(stamps)) for (const kind of ['cachet', 'signature']) {
      const x = st?.[kind]; if (!x?.data) continue;
      try { const p = parseJpeg(Uint8Array.from(atob(x.data), c => c.charCodeAt(0))); if (p) { const id = `stamp:${eid}:${kind}`; LOGOS[id] = p; (CTX.stamps[eid] ||= {})[kind] = { id, w: p.w, h: p.h }; } } catch { /* image ignorée */ }
    }
  }
}   // id -> { s, w, h } ; « ae » = logo auto-entrepreneur par défaut
function parseJpeg(bytes) {
  let i = 2, w = 0, h = 0;
  while (i < bytes.length) { if (bytes[i] !== 0xFF) { i++; continue; } const m = bytes[i + 1], len = (bytes[i + 2] << 8) + bytes[i + 3];
    if (m >= 0xC0 && m <= 0xC3) { h = (bytes[i + 5] << 8) + bytes[i + 6]; w = (bytes[i + 7] << 8) + bytes[i + 8]; break; } i += 2 + len; }
  if (!(bytes[0] === 0xFF && bytes[1] === 0xD8 && w && h)) return null;
  let s = ''; for (let k = 0; k < bytes.length; k++) s += String.fromCharCode(bytes[k]); return { s, w, h };
}
export function setLogo(bytes) { const l = parseJpeg(bytes); if (l) LOGOS.ae = l; }
export function registerLogos(list) {
  for (const k of Object.keys(LOGOS)) if (k !== 'ae' && !k.startsWith('stamp:')) delete LOGOS[k];
  for (const l of list || []) { try { const p = parseJpeg(Uint8Array.from(atob(l.data), c => c.charCodeAt(0))); if (p) LOGOS[l.id] = p; } catch { /* logo ignoré */ } }
}
const logoFor = id => id === 'none' ? null : (LOGOS[id || 'ae'] || null);

class Doc {
  constructor() { this.pages = []; this.imgs = []; this.pageImgs = []; this.ops = []; }
  add() { this.c = []; this.pages.push(this.c); this.pageImgs.push(new Set()); this.o = []; this.ops.push(this.o); }
  col(c) { return c.map(v => v.toFixed(3)).join(' '); }
  text(x, y, s, { size = 10, bold = false, italic = false, align = 'l', color = [0.1, 0.1, 0.1] } = {}) {
    s = String(s ?? '');
    if (this.hideEmpty && /^(ICE|IF|RC|TP|CNSS|CNIE|Tél|Adresse)\s*:\s*(undefined)?$/.test(s.trim())) return; // information décochée
    const a = this.show;
    if (a) {
      if (this.skip) { this.skip = false; return; } // montant qui suit un libellé masqué
      if (!a.lettres && /^Arrêtée/.test(s)) return;
      if (!a.tvaLigne && (s === 'TVA' || /^\d+([.,]\d+)?%$/.test(s))) return;
      if (!a.recap && /^(Total HT|TVA \d)/.test(s)) { this.skip = true; return; }
      if (!a.recap && !a.tvaLigne) s = s.replace(/ (HT|TTC)\b/g, '');
    }
    if (!s) return;
    this.o.push({ k: 't', x, y, s, size, bold, italic, align, color }); const w = tw(s, size, bold); if (align === 'r') x -= w; else if (align === 'c') x -= w / 2;
    this.c.push(`BT /${bold ? (italic ? 'F4' : 'F2') : (italic ? 'F3' : 'F1')} ${size} Tf ${this.col(color)} rg ${x.toFixed(2)} ${(842 - y).toFixed(2)} Td (${enc(s)}) Tj ET`);
  }
  rect(x, y, w, h, fill) { this.o.push({ k: 'r', x, y, w, h, fill }); this.c.push(`${this.col(fill)} rg ${x} ${842 - y - h} ${w} ${h} re f`); }
  box(x, y, w, h, color, lw = 1) { this.o.push({ k: 'b', x, y, w, h, color, lw }); this.c.push(`${this.col(color)} RG ${lw} w ${x} ${842 - y - h} ${w} ${h} re S`); }
  rrect(x, y, w, h, r, fill) {
    this.o.push({ k: 'rr', x, y, w, h, r, fill });
    const Y = 842 - y - h, k = r * 0.5523;
    this.c.push(`${this.col(fill)} rg ${x + r} ${Y} m ${x + w - r} ${Y} l ${x + w - r + k} ${Y} ${x + w} ${Y + r - k} ${x + w} ${Y + r} c ${x + w} ${Y + h - r} l ${x + w} ${Y + h - r + k} ${x + w - r + k} ${Y + h} ${x + w - r} ${Y + h} c ${x + r} ${Y + h} l ${x + r - k} ${Y + h} ${x} ${Y + h - r + k} ${x} ${Y + h - r} c ${x} ${Y + r} l ${x} ${Y + r - k} ${x + r - k} ${Y} ${x + r} ${Y} c f`);
  }
  line(x1, y1, x2, y2, color = [0.88, 0.88, 0.88], lw = 1) { this.o.push({ k: 'l', x1, y1, x2, y2, color, lw }); this.c.push(`${this.col(color)} RG ${lw} w ${x1} ${842 - y1} m ${x2} ${842 - y2} l S`); }
  // Code-barres Code 128 (vectoriel) : barres noires + texte lisible dessous. Renvoie la largeur dessinée.
  barcode(x, y, w, h, text, { color = [0, 0, 0], label = true, size = 7.5, lcolor = [0.2, 0.2, 0.2] } = {}) {
    const b = code128(text); if (!b) return 0;
    const mw = Math.min(1.2, w / b.modules), total = b.modules * mw; let cx = x, bar = true;
    for (const m of b.widths) { const bw = m * mw; if (bar) this.rect(+cx.toFixed(3), y, +bw.toFixed(3), h, color); cx += bw; bar = !bar; }
    if (label) this.text(x + total / 2, y + h + 8.5, b.text, { size, align: 'c', color: lcolor });
    return total;
  }
  // QR Code vectoriel (carré de côté `size`, zone de silence comprise). Renvoie false si le texte est trop long.
  qr(x, y, size, text, { color = [0, 0, 0], bg = [1, 1, 1], quiet = 2 } = {}) {
    const q = qrMatrix(text); if (!q) return false;
    const u = size / (q.size + 2 * quiet); this.rect(x, y, size, size, bg);
    for (let r = 0; r < q.size; r++) for (let c = 0; c < q.size;) {
      if (!q.dark(c, r)) { c++; continue; }
      let e = c; while (e < q.size && q.dark(e, r)) e++;
      this.rect(+(x + (c + quiet) * u).toFixed(3), +(y + (r + quiet) * u).toFixed(3), +((e - c) * u).toFixed(3), +(u + 0.03).toFixed(3), color); c = e;
    }
    return true;
  }
  image(x, y, w, h, id) { this.o.push({ k: 'i', x, y, w, h, id }); let k = this.imgs.indexOf(id); if (k < 0) k = this.imgs.push(id) - 1; this.pageImgs[this.pageImgs.length - 1].add(k); this.c.push(`q ${w} 0 0 ${h} ${x} ${842 - y - h} cm /Im${k + 1} Do Q`); }
  // Cachet et signature de la société, centrés dans un cadre (x0, largeur w) entre y0 et y1.
  // Tailles maximales : cachet 78 × 78 pt, signature 110 × 56 pt.
  // Le cachet est légèrement remonté pour un meilleur centrage visuel.
  stamps(v, x0, w, y0, y1) {
    const S = CTX.withStamps === false ? null : CTX.stamps[v.entrepreneurId]; if (!S) return;
    const items = ['cachet', 'signature'].filter(k => S[k] && LOGOS[S[k].id]).map(k => [k, S[k]]); if (!items.length) return;
    const MAXW = { cachet: 127.6, signature: 110 }, MAXH = { cachet: 127.6, signature: 56 }, mid = (y0 + y1) / 2, slot = w / items.length;
    items.forEach(([k, im], i) => {
      let bw = k === 'cachet' ? MAXW[k] : Math.min(slot - 6, MAXW[k]) /* cachet : 4,5 cm */, bh = bw * im.h / im.w;
      if (bh > MAXH[k]) { bh = MAXH[k]; bw = bh * im.w / im.h; }
      this.image(
        x0 + slot * i + (slot - bw) / 2,
        k === 'cachet' ? Math.min(mid - bh / 2 - 5.5, 786 - bh) : mid - bh / 2,
        bw,
        bh,
        im.id
      );
    });
  }
  // Filigrane diagonal semi-transparent sur la page pi.
  watermark(pi, lines, color) {
    const ang = 30 * Math.PI / 180, cs = Math.cos(ang), sn = Math.sin(ang), gap = 10, tot = lines.reduce((s, l) => s + l.size, 0) + gap * (lines.length - 1);
    let acc = 0; const ls = lines.map(l => { const d = tot / 2 - acc - l.size * 0.75; acc += l.size + gap; return { ...l, d }; });
    const out = [`q /GSw gs ${this.col(color)} rg`];
    for (const l of ls) { const w = tw(l.text, l.size, true), x = 297.5 - sn * l.d - cs * w / 2, y = 282 + cs * l.d - sn * w / 2; out.push(`BT /F2 ${l.size} Tf ${cs.toFixed(4)} ${sn.toFixed(4)} ${(-sn).toFixed(4)} ${cs.toFixed(4)} ${x.toFixed(2)} ${y.toFixed(2)} Tm (${enc(l.text)}) Tj ET`); }
    out.push('Q'); this.pages[pi].unshift(out.join('\n')); this.ops[pi].unshift({ k: 'w', lines: ls, color, ang }); // dessiné en premier : le texte du document reste lisible par-dessus
  }
  wrap(s, width, size, bold) {
    const out = [];
    for (const para of String(s ?? '').split('\n')) { let cur = ''; for (const w of para.split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (tw(t, size, bold) > width && cur) { out.push(cur); cur = w; } else cur = t; } out.push(cur); }
    return out;
  }
  addBranding(text) {
    const value = String(text || '').trim();
    if (!value) return;
    const color = [0.02, 0.25, 0.30], band = [0.91, 0.96, 0.95], accent = [0.06, 0.48, 0.43], size = 8, width = tw(value, size, true);
    this.pages.forEach((page, i) => {
      // Bande de pied de page teintée : la mention reste lisible, sans disparaître sur fond blanc.
      const x = (595 - width) / 2, y = 830.83; // décalage de 2 mm vers le haut
      page.push(`${this.col(band)} rg 0 5.67 595 11 re f`);
      this.ops[i].push({ k: 'r', x: 0, y: 825.33, w: 595, h: 11, fill: band });
      page.push(`${this.col(accent)} RG 0.8 w 0 ${842 - 825.33} m 595 ${842 - 825.33} l S`);
      this.ops[i].push({ k: 'l', x1: 0, y1: 825.33, x2: 595, y2: 825.33, color: accent, lw: 0.8 });
      page.push(`BT /F2 ${size} Tf ${this.col(color)} rg ${x.toFixed(2)} ${(842 - y).toFixed(2)} Td (${enc(value)}) Tj ET`);
      this.ops[i].push({ k: 't', x: 297.5, y, s: value, size, bold: true, italic: false, align: 'c', color });
    });
  }
  build() {
    const o = [], n = this.pages.length, base = 7 + this.imgs.length;
    o[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    o[2] = `<< /Type /Pages /Kids [${this.pages.map((_, i) => `${base + i * 2} 0 R`).join(' ')}] /Count ${n} >>`;
    ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'].forEach((f, i) => { o[3 + i] = `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`; });
    this.imgs.forEach((id, k) => { const L = LOGOS[id]; o[7 + k] = `<< /Type /XObject /Subtype /Image /Width ${L.w} /Height ${L.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${L.s.length} >>
stream
${L.s}
endstream`; });
    const res = i => `<< /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> /ExtGState << /GSw << /Type /ExtGState /ca 0.22 /CA 0.22 >> >>${this.pageImgs[i].size ? ` /XObject << ${[...this.pageImgs[i]].map(k => `/Im${k + 1} ${7 + k} 0 R`).join(' ')} >>` : ''} >>`;
    this.pages.forEach((p, i) => {
      const s = p.join('\n');
      o[base + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources ${res(i)} /Contents ${base + 1 + i * 2} 0 R >>`;
      o[base + 1 + i * 2] = `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
    });
    let out = '%PDF-1.4\n'; const off = [];
    for (let i = 1; i < o.length; i++) { off[i] = out.length; out += `${i} 0 obj\n${o[i]}\nendobj\n`; }
    const x = out.length;
    out += `xref\n0 ${o.length}\n0000000000 65535 f \n` + off.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${o.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
    const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255; return u;
  }
}

const BLUE = [0.012, 0.239, 0.541], GREY = [0.33, 0.33, 0.33], BOX = [0.961, 0.961, 0.961], TXT = [0.12, 0.12, 0.12];

function pageClassic(d, v) {
  const e = v.entrepreneur, c = v.client, name = `${e.nom} ${e.prenom}`.trim();
  d.rect(0, 0, 595, 9, BLUE);
  { const lg = logoFor(v.logoId); if (lg) { let h = 61, w = h * lg.w / lg.h; if (w > 110) { w = 110; h = w * lg.h / lg.w; } d.image(56, 36 + (61 - h) / 2, w, h, v.logoId || 'ae'); } }
  d.text(297, 72, 'FACTURE', { size: 26, bold: true, align: 'c', color: BLUE });
  d.line(212, 84, 382, 84);
  d.text(258, 112, `N° ${v.number}`, { size: 9.5, color: [0.35, 0.35, 0.35] });
  d.text(525, 112, `Date: ${fmtDate(v.date)}`, { size: 9.5, align: 'r', color: [0.35, 0.35, 0.35] });

  d.rrect(57, 142, 212, 185, 9, BOX); d.rrect(326, 142, 212, 185, 9, BOX);
  d.text(70, 160, 'CLIENT', { size: 9.5, bold: true, color: BLUE }); d.text(339, 160, 'FACTURÉ PAR', { size: 9.5, bold: true, color: BLUE });
  d.text(70, 183, c.nom, { size: 9.5, color: TXT }); d.text(339, 183, name, { size: 9.5, color: TXT });
  d.wrap(c.adresse, 180, 9.5).slice(0, 3).forEach((l, i) => l && d.text(70, 211 + i * 14, l, { size: 9.5, color: TXT }));
  d.wrap(e.adresse, 180, 9.5).slice(0, 2).forEach((l, i) => l && d.text(339, 211 + i * 14, l, { size: 9.5, color: TXT }));
  if (c.ice) d.text(70, 291, `ICE: ${c.ice}`, { size: 9.5, color: TXT });
  if (c.identifiantFiscal) d.text(70, 305, `IF: ${c.identifiantFiscal}`, { size: 8.5, color: TXT });
  if (c.registreCommerce) d.text(70, 318, `RC: ${c.registreCommerce}`, { size: 8.5, color: TXT });
  if (e.cin) d.text(339, 249, `CNIE: ${e.cin}`, { size: 9.5, color: TXT });
  d.text(339, 268, `ICE: ${e.ice}`, { size: 9.5, color: TXT });

  d.text(57, 373, 'PRESTATIONS', { size: 12, bold: true, color: BLUE });
  d.rect(56, 383, 482, 29, BLUE);
  const hd = { size: 9, bold: true, color: [1, 1, 1], align: 'c' };
  d.text(70, 401, 'Description', { ...hd, align: 'l' }); d.text(358, 401, 'Quantité', hd); d.text(447, 401, 'Montant', hd);
  const lines = d.wrap(v.description, 250, 9.5);
  lines.forEach((l, i) => d.text(70, 432 + i * 13, l, { size: 9.5, color: TXT }));
  d.text(358, 432, `${String(v.jours).replace('.', ',')} jour(s)`, { size: 9.5, align: 'c', color: TXT });
  d.text(447, 432, `${fmtPlain(v.montant)} MAD`, { size: 9.5, bold: true, align: 'c', color: TXT });
  d.line(56, 474, 538, 474, [0.89, 0.89, 0.89], 1.5);
  d.text(395, 503, `TOTAL : ${fmtPlain(v.montant)} MAD`, { size: 14.5, bold: true, align: 'c', color: BLUE });
  d.text(57, 560, `Arrêtée à la somme de : ${(d.show?.lettres === false ? '' : montantEnLettres(v.montant))}`, { size: 9, bold: true, italic: true, color: GREY });
  d.text(297, 614, v.legal, { size: 8, italic: true, align: 'c', color: GREY });

  d.text(57, 671, `Fait à ${v.city || 'Casablanca'}, le ${fmtDate(v.date)}`, { size: 9.5, color: TXT });
  d.box(312, 657, 226, 100, [0.85, 0.85, 0.85]);
  d.stamps(v, 312, 226, 682, 738);
  d.text(425, 676, 'Signature et cachet', { size: 9, bold: true, align: 'c', color: GREY });
  d.text(425, 744, name, { size: 9.5, bold: true, align: 'c', color: TXT });

  d.line(57, 785, 538, 785, [0.45, 0.58, 0.75], 1);
  legacyFooterCode(d, e, name, 'Auto-entrepreneur', v, GREY);
}

// ---- Palettes ----
const NAVY = [0.043, 0.145, 0.271], GOLD = [0.78, 0.635, 0.29], SOFT = [0.91, 0.94, 0.97], WHITE = [1, 1, 1], PALE = [0.78, 0.84, 0.93], MUTED = [0.45, 0.5, 0.58];
const TEAL = [0.02, 0.39, 0.43], TEAL_SOFT = [0.925, 0.962, 0.962], TEAL_LINE = [0.8, 0.88, 0.88], AMBER = [0.96, 0.72, 0.30];
const INK = [0.12, 0.13, 0.15], GREYT = [0.42, 0.44, 0.48], GREYL = [0.8, 0.81, 0.83];

const docTitle = v => (v.kind === 'retour' ? 'BON DE RETOUR' : v.kind === 'chargement' ? 'BON DE CHARGEMENT' : v.kind === 'bl' ? 'BON DE LIVRAISON' : v.kind === 'commande' ? 'BON DE COMMANDE' : v.kind === 'avoir' ? 'AVOIR' : v.kind === 'devis' ? 'DEVIS' : v.kind === 'acompte' ? 'FACTURE D’ACOMPTE' : 'FACTURE') + (v.documentMode === 'test' ? ' — TEST' : '');
const fullName = e => `${e.nom} ${e.prenom || ''}`.trim();
const roleLabel = v => v.entrepreneur?.typeEntreprise === 'auto-entrepreneur' ? 'Auto-entrepreneur' : 'Entreprise';
// En-tête allégé : CNIE, RC, Taxe professionnelle et CNSS ne sont plus affichés ici (ils restent dans le pied de page).
const sellerLines = e => [e.adresse, e.telephone && `Tél : ${e.telephone}`, e.email].filter(Boolean);
const buyerLines = c => [c.adresse, c.ice && `ICE : ${c.ice}`, c.identifiantFiscal && `IF : ${c.identifiantFiscal}`, c.registreCommerce && `RC : ${c.registreCommerce}`].filter(Boolean);
const footInfo = (e, name, lab) => [(lab ? `${lab} : ${name}` : name), e.cin && `CNIE: ${e.cin}`, e.telephone && `Tél: ${e.telephone}`, e.ice && `ICE: ${e.ice}`, e.identifiantFiscal && `IF: ${e.identifiantFiscal}`, e.registreCommerce && `RC: ${e.registreCommerce}`, e.taxeProfessionnelle && `TP: ${e.taxeProfessionnelle}`, e.cnss && `CNSS: ${e.cnss}`, e.showEmail && e.email].filter(Boolean).join(' | ');
const oneLine = a => String(a || '').replace(/\s*\n\s*/g, ' ');
function legacyFooterCode(d, e, name, lab, v, textColor, dark = false) {
  const mode = d.footerCode === 'qr' || d.footerCode === 'none' ? d.footerCode : 'barcode';
  const info = [footInfo(e, name, lab), e.adresse && `Adresse : ${oneLine(e.adresse)}`].filter(Boolean);
  if (mode === 'none' || !v?.number) {
    info.flatMap(t => d.wrap(t, 515, 6.8)).slice(0, 3).forEach((line, i) => d.text(297.5, 807 + i * 8.5, line, { size: 6.8, align: 'c', color: textColor }));
    return;
  }
  // Zone blanche réservée au code, sans modifier le style du pied de page.
  if (mode === 'qr') {
    d.rect(36, 736, 188, 48, [1, 1, 1]);
    const ok = d.qr(40, 738, 44, qrPayload(v), { color: [0, 0, 0] });
    if (ok) qrDetails(v).forEach((line, i) => d.text(91, 747 + i * 8, line, { size: 5.8, color: [0.08, 0.08, 0.08] }));
    else d.text(91, 760, 'QR indisponible — vérifier les données', { size: 5.8, color: [0.08, 0.08, 0.08] });
  } else {
    d.barcode(40, 750, 145, 19, v.number, { color: [0, 0, 0], label: true, size: 6.2, lcolor: [0.08, 0.08, 0.08] });
  }
  info.flatMap(t => d.wrap(t, 515, 6.8)).slice(0, 4).forEach((line, i) => d.text(297.5, 808 + i * 8, line, { size: 6.8, align: 'c', color: textColor }));
}
// Logo de l'entreprise (si défini) : renvoie la largeur occupée
function drawLogo(d, v, x, y, maxW, maxH) {
  const lg = logoFor(v.logoId); if (!lg) return 0;
  let h = maxH, w = h * lg.w / lg.h; if (w > maxW) { w = maxW; h = w * lg.h / lg.w; }
  d.image(x, y + (maxH - h) / 2, w, h, v.logoId || 'ae'); return w;
}

// =====================================================================================================
// Modèle « Pro » : en-tête marine + accent doré, colonnes sans cadres, panneau de total
// =====================================================================================================
function proTop(d, v) {
  const e = v.entrepreneur, c = v.client || {}, name = fullName(e), lab = roleLabel(v);
  d.rect(0, 0, 595, 128, NAVY); d.rect(0, 128, 595, 5, GOLD);
  let nx = 40;
  const lg = logoFor(v.logoId);
  if (lg) { let h = 60, w = h * lg.w / lg.h; if (w > 120) { w = 120; h = w * lg.h / lg.w; } d.rrect(40, 37, w + 8, 68, 8, WHITE); d.image(44, 41 + (60 - h) / 2, w, h, v.logoId || 'ae'); nx = 40 + w + 8 + 16; }
  d.text(nx, 54, name.toUpperCase(), { size: 15, bold: true, color: WHITE });
  d.text(nx, 70, lab, { size: 9, color: PALE });
  d.text(nx, 84, `ICE : ${e.ice}`, { size: 9, color: PALE });
  if (e.identifiantFiscal) d.text(nx, 97, `IF : ${e.identifiantFiscal}`, { size: 9, color: PALE });
  d.text(555, 66, docTitle(v), { size: docTitle(v).length > 8 ? 17 : 28, bold: true, align: 'r', color: WHITE });
  d.text(555, 86, `N° ${v.number}`, { size: 11, bold: true, align: 'r', color: GOLD });
  d.text(555, 102, `Date : ${fmtDate(v.date)}`, { size: 9.5, align: 'r', color: PALE });
  if (v.echeance && v.kind !== 'avoir' && v.kind !== 'bl') d.text(555, 116, `Échéance : ${fmtDate(v.echeance)}`, { size: 9, align: 'r', color: PALE });

  const col = (x, label, title, lines) => {
    d.text(x, 166, label, { size: 8, bold: true, color: GOLD }); d.line(x, 172, x + 240, 172, GOLD, 1);
    // 6 lignes maximum par colonne → la dernière ligne reste au-dessus du tableau
    partyLines(d, title, lines, 240, 6).forEach(([s, sz, b], i) => d.text(x, 191 + i * 14.5, s, { size: sz, bold: b, color: b ? NAVY : TXT }));
  };
  col(40, 'ÉMETTEUR', name, sellerLines(e));
  if (v.kind === 'chargement') col(315, 'TRANSPORT', `Véhicule : ${v.vehicule || '—'}`, [`Chauffeur : ${v.chauffeur || '—'}`, `Destination : ${v.destination || '—'}`]);
  else col(315, v.kind === 'commande' ? 'CLIENT' : 'FACTURÉ À', c.nom, buyerLines(c));
  return { e, c, name, lab };
}
function proFooter(d, e, name, lab = 'Auto-entrepreneur', v = null) {
  d.rect(0, 796, 595, 2, GOLD); d.rect(0, 798, 595, 44, NAVY);
  if (v) legacyFooterCode(d, e, name, lab, v, PALE, true);
  else { d.text(297, 817, footInfo(e, name, lab), { size: 7, align: 'c', color: PALE }); if (e.adresse) d.text(297, 828, `Adresse : ${oneLine(e.adresse)}`, { size: 7, align: 'c', color: PALE }); }
}
function pagePro(d, v) {
  const { e, c, name } = proTop(d, v), showP = v.showPeriod === 'oui', dy = showP ? 0 : -48;
  if (showP) {
    d.rrect(40, 298, 515, 28, 5, SOFT);
    d.text(54, 316, 'PÉRIODE DE FACTURATION', { size: 8, bold: true, color: MUTED });
    d.text(185, 316, `du ${fmtDate(v.periodStart)} au ${fmtDate(v.periodEnd)}`, { size: 10, bold: true, color: NAVY });
  }
  d.rect(40, 348 + dy, 515, 26, NAVY);
  const hd = { size: 8.5, bold: true, color: WHITE };
  d.text(54, 365 + dy, 'DESCRIPTION', hd); d.text(385, 365 + dy, 'QUANTITÉ', { ...hd, align: 'c' }); d.text(541, 365 + dy, 'MONTANT', { ...hd, align: 'r' });
  const lines = d.wrap(v.description, 270, 10);
  lines.forEach((l, i) => d.text(54, 397 + dy + i * 14, l, { size: 10, color: TXT }));
  d.text(385, 397 + dy, `${String(v.jours).replace('.', ',')} jour(s)`, { size: 10, align: 'c', color: TXT });
  d.text(541, 397 + dy, `${fmtPlain(v.montant)} MAD`, { size: 10, bold: true, align: 'r', color: NAVY });
  const ly = 397 + dy + lines.length * 14 + 10; d.line(40, ly, 555, ly, [0.85, 0.87, 0.91], 1);
  const ty = Math.max(ly + 24, 448 + dy);
  d.rrect(345, ty, 210, 66, 8, NAVY);
  d.text(360, ty + 22, 'TOTAL À PAYER', { size: 8.5, bold: true, color: GOLD });
  d.text(541, ty + 52, `${fmtPlain(v.montant)} MAD`, { size: 19, bold: true, align: 'r', color: WHITE });
  d.text(40, ty + 22, 'Arrêtée la présente facture à la somme de', { size: 8.5, color: MUTED });
  d.wrap((d.show?.lettres === false ? '' : montantEnLettres(v.montant)), 285, 10, true).forEach((l, i) => d.text(40, ty + 40 + i * 14, l, { size: 10, bold: true, italic: true, color: NAVY }));
  d.text(40, ty + 96, v.legal, { size: 8, italic: true, color: MUTED });
  proSign(d, 684, name, v);
  proFooter(d, e, name, roleLabel(v), v);
}
function proSign(d, sy, name, v) {
  d.text(40, sy + 4, `Fait à ${v.city || 'Casablanca'}, le ${fmtDate(v.date)}`, { size: 9.5, color: TXT });
  d.box(315, sy + 12, 240, 90, [0.75, 0.75, 0.75], 0.9);   // un seul cadre, sans couleur
  d.stamps(v, 315, 240, sy + 34, sy + 100);
  d.text(435, sy + 28, 'CACHET ET SIGNATURE', { size: 8, bold: true, align: 'c', color: GREYT });
  d.text(435, sy + 94, name, { size: 9, bold: true, align: 'c', color: INK });
}
function proSlim(d, v, n) {
  d.rect(0, 0, 595, 52, NAVY); d.rect(0, 52, 595, 4, GOLD);
  d.text(40, 33, `${docTitle(v)} N° ${v.number}`, { size: 12, bold: true, color: WHITE }); d.text(555, 33, `Suite — page ${n}`, { size: 9, align: 'r', color: PALE });
}
function proHead(d, yy, X, exo) {
  const h = { size: 8.5, bold: true, color: WHITE }; d.rect(40, yy, 515, 24, NAVY);
  d.text(54, yy + 16, 'DÉSIGNATION', h); d.text(X.q, yy + 16, 'QTÉ', { ...h, align: 'c' }); d.text(X.p, yy + 16, exo ? 'PRIX UNIT.' : 'PRIX UNIT. HT', { ...h, align: 'r' });
  if (!exo) d.text(X.v, yy + 16, 'TVA', { ...h, align: 'c' }); d.text(X.t, yy + 16, exo ? 'MONTANT' : 'MONTANT HT', { ...h, align: 'r' }); return yy + 24;
}
function proTotal(d, ty, label, amount) {
  d.rrect(335, ty, 220, 62, 8, NAVY);
  d.text(350, ty + 22, label, { size: 8.5, bold: true, color: GOLD });
  d.text(541, ty + 50, amount, { size: 18, bold: true, align: 'r', color: WHITE });
}

// =====================================================================================================
// Modèle « Simple » (épuré) : noir et blanc, filets fins, aucune couleur de fond — idéal pour l'impression
// =====================================================================================================
function simpleTop(d, v) {
  const e = v.entrepreneur, c = v.client, name = fullName(e), lab = roleLabel(v);
  const lw = drawLogo(d, v, 40, 40, 110, 56), lx = lw ? 40 + lw + 14 : 40;
  d.text(lx, 52, name, { size: 13, bold: true, color: INK });
  if (lab) d.text(lx, 66, lab, { size: 8.5, color: GREYT });
  d.text(lx, lab ? 79 : 66, `ICE : ${e.ice}`, { size: 8.5, color: GREYT });
  if (e.identifiantFiscal) d.text(lx, lab ? 92 : 79, `IF : ${e.identifiantFiscal}`, { size: 8.5, color: GREYT });
  d.text(555, 54, docTitle(v), { size: docTitle(v).length > 8 ? 16 : 24, bold: true, align: 'r', color: INK });
  d.text(555, 74, `N° ${v.number}`, { size: 10.5, bold: true, align: 'r', color: INK });
  d.text(555, 88, `Date : ${fmtDate(v.date)}`, { size: 9, align: 'r', color: GREYT });
  if (v.echeance && v.kind !== 'avoir' && v.kind !== 'bl') d.text(555, 101, `Échéance : ${fmtDate(v.echeance)}`, { size: 9, align: 'r', color: GREYT });
  d.line(40, 118, 555, 118, INK, 1.2);
  const col = (x, label, title, lines) => {
    d.text(x, 144, label, { size: 8, bold: true, color: GREYT });
    // 7 lignes maximum par colonne
    partyLines(d, title, lines, 235, 7).forEach(([s, sz, b], i) => d.text(x, 163 + i * 14.5, s, { size: sz, bold: b, color: INK }));
  };
  col(40, 'ÉMETTEUR', name, sellerLines(e));
  if (v.kind === 'chargement') col(315, 'TRANSPORT', `Véhicule : ${v.vehicule || '—'}`, [`Chauffeur : ${v.chauffeur || '—'}`, `Destination : ${v.destination || '—'}`]);
  else col(315, v.kind === 'commande' ? 'CLIENT' : 'FACTURÉ À', c.nom, buyerLines(c));
  return { e, c, name, lab };
}
function simpleFooter(d, e, name, lab = 'Auto-entrepreneur', v = null) {
  d.line(40, 790, 555, 790, GREYL, 0.8);
  if (v) legacyFooterCode(d, e, name, lab, v, GREYT);
  else { d.text(297, 806, footInfo(e, name, lab), { size: 7, align: 'c', color: GREYT }); if (e.adresse) d.text(297, 817, `Adresse : ${oneLine(e.adresse)}`, { size: 7, align: 'c', color: GREYT }); }
}
function simpleSlim(d, v, n) {
  d.text(40, 32, `${docTitle(v)} N° ${v.number}`, { size: 11, bold: true, color: INK }); d.text(555, 32, `Suite — page ${n}`, { size: 9, align: 'r', color: GREYT });
  d.line(40, 42, 555, 42, INK, 1);
}
function simpleHead(d, yy, X, exo) {
  const h = { size: 8.5, bold: true, color: GREYT }; d.line(40, yy, 555, yy, INK, 1); d.line(40, yy + 24, 555, yy + 24, INK, 1);
  d.text(54, yy + 16, 'DÉSIGNATION', h); d.text(X.q, yy + 16, 'QTÉ', { ...h, align: 'c' }); d.text(X.p, yy + 16, exo ? 'PRIX UNIT.' : 'PRIX UNIT. HT', { ...h, align: 'r' });
  if (!exo) d.text(X.v, yy + 16, 'TVA', { ...h, align: 'c' }); d.text(X.t, yy + 16, exo ? 'MONTANT' : 'MONTANT HT', { ...h, align: 'r' }); return yy + 24;
}
function simpleTotal(d, ty, label, amount) {
  d.line(335, ty, 555, ty, INK, 1.2);
  d.text(335, ty + 22, label, { size: 8.5, bold: true, color: GREYT });
  d.text(555, ty + 50, amount, { size: 18, bold: true, align: 'r', color: INK });
}
// Bas de page : lieu et date, puis deux cadres côte à côte « CACHET » et « SIGNATURE »
function simpleSign(d, sy, name, v) {
  d.text(40, sy + 4, `Fait à ${v.city || 'Casablanca'}, le ${fmtDate(v.date)}`, { size: 9.5, color: INK });
  d.box(315, sy + 12, 240, 90, [0.75, 0.75, 0.75], 0.9);   // un seul cadre
  d.stamps(v, 315, 240, sy + 34, sy + 100);
  d.text(435, sy + 28, 'CACHET ET SIGNATURE', { size: 8, bold: true, align: 'c', color: GREYT });
  d.text(435, sy + 94, name, { size: 8.5, bold: true, align: 'c', color: INK });
}
function pageSimple(d, v) {
  const { e, name } = simpleTop(d, v), showP = v.showPeriod === 'oui';
  let yh = 262;
  if (showP) { d.text(40, 262, `Période de facturation : du ${fmtDate(v.periodStart)} au ${fmtDate(v.periodEnd)}`, { size: 9.5, bold: true, color: INK }); yh = 278; }
  const X = { q: 385, p: 460, t: 541 };
  d.line(40, yh, 555, yh, INK, 1); d.line(40, yh + 24, 555, yh + 24, INK, 1);
  const hd = { size: 8.5, bold: true, color: GREYT };
  d.text(54, yh + 16, 'DESCRIPTION', hd); d.text(X.q, yh + 16, 'QUANTITÉ', { ...hd, align: 'c' }); d.text(X.t, yh + 16, 'MONTANT', { ...hd, align: 'r' });
  const lines = d.wrap(v.description, 280, 10), y0 = yh + 46;
  lines.forEach((l, i) => d.text(54, y0 + i * 14, l, { size: 10, color: INK }));
  d.text(X.q, y0, `${String(v.jours).replace('.', ',')} jour(s)`, { size: 10, align: 'c', color: INK });
  d.text(X.t, y0, `${fmtPlain(v.montant)} MAD`, { size: 10, bold: true, align: 'r', color: INK });
  const ly = y0 + lines.length * 14 + 6; d.line(40, ly, 555, ly, GREYL, 0.8);
  const ty = Math.max(ly + 26, yh + 120);
  simpleTotal(d, ty, 'TOTAL À PAYER', `${fmtPlain(v.montant)} MAD`);
  d.text(40, ty + 22, 'Arrêtée la présente facture à la somme de', { size: 8.5, color: GREYT });
  d.wrap((d.show?.lettres === false ? '' : montantEnLettres(v.montant)), 285, 10, true).forEach((l, i) => d.text(40, ty + 40 + i * 14, l, { size: 10, bold: true, italic: true, color: INK }));
  if (v.legal) d.wrap(v.legal, 515, 8).slice(0, 3).forEach((l, i) => d.text(40, ty + 96 + i * 11, l, { size: 8, italic: true, color: GREYT }));
  simpleSign(d, 684, name, v);
  simpleFooter(d, e, name, roleLabel(v), v);
}

// =====================================================================================================
// Modèle « Moderne » : bandeau fin, cartes arrondies teintées, accent turquoise
// =====================================================================================================
function modernTop(d, v) {
  const e = v.entrepreneur, c = v.client, name = fullName(e), lab = roleLabel(v);
  d.rect(0, 0, 595, 8, TEAL); d.rect(0, 8, 595, 2.5, AMBER);
  const lw = drawLogo(d, v, 40, 40, 110, 56), lx = lw ? 40 + lw + 14 : 40;
  d.text(lx, 52, name, { size: 14, bold: true, color: INK });
  if (lab) d.text(lx, 67, lab, { size: 9, color: MUTED });
  d.text(lx, lab ? 80 : 67, `ICE : ${e.ice}`, { size: 9, color: MUTED });
  if (e.identifiantFiscal) d.text(lx, lab ? 92 : 80, `IF : ${e.identifiantFiscal}`, { size: 9, color: MUTED });
  d.text(555, 58, docTitle(v), { size: docTitle(v).length > 8 ? 17 : 27, bold: true, align: 'r', color: TEAL });
  const t = `N° ${v.number}`, pw = tw(t, 10, true) + 24; d.rrect(555 - pw, 68, pw, 21, 10.5, TEAL); d.text(555 - pw / 2, 82.5, t, { size: 10, bold: true, align: 'c', color: WHITE });
  d.text(555, 106, `Date : ${fmtDate(v.date)}`, { size: 9.5, align: 'r', color: GREYT });
  if (v.echeance && v.kind !== 'avoir' && v.kind !== 'bl') d.text(555, 119, `Échéance : ${fmtDate(v.echeance)}`, { size: 9, align: 'r', color: GREYT });

  const card = (label, title, lines) => { const out = []; for (const t2 of d.wrap(title, 212, 11, true)) out.push([t2, 11, true]); for (const l of lines) for (const w of d.wrap(l, 212, 9.5)) out.push([w, 9.5, false]); return { label, out: out.slice(0, 7) }; };
  const A = card('ÉMETTEUR', name, sellerLines(e)), B = card('FACTURÉ À', c.nom, buyerLines(c));
  const h = Math.max(88, 40 + Math.max(A.out.length, B.out.length) * 14.5);
  [[40, A], [315, B]].forEach(([x, K]) => {
    d.rrect(x, 144, 240, h, 9, TEAL_SOFT);
    d.text(x + 14, 163, K.label, { size: 8, bold: true, color: TEAL });
    K.out.forEach(([s, sz, b], i) => d.text(x + 14, 182 + i * 14.5, s, { size: sz, bold: b, color: b ? INK : TXT }));
  });
  return { e, c, name, lab };
}
function modernFooter(d, e, name, lab = 'Auto-entrepreneur', v = null) {
  d.rect(40, 790, 515, 1.2, TEAL);
  if (v) legacyFooterCode(d, e, name, lab, v, MUTED);
  else { d.text(297, 806, footInfo(e, name, lab), { size: 7, align: 'c', color: MUTED }); if (e.adresse) d.text(297, 817, `Adresse : ${oneLine(e.adresse)}`, { size: 7, align: 'c', color: MUTED }); }
}
function modernSlim(d, v, n) {
  d.rect(0, 0, 595, 6, TEAL);
  d.text(40, 32, `${docTitle(v)} N° ${v.number}`, { size: 11, bold: true, color: TEAL }); d.text(555, 32, `Suite — page ${n}`, { size: 9, align: 'r', color: MUTED });
  d.line(40, 42, 555, 42, TEAL_LINE, 1);
}
function modernHead(d, yy, X, exo) {
  const h = { size: 8.5, bold: true, color: TEAL }; d.rrect(40, yy, 515, 24, 7, TEAL_SOFT);
  d.text(54, yy + 16, 'DÉSIGNATION', h); d.text(X.q, yy + 16, 'QTÉ', { ...h, align: 'c' }); d.text(X.p, yy + 16, exo ? 'PRIX UNIT.' : 'PRIX UNIT. HT', { ...h, align: 'r' });
  if (!exo) d.text(X.v, yy + 16, 'TVA', { ...h, align: 'c' }); d.text(X.t, yy + 16, exo ? 'MONTANT' : 'MONTANT HT', { ...h, align: 'r' }); return yy + 24;
}
function modernTotal(d, ty, label, amount) {
  d.rrect(335, ty, 220, 62, 12, TEAL);
  d.text(350, ty + 22, label, { size: 8.5, bold: true, color: AMBER });
  d.text(541, ty + 50, amount, { size: 18, bold: true, align: 'r', color: WHITE });
}
function modernSign(d, sy, name, v) {
  d.text(40, sy + 4, `Fait à ${v.city || 'Casablanca'}, le ${fmtDate(v.date)}`, { size: 9.5, color: TXT });
  d.box(315, sy + 12, 240, 90, [0.75, 0.75, 0.75], 0.9);   // un seul cadre, sans couleur
  d.stamps(v, 315, 240, sy + 34, sy + 100);
  d.text(435, sy + 28, 'CACHET ET SIGNATURE', { size: 8, bold: true, align: 'c', color: GREYT });
  d.text(435, sy + 94, name, { size: 8.5, bold: true, align: 'c', color: INK });
}
function pageModern(d, v) {
  const { e, name } = modernTop(d, v), showP = v.showPeriod === 'oui';
  let yh = 282;
  if (showP) { d.rrect(40, 280, 515, 24, 12, TEAL_SOFT); d.text(54, 296, 'PÉRIODE DE FACTURATION', { size: 8, bold: true, color: TEAL }); d.text(196, 296, `du ${fmtDate(v.periodStart)} au ${fmtDate(v.periodEnd)}`, { size: 9.5, bold: true, color: INK }); yh = 316; }
  const X = { q: 385, p: 460, t: 541 };
  d.rrect(40, yh, 515, 24, 7, TEAL_SOFT);
  const hd = { size: 8.5, bold: true, color: TEAL };
  d.text(54, yh + 16, 'DESCRIPTION', hd); d.text(X.q, yh + 16, 'QUANTITÉ', { ...hd, align: 'c' }); d.text(X.t, yh + 16, 'MONTANT', { ...hd, align: 'r' });
  const lines = d.wrap(v.description, 280, 10), y0 = yh + 46;
  lines.forEach((l, i) => d.text(54, y0 + i * 14, l, { size: 10, color: INK }));
  d.text(X.q, y0, `${String(v.jours).replace('.', ',')} jour(s)`, { size: 10, align: 'c', color: INK });
  d.text(X.t, y0, `${fmtPlain(v.montant)} MAD`, { size: 10, bold: true, align: 'r', color: TEAL });
  const ly = y0 + lines.length * 14 + 6; d.line(40, ly, 555, ly, TEAL_LINE, 1);
  const ty = Math.max(ly + 26, yh + 110);
  modernTotal(d, ty, 'TOTAL À PAYER', `${fmtPlain(v.montant)} MAD`);
  d.text(40, ty + 14, 'Arrêtée la présente facture à la somme de', { size: 8.5, color: MUTED });
  d.wrap((d.show?.lettres === false ? '' : montantEnLettres(v.montant)), 270, 10, true).forEach((l, i) => d.text(40, ty + 32 + i * 14, l, { size: 10, bold: true, italic: true, color: TEAL }));
  if (v.legal) d.wrap(v.legal, 515, 8).slice(0, 3).forEach((l, i) => d.text(40, ty + 92 + i * 11, l, { size: 8, italic: true, color: MUTED }));
  modernSign(d, 684, name, v);
  modernFooter(d, e, name, roleLabel(v), v);
}

// =====================================================================================================
// Modèles « Ardoise », « Émeraude » et « Bordeaux » : chacun se termine par un code-barres (Code 128) du numéro
// de document + un QR Code (n°, date, total TTC, ICE), en bas à gauche du pied de page, avec les mentions légales de l'émetteur à droite.
// =====================================================================================================
const SL = [0.15, 0.18, 0.22], OR = [0.92, 0.43, 0.12], SL_SOFT = [0.95, 0.96, 0.97], SL_LINE = [0.83, 0.85, 0.88], SL_MUTED = [0.42, 0.46, 0.52];
const EM = [0.02, 0.42, 0.30], EM_DARK = [0.01, 0.29, 0.21], EM_SOFT = [0.92, 0.97, 0.94], EM_LINE = [0.76, 0.89, 0.82], MINT = [0.73, 0.93, 0.83], EM_MUTED = [0.33, 0.48, 0.41];
const BX = [0.43, 0.10, 0.19], BX_SOFT = [0.985, 0.965, 0.94], BX_LINE = [0.86, 0.79, 0.72], GD = [0.69, 0.54, 0.29], BX_MUTED = [0.45, 0.40, 0.38];
const BARCOLOR = [0.05, 0.05, 0.05];

// Pied de page commun : code-barres + numéro lisible à gauche, mentions de l'émetteur (alignées à droite) à côté.
const qrDetails = v => [
  `N°: ${v.number || '—'}`,
  `Date: ${v.date || '—'}`,
  `${v.exonere ? "Total" : "TTC"}: ${fmtPlain(v.totalTTC ?? v.montant ?? 0)} MAD`,
  `ICE: ${v.entrepreneur?.ice || '—'}`
];
const qrPayload = v => qrDetails(v).join('\n');
function barFooter(d, e, name, lab, v, codeTextColor, footerTextColor, footerColor) {
  const mode = d.footerCode === 'qr' || d.footerCode === 'none' ? d.footerCode : 'barcode', info = [footInfo(e, name, lab), e.adresse && `Adresse : ${oneLine(e.adresse)}`].filter(Boolean);
  // Bandeau coloré sur toute la largeur ; les mentions légales sont toujours centrées.
  if (footerColor) d.rect(0, 789, 595, 53, footerColor);
  if (mode === 'qr' && v?.number) {
    const ok = d.qr(40, 718, 60, qrPayload(v), { color: BARCOLOR });
    if (ok) qrDetails(v).forEach((line, i) => d.text(108, 738 + i * 9, line, { size: 6.2, color: codeTextColor }));
    else d.text(108, 754, 'QR indisponible — vérifier les données', { size: 6.2, color: codeTextColor });
  } else if (mode === 'barcode' && v?.number) {
    // Le code-barres est lui aussi placé au-dessus du bandeau, comme le QR Code.
    d.barcode(40, 738, 190, 22, v.number, { color: BARCOLOR, size: 7.5, lcolor: codeTextColor });
  }
  const lines = info.flatMap(s => d.wrap(s, 515, 6.8)).slice(0, 4);
  const startY = 819 - Math.max(0, lines.length - 1) * 4.3;
  lines.forEach((line, i) => d.text(297.5, startY + i * 8.6, line, { size: 6.8, align: 'c', color: footerTextColor }));
}
// En-tête de tableau : étiquettes personnalisables (cols = [désignation, quantité, prix unitaire, montant]) ; null = colonne absente
function headLabels(d, yy, X, exo, cols, style) {
  const [a, q, p, t] = cols || ['DÉSIGNATION', 'QTÉ', exo ? 'PRIX UNIT.' : 'PRIX UNIT. HT', exo ? 'MONTANT' : 'MONTANT HT'];
  d.text(54, yy + 16, a, style); d.text(X.q, yy + 16, q, { ...style, align: 'c' });
  if (p && !cols) d.text(X.p, yy + 16, p, { ...style, align: 'r' });
  if (!exo && !cols) d.text(X.v, yy + 16, 'TVA', { ...style, align: 'c' });
  d.text(X.t, yy + 16, t, { ...style, align: 'r' });
}
// Blocs « émetteur » / « facturé à » : lignes [texte, taille, gras] limitées pour ne jamais déborder sur le tableau
function partyLines(d, title, lines, width, max) {
  const out = []; for (const t of d.wrap(title, width, 11, true)) out.push([t, 11, true]);
  for (const l of lines) for (const w of d.wrap(l, width, 9.5)) out.push([w, 9.5, false]);
  return out.slice(0, max);
}
const stdSign = (d, sy, name, v, lineColor) => {
  d.text(40, sy + 4, `Fait à ${v.city || 'Casablanca'}, le ${fmtDate(v.date)}`, { size: 9.5, color: TXT });
  d.box(315, sy + 12, 240, 90, lineColor, 0.9);
  d.stamps(v, 315, 240, sy + 34, sy + 100);
  d.text(435, sy + 28, 'CACHET ET SIGNATURE', { size: 8, bold: true, align: 'c', color: GREYT });
  d.text(435, sy + 94, name, { size: 8.5, bold: true, align: 'c', color: INK });
};

// ---- Ardoise : bande latérale graphite, filet orange, tableau graphite ----
function ardTop(d, v) {
  const e = v.entrepreneur, c = v.client, name = fullName(e), lab = roleLabel(v);
  d.rect(0, 0, 14, 842, SL); d.rect(0, 0, 14, 150, OR);
  const lw = drawLogo(d, v, 40, 38, 110, 56), lx = lw ? 40 + lw + 14 : 40;
  d.text(lx, 50, name, { size: 14, bold: true, color: SL });
  if (lab) d.text(lx, 65, lab, { size: 9, color: SL_MUTED });
  d.text(lx, lab ? 78 : 65, `ICE : ${e.ice}`, { size: 9, color: SL_MUTED });
  if (e.identifiantFiscal) d.text(lx, lab ? 91 : 78, `IF : ${e.identifiantFiscal}`, { size: 9, color: SL_MUTED });
  d.text(555, 56, docTitle(v), { size: docTitle(v).length > 8 ? 17 : 27, bold: true, align: 'r', color: SL });
  d.rect(495, 64, 60, 3.5, OR);
  d.text(555, 86, `N° ${v.number}`, { size: 11, bold: true, align: 'r', color: SL });
  d.text(555, 101, `Date : ${fmtDate(v.date)}`, { size: 9.5, align: 'r', color: SL_MUTED });
  if (v.echeance && v.kind !== 'avoir' && v.kind !== 'bl') d.text(555, 114, `Échéance : ${fmtDate(v.echeance)}`, { size: 9, align: 'r', color: SL_MUTED });
  [[40, 'ÉMETTEUR', name, sellerLines(e)], [315, 'FACTURÉ À', c.nom, buyerLines(c)]].forEach(([x, label, title, lines]) => {
    const out = partyLines(d, title, lines, 225, 8);
    d.rect(x, 140, 3, 20 + out.length * 14.5, OR);
    d.text(x + 14, 152, label, { size: 8, bold: true, color: SL_MUTED });
    out.forEach(([s, sz, b], i) => d.text(x + 14, 169 + i * 14.5, s, { size: sz, bold: b, color: b ? SL : TXT }));
  });
  return { e, c, name, lab };
}
const ardFooter = (d, e, name, lab, v) => { d.rect(0, 789, 595, 2, OR); barFooter(d, e, name, lab, v, SL_MUTED, WHITE, SL); };
function ardSlim(d, v, n) {
  d.rect(0, 0, 14, 842, SL); d.rect(0, 0, 14, 60, OR);
  d.text(40, 32, `${docTitle(v)} N° ${v.number}`, { size: 11, bold: true, color: SL }); d.text(555, 32, `Suite — page ${n}`, { size: 9, align: 'r', color: SL_MUTED });
  d.line(40, 42, 555, 42, OR, 1.5);
}
function ardHead(d, yy, X, exo, cols) {
  d.rect(40, yy, 515, 24, SL); d.rect(40, yy, 4, 24, OR);
  headLabels(d, yy, X, exo, cols, { size: 8.5, bold: true, color: WHITE }); return yy + 24;
}
function ardTotal(d, ty, label, amount) {
  d.rect(335, ty, 220, 62, SL); d.rect(335, ty, 5, 62, OR);
  d.text(352, ty + 22, label, { size: 8.5, bold: true, color: [0.98, 0.62, 0.35] });
  d.text(541, ty + 50, amount, { size: 18, bold: true, align: 'r', color: WHITE });
}

// ---- Émeraude : bandeau vert, cartes à liseré, total encadré ----
function emTop(d, v) {
  const e = v.entrepreneur, c = v.client, name = fullName(e), lab = roleLabel(v);
  d.rect(0, 0, 595, 124, EM); d.rect(0, 124, 595, 4, MINT);
  let nx = 40; const lg = logoFor(v.logoId);
  if (lg) { let h = 56, w = h * lg.w / lg.h; if (w > 110) { w = 110; h = w * lg.h / lg.w; } d.rrect(40, 35, w + 8, 64, 8, WHITE); d.image(44, 39 + (56 - h) / 2, w, h, v.logoId || 'ae'); nx = 40 + w + 8 + 16; }
  d.text(nx, 50, name.toUpperCase(), { size: 14, bold: true, color: WHITE });
  d.text(nx, 66, lab, { size: 9, color: MINT });
  d.text(nx, 80, `ICE : ${e.ice}`, { size: 9, color: MINT });
  if (e.identifiantFiscal) d.text(nx, 93, `IF : ${e.identifiantFiscal}`, { size: 9, color: MINT });
  d.text(555, 54, docTitle(v), { size: docTitle(v).length > 8 ? 17 : 27, bold: true, align: 'r', color: WHITE });
  const t = `N° ${v.number}`, pw = tw(t, 10, true) + 24; d.rrect(555 - pw, 64, pw, 21, 10.5, WHITE); d.text(555 - pw / 2, 78.5, t, { size: 10, bold: true, align: 'c', color: EM_DARK });
  d.text(555, 102, `Date : ${fmtDate(v.date)}`, { size: 9.5, align: 'r', color: MINT });
  if (v.echeance && v.kind !== 'avoir' && v.kind !== 'bl') d.text(555, 115, `Échéance : ${fmtDate(v.echeance)}`, { size: 9, align: 'r', color: MINT });
  const A = partyLines(d, name, sellerLines(e), 212, 7), B = partyLines(d, c.nom, buyerLines(c), 212, 7);
  const h = Math.max(84, 36 + Math.max(A.length, B.length) * 14);
  [[40, 'ÉMETTEUR', A], [315, 'FACTURÉ À', B]].forEach(([x, label, out]) => {
    d.rect(x, 140, 240, h, EM_SOFT); d.rect(x, 140, 4, h, EM);
    d.text(x + 18, 158, label, { size: 8, bold: true, color: EM });
    out.forEach(([s, sz, b], i) => d.text(x + 18, 176 + i * 14, s, { size: sz, bold: b, color: b ? INK : TXT }));
  });
  return { e, c, name, lab };
}
const emFooter = (d, e, name, lab, v) => { d.rect(0, 788, 595, 2.5, EM_DARK); barFooter(d, e, name, lab, v, EM_MUTED, WHITE, EM); };
function emSlim(d, v, n) {
  d.rect(0, 0, 595, 40, EM);
  d.text(40, 26, `${docTitle(v)} N° ${v.number}`, { size: 11, bold: true, color: WHITE }); d.text(555, 26, `Suite — page ${n}`, { size: 9, align: 'r', color: MINT });
}
function emHead(d, yy, X, exo, cols) {
  d.rect(40, yy, 515, 24, EM_SOFT); d.rect(40, yy + 22, 515, 2, EM);
  headLabels(d, yy, X, exo, cols, { size: 8.5, bold: true, color: EM_DARK }); return yy + 24;
}
function emTotal(d, ty, label, amount) {
  d.rect(335, ty, 220, 62, EM_SOFT); d.box(335, ty, 220, 62, EM, 1.5);
  d.text(350, ty + 22, label, { size: 8.5, bold: true, color: EM });
  d.text(541, ty + 50, amount, { size: 18, bold: true, align: 'r', color: EM_DARK });
}

// ---- Bordeaux : titre centré entre deux filets dorés, bandeau crème, tableau bordeaux ----
function bxTop(d, v) {
  const e = v.entrepreneur, c = v.client, name = fullName(e), lab = roleLabel(v);
  d.rect(0, 0, 595, 6, BX); d.rect(0, 6, 595, 1.2, GD);
  const lw = drawLogo(d, v, 40, 35, 110, 50), lx = lw ? 40 + lw + 14 : 40;
  d.text(lx, 44, name, { size: 14, bold: true, color: BX });
  if (lab) d.text(lx, 58, lab, { size: 9, color: BX_MUTED });
  d.text(lx, lab ? 71 : 58, `ICE : ${e.ice}`, { size: 9, color: BX_MUTED });
  if (e.identifiantFiscal) d.text(lx, lab ? 84 : 71, `IF : ${e.identifiantFiscal}`, { size: 9, color: BX_MUTED });
  const title = docTitle(v), size = title.length > 8 ? 18 : 26, w = tw(title, size, true);
  d.text(297.5, 124, title, { size, bold: true, align: 'c', color: BX });
  d.line(40, 118, 297.5 - w / 2 - 14, 118, GD, 1); d.line(297.5 + w / 2 + 14, 118, 555, 118, GD, 1);
  d.rect(40, 136, 515, 24, BX_SOFT);
  d.text(54, 152, `N° ${v.number}`, { size: 10, bold: true, color: BX });
  d.text(297.5, 152, `Date : ${fmtDate(v.date)}`, { size: 9.5, align: 'c', color: BX_MUTED });
  if (v.echeance && v.kind !== 'avoir' && v.kind !== 'bl') d.text(541, 152, `Échéance : ${fmtDate(v.echeance)}`, { size: 9.5, align: 'r', color: BX_MUTED });
  [[40, 'ÉMETTEUR', name, sellerLines(e)], [315, 'FACTURÉ À', c.nom, buyerLines(c)]].forEach(([x, label, title2, lines]) => {
    const out = partyLines(d, title2, lines, 235, 6);
    d.text(x, 180, label, { size: 8, bold: true, color: BX }); d.line(x, 185, x + 240, 185, GD, 1);
    out.forEach(([s, sz, b], i) => d.text(x, 200 + i * 13.5, s, { size: sz, bold: b, color: b ? INK : TXT }));
  });
  return { e, c, name, lab };
}
const bxFooter = (d, e, name, lab, v) => { d.rect(0, 789, 595, 2, GD); barFooter(d, e, name, lab, v, BX_MUTED, WHITE, BX); };
function bxSlim(d, v, n) {
  d.rect(0, 0, 595, 5, BX); d.rect(0, 5, 595, 1, GD);
  d.text(40, 32, `${docTitle(v)} N° ${v.number}`, { size: 11, bold: true, color: BX }); d.text(555, 32, `Suite — page ${n}`, { size: 9, align: 'r', color: BX_MUTED });
  d.line(40, 42, 555, 42, GD, 1);
}
function bxHead(d, yy, X, exo, cols) {
  d.rect(40, yy, 515, 24, BX); d.rect(40, yy + 24, 515, 1.5, GD);
  headLabels(d, yy, X, exo, cols, { size: 8.5, bold: true, color: WHITE }); return yy + 24;
}
function bxTotal(d, ty, label, amount) {
  d.rect(335, ty, 220, 62, BX_SOFT); d.line(335, ty, 555, ty, BX, 2); d.line(335, ty + 62, 555, ty + 62, BX, 2);
  d.text(350, ty + 22, label, { size: 8.5, bold: true, color: BX });
  d.text(541, ty + 50, amount, { size: 18, bold: true, align: 'r', color: BX });
}

// Page « facture simple » (description / quantité / montant) commune aux trois nouveaux modèles
const PL = [0.30, 0.16, 0.45], PL_SOFT = [0.97, 0.95, 0.985], PL_LINE = [0.84, 0.79, 0.90], PL_MUTED = [0.42, 0.38, 0.46];
// ---- Prune : titre centré entre deux filets dorés, bandeau crème, tableau bordeaux ----
function plTop(d, v) {
  const e = v.entrepreneur, c = v.client, name = fullName(e), lab = roleLabel(v);
  d.rect(0, 0, 595, 6, PL); d.rect(0, 6, 595, 1.2, GD);
  const lw = drawLogo(d, v, 40, 35, 110, 50), lx = lw ? 40 + lw + 14 : 40;
  d.text(lx, 44, name, { size: 14, bold: true, color: PL });
  if (lab) d.text(lx, 58, lab, { size: 9, color: PL_MUTED });
  d.text(lx, lab ? 71 : 58, `ICE : ${e.ice}`, { size: 9, color: PL_MUTED });
  if (e.identifiantFiscal) d.text(lx, lab ? 84 : 71, `IF : ${e.identifiantFiscal}`, { size: 9, color: PL_MUTED });
  const title = docTitle(v), size = title.length > 8 ? 18 : 26, w = tw(title, size, true);
  d.text(297.5, 124, title, { size, bold: true, align: 'c', color: PL });
  d.line(40, 118, 297.5 - w / 2 - 14, 118, GD, 1); d.line(297.5 + w / 2 + 14, 118, 555, 118, GD, 1);
  d.rect(40, 136, 515, 24, PL_SOFT);
  d.text(54, 152, `N° ${v.number}`, { size: 10, bold: true, color: PL });
  d.text(297.5, 152, `Date : ${fmtDate(v.date)}`, { size: 9.5, align: 'c', color: PL_MUTED });
  if (v.echeance && v.kind !== 'avoir' && v.kind !== 'bl') d.text(541, 152, `Échéance : ${fmtDate(v.echeance)}`, { size: 9.5, align: 'r', color: PL_MUTED });
  [[40, 'ÉMETTEUR', name, sellerLines(e)], [315, 'FACTURÉ À', c.nom, buyerLines(c)]].forEach(([x, label, title2, lines]) => {
    const out = partyLines(d, title2, lines, 235, 6);
    d.text(x, 180, label, { size: 8, bold: true, color: PL }); d.line(x, 185, x + 240, 185, GD, 1);
    out.forEach(([s, sz, b], i) => d.text(x, 200 + i * 13.5, s, { size: sz, bold: b, color: b ? INK : TXT }));
  });
  return { e, c, name, lab };
}
const plFooter = (d, e, name, lab, v) => { d.rect(0, 789, 595, 2, GD); barFooter(d, e, name, lab, v, PL_MUTED, WHITE, PL); };
function plSlim(d, v, n) {
  d.rect(0, 0, 595, 5, PL); d.rect(0, 5, 595, 1, GD);
  d.text(40, 32, `${docTitle(v)} N° ${v.number}`, { size: 11, bold: true, color: PL }); d.text(555, 32, `Suite — page ${n}`, { size: 9, align: 'r', color: PL_MUTED });
  d.line(40, 42, 555, 42, GD, 1);
}
function plHead(d, yy, X, exo, cols) {
  d.rect(40, yy, 515, 24, PL); d.rect(40, yy + 24, 515, 1.5, GD);
  headLabels(d, yy, X, exo, cols, { size: 8.5, bold: true, color: WHITE }); return yy + 24;
}
function plTotal(d, ty, label, amount) {
  d.rect(335, ty, 220, 62, PL_SOFT); d.line(335, ty, 555, ty, PL, 2); d.line(335, ty + 62, 555, ty + 62, PL, 2);
  d.text(350, ty + 22, label, { size: 8.5, bold: true, color: PL });
  d.text(541, ty + 50, amount, { size: 18, bold: true, align: 'r', color: PL });
}

// Page « facture simple » (description / quantité / montant) commune aux trois nouveaux modèles

// ---- Tuiles : rangée de 4 tuiles d'information, parties numérotées, tableau en pastille ----
const TU = [0.17, 0.17, 0.19], TC = [0.80, 0.36, 0.22], TU_SOFT = [0.965, 0.955, 0.945], TU_LINE = [0.88, 0.86, 0.83], TU_MUTED = [0.45, 0.43, 0.41];
function tuTop(d, v) {
  const e = v.entrepreneur, c = v.client, name = fullName(e), lab = roleLabel(v);
  d.rect(0, 0, 595, 5, TC);
  const lw = drawLogo(d, v, 40, 33, 110, 50), lx = lw ? 40 + lw + 14 : 40;
  d.text(lx, 48, name, { size: 15, bold: true, color: TU });
  d.text(lx, 64, [lab, `ICE : ${e.ice}`].filter(Boolean).join('  ·  '), { size: 9, color: TU_MUTED });
  if (e.identifiantFiscal) d.text(lx, 77, `IF : ${e.identifiantFiscal}`, { size: 9, color: TU_MUTED });
  const tiles = [['DOCUMENT', docTitle(v)], ['NUMÉRO', String(v.number)], ['DATE', fmtDate(v.date)], ['ÉCHÉANCE', v.echeance && v.kind !== 'avoir' && v.kind !== 'bl' ? fmtDate(v.echeance) : '—']];
  tiles.forEach(([l, val], i) => { const x = 40 + i * 130; d.rrect(x, 100, 125, 46, 7, TU_SOFT); d.rect(x + 10, 110, 14, 2.5, TC); d.text(x + 10, 126, l, { size: 7.5, bold: true, color: TU_MUTED }); d.text(x + 10, 139, val, { size: val.length > 14 ? 8.5 : 11, bold: true, color: TU }); });
  [[40, '01', 'ÉMETTEUR', name, sellerLines(e)], [315, '02', 'FACTURÉ À', c.nom, buyerLines(c)]].forEach(([x, nb, label, title, lines]) => {
    d.text(x, 176, nb, { size: 11, bold: true, color: TC }); d.text(x + 22, 176, label, { size: 8.5, bold: true, color: TU_MUTED });
    d.line(x, 183, x + 240, 183, TU_LINE, 1);
    partyLines(d, title, lines, 235, 6).forEach(([s, sz, b], i) => d.text(x, 200 + i * 14.5, s, { size: sz, bold: b, color: b ? TU : TXT }));
  });
  return { e, c, name, lab };
}
const tuFooter = (d, e, name, lab, v) => { d.rect(0, 788, 595, 2.5, TC); barFooter(d, e, name, lab, v, TU_MUTED, WHITE, TU); };
function tuSlim(d, v, n) {
  d.rect(0, 0, 595, 5, TC);
  d.text(40, 32, `${docTitle(v)} N° ${v.number}`, { size: 11, bold: true, color: TU }); d.text(555, 32, `Suite — page ${n}`, { size: 9, align: 'r', color: TU_MUTED });
  d.line(40, 42, 555, 42, TU_LINE, 1);
}
function tuHead(d, yy, X, exo, cols) {
  d.rrect(40, yy, 515, 24, 12, TU);
  headLabels(d, yy, X, exo, cols, { size: 8.5, bold: true, color: WHITE }); return yy + 24;
}
function tuTotal(d, ty, label, amount) {
  d.line(335, ty, 555, ty, TU, 2);
  d.text(335, ty + 20, label, { size: 8.5, bold: true, color: TC });
  d.text(555, ty + 48, amount, { size: 21, bold: true, align: 'r', color: TU });
  d.rect(335, ty + 58, 220, 4, TC);
}

const themedPage = key => (d, v) => {
  const T = THEMES[key], { e, name, lab } = T.top(d, v), showP = v.showPeriod === 'oui';
  T.footer(d, e, name, lab, v);
  let yh = 286;
  if (showP) { d.text(40, 290, `Période de facturation : du ${fmtDate(v.periodStart)} au ${fmtDate(v.periodEnd)}`, { size: 9.5, bold: true, color: T.accent }); yh = 304; }
  const X = { q: 385, p: 460, t: 541 };
  T.head(d, yh, X, true, ['DESCRIPTION', 'QUANTITÉ', null, 'MONTANT']);
  const lines = d.wrap(v.description, 280, 10), y0 = yh + 46;
  lines.forEach((l, i) => d.text(54, y0 + i * 14, l, { size: 10, color: INK }));
  d.text(X.q, y0, `${String(v.jours).replace('.', ',')} jour(s)`, { size: 10, align: 'c', color: INK });
  d.text(X.t, y0, `${fmtPlain(v.montant)} MAD`, { size: 10, bold: true, align: 'r', color: T.accent });
  const ly = y0 + lines.length * 14 + 6; d.line(40, ly, 555, ly, T.rule, 0.8);
  const ty = Math.max(ly + 26, yh + 110);
  T.total(d, ty, 'TOTAL À PAYER', `${fmtPlain(v.montant)} MAD`);
  d.text(40, ty + 14, 'Arrêtée la présente facture à la somme de', { size: 8.5, color: T.label });
  d.wrap((d.show?.lettres === false ? '' : montantEnLettres(v.montant)), 270, 10, true).forEach((l, i) => d.text(40, ty + 32 + i * 14, l, { size: 10, bold: true, italic: true, color: T.accent }));
  if (v.legal) d.wrap(v.legal, 515, 8).slice(0, 3).forEach((l, i) => d.text(40, ty + 92 + i * 11, l, { size: 8, italic: true, color: T.label }));
  T.sign(d, 684, name, v);
};

// =====================================================================================================
// Facture commerciale / avoir (articles, TVA, HT/TTC) : même mise en page, 3 habillages selon le modèle choisi
// =====================================================================================================
// « Sobre Pro » : mise en page de « Simple », rehaussée de gris uniquement (bandeau fin, en-tête et total grisés).
const SB_DARK = [0.2, 0.22, 0.25], SB_SOFT = [0.93, 0.935, 0.945];
const sobreTop = (d, v) => { const r = simpleTop(d, v); d.rect(0, 0, 595, 7, SB_DARK); return r; };
const sobreHead = (d, yy, ...rest) => { d.rect(40, yy, 515, 24, SB_SOFT); return simpleHead(d, yy, ...rest); };
function sobreTotal(d, ty, label, amount) {
  d.rrect(335, ty, 220, 62, 5, SB_SOFT); d.rect(335, ty, 220, 2.5, SB_DARK);
  d.text(347, ty + 22, label, { size: 8.5, bold: true, color: SB_DARK });
  d.text(543, ty + 49, amount, { size: 18, bold: true, align: 'r', color: INK });
}
// « Azur » : même mise en page aérée, avec un seul bleu (filets et total) et des fonds très clairs.
const AZ = [0.11, 0.38, 0.66], AZ_SOFT = [0.91, 0.945, 0.98];
const azurTop = (d, v) => { const r = simpleTop(d, v); d.rect(0, 0, 595, 7, AZ); d.rect(40, 116.5, 515, 2.5, AZ); return r; };
const azurHead = (d, yy, ...rest) => { d.rect(40, yy, 515, 24, AZ_SOFT); return simpleHead(d, yy, ...rest); };
function azurTotal(d, ty, label, amount) {
  d.rrect(335, ty, 220, 62, 6, AZ_SOFT); d.rect(335, ty, 220, 3, AZ);
  d.text(347, ty + 22, label, { size: 8.5, bold: true, color: AZ });
  d.text(543, ty + 49, amount, { size: 18, bold: true, align: 'r', color: AZ });
}
const THEMES = {
  azur:   { accent: AZ, alt: [0.97, 0.98, 0.995], rule: GREYL, top: azurTop, footer: simpleFooter, slim: simpleSlim, head: azurHead, total: azurTotal, sign: simpleSign, label: GREYT },
  sobre:  { accent: SB_DARK, alt: [0.975, 0.976, 0.98], rule: GREYL, top: sobreTop, footer: simpleFooter, slim: simpleSlim, head: sobreHead, total: sobreTotal, sign: simpleSign, label: GREYT },
  pro:    { accent: NAVY, alt: [0.965, 0.975, 0.99], rule: [0.88, 0.9, 0.94], top: proTop, footer: proFooter, slim: proSlim, head: proHead, total: proTotal, sign: proSign, label: MUTED },
  modern: { accent: TEAL, alt: [0.955, 0.98, 0.98], rule: TEAL_LINE, top: modernTop, footer: modernFooter, slim: modernSlim, head: modernHead, total: modernTotal, sign: modernSign, label: MUTED },
  simple: { accent: INK, alt: null, rule: GREYL, top: simpleTop, footer: simpleFooter, slim: simpleSlim, head: simpleHead, total: simpleTotal, sign: simpleSign, label: GREYT },
  ardoise:  { accent: SL, alt: SL_SOFT, rule: SL_LINE, top: ardTop, footer: ardFooter, slim: ardSlim, head: ardHead, total: ardTotal, sign: (d, sy, n, v) => stdSign(d, sy, n, v, SL_LINE), label: SL_MUTED },
  emeraude: { accent: EM_DARK, alt: EM_SOFT, rule: EM_LINE, top: emTop, footer: emFooter, slim: emSlim, head: emHead, total: emTotal, sign: (d, sy, n, v) => stdSign(d, sy, n, v, EM_LINE), label: EM_MUTED },
  prune: { accent: PL, alt: PL_SOFT, rule: PL_LINE, top: plTop, footer: plFooter, slim: plSlim, head: plHead, total: plTotal, sign: (d, sy, n, v) => stdSign(d, sy, n, v, PL_LINE), label: PL_MUTED },
  tuiles: { accent: TU, alt: TU_SOFT, rule: TU_LINE, top: tuTop, footer: tuFooter, slim: tuSlim, head: tuHead, total: tuTotal, sign: (d, sy, n, v) => stdSign(d, sy, n, v, TU_LINE), label: TU_MUTED },
  bordeaux: { accent: BX, alt: BX_SOFT, rule: BX_LINE, top: bxTop, footer: bxFooter, slim: bxSlim, head: bxHead, total: bxTotal, sign: (d, sy, n, v) => stdSign(d, sy, n, v, BX_LINE), label: BX_MUTED },
};
const themeOf = m => THEMES[m] || THEMES.pro;   // « classique » (et tout modèle inconnu) → Pro

function pageCommerciale(d, v) {
  const T = themeOf(v.model), Z = getZones(), head = Z.entete ? { ...v, entrepreneur: filterEmitter(v.entrepreneur, Z.entete), ...(Z.entete.includes('logo') ? {} : { logoId: 'none' }) } : v;
  d.hideEmpty = !!Z.entete;
  const { c, ...top } = T.top(d, head), exo = !!v.exonere;
  d.hideEmpty = false;
  const e = Z.pied ? filterEmitter(v.entrepreneur, Z.pied) : v.entrepreneur, name = Z.pied && !Z.pied.includes('nom') ? '' : top.name, lab = Z.pied && !Z.pied.includes('nom') ? '' : top.lab;
  T.footer(d, e, name, lab, v);
  const X = exo ? { q: 345, p: 450, t: 541 } : { q: 305, p: 392, v: 428, t: 541 }; let n = 1, y;
  const more = () => { d.add(); n++; T.slim(d, v, n); T.footer(d, e, name, lab, v); };
  if (v.kind === 'avoir') d.text(40, 280, `Avoir relatif à la facture N° ${v.avoirDeNumero} du ${fmtDate(v.avoirDeDate)}`, { size: 9.5, bold: true, color: T.accent });
  if (v.kind === 'devis') d.text(40, 280, `Devis valable jusqu’au : ${v.validUntil ? fmtDate(v.validUntil) : 'non précisé'}`, { size: 9.5, bold: true, color: T.accent });
  if (v.kind === 'acompte') d.text(40, 280, `Acompte de ${Number(v.depositPercent || 0).toFixed(2)} % sur le devis N° ${v.devisNumero || ''}`, { size: 9.5, bold: true, color: T.accent });
  if (v.kind === 'commande') d.text(40, 280, `Commande issue du devis N° ${v.quoteNumber || '—'} · État : ${({confirmee:'Confirmée',preparation:'En préparation',livree:'Livrée',annulee:'Annulée'})[v.status] || v.status || '—'}`, { size: 9.5, bold: true, color: T.accent });
  if (v.sourceBLNumbers?.length) {
    // Afficher chaque numéro de BL une seule fois, même si les métadonnées historiques contiennent un doublon.
    const uniqueBLNumbers = [...new Map(v.sourceBLNumbers.map(n => [String(n || '').trim().toUpperCase(), String(n || '').trim()])).values()].filter(Boolean);
    const refs = d.wrap(`Facture regroupant les bons de livraison : ${uniqueBLNumbers.join(', ')}`, 515, 8.5);
    refs.forEach((line, i) => d.text(40, 280 + i * 12, line, { size: 8.5, bold: true, color: T.accent }));
    y = T.head(d, 290 + refs.length * 12, X, exo);
  } else y = T.head(d, 290, X, exo);
  v.lines.forEach((l, i) => {
    const ls = d.wrap(l.offert && !String(l.designation).toUpperCase().includes('(OFFERT)') ? `${l.designation} (OFFERT)` : l.designation, exo ? 240 : 215, 9.5), h = ls.length * 13 + 10;
    if (y + h > 740) { more(); y = T.head(d, 76, X, exo); }
    if (i % 2 && T.alt) d.rect(40, y, 515, h, T.alt);
    ls.forEach((t, k) => d.text(54, y + 15 + k * 13, t, { size: 9.5, color: TXT }));
    d.text(X.q, y + 15, `${String(l.quantite).replace('.', ',')}${l.unite || CTX.units?.[l.articleId] ? ' ' + (l.unite || CTX.units[l.articleId]) : ''}`, { size: 9.5, align: 'c', color: TXT });
    const disc = v.commercialDiscount?.amount > 0; // avec réduction : la ligne reste au prix d'origine, la réduction apparaît à part
    d.text(X.p, y + 15, fmtPlain(disc ? l.prixHT : (l.prixHTNet ?? l.prixHT)), { size: 9.5, align: 'r', color: TXT });
    if (!exo) d.text(X.v, y + 15, `${l.tva}%`, { size: 9.5, align: 'c', color: TXT });
    d.text(X.t, y + 15, fmtPlain(disc ? (l.grossHT ?? Math.round(Number(l.quantite) * Number(l.prixHT) * 100) / 100) : l.totalHT), { size: 9.5, bold: true, align: 'r', color: T.accent });
    y += h; d.line(40, y, 555, y, T.rule, 0.6);
  });
  const H = 22 + (exo ? 1 : Math.max(1, (v.tva || []).length)) * 14 + 8 + 62 + (v.commercialDiscount?.amount > 0 ? 28 : 0) + (v.acompteDocs?.length ? 60 : 0);
  if (y + H + 150 > 786) { more(); y = 76; }
  let ty = y + 24;
  if (v.commercialDiscount?.amount > 0) {
    const cd = v.commercialDiscount, lab = String(cd.label || 'remise').toLowerCase(), Lab = lab.charAt(0).toUpperCase() + lab.slice(1), pct = cd.type === 'percent' ? ` (${String(cd.value).replace('.', ',')}%)` : '';
    d.text(335, ty, `Total HT avant ${lab}`, { size: 8.8, color: TXT }); d.text(555, ty, `${fmtPlain(v.grossHT ?? (v.totalHT + cd.amount))} MAD`, { size: 8.8, align: 'r', color: TXT });
    ty += 14; d.text(335, ty, `${Lab} ${lab === 'rabais' ? 'commercial' : 'commerciale'}${pct}`, { size: 8.8, color: TXT }); d.text(555, ty, `- ${fmtPlain(cd.amount)} MAD`, { size: 8.8, align: 'r', color: TXT });
    ty += 14; d.text(335, ty, `Total HT après ${lab}`, { size: 9.5, bold: true, color: TXT }); d.text(555, ty, `${fmtPlain(v.totalHT)} MAD`, { size: 9.5, bold: true, align: 'r', color: TXT });
  } else {
    d.text(335, ty, exo ? 'Total (HT = TTC)' : 'Total HT', { size: 9.5, color: TXT }); d.text(555, ty, `${fmtPlain(v.totalHT)} MAD`, { size: 9.5, bold: true, align: 'r', color: TXT });
  }
  if (exo) { ty += 14; d.text(335, ty, v.entrepreneur?.typeEntreprise === 'auto-entrepreneur' ? 'TVA non applicable — régime auto-entrepreneur' : 'TVA : exonération (selon régime applicable)', { size: 8.5, italic: true, color: T.label }); }
  else v.tva.forEach(t => { ty += 14; d.text(335, ty, `TVA ${t.rate}% (base ${fmtPlain(t.base)})`, { size: 9.5, color: TXT }); d.text(555, ty, `${fmtPlain(t.amount)} MAD`, { size: 9.5, align: 'r', color: TXT }); });
  ty += 10; T.total(d, ty, v.kind === 'avoir' ? "TOTAL DE L'AVOIR" : v.kind === 'devis' ? 'TOTAL DU DEVIS' : v.kind === 'acompte' ? 'TOTAL DE L’ACOMPTE' : v.kind === 'commande' ? 'TOTAL DU BON DE COMMANDE' : (exo ? 'TOTAL À PAYER' : 'TOTAL TTC'), `${fmtPlain(v.totalTTC)} MAD`);
  if (v.acompteDocs?.length) {
    const dep = v.acompteDocs.reduce((s, a) => s + Number(a.montant || 0), 0), net = Math.max(0, Number(v.totalTTC) - dep);
    ty += 62 + 20;   // sous le cadre du total (hauteur 62), jamais dessus
    d.text(335, ty, 'Acomptes déjà facturés', { size: 9.5, color: TXT }); d.text(555, ty, `- ${fmtPlain(dep)} MAD`, { size: 9.5, bold: true, align: 'r', color: TXT });
    ty += 10; d.line(335, ty, 555, ty, T.accent, 1);
    ty += 18; d.text(335, ty, 'NET À PAYER', { size: 10.5, bold: true, color: T.accent }); d.text(555, ty, `${fmtPlain(net)} MAD`, { size: 12, bold: true, align: 'r', color: T.accent });
  }
  let ly = y + 24; d.text(40, ly, v.kind === 'avoir' ? 'Arrêté le présent avoir à la somme de' : v.kind === 'devis' ? 'Arrêté le présent devis à la somme de' : v.kind === 'acompte' ? 'Arrêtée la présente facture d’acompte à la somme de' : v.kind === 'commande' ? 'Arrêté le présent bon de commande à la somme de' : 'Arrêtée la présente facture à la somme de', { size: 8.5, color: T.label });
  const wl = d.wrap((d.show?.lettres === false ? '' : montantEnLettres(v.totalTTC)), 270, 10, true); wl.forEach((t, k) => d.text(40, ly + 16 + k * 14, t, { size: 10, bold: true, italic: true, color: T.accent })); ly += 16 + wl.length * 14;
  if (v.conditions) { ly += 14; d.text(40, ly, v.kind === 'avoir' ? 'Motif' : v.kind === 'devis' ? 'Conditions du devis' : v.kind === 'commande' ? 'Conditions de la commande' : 'Conditions de paiement', { size: 8.5, bold: true, color: T.label }); const cl = d.wrap(v.conditions, 270, 9.5); cl.forEach((t, k) => d.text(40, ly + 14 + k * 13, t, { size: 9.5, color: TXT })); ly += 14 + cl.length * 13; }
  if (v.escompteFinancier?.taux > 0 && v.escompteFinancier?.jusquau) { ly += 14; const txt = `Escompte de règlement de ${Number(v.escompteFinancier.taux).toFixed(2)} % accordé uniquement en cas de règlement intégral avant le ${fmtDate(v.escompteFinancier.jusquau)}.`; d.wrap(txt, 270, 8.5).forEach((t, k) => d.text(40, ly + k * 12, t, { size: 8.5, italic: true, color: T.accent })); ly += 12; }
  if (v.legal) { ly += 16; d.wrap(v.legal, 270, 8).forEach((t, k) => d.text(40, ly + k * 11, t, { size: 8, italic: true, color: T.label })); ly += 11; }
  T.sign(d, 684, name, v);
}

// ---- Bon de livraison : articles et quantités (sans prix), cadres « Livré par » / « Reçu par » ----
// Modèle choisi sur cet appareil (vide : on garde celui enregistré dans le document).
const chosenModel = () => { try { return localStorage.getItem('fp_modele'); } catch { return null; } };

function pageBL(d, v) {
  const T = themeOf(v.model), { e, c, name, lab } = T.top(d, v); T.footer(d, e, name, lab, v);
  let n = 1, y; const more = () => { d.add(); n++; T.slim(d, v, n); T.footer(d, e, name, lab, v); };
  const valued = false, QX = 541; // le BL imprimé ne montre jamais de prix : seulement DÉSIGNATION et QUANTITÉ
  const head = yy => { const h = { size: 8.5, bold: true, color: WHITE }; d.rect(40, yy, 515, 24, T.accent); d.text(54, yy + 16, 'DÉSIGNATION', h); d.text(QX, yy + 16, 'QUANTITÉ', { ...h, align: 'r' }); if (valued) { d.text(450, yy + 16, 'PRIX UNIT. HT', { ...h, align: 'r' }); d.text(541, yy + 16, 'MONTANT', { ...h, align: 'r' }); } return yy + 24; };
  y = head(290);
  v.lines.forEach((l, i) => {
    const ls = d.wrap(l.designation, valued ? 250 : 380, 9.5), h = ls.length * 13 + 10;
    if (y + h > 700) { more(); y = head(76); }
    if (i % 2) d.rect(40, y, 515, h, T.alt);
    ls.forEach((t, k) => d.text(54, y + 15 + k * 13, t, { size: 9.5, color: TXT }));
    d.text(QX, y + 15, `${String(l.quantite).replace('.', ',')}${l.unite ? ' ' + l.unite : ''}`, { size: 9.5, bold: true, align: 'r', color: T.accent });
    if (valued) { d.text(450, y + 15, fmtPlain(l.prix), { size: 9.5, align: 'r', color: TXT }); d.text(541, y + 15, fmtPlain(Number(l.quantite) * Number(l.prix)), { size: 9.5, bold: true, align: 'r', color: T.accent }); }
    y += h; d.line(40, y, 555, y, [0.88, 0.9, 0.94], 0.6);
  });
  if (v.observations) { const ol = d.wrap(v.observations, 515, 9.5); y += 22; d.text(40, y, 'Observations', { size: 8.5, bold: true, color: MUTED }); ol.forEach((t, k) => d.text(40, y + 14 + k * 13, t, { size: 9.5, color: TXT })); y += 14 + ol.length * 13; }
  if (y + 150 > 786) { more(); y = 76; }
  const sy = y + 40;
  d.text(40, sy, `Fait à ${v.city || 'Casablanca'}, le ${fmtDate(v.date)}`, { size: 9.5, color: TXT });
  d.box(40, sy + 16, 240, 90, [0.85, 0.85, 0.85]); d.stamps(v, 40, 240, sy + 40, sy + 90); d.text(160, sy + 34, 'Livré par', { size: 8.5, align: 'c', color: MUTED }); d.text(160, sy + 96, name, { size: 9.5, bold: true, align: 'c', color: T.accent });
  d.box(315, sy + 16, 240, 90, [0.85, 0.85, 0.85]); d.text(435, sy + 34, 'Reçu par (nom, date, cachet et signature)', { size: 8.5, align: 'c', color: MUTED });
}

// Bon de chargement : marchandises chargées dans un véhicule (sans prix, sans effet sur le stock).
function pageChargement(d, v) {
  const { e, name, lab } = proTop(d, v); proFooter(d, e, name, lab, v);
  let n = 1, y; const more = () => { d.add(); n++; proSlim(d, v, n); proFooter(d, e, name, lab, v); };
  const head = yy => { const h = { size: 8.5, bold: true, color: WHITE }; d.rect(40, yy, 515, 24, NAVY); d.text(54, yy + 16, 'DÉSIGNATION', h); d.text(541, yy + 16, 'QUANTITÉ CHARGÉE', { ...h, align: 'r' }); return yy + 24; };
  y = head(290);
  v.lines.forEach((l, i) => {
    const ls = d.wrap(l.designation, 380, 9.5), h = ls.length * 13 + 10;
    if (y + h > 700) { more(); y = head(76); }
    if (i % 2) d.rect(40, y, 515, h, [0.965, 0.975, 0.99]);
    ls.forEach((t, k) => d.text(54, y + 15 + k * 13, t, { size: 9.5, color: TXT }));
    d.text(541, y + 15, `${String(l.quantite).replace('.', ',')}${l.unite ? ' ' + l.unite : ''}`, { size: 9.5, bold: true, align: 'r', color: NAVY });
    y += h; d.line(40, y, 555, y, [0.88, 0.9, 0.94], 0.6);
  });
  y += 18; d.text(555, y, `${v.lines.length} article(s) chargé(s)`, { size: 9, bold: true, align: 'r', color: MUTED });
  if (v.observations) { const ol = d.wrap(v.observations, 515, 9.5); y += 18; d.text(40, y, 'Observations', { size: 8.5, bold: true, color: MUTED }); ol.forEach((t, k) => d.text(40, y + 14 + k * 13, t, { size: 9.5, color: TXT })); y += 14 + ol.length * 13; }
  if (y + 150 > 786) { more(); y = 76; }
  const sy = y + 40;
  d.text(40, sy, `Fait à ${v.city || 'Casablanca'}, le ${fmtDate(v.date)}`, { size: 9.5, color: TXT });
  d.box(40, sy + 16, 240, 90, [0.85, 0.85, 0.85]); d.stamps(v, 40, 240, sy + 40, sy + 90); d.text(160, sy + 34, 'Chargé par (magasinier)', { size: 8.5, align: 'c', color: MUTED }); d.text(160, sy + 96, name, { size: 9.5, bold: true, align: 'c', color: NAVY });
  d.box(315, sy + 16, 240, 90, [0.85, 0.85, 0.85]); d.text(435, sy + 34, 'Chauffeur (nom, date et signature)', { size: 8.5, align: 'c', color: MUTED });
}

// Bon de retour : marchandises rendues par le client.
function pageRetour(d, v) {
  const { e, name, lab } = proTop(d, v); proFooter(d, e, name, lab, v);
  let n = 1, y; const more = () => { d.add(); n++; proSlim(d, v, n); proFooter(d, e, name, lab, v); };
  d.text(40, 262, `Document d'origine : ${v.refDoc || '—'}`, { size: 9.5, color: TXT }); d.text(40, 277, `Motif : ${v.motif || '—'}`, { size: 9.5, color: TXT });
  const priced = v.lines.some(l => Number(l.prix) > 0);
  const head = yy => { const h = { size: 8.5, bold: true, color: WHITE }; d.rect(40, yy, 515, 24, NAVY); d.text(54, yy + 16, 'DÉSIGNATION', h); d.text(priced ? 330 : 440, yy + 16, 'QTÉ RENDUE', { ...h, align: 'r' }); d.text(priced ? 410 : 541, yy + 16, 'EN STOCK', { ...h, align: 'r' }); if (priced) { d.text(541, yy + 16, 'MONTANT HT', { ...h, align: 'r' }); } return yy + 24; };
  y = head(292);
  v.lines.forEach((l, i) => {
    const ls = d.wrap(l.designation, priced ? 230 : 330, 9.5), h = ls.length * 13 + 10;
    if (y + h > 700) { more(); y = head(76); }
    if (i % 2) d.rect(40, y, 515, h, [0.965, 0.975, 0.99]);
    ls.forEach((t, k) => d.text(54, y + 15 + k * 13, t, { size: 9.5, color: TXT }));
    d.text(priced ? 330 : 440, y + 15, `${String(l.quantite).replace('.', ',')}${l.unite ? ' ' + l.unite : ''}`, { size: 9.5, bold: true, align: 'r', color: NAVY });
    d.text(priced ? 410 : 541, y + 15, l.restock && l.articleId ? 'Remis' : 'Non remis', { size: 9, align: 'r', color: TXT });
    if (priced) d.text(541, y + 15, fmtPlain(Number(l.quantite) * Number(l.prix || 0)), { size: 9.5, bold: true, align: 'r', color: NAVY });
    y += h; d.line(40, y, 555, y, [0.88, 0.9, 0.94], 0.6);
  });
  const tot = Math.round(v.lines.reduce((s, l) => s + Number(l.quantite) * Number(l.prix || 0), 0) * 100) / 100;
  if (priced) { y += 20; d.rect(335, y - 14, 220, 24, [0.93, 0.95, 0.98]); d.text(345, y + 2, 'VALEUR RETOURNÉE HT', { size: 9, bold: true, color: NAVY }); d.text(547, y + 2, `${fmtPlain(tot)} MAD`, { size: 10, bold: true, align: 'r', color: NAVY }); }
  if (v.observations) { const ol = d.wrap(v.observations, 515, 9.5); y += 26; d.text(40, y, 'Observations', { size: 8.5, bold: true, color: MUTED }); ol.forEach((t, k) => d.text(40, y + 14 + k * 13, t, { size: 9.5, color: TXT })); y += 14 + ol.length * 13; }
  if (y + 150 > 786) { more(); y = 76; }
  const sy = y + 40;
  d.text(40, sy, `Fait à ${v.city || 'Casablanca'}, le ${fmtDate(v.date)}`, { size: 9.5, color: TXT });
  d.box(40, sy + 16, 240, 90, [0.85, 0.85, 0.85]); d.stamps(v, 40, 240, sy + 40, sy + 90); d.text(160, sy + 34, 'Retour reçu par', { size: 8.5, align: 'c', color: MUTED }); d.text(160, sy + 96, name, { size: 9.5, bold: true, align: 'c', color: NAVY });
  d.box(315, sy + 16, 240, 90, [0.85, 0.85, 0.85]); d.text(435, sy + 34, 'Client / livreur (nom et signature)', { size: 8.5, align: 'c', color: MUTED });
}

// Export PDF de la balance générale (format A4, plusieurs pages si nécessaire).
export function renderBalanceGeneralPdf(report, branding = '') {
  const d = new Doc(), navy = [0.043, 0.145, 0.271], pale = [0.91, 0.94, 0.97], ink = [0.12, 0.13, 0.15], muted = [0.42, 0.44, 0.48];
  const money = n => Number(n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dateLabel = value => value ? fmtDate(value) : '—';
  const widths = [55, 150, 75, 75, 80, 80], xs = [40];
  for (const w of widths) xs.push(xs[xs.length - 1] + w);
  let y = 0, page = 0;
  const header = () => {
    d.add(); page++;
    d.rect(0, 0, 595, 9, navy);
    d.text(40, 43, 'BALANCE GÉNÉRALE', { size: 20, bold: true, color: navy });
    d.text(40, 62, `Entreprise : ${report.company || 'Toutes les entreprises'}`, { size: 8.5, color: ink });
    d.text(40, 77, `Période : ${dateLabel(report.from)} au ${dateLabel(report.to)}`, { size: 8.5, color: ink });
    d.text(555, 77, report.status || '', { size: 8, align: 'r', color: muted });
    y = 101;
    d.rect(40, y, 515, 28, navy);
    const heads = ['Compte', 'Intitulé', 'Débit période', 'Crédit période', 'Solde débiteur', 'Solde créditeur'];
    heads.forEach((h, i) => d.text(xs[i] + (i === 0 || i === 1 ? 5 : widths[i] - 5), y + 18, h, { size: 7.2, bold: true, color: [1,1,1], align: i < 2 ? 'l' : 'r' }));
    y += 28;
  };
  header();
  for (const row of (report.rows || [])) {
    if (y > 748) header();
    const vals = [String(row.account || ''), String(row.label || ''), money(row.debit), money(row.credit), money(row.closingDebit), money(row.closingCredit)];
    d.rect(40, y, 515, 25, pale);
    vals.forEach((v, i) => {
      const max = i === 1 ? 28 : 16;
      const shown = v.length > max ? v.slice(0, max - 1) + '…' : v;
      d.text(xs[i] + (i < 2 ? 5 : widths[i] - 5), y + 16, shown, { size: 7.6, bold: i === 0, color: ink, align: i < 2 ? 'l' : 'r' });
    });
    d.line(40, y + 25, 555, y + 25, [0.85, 0.87, 0.9], 0.5);
    y += 25;
  }
  if (y > 730) header();
  const t = report.totals || {};
  d.rect(40, y + 4, 515, 30, navy);
  d.text(45, y + 23, 'TOTAUX', { size: 8.5, bold: true, color: [1,1,1] });
  [t.debit, t.credit, t.closingDebit, t.closingCredit].forEach((v, i) => d.text(xs[i + 3] - 5, y + 23, money(v), { size: 8, bold: true, color: [1,1,1], align: 'r' }));
  d.text(40, 805, 'Document de contrôle comptable — à vérifier avant toute utilisation officielle.', { size: 7, color: muted });
  d.text(555, 805, `Page ${page}`, { size: 7, color: muted, align: 'r' });
  d.addBranding(branding);
  return d.build();
}


export function renderFinancialStatementPdf(report, branding = '') {
  const d = new Doc(), navy = [0.043, 0.145, 0.271], pale = [0.93, 0.95, 0.97], ink = [0.12, 0.13, 0.15], muted = [0.42, 0.44, 0.48];
  const money = n => Number(n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' DH';
  let page = 0, y = 0;
  const header = () => {
    d.add(); page++;
    d.rect(0, 0, 595, 9, navy);
    d.text(40, 43, report.title || 'ÉTAT FINANCIER', { size: 17, bold: true, color: navy });
    d.text(40, 62, `Entreprise : ${report.company || 'Toutes les entreprises'}`, { size: 8.5, color: ink });
    const period = report.date ? `Situation au : ${fmtDate(report.date)}` : `Période : ${fmtDate(report.from)} au ${fmtDate(report.to)}`;
    d.text(40, 77, period, { size: 8.5, color: ink });
    d.text(555, 77, report.status || '', { size: 7.5, align: 'r', color: muted });
    y = 102;
  };
  const sectionTitle = title => { if (y > 745) header(); d.rect(40, y, 515, 22, navy); d.text(48, y + 15, title, { size: 8.5, bold: true, color: [1,1,1] }); y += 27; };
  const line = row => {
    if (y > 770) header();
    if (row.amount == null) { sectionTitle(row.label || ''); return; }
    d.rect(40, y, 515, 21, pale);
    d.text(48, y + 14, `${row.account ? row.account + ' — ' : ''}${String(row.label || '').slice(0, 74)}`, { size: 7.8, color: ink });
    d.text(547, y + 14, money(row.amount), { size: 7.8, align: 'r', color: ink });
    d.line(40, y + 21, 555, y + 21, [0.85, 0.87, 0.9], 0.4); y += 21;
  };
  header();
  for (const section of (report.sections || [])) { sectionTitle(section.title); for (const row of (section.rows || [])) line(row); y += 5; }
  if (y > 710) header();
  for (const total of (report.totals || [])) {
    d.rect(40, y, 515, 24, navy);
    d.text(48, y + 16, total.label, { size: 8, bold: true, color: [1,1,1] });
    d.text(547, y + 16, money(total.amount), { size: 8, bold: true, align: 'r', color: [1,1,1] }); y += 27;
  }
  if (report.gap != null) d.text(40, Math.min(y + 10, 790), `Écart Actif / Passif : ${money(report.gap)} (à analyser si non nul).`, { size: 8, color: muted });
  d.text(40, 815, 'État comptable simplifié — document de travail à vérifier par un professionnel.', { size: 7, color: muted });
  d.text(555, 815, `Page ${page}`, { size: 7, align: 'r', color: muted });
  d.addBranding(branding);
  return d.build();
}

export const MODELS = { classique: pageClassic, pro: pagePro, simple: pageSimple, sobre: themedPage('sobre'), azur: themedPage('azur'), modern: pageModern, ardoise: themedPage('ardoise'), emeraude: themedPage('emeraude'), bordeaux: themedPage('bordeaux'), prune: themedPage('prune'), tuiles: themedPage('tuiles') };
// Enlève un préfixe déjà saisi dans la valeur (« RC 12345 » → « 12345 ») pour éviter « RC: RC 12345 ».
const stripPrefix = (val, re) => { const s = String(val ?? '').trim(); return s ? s.replace(new RegExp(`^(?:${re})\\s*(?:n°|[:.\\-–])?\\s*`, 'i'), '') : s; };
const PREFIXES = { ice: 'ICE', identifiantFiscal: 'IF|I\\.F|identifiant fiscal', registreCommerce: 'RC|R\\.C|registre de commerce|registre du commerce', taxeProfessionnelle: 'TP|T\\.P|taxe professionnelle|patente', cnss: 'CNSS', cin: 'CNIE|CIN', telephone: 'T[ée]l(?:[ée]phone)?' };
const cleanParty = p => { if (!p) return p; const o = { ...p }; for (const [k, re] of Object.entries(PREFIXES)) if (o[k]) o[k] = stripPrefix(o[k], re); return o; };
const cleanDoc = v => ({ ...v, entrepreneur: cleanParty(v.entrepreneur), client: cleanParty(v.client) });
function wmFor(v) {
  if (CTX.wm !== 'always' || v.documentMode === 'test' || ['avoir', 'devis', 'commande', 'chargement', 'retour'].includes(v.kind)) return null;
  const bl = v.kind === 'bl'; let tot, paye, reste;
  if (bl) { tot = blTotal(v); paye = blPaid(v); reste = Math.max(0, tot - paye); } else { const s = solde(v, CTX.all); tot = s.net; paye = s.paye + s.escompte + s.creditClient; reste = s.reste; }
  if (!(tot > 0.005)) return null;
  const m = x => `${fmtPlain(x)} MAD`;
  if (reste <= 0.005) return { lines: [{ text: bl ? 'PAYÉ' : 'PAYÉE', size: 80 }], color: [0.1, 0.62, 0.27] };
  if (paye > 0.005) return { lines: [{ text: bl ? 'PARTIELLEMENT PAYÉ' : 'PARTIELLEMENT PAYÉE', size: 36 }, { text: `Payé : ${m(paye)}`, size: 17 }, { text: `Reste à payer : ${m(reste)}`, size: 17 }], color: [0.93, 0.5, 0.05] };
  return { lines: [{ text: bl ? 'NON PAYÉ' : 'NON PAYÉE', size: 72 }], color: [0.82, 0.14, 0.14] };
}
function buildDoc(invs, branding = '', footerCode = 'barcode', opts = {}) { const d = new Doc(); d.footerCode = footerCode; for (const v0 of invs) { const v = cleanDoc(v0); const chosen = chosenModel(); if (chosen) v.model = chosen; d.show = ['commerciale', 'avoir', 'devis', 'acompte', 'commande'].includes(v.kind) ? (v.affichage || getAffichage()) : null; d.skip = false; const p0 = d.pages.length; d.add(); (v.kind === 'retour' ? pageRetour : v.kind === 'chargement' ? pageChargement : v.kind === 'bl' ? pageBL : (['commerciale','avoir','devis','acompte','commande'].includes(v.kind)) ? pageCommerciale : (MODELS[v.model] || pageClassic))(d, v); const w = CTX.duplicata && !['devis', 'bl', 'chargement', 'retour'].includes(v.kind) ? { lines: [{ text: 'DUPLICATA', size: 84 }, { text: `Copie conforme n°${CTX.duplicata.n} — émise le ${fmtDate(CTX.duplicata.date)}`, size: 14 }], color: [0.42, 0.47, 0.6] } : null; if (w) for (let i = p0; i < d.pages.length; i++) d.watermark(i, w.lines, w.color); } d.addBranding(branding); return d; }
export function renderInvoices(invs, branding = '', footerCode = 'barcode', opts = {}) { return buildDoc(invs, branding, footerCode, opts).build(); }

// ---- Aperçu à l'écran (canvas) : même mise en page que le PDF, sans visionneuse PDF ----
// Les navigateurs de téléphone (Android Chrome surtout) n'affichent pas un PDF dans une page : on dessine donc les pages nous-mêmes.
const rgb = c => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
function loadLogos(ids) {
  return Promise.all([...ids].map(id => new Promise(res => {
    const L = LOGOS[id]; if (!L) return res([id, null]);
    const im = new Image(); im.onload = () => res([id, im]); im.onerror = () => res([id, null]);
    let bin = ''; try { bin = btoa(L.s); } catch { return res([id, null]); } im.src = 'data:image/jpeg;base64,' + bin;
  }))).then(a => new Map(a));
}
function roundPath(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
export async function previewCanvases(invs, cssWidth = 800, branding = '', footerCode = 'barcode') {
  const d = buildDoc(invs, branding, footerCode), ids = new Set(); d.ops.forEach(p => p.forEach(o => { if (o.k === 'i') ids.add(o.id); }));
  const imgs = await loadLogos(ids), dpr = Math.min(window.devicePixelRatio || 1, 2.5), k = cssWidth * dpr / 595;
  return d.ops.map(ops => {
    const cv = document.createElement('canvas'); cv.width = Math.round(595 * k); cv.height = Math.round(842 * k);
    const ctx = cv.getContext('2d'); ctx.scale(k, k); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 595, 842); ctx.textBaseline = 'alphabetic';
    for (const o of ops) {
      if (o.k === 'r') { ctx.fillStyle = rgb(o.fill); ctx.fillRect(o.x, o.y, o.w, o.h); }
      else if (o.k === 'rr') { ctx.fillStyle = rgb(o.fill); roundPath(ctx, o.x, o.y, o.w, o.h, o.r); ctx.fill(); }
      else if (o.k === 'b') { ctx.strokeStyle = rgb(o.color); ctx.lineWidth = o.lw; ctx.strokeRect(o.x, o.y, o.w, o.h); }
      else if (o.k === 'l') { ctx.strokeStyle = rgb(o.color); ctx.lineWidth = o.lw; ctx.beginPath(); ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2); ctx.stroke(); }
      else if (o.k === 'w') { ctx.save(); ctx.translate(297.5, 560); ctx.rotate(-o.ang); ctx.globalAlpha = 0.22; ctx.fillStyle = rgb(o.color); ctx.textAlign = 'center'; for (const l of o.lines) { ctx.font = `bold ${l.size}px Helvetica, Arial, sans-serif`; ctx.fillText(l.text, 0, -l.d); } ctx.restore(); }
      else if (o.k === 'i') { const im = imgs.get(o.id); if (im) ctx.drawImage(im, o.x, o.y, o.w, o.h); }
      else if (o.k === 't') { ctx.font = `${o.italic ? 'italic ' : ''}${o.bold ? 'bold ' : ''}${o.size}px Helvetica, Arial, "Liberation Sans", Roboto, sans-serif`; ctx.fillStyle = rgb(o.color); ctx.textAlign = o.align === 'r' ? 'right' : o.align === 'c' ? 'center' : 'left'; ctx.fillText(o.s, o.x, o.y); }
    }
    cv.style.cssText = 'display:block;width:100%;height:auto;background:#fff;box-shadow:0 1px 6px #16283a33;margin:0 auto 10px';
    cv.setAttribute('role', 'img'); return cv;
  });
}


// Rapport Stock autonome : inventaire valorisé ou journal des mouvements.
export function renderStockReportPdf(report, branding = '') {
  const d = new Doc(), navy = [0.043, 0.145, 0.271], gold = [0.78, 0.635, 0.29], pale = [0.93, 0.95, 0.97], ink = [0.12, 0.13, 0.15], muted = [0.42, 0.46, 0.52];
  const rows = report.rows || []; let page = 0, y = 0;
  const start = () => { d.add(); page++; d.rect(0, 0, 595, 76, navy); d.rect(0, 76, 595, 4, gold); d.text(38, 34, report.kicker || 'FACTURATIONPRO — STOCK', { size: 9, bold: true, color: [0.82,0.86,0.92] }); d.text(38, 57, report.title || 'RAPPORT STOCK', { size: 17, bold: true, color: [1,1,1] }); d.text(555, 35, `Page ${page}`, { size: 8, align: 'r', color: [1,1,1] }); d.text(555, 56, report.subtitle || '', { size: 8, align: 'r', color: [0.82,0.86,0.92] }); y = 105; };
  const header = () => { d.rect(36, y-14, 523, 23, pale); const hs = report.columns || []; let x=42; hs.forEach(c=>{ d.text(x + (c.align==='r' ? c.w-10 : 0), y, c.label, {size:7.5,bold:true,color:navy,align:c.align==='r'?'r':'l'}); x+=c.w; }); y+=20; };
  start();
  if (report.summary?.length) { let x=38; for (const item of report.summary) { d.rrect(x,y-13, item.w || 165, 39, 5, pale); d.text(x+9,y, item.label, {size:7.5,color:muted}); d.text(x+9,y+15, item.value, {size:10,bold:true,color:navy}); x += (item.w || 165)+10; if(x>540) break; } y+=48; }
  header();
  for (let i=0;i<rows.length;i++) { if(y>780){ start(); header(); } const row=rows[i], cols=report.columns||[]; let x=42; const vals=report.values(row); cols.forEach(c=>{ const val=String(vals[c.key] ?? ''); const lines=d.wrap(val, Math.max(30,c.w-8), 7.2); d.text(x+(c.align==='r'?c.w-10:0), y, lines[0] || '', {size:7.2,color:ink,align:c.align==='r'?'r':'l'}); x+=c.w; }); if(i%2===1)d.line(36,y+5,559,y+5,[0.9,0.91,0.93],0.45); y+=17; }
  if(report.total){ if(y>770){start();header();} d.line(36,y,559,y,navy,1); d.text(42,y+17,report.total,{size:8.5,bold:true,color:navy}); }
  if (report.signature !== undefined) { if (y > 700) { start(); } y += 45; if (report.signature) d.text(42, y, `Observations : ${report.signature}`.slice(0, 110), { size: 8.5, color: ink }); d.text(42, y + 30, 'Compté par :', { size: 9, bold: true, color: navy }); d.text(360, y + 30, 'Responsable (signature) :', { size: 9, bold: true, color: navy }); }
  if (branding) d.addBranding(branding); return d.build();
}
