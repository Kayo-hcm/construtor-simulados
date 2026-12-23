/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — a sala no celular do participante.
   Entrada (código, nome, grupo, função) → crachá com avatar → sala.
   ========================================================================== */
(function (U, A, CENAS, ETAPA, DIA) {
  'use strict';
  var esc = U.esc, $ = U.$, $$ = U.$$;
  var SIM = window.SIM || {};
  var API = '/api/s/' + SIM.slug;
  var app = $('#app');
  var params = new URLSearchParams(location.search);
  var S = {
    pub: null, v: null, token: U.lembra('token.' + SIM.slug) || '', eu: null, avatar: null, campo: 'cabelo', assin: '', rascunhos: {}, sondagem: null, cenaAssin: '',
    entrada: {
      codigo: (params.get('c') || U.lembra('codigo.' + SIM.slug) || '').toUpperCase(), nome: U.lembra('nome') || '', instituicao: U.lembra('instituicao') || '',
      grupo: U.lembra('grupo.' + SIM.slug) || '', funcao: U.lembra('funcao.' + SIM.slug) || ''
    }
  };
  if (params.get('c')) history.replaceState(null, '', location.pathname);

  function simInfo() { return { titulo: S.pub.titulo, pais: S.pub.pais, emergencia: S.pub.emergencia, codigo: S.entrada.codigo, slug: SIM.slug }; }
  function cab() { return S.token ? { 'X-Token': S.token } : {}; }

  /* ---------------- arranque ---------------- */
  U.catalogo().then(function () { return U.api('GET', API + '/publico'); }).then(function (pub) {
    S.pub = pub;
    document.title = (pub.titulo || __('Simulado')) + __(' · Construtor de Simulados');
    if (!pub.publicado) return telaAviso(__('Este simulado ainda não foi publicado.'), __('Volte quando a equipe de gestão avisar.'));
    if (S.token) telaSala(); else telaEntrada();
  }).catch(function (e) { telaAviso(__('Não foi possível abrir o simulado.'), e.message); });

  function telaAviso(t, d) {
    app.innerHTML = __('<div class="entrada"><div class="cartao cantos"><div class="cartao-corpo" style="padding:26px"><img src="/r/img/dotlab.png" alt="dotLAB Brazil" style="height:56px"><h2 style="margin-top:12px">') + esc(t) + '</h2><p>' + esc(d || '') + '</p></div></div></div>' + U.rodape();
  }

  /* ---------------- 1. entrada ---------------- */
  function capa() {
    var p = S.pub, e = U.emergencia(p.emergencia), pa = U.pais(p.pais);
    return '<div class="capa"><div class="lin"><span class="chip" style="background:rgba(255,255,255,.14);color:#fff">' + U.bandeira(p.pais) + esc(pa ? pa.nome : '') + '</span>' +
      (e ? '<span class="chip" style="background:rgba(255,255,255,.14);color:#fff">' + U.icone(e.icone, 14) + esc(e.curto) + '</span>' : '') + '</div>' +
      '<h1>' + esc(p.titulo) + '</h1><p>' + esc(p.subtitulo || '') + '</p>' +
      __('<div style="margin-top:10px" class="faixa-ex">EXERCÍCIO — <b>NÃO É REAL</b></div>') + CENAS.desenhar(U.ambiente(p.ambiente), { rotulos: false }) + '</div>';
  }
  function telaEntrada(erro) {
    var e = S.entrada, p = S.pub;
    var grupos = p.grupos || [], funcoes = (p.funcoes || []).concat(['Observador(a)']);
    app.innerHTML = '<div class="entrada">' + capa() + '<form class="form" id="f-entrada" autocomplete="on">' +
      __('<h2 style="margin:0 0 14px">Entrar na sala</h2>') +
      __('<div class="linha-form"><label class="rot" for="f-cod">Código da sala</label><input id="f-cod" class="campo codigo-campo" maxlength="5" autocomplete="off" autocapitalize="characters" value="') + esc(e.codigo) + '" placeholder="•••••"></div>' +
      __('<div class="linha-form"><label class="rot" for="f-nome">Nome completo</label><input id="f-nome" class="campo" autocomplete="name" maxlength="80" value="') + esc(e.nome) + '"></div>' +
      __('<div class="linha-form"><label class="rot" for="f-inst">Instituição</label><input id="f-inst" class="campo" autocomplete="organization" maxlength="120" value="') + esc(e.instituicao) + '" placeholder="Onde trabalha"></div>' +
      (grupos.length ? __('<div class="linha-form"><label class="rot" for="f-grupo">Seu grupo</label><select id="f-grupo" class="campo"><option value="">— escolha —</option>') + grupos.map(function (g) { return '<option' + (g === e.grupo ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select></div>' : '') +
      __('<div class="linha-form"><label class="rot" for="f-funcao">Sua função no cenário <small>(no centro de operações / SGI)</small></label><select id="f-funcao" class="campo"><option value="">— escolha —</option>') + funcoes.map(function (f) { return '<option' + (f === e.funcao ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select></div>' +
      '<p class="erro-msg">' + esc(erro || '') + '</p>' +
      '<button class="bt pri grande largo" type="submit">' + U.icone('cracha', 20) + __(' Criar meu crachá</button>') +
      __('<p class="suave centro" style="font-size:12.5px;margin:12px 0 0">Seu nome aparece no crachá e no relatório do exercício.</p></form></div>') + U.rodape();
  }
  app.addEventListener('submit', function (ev) {
    var f = ev.target;
    ev.preventDefault();
    if (f.id === 'f-entrada') {
      var e = S.entrada;
      e.codigo = $('#f-cod').value.trim().toUpperCase(); e.nome = $('#f-nome').value.trim(); e.instituicao = $('#f-inst').value.trim();
      e.grupo = $('#f-grupo') ? $('#f-grupo').value : ''; e.funcao = $('#f-funcao').value;
      if (e.codigo.length < 5) return telaEntrada(__('Escreva o código da sala (5 letras).'));
      if (e.nome.split(/\s+/).length < 2) return telaEntrada(__('Escreva o nome completo (nome e sobrenome).'));
      if ($('#f-grupo') && !e.grupo) return telaEntrada(__('Escolha seu grupo.'));
      if (!e.funcao) return telaEntrada(__('Escolha sua função no cenário.'));
      U.lembra('nome', e.nome); U.lembra('instituicao', e.instituicao); U.lembra('codigo.' + SIM.slug, e.codigo); U.lembra('grupo.' + SIM.slug, e.grupo); U.lembra('funcao.' + SIM.slug, e.funcao);
      S.avatar = S.avatar || A.padrao(e.nome, U.papel(e.funcao).chave);
      var b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'A entrar…';
      U.api('POST', API + '/entrar', { codigo: e.codigo, nome: e.nome, instituicao: e.instituicao, grupo: e.grupo, funcao: e.funcao, avatar: S.avatar, token: S.token || undefined }).then(function (r) {
        S.token = r.token; U.lembra('token.' + SIM.slug, r.token); S.eu = r.participante;
        telaVestiario();
      }).catch(function (err) { telaEntrada(err.message); });
      return;
    }
    if (f.dataset.acao === 'contribuir') contribuir(f);
  });

  /* ---------------- 2. vestiário (crachá e avatar) ---------------- */
  var CAMPOS = [['pele', __('Pele'), 'cor'], ['cabelo', __('Cabelo'), 'rosto'], ['corCabelo', __('Cor do cabelo'), 'cor'], ['roupa', __('Roupa'), 'busto'], ['corRoupa', __('Cor da roupa'), 'cor'], ['oculos', __('Óculos'), 'rosto'], ['barba', __('Barba'), 'rosto'], ['acessorio', __('Acessório'), 'busto']];
  function meuParticipante() { var e = S.entrada; return { id: (S.eu && S.eu.id) || e.nome, nome: e.nome, instituicao: e.instituicao, grupo: e.grupo, funcao: e.funcao, avatar: S.avatar }; }
  function telaVestiario() {
    S.avatar = A.normalizar(S.avatar, A.padrao(S.entrada.nome, U.papel(S.entrada.funcao).chave));
    var h = __('<div class="faixa-ex">EXERCÍCIO — <b>NÃO É REAL</b></div><div class="vestiario"><div class="cracha-wrap"><div id="cracha">') + U.cracha(meuParticipante(), simInfo(), { largura: 300 }) + '</div>' +
      '<div class="lin" style="justify-content:center"><button class="bt peq" data-acao="aleatorio">' + U.icone('dado', 16) + __(' Aleatório</button><button class="bt peq" data-acao="baixar">') + U.icone('download', 16) + __(' Baixar crachá</button></div></div>') +
      '<div class="cartao"><div class="cartao-barra">' + U.icone('cabide', 22) + __('<h2>Seu avatar</h2></div><div class="cartao-corpo" id="vest-campos"></div>') +
      '<div class="cartao-corpo" style="border-top:1px solid var(--linha)"><button class="bt pri grande largo" data-acao="entrar-sala">' + U.icone('seta', 20) + __(' Entrar na sala</button>') +
      __('<button class="bt leve largo" data-acao="voltar-entrada" style="margin-top:6px">Mudar nome, grupo ou função</button></div></div></div>') + U.rodape();
    app.innerHTML = h;
    desenharCampos();
  }
  function desenharCampos() {
    var el = $('#vest-campos'); if (!el) return;
    el.innerHTML = CAMPOS.map(function (c) {
      var ops = A.OPCOES[c[0]];
      return '<div class="vest-campo"><div class="rot">' + c[1] + '</div><div class="vest-ops">' + ops.map(function (o) {
        var sel = S.avatar[c[0]] === o.id ? ' sel' : '';
        if (c[2] === 'cor') return '<button class="vest-op cor' + sel + '" title="' + esc(o.nome) + '" data-campo="' + c[0] + '" data-v="' + o.id + '" style="background:' + o.cor + '"></button>';
        var av = Object.assign({}, S.avatar); av[c[0]] = o.id;
        return '<button class="vest-op' + sel + '" title="' + esc(o.nome) + '" data-campo="' + c[0] + '" data-v="' + o.id + '">' + A.miniatura(av, c[2]) + '</button>';
      }).join('') + '</div></div>';
    }).join('');
  }
  function atualizarCracha() { var c = $('#cracha'); if (c) c.innerHTML = U.cracha(meuParticipante(), simInfo(), { largura: 300 }); }

  /* ---------------- 3. a sala ---------------- */
  function telaSala() {
    var p = S.pub, e = U.emergencia(p.emergencia);
    app.innerHTML = __('<div class="faixa-ex">EXERCÍCIO — <b>NÃO É REAL</b></div>') +
      '<header class="sala-topo"><div class="sala-topo-in"><span class="emerg">' + U.icone(e ? e.icone : 'virus', 26) + '</span>' +
      '<div class="tit">' + esc(p.titulo) + '<small id="etapa-tit">…</small></div>' +
      __('<span class="crono" id="crono"></span><button class="eu" id="eu" data-acao="menu-eu" title="Meu crachá"></button></div><div class="progresso"><i id="prog"></i></div></header>') +
      '<main class="sala-corpo"><div class="sala-cena" id="cena"></div><div class="cartao"><div class="cartao-corpo" id="conteudo"><div class="carregando">A ligar…</div></div></div>' +
      '<div class="cartao"><div class="cartao-barra">' + U.icone('equipe', 20) + __('<h3>Na sala <span class="chip" id="n-pessoas">0</span></h3></div><div class="cartao-corpo"><div class="pessoas" id="pessoas"></div></div></div></main>') +
      U.rodape() + '<div id="susp"></div><div id="modal"></div>';
    S.assin = ''; S.cenaAssin = '';
    if (S.sondagem) S.sondagem.parar();
    S.sondagem = U.sondar({
      url: function () { return API + '/estado'; }, cabecalhos: cab, intervalo: 2500,
      aoMudar: desenhar,
      aoErro: function (err) {
        if (err.status === 401) { S.sondagem.parar(); S.token = ''; U.lembra('token.' + SIM.slug, null); telaEntrada(__('Sua sessão expirou. Entre de novo.')); }
      }
    });
  }
  function guardarRascunhos() { $$('[data-rascunho]', app).forEach(function (t) { S.rascunhos[t.dataset.rascunho] = t.value; }); }
  function reporRascunhos() { $$('[data-rascunho]', app).forEach(function (t) { if (S.rascunhos[t.dataset.rascunho]) t.value = S.rascunhos[t.dataset.rascunho]; }); }

  function desenhar(v) {
    S.v = v;
    if (v.eu) { S.eu = v.eu; S.avatar = U.avatarDe(v.eu); }
    if (v.modo === 'dias' && v.dias) return desenharDias(v);
    $('#etapa-tit').textContent = v.etapa.titulo;
    $('#prog').style.width = (100 * v.etapa.indice / Math.max(1, v.etapa.total - 1)).toFixed(1) + '%';
    if (S.eu) $('#eu').innerHTML = U.rosto(S.eu, 40);
    // a cena
    var comCena = v.cenario || v.etapa.tipo === 'inicial' || v.etapa.tipo === 'lobby';
    var ativo = v.cenario ? v.cenario.local : '';
    var cenaAssin = ativo + '|' + v.participantes.map(function (p) { return p.id + JSON.stringify(p.avatar || {}); }).join(',') + '|' + comCena;
    if (cenaAssin !== S.cenaAssin) {
      S.cenaAssin = cenaAssin;
      $('#cena').innerHTML = comCena ? CENAS.desenhar(U.ambiente(v.ambiente), { ativo: ativo, pessoas: v.participantes.slice(-10) }) : '';
      $('#cena').style.display = comCena ? '' : 'none';
    }
    // o conteúdo: só redesenha quando a estrutura muda (não apaga o que se está a escrever)
    var a = ETAPA.assinatura(v);
    if (a !== S.assin) {
      guardarRascunhos();
      S.assin = a;
      $('#conteudo').innerHTML = ETAPA.conteudo(v, 'celular', S.eu);
      reporRascunhos();
    } else {
      $$('[data-contribs]', app).forEach(function (el) { el.innerHTML = ETAPA.listaContrib(v, +el.dataset.contribs, S.eu); });
    }
    $('#n-pessoas').textContent = v.participantes.length;
    $('#pessoas').innerHTML = v.participantes.map(function (p) {
      return '<span class="pessoa">' + U.rosto(p, 32) + '<span>' + esc(U.nomeCurto(p.nome)) + '<small>' + esc(p.funcao || '') + '</small></span><span class="ponto' + (p.online ? ' on' : '') + '"></span></span>';
    }).join('');
    $('#susp').innerHTML = v.suspenso ? __('<div class="suspenso"><div><div class="faixa-ex">EXERCÍCIO — <b>NÃO É REAL</b></div><h1>Exercício suspenso</h1><p style="font-size:18px">') + esc(v.suspenso.motivo) + __('</p><p>Aguarde as orientações da equipe de gestão.</p></div></div>') : '';
    relogio();
  }
  /* ---------------- modo em dias ---------------- */
  function desenharDias(v) {
    var d = v.dias;
    var tit = !d.aberto ? __('O calendário ainda não abriu') : d.terminou ? __('O grupo concluiu o simulado') : d.dia_atual ? __('Dia ') + d.dia_atual + __(' de ') + d.total : __('Dia ') + d.ultimo + __(' concluído');
    $('#etapa-tit').textContent = tit + ' · ' + d.grupo;
    $('#prog').style.width = (100 * d.ultimo / Math.max(1, d.total)).toFixed(1) + '%';
    if (S.eu) $('#eu').innerHTML = U.rosto(S.eu, 40);
    var hoje = d.dia_atual ? d.dias[d.dia_atual - 1] : null;
    var cenHoje = hoje && hoje.cenario ? hoje.cenario.local : '';
    var doGrupo = v.participantes.filter(function (p) { return p.grupo === d.grupo; });
    var cenaAssin = 'dias|' + cenHoje + '|' + doGrupo.map(function (p) { return p.id + JSON.stringify(p.avatar || {}); }).join(',');
    if (cenaAssin !== S.cenaAssin) {
      S.cenaAssin = cenaAssin;
      $('#cena').innerHTML = CENAS.desenhar(U.ambiente(v.ambiente), { ativo: cenHoje, pessoas: doGrupo.slice(-10), territorio: v.territorio && v.territorio.valores, rotulos: !!cenHoje });
      $('#cena').style.display = '';
    }
    var a = DIA.assinatura(v);
    var cenDias = (d.cenarios || []).map(function (c) { return c.dia; });
    if (a !== S.assin) {
      guardarRascunhos();
      S.assin = a;
      var h = DIA.faixa(v.territorio) + DIA.calendario(d, cenDias);
      if (!d.aberto) h += __('<div class="aviso azul" style="margin-top:12px">A equipe ainda não abriu o calendário. Quando abrir, o dia 1 aparece aqui. Até ') + d.por_dia + __(' dias da história por dia real.</div>');
      else if (d.dia_atual) h += '<div class="dia-atual">' + DIA.conteudoDia(hoje, v, S.eu, true) + '<div id="req">' + DIA.requisitos(d) + '</div></div>';
      else if (d.terminou) h += __('<div class="aviso verde" style="margin-top:12px"><b>Seu grupo concluiu os ') + d.total + __(' dias.</b> Obrigado! A equipe vai fechar o exercício com todos os grupos.</div>');
      else h += '<div class="espera"><div class="ic">' + U.icone('relogio', 34) + __('</div><h3>O grupo concluiu o dia ') + d.ultimo + '</h3><p>' + (d.pausado ? __('O calendário está em pausa. A equipe avisa quando continuar.') : 'O dia ' + (d.ultimo + 1) + ' abre em <b id="espera-tempo">' + DIA.tempoAte(d.proxima_abertura, S.sondagem ? S.sondagem.desvio : 0) + __('</b> (meia-noite), ou antes, se a equipe acelerar.')) + __('</p><p class="suave">Até lá, releiam os dias anteriores e as ações esperadas.</p></div>');
      var antes = d.dias.filter(function (x) { return x.dia !== d.dia_atual; }).reverse();
      if (antes.length) h += __('<h3 style="margin-top:18px">Dias anteriores</h3>') + antes.map(function (x) {
        return '<details class="dia-antes"><summary>' + U.icone(x.cenario ? 'jornal' : 'prancheta', 16) + __(' Dia ') + x.dia + (x.cenario ? ' · ' + esc(x.cenario.titulo) : x.tarefa ? ' · tarefa' : '') + (x.concluido ? __(' <span class="chip verde">concluído</span>') : '') + '</summary>' + DIA.conteudoDia(x, v, S.eu, false) + '</details>';
      }).join('');
      $('#conteudo').innerHTML = h;
      reporRascunhos();
    } else {
      $$('[data-contribs-dia]', app).forEach(function (el) {
        var k = el.dataset.contribsDia.split('|');
        el.innerHTML = DIA.contribs(d.contribuicoes, v, S.eu, +k[0], k[1], +k[2]);
      });
      var rq = $('#req'); if (rq) rq.innerHTML = DIA.requisitos(d);
    }
    $('#n-pessoas').textContent = v.participantes.length;
    $('#pessoas').innerHTML = v.participantes.map(function (p) {
      return '<span class="pessoa' + (p.grupo === d.grupo ? '' : ' outro') + '">' + U.rosto(p, 32) + '<span>' + esc(U.nomeCurto(p.nome)) + '<small>' + esc(p.grupo || p.funcao || '') + '</small></span><span class="ponto' + (p.online ? ' on' : '') + '"></span></span>';
    }).join('');
    $('#susp').innerHTML = v.suspenso ? __('<div class="suspenso"><div><div class="faixa-ex">EXERCÍCIO — <b>NÃO É REAL</b></div><h1>Exercício suspenso</h1><p style="font-size:18px">') + esc(v.suspenso.motivo) + __('</p><p>Aguarde as orientações da equipe de gestão.</p></div></div>') : '';
    $('#crono').innerHTML = ''; $('#crono').className = 'crono';
  }
  function relogio() {
    if (S.v && S.v.modo === 'dias') {
      var et = $('#espera-tempo');
      if (et && S.v.dias.proxima_abertura) et.textContent = DIA.tempoAte(S.v.dias.proxima_abertura, S.sondagem ? S.sondagem.desvio : 0);
      return;
    }
    var el = $('#crono'); if (!el || !S.v) return;
    var c = U.crono(S.v.crono, S.sondagem ? S.sondagem.desvio : 0);
    if (!c || !S.v.crono || !S.v.crono.inicio) { el.innerHTML = ''; el.className = 'crono'; return; }
    el.className = 'crono ' + c.classe;
    el.innerHTML = '<span class="tempo">' + c.texto + '</span>';
    el.title = c.aviso;
  }
  setInterval(relogio, 1000);

  function contribuir(f) {
    var t = f.querySelector('textarea'), texto = t.value.trim();
    if (!texto) { t.focus(); return; }
    var b = f.querySelector('button'); b.disabled = true;
    var cenario = S.v && S.v.cenario ? S.v.cenario.id : 'hotwash';
    var corpo = f.dataset.dia ? { texto: texto, pergunta: +f.dataset.pergunta, dia: +f.dataset.dia } : { texto: texto, pergunta: +f.dataset.pergunta, cenario: cenario };
    U.api('POST', API + '/contribuir', corpo, cab()).then(function () {
      t.value = ''; delete S.rascunhos[t.dataset.rascunho];
      U.toast(__('Contribuição enviada.'), 'ok');
      S.sondagem.forcar();
    }).catch(function (e) { U.toast(e.message, 'erro'); }).then(function () { b.disabled = false; });
  }

  /* ---------------- cliques ---------------- */
  app.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-acao], [data-campo]');
    if (!b) return;
    if (b.dataset.campo) { S.avatar[b.dataset.campo] = b.dataset.v; if (b.dataset.campo === 'roupa' && b.dataset.v !== 'scrub' && S.avatar.acessorio === 'touca') S.avatar.acessorio = 'nenhum'; desenharCampos(); atualizarCracha(); return; }
    var acao = b.dataset.acao;
    if (acao === 'aleatorio') { S.avatar = A.aleatorio(Math.random()); desenharCampos(); atualizarCracha(); }
    else if (acao === 'baixar') { A.baixarPNG(U.cracha(meuParticipante(), simInfo()), 'cracha-' + SIM.slug + '.png').catch(function (e) { U.toast(e.message, 'erro'); }); }
    else if (acao === 'voltar-entrada') telaEntrada();
    else if (acao === 'entrar-sala') {
      var e = S.entrada; b.disabled = true;
      U.api('POST', API + '/entrar', { token: S.token, codigo: e.codigo, nome: e.nome, instituicao: e.instituicao, grupo: e.grupo, funcao: e.funcao, avatar: S.avatar })
        .then(function (r) { S.eu = r.participante; telaSala(); }).catch(function (err) { U.toast(err.message, 'erro'); b.disabled = false; });
    }
    else if (acao === 'concluir-dia') {
      b.disabled = true;
      U.api('POST', API + '/concluir-dia', { dia: +b.dataset.dia }, cab()).then(function () {
        U.toast(__('Dia ') + b.dataset.dia + __(' concluído.'), 'ok'); window.scrollTo(0, 0); S.sondagem.forcar();
      }).catch(function (err) { U.toast(err.message, 'erro'); b.disabled = false; });
    }
    else if (acao === 'apagar-contrib') {
      if (!confirm(__('Apagar esta contribuição?'))) return;
      U.api('POST', API + '/apagar-contribuicao', { id: b.dataset.id }, cab()).then(function () { S.sondagem.forcar(); }).catch(function (err) { U.toast(err.message, 'erro'); });
    }
    else if (acao === 'menu-eu') {
      if (!S.eu) return;
      S.entrada.nome = S.eu.nome; S.entrada.instituicao = S.eu.instituicao; S.entrada.grupo = S.eu.grupo; S.entrada.funcao = S.eu.funcao;
      $('#modal').innerHTML = '<div class="suspenso" style="background:rgba(40,36,37,.75)" data-acao="fechar-fundo"><div style="display:grid;justify-items:center;gap:12px">' + U.cracha(meuParticipante(), simInfo(), { largura: 280 }) +
        '<div class="lin" style="justify-content:center"><button class="bt" data-acao="editar-cracha">' + U.icone('cabide', 16) + __(' Editar</button><button class="bt" data-acao="baixar">') + U.icone('download', 16) + __(' Baixar</button><button class="bt escuro" data-acao="fechar-modal">Fechar</button></div>') +
        __('<button class="bt leve" style="color:#fff" data-acao="sair">Sair da sala neste aparelho</button></div></div>');
    }
    else if (acao === 'fechar-modal') $('#modal').innerHTML = '';
    else if (acao === 'fechar-fundo') { if (ev.target === b) $('#modal').innerHTML = ''; }
    else if (acao === 'editar-cracha') { if (S.sondagem) S.sondagem.parar(); telaVestiario(); }
    else if (acao === 'sair') {
      if (!confirm(__('Sair da sala neste aparelho? Para voltar, entre de novo com o código.'))) return;
      if (S.sondagem) S.sondagem.parar(); S.token = ''; U.lembra('token.' + SIM.slug, null); S.eu = null; telaEntrada();
    }
  });
  app.addEventListener('input', function (ev) { if (ev.target.dataset && ev.target.dataset.rascunho) S.rascunhos[ev.target.dataset.rascunho] = ev.target.value; });
})(window.U, window.ARTE, window.CENAS, window.ETAPA, window.DIA);
