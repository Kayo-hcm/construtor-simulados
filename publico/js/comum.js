/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — utilidades comuns às telas.
   ========================================================================== */
window.U = (function (A) {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }
  function icone(n, t) { return A.icone(n, t || 18); }

  /* senha do construtor (versão online): fica só neste navegador */
  var CHAVE_C = 'construtor.chave';
  function chaveConstrutor(nova) {
    try {
      if (nova === null) localStorage.removeItem(CHAVE_C);
      else if (nova !== undefined) localStorage.setItem(CHAVE_C, nova);
      return localStorage.getItem(CHAVE_C) || '';
    } catch (e) { return ''; }
  }
  function api(metodo, url, corpo, cab) {
    var extra = {};
    if (/^\/api\/(catalogo$|simulados)/.test(url) && chaveConstrutor()) extra['X-Chave-Construtor'] = chaveConstrutor();
    if (window.I18N) extra['X-Idioma'] = I18N.lang;
    var op = { method: metodo, headers: Object.assign({ 'Content-Type': 'application/json' }, extra, cab || {}) };
    if (corpo !== undefined && corpo !== null) op.body = JSON.stringify(corpo);
    return fetch(url, op).then(function (r) {
      return r.text().then(function (t) {
        var d = null;
        try { d = t ? JSON.parse(t) : {}; } catch (e) { d = { erro: t || (__('Erro ') + r.status) }; }
        if (!r.ok) { var e = new Error((d && d.erro) || (__('Erro ') + r.status)); e.status = r.status; e.dados = d; throw e; }
        return d;
      });
    }, function () { var e = new Error(window.SIM && window.SIM.online || location.protocol === 'https:' ? __('Sem conexão com a internet. Tente de novo em instantes.') : __('Sem conexão com o servidor. Verifique se o servidor está aberto.')); e.status = 0; throw e; });
  }

  function toast(msg, tipo) {
    var c = document.getElementById('toasts');
    if (!c) { c = document.createElement('div'); c.id = 'toasts'; c.setAttribute('aria-live', 'polite'); document.body.appendChild(c); }
    var t = document.createElement('div');
    t.className = 'toast ' + (tipo || '');
    t.textContent = msg;
    c.appendChild(t);
    setTimeout(function () { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 320); }, tipo === 'erro' ? 5200 : 2800);
  }

  function rodape(escuro) {
    return '<footer class="rodape' + (escuro ? ' escuro' : '') + '"><div class="rodape-in">' +
      __('<a class="marca" href="https://dotlabbrazil.com.br" target="_blank" rel="noopener" title="dotLAB Brazil">') +
      '<img src="/r/img/' + (escuro ? 'dotlab-branco.png' : 'dotlab.png') + __('" alt="dotLAB Brazil"><span>Construtor de Simulados<br><small style="font-weight:700">Grupo de Pesquisa em Transformação Digital · UPE</small></span></a>') +
      __('<a class="parceria" href="https://proepi.org.br" target="_blank" rel="noopener" title="ProEpi">Parceria com o<img src="/r/img/') + (escuro ? 'proepi-branco.png' : 'proepi.png') + '" alt="ProEpi"></a>' +
      (window.I18N ? I18N.seletor(escuro ? 'escuro' : '') : '') +
      '</div></footer>';
  }

  /* ---------- catálogo ---------- */
  var CAT = null;
  function catalogo() {
    if (CAT) return Promise.resolve(CAT);
    return api('GET', '/api/catalogo-publico').then(function (c) { CAT = c; return c; });
  }
  function usarCatalogo(c) { CAT = c; }
  function pais(id) { return CAT && CAT.paises.filter(function (p) { return p.id === id; })[0] || null; }
  function emergencia(id) { return CAT && CAT.emergencias.filter(function (p) { return p.id === id; })[0] || null; }
  function ambiente(id) { return CAT && CAT.ambientes.filter(function (p) { return p.id === id; })[0] || null; }
  function local(ambId, locId) { var a = ambiente(ambId); return a && a.locais.filter(function (l) { return l.id === locId; })[0] || null; }
  /* bandeiras simplificadas (sem brasões), desenhadas em SVG 30 × 20 */
  function estrela(cx, cy, r, cor) {
    var pts = [];
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; pts.push((cx + rr * Math.cos(a)).toFixed(2) + ',' + (cy + rr * Math.sin(a)).toFixed(2)); }
    return '<polygon points="' + pts.join(' ') + '" fill="' + cor + '"/>';
  }
  var BANDEIRAS = {
    AO: '<rect width="30" height="10" fill="#CC092F"/><rect y="10" width="30" height="10" fill="#000"/>' + estrela(15, 10, 3.2, '#FFCB00'),
    BR: '<rect width="30" height="20" fill="#009C3B"/><polygon points="3,10 15,2.2 27,10 15,17.8" fill="#FFDF00"/><circle cx="15" cy="10" r="4.6" fill="#002776"/><path d="M10.6 9.2c3-.9 6.2-.6 8.9.8" stroke="#fff" stroke-width=".7" fill="none"/>',
    CV: (function () { var s = '<rect width="30" height="20" fill="#003893"/><rect y="10" width="30" height="1.67" fill="#fff"/><rect y="11.67" width="30" height="1.66" fill="#CF2027"/><rect y="13.33" width="30" height="1.67" fill="#fff"/>'; for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5; s += '<circle cx="' + (11 + 4.2 * Math.cos(a)).toFixed(2) + '" cy="' + (12.5 + 4.2 * Math.sin(a)).toFixed(2) + '" r=".55" fill="#F7D116"/>'; } return s; })(),
    GW: '<rect width="30" height="10" fill="#FCD116"/><rect y="10" width="30" height="10" fill="#009E49"/><rect width="10" height="20" fill="#CE1126"/>' + estrela(5, 10, 2.6, '#000'),
    GQ: '<rect width="30" height="6.67" fill="#3E9A00"/><rect y="6.67" width="30" height="6.66" fill="#fff"/><rect y="13.33" width="30" height="6.67" fill="#E32118"/><polygon points="0,0 8,10 0,20" fill="#0073CE"/>',
    MZ: '<rect width="30" height="6.3" fill="#007168"/><rect y="6.3" width="30" height="7.4" fill="#fff"/><rect y="6.9" width="30" height="6.2" fill="#000"/><rect y="13.7" width="30" height="6.3" fill="#FCE100"/><polygon points="0,0 13,10 0,20" fill="#D21034"/>' + estrela(4.6, 10, 2.4, '#FCE100'),
    PT: '<rect width="12" height="20" fill="#006600"/><rect x="12" width="18" height="20" fill="#FF0000"/><circle cx="12" cy="10" r="3.6" fill="none" stroke="#FFFF00" stroke-width="1.2"/><rect x="10.6" y="8.4" width="2.8" height="3.4" rx=".6" fill="#fff" stroke="#FF0000" stroke-width=".5"/>',
    ST: '<rect width="30" height="20" fill="#12AD2B"/><rect y="5.7" width="30" height="8.6" fill="#FFCE00"/><polygon points="0,0 9,10 0,20" fill="#D21034"/>' + estrela(15, 10, 2.4, '#000') + estrela(22, 10, 2.4, '#000'),
    TL: '<rect width="30" height="20" fill="#DC241F"/><polygon points="0,0 15,10 0,20" fill="#FFC726"/><polygon points="0,0 10,10 0,20" fill="#000"/>' + estrela(3.6, 10, 2, '#fff')
  };
  function bandeira(id) {
    var p = pais(id), corpo = BANDEIRAS[id];
    if (!corpo) return '<span class="bandeira" style="background:#ddd"></span>';
    return '<svg class="bandeira" viewBox="0 0 30 20" role="img" aria-label="' + esc(p ? p.nome : id) + '"><title>' + esc(p ? p.nome : id) + '</title>' + corpo + '</svg>';
  }

  /* ---------- funções do SGI → roupa e cor do crachá ---------- */
  var PAPEIS = [
    [/gestor|dire[çc]|diretor/i, 'gestor', '#282425'],
    [/opera/i, 'operacoes_campo', '#E8742A'],
    [/planeam|planejam|informa[çc][aã]o$|planeamento e informa/i, 'planeamento', '#3F8F9E'],
    [/log[ií]st/i, 'logistica', '#C98A1C'],
    [/finan|administ/i, 'financas', '#8A1F3B'],
    [/comunica|crec|porta-voz/i, 'comunicacao', '#D45D80'],
    [/rsi|ponto focal|omsa|delegad/i, 'rsi', '#2D93CA'],
    [/labor/i, 'laboratorio', '#3F8F9E'],
    [/vigil|epidem/i, 'vigilancia', '#5779AA'],
    [/parceir|apoio|setor|ambiente|seguran|hidrometeo/i, 'parceiros', '#2FA866']
  ];
  function papel(funcao) {
    for (var i = 0; i < PAPEIS.length; i++) if (PAPEIS[i][0].test(funcao || '')) return { chave: PAPEIS[i][1], cor: PAPEIS[i][2] };
    return { chave: '', cor: '#F72120' };
  }
  function avatarDe(p) { return A.normalizar(p && p.avatar, A.padrao((p && p.nome) || '', papel(p && p.funcao).chave)); }
  function cracha(p, sim, opts) {
    var e = emergencia(sim.emergencia), pa = pais(sim.pais);
    return A.cracha({
      nome: p.nome, cabecalho: sim.titulo || __('Simulado'), subtitulo: (__('EXERCÍCIO · ') + (pa ? pa.nome : '')).toUpperCase(),
      codigo: sim.codigo || sim.slug || '', id: p.id || p.nome, avatar: avatarDe(p),
      papeis: [{ nome: p.funcao || __('Participante'), cor: papel(p.funcao).cor }].concat(p.grupo ? [{ nome: p.grupo, cor: '#5C5657' }] : []),
      emissao: p.instituicao || '', rotuloCodigo: __('SALA'), rotuloEmissao: __('INSTITUIÇÃO'), rodape: __('CONSTRUTOR DE SIMULADOS · dotLAB + ProEpi'),
      icone: e ? e.icone : 'escudo'
    }, opts);
  }
  function rosto(p, tam) { return A.rostoSVG(avatarDe(p), tam || 34, '#F3EEEC'); }
  function nomeCurto(n) { var p = String(n || '').trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[p.length - 1] : p[0] || ''; }

  /* ---------- tempo ---------- */
  function mmss(ms) { var s = Math.max(0, Math.round(ms / 1000)); var m = Math.floor(s / 60); s = s % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function crono(c, desvio) {
    if (!c) return null;
    var agora = Date.now() + (desvio || 0), dur = (c.duracao || 0) * 60000;
    var dec = c.inicio ? ((c.pausado_em || agora) - c.inicio - (c.pausa || 0)) : 0;
    var rest = dur - dec;
    var fase = '';
    if (c.fases && c.fases.length === 3 && c.inicio) {
      var a = c.fases[0] * 60000, b = (c.fases[0] + c.fases[1]) * 60000;
      fase = dec < a ? __('Apresentação') : dec < b ? __('Discussão') : __('Fechamento');
    }
    var classe = !c.inicio ? 'parado' : c.pausado_em ? 'pausado' : rest <= 0 ? 'esgotado' : rest <= 60000 ? 'ultimo' : rest <= 300000 ? 'alerta' : '';
    var aviso = !c.inicio ? __('Tempo não iniciado') : c.pausado_em ? __('Em pausa') : rest <= 0 ? __('Tempo esgotado') : rest <= 60000 ? __('Falta 1 min') : rest <= 300000 ? __('Faltam 5 min') : fase;
    return { restante: rest, decorrido: dec, total: dur, texto: mmss(rest), fase: fase, classe: classe, aviso: aviso, fracao: dur ? Math.max(0, Math.min(1, dec / dur)) : 0 };
  }

  /* ---------- injects ---------- */
  var TIPOS_INJECT = {
    telefone: { nome: __('Chamada telefônica'), icone: 'telefone' },
    whatsapp: { nome: __('Grupo de mensagens'), icone: 'balao' },
    rede: { nome: __('Redes sociais'), icone: 'globo' },
    imprensa: { nome: __('Imprensa'), icone: 'jornal' },
    tutela: { nome: __('Tutela / gabinete'), icone: 'bandeira' },
    laboratorio: { nome: __('Laboratório'), icone: 'microscopio' },
    oficio: { nome: __('Ofício / documento'), icone: 'prancheta' },
    outro: { nome: __('Outro'), icone: 'sino' }
  };
  function inject(j) {
    var t = TIPOS_INJECT[j.tipo] || TIPOS_INJECT.outro;
    return '<div class="inj ' + esc(j.tipo) + '"><div class="ic">' + icone(t.icone, 22) + '</div><div><div class="cab"><b>' + esc(j.rotulo || t.nome) + '</b>' + (j.origem ? ' · ' + esc(j.origem) : '') + '</div><div class="txt">' + esc(j.texto) + '</div></div></div>';
  }

  /* ---------- QR ---------- */
  function qr(texto, opts) {
    opts = opts || {};
    try {
      var q = window.qrcode(0, 'M');
      q.addData(texto);
      q.make();
      return q.createSvgTag({ cellSize: 4, margin: opts.margem == null ? 2 : opts.margem, scalable: true });
    } catch (e) { return ''; }
  }

  function copiar(texto) {
    function fallback() {
      var t = document.createElement('textarea'); t.value = texto; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); toast(__('Copiado.'), 'ok'); } catch (e) { toast(__('Não foi possível copiar.'), 'erro'); }
      t.remove();
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(texto).then(function () { toast(__('Copiado.'), 'ok'); }, fallback);
    else fallback();
  }

  /* ---------- sondagem com versão ---------- */
  function sondar(op) {
    var versao = 0, parado = false, temporizador = null, falhas = 0;
    var api_ = { desvio: 0 };
    function vez() {
      if (parado) return;
      var url = op.url() + (op.url().indexOf('?') >= 0 ? '&' : '?') + 'v=' + versao;
      api('GET', url, null, op.cabecalhos ? op.cabecalhos() : null).then(function (d) {
        falhas = 0;
        if (d.agora) api_.desvio = d.agora - Date.now();
        if (!d.igual) { versao = d.versao; op.aoMudar(d); }
        else if (op.aoIgual) op.aoIgual(d);
        if (op.aoLigar) op.aoLigar(true);
      }).catch(function (e) {
        falhas++;
        if (op.aoErro) op.aoErro(e, falhas);
        if (op.aoLigar && falhas > 1) op.aoLigar(false);
      }).then(function () {
        if (!parado) temporizador = setTimeout(vez, document.hidden ? (op.oculto || 8000) : (op.intervalo || 2500));
      });
    }
    api_.forcar = function () { versao = 0; clearTimeout(temporizador); vez(); };
    api_.parar = function () { parado = true; clearTimeout(temporizador); };
    document.addEventListener('visibilitychange', function () { if (!document.hidden && !parado) { clearTimeout(temporizador); vez(); } });
    vez();
    return api_;
  }

  function lembra(k, v) {
    try {
      if (v === undefined) return localStorage.getItem('cs.' + k);
      if (v === null) localStorage.removeItem('cs.' + k); else localStorage.setItem('cs.' + k, v);
    } catch (e) { return null; }
  }

  function chaveDaURL() {
    var m = /[#&]k=([A-Za-z0-9]+)/.exec(location.hash || '');
    if (m) return m[1];
    var q = new URLSearchParams(location.search).get('k');
    return q || '';
  }

  return {
    esc: esc, $: $, $$: $$, icone: icone, api: api, chaveConstrutor: chaveConstrutor, toast: toast, rodape: rodape,
    catalogo: catalogo, usarCatalogo: usarCatalogo, pais: pais, emergencia: emergencia, ambiente: ambiente, local: local, bandeira: bandeira,
    papel: papel, avatarDe: avatarDe, cracha: cracha, rosto: rosto, nomeCurto: nomeCurto,
    mmss: mmss, crono: crono, TIPOS_INJECT: TIPOS_INJECT, inject: inject, qr: qr, copiar: copiar, sondar: sondar, lembra: lembra, chaveDaURL: chaveDaURL
  };
})(window.ARTE);
