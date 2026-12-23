/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — painel da equipa de gestão.
   Condução (facilitador/controlador) · Relatoria · Avaliação · Participantes
   · Relatório e documentos. Exige a chave da equipa (no endereço, após #k=).
   ========================================================================== */
(function (U, A, CENAS, ETAPA, DIA) {
  'use strict';
  var esc = U.esc, $ = U.$, $$ = U.$$;
  var SIM = window.SIM || {};
  var API = '/api/s/' + SIM.slug;
  var CHAVE = U.chaveDaURL();
  var app = $('#app');
  var S = { v: null, aba: U.lembra('aba.' + SIM.slug) || 'conducao', cenRel: null, pendente: false, sondagem: null, autor: U.lembra('autor') || '' };
  var ABAS = [['conducao', __('Condução'), 'tela'], ['relatoria', __('Relatoria'), 'prancheta'], ['avaliacao', __('Avaliação'), 'check'], ['participantes', __('Participantes'), 'equipe'], ['relatorio', __('Relatório e documentos'), 'impressora']];

  if (!CHAVE) {
    app.innerHTML = __('<div class="pagina estreita" style="padding-top:60px"><div class="cartao cantos"><div class="cartao-corpo" style="padding:26px"><img src="/r/img/dotlab.png" style="height:56px" alt="dotLAB Brazil"><h2 style="margin-top:12px">Falta a chave da equipe</h2><p>Abra o painel pelo endereço que o construtor mostra depois de publicar (termina em <b>#k=…</b>).</p></div></div></div>');
    return;
  }
  function cab() { return { 'X-Chave': CHAVE }; }
  function post(rota, corpo) { return U.api('POST', API + '/' + rota, corpo, cab()).then(function (r) { S.sondagem.forcar(); return r; }).catch(function (e) { U.toast(e.message, 'erro'); throw e; }); }

  U.catalogo().then(function () {
    app.innerHTML = __('<div class="faixa-ex">EQUIPE DE GESTÃO · <b>NÃO PROJETAR</b> · EXERCÍCIO — NÃO É REAL</div>') +
      __('<header class="sala-topo"><div class="sala-topo-in" style="max-width:1300px"><img src="/r/img/dotlab-branco.png" alt="dotLAB Brazil" style="height:44px">') +
      '<div class="tit" id="e-tit">…<small id="e-etapa"></small></div><span class="crono" id="e-crono"></span>' + I18N.seletor('compacto escuro') + '</div><div class="progresso"><i id="prog"></i></div></header>' +
      '<main class="pagina" style="max-width:1300px"><div id="e-grav"></div><div class="abas" id="abas"></div><div id="aba"></div></main>' + U.rodape();
    S.sondagem = U.sondar({
      url: function () { return API + '/equipe'; }, cabecalhos: cab, intervalo: 2500,
      aoMudar: function (v) { S.v = v; topo(); if (ocupado()) S.pendente = true; else desenharAba(); },
      aoIgual: function (d) { gravacao(d.gravacao); },
      aoErro: function (e) { if (e.status === 403) { S.sondagem.parar(); app.innerHTML = __('<div class="pagina estreita"><div class="aviso vermelho">Chave da equipe inválida.</div></div>'); } }
    });
  });
  /* não redesenha a aba enquanto alguém escreve nela (redesenha ao sair do campo) */
  function ocupado() { var a = document.activeElement; return a && $('#aba') && $('#aba').contains(a) && /INPUT|TEXTAREA/.test(a.tagName); }
  app.addEventListener('focusout', function () { setTimeout(function () { if (S.pendente && !ocupado()) { S.pendente = false; desenharAba(); } }, 150); });

  function gravacao(g) {
    var el = $('#e-grav'); if (!el) return;
    el.innerHTML = g && g.erro ? '<div class="aviso vermelho">' + U.icone('alerta', 18) + ' ' + esc(g.erro) + '</div>' : '';
  }
  function abas() {
    if (S.v && S.v.modo === 'dias') return [['calendario', __('Calendário'), 'calendario']].concat(ABAS.slice(1));
    return ABAS;
  }
  function topo() {
    var v = S.v;
    document.title = __('Equipe · ') + (v.titulo || '');
    $('#e-tit').firstChild.nodeValue = v.titulo;
    if (v.modo === 'dias' && v.dias_mesa) {
      var dm = v.dias_mesa;
      $('#e-etapa').textContent = (dm.aberto ? __('Modo em dias · dia real ') + dm.dia_real + __(' · até ') + dm.por_dia + __(' dias por dia real') + (dm.pausado ? ' · EM PAUSA' : '') : __('Modo em dias · calendário fechado')) + (v.suspenso ? ' · SUSPENSO' : '');
      var feitos = dm.grupos.reduce(function (a, g) { return a + g.ultimo; }, 0);
      $('#prog').style.width = (100 * feitos / Math.max(1, dm.total * dm.grupos.length)).toFixed(1) + '%';
      if (S.aba === 'conducao') S.aba = 'calendario';
    } else {
      $('#e-etapa').textContent = v.etapa.titulo + ' · ' + (v.etapa.indice + 1) + '/' + v.etapa.total + (v.suspenso ? ' · SUSPENSO' : '');
      $('#prog').style.width = (100 * v.etapa.indice / Math.max(1, v.etapa.total - 1)).toFixed(1) + '%';
      if (S.aba === 'calendario') S.aba = 'conducao';
    }
    var nl = v.lacunas.length;
    $('#abas').innerHTML = abas().map(function (a) {
      var extra = a[0] === 'participantes' ? '<span class="cont" style="background:var(--grafite3)">' + v.participantes.length + '</span>' : (a[0] === 'avaliacao' && nl ? '<span class="cont">' + nl + '</span>' : '');
      return '<button class="' + (S.aba === a[0] ? 'ativo' : '') + '" data-aba="' + a[0] + '">' + U.icone(a[2], 16) + a[1] + extra + '</button>';
    }).join('');
    gravacao(v.gravacao);
    relogio();
  }
  function relogio() {
    var el = $('#e-crono'); if (!el || !S.v) return;
    var c = U.crono(S.v.crono, S.sondagem ? S.sondagem.desvio : 0);
    if (!c) { el.innerHTML = ''; return; }
    el.className = 'crono ' + c.classe;
    el.innerHTML = '<span class="fase" style="color:#CFC9CA">' + esc(c.aviso) + '</span><span class="tempo">' + (S.v.crono.inicio ? c.texto : U.mmss(c.total)) + '</span>';
  }
  setInterval(relogio, 1000);

  function nomeCen(id) {
    if (id === 'T') return __('Transversal'); if (id === 'hotwash') return __('Hotwash');
    var i = S.v.conteudo.cenarios.findIndex(function (c) { return c.id === id; });
    return i >= 0 ? __('Cenário ') + (i + 1) : (id || __('Geral'));
  }
  function cenAtual() { var v = S.v; return v.etapa.c != null ? v.conteudo.cenarios[v.etapa.c] : null; }

  function desenharAba() {
    if (!S.v) return;
    var el = $('#aba');
    var y = window.scrollY;
    el.innerHTML = ({ conducao: abaConducao, calendario: abaCalendario, relatoria: abaRelatoria, avaliacao: abaAvaliacao, participantes: abaParticipantes, relatorio: abaRelatorio }[S.aba] || (S.v.modo === 'dias' ? abaCalendario : abaConducao))();
    window.scrollTo(0, y);
  }

  /* ---------------- calendário (modo em dias) ---------------- */
  function abaCalendario() {
    var v = S.v, dm = v.dias_mesa, c = v.conteudo;
    var h = '<div class="grade-cal"><div>';
    h += '<div class="cartao"><div class="cartao-barra">' + U.icone('calendario', 20) + __('<h3>Calendário</h3></div><div class="cartao-corpo">');
    if (!dm.aberto) {
      h += '<p style="margin-top:0">' + dm.total + __(' dias da história em pelo menos ') + dm.dias_reais_min + __(' dias reais: cada grupo pode avançar até <b>') + dm.por_dia + __(' dias por dia real</b>. Ao abrir, o dia 1 aparece para todos e o primeiro dia real começa hoje (fuso ') + esc(dm.fuso) + ').</p>' +
        '<button class="bt pri grande" data-c="abrir_calendario">' + U.icone('calendario', 18) + __(' Abrir o calendário</button>');
    } else {
      h += __('<div class="lin" style="margin-bottom:10px"><span class="chip escuro">Dia real ') + dm.dia_real + __('</span><span class="chip">até ') + dm.por_dia + __(' dias por dia real</span>') + (dm.extra ? '<span class="chip azul">+' + dm.extra + ' liberados a todos</span>' : '') +
        (dm.pausado ? __('<span class="chip amarelo">Em pausa desde ') + esc(new Date(dm.pausado_em).toLocaleString('pt-BR')) + '</span>' : __('<span class="chip">o próximo dia real começa à meia-noite</span>')) + '</div>' +
        '<div class="lin"><button class="bt" data-c="' + (dm.pausado ? 'retomar_calendario' : 'pausar_calendario') + '">' + (dm.pausado ? __('▶ Retomar o calendário') : __('⏸ Pausar o calendário')) + '</button>' +
        __('<span class="esp"></span><span class="suave" style="font-weight:800">Liberar a todos:</span><button class="bt peq" data-c="liberar_dias" data-dias="1">+1 dia</button><button class="bt peq" data-c="liberar_dias" data-dias="3">+3</button><button class="bt peq" data-c="liberar_dias" data-dias="7">+7</button><button class="bt peq escuro" data-c="liberar_dias" data-dias="fim">Até o fim</button></div>');
      h += __('<details style="margin-top:12px"><summary class="suave" style="cursor:pointer;font-weight:700">Recomeçar do zero</summary><p class="suave" style="margin:8px 0">Fecha o calendário e apaga as conclusões de todos os grupos (para um ensaio ou para recomeçar). As respostas já enviadas ficam salvas. Para uma turma nova, use «Nova aplicação» no construtor.</p><button class="bt peq leve" data-c="zerar_calendario">Zerar o calendário</button></details>');
    }
    h += '</div></div>';
    h += '<div class="cartao"><div class="cartao-barra">' + U.icone('equipe', 20) + __('<h3>Os grupos</h3></div><div class="cartao-corpo">') + DIA.corrida(dm, dm.aberto) + '</div></div>';
    h += '<div class="cartao"><div class="cartao-barra">' + U.icone('balao', 20) + __('<h3>Últimas respostas</h3></div><div class="cartao-corpo"><div class="contribs">') + (dm.recentes.length ? dm.recentes.map(function (k) {
      return '<div class="contrib"><div class="bolha"><b>' + esc(k.nome) + ' <small>· ' + esc(k.grupo || '') + ' · dia ' + k.dia + (k.tipo === 'tarefa' ? ' · tarefa' : k.tipo === 'hotwash' ? ' · hotwash' : ' · pergunta ' + (k.pergunta + 1)) + '</small></b><br>' + esc(k.texto) + '</div></div>';
    }).join('') : __('<p class="suave">Ainda sem respostas.</p>')) + '</div></div></div>';
    h += '</div><div>';
    if (dm.serie.length) h += '<div class="cartao"><div class="cartao-barra">' + U.icone('grafico', 20) + __('<h3>Curva do surto</h3></div><div class="cartao-corpo">') + DIA.curva(dm.serie, dm.total, dm.max_dia, dm.cenarios) + __('<p class="suave" style="font-size:13px;margin:0">Até o dia ') + dm.max_dia + __(' (o grupo mais adiantado). Total previsto no fim: ') + DIA.num(dm.serie_total) + ' ' + esc(dm.rotulo) + '.</p></div></div>';
    h += '<div class="cartao"><div class="cartao-barra">' + U.icone('cadeado', 20) + __('<h3>Guia do facilitador por cenário</h3></div><div class="cartao-corpo">') + c.cenarios.map(function (x, i) {
      return __('<details class="guia-dia"><summary><b>Dia ') + x.dia + __(' · Cenário ') + (i + 1) + '</b> ' + esc(x.titulo) + '</summary>' +
        __('<div class="rot">Perguntas de reserva</div><ul>') + (x.reserva || []).map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>' +
        __('<div class="rot">Ações esperadas (o grupo vê depois de concluir o dia)</div><ul>') + (x.acoes_esperadas || []).map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>' +
        (x.observar ? __('<div class="rot">Observar</div><p>') + esc(x.observar) + '</p>' : '') + '</details>';
    }).join('') + '</div></div>';
    h += '<div class="cartao"><div class="cartao-barra">' + U.icone('globo', 20) + __('<h3>Território</h3></div><div class="cartao-corpo">') + DIA.faixa(v.territorio) + '</div></div>';
    return h + '</div></div>';
  }

  /* ---------------- condução ---------------- */
  function abaConducao() {
    var v = S.v, x = cenAtual();
    var h = '<div class="conducao"><div class="roteiro">' + v.roteiro.map(function (r, i) {
      return '<button class="' + (i === v.etapa.indice ? 'atual' : (i < v.etapa.indice ? 'feito' : '')) + '" data-ir="' + i + '"><span class="pt"></span>' + esc(r.titulo) + '</button>';
    }).join('') + '</div><div style="display:grid;gap:14px">';
    var c = v.cenario;
    h += __('<div class="barra-ctrl"><button class="bt peq" data-c="voltar">◀ Voltar</button><button class="bt peq pri" data-c="avancar">Próxima etapa ▶</button>') +
      (c && v.etapa.tipo === 'situacao' && c.injects_total ? '<button class="bt peq" data-c="proximo_inject">' + U.icone('sino', 15) + __(' Mostrar inject (') + c.injects.length + '/' + c.injects_total + __(')</button><button class="bt peq leve" data-c="inject_anterior">Esconder último</button>') : '') +
      (v.crono ? '<button class="bt peq" data-c="tempo">' + (!v.crono.inicio ? __('⏵ Iniciar tempo') : v.crono.pausado_em ? __('⏵ Retomar tempo') : __('⏸ Pausar tempo')) + __('</button><button class="bt peq leve" data-c="mais_tempo">+5 min</button><button class="bt peq leve" data-c="zerar_tempo">Zerar</button>') : '') +
      '<span class="esp"></span><button class="bt peq ' + (v.suspenso ? 'verde' : 'escuro') + '" data-c="suspender">' + (v.suspenso ? __('▶ Retomar exercício') : __('⏸ Suspender')) + '</button>' +
      '<a class="bt peq" target="_blank" href="' + esc(v.links.mesa) + '">' + U.icone('tela', 15) + __(' Abrir a mesa</a></div>');
    h += '<div class="cartao"><div class="cartao-corpo">' + ETAPA.conteudo(v, 'equipe') + '</div></div>';
    if (x) {
      var injPendentes = (x.injects || []).slice((v.injects_mostrados || {})[x.id] || 0);
      h += '<div class="segredo-box"><h4>' + U.icone('cadeado', 18) + __(' Guia do facilitador · Cenário ') + (v.etapa.c + 1) + '</h4>' +
        (injPendentes.length && v.etapa.tipo === 'situacao' ? __('<div class="rot">Injects ainda por mostrar</div>') + injPendentes.map(U.inject).join('') : '') +
        (v.etapa.tipo === 'situacao' ? __('<div class="rot">Perguntas que vêm a seguir</div><ol>') + x.perguntas.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol>' : '') +
        __('<div class="rot">Perguntas de reserva</div><ul>') + (x.reserva || []).map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>' +
        __('<div class="rot">Ações esperadas (não ler ao grupo)</div><ul>') + (x.acoes_esperadas || []).map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>' +
        (x.observar ? __('<div class="rot">O que observar</div><p>') + esc(x.observar) + '</p>' : '') +
        ((x.capacidades || []).length ? __('<div class="rot">Capacidades avaliadas</div><p>') + esc(x.capacidades.join(' · ')) + '</p>' : '') +
        (x.fecho && v.etapa.tipo !== 'respostas' ? __('<div class="rot">Fechamento (para ler no fim)</div>') + ETAPA.paragrafos(x.fecho) : '') + '</div>';
    }
    if (v.etapa.tipo === 'abertura' || v.etapa.tipo === 'lobby') {
      h += '<div class="segredo-box"><h4>' + U.icone('cadeado', 18) + __(' Antes de começar</h4><p>Leia as regras em voz alta. A palavra-código para suspender o exercício é <b>«') + esc(v.palavra_codigo) + __('»</b>.</p><div class="rot">Equipe</div><ul>') +
        v.conteudo.papeis_aplicacao.map(function (p) { return '<li><b>' + esc(p.papel) + ':</b> ' + esc(p.responsavel || '—') + '</li>'; }).join('') + '</ul></div>';
    }
    return h + '</div></div>';
  }

  /* ---------------- relatoria ---------------- */
  function abaRelatoria() {
    var v = S.v, cens = v.conteudo.cenarios;
    var atual = S.cenRel || (cenAtual() ? cenAtual().id : (v.etapa.tipo === 'hotwash' ? 'hotwash' : (cens[0] && cens[0].id)));
    var h = '<div class="lin" style="margin-bottom:12px">' + cens.map(function (c, i) {
      return '<button class="bt peq' + (c.id === atual ? ' escuro' : '') + '" data-cenrel="' + c.id + __('">Cenário ') + (i + 1) + '</button>';
    }).join('') + '<button class="bt peq' + (atual === 'hotwash' ? ' escuro' : '') + __('" data-cenrel="hotwash">Hotwash</button>') +
      (v.modo === 'dias' ? '<button class="bt peq' + (atual === 'tarefa' ? ' escuro' : '') + __('" data-cenrel="tarefa">Tarefas do dia</button>') : '') + '<span class="esp"></span>' +
      '<label class="rot" style="margin:0">Relator(a)</label><input class="campo" style="width:200px" id="autor" value="' + esc(S.autor) + __('" placeholder="seu nome"></div>');
    if (atual === 'tarefa') {
      var tk = (v.contribuicoes_todas || []).filter(function (k) { return k.tipo === 'tarefa'; });
      var porDia = {};
      tk.forEach(function (k) { (porDia[k.dia] = porDia[k.dia] || []).push(k); });
      S.cenRelAtual = atual;
      return h + (Object.keys(porDia).length ? Object.keys(porDia).map(Number).sort(function (a, b) { return a - b; }).map(function (d) {
        return '<div class="cartao" style="margin-bottom:12px"><div class="cartao-barra">' + U.icone('prancheta', 18) + __('<h3>Dia ') + d + '</h3></div><div class="cartao-corpo"><div class="contribs">' +
          porDia[d].map(function (x) { return '<div class="contrib"><div class="bolha"><b>' + esc(x.nome) + ' <small>· ' + esc(x.grupo || '') + '</small></b><br>' + esc(x.texto) + '</div></div>'; }).join('') + '</div></div></div>';
      }).join('') : __('<p class="suave">Ainda não há registros das tarefas do dia.</p>'));
    }
    var perguntas = atual === 'hotwash' ? v.conteudo.hotwash : ((cens.filter(function (c) { return c.id === atual; })[0] || {}).perguntas || []);
    var ds = v.decisoes.filter(function (d) { return d.cenario === atual; });
    var ks = (v.contribuicoes_todas || []).filter(function (k) { return k.cenario === atual; });
    h += __('<p class="suave" style="margin-top:0">Registre as decisões, os responsáveis e os prazos que o grupo define, pergunta a pergunta. As contribuições escritas pelos participantes no celular aparecem embaixo, como apoio.</p>');
    h += perguntas.map(function (q, k) {
      var dk = ds.filter(function (d) { return d.pergunta === k; }), kk = ks.filter(function (x) { return x.pergunta === k; });
      return '<div class="cartao" style="margin-bottom:12px"><div class="cartao-corpo"><div class="pergunta" style="border:0;padding:0;margin:0"><div class="q"><span class="num">' + (k + 1) + '</span><span>' + esc(q) + '</span></div></div>' +
        '<form data-form="decisao" data-pergunta="' + k + __('" class="lin" style="margin-top:10px;align-items:flex-end;flex-wrap:nowrap"><textarea class="campo" rows="2" placeholder="Decisão registrada (o quê, quem, prazo)"></textarea><button class="bt pri" type="submit">Registrar</button></form>') +
        '<div style="margin-top:10px">' + dk.map(registoDecisao).join('') + '</div>' +
        (kk.length ? '<details style="margin-top:6px"' + (v.modo === 'dias' ? ' open' : '') + '><summary class="suave" style="cursor:pointer;font-weight:800">' + kk.length + __(' contribuições dos participantes</summary><div class="contribs">') + kk.map(function (x) { return '<div class="contrib"><div class="bolha"><b>' + esc(x.nome) + ' <small>· ' + esc(x.grupo || '') + (x.dia ? ' · dia ' + x.dia : '') + '</small></b><br>' + esc(x.texto) + '</div></div>'; }).join('') + '</div></details>' : '') +
        '</div></div>';
    }).join('');
    var gerais = ds.filter(function (d) { return d.pergunta === '' || d.pergunta == null; });
    h += '<div class="cartao"><div class="cartao-barra">' + U.icone('prancheta', 20) + __('<h3>Síntese do ') + esc(nomeCen(atual)) + '</h3></div><div class="cartao-corpo">' +
      __('<form data-form="decisao" data-pergunta="" class="lin" style="align-items:flex-end;flex-wrap:nowrap"><textarea class="campo" rows="2" placeholder="Síntese lida pelo relator no fechamento do cenário"></textarea><button class="bt pri" type="submit">Registrar</button></form><div style="margin-top:10px">') + gerais.map(registoDecisao).join('') + '</div></div></div>';
    S.cenRelAtual = atual;
    return h;
  }
  function registoDecisao(d) {
    return '<div class="registo"><span class="t">' + esc(d.texto) + '<br><small>' + esc(d.autor) + ' · ' + new Date(d.criado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '</small></span><button class="mini apagar" data-apagar="decisoes" data-id="' + d.id + '">✕</button></div>';
  }

  /* ---------------- avaliação ---------------- */
  function grupoAval() {
    var v = S.v;
    if (v.modo !== 'dias') return '';
    var gs = v.dias_mesa.grupos.map(function (g) { return g.nome; });
    if (gs.indexOf(S.grupoAval) < 0) S.grupoAval = gs[0] || '';
    return S.grupoAval;
  }
  function abaAvaliacao() {
    var v = S.v, ck = v.conteudo.checklist, grupos = {};
    var ga = grupoAval();
    ck.forEach(function (it, i) { (grupos[it.cenario] = grupos[it.cenario] || []).push(i); });
    var ordem = v.conteudo.cenarios.map(function (c) { return c.id; }).concat(['T']);
    var h = '<div class="grade2" style="align-items:start;gap:16px"><div class="cartao"><div class="cartao-barra">' + U.icone('check', 20) + __('<h3>Lista de verificação') + (ga ? ' · ' + esc(ga) : '') + '</h3></div><div class="cartao-corpo">' +
      (ga ? '<div class="lin" style="margin-bottom:8px">' + v.dias_mesa.grupos.map(function (g) { return '<button class="bt peq' + (g.nome === ga ? ' escuro' : ' leve') + '" data-gaval="' + esc(g.nome) + '">' + esc(g.nome) + '</button>'; }).join('') + '</div>' : '') +
      __('<p class="suave" style="margin-top:0">0 não demonstrado · 1 parcialmente · 2 totalmente · N/A. O avaliador observa e não intervém.') + (ga ? __(' No modo em dias, avalia-se cada grupo.') : '') + '</p>';
    ordem.forEach(function (cid) {
      if (!grupos[cid]) return;
      h += '<h4 style="margin:14px 0 2px">' + esc(nomeCen(cid)) + '</h4>';
      grupos[cid].forEach(function (i) {
        var a = v.avaliacao.filter(function (x) { return x.item === i && (x.grupo || '') === ga; })[0] || {};
        h += '<div class="item-aval"><span>' + esc(ck[i].item) + '</span><span class="notas">' + ['0', '1', '2', 'NA'].map(function (n) {
          return '<button class="' + (a.nota === n ? 'sel' : '') + '" data-n="' + n + '" data-item="' + i + '">' + (n === 'NA' ? 'N/A' : n) + '</button>';
        }).join('') + '</span><input class="campo" data-obs="' + i + '" placeholder="Nota do avaliador (opcional)" value="' + esc(a.observacao || '') + '"></div>';
      });
    });
    h += '</div></div>';
    var funcoes = v.conteudo.funcoes_sgi.map(function (f) { return f.funcao; });
    h += '<div class="cartao"><div class="cartao-barra">' + U.icone('alerta', 20) + __('<h3>Registro de lacunas</h3><span class="chip">') + v.lacunas.length + '</span></div><div class="cartao-corpo">' +
      __('<p class="suave" style="margin-top:0">Sempre que a mesa disser «não temos isso», «não sei quem faz» ou «não está escrito». É esta lista, e não a pontuação, que alimenta o plano de melhoria.</p>') +
      __('<form data-form="lacuna"><div class="grade2" style="gap:8px"><div><label class="rot">Cenário</label><select class="campo" name="cenario">') + v.conteudo.cenarios.map(function (c, i) { return '<option value="' + c.id + '"' + (cenAtual() && cenAtual().id === c.id ? ' selected' : '') + __('>Cenário ') + (i + 1) + '</option>'; }).join('') + __('<option value="T">Transversal</option></select></div>') +
      __('<div><label class="rot">Função</label><select class="campo" name="funcao">') + funcoes.concat(['Outra']).map(function (f) { return '<option>' + esc(f) + '</option>'; }).join('') + '</select></div></div>' +
      __('<div style="margin-top:8px"><label class="rot">Seção do plano</label><input class="campo" name="secao_plano" placeholder="Ex.: POP do COESP, critérios de ativação"></div>') +
      __('<div style="margin-top:8px"><label class="rot">Lacuna</label><textarea class="campo" name="texto" rows="2" placeholder="O que falta, em uma frase"></textarea></div>') +
      __('<button class="bt pri" type="submit" style="margin-top:10px">Registrar lacuna</button></form><div style="margin-top:14px">') +
      v.lacunas.slice().reverse().map(function (l) { return '<div class="registo"><span class="t"><b>' + esc(nomeCen(l.cenario)) + ' · ' + esc(l.funcao) + '</b>' + (l.secao_plano ? ' · ' + esc(l.secao_plano) : '') + '<br>' + esc(l.texto) + '</span><button class="mini apagar" data-apagar="lacunas" data-id="' + l.id + '">✕</button></div>'; }).join('') +
      '</div></div></div></div>';
    return h;
  }

  /* ---------------- participantes ---------------- */
  function abaParticipantes() {
    var v = S.v;
    if (!v.participantes.length) return __('<div class="cartao"><div class="vazio">Ainda ninguém entrou. O QR code e o código estão na mesa.</div></div>');
    var porGrupo = {};
    v.participantes.forEach(function (p) { (porGrupo[p.grupo || __('Sem grupo')] = porGrupo[p.grupo || __('Sem grupo')] || []).push(p); });
    return Object.keys(porGrupo).map(function (g) {
      return '<div class="cartao" style="margin-bottom:14px"><div class="cartao-barra">' + U.icone('equipe', 20) + '<h3>' + esc(g) + '</h3><span class="chip">' + porGrupo[g].length + __('</span></div><div class="cartao-corpo"><table class="tabela-p"><thead><tr><th></th><th>Nome</th><th>Instituição</th><th>Função</th><th>Contribuições</th><th></th></tr></thead><tbody>') +
        porGrupo[g].map(function (p) {
          var n = (v.contribuicoes_todas || []).filter(function (k) { return k.participante === p.id; }).length;
          return '<tr><td class="c-rosto" style="width:46px">' + U.rosto(p, 40) + '</td><td class="c-nome"><b>' + esc(p.nome) + '</b></td><td class="c-inst">' + esc(p.instituicao) + '</td><td class="c-func">' + esc(p.funcao) + '</td><td class="c-n" data-rot="' + (n === 1 ? __('contribuição') : __('contribuições')) + '">' + n + '</td><td class="c-on"><span class="pessoa" style="border:0;padding:0"><span class="ponto' + (p.online ? ' on' : '') + '"></span>' + (p.online ? __('na sala') : __('ausente')) + '</span></td></tr>';
        }).join('') + '</tbody></table></div></div>';
    }).join('');
  }

  /* ---------------- relatório e documentos ---------------- */
  function abaRelatorio() {
    var v = S.v, base = SIM.base || '', k = '?k=' + CHAVE, L = v.links;
    var origens = [__('Hotwash'), __('Lista de verificação')].concat(v.lacunas.map(function (l) { return __('Lacuna: ') + l.texto.slice(0, 60); }));
    var h = '<div class="grade2" style="align-items:start;gap:16px"><div class="cartao"><div class="cartao-barra">' + U.icone('trofeu', 20) + __('<h3>Plano de melhoria</h3><span class="chip">') + v.melhoria.length + '</span></div><div class="cartao-corpo">' +
      __('<form data-form="melhoria"><label class="rot">Ação</label><textarea class="campo" name="acao" rows="2" placeholder="O que se vai fazer"></textarea>') +
      __('<div class="grade2" style="gap:8px;margin-top:8px"><div><label class="rot">Responsável</label><input class="campo" name="responsavel"></div><div><label class="rot">Prazo</label><input class="campo" name="prazo" placeholder="30 dias, 15/03/2027…"></div></div>') +
      __('<div style="margin-top:8px"><label class="rot">Origem</label><select class="campo" name="origem">') + origens.map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select></div>' +
      __('<button class="bt pri" type="submit" style="margin-top:10px">Adicionar ao plano</button></form><div style="margin-top:14px">') +
      v.melhoria.map(function (m) { return '<div class="registo"><span class="t"><b>' + esc(m.acao) + '</b><br><small>' + esc(m.responsavel || '—') + ' · ' + esc(m.prazo || 'sem prazo') + ' · ' + esc(m.origem || '') + '</small></span><button class="mini apagar" data-apagar="melhoria" data-id="' + m.id + '">✕</button></div>'; }).join('') + '</div></div></div>';
    h += '<div style="display:grid;gap:16px"><div class="cartao"><div class="cartao-barra">' + U.icone('impressora', 20) + __('<h3>Documentos</h3></div><div class="cartao-corpo"><div class="lin">') +
      [['relatorio', __('Relatório pós-exercício')], ['nota', __('Nota conceitual')], ['guia', __('Guia do facilitador')], ['participante', __('Material do participante')], ['ficha', __('Ficha do avaliador')]].map(function (d) {
        return '<a class="bt peq" target="_blank" href="' + base + '/imprimir/' + d[0] + k + '">' + esc(d[1]) + '</a>';
      }).join('') + '<a class="bt peq escuro" href="' + base + '/excel' + k + '">' + U.icone('tabela', 15) + ' Baixar Excel</a></div>' +
      __('<p class="suave" style="font-size:13px;margin:10px 0 0">O relatório junta participantes, decisões, avaliação, lacunas, hotwash e plano de melhoria. Para PDF: «Imprimir» → «Salvar como PDF».</p></div></div>') +
      '<div class="cartao"><div class="cartao-barra">' + U.icone('globo', 20) + __('<h3>Entrada dos participantes</h3></div><div class="cartao-corpo centro"><div class="kicker">Código da sala</div><div style="font-family:var(--titulo);font-size:44px;letter-spacing:.14em;color:var(--vermelho)">') + esc(v.meta.codigo) + '</div>' +
      '<div style="width:200px;margin:8px auto">' + U.qr(L.participante_rede || L.participante) + '</div><p class="suave" style="font-size:13px;margin:0">' + esc(L.participante_rede || L.participante) + '</p></div></div>' +
      '<div class="cartao"><div class="cartao-barra">' + U.icone('refresh', 20) + __('<h3>Nova aplicação</h3></div><div class="cartao-corpo"><p style="margin-top:0">Salva esta aplicação à parte') + (SIM.online ? ' (no banco)' : __(' (numa planilha)')) + __(' e limpa a sala (participantes, contribuições, avaliação). O conteúdo do simulado não muda.</p><button class="bt" data-nova="1">Começar uma nova aplicação</button></div></div></div></div>');
    return h;
  }

  /* ---------------- eventos ---------------- */
  function controlar(acao, extra) {
    var v = S.v;
    if (acao === 'abrir_calendario' && !confirm(__('Abrir o calendário agora? O dia 1 abre para todos os grupos e o primeiro dia real começa hoje.'))) return;
    if (acao === 'devolver_dia' && !confirm(__('Devolver o grupo «') + extra.grupo + __('» ao dia anterior? O último dia concluído volta a abrir.'))) return;
    if (acao === 'liberar_dias' && extra && extra.dias === 'fim' && !confirm(__('Liberar todos os dias que faltam?'))) return;
    if (acao === 'zerar_calendario' && !confirm(__('Zerar o calendário? Fecha o calendário e apaga as conclusões de todos os grupos. As respostas ficam salvas.'))) return;
    if (acao === 'tempo') acao = !v.crono || !v.crono.inicio ? 'iniciar_tempo' : v.crono.pausado_em ? 'retomar_tempo' : 'pausar_tempo';
    if (acao === 'suspender' && v.suspenso) acao = 'retomar';
    else if (acao === 'suspender') { var m = prompt(__('Motivo da suspensão (aparece em todas as telas):'), __('Emergência real — «') + v.palavra_codigo + '»'); if (m === null) return; extra = { motivo: m }; }
    post('controle', Object.assign({ acao: acao }, extra || {}));
  }
  app.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-aba],[data-c],[data-ir],[data-cenrel],[data-apagar],[data-n],[data-nova],[data-gaval]');
    if (!b) return;
    if (b.dataset.aba) { S.aba = b.dataset.aba; U.lembra('aba.' + SIM.slug, S.aba); topo(); desenharAba(); return; }
    if (b.dataset.c) { var ex = {}; if (b.dataset.dias) ex.dias = b.dataset.dias; if (b.dataset.grupo) ex.grupo = b.dataset.grupo; return controlar(b.dataset.c, ex); }
    if (b.dataset.ir) return post('controle', { acao: 'ir', etapa: +b.dataset.ir });
    if (b.dataset.cenrel) { S.cenRel = b.dataset.cenrel; desenharAba(); return; }
    if (b.dataset.apagar) { if (confirm(__('Apagar este registro?'))) post('apagar', { lista: b.dataset.apagar, id: b.dataset.id }); return; }
    if (b.dataset.gaval) { S.grupoAval = b.dataset.gaval; desenharAba(); return; }
    if (b.dataset.n) { var ga = grupoAval(), i = +b.dataset.item, a = S.v.avaliacao.filter(function (x) { return x.item === i && (x.grupo || '') === ga; })[0]; post('avaliar', { item: i, grupo: ga, nota: a && a.nota === b.dataset.n ? '' : b.dataset.n }); return; }
    if (b.dataset.nova) {
      if (!confirm(__('Salvar esta aplicação à parte e limpar a sala?'))) return;
      post('nova-aplicacao', {}).then(function (r) { U.toast(__('Aplicação salva em ') + r.resultado.arquivo, 'ok'); });
    }
  });
  app.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.dataset && t.dataset.obs != null) { var ga = grupoAval(), i = +t.dataset.obs, a = S.v.avaliacao.filter(function (x) { return x.item === i && (x.grupo || '') === ga; })[0]; post('avaliar', { item: i, grupo: ga, nota: a ? a.nota : '', observacao: t.value }); }
    if (t.id === 'autor') { S.autor = t.value.trim(); U.lembra('autor', S.autor); }
  });
  app.addEventListener('submit', function (ev) {
    var f = ev.target; ev.preventDefault();
    var tipo = f.dataset.form;
    var bt = f.querySelector('button[type=submit]');
    var limpar = function () { f.reset(); $$('textarea', f).forEach(function (t) { t.value = ''; }); };
    if (tipo === 'decisao') {
      var t = f.querySelector('textarea'); if (!t.value.trim()) return t.focus();
      bt.disabled = true;
      t.blur();
      post('decisao', { cenario: S.cenRelAtual, pergunta: f.dataset.pergunta === '' ? '' : +f.dataset.pergunta, texto: t.value, autor: S.autor || 'Relator(a)' }).then(limpar).catch(function () {}).then(function () { bt.disabled = false; });
    } else if (tipo === 'lacuna' || tipo === 'melhoria') {
      var dados = {}; $$('[name]', f).forEach(function (x) { dados[x.name] = x.value; });
      if (!(dados.texto || dados.acao || '').trim()) return;
      dados.autor = S.autor || (tipo === 'lacuna' ? 'Avaliador(a)' : '');
      bt.disabled = true;
      document.activeElement.blur();
      post(tipo, dados).then(limpar).catch(function () {}).then(function () { bt.disabled = false; });
    }
  });
})(window.U, window.ARTE, window.CENAS, window.ETAPA, window.DIA);
