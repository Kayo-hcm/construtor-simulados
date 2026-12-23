/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — o modo em dias (desenho partilhado).

   Usado pelo celular (o dia do grupo), pela mesa (a corrida dos grupos) e
   pelo painel da equipa (o calendário). Só usa o que o servidor já deixou
   sair: as ações esperadas de um cenário só chegam ao celular depois de o
   grupo concluir aquele dia.
   ========================================================================== */
window.DIA = (function (U, A) {
  'use strict';
  var esc = U.esc;
  function num(n) { return String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function dec(n) { return (+n || 0).toFixed(1).replace('.', ','); }

  /** Faixa do território: população e condições. */
  function faixa(t) {
    if (!t) return '';
    return '<div class="faixa-terr">' + (t.local ? '<span class="chip">' + U.icone('bandeira', 14) + esc(t.local) + '</span>' : '') +
      (t.populacao ? '<span class="chip escuro">' + num(t.populacao) + ' hab.</span>' : '') +
      (t.condicoes || []).map(function (c) { return '<span class="chip' + (c.critico ? ' amarelo' : '') + '">' + U.icone(c.icone, 14) + esc(c.texto) + '</span>'; }).join('') + '</div>';
  }

  /** Barras dos casos novos por dia (até ao dia visível). */
  function curva(serie, total, destaque, cenarios) {
    if (!serie || !serie.length) return '';
    total = Math.max(total || 0, serie.length);
    var max = Math.max.apply(null, serie.map(function (x) { return x.casos_novos; }).concat([1]));
    var w = 600, h = 120, bw = w / total;
    var cens = (cenarios || []).map(function (c) { return +c.dia; });
    var s = '<svg class="curva-dia" viewBox="0 0 ' + w + ' ' + h + __('" role="img" aria-label="Casos novos por dia">');
    for (var d = 1; d <= total; d++) {
      var x = serie[d - 1], xx = ((d - 1) * bw + 1).toFixed(1);
      if (!x) { s += '<rect x="' + xx + '" y="' + (h - 20) + '" width="' + Math.max(1, bw - 2).toFixed(1) + '" height="2" fill="#E4E1DE"/>'; continue; }
      var hh = Math.max(2, Math.round(x.casos_novos / max * (h - 30)));
      s += '<rect x="' + xx + '" y="' + (h - 18 - hh) + '" width="' + Math.max(1, bw - 2).toFixed(1) + '" height="' + hh + '" rx="2" fill="' + (d === destaque ? '#F72120' : cens.indexOf(d) >= 0 ? '#C8553D' : '#8A8486') + __('"><title>Dia ') + d + ': ' + x.casos_novos + ' novos · ' + x.casos + ' acumulados</title></rect>';
      if (d === 1 || d === total || d % Math.ceil(total / 10) === 0) s += '<text x="' + ((d - 1) * bw + bw / 2).toFixed(1) + '" y="' + (h - 4) + '" font-size="11" text-anchor="middle" fill="#8A8486">' + d + '</text>';
    }
    return s + '</svg>';
  }

  function boletim(b, dias, destaque) {
    if (!b) return '';
    return '<div class="boletim"><div class="bol-cab">' + U.icone('grafico', 20) + __('<b>Boletim do dia ') + b.dia + '</b>' + (b.data ? '<span class="suave">' + esc(b.data) + '</span>' : '') + '</div>' +
      '<div class="bol-num"><div><b>' + num(b.casos) + '</b><span>' + esc(b.rotulo) + '</span></div><div><b>+' + num(b.casos_novos) + '</b><span>novos hoje</span></div>' +
      '<div><b>' + num(b.internados) + __('</b><span>internados</span></div><div><b>') + num(b.obitos) + __('</b><span>óbitos</span></div>') +
      (b.populacao ? '<div><b>' + dec(b.incidencia) + __('</b><span>por 100 mil hab.</span></div>') : '') + '</div>' +
      (dias ? curva(dias.serie, dias.total, destaque, dias.cenarios) : '') + '</div>';
  }

  /** Faixa do calendário: dias concluídos, o dia aberto, os que faltam. */
  function calendario(d, cenDias) {
    var h = '<div class="cal-dias">';
    for (var i = 1; i <= d.total; i++) {
      var feito = i <= d.ultimo, atual = d.dia_atual === i, aberto = i <= d.limite, cen = cenDias.indexOf(i) >= 0, ult = i === d.total;
      var cls = feito ? 'feito' : atual ? 'atual' : aberto ? 'livre' : 'fechado';
      h += '<span class="' + cls + (cen ? ' cen' : '') + (ult ? ' hot' : '') + __('" title="Dia ') + i + (cen ? __(' · cenário') : ult ? ' · hotwash' : '') + (feito ? __(' · concluído') : !aberto ? __(' · ainda fechado') : '') + '">' + (feito ? '✓' : i) + '</span>';
    }
    return h + '</div>';
  }

  function contribs(lista, v, eu, dia, tipo, pergunta) {
    var ks = (lista || []).filter(function (k) { return k.dia === dia && k.tipo === tipo && (tipo === 'tarefa' || k.pergunta === pergunta); });
    if (!ks.length) return __('<p class="suave" style="font-size:13px;margin:6px 0">Ainda sem respostas do grupo.</p>');
    return ks.map(function (k) {
      var p = (v.participantes || []).filter(function (x) { return x.id === k.participante; })[0] || { nome: k.nome };
      var minha = eu && k.participante === eu.id;
      return '<div class="contrib' + (minha ? ' minha' : '') + '">' + U.rosto(p, 30) + '<div class="bolha"><b>' + esc(U.nomeCurto(k.nome)) + '</b><br>' + esc(k.texto) + '</div>' +
        (minha && dia === v.dias.dia_atual ? '<button class="apagar-c" data-acao="apagar-contrib" data-id="' + esc(k.id) + __('" title="Apagar">✕</button>') : '') + '</div>';
    }).join('');
  }
  function formulario(dia, tipo, pergunta, rotulo) {
    var chave = 'd' + dia + '-' + tipo + '-' + pergunta;
    return '<form class="f-contrib" data-acao="contribuir" data-dia="' + dia + '" data-pergunta="' + pergunta + '"><textarea class="campo" rows="2" data-rascunho="' + chave + '" placeholder="' + esc(rotulo || __('A resposta do grupo…')) + '"></textarea>' +
      '<button class="bt pri" type="submit">' + U.icone('seta', 16) + __(' Enviar</button></form>');
  }

  /** O conteúdo de um dia (celular). aberto = o dia atual do grupo, com formulários. */
  function conteudoDia(x, v, eu, aberto) {
    var d = v.dias, h = '';
    h += '<div class="etapa-cab"><span class="n">' + x.dia + __('</span><div><h2>Dia ') + x.dia + __(' de ') + d.total + (x.data ? ' · ' + esc(x.data) : '') + '</h2><small>' + esc(x.fase_nome || '') + (x.cenario ? __(' · Cenário ') + x.cenario.n : x.ultimo ? __(' · Hotwash') : __(' · Tarefa do dia')) + '</small></div></div>';
    if (x.inicial) {
      var i = x.inicial;
      h += __('<div class="inicial-grade" style="margin-top:12px"><div><b>Data e local</b>') + esc(i.data_local) + __('</div><div><b>Situação do país</b>') + esc(i.situacao_pais) + __('</div><div><b>Estado do centro</b>') + esc(i.estado_centro) + '</div></div>' +
        '<div class="bloco-sit">' + String(i.contexto || '').split(/\n+/).filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>';
    }
    h += boletim(x.boletim, aberto ? d : null, x.dia);
    (x.notas || []).forEach(function (n) { h += '<div class="nota-dia">' + U.icone('jornal', 18) + '<span>' + esc(n) + '</span></div>'; });
    if (x.cenario) {
      var c = x.cenario, loc = U.local(v.ambiente, c.local);
      h += '<h3 class="sub-dia">' + esc(c.titulo) + (loc ? ' <small>· ' + esc(loc.nome) + '</small>' : '') + '</h3>';
      if (c.ponto_situacao) h += __('<div class="ponto-sit"><div class="rot">O que aconteceu até agora</div>') + esc(c.ponto_situacao) + '</div>';
      if ((c.situacao || []).length) h += '<div class="bloco-sit"><ul>' + c.situacao.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>';
      (c.injects || []).forEach(function (j) { h += U.inject(j); });
      (c.perguntas || []).forEach(function (q, k) {
        h += '<div class="pergunta-dia"><div class="q"><span class="n">' + (k + 1) + '</span>' + esc(q) + '</div><div data-contribs-dia="' + x.dia + '|pergunta|' + k + '">' + contribs(d.contribuicoes, v, eu, x.dia, 'pergunta', k) + '</div>' +
          (aberto ? formulario(x.dia, 'pergunta', k) : '') + '</div>';
      });
      if (c.acoes_esperadas) {
        h += '<div class="esperadas"><h4>' + U.icone('check', 18) + __(' O que se esperava neste cenário</h4><ul>') + c.acoes_esperadas.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' +
          (c.fecho ? '<p class="fecho">' + esc(c.fecho) + '</p>' : '') + '</div>';
      }
    } else if (x.hotwash) {
      h += __('<h3 class="sub-dia">Hotwash do grupo</h3><p class="suave">O que aprenderam nestes dias. As respostas vão para o relatório do exercício.</p>');
      x.hotwash.forEach(function (q, k) {
        h += '<div class="pergunta-dia"><div class="q"><span class="n">' + (k + 1) + '</span>' + esc(q) + '</div><div data-contribs-dia="' + x.dia + '|hotwash|' + k + '">' + contribs(d.contribuicoes, v, eu, x.dia, 'hotwash', k) + '</div>' +
          (aberto ? formulario(x.dia, 'hotwash', k) : '') + '</div>';
      });
    } else if (x.tarefa) {
      h += '<div class="tarefa"><div class="rot">' + U.icone('prancheta', 18) + __(' Tarefa do dia · ') + esc(x.tarefa.fase_nome) + '</div><p>' + esc(x.tarefa.texto) + '</p></div>' +
        '<div data-contribs-dia="' + x.dia + '|tarefa|0">' + contribs(d.contribuicoes, v, eu, x.dia, 'tarefa', 0) + '</div>' + (aberto ? formulario(x.dia, 'tarefa', 0, __('O registro do grupo…')) : '');
    }
    return h;
  }

  function requisitos(d) {
    if (!d.requisitos) return '';
    var r = d.requisitos;
    return '<div class="req"><div class="lin">' + r.itens.map(function (x) { return '<span class="chip' + (x.feito ? ' verde' : '') + '">' + (x.feito ? '✓ ' : '○ ') + esc(x.rotulo) + '</span>'; }).join('') + '</div>' +
      '<button class="bt pri grande largo" data-acao="concluir-dia" data-dia="' + d.dia_atual + '"' + (r.completo ? '' : ' disabled') + '>' + U.icone('check', 18) + __(' Concluir o dia ') + d.dia_atual + '</button>' +
      '<p class="suave centro" style="font-size:12.5px;margin:6px 0 0">' + (r.completo ? __('Qualquer pessoa do grupo pode concluir. Depois de concluir, as respostas do dia ficam fechadas.') : r.itens.length > 1 ? __('Precisa de pelo menos uma resposta do grupo em cada pergunta.') : __('Precisa de pelo menos um registro do grupo.')) + '</p></div>';
  }

  function tempoAte(ms, desvio) {
    var s = Math.max(0, Math.round((ms - (Date.now() + (desvio || 0))) / 1000));
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return h ? h + ' h ' + ('0' + m).slice(-2) + ' min' : m + ' min';
  }

  /** Assinatura da estrutura (só redesenha quando muda o que não é a lista de respostas). */
  function assinatura(v) {
    var d = v.dias || {};
    return [d.aberto, d.pausado, d.dia_atual, d.ultimo, d.limite, d.terminou, d.total, (d.dias || []).length,
      (d.dias || []).map(function (x) { return x.concluido ? 1 : 0; }).join('')].join('|');
  }

  /** A corrida dos grupos pelos dias (mesa e painel). dm = visão da mesa (dias_mesa). */
  function corrida(dm, comBotoes) {
    var cens = (dm.cenarios || []).map(function (c) { return +c.dia; });
    return '<div class="corrida">' + dm.grupos.map(function (g) {
      var tr = '';
      for (var i = 1; i <= dm.total; i++) {
        var cls = i <= g.ultimo ? 'feito' : (i === g.proximo && !g.terminou && i <= g.limite) ? 'atual' : i <= g.limite ? 'livre' : '';
        tr += '<i class="' + cls + (cens.indexOf(i) >= 0 ? ' cen' : '') + __('" title="Dia ') + i + '"></i>';
      }
      var falta = g.requisitos && !g.requisitos.completo ? g.requisitos.itens.filter(function (x) { return !x.feito; }).length : 0;
      return '<div class="raia"><div class="nome">' + esc(g.nome) + '<small>' + g.membros + (g.membros === 1 ? __(' pessoa · ') : __(' pessoas · ')) + g.contribuicoes + (g.contribuicoes === 1 ? __(' resposta') : __(' respostas')) + (g.extra ? ' · +' + g.extra + ' dias liberados' : '') + '</small></div>' +
        '<div class="trilho">' + tr + '</div><div class="dia">' + (g.terminou ? '✓' : __('dia ') + g.proximo) + '<small>' + (g.terminou ? 'concluiu' : g.proximo > g.limite ? __('aguardando') : falta ? 'faltam ' + falta : 'pode concluir') + '</small></div>' +
        (comBotoes ? '<div class="raia-bt"><button class="bt peq" data-c="liberar_dias" data-grupo="' + esc(g.nome) + __('" data-dias="1">+1 dia</button><button class="bt peq" data-c="liberar_dias" data-grupo="') + esc(g.nome) + '" data-dias="3">+3</button>' +
          '<button class="bt peq leve" data-c="devolver_dia" data-grupo="' + esc(g.nome) + '"' + (g.ultimo ? '' : ' disabled') + __('>↶ Devolver um dia</button></div>') : '') + '</div>';
    }).join('') + '</div>';
  }

  return { corrida: corrida, faixa: faixa, curva: curva, boletim: boletim, calendario: calendario, conteudoDia: conteudoDia, requisitos: requisitos, contribs: contribs, tempoAte: tempoAte, assinatura: assinatura, num: num, dec: dec };
})(window.U, window.ARTE);
