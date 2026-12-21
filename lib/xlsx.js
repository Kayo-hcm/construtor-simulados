/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — leitura e escrita de .xlsx sem dependências.

   Um .xlsx é um zip de arquivos XML. Este módulo escreve o mínimo que o
   Excel e o LibreOffice abrem (cabeçalho em negrito, primeira linha fixa,
   texto com quebra de linha) e lê de volta tanto o que ele mesmo gravou
   quanto o que o Excel grava depois de alguém abrir e salvar a planilha
   (textos compartilhados, texto rico, células de fórmula).

   Só usa o que vem com o Node (zlib), para não precisar de `npm install`.
   ========================================================================== */
'use strict';
const zlib = require('zlib');

/* ---------------- CRC-32 (exigido pelo formato zip) ---------------- */
const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = TABELA_CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function dataDos(d) {
  return {
    hora: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    dia: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  };
}

/* ---------------- zip ---------------- */
function zipar(arquivos) {
  const partes = [], central = [];
  let pos = 0;
  const dt = dataDos(new Date());
  for (const a of arquivos) {
    const nome = Buffer.from(a.nome, 'utf8');
    const dados = Buffer.isBuffer(a.dados) ? a.dados : Buffer.from(String(a.dados), 'utf8');
    const comp = zlib.deflateRawSync(dados, { level: 6 });
    const crc = crc32(dados);
    const loc = Buffer.alloc(30);
    loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(0x0800, 6); loc.writeUInt16LE(8, 8);
    loc.writeUInt16LE(dt.hora, 10); loc.writeUInt16LE(dt.dia, 12); loc.writeUInt32LE(crc, 14);
    loc.writeUInt32LE(comp.length, 18); loc.writeUInt32LE(dados.length, 22); loc.writeUInt16LE(nome.length, 26); loc.writeUInt16LE(0, 28);
    partes.push(loc, nome, comp);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(0x0800, 8); cd.writeUInt16LE(8, 10);
    cd.writeUInt16LE(dt.hora, 12); cd.writeUInt16LE(dt.dia, 14); cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(dados.length, 24); cd.writeUInt16LE(nome.length, 28);
    cd.writeUInt32LE(pos, 42);
    central.push(cd, nome);
    pos += 30 + nome.length + comp.length;
  }
  const cdBuf = Buffer.concat(central);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(arquivos.length, 8); fim.writeUInt16LE(arquivos.length, 10);
  fim.writeUInt32LE(cdBuf.length, 12); fim.writeUInt32LE(pos, 16);
  return Buffer.concat(partes.concat([cdBuf, fim]));
}

