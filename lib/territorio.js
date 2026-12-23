/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — território, marcadores e curva do surto.

   Corre no servidor (Node) e no navegador (window.TERRITORIO):
   • glossário por país e marcadores do texto ({municipio}, {ubs}, {casos}…);
   • curva do surto proporcional à população (boletim de cada dia);
   • dia de cada cenário e fase do surto em cada dia (modo em dias);
   • regras do território: o que as condições (água, esgoto, energia, sinal,
     acesso, zona, abrangência) acrescentam ao conteúdo.

   Dois tipos de marcador:
     estáticos  — local e glossário; resolvidos quando o simulado é criado
                  ({municipio}, {uf}, {estado}, {regiao}, {lugar}, {local},
                  {pais}, {coe} e os termos do glossário: {ubs}, {lab}…);
     dinâmicos  — dependem do dia e da população; ficam no texto e são
                  resolvidos ao mostrar ({casos}, {casos_novos}, {internados},
                  {obitos}, {incidencia}, {populacao}, {dia}, {data},
                  {dias_total}).
   ========================================================================== */
/* Texto no idioma escolhido: no navegador vem do i18n.js; no servidor, do idioma de cada pedido. */
var __ = (typeof window !== 'undefined' && window.__) || (typeof require === 'function' ? require('./idioma').__ : function (s) { return s; });
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.TERRITORIO = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DINAMICOS = ['casos', 'casos_novos', 'internados', 'obitos', 'incidencia', 'populacao', 'dia', 'data', 'dias_total'];
  var GLOSSARIO_CHAVES = ['ubs', 'agentes', 'levantamento_aedes', 'vig_respiratoria', 'ilpi', 'crie', 'esf', 'lab', 'sistema_notificacao', 'cievs', 'sms', 'ses', 'ministerio', 'visa', 'upa',
    'defesa_civil', 'zoonoses', 'agro', 'hospital_ref', 'educacao', 'ambiente_org', 'saneamento', 'povos'];
  var LOCAIS_CHAVES = ['municipio', 'uf', 'estado', 'regiao', 'lugar', 'local', 'pais', 'coe'];
  var FASES = ['deteccao', 'investigacao', 'resposta', 'controle', 'encerramento'];
  var NOME_FASE = { deteccao: __('Detecção e verificação'), investigacao: __('Investigação'), resposta: __('Resposta'), controle: __('Controle'), encerramento: __('Encerramento') };
  var RE = /\{([a-z_]+)\}/g;

  function num(n) {
    n = Math.round(+n || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function dec(n, casas) {
    return (+n || 0).toFixed(casas == null ? 1 : casas).replace('.', ',');
  }
  function capitalizar(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function inicioDeFrase(texto, pos) {
    var antes = texto.slice(0, pos).replace(/[\s"«“(]+$/, '');
    return !antes || /[.!?:\n]$/.test(antes);
  }

  /* ---------------- glossário e marcadores estáticos ---------------- */
  function glossario(cat, paisId) {
    var g = {}, k;
    var base = (cat && cat.glossario_padrao) || {};
    for (k in base) g[k] = base[k];
    var proprio = (cat && cat.glossario_por_pais && cat.glossario_por_pais[paisId]) || {};
    for (k in proprio) g[k] = proprio[k];
    var p = cat && (cat.paises || []).filter(function (x) { return x.id === paisId; })[0];
    g.coe = paisId === 'BR' ? 'COE' : ((p && p.centro) || 'COESP');
    return g;
  }
  /** Valores dos marcadores de local, a partir da localidade escolhida. */
  function valoresLocal(cat, paisId, loc) {
    loc = loc || {};
    var p = cat && (cat.paises || []).filter(function (x) { return x.id === paisId; })[0];
    var paisNome = p ? p.nome : '';
    var municipio = loc.municipio || loc.cidade || '';
    var estado = loc.estado || loc.regiao || '';
    var uf = loc.uf || estado;
    var lugar = loc.lugar || municipio || estado || paisNome;
    var partes = [];
    if (loc.lugar && loc.lugar !== municipio) partes.push(loc.lugar);
    if (municipio) partes.push(municipio + (paisId === 'BR' && loc.uf ? ' (' + loc.uf + ')' : ''));
    else if (estado) partes.push(estado);
    if (paisId !== 'BR' && municipio && estado) partes.push(estado);
    var local = partes.join(', ') || paisNome;
    return { municipio: municipio || lugar, uf: uf || estado, estado: estado || uf, regiao: estado || uf, lugar: lugar, local: local, pais: paisNome };
  }
  /** Resolve os marcadores estáticos (local + glossário). Os dinâmicos ficam. */
  function resolverEstatico(texto, valores) {
    if (typeof texto !== 'string' || texto.indexOf('{') < 0) return texto;
    return texto.replace(RE, function (m, k, pos) {
      if (!Object.prototype.hasOwnProperty.call(valores, k)) return m;
      var v = String(valores[k]);
      return inicioDeFrase(texto, pos) ? capitalizar(v) : v;
    });
  }
  /** Aplica resolverEstatico a todos os textos de um objeto (cópia profunda). */
  function resolverTudo(obj, valores) {
    if (typeof obj === 'string') return resolverEstatico(obj, valores);
    if (Array.isArray(obj)) return obj.map(function (x) { return resolverTudo(x, valores); });
    if (obj && typeof obj === 'object') {
      var o = {};
      for (var k in obj) o[k] = resolverTudo(obj[k], valores);
      return o;
    }
    return obj;
  }
  function marcadores(texto) {
    var out = [], m;
    if (typeof texto !== 'string') return out;
    RE.lastIndex = 0;
    while ((m = RE.exec(texto))) out.push(m[1]);
    return out;
  }

  /* ---------------- calendário ---------------- */
  function diasTotal(s) {
    var f = s && s.formato || {};
    return Math.max(2, +f.dias_virtuais || 21);
  }
  /** Dias padrão dos cenários: do dia 1 até perto do fim, deixando o último dia ao hotwash.
      ref/refN: dias que o modelo traz para um calendário de refN dias (escalados para n). */
  function diasPadrao(n, k, ref, refN) {
    var out = [], i;
    if (!k) return out;
    if (ref && ref.length === k && ref.every(function (d) { return d > 0; })) {
      refN = Math.max(refN || 21, Math.max.apply(null, ref) + 1);
      for (i = 0; i < k; i++) out.push(Math.max(1, Math.min(n - 1, 1 + Math.round((ref[i] - 1) * (n - 1) / (refN - 1)))));
    } else {
      var ultimo = Math.max(1, Math.round((n - 1) * 0.82));
      for (i = 0; i < k; i++) out.push(k === 1 ? 1 : 1 + Math.round(i * (ultimo - 1) / (k - 1)));
    }
    for (i = 1; i < k; i++) if (out[i] <= out[i - 1]) out[i] = out[i - 1] + 1;
    return out;
  }
  function dataDoDia(s, dia) {
    var f = s && s.formato || {};
    var base = /^\d{4}-\d{2}-\d{2}$/.test(f.data_historia || '') ? f.data_historia : null;
    if (!base) return '';
    var t = Date.parse(base + 'T12:00:00Z') + (dia - 1) * 864e5;
    var d = new Date(t);
    return ('0' + d.getUTCDate()).slice(-2) + '/' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '/' + d.getUTCFullYear();
  }
  /** Fase do surto num dia, pelos cenários já passados. */
  function fase(s, dia) {
    var cen = (s && s.cenarios || []).filter(function (c) { return +c.dia > 0; });
    var k = cen.length;
    if (!k) return 'resposta';
    if (dia < +cen[0].dia) return 'deteccao';
    var idx = 0;
    cen.forEach(function (c, i) { if (+c.dia <= dia) idx = i; });
    if (idx === k - 1 && (dia > +cen[k - 1].dia || k === 1)) return k === 1 ? 'investigacao' : 'encerramento';
    if (idx === 0) return 'investigacao';
    if (idx === 1) return 'resposta';
    return 'controle';
  }

  /* ---------------- curva do surto ---------------- */
  var FORMAS = { crescente: [7, 0.85], propagada: [9, 0.5], pos_evento: [11, 0.42], prolongada: [8, 0.35], pontual: [22, 0.12] };
  function fracao(forma, t) {
    var p = FORMAS[forma] || FORMAS.propagada;
    var f = function (x) { return 1 / (1 + Math.exp(-p[0] * (x - p[1]))); };
    var a = f(0), b = f(1);
    return (f(t) - a) / (b - a);
  }
  function populacao(s) { return Math.max(0, +(s && s.territorio && s.territorio.populacao) || 0); }
  /** Total de casos ao fim do calendário. */
  function totalCasos(s) {
    var c = s && s.curva;
    if (!c) return 0;
    var pop = populacao(s);
    var total;
    if (c.escala === 'populacao') {
      total = Math.round(pop * (+c.taxa_100k || 0) / 1e5);
      total = Math.max(+c.min_total || 1, Math.min(+c.max_total || Infinity, total));
    } else total = +c.total || 0;
    if (pop) total = Math.min(total, pop);
    return total;
  }
  /** Série dia a dia: [{dia, casos, casos_novos, internados, obitos, incidencia}] (vazia sem curva). */
  function serie(s) {
    var c = s && s.curva;
    var n = diasTotal(s);
    if (!c || !c.forma) return [];
    var pop = populacao(s), total = totalCasos(s), out = [], antes = 0, i;
    var cen = (s.cenarios || []).filter(function (x) { return +x.dia > 0; });
    var atraso = Math.max(0, +c.atraso_obito || 0);
    var acums = [];
    for (var d = 1; d <= n; d++) {
      var acum;
      if (c.forma === 'esporadica') {
        acum = 0;
        var passos = c.passos || [];
        cen.forEach(function (x, j) { if (+x.dia <= d) acum += +(passos[j] != null ? passos[j] : 0); });
      } else {
        acum = Math.round(total * fracao(c.forma, n > 1 ? (d - 1) / (n - 1) : 1));
        if (d === 1) acum = Math.max(acum, Math.min(total, c.inicio == null ? 1 : +c.inicio));
      }
      acum = Math.max(acum, antes);
      acums.push(acum);
      antes = acum;
    }
    antes = 0;
    for (d = 1; d <= n; d++) {
      var a = acums[d - 1];
      var base = d - 1 - atraso >= 0 ? acums[d - 1 - atraso] : 0;
      var internados = Math.round(a * (+c.internacao || 0));
      var obitos = Math.min(a, Math.floor(base * (+c.obito || 0) + 1e-9));
      if (c.obitos_min && a > 0 && d >= (+c.obitos_dia || 1)) obitos = Math.max(obitos, Math.min(a, +c.obitos_min));
      out.push({ dia: d, casos: a, casos_novos: a - antes, internados: internados, obitos: obitos, incidencia: pop ? a / pop * 1e5 : 0 });
      antes = a;
    }
    for (i = 0; i < out.length; i++) out[i].data = dataDoDia(s, out[i].dia);
    return out;
  }
  function noDia(s, dia, cache) {
    var ser = cache || serie(s);
    var d = Math.max(1, Math.min(diasTotal(s), +dia || 1));
    return ser[d - 1] || { dia: d, casos: 0, casos_novos: 0, internados: 0, obitos: 0, incidencia: 0, data: dataDoDia(s, d) };
  }
  /** Resolve os marcadores dinâmicos de um texto para um dia. */
  function resolver(texto, s, dia, cache) {
    if (typeof texto !== 'string' || texto.indexOf('{') < 0) return texto;
    var v = null;
    return texto.replace(RE, function (m, k) {
      if (DINAMICOS.indexOf(k) < 0) return m;
      if (!v) v = noDia(s, dia, cache);
      if (k === 'casos') return num(v.casos);
      if (k === 'casos_novos') return num(v.casos_novos);
      if (k === 'internados') return num(v.internados);
      if (k === 'obitos') return num(v.obitos);
      if (k === 'incidencia') return dec(v.incidencia, 1);
      if (k === 'populacao') return num(populacao(s));
      if (k === 'dia') return String(Math.max(1, +dia || 1));
      if (k === 'data') return v.data || ('dia ' + (Math.max(1, +dia || 1)));
      if (k === 'dias_total') return String(diasTotal(s));
      return m;
    });
  }
  /** Resolve recursivamente um objeto (cenário, inject…) para um dia. */
  function resolverObj(obj, s, dia, cache) {
    if (typeof obj === 'string') return resolver(obj, s, dia, cache);
    if (Array.isArray(obj)) return obj.map(function (x) { return resolverObj(x, s, dia, cache); });
    if (obj && typeof obj === 'object') {
      var o = {};
      for (var k in obj) o[k] = resolverObj(obj[k], s, dia, cache);
      return o;
    }
    return obj;
  }
  /** Texto curto do boletim de um dia. */
  function boletim(s, dia, cache) {
    var c = s && s.curva;
    if (!c || !c.forma) return null;
    var v = noDia(s, dia, cache);
    var rot = c.rotulo || 'casos notificados';
    return {
      dia: v.dia, data: v.data, casos: v.casos, casos_novos: v.casos_novos, internados: v.internados, obitos: v.obitos,
      incidencia: v.incidencia, rotulo: rot, populacao: populacao(s),
      texto: num(v.casos) + ' ' + rot + ' (' + num(v.casos_novos) + __(' novos)') +
        (c.internacao ? ' · ' + num(v.internados) + __(' internados') : '') + ' · ' + num(v.obitos) + __(' óbitos') +
        (populacao(s) ? ' · ' + dec(v.incidencia, 1) + __(' por 100 mil hab.') : '')
    };
  }

  /* ---------------- regras do território ---------------- */
  function condicaoBate(regra, s, categoria) {
    var q = regra.quando || {};
    var t = s.territorio || {};
    var cats = regra.categorias || '*';
    if (cats !== '*' && cats.indexOf(categoria) < 0) return false;
    if (regra.emergencias && regra.emergencias.indexOf(s.emergencia) < 0) return false;
    for (var k in q) {
      if (k === 'populacao_min') { if (populacao(s) < q[k]) return false; continue; }
      if (k === 'populacao_max') { if (populacao(s) > q[k]) return false; continue; }
      var val = k === 'pais' ? s.pais : t[k];
      var aceita = Array.isArray(q[k]) ? q[k] : [q[k]];
      if (aceita.indexOf(val) < 0) return false;
    }
    return true;
  }
  function cenarioAlvo(s, onde) {
    var cen = s.cenarios || [];
    if (!cen.length) return [];
    if (onde === 'todos') return cen.slice();
    if (onde === 'primeiro') return [cen[0]];
    if (onde === 'segundo') return [cen[Math.min(1, cen.length - 1)]];
    if (onde === 'ultimo') return [cen[cen.length - 1]];
    if (onde === 'meio') return [cen[Math.floor((cen.length - 1) / 2) + (cen.length > 2 ? 1 : 0)] || cen[cen.length - 1]];
    if (typeof onde === 'number') return [cen[Math.min(onde, cen.length - 1)]];
    return [cen[Math.min(1, cen.length - 1)]];
  }
  /**
   * Tira o que as regras puseram antes (as marcas ficam em territorio.auto).
   * Um texto automático que a pessoa editou ou apagou já não é encontrado:
   * fica marcado como «mexido» e as regras não o voltam a pôr.
   */
  function removerAuto(s) {
    var auto = (s.territorio && s.territorio.auto) || [];
    var manter = [];
    auto.forEach(function (a) {
      if (a.mexido) { manter.push(a); return; }
      var tira = function (lista, igual) { var i = lista.findIndex(igual); if (i >= 0) { lista.splice(i, 1); return true; } return false; };
      var achou = false;
      if (a.lista === 'contexto') {
        var ci = s.cenario_inicial || {};
        var linhas = String(ci.contexto || '').split('\n');
        achou = linhas.indexOf(a.texto) >= 0;
        ci.contexto = linhas.filter(function (l) { return l !== a.texto; }).join('\n');
      } else if (a.lista === 'checklist') achou = tira(s.checklist || [], function (x) { return x.item === a.texto && x.cenario === a.cenario; });
      else if (a.lista === 'tarefas') achou = tira(s.tarefas || [], function (x) { return x.texto === a.texto && x.fase === a.fase; });
      else {
        var c = (s.cenarios || []).filter(function (x) { return x.id === a.cenario; })[0];
        if (c && a.lista === 'injects') achou = tira(c.injects || [], function (x) { return x.texto === a.texto; });
        else if (c && (a.lista === 'acoes_esperadas' || a.lista === 'reserva')) achou = tira(c[a.lista] || [], function (x) { return x === a.texto; });
        else if (!c) achou = true; // o cenário já não existe: nada a guardar
      }
      if (!achou) manter.push(Object.assign({}, a, { mexido: true }));
    });
    if (s.territorio) s.territorio.auto = manter;
    return s;
  }
  /**
   * Aplica as regras do território ao conteúdo (tira antes o automático antigo).
   * valores: marcadores estáticos (local + glossário) para resolver o texto das regras.
   */
  function aplicarRegras(s, regras, categoria, valores) {
    s.territorio = s.territorio || {};
    removerAuto(s);
    var mexidos = s.territorio.auto || [];
    var auto = [];
    var R = function (t) { return resolverEstatico(t, valores || {}); };
    var foiMexido = function (regra, lista, cenario, txt) {
      return mexidos.some(function (m) { return m.regra === regra && m.lista === lista && (m.cenario || '') === (cenario || '') && m.texto === txt; });
    };
    (regras || []).forEach(function (r) {
      if (!condicaoBate(r, s, categoria)) return;
      if (r.contexto) {
        var ci = s.cenario_inicial = s.cenario_inicial || {};
        var txt = R(r.contexto);
        var linhas = String(ci.contexto || '').split('\n').filter(Boolean);
        if (linhas.indexOf(txt) < 0 && !foiMexido(r.id, 'contexto', '', txt)) { linhas.push(txt); ci.contexto = linhas.join('\n'); auto.push({ regra: r.id, lista: 'contexto', texto: txt }); }
      }
      (r.acoes || []).forEach(function (a) {
        cenarioAlvo(s, a.cenario).forEach(function (c) {
          var txt = R(a.texto);
          c.acoes_esperadas = c.acoes_esperadas || [];
          if (c.acoes_esperadas.indexOf(txt) >= 0 || foiMexido(r.id, 'acoes_esperadas', c.id, txt)) return;
          c.acoes_esperadas.push(txt);
          auto.push({ regra: r.id, lista: 'acoes_esperadas', cenario: c.id, texto: txt });
        });
      });
      (r.reserva || []).forEach(function (a) {
        cenarioAlvo(s, a.cenario).forEach(function (c) {
          var txt = R(a.texto);
          c.reserva = c.reserva || [];
          if (c.reserva.indexOf(txt) >= 0 || foiMexido(r.id, 'reserva', c.id, txt)) return;
          c.reserva.push(txt);
          auto.push({ regra: r.id, lista: 'reserva', cenario: c.id, texto: txt });
        });
      });
      (r.injects || []).forEach(function (a) {
        cenarioAlvo(s, a.cenario).forEach(function (c) {
          c.injects = c.injects || [];
          if (c.injects.length >= 8) return;
          var txt = R(a.texto);
          if (c.injects.some(function (x) { return x.texto === txt; }) || foiMexido(r.id, 'injects', c.id, txt)) return;
          c.injects.push({ tipo: a.tipo || 'outro', rotulo: R(a.rotulo || ''), origem: R(a.origem || ''), texto: txt });
          auto.push({ regra: r.id, lista: 'injects', cenario: c.id, texto: txt });
        });
      });
      (r.checklist || []).forEach(function (a) {
        var alvo = a.cenario === 'T' ? [{ id: 'T' }] : cenarioAlvo(s, a.cenario);
        alvo.forEach(function (c) {
          var txt = R(a.item);
          s.checklist = s.checklist || [];
          if (s.checklist.some(function (x) { return x.item === txt; }) || foiMexido(r.id, 'checklist', c.id, txt)) return;
          s.checklist.push({ cenario: c.id, item: txt });
          auto.push({ regra: r.id, lista: 'checklist', cenario: c.id, texto: txt });
        });
      });
      (r.tarefas || []).forEach(function (a) {
        var txt = R(a.texto);
        s.tarefas = s.tarefas || [];
        if (s.tarefas.some(function (x) { return x.texto === txt; }) || foiMexido(r.id, 'tarefas', '', txt)) return;
        s.tarefas.push({ fase: a.fase, texto: txt });
        auto.push({ regra: r.id, lista: 'tarefas', fase: a.fase, texto: txt });
      });
    });
    s.territorio.auto = mexidos.concat(auto);
    return s;
  }

  /* ---------------- tarefa do dia ---------------- */
  function tarefaDoDia(s, dia, biblioteca, categoria) {
    var f = fase(s, dia);
    var lista = [];
    var b = biblioteca || {};
    (b.geral && b.geral[f] || []).forEach(function (t) { lista.push(t); });
    (b[categoria] && b[categoria][f] || []).forEach(function (t) { lista.push(t); });
    (s.tarefas || []).forEach(function (t) { if (!t.fase || t.fase === f) lista.push(t.texto); });
    if (!lista.length) lista.push(__('Registrem o que o grupo decidiu hoje e o que fica para amanhã.'));
    return { fase: f, fase_nome: __(NOME_FASE[f]), texto: lista[(dia * 7 + 3) % lista.length] };
  }

  /** Faixa do território (para a mesa, o celular e os documentos). */
  function resumoTerritorio(s, cat) {
    var t = s && s.territorio || {};
    var tc = cat && cat.territorio || {};
    var nomeDe = function (lista, id) { var x = (lista || []).filter(function (o) { return o.id === id; })[0]; return x ? __(x.nome) : ''; };
    var conds = (tc.condicoes || []).map(function (c) {
      var o = (c.opcoes || []).filter(function (x) { return x.id === t[c.id]; })[0];
      return o ? { id: c.id, nome: __(c.nome), icone: c.icone, valor: o.id, texto: __(o.curto || o.nome), critico: c.opcoes.indexOf(o) > 0 } : null;
    }).filter(Boolean);
    return {
      abrangencia: nomeDe(tc.abrangencias, t.abrangencia), zona: nomeDe(tc.zonas, t.zona),
      populacao: populacao(s), populacao_txt: populacao(s) ? num(populacao(s)) + ' hab.' : '', condicoes: conds
    };
  }

  return {
    DINAMICOS: DINAMICOS, GLOSSARIO_CHAVES: GLOSSARIO_CHAVES, LOCAIS_CHAVES: LOCAIS_CHAVES, FASES: FASES, NOME_FASE: NOME_FASE,
    num: num, dec: dec, glossario: glossario, valoresLocal: valoresLocal, resolverEstatico: resolverEstatico, resolverTudo: resolverTudo,
    marcadores: marcadores, diasTotal: diasTotal, diasPadrao: diasPadrao, dataDoDia: dataDoDia, fase: fase, fracao: fracao,
    totalCasos: totalCasos, serie: serie, noDia: noDia, resolver: resolver, resolverObj: resolverObj, boletim: boletim,
    condicaoBate: condicaoBate, aplicarRegras: aplicarRegras, removerAuto: removerAuto, tarefaDoDia: tarefaDoDia,
    resumoTerritorio: resumoTerritorio, populacao: populacao
  };
});
