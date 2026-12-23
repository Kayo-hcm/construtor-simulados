/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — armazenamento em planilhas.

   dados/catalogo.xlsx            lista de simulados (o "índice")
   dados/simulados/simuladoN.xlsx o banco de cada simulado
   dados/.copias/simuladoN.json   cópia de segurança gravada junto com a planilha

   Tudo o que muda fica em memória e é gravado logo a seguir (com um pequeno
   atraso para juntar várias mudanças numa só escrita). A escrita é atómica:
   grava num arquivo temporário e troca de nome. Se a planilha estiver aberta
   no Excel (o Windows trava o arquivo), a gravação fica pendente, a cópia em
   JSON guarda os dados e o painel avisa.

   Quando o projeto for para a Vercel + Supabase, é este módulo que muda:
   o resto do servidor só usa listar / obter / criar / salvarConteudo /
   publicar / mutar / exportar.
   ========================================================================== */
'use strict';
const { __ } = require('./idioma');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const X = require('./xlsx');
const E = require('./esquema');

const ATRASO_GRAVACAO = 250;
const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function agoraISO() { return new Date().toISOString(); }
function aleatorio(n, alfabeto) {
  const b = crypto.randomBytes(n);
  let s = '';
  for (let i = 0; i < n; i++) s += alfabeto[b[i] % alfabeto.length];
  return s;
}
/** Garante que o registro tem todas as listas e o estado da sala (vale para planilha e banco). */
function completar(reg, slug) {
  reg.meta = reg.meta || {};
  reg.meta.slug = slug;
  reg.meta.n = reg.meta.n || +slug.replace(/\D/g, '');
  reg.sala = reg.sala || {};
  ['participantes', 'contribuicoes', 'decisoes', 'avaliacao', 'lacunas', 'melhoria', 'eventos'].forEach(k => { reg.sala[k] = reg.sala[k] || []; });
  reg.sala.estado = Object.assign({ etapa: 0, versao: 1, injects: {}, crono: null, suspenso: null }, reg.sala.estado || {});
  return reg;
}
function salaVazia(versao) {
  return { estado: { etapa: 0, versao: versao || 1, injects: {}, crono: null, suspenso: null }, participantes: [], contribuicoes: [], decisoes: [], avaliacao: [], lacunas: [], melhoria: [], eventos: [] };
}
function idCurto() { return Date.now().toString(36) + aleatorio(4, 'abcdefghijkmnpqrstuvwxyz23456789'); }

class Armazem {
  constructor(pasta) {
    this.pasta = pasta;
    this.pastaSim = path.join(pasta, 'simulados');
    this.pastaCopias = path.join(pasta, '.copias');
    this.pastaArquivo = path.join(pasta, 'aplicacoes-anteriores');
    this.arqCatalogo = path.join(pasta, 'catalogo.xlsx');
    this.cache = new Map();      // slug → registro
    this.timers = new Map();     // slug → timeout
    this.pendentes = new Set();  // slugs com gravação falhada
    this.erros = new Map();      // slug → mensagem
    this.catalogo = [];
  }