function deszipar(buf) {
  let i = buf.length - 22;
  while (i >= 0 && buf.readUInt32LE(i) !== 0x06054b50) i--;
  if (i < 0) throw new Error('O arquivo não é um .xlsx válido.');
  const total = buf.readUInt16LE(i + 10);
  let p = buf.readUInt32LE(i + 16);
  const saida = new Map();
  for (let k = 0; k < total; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('O .xlsx está corrompido.');
    const metodo = buf.readUInt16LE(p + 10), tamComp = buf.readUInt32LE(p + 20);
    const nLen = buf.readUInt16LE(p + 28), xLen = buf.readUInt16LE(p + 30), cLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nome = buf.slice(p + 46, p + 46 + nLen).toString('utf8');
    const ini = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const bruto = buf.slice(ini, ini + tamComp);
    saida.set(nome.replace(/^\//, ''), metodo === 0 ? bruto : zlib.inflateRawSync(bruto));
    p += 46 + nLen + xLen + cLen;
  }
  return saida;
}

/* ---------------- XML ---------------- */
function escXml(s) {
  return String(s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function desescXml(s) {
  return String(s)
    .replace(/_x([0-9A-Fa-f]{4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#x([0-9A-Fa-f]+);/g, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}
function atributos(txt) {
  const out = {};
  const re = /([\w:]+)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(txt))) out[m[1]] = desescXml(m[2]);
  return out;
}

function nomeColuna(n) { // 0 → A
  let s = '';
  n++;
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
function indiceColuna(ref) { // "AB12" → 27
  const m = /^([A-Z]+)/.exec(ref);
  if (!m) return 0;
  let n = 0;
  for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

const LIMITE_CELULA = 32000; // o Excel aceita até 32 767 caracteres

function nomeAbaValido(n, usados) {
  let s = String(n || 'Aba').replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 31) || 'Aba';
  let base = s, k = 2;
  while (usados.has(s.toLowerCase())) { s = base.slice(0, 28) + ' ' + k++; }
  usados.add(s.toLowerCase());
  return s;
}

/**
 * Escreve um .xlsx.
 * abas: [{ nome, linhas: [[valor, ...], ...], larguras?: [n, ...], cabecalho?: true }]
 * Valores: string, número, booleano, null. A primeira linha é tratada como cabeçalho.
 */
function escrever(abas) {
  const usados = new Set();
  const nomes = abas.map(a => nomeAbaValido(a.nome, usados));
  const arquivos = [];
  arquivos.push({
    nome: '[Content_Types].xml',
    dados: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      abas.map((a, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
      '</Types>'
  });
  arquivos.push({
    nome: '_rels/.rels',
    dados: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
      '</Relationships>'
  });
  const agora = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  arquivos.push({
    nome: 'docProps/core.xml',
    dados: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:creator>Construtor de Simulados</dc:creator>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + agora + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + agora + '</dcterms:modified>' +
      '</cp:coreProperties>'
  });
  arquivos.push({
    nome: 'docProps/app.xml',
    dados: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Construtor de Simulados</Application></Properties>'
  });
  arquivos.push({
    nome: 'xl/_rels/workbook.xml.rels',
    dados: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      abas.map((a, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
      '<Relationship Id="rId' + (abas.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>'
  });
  arquivos.push({
    nome: 'xl/workbook.xml',
    dados: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="14000"/></bookViews><sheets>' +
      nomes.map((n, i) => '<sheet name="' + escXml(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') +
      '</sheets></workbook>'
  });
  // estilos: 0 normal · 1 cabeçalho · 2 texto com quebra, alinhado em cima
  arquivos.push({
    nome: 'xl/styles.xml',
    dados: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FF282425"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="3">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  });
  abas.forEach((a, i) => {
    const linhas = a.linhas || [];
    const ncols = linhas.reduce((m, l) => Math.max(m, l.length), 0);
    let cols = '';
    if (ncols) {
      cols = '<cols>';
      for (let c = 0; c < ncols; c++) {
        let w = a.larguras && a.larguras[c];
        if (!w) {
          w = 10;
          for (const l of linhas.slice(0, 200)) {
            const v = l[c] == null ? '' : String(l[c]);
            const maior = v.split('\n').reduce((m, s) => Math.max(m, s.length), 0);
            w = Math.max(w, Math.min(60, maior + 2));
          }
        }
        cols += '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + w + '" customWidth="1"/>';
      }
      cols += '</cols>';
    }
    let dados = '';
    linhas.forEach((l, r) => {
      let celulas = '';
      l.forEach((v, c) => {
        if (v === null || v === undefined || v === '') return;
        const ref = nomeColuna(c) + (r + 1);
        const est = r === 0 && a.cabecalho !== false ? 1 : 2;
        if (typeof v === 'number' && isFinite(v)) celulas += '<c r="' + ref + '" s="' + est + '"><v>' + v + '</v></c>';
        else if (typeof v === 'boolean') celulas += '<c r="' + ref + '" s="' + est + '" t="b"><v>' + (v ? 1 : 0) + '</v></c>';
        else {
          let s = String(v);
          if (s.length > LIMITE_CELULA) s = s.slice(0, LIMITE_CELULA);
          celulas += '<c r="' + ref + '" s="' + est + '" t="inlineStr"><is><t xml:space="preserve">' + escXml(s) + '</t></is></c>';
        }
      });
      dados += '<row r="' + (r + 1) + '">' + celulas + '</row>';
    });
    const congelar = a.cabecalho !== false && linhas.length > 1
      ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>'
      : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
    arquivos.push({
      nome: 'xl/worksheets/sheet' + (i + 1) + '.xml',
      dados: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        congelar + '<sheetFormatPr defaultRowHeight="15"/>' + cols + '<sheetData>' + dados + '</sheetData></worksheet>'
    });
  });
  return zipar(arquivos);
}

/**
 * Lê um .xlsx. Devolve { abas: { nome: [[valor, ...], ...] }, ordem: [nomes] }.
 * Linhas e colunas vazias no meio são preservadas como '' para manter as posições.
 */
function ler(buf) {
  const z = deszipar(buf);
  const texto = n => { const b = z.get(n); return b ? b.toString('utf8') : null; };
  const wb = texto('xl/workbook.xml');
  if (!wb) throw new Error('Planilha sem xl/workbook.xml.');
  const relsTxt = texto('xl/_rels/workbook.xml.rels') || '';
  const rels = {};
  relsTxt.replace(/<Relationship\b([^>]*)\/?>/g, (m, at) => { const a = atributos(at); rels[a.Id] = a.Target; return m; });
  // textos compartilhados (o Excel grava assim quando salva)
  const compartilhados = [];
  const ss = texto('xl/sharedStrings.xml');
  if (ss) {
    ss.replace(/<si\b[^>]*>([\s\S]*?)<\/si>/g, (m, corpo) => {
      const sem = corpo.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
      let s = '';
      sem.replace(/<t\b[^>]*>([\s\S]*?)<\/t>|<t\b[^>]*\/>/g, (mm, t) => { s += t ? desescXml(t) : ''; return mm; });
      compartilhados.push(s);
      return m;
    });
  }
  const abas = {}, ordem = [];
  wb.replace(/<sheet\b([^>]*)\/?>/g, (m, at) => {
    const a = atributos(at);
    const rid = a['r:id'] || Object.keys(a).filter(k => /:id$/.test(k)).map(k => a[k])[0];
    let alvo = rels[rid] || '';
    alvo = alvo.replace(/^\//, '');
    if (!/^xl\//.test(alvo)) alvo = 'xl/' + alvo;
    const xml = texto(alvo);
    const linhas = [];
    if (xml) {
      xml.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (mm, at2, corpo) => {
        const ac = atributos(at2);
        if (!ac.r) return mm;
        const col = indiceColuna(ac.r), lin = parseInt(ac.r.replace(/^[A-Z]+/, ''), 10) - 1;
        let v = '';
        corpo = corpo || '';
        const vm = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(corpo);
        if (ac.t === 's') v = vm ? (compartilhados[+vm[1]] || '') : '';
        else if (ac.t === 'inlineStr') {
          let s = '';
          corpo.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (q, t) => { s += desescXml(t); return q; });
          v = s;
        } else if (ac.t === 'str' || ac.t === 'e') v = vm ? desescXml(vm[1]) : '';
        else if (ac.t === 'b') v = vm ? vm[1] === '1' : '';
        else v = vm ? (isNaN(+vm[1]) ? desescXml(vm[1]) : +vm[1]) : '';
        while (linhas.length <= lin) linhas.push([]);
        const l = linhas[lin];
        while (l.length < col) l.push('');
        l[col] = v;
        return mm;
      });
    }
    abas[a.name] = linhas;
    ordem.push(a.name);
    return m;
  });
  return { abas, ordem };
}

module.exports = { escrever, ler, zipar, deszipar, crc32 };