  iniciar() {
    if (this.iniciado) return;
    this.iniciado = true;
    [this.pasta, this.pastaSim, this.pastaCopias, this.pastaArquivo].forEach(p => fs.mkdirSync(p, { recursive: true }));
    let lido = false;
    if (fs.existsSync(this.arqCatalogo)) {
      try {
        const wb = X.ler(fs.readFileSync(this.arqCatalogo));
        const linhas = (wb.abas.Simulados || []).slice(1).filter(l => l && l[1]);
        this.catalogo = linhas.map(l => ({
          n: +l[0] || 0, slug: String(l[1]), titulo: String(l[2] || ''), pais: String(l[3] || ''), emergencia: String(l[4] || ''),
          ambiente: String(l[5] || ''), status: String(l[6] || 'rascunho'), codigo: String(l[7] || ''), chave: String(l[8] || ''),
          criado_em: String(l[9] || ''), atualizado_em: String(l[10] || ''), publicado_em: String(l[11] || ''), arquivo: String(l[12] || '')
        }));
        lido = true;
      } catch (e) { console.warn('[armazem] catálogo ilegível, a reconstruir a partir dos arquivos:', e.message); }
    }
    // reconstrói ou completa o catálogo a partir dos arquivos de cada simulado
    const existentes = new Set(this.catalogo.map(c => c.slug));
    const arquivos = fs.readdirSync(this.pastaSim).filter(f => /^simulado\d+\.xlsx$/.test(f));
    const copias = fs.readdirSync(this.pastaCopias).filter(f => /^simulado\d+\.json$/.test(f)).map(f => f.replace('.json', '.xlsx'));
    let mudou = !lido && (arquivos.length || copias.length);
    new Set(arquivos.concat(copias)).forEach(f => {
      const slug = f.replace('.xlsx', '');
      if (existentes.has(slug)) return;
      try {
        const reg = this._carregar(slug);
        this.catalogo.push(this._linhaCatalogo(reg));
        mudou = true;
      } catch (e) { console.warn('[armazem] não consegui ler', f, e.message); }
    });
    this.catalogo.sort((a, b) => a.n - b.n);
    if (mudou) this._gravarCatalogo();
  }

  /* ---------------- leitura ---------------- */
  _arquivo(slug) { return path.join(this.pastaSim, slug + '.xlsx'); }
  _copia(slug) { return path.join(this.pastaCopias, slug + '.json'); }

  _carregar(slug) {
    const arq = this._arquivo(slug), cop = this._copia(slug);
    let reg = null;
    const temArq = fs.existsSync(arq), temCop = fs.existsSync(cop);
    const copiaMaisNova = temCop && (!temArq || fs.statSync(cop).mtimeMs > fs.statSync(arq).mtimeMs + 1500);
    if (temArq && !copiaMaisNova) {
      try { reg = E.deAbas(X.ler(fs.readFileSync(arq)).abas); }
      catch (e) { console.warn('[armazem] planilha de', slug, 'ilegível:', e.message); }
    }
    if (!reg && temCop) {
      reg = JSON.parse(fs.readFileSync(cop, 'utf8'));
      if (temArq) { console.warn('[armazem]', slug, ': uso a cópia de segurança (mais recente que a planilha).'); this.pendentes.add(slug); }
    }
    if (!reg) throw new Error(__('Simulado não encontrado: ') + slug);
    return completar(reg, slug);
  }

  listar() { return this.catalogo.map(c => Object.assign({}, c)); }
  /** Catálogo com o registro de cada simulado (para os resumos do construtor). */
  listarComSala() { return this.catalogo.map(c => ({ c: Object.assign({}, c), reg: this.obter(c.slug) })); }
  /** Só o necessário para responder «nada mudou» sem ler o simulado inteiro. */
  versaoRapida(slug, tokenHash) {
    const reg = this.obter(slug);
    if (!reg) return null;
    return {
      versao: reg.sala.estado.versao, status: reg.meta.status, chave: reg.meta.chave || '', codigo: reg.meta.codigo || '',
      token_ok: !!tokenHash && reg.sala.participantes.some(p => p.token_hash === tokenHash)
    };
  }
  /** Marca o participante como presente (sem mudar a versão da sala). */
  presenca(slug, tokenHash) {
    const reg = this.obter(slug);
    const p = reg && reg.sala.participantes.find(x => x.token_hash === tokenHash);
    if (!p) return;
    p.ultimo_acesso = agoraISO();
    this.agendar(slug);
  }
  existe(slug) { return this.catalogo.some(c => c.slug === slug); }
  entrada(slug) { return this.catalogo.find(c => c.slug === slug) || null; }

  obter(slug) {
    if (!/^simulado\d+$/.test(slug || '') || !this.existe(slug)) return null;
    if (!this.cache.has(slug)) this.cache.set(slug, this._carregar(slug));
    return this.cache.get(slug);
  }

  /* ---------------- escrita ---------------- */
  criar(conteudo) {
    const n = this.catalogo.reduce((m, c) => Math.max(m, c.n), 0) + 1;
    const slug = 'simulado' + n;
    const agora = agoraISO();
    const reg = {
      meta: { slug, n, status: 'rascunho', codigo: '', chave: '', criado_em: agora, atualizado_em: agora, publicado_em: '' },
      conteudo,
      sala: salaVazia(1)
    };
    reg.sala.eventos.push({ quando: agora, quem: 'construtor', evento: 'criado', detalhe: (conteudo.modelo || '') + ' · ' + (conteudo.pais || '') });
    this.cache.set(slug, reg);
    this.catalogo.push(this._linhaCatalogo(reg));
    this._gravarAgora(slug);
    this._gravarCatalogo();
    return reg;
  }

  salvarConteudo(slug, conteudo) {
    const reg = this.obter(slug);
    if (!reg) return null;
    reg.conteudo = conteudo;
    reg.meta.atualizado_em = agoraISO();
    reg.sala.estado.versao = (reg.sala.estado.versao || 1) + 1;
    this._atualizarCatalogo(reg);
    this.agendar(slug);
    return reg;
  }

  publicar(slug) {
    const reg = this.obter(slug);
    if (!reg) return null;
    const m = reg.meta;
    if (!m.codigo) m.codigo = aleatorio(5, ALFABETO_CODIGO);
    if (!m.chave) m.chave = aleatorio(20, ALFABETO_CODIGO.toLowerCase());
    if (m.status === 'rascunho') { m.status = 'publicado'; m.publicado_em = agoraISO(); }
    m.atualizado_em = agoraISO();
    reg.sala.estado.versao++;
    reg.sala.eventos.push({ quando: agoraISO(), quem: 'construtor', evento: 'publicado', detalhe: 'código ' + m.codigo });
    this._atualizarCatalogo(reg);
    this._gravarAgora(slug);
    return reg;
  }

  /** Aplica uma mudança à sala. fn(reg) devolve o resultado; a versão sobe e a gravação é agendada. */
  mutar(slug, fn, opcoes) {
    const reg = this.obter(slug);
    if (!reg) throw Object.assign(new Error(__('Simulado não encontrado.')), { status: 404 });
    const r = fn(reg);
    if (!(opcoes && opcoes.semVersao)) reg.sala.estado.versao = (reg.sala.estado.versao || 1) + 1;
    reg.meta.atualizado_em = agoraISO();
    this.agendar(slug);
    return r;
  }

  /** Guarda a aplicação atual numa planilha à parte e limpa a sala (para um ensaio ou nova turma). */
  arquivarAplicacao(slug) {
    const reg = this.obter(slug);
    const carimbo = agoraISO().slice(0, 16).replace(/[-:T]/g, '');
    const destino = path.join(this.pastaArquivo, slug + '-aplicacao-' + carimbo + '.xlsx');
    fs.writeFileSync(destino, X.escrever(E.paraAbas(reg, { copia: true })));
    const versao = (reg.sala.estado.versao || 1) + 1;
    reg.sala = salaVazia(versao);
    reg.sala.eventos.push({ quando: agoraISO(), quem: 'equipa', evento: 'nova aplicação', detalhe: __('anterior salva em ') + path.basename(destino) });
    this._atualizarCatalogo(reg);
    this._gravarAgora(slug);
    return path.basename(destino);
  }

  exportar(slug) {
    const reg = this.obter(slug);
    return X.escrever(E.paraAbas(reg, { copia: true }));
  }

  estadoGravacao(slug) {
    return { pendente: this.pendentes.has(slug) || this.timers.has(slug), erro: this.erros.get(slug) || '' };
  }

  agendar(slug) {
    if (this.timers.has(slug)) return;
    this.timers.set(slug, setTimeout(() => { this.timers.delete(slug); this._gravarAgora(slug); }, ATRASO_GRAVACAO));
  }

  _gravarAgora(slug) {
    const reg = this.cache.get(slug);
    if (!reg) return;
    // 1) cópia de segurança (nunca fica aberta no Excel)
    try {
      const tmp = this._copia(slug) + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(reg));
      fs.renameSync(tmp, this._copia(slug));
    } catch (e) { console.warn('[armazem] cópia de segurança falhou:', e.message); }
    // 2) a planilha
    const arq = this._arquivo(slug), tmp = arq + '.tmp';
    try {
      fs.writeFileSync(tmp, X.escrever(E.paraAbas(reg)));
      this._trocar(tmp, arq);
      this.pendentes.delete(slug);
      this.erros.delete(slug);
      // a planilha passa a ser a versão mais nova
      try { const t = new Date(); fs.utimesSync(this._copia(slug), t, new Date(t.getTime() - 2000)); } catch (e) { /* ignora */ }
    } catch (e) {
      try { fs.unlinkSync(tmp); } catch (x) { /* ignora */ }
      this.pendentes.add(slug);
      const travado = /EBUSY|EPERM|EACCES/.test(e.code || e.message);
      this.erros.set(slug, travado
        ? 'A planilha ' + slug + '.xlsx está aberta noutro programa (Excel?). Feche-a: os dados estão guardados na cópia de segurança e serão gravados assim que possível.'
        : __('Não foi possível salvar a planilha: ') + e.message);
      console.warn('[armazem]', this.erros.get(slug));
      setTimeout(() => { if (this.pendentes.has(slug)) this._gravarAgora(slug); }, 4000).unref();
    }
    this._gravarCatalogo();
  }

  _trocar(tmp, final) {
    let ultimo;
    for (let i = 0; i < 4; i++) {
      try { fs.renameSync(tmp, final); return; } catch (e) {
        ultimo = e;
        if (!/EBUSY|EPERM|EACCES/.test(e.code || '')) break;
        const ate = Date.now() + 60 * (i + 1); while (Date.now() < ate) { /* espera curta (Google Drive/antivírus) */ }
      }
    }
    throw ultimo;
  }

  _linhaCatalogo(reg) {
    const c = reg.conteudo || {}, m = reg.meta;
    return {
      n: m.n, slug: m.slug, titulo: c.titulo || '', pais: c.pais || '', emergencia: c.emergencia || '', ambiente: c.ambiente || '',
      status: m.status, codigo: m.codigo || '', chave: m.chave || '', criado_em: m.criado_em || '', atualizado_em: m.atualizado_em || '',
      publicado_em: m.publicado_em || '', arquivo: 'simulados/' + m.slug + '.xlsx'
    };
  }
  _atualizarCatalogo(reg) {
    const i = this.catalogo.findIndex(c => c.slug === reg.meta.slug);
    const l = this._linhaCatalogo(reg);
    if (i >= 0) this.catalogo[i] = l; else this.catalogo.push(l);
  }
  _gravarCatalogo() {
    const linhas = [['n', 'simulado', 'titulo', 'pais', 'emergencia', 'ambiente', 'estado', 'codigo_sala', 'chave_equipa', 'criado_em', 'atualizado_em', 'publicado_em', 'arquivo']]
      .concat(this.catalogo.map(c => [c.n, c.slug, c.titulo, c.pais, c.emergencia, c.ambiente, c.status, c.codigo, c.chave, c.criado_em, c.atualizado_em, c.publicado_em, c.arquivo]));
    try {
      const tmp = this.arqCatalogo + '.tmp';
      fs.writeFileSync(tmp, X.escrever([{ nome: __('Simulados'), linhas }]));
      this._trocar(tmp, this.arqCatalogo);
    } catch (e) { console.warn('[armazem] catálogo não gravado (aberto no Excel?):', e.message); }
  }

  /** Grava tudo o que estiver pendente (ao fechar o servidor). */
  descarregar() {
    for (const [slug, t] of this.timers) { clearTimeout(t); this.timers.delete(slug); this._gravarAgora(slug); }
    for (const slug of Array.from(this.pendentes)) this._gravarAgora(slug);
  }
}

module.exports = { Armazem, idCurto, aleatorio, agoraISO, completar, salaVazia, ALFABETO_CODIGO };
