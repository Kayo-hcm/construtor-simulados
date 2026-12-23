/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — o construtor.
   #/                     os simulados
   #/novo                 país → emergência → ambiente
   #/editar/simuladoN     editor por secções, com validação ao vivo
   #/publicado/simuladoN  código da sala, QR, endereços e documentos
   ========================================================================== */
(function (U, A, CENAS, VAL, TERRITORIO) {
  'use strict';
  var esc = U.esc, $ = U.$, $$ = U.$$;
  var app = $('#app');
  $('#rodape').innerHTML = U.rodape();

  var S = { cat: null, modelos: [], simulados: [], rede: null, assist: { passo: 1, pais: '', emergencia: '', ambiente: '' }, ed: null };
  var SECOES = [
    { id: 'identificacao', nome: __('Identificação'), ic: 'bandeira' },
    { id: 'territorio', nome: __('Território e formato'), ic: 'globo' },
    { id: 'nota', nome: __('Nota conceitual'), ic: 'livro' },
    { id: 'inicial', nome: __('Cenário inicial'), ic: 'globo' },
    { id: 'cenarios', nome: __('Cenários'), ic: 'jornal' },
    { id: 'equipe', nome: __('Equipe e grupos'), ic: 'equipe' },
    { id: 'avaliacao', nome: __('Avaliação e tempos'), ic: 'prancheta' }
  ];
  var NOMES_PESSOAS = ['Ana Mendes', 'João Baptista', 'Maria da Graça', 'Carlos Tavares', 'Fátima Lopes', 'Domingos Sá', 'Luísa Nhaca'];

  /* ---------------- dados ---------------- */
  function carregar() {
    return U.api('GET', '/api/catalogo').then(function (d) {
      S.cat = d.catalogo; U.usarCatalogo(d.catalogo); S.modelos = d.modelos; S.simulados = d.simulados; S.rede = d.rede; S.regras = d.regras || [];
    });
  }
  function modeloDe(em) { return S.modelos.filter(function (m) { return m.emergencia === em; })[0] || null; }
  function cenaDe(ambId, ativo, pessoas, rotulos) { return CENAS.desenhar(U.ambiente(ambId), { ativo: ativo, pessoas: pessoas || [], rotulos: rotulos }); }
  function gente(n) { return NOMES_PESSOAS.slice(0, n).map(function (x) { return { nome: x }; }); }

  /* ---------------- rotas ---------------- */
  function rota() {
    var p = location.hash.replace(/^#\/?/, '').split('/');
    $$('.topo nav a').forEach(function (a) { a.classList.toggle('ativo', (a.dataset.nav === 'novo') === (p[0] === 'novo') && (p[0] === 'novo' || p[0] === '')); });
    if (S.ed && S.ed.sujo) salvarAgora();
    var pronto = S.cat ? Promise.resolve() : carregar();
    pronto.then(function () {
      if (p[0] === 'novo') { if (!S.assist.pais) S.assist.passo = 1; telaNovo(); }
      else if (p[0] === 'editar' && p[1]) abrirEditor(p[1], p[2]);
      else if (p[0] === 'publicado' && p[1]) telaPublicado(p[1]);
      else carregar().then(telaInicio);
    }).catch(function (e) {
      if (e.dados && e.dados.precisa_chave) return telaSenha(!!U.chaveConstrutor());
      app.innerHTML = '<div class="pagina estreita"><div class="aviso vermelho">' + esc(e.message) + '</div></div>';
    });
  }
  window.addEventListener('hashchange', rota);

  /* senha do construtor (só na versão online) */
  function telaSenha(errada) {
    S.cat = null;
    app.innerHTML = '<div class="pagina estreita" style="max-width:520px;padding-top:40px"><div class="cartao cantos"><div class="cartao-corpo" style="padding:28px">' +
      __('<div class="kicker">Equipe do construtor</div><h1 style="margin:6px 0 10px">Entrar no construtor</h1>') +
      __('<p style="margin-top:0">Escreva a senha que a coordenação compartilhou com a equipe. Ela fica salva só neste navegador.</p>') +
      (errada ? __('<div class="aviso vermelho">Senha incorreta. Confira e tente de novo.</div>') : '') +
      __('<form id="f-senha"><label class="rot" for="senha">Senha do construtor</label>') +
      '<input class="campo" id="senha" type="password" autocomplete="current-password" required style="width:100%">' +
      __('<button class="bt pri" type="submit" style="margin-top:12px;width:100%">Entrar</button></form>') +
      __('<p class="suave" style="font-size:13px;margin:14px 0 0">É participante de um simulado? Use o endereço ou o QR code que a equipe mostrou na sala.</p>') +
      '</div></div></div>';
    if (errada) U.chaveConstrutor(null);
    var f = $('#f-senha');
    $('#senha').focus();
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      U.chaveConstrutor($('#senha').value.trim());
      rota();
    });
  }
  window.addEventListener('beforeunload', function (ev) { if (S.ed && S.ed.sujo) { salvarAgora(); ev.preventDefault(); ev.returnValue = ''; } });

  /* =========================================================== INÍCIO */
  function estadoChip(s) {
    var m = { 'rascunho': ['amarelo', __('Rascunho')], 'publicado': ['verde', __('Publicado')], 'em andamento': ['vermelho', __('Em andamento')], 'encerrado': ['escuro', __('Encerrado')] }[s.situacao] || ['', s.situacao];
    return '<span class="chip ' + m[0] + '">' + m[1] + '</span>';
  }
  function telaInicio() {
    S.ed = null;
    var sims = S.simulados.slice().reverse();
    var h = '<div class="pagina">';
    h += __('<section class="heroi"><div><div class="kicker">dotLAB Brazil · parceria com o ProEpi</div>') +
      __('<h1>Monte um simulado de <em>emergência</em> para o seu território.</h1>') +
      __('<p>Escolha o país e o município, a situação, o ambiente, as condições do território e o formato. O simulado sai pronto para aplicar: nota conceitual, guia do facilitador, ficha do avaliador e uma sala própria, ao vivo ou em dias.</p>') +
      __('<div class="passos"><span><b>1</b>País</span><span><b>2</b>Localidade</span><span><b>3</b>Situação</span><span><b>4</b>Ambiente</span><span><b>5</b>Território</span><span><b>6</b>Formato</span></div>') +
      '<a class="bt pri grande" href="#/novo">' + U.icone('mais', 20) + __(' Criar simulado</a></div>') +
      '<div class="arte">' + cenaDe('hospital', 'isolamento', gente(5)) + '</div></section>';
    h += __('<div class="lin" style="margin-bottom:12px"><h2 style="margin:0">Seus simulados</h2><span class="chip">') + sims.length + '</span></div>';
    if (!sims.length) h += __('<div class="cartao"><div class="vazio">Ainda não há simulados. Comece pelo botão «Criar simulado».</div></div>');
    else {
      h += '<div class="grade-sims">' + sims.map(function (s) {
        var e = U.emergencia(s.emergencia), a = U.ambiente(s.ambiente), p = U.pais(s.pais);
        return '<article class="sim"><div class="capa">' + cenaDe(s.ambiente, a ? a.locais[0].id : '', [], false) +
          '<span class="n">' + esc(s.slug) + '</span><span class="st">' + estadoChip(s) + '</span></div>' +
          '<div class="corpo"><h3>' + esc(s.titulo || __('Sem título')) + '</h3>' +
          '<div class="lin">' + U.bandeira(s.pais) + '<span class="chip">' + esc(p ? p.nome : '') + '</span>' +
          (e ? '<span class="chip">' + U.icone(e.icone, 14) + esc(e.curto) + '</span>' : '') + (a ? '<span class="chip">' + esc(a.nome) + '</span>' : '') +
          '<span class="chip ' + (s.modo === 'dias' ? 'azul' : '') + '">' + U.icone(s.modo === 'dias' ? 'calendario' : 'relogio', 14) + (s.modo === 'dias' ? s.dias_virtuais + __(' dias') : __('Ao vivo')) + '</span></div>' +
          (s.local ? '<div class="suave" style="font-size:13px">' + esc(s.local) + '</div>' : '') +
          '<div class="suave" style="font-size:13.5px">' + s.cenarios + __(' cenários · ') + s.participantes + __(' participantes') + (s.situacao === 'em andamento' && s.modo !== 'dias' ? ' · ' + esc(s.etapa) : '') + '</div>' +
          '<div class="acoes"><a class="bt peq" href="#/editar/' + s.slug + '">' + U.icone('lupa', 16) + __(' Editar</a>') +
          (s.status !== 'rascunho' ? '<a class="bt peq escuro" href="#/publicado/' + s.slug + '">' + U.icone('chave', 16) + __(' Sala e endereços</a>') : '') +
          '<button class="bt peq leve" data-acao="duplicar" data-slug="' + s.slug + '">' + U.icone('copiar', 16) + __(' Duplicar</button></div></div></article>');
      }).join('') + '</div>';
    }
    h += __('<h2 style="margin-top:34px">Modelos da ToT, revisados por pares</h2><p class="suave" style="margin-top:-6px">Os cinco simulados da Formação de Formadores lusófona (Praia, novembro de 2026), com as correções das revisões por pares já aplicadas.</p>');
    h += '<div class="opcoes-grade">' + S.modelos.filter(function (m) { return m.pais && !m.generico && m.emergencia !== 'branco'; }).map(function (m) {
      var e = U.emergencia(m.emergencia), p = U.pais(m.pais);
      return '<div class="op" style="cursor:default"><div class="lin">' + U.bandeira(m.pais) + '<b>' + esc(p.nome) + '</b></div><div class="nome">' + esc(e.nome) + '</div><div class="det">' + m.cenarios.length + __(' cenários · revisão de ') + esc(m.revisao) + ' · ' + m.correcoes + __(' correções aplicadas</div></div>');
    }).join('') + '</div>';
    h += __('<h2 style="margin-top:28px">Modelos genéricos (rascunho dotLAB)</h2><p class="suave" style="margin-top:-6px">Escritos para qualquer município: os nomes do lugar e das instituições entram sozinhos (UBS, LACEN e CIEVS no Brasil; termos gerais nos outros países). Ainda sem revisão por pares.</p>');
    h += '<div class="opcoes-grade">' + S.modelos.filter(function (m) { return m.generico; }).map(function (m) {
      var e = U.emergencia(m.emergencia), f = (S.cat.familias || []).filter(function (x) { return x.id === e.familia; })[0];
      return '<div class="op" style="cursor:default"><div class="lin"><span class="ic-grande" style="width:34px;height:34px;border-radius:10px;background:' + A.clarear(e.cor, .82) + '">' + U.icone(e.icone, 20) + '</span><b>' + esc(f ? f.nome : '') + '</b></div><div class="nome">' + esc(e.nome) + '</div><div class="det">' + m.cenarios.length + __(' cenários · ') + m.dias + __(' dias de referência</div></div>');
    }).join('') + '</div></div>';
    app.innerHTML = h;
  }

  /* =========================================================== NOVO */
  var PASSOS = [__('País'), __('Localidade'), __('Situação'), __('Ambiente'), __('Território'), __('Formato')];
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function assistVazio() {
    return {
      passo: 1, pais: '', emergencia: '', ambiente: '',
      loc: { uf: '', codigo_ibge: '', municipio: '', populacao: 0, regiao: '', lugar: '' },
      terr: { abrangencia: 'municipio', populacao: 0, manual: false, zona: 'urbana', agua: 'rede', esgoto: 'rede', energia: 'estavel', sinal: 'internet', acesso: 'pavimentada' },
      fmt: { modo: 'ao_vivo', dias_virtuais: 21, dias_reais_min: 3, data_historia: hojeISO() },
      idioma: window.I18N ? I18N.lang : 'pt-BR'
    };
  }
  S.assist = assistVazio();
  S.br = { ufs: null, mun: {} };

  /** O modelo de partida: o do próprio país, senão o genérico, senão o de outro país (adaptação). */
  function modeloPara(em, pais) {
    var ms = S.modelos.filter(function (m) { return m.emergencia === em; });
    return ms.filter(function (m) { return m.pais === pais && !m.generico; })[0] || ms.filter(function (m) { return m.generico; })[0] || ms.filter(function (m) { return m.pais === pais; })[0] || ms[0] || null;
  }
  function tipoModelo(m, pais) {
    if (!m) return { chip: '', txt: '' };
    if (m.emergencia === 'branco') return { chip: '', txt: __('A estrutura do modelo ProEpi, sem conteúdo: 4 cenários para escrever do zero.') };
    if (m.pais === pais && !m.generico) return { chip: __('<span class="chip verde">Modelo do país · revisado</span>'), txt: __('Modelo da ToT, revisado por ') + esc(m.revisao) + '.' };
    if (m.generico) return { chip: __('<span class="chip azul">Modelo genérico · rascunho</span>'), txt: __('Escrito para qualquer município; os nomes entram sozinhos. Ainda sem revisão por pares.') };
    return { chip: __('<span class="chip amarelo">Adaptar ao país</span>'), txt: __('Adaptado do modelo de ') + esc(U.pais(m.pais).nome) + __('; o validador aponta os nomes que ficaram por trocar.') };
  }
  function valoresAssist() {
    var a = S.assist, loc = { uf: a.loc.uf, estado: (ufDe(a.loc.uf) || {}).nome || '', municipio: a.loc.municipio, regiao: a.loc.regiao, lugar: a.loc.lugar };
    var v = TERRITORIO.glossario(S.cat, a.pais), l = TERRITORIO.valoresLocal(S.cat, a.pais, loc);
    for (var k in l) v[k] = l[k];
    return v;
  }
  function ufDe(sigla) { return (S.br.ufs || []).filter(function (u) { return u.sigla === sigla; })[0] || null; }
  function carregarUFs() {
    if (S.br.ufs) return Promise.resolve(S.br.ufs);
    return U.api('GET', '/api/br/ufs').then(function (d) { S.br.ufs = d.ufs; S.br.fonte = d.fonte; return d.ufs; });
  }
  function carregarMunicipios(uf) {
    if (S.br.mun[uf]) return Promise.resolve(S.br.mun[uf]);
    return U.api('GET', '/api/br/municipios/' + uf).then(function (d) { S.br.mun[uf] = d.municipios; return d.municipios; });
  }
  /** População sugerida pela abrangência (igual à do servidor). */
  function populacaoSugerida() {
    var a = S.assist, ab = a.terr.abrangencia, pm = a.loc.populacao;
    if (a.pais === 'BR') {
      var u = ufDe(a.loc.uf);
      if (ab === 'estado' && u) return u.populacao;
      if (ab === 'nacional') return (S.br.ufs || []).reduce(function (s, x) { return s + x.populacao; }, 0);
      if (ab === 'bairro') return pm ? Math.max(2000, Math.min(30000, Math.round(pm * 0.05 / 1000) * 1000)) : 10000;
      if (ab === 'distrito') return pm ? Math.max(5000, Math.round(pm * 0.25 / 1000) * 1000) : 50000;
      return pm || 50000;
    }
    return { bairro: 10000, distrito: 60000, municipio: 150000, estado: 1500000, nacional: 10000000 }[ab] || 50000;
  }
  function atualizarPopulacao() { var t = S.assist.terr; if (!t.manual) t.populacao = populacaoSugerida(); }
  function conteudoFicticio() {
    var a = S.assist;
    return { pais: a.pais, emergencia: a.emergencia, territorio: a.terr, formato: a.fmt };
  }
  /** Regras do território que vão entrar com as escolhas atuais. */
  function regrasQueEntram() {
    var a = S.assist, e = U.emergencia(a.emergencia) || {};
    var s = conteudoFicticio();
    return (S.regras || []).filter(function (r) { return TERRITORIO.condicaoBate(r, s, e.categoria || 'geral'); });
  }
  function seg(k, opcoes, atual, acao) {
    return '<div class="seg">' + opcoes.map(function (o) {
      return '<button class="' + (o.id === atual ? 'sel' : '') + '" data-acao="' + (acao || 'as-terr') + '" data-k="' + k + '" data-v="' + o.id + '">' + esc(o.nome) + '</button>';
    }).join('') + '</div>';
  }

  function telaNovo() {
    S.ed = null;
    var a = S.assist, h = '<div class="pagina">';
    h += '<div class="etapas">' + PASSOS.map(function (n, i) {
      var k = i + 1, cls = a.passo === k ? 'ativa' : (a.passo > k ? 'feita' : '');
      return '<div class="et ' + cls + '" data-acao="passo" data-passo="' + k + '"><i>' + (a.passo > k ? '✓' : k) + '</i><span>' + n + '</span></div>';
    }).join('') + '</div>';
    var pn = U.pais(a.pais);
    if (a.passo === 1) {
      h += __('<div class="titulo-passo"><h2>Em que país acontece o simulado?</h2><p>Os países de língua portuguesa. No Brasil, escolha o estado e o município; nos outros, a província ou região e a localidade.</p></div>');
      h += '<div class="opcoes-grade">' + S.cat.paises.map(function (p) {
        var nativos = S.modelos.filter(function (m) { return m.pais === p.id && !m.generico; });
        var det = (nativos.length ? __('Modelo da ToT: ') + nativos.map(function (m) { return esc(U.emergencia(m.emergencia).curto); }).join(', ') + '. ' : '') + __('Modelos genéricos para as outras situações.');
        return '<button class="op pais' + (a.pais === p.id ? ' sel' : '') + '" data-acao="pais" data-v="' + p.id + '">' + U.bandeira(p.id) +
          '<span><span class="nome">' + esc(p.nome) + '</span><br><span class="det">' + det + '</span></span></button>';
      }).join('') + '</div>';
    } else if (a.passo === 2) {
      h += passoLocalidade();
    } else if (a.passo === 3) {
      h += __('<div class="titulo-passo"><h2>Que situação vai ser simulada?</h2><p>') + U.bandeira(a.pais) + ' ' + esc(pn.nome) + __('. Os modelos da ToT foram revisados por pares; os genéricos são rascunhos do dotLAB, escritos para qualquer município.</p></div>');
      var val = valoresAssist();
      S.cat.familias.forEach(function (f) {
        var ems = S.cat.emergencias.filter(function (e) { return e.familia === f.id; });
        if (!ems.length) return;
        h += '<h3 class="familia">' + esc(f.nome) + '</h3><div class="opcoes-grade">' + ems.map(function (e) {
          var m = modeloPara(e.id, a.pais), t = tipoModelo(m, a.pais);
          return '<button class="op' + (a.emergencia === e.id ? ' sel' : '') + '" data-acao="emergencia" data-v="' + e.id + '">' +
            '<div class="ic-grande" style="background:' + A.clarear(e.cor, .82) + '">' + U.icone(e.icone, 30) + '</div>' +
            '<div class="nome">' + esc(e.nome) + '</div><div class="det">' + t.txt + '</div>' + (t.chip ? '<span style="align-self:flex-start">' + t.chip + '</span>' : '') +
            (m && e.id !== 'branco' ? '<div class="det" style="font-size:12.5px">' + m.cenarios.map(function (x, i) { return (i + 1) + '. ' + esc(TERRITORIO.resolverEstatico(x, val)); }).join('<br>') + '</div>' : '') + '</button>';
        }).join('') + '</div>';
      });
    } else if (a.passo === 4) {
      var e4 = U.emergencia(a.emergencia);
      h += __('<div class="titulo-passo"><h2>Onde a história acontece?</h2><p>O ambiente aparece na mesa projetada e no celular de cada participante. Cada cenário acende um dos quatro locais.</p></div>');
      h += '<div class="opcoes-grade" style="grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr))">' + S.cat.ambientes.map(function (am) {
        var sug = e4 && e4.ambiente === am.id;
        return '<button class="op amb' + (a.ambiente === am.id ? ' sel' : '') + '" data-acao="ambiente-novo" data-v="' + am.id + '"><div class="vis">' + CENAS.desenhar(am, { rotulos: false, territorio: a.terr }) + '</div>' +
          '<div class="txt"><div class="lin"><span class="nome">' + esc(am.nome) + '</span>' + (sug ? __('<span class="chip verde">Sugerido</span>') : '') + '</div><div class="det">' + esc(am.descricao) + '</div></div></button>';
      }).join('') + '</div>';
    } else if (a.passo === 5) {
      h += passoTerritorio();
    } else {
      h += passoFormato();
    }
    var e = U.emergencia(a.emergencia);
    h += '<div class="rodape-passo"><div class="resumo-escolha">' +
      (a.pais ? U.bandeira(a.pais) + '<span class="chip">' + esc(pn.nome) + '</span>' : '') +
      (a.loc.municipio || a.loc.regiao ? '<span class="chip">' + esc(a.loc.municipio || a.loc.regiao) + (a.loc.uf ? ' (' + esc(a.loc.uf) + ')' : '') + '</span>' : '') +
      (e ? '<span class="chip">' + esc(e.curto) + '</span>' : '') +
      (a.ambiente && a.passo >= 4 ? '<span class="chip">' + esc(U.ambiente(a.ambiente).nome) + '</span>' : '') +
      (a.passo >= 5 ? '<span class="chip">' + TERRITORIO.num(a.terr.populacao) + ' hab.</span>' : '') +
      (a.passo >= 6 ? '<span class="chip">' + (a.fmt.modo === 'dias' ? a.fmt.dias_virtuais + __(' dias em ≥ ') + a.fmt.dias_reais_min + __(' dias reais') : __('Sessão ao vivo')) + '</span>' : '') +
      '</div><span class="esp"></span>' +
      (a.passo > 1 ? __('<button class="bt" data-acao="voltar-passo">Voltar</button>') : '') +
      (a.passo < PASSOS.length ? '<button class="bt pri" data-acao="seguir"' + (!podeSeguir() ? ' disabled' : '') + __('>Continuar</button>')
        : '<button class="bt pri grande" data-acao="criar"' + (!podeSeguir() ? ' disabled' : '') + '>' + U.icone('mais', 18) + __(' Criar o simulado</button>')) + '</div></div>';
    app.innerHTML = h;
  }

  function passoLocalidade() {
    var a = S.assist, p = U.pais(a.pais), h;
    if (a.pais === 'BR') {
      h = __('<div class="titulo-passo"><h2>Em que estado e município?</h2><p>A lista é a do IBGE; a população do Censo 2022 entra sozinha quando a abrangência for o município.</p></div>');
      if (!S.br.ufs) { carregarUFs().then(telaNovo).catch(function (e) { U.toast(e.message, 'erro'); }); return h + __('<div class="carregando">Carregando os estados…</div>'); }
      var muns = a.loc.uf ? S.br.mun[a.loc.uf] : null;
      if (a.loc.uf && !muns) carregarMunicipios(a.loc.uf).then(telaNovo).catch(function (e) { U.toast(e.message, 'erro'); });
      h += '<div class="cartao"><div class="cartao-corpo"><div class="grade2">' +
        __('<div class="campo-wrap"><label class="rot" for="as-uf">Estado</label><select class="campo" id="as-uf" data-as="uf"><option value="">Escolha o estado…</option>') +
        S.br.ufs.map(function (u) { return '<option value="' + u.sigla + '"' + (u.sigla === a.loc.uf ? ' selected' : '') + '>' + esc(u.nome) + ' (' + u.sigla + ')</option>'; }).join('') + '</select></div>' +
        __('<div class="campo-wrap"><label class="rot" for="as-mun">Município</label><input class="campo" id="as-mun" data-as="mun" list="as-lista-mun" autocomplete="off" placeholder="') + (a.loc.uf ? (muns ? __('Escreva para procurar entre ') + muns.length : __('Carregando…')) : __('Escolha primeiro o estado')) + '" value="' + esc(a.loc.municipio) + '"' + (a.loc.uf ? '' : ' disabled') + '>' +
        '<datalist id="as-lista-mun">' + (muns || []).map(function (m) { return '<option value="' + esc(m.nome) + '">'; }).join('') + '</datalist></div></div>' +
        __('<div class="campo-wrap"><label class="rot" for="as-lugar">Bairro, comunidade ou lugar <small>(opcional)</small></label><input class="campo" id="as-lugar" data-as="lugar" placeholder="Ex.: Bairro Aeroporto, Comunidade Santa Maria" value="') + esc(a.loc.lugar) + '"></div>';
      if (a.loc.codigo_ibge) {
        var m = (muns || []).filter(function (x) { return x.codigo === a.loc.codigo_ibge; })[0] || {};
        h += '<div class="mun-escolhido">' + U.icone('bandeira', 22) + '<div><b>' + esc(a.loc.municipio) + ' (' + esc(a.loc.uf) + ')</b>' + (m.capital ? ' <span class="chip">capital</span>' : '') +
          '<div class="suave">' + TERRITORIO.num(a.loc.populacao) + __(' habitantes (Censo 2022, IBGE)') + (m.bioma ? __(' · bioma ') + esc(__(m.bioma)) : '') + __(' · código IBGE ') + esc(a.loc.codigo_ibge) + '</div></div></div>';
      }
      h += '</div></div>';
      return h;
    }
    h = __('<div class="titulo-passo"><h2>Onde, em ') + esc(p.nome) + __('?</h2><p>Escreva a ') + esc((p.rotulo_regiao || __('região')).toLowerCase()) + __(' e a localidade. Os nomes entram no texto dos modelos genéricos.</p></div>');
    h += '<div class="cartao"><div class="cartao-corpo"><div class="grade2">' +
      '<div class="campo-wrap"><label class="rot" for="as-reg">' + esc(p.rotulo_regiao || __('Região')) + '</label><input class="campo" id="as-reg" data-as="regiao" list="as-lista-reg" value="' + esc(a.loc.regiao) + __('" placeholder="Escreva ou escolha">') +
      '<datalist id="as-lista-reg">' + (p.regioes || []).map(function (r) { return '<option value="' + esc(r) + '">'; }).join('') + '</datalist></div>' +
      __('<div class="campo-wrap"><label class="rot" for="as-cid">Cidade ou localidade</label><input class="campo" id="as-cid" data-as="municipio" value="') + esc(a.loc.municipio) + '" placeholder="Ex.: Lubango, Praia, Quelimane"></div></div>' +
      __('<div class="campo-wrap"><label class="rot" for="as-lugar">Bairro, comunidade ou lugar <small>(opcional)</small></label><input class="campo" id="as-lugar" data-as="lugar" value="') + esc(a.loc.lugar) + '"></div></div></div>';
    return h;
  }

  function passoTerritorio() {
    var a = S.assist, t = a.terr, tc = S.cat.territorio, am = U.ambiente(a.ambiente);
    var h = __('<div class="titulo-passo"><h2>Como é o território?</h2><p>A abrangência e a população dão a escala dos números; as condições mudam o desenho e acrescentam injects, ações esperadas e itens de avaliação.</p></div>');
    h += '<div class="terr-grade"><div class="cartao"><div class="cartao-corpo">';
    h += __('<label class="rot">Abrangência</label>') + seg('abrangencia', tc.abrangencias, t.abrangencia);
    h += __('<div class="grade2" style="margin-top:12px"><div class="campo-wrap"><label class="rot" for="as-pop">População estimada</label><input class="campo" type="number" min="1" id="as-pop" data-as="populacao" value="') + t.populacao + '">' +
      '<div class="dica">' + (t.manual ? __('Escrita à mão. <a href="#" data-acao="as-pop-auto">Voltar à sugestão</a>') : (a.pais === 'BR' && a.loc.codigo_ibge && t.abrangencia === 'municipio' ? __('Censo 2022 (IBGE).') : __('Sugestão pela abrangência; dá para corrigir.'))) + '</div></div>' +
      __('<div class="campo-wrap"><label class="rot">Zona</label>') + seg('zona', tc.zonas, t.zona) + '</div></div>';
    tc.condicoes.forEach(function (c) {
      h += '<div class="cond"><span class="cond-nome">' + U.icone(c.icone, 18) + esc(c.nome) + '</span>' + seg(c.id, c.opcoes, t[c.id]) + '</div>';
    });
    h += '</div></div><div><div class="cartao"><div class="terr-vis">' + CENAS.desenhar(am, { rotulos: false, territorio: t, ativo: am ? am.locais[0].id : '' }) + '</div>' +
      '<div class="cartao-corpo">' + faixaTerritorio(t) + '</div></div>';
    var rs = regrasQueEntram(), val = valoresAssist();
    var cont = { acoes: 0, injects: 0, checklist: 0, tarefas: 0 }, ctx = [];
    rs.forEach(function (r) { cont.acoes += (r.acoes || []).length; cont.injects += (r.injects || []).length; cont.checklist += (r.checklist || []).length; cont.tarefas += (r.tarefas || []).length; if (r.contexto) ctx.push(TERRITORIO.resolverEstatico(r.contexto, val)); });
    h += '<div class="cartao"><div class="cartao-barra">' + U.icone('jornal', 20) + __('<h3>O que estas condições acrescentam</h3></div><div class="cartao-corpo">') +
      (rs.length ? '<div class="lin" style="margin-bottom:8px"><span class="chip">' + cont.injects + ' injects</span><span class="chip">' + cont.acoes + __(' ações esperadas</span><span class="chip">') + cont.checklist + __(' itens de avaliação</span><span class="chip">') + cont.tarefas + __(' tarefas do dia</span></div>') +
        (ctx.length ? '<ul class="lista-ctx">' + ctx.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') : __('<p class="suave" style="margin:0">Com estas escolhas, o modelo entra como está.</p>')) +
      '</div></div></div></div>';
    return h;
  }
  /** Faixa com população e condições (também usada no editor). */
  function faixaTerritorio(t) {
    var tc = S.cat.territorio;
    var nomeDe = function (l, id) { return ((l || []).filter(function (o) { return o.id === id; })[0] || {}).nome || ''; };
    return '<div class="faixa-terr"><span class="chip escuro">' + TERRITORIO.num(t.populacao) + ' hab.</span><span class="chip">' + esc(nomeDe(tc.abrangencias, t.abrangencia)) + '</span><span class="chip">' + esc(nomeDe(tc.zonas, t.zona)) + '</span>' +
      tc.condicoes.map(function (c) {
        var i = c.opcoes.map(function (o) { return o.id; }).indexOf(t[c.id]), o = c.opcoes[i] || {};
        return '<span class="chip' + (i > 0 ? ' amarelo' : '') + '">' + U.icone(c.icone, 14) + esc(o.curto || o.nome || '') + '</span>';
      }).join('') + '</div>';
  }

  function passoFormato() {
    var a = S.assist, f = a.fmt, e = U.emergencia(a.emergencia) || {}, m = modeloPara(a.emergencia, a.pais);
    var h = __('<div class="titulo-passo"><h2>Como o simulado vai correr?</h2><p>Os dois formatos usam o mesmo conteúdo. Dá para mudar depois, no editor.</p></div>');
    h += '<div class="opcoes-grade" style="grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr))">' + S.cat.formato.modos.map(function (md) {
      return '<button class="op' + (f.modo === md.id ? ' sel' : '') + '" data-acao="as-modo" data-v="' + md.id + '"><div class="ic-grande" style="background:var(--painel3)">' + U.icone(md.id === 'dias' ? 'calendario' : 'relogio', 30) + '</div><div class="nome">' + esc(md.nome) + '</div><div class="det">' + esc(md.descricao) + '</div></button>';
    }).join('') + '</div>';
    h += '<div class="cartao" style="margin-top:16px"><div class="cartao-corpo"><div class="campo-wrap" style="margin:0"><label class="rot" for="as-idioma">' + __('Idioma do conteúdo') + '</label>' +
      '<select class="campo" id="as-idioma" data-as="idioma" style="max-width:360px">' + I18N.IDIOMAS.map(function (x) { return '<option value="' + x.id + '"' + (S.assist.idioma === x.id ? ' selected' : '') + '>' + x.nome + '</option>'; }).join('') + '</select>' +
      '<div class="dica">' + __('Os cenários, os documentos e as telas dos participantes saem neste idioma. Cada pessoa pode trocar o idioma das telas no rodapé.') + '</div></div></div></div>';
    if (f.modo === 'dias') {
      var porDia = Math.ceil(f.dias_virtuais / Math.max(1, f.dias_reais_min));
      var k = m ? m.cenarios.length : 4;
      var dias = TERRITORIO.diasPadrao(f.dias_virtuais, k, m ? m.dias_cenarios : null, m ? m.dias : 21);
      h += '<div class="cartao" style="margin-top:16px"><div class="cartao-corpo"><div class="grade3">' +
        __('<div class="campo-wrap"><label class="rot" for="as-dv">Dias virtuais da história</label><input class="campo" type="number" min="5" max="60" id="as-dv" data-as="dias_virtuais" value="') + f.dias_virtuais + '"></div>' +
        __('<div class="campo-wrap"><label class="rot" for="as-dr">Mínimo de dias reais</label><input class="campo" type="number" min="1" max="30" id="as-dr" data-as="dias_reais_min" value="') + f.dias_reais_min + '"></div>' +
        __('<div class="campo-wrap"><label class="rot" for="as-dh">Data do dia 1 da história</label><input class="campo" type="date" id="as-dh" data-as="data_historia" value="') + esc(f.data_historia) + '"></div></div>' +
        __('<div class="aviso azul">Cada grupo avança até <b>') + porDia + __(' dias virtuais por dia real</b>. O controlador pode liberar mais dias, para todos ou para um grupo.</div>') +
        (e.dias_minimos && f.dias_virtuais < e.dias_minimos ? __('<div class="aviso">Esta situação pede pelo menos ') + e.dias_minimos + __(' dias virtuais para a história caber.</div>') : '') +
        __('<label class="rot">Calendário da história</label><div class="cal-faixa">') + Array.from({ length: f.dias_virtuais }, function (_, i) {
          var d = i + 1, ci = dias.indexOf(d), ultimo = d === +f.dias_virtuais;
          return '<span class="' + (ci >= 0 ? 'cen' : ultimo ? 'hot' : '') + __('" title="Dia ') + d + (ci >= 0 ? __(' · cenário ') + (ci + 1) : ultimo ? ' · hotwash' : __(' · boletim e tarefa')) + '">' + (ci >= 0 ? 'C' + (ci + 1) : ultimo ? 'H' : d) + '</span>';
        }).join('') + __('</div><div class="dica">C = dia de cenário · H = hotwash do grupo · os outros dias trazem o boletim e uma tarefa.</div></div></div>');
    }
    return h;
  }
  function podeSeguir() {
    var a = S.assist;
    if (a.passo === 1) return !!a.pais;
    if (a.passo === 2) return a.pais === 'BR' ? !!a.loc.codigo_ibge : !!(a.loc.regiao.trim() || a.loc.municipio.trim());
    if (a.passo === 3) return !!a.emergencia;
    if (a.passo === 4) return !!a.ambiente;
    if (a.passo === 5) return +a.terr.populacao > 0;
    return a.fmt.modo !== 'dias' || (+a.fmt.dias_virtuais >= 5 && +a.fmt.dias_virtuais <= 60 && +a.fmt.dias_reais_min >= 1 && +a.fmt.dias_reais_min <= +a.fmt.dias_virtuais);
  }
  function criarSimulado(b) {
    var a = S.assist;
    b.disabled = true; b.textContent = __('Criando…');
    U.api('POST', '/api/simulados', {
      pais: a.pais, emergencia: a.emergencia, ambiente: a.ambiente,
      localidade: { uf: a.loc.uf, codigo_ibge: a.loc.codigo_ibge, municipio: a.loc.municipio, regiao: a.loc.regiao, lugar: a.loc.lugar },
      territorio: { abrangencia: a.terr.abrangencia, populacao: +a.terr.populacao, zona: a.terr.zona, agua: a.terr.agua, esgoto: a.terr.esgoto, energia: a.terr.energia, sinal: a.terr.sinal, acesso: a.terr.acesso },
      formato: { modo: a.fmt.modo, dias_virtuais: +a.fmt.dias_virtuais, dias_reais_min: +a.fmt.dias_reais_min, data_historia: a.fmt.data_historia },
      idioma: a.idioma
    }).then(function (d) {
      S.assist = assistVazio();
      U.toast(__('Simulado criado: ') + d.slug, 'ok');
      location.hash = '#/editar/' + d.slug;
    }).catch(function (e) { U.toast(e.message, 'erro'); b.disabled = false; b.textContent = __('Criar o simulado'); });
  }
  /* campos do assistente */
  app.addEventListener('input', function (ev) {
    var t = ev.target, k = t.dataset && t.dataset.as;
    if (!k) return;
    var a = S.assist;
    if (k === 'lugar' || k === 'regiao' || (k === 'municipio' && a.pais !== 'BR')) { a.loc[k] = t.value; atualizarRodape(); return; }
    if (k === 'mun') {
      var lista = S.br.mun[a.loc.uf] || [], v = t.value.trim().toLowerCase();
      var m = lista.filter(function (x) { return x.nome.toLowerCase() === v; })[0];
      if (m) { a.loc.municipio = m.nome; a.loc.codigo_ibge = m.codigo; a.loc.populacao = m.populacao; a.terr.manual = false; atualizarPopulacao(); telaNovo(); }
      else if (a.loc.codigo_ibge) { a.loc.codigo_ibge = ''; a.loc.municipio = ''; a.loc.populacao = 0; atualizarRodape(); }
      return;
    }
    if (k === 'populacao') { a.terr.populacao = Math.max(0, parseInt(t.value, 10) || 0); a.terr.manual = true; atualizarRodape(); return; }
    if (k === 'dias_virtuais' || k === 'dias_reais_min') { a.fmt[k] = parseInt(t.value, 10) || 0; clearTimeout(S.tFmt); S.tFmt = setTimeout(function () { var f = document.activeElement && document.activeElement.id; telaNovo(); if (f && $('#' + f)) { $('#' + f).focus(); } }, 450); return; }
    if (k === 'data_historia') { a.fmt.data_historia = t.value; return; }
    if (k === 'idioma') { a.idioma = I18N.normal(t.value); return; }
  });
  app.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.dataset && t.dataset.as === 'uf') {
      var a = S.assist;
      a.loc.uf = t.value; a.loc.codigo_ibge = ''; a.loc.municipio = ''; a.loc.populacao = 0;
      telaNovo();
    }
  });
  function atualizarRodape() {
    var b = app.querySelector('[data-acao="seguir"], [data-acao="criar"]');
    if (b) b.disabled = !podeSeguir();
  }

  /* =========================================================== EDITOR */
  function abrirEditor(slug, secao) {
    if (S.ed && S.ed.slug === slug) { if (secao && secao !== S.ed.secao) { S.ed.secao = secao; renderEditor(); } return; }
    app.innerHTML = '<div class="carregando">A abrir ' + esc(slug) + '…</div>';
    U.api('GET', '/api/simulados/' + slug).then(function (d) {
      S.ed = { slug: slug, meta: d.meta, conteudo: d.conteudo, links: d.links, secao: secao || 'identificacao', cenAberto: 0, sujo: false, salvando: false, rev: 0, gravacao: d.gravacao, participantes: d.participantes, etapa: d.etapa };
      validar();
      renderEditor();
    }).catch(function (e) { app.innerHTML = '<div class="pagina estreita"><div class="aviso vermelho">' + esc(e.message) + __('</div><a class="bt" href="#/">Voltar</a></div>'); });
  }

  function get(o, p) { return p.split('.').reduce(function (x, k) { return x == null ? undefined : x[k]; }, o); }
  function set(o, p, v) { var ks = p.split('.'), last = ks.pop(); var alvo = ks.reduce(function (x, k) { return x[k]; }, o); alvo[last] = v; }
  function val(p) { var v = get(S.ed.conteudo, p); return v == null ? '' : v; }
  function idDe(p) { return 'f-' + p.replace(/[^\w]/g, '-'); }

  function campo(p, rotulo, o) {
    o = o || {};
    var v = val(p), id = idDe(p), ph = o.ph ? ' placeholder="' + esc(o.ph) + '"' : '';
    var inp;
    if (o.area) inp = '<textarea class="campo" id="' + id + '" data-p="' + p + '" rows="' + (o.linhas || 3) + '"' + ph + '>' + esc(v) + '</textarea>';
    else if (o.num) inp = '<input class="campo" type="number" id="' + id + '" data-p="' + p + '" data-tipo="num" min="' + (o.min || 0) + '" max="' + (o.max || 240) + '" value="' + esc(v) + '">';
    else inp = '<input class="campo" id="' + id + '" data-p="' + p + '" value="' + esc(v) + '"' + ph + '>';
    return '<div class="campo-wrap"' + (o.estilo ? ' style="' + o.estilo + '"' : '') + '><label class="rot" for="' + id + '">' + rotulo + (o.ajuda ? ' <small>' + o.ajuda + '</small>' : '') + '</label>' + inp + (o.dica ? '<div class="dica">' + o.dica + '</div>' : '') + '</div>';
  }
  function seletor(p, rotulo, opcoes, o) {
    o = o || {};
    var v = String(val(p)), id = idDe(p);
    return '<div class="campo-wrap"><label class="rot" for="' + id + '">' + rotulo + '</label><select class="campo" id="' + id + '" data-p="' + p + '">' +
      opcoes.map(function (x) { return '<option value="' + esc(x.v) + '"' + (String(x.v) === v ? ' selected' : '') + '>' + esc(x.t) + '</option>'; }).join('') + '</select>' + (o.dica ? '<div class="dica">' + o.dica + '</div>' : '') + '</div>';
  }
  function botoesItem(lista, i) {
    return '<div class="botoes"><button class="mini" title="Subir" data-acao="cima" data-lista="' + lista + '" data-i="' + i + '">▲</button>' +
      '<button class="mini" title="Descer" data-acao="baixo" data-lista="' + lista + '" data-i="' + i + '">▼</button>' +
      __('<button class="mini apagar" title="Apagar" data-acao="apagar" data-lista="') + lista + '" data-i="' + i + '">✕</button></div>';
  }
  function listaTxt(p, rotulo, o) {
    o = o || {};
    var arr = val(p) || [];
    var n = arr.filter(function (x) { return String(x).trim(); }).length;
    var h = '<div class="campo-wrap"><label class="rot">' + rotulo + (o.max ? '<span class="limite' + (n > o.max ? ' passou' : '') + '">' + n + ' / ' + o.max + '</span>' : '') + (o.ajuda ? ' <small>' + o.ajuda + '</small>' : '') + '</label>';
    h += '<div class="lista-ed" data-lista="' + p + '">' + arr.map(function (x, i) {
      return '<div class="item-ed"><span class="num">' + (i + 1) + '</span><div class="corpo"><textarea class="campo" rows="' + (o.linhas || 2) + '" data-p="' + p + '.' + i + '" id="' + idDe(p + '.' + i) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>' + esc(x) + '</textarea></div>' + botoesItem(p, i) + '</div>';
    }).join('') + '</div>';
    h += '<button class="add" data-acao="add" data-lista="' + p + '" data-novo="txt">+ ' + (o.add || __('Adicionar')) + '</button>' + (o.dica ? '<div class="dica">' + o.dica + '</div>' : '') + '</div>';
    return h;
  }
  var NOVOS = {
    txt: '', regra: { titulo: '', texto: '' }, inject: { tipo: 'telefone', rotulo: '', origem: '', texto: '' },
    papel: { papel: '', descricao: '', responsavel: '' }, funcao: { funcao: '', instituicao: '', responsabilidade: '' },
    grupo: { nome: '', instituicoes: '' }, definicao: { termo: '', definicao: '' }, check: { cenario: 'T', item: '' },
    nota: { dia: 1, texto: '' }, tarefa: { fase: '', texto: '' }
  };
  function listaObj(p, rotulo, campos, novo, o) {
    o = o || {};
    var arr = val(p) || [];
    var h = '<div class="campo-wrap"><label class="rot">' + rotulo + (o.ajuda ? ' <small>' + o.ajuda + '</small>' : '') + '</label><div class="lista-ed" data-lista="' + p + '">';
    h += arr.map(function (x, i) {
      var corpo = '<div class="' + (o.grade || 'grade2') + '" style="gap:8px">' + campos.map(function (c) {
        var pp = p + '.' + i + '.' + c.k, v = x[c.k] == null ? '' : x[c.k], id = idDe(pp);
        var est = c.larga ? ' style="grid-column:1/-1"' : '';
        if (c.tipo === 'select') return '<div' + est + '><label class="rot" for="' + id + '">' + c.r + '</label><select class="campo" id="' + id + '" data-p="' + pp + '">' + c.opcoes().map(function (op) { return '<option value="' + esc(op.v) + '"' + (String(op.v) === String(v) ? ' selected' : '') + '>' + esc(op.t) + '</option>'; }).join('') + '</select></div>';
        if (c.tipo === 'area') return '<div' + est + '><label class="rot" for="' + id + '">' + c.r + '</label><textarea class="campo" id="' + id + '" rows="' + (c.linhas || 2) + '" data-p="' + pp + '">' + esc(v) + '</textarea></div>';
        return '<div' + est + '><label class="rot" for="' + id + '">' + c.r + '</label><input class="campo" id="' + id + '" data-p="' + pp + '" value="' + esc(v) + '"></div>';
      }).join('') + '</div>';
      return '<div class="item-ed"><span class="num">' + (i + 1) + '</span><div class="corpo obj-ed">' + corpo + '</div>' + botoesItem(p, i) + '</div>';
    }).join('');
    h += '</div><button class="add" data-acao="add" data-lista="' + p + '" data-novo="' + novo + '">+ ' + (o.add || __('Adicionar')) + '</button>' + (o.dica ? '<div class="dica">' + o.dica + '</div>' : '') + '</div>';
    return h;
  }
  function cartao(titulo, corpo, ic, extra) {
    return '<div class="cartao"' + (extra || '') + '><div class="cartao-barra">' + (ic ? U.icone(ic, 22) : '') + '<h3>' + titulo + '</h3></div><div class="cartao-corpo">' + corpo + '</div></div>';
  }

  /* ---------- secções ---------- */
  function secIdentificacao() {
    var c = S.ed.conteudo, h = '';
    if (c.adaptado_de) h += '<div class="aviso">' + U.icone('alerta', 18) + __(' Este simulado veio do modelo de <b>') + esc(c.adaptado_de.pais_nome) + '</b>. Troque os lugares, as instituições e os números pelos do país escolhido — o painel da direita lista o que ainda falta.</div>';
    h += cartao(__('O simulado'),
      campo('titulo', __('Título'), { ph: __('SimEx Ebola Cafunfo') }) + campo('subtitulo', __('Subtítulo'), { ph: __('Uma frase sobre o evento') }) + campo('local', __('Local do cenário'), { ph: __('Município, província · país') }) +
      '<div class="grade2">' + seletor('pais', __('País'), S.cat.paises.map(function (p) { return { v: p.id, t: p.nome }; })) +
      seletor('idioma', __('Idioma do conteúdo'), I18N.IDIOMAS.map(function (x) { return { v: x.id, t: x.nome }; })) +
      campo('centro', __('Nome do centro de operações'), { ph: 'COESP, CNOESP, COE-SP…' }) +
      campo('data_aplicacao', __('Data da aplicação'), { ph: 'dd/mm/aaaa' }) + campo('tipo_exercicio', __('Tipo de exercício')) + '</div>' +
      campo('palavra_codigo', __('Palavra-código para suspender'), { dica: __('Dita em voz alta se houver uma emergência real durante o exercício. A mesa tem um botão que suspende a sala.') }), 'bandeira');
    var e = U.emergencia(c.emergencia);
    h += cartao(__('Ambiente <span class="chip" style="margin-left:6px">') + U.icone(e ? e.icone : 'virus', 14) + esc(e ? e.nome : '') + '</span>',
      __('<p class="suave" style="margin-top:0">Onde a história acontece. Trocar o ambiente redistribui os locais de cada cenário (dá para ajustar depois, cenário a cenário).</p>') +
      '<div class="amb-mini">' + S.cat.ambientes.map(function (am) {
        return '<button class="op amb' + (c.ambiente === am.id ? ' sel' : '') + '" data-acao="ambiente" data-v="' + am.id + '"><div class="vis">' + cenaDe(am.id, '', [], false) + '</div><div class="txt"><span class="nome">' + esc(am.nome) + '</span></div></button>';
      }).join('') + '</div>', 'mapa');
    var f = c.fonte || {};
    if (f.grupo || (f.correcoes || []).length) {
      h += cartao(__('Origem do modelo'), __('<div class="fonte"><b>Grupo:</b> ') + esc(f.grupo) + __('<br><b>Revisão por pares:</b> ') + esc(f.revisao) +
        ((f.arquivos || []).length ? __('<br><b>Arquivos de origem:</b> ') + f.arquivos.map(esc).join(' · ') : '') +
        ((f.correcoes || []).length ? __('<br><b>Correções aplicadas a partir da revisão:</b><ul>') + f.correcoes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div>', 'livro');
    }
    return h;
  }
  function opcoesDe(lista) { return (lista || []).map(function (o) { return { v: o.id, t: o.nome }; }); }
  function grafCurva(c, ate) {
    var ser = TERRITORIO.serie(c);
    if (!ser.length) return '';
    var max = Math.max.apply(null, ser.map(function (x) { return x.casos_novos; }).concat([1]));
    var w = 620, hh = 120, bw = w / ser.length;
    var barras = ser.map(function (x, i) {
      var h2 = Math.max(1, Math.round(x.casos_novos / max * (hh - 22)));
      var cen = (c.cenarios || []).some(function (k) { return +k.dia === x.dia; });
      return '<rect x="' + (i * bw + 1).toFixed(1) + '" y="' + (hh - 16 - h2) + '" width="' + Math.max(1, bw - 2).toFixed(1) + '" height="' + h2 + '" rx="2" fill="' + (cen ? '#F72120' : (ate && x.dia > ate ? '#E4E1DE' : '#8A8486')) + __('"><title>Dia ') + x.dia + ': ' + x.casos_novos + ' novos · ' + x.casos + ' acumulados</title></rect>' +
        ((i % Math.ceil(ser.length / 12) === 0 || i === ser.length - 1) ? '<text x="' + (i * bw + bw / 2).toFixed(1) + '" y="' + (hh - 3) + '" font-size="10" text-anchor="middle" fill="#8A8486">' + x.dia + '</text>' : '');
    }).join('');
    return '<svg class="graf-curva" viewBox="0 0 ' + w + ' ' + hh + __('" role="img" aria-label="Casos novos por dia">') + barras + '</svg>';
  }
  function secTerritorio() {
    var c = S.ed.conteudo, tc = S.cat.territorio, t = c.territorio || {}, f = c.formato || {}, h = '';
    var L = c.localidade || {};
    h += cartao(__('Localidade'), '<p style="margin-top:0"><b>' + esc(c.local || '—') + '</b>' + (L.codigo_ibge ? ' <span class="chip">IBGE ' + esc(L.codigo_ibge) + '</span>' : '') + '</p>' +
      __('<p class="suave" style="margin:0;font-size:13.5px">Os nomes do lugar e das instituições já estão no texto do simulado. Para trocar de município, crie um simulado novo (ou edite os textos).</p>'), 'bandeira');
    var auto = (t.auto || []).filter(function (x) { return !x.mexido; }), cont = {};
    auto.forEach(function (x) { cont[x.lista] = (cont[x.lista] || 0) + 1; });
    var nomes = { contexto: __('linhas de contexto'), acoes_esperadas: __('ações esperadas'), injects: 'injects', checklist: __('itens de avaliação'), tarefas: 'tarefas', reserva: __('perguntas de reserva') };
    h += cartao(__('Território'), '<div class="grade3">' + seletor('territorio.abrangencia', __('Abrangência'), opcoesDe(tc.abrangencias)) +
      campo('territorio.populacao', __('População estimada'), { num: true, min: 1, max: 2000000000 }) + seletor('territorio.zona', __('Zona'), opcoesDe(tc.zonas)) + '</div>' +
      '<div class="grade3">' + tc.condicoes.map(function (k) { return seletor('territorio.' + k.id, k.nome, opcoesDe(k.opcoes)); }).join('') + '</div>' +
      '<div class="terr-vis-ed">' + CENAS.desenhar(U.ambiente(c.ambiente), { rotulos: false, territorio: t, ativo: (U.ambiente(c.ambiente) || { locais: [{}] }).locais[0].id }) + '</div>' +
      __('<div class="lin" style="margin-top:8px"><span class="suave" style="font-size:13.5px">Entraram pelas regras do território: ') + (auto.length ? Object.keys(cont).map(function (k) { return cont[k] + ' ' + (nomes[k] || k); }).join(' · ') : 'nada') + '.</span><span class="esp"></span>' +
      '<button class="bt peq" data-acao="reaplicar-territorio">' + U.icone('refresh', 16) + __(' Reaplicar o território</button></div>') +
      __('<div class="dica">Depois de mudar as condições, clique em «Reaplicar o território»: o que entrou automaticamente sai e entra o que vale para as condições novas. O que você escreveu à mão não é alterado.</div>'), 'globo');
    var porDia = Math.ceil((+f.dias_virtuais || 21) / Math.max(1, +f.dias_reais_min || 1));
    h += cartao(__('Formato'), '<div class="grade3">' + seletor('formato.modo', __('Formato'), [{ v: 'ao_vivo', t: __('Sessão ao vivo') }, { v: 'dias', t: __('Em dias') }]) +
      campo('formato.dias_virtuais', __('Dias virtuais'), { num: true, min: 5, max: 60 }) + campo('formato.dias_reais_min', __('Mínimo de dias reais'), { num: true, min: 1, max: 30 }) + '</div>' +
      '<div class="grade2">' + campo('formato.data_historia', __('Data do dia 1 da história'), { ph: 'aaaa-mm-dd', dica: __('Usada pelo marcador {data}.') }) + campo('formato.fuso', __('Fuso horário'), { dica: __('O dia real vira à meia-noite deste fuso.') }) + '</div>' +
      (f.modo === 'dias' ? __('<div class="aviso azul">Até <b>') + porDia + __(' dias virtuais por dia real</b>, por grupo. Cenários nos dias ') + c.cenarios.map(function (x) { return x.dia; }).join(', ') + __('; o dia ') + f.dias_virtuais + __(' é o hotwash.</div>') : '<p class="suave" style="font-size:13.5px">Na sessão ao vivo, o dia de cada cenário só serve para os números dos marcadores ({casos}, {data}…).</p>') +
      '<button class="bt peq" data-acao="distribuir-dias">' + U.icone('calendario', 16) + __(' Distribuir os dias dos cenários pelo calendário</button>'), 'calendario');
    if (c.curva) {
      var tot = TERRITORIO.totalCasos(c);
      h += cartao(__('Curva do surto e boletins'), '<p style="margin-top:0">' + esc(c.curva.rotulo || 'casos') + __(': cerca de <b>') + TERRITORIO.num(tot) + __('</b> no fim dos ') + TERRITORIO.diasTotal(c) + __(' dias (') +
        (c.curva.escala === 'populacao' ? TERRITORIO.dec(c.curva.taxa_100k, 0) + __(' por 100 mil habitantes, proporcional à população') : __('número fixo, não depende da população')) + __('). Em vermelho, os dias de cenário.</p>') + grafCurva(c) +
        listaObj('notas_dias', __('Notas do boletim por dia'), [{ k: 'dia', r: __('Dia') }, { k: 'texto', r: __('Nota'), tipo: 'area', larga: true }], 'nota', { add: __('Adicionar nota') }) +
        listaObj('tarefas', __('Tarefas próprias do modo em dias (além das gerais)'), [{ k: 'fase', r: __('Fase'), tipo: 'select', opcoes: function () { return [{ v: '', t: __('Qualquer fase') }].concat(TERRITORIO.FASES.map(function (x) { return { v: x, t: TERRITORIO.NOME_FASE[x] }; })); } }, { k: 'texto', r: __('Tarefa'), tipo: 'area', larga: true }], 'tarefa', { add: __('Adicionar tarefa') }), 'grafico');
    }
    h += cartao(__('Marcadores'), __('<p style="margin-top:0">Escreva estes marcadores no texto; os participantes veem o número do dia de cada cenário.</p><div class="lin">') +
      TERRITORIO.DINAMICOS.map(function (k) { return '<span class="chip mono">{' + k + '}</span>'; }).join('') + '</div>', 'chave');
    return h;
  }
  function secNota() {
    return cartao(__('Introdução e finalidade'),
      campo('introducao', __('Introdução'), { area: true, linhas: 7, dica: __('Contexto do país, por que fazer o exercício agora e a indicação de que o cenário é fictício. Parágrafos separados por uma linha em branco.') }) +
      campo('finalidade', __('Finalidade'), { area: true, linhas: 2, dica: __('Uma frase, do alerta à desativação, começando com «Explorar».') }), 'livro') +
      cartao(__('Objetivos específicos'), listaTxt('objetivos', __('Objetivos'), { max: 3, linhas: 3, add: __('Adicionar objetivo'), dica: __('SMART: em que cenário, o que o grupo produz e com que medida (ex.: «No Cenário 2, registrar a decisão de ativação com nível, decisor e convocados»).') }), 'alvo') +
      cartao(__('Escopo'), '<div class="grade2">' + listaTxt('escopo_inclui', __('O que entra'), { linhas: 1 }) + listaTxt('escopo_exclui', __('O que fica fora'), { linhas: 1 }) + '</div>', 'lupa') +
      cartao(__('Regras do exercício'), listaObj('regras', __('Lidas em voz alta antes do Cenário 1'), [{ k: 'titulo', r: __('Regra') }, { k: 'texto', r: __('Explicação') }], 'regra', { add: __('Adicionar regra') }), 'escudo');
  }
  function secInicial() {
    return cartao(__('Cenário inicial — o ponto de partida, antes do primeiro alerta'),
      '<div class="grade2">' + campo('cenario_inicial.data_local', __('Data e local')) + campo('cenario_inicial.estado_centro', __('Estado do centro de operações'), { ph: 'Não ativado; em modo de vigilância' }) + '</div>' +
      campo('cenario_inicial.situacao_pais', __('Situação do país'), { area: true, linhas: 3 }) +
      campo('cenario_inicial.contexto', __('Contexto'), { area: true, linhas: 6, dica: __('O que os participantes precisam saber sobre o lugar. Cada linha vira um parágrafo na tela.') }), 'globo');
  }
  function opcoesInject() { return Object.keys(U.TIPOS_INJECT).map(function (k) { return { v: k, t: U.TIPOS_INJECT[k].nome }; }); }
  function opcoesCenarios() { return S.ed.conteudo.cenarios.map(function (c, i) { return { v: c.id, t: __('Cenário ') + (i + 1) }; }).concat([{ v: 'T', t: __('Transversal') }]); }

  function cenCard(x, i) {
    var c = S.ed.conteudo, aberto = S.ed.cenAberto === i, loc = U.local(c.ambiente, x.local);
    var nperg = (x.perguntas || []).filter(function (q) { return String(q).trim(); }).length;
    var h = '<div class="cen-card' + (aberto ? ' aberto' : '') + '" data-cen="' + i + '"><div class="cen-cab" data-acao="abrir-cen" data-i="' + i + '"><span class="n">' + (i + 1) + '</span>' +
      '<div class="t">' + esc(x.titulo || __('Cenário sem título')) + '<small>' + (x.dia ? __('dia ') + x.dia + ' · ' : '') + esc(x.tempo_simulado || __('tempo simulado por definir')) + ' · ' + x.duracao + ' min' + (loc ? ' · ' + esc(loc.nome) : '') + '</small></div><span class="esp"></span>' +
      '<span class="chip' + (nperg > 4 || !nperg ? ' vermelho' : '') + '">' + nperg + ' perguntas</span>' + ((x.injects || []).length ? '<span class="chip">' + x.injects.length + ' injects</span>' : '') +
      '<button class="mini" title="Subir" data-acao="cen-cima" data-i="' + i + '">▲</button><button class="mini" title="Descer" data-acao="cen-baixo" data-i="' + i + __('">▼</button><button class="mini apagar" title="Apagar cenário" data-acao="cen-apagar" data-i="') + i + '">✕</button></div>';
    if (aberto) {
      var p = 'cenarios.' + i, am = U.ambiente(c.ambiente);
      h += '<div class="cen-corpo"><div class="cen-topo" style="margin-top:14px"><div>' +
        campo(p + '.titulo', __('Título do cenário')) + campo(p + '.tempo_simulado', __('Data e hora simuladas'), { ph: '14/06/2026 · 09h00' }) +
        campo(p + '.funcoes_acionadas', __('Funções acionadas'), { area: true, linhas: 2, ph: __('Gestão do incidente · Operações · CREC…') }) + '</div>' +
        __('<div><label class="rot">Local no ambiente</label><div class="cen-vis">') + cenaDe(c.ambiente, x.local, [], false) + '</div><div class="locais" style="margin-top:8px" data-p="' + p + '.local">' +
        (am ? am.locais.map(function (l) { return '<button class="' + (x.local === l.id ? 'sel' : '') + '" data-acao="local" data-i="' + i + '" data-v="' + l.id + '">' + U.icone(l.icone, 16) + esc(l.nome) + '</button>'; }).join('') : '') + '</div></div></div>';
      h += '<div class="tempos">' + campo(p + '.dia', __('Dia da história'), { num: true, min: 1, max: 60 }) + campo(p + '.duracao', __('Duração (min)'), { num: true, min: 1 }) + campo(p + '.fases.0', __('Apresentação (min)'), { num: true }) + campo(p + '.fases.1', __('Discussão (min)'), { num: true }) + campo(p + '.fases.2', __('Fechamento (min)'), { num: true }) + '</div>';
      var txt = JSON.stringify([x.situacao, x.injects, x.ponto_situacao]);
      if (/\{[a-z_]+\}/.test(txt)) {
        var r = TERRITORIO.resolverObj({ situacao: x.situacao, injects: x.injects }, c, +x.dia || 1);
        h += '<div class="previa"><b>' + U.icone('olho', 16) + __(' Como os participantes leem (dia ') + (+x.dia || 1) + ')</b>' +
          (r.situacao || []).filter(Boolean).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') +
          (r.injects || []).map(function (j) { return '<p class="suave"><b>' + esc(j.rotulo) + ':</b> ' + esc(j.texto) + '</p>'; }).join('') + '</div>';
      }
      h += '<div class="bloco"><h4>' + U.icone('jornal', 18) + __('O que os participantes veem</h4>') +
        campo(p + '.ponto_situacao', __('O que aconteceu até agora'), { area: true, linhas: 3, dica: __('Lido pelo controlador antes da nova informação, mesmo que seja diferente do que a mesa decidiu. Deixe vazio no primeiro cenário.') }) +
        listaTxt(p + '.situacao', __('Situação'), { linhas: 2, add: __('Adicionar frase'), dica: __('Até 5 frases curtas. O detalhe vai para os injects ou para o guia do facilitador.') }) +
        listaObj(p + '.injects', __('Injects (mostrados um a um pela mesa)'), [{ k: 'tipo', r: __('Canal'), tipo: 'select', opcoes: opcoesInject }, { k: 'rotulo', r: __('Rótulo'), }, { k: 'origem', r: __('Quem envia'), larga: true }, { k: 'texto', r: __('Mensagem'), tipo: 'area', linhas: 3, larga: true }], 'inject', { add: __('Adicionar inject') }) +
        listaTxt(p + '.perguntas', __('Perguntas norteadoras'), { max: 4, linhas: 2, add: __('Adicionar pergunta'), dica: __('Abertas: quem decide, como, em que prazo. Nada de sim/não.') }) + '</div>';
      h += '<div class="bloco segredo"><h4>' + U.icone('cadeado', 18) + __('Só para a equipe de gestão</h4>') +
        listaTxt(p + '.reserva', __('Perguntas de reserva'), { linhas: 2, add: __('Adicionar pergunta de reserva') }) +
        listaTxt(p + '.acoes_esperadas', __('Ações esperadas'), { linhas: 2, add: __('Adicionar ação esperada'), dica: __('Mostradas aos participantes só na etapa «respostas esperadas», no fechamento do cenário.') }) +
        campo(p + '.observar', __('O que o facilitador e o avaliador observam'), { area: true, linhas: 2 }) +
        listaTxt(p + '.capacidades', __('Capacidades avaliadas'), { linhas: 1 }) +
        campo(p + '.fecho', __('Fechamento (lido depois da discussão)'), { area: true, linhas: 3 }) + '</div></div>';
    }
    return h + '</div>';
  }
  function secCenarios() {
    var c = S.ed.conteudo;
    return __('<div class="lin"><h2 style="margin:0">Cenários</h2><span class="chip">') + c.cenarios.length + '</span><span class="esp"></span><button class="bt peq" data-acao="cen-novo">' + U.icone('mais', 16) + __(' Novo cenário</button></div>') +
      __('<p class="suave" style="margin:-4px 0 0">A gravidade aumenta a cada cenário: abre com o alerta e fecha com a desativação. Em cada um, a mesa mostra a situação, os injects, as perguntas e, no fechamento, as respostas esperadas.</p>') +
      c.cenarios.map(cenCard).join('');
  }
  function secEquipe() {
    return cartao(__('Equipe de gestão do exercício (papéis na aplicação)'), listaObj('papeis_aplicacao', __('Quem faz o quê durante o simulado'), [{ k: 'papel', r: __('Papel') }, { k: 'responsavel', r: __('Responsável (nome)') }, { k: 'descricao', r: __('O que faz'), tipo: 'area', larga: true }], 'papel', { add: __('Adicionar papel'), dica: __('Ninguém deve acumular funções que decorrem ao mesmo tempo (cronometrista, relator e slides, por exemplo).') }), 'equipe') +
      cartao(__('Papéis dentro do cenário (funções do centro de operações / SGI)'), listaObj('funcoes_sgi', __('Os participantes escolhem uma destas funções no crachá'), [{ k: 'funcao', r: __('Função') }, { k: 'instituicao', r: __('Instituição') }, { k: 'responsabilidade', r: __('Responsabilidade no cenário'), tipo: 'area', larga: true }], 'funcao', { add: __('Adicionar função') }), 'cracha') +
      cartao(__('Grupos de participantes'), listaObj('grupos', __('Cada participante escolhe seu grupo ao entrar'), [{ k: 'nome', r: __('Grupo') }, { k: 'instituicoes', r: __('Instituições'), tipo: 'area' }], 'grupo', { add: __('Adicionar grupo') }), 'bandeira');
  }
  function secAvaliacao() {
    var c = S.ed.conteudo;
    var intervalo = c.intervalo ? '<div class="grade2">' + seletor('intervalo.apos', __('Depois do'), c.cenarios.map(function (x, i) { return { v: i + 1, t: __('Cenário ') + (i + 1) }; })) + campo('intervalo.duracao', __('Duração (min)'), { num: true, min: 1 }) + '</div>' : '';
    return cartao(__('Lista de verificação do avaliador (escala 0–2 + N/A)'), listaObj('checklist', __('Evidências observáveis por cenário'), [{ k: 'cenario', r: __('Cenário'), tipo: 'select', opcoes: opcoesCenarios }, { k: 'item', r: __('Evidência observada') }], 'check', { add: __('Adicionar item'), dica: __('0 não demonstrado · 1 parcialmente · 2 totalmente · N/A. Inclua duas linhas transversais: coordenação intersetorial e decisões baseadas em procedimentos nacionais.') }), 'prancheta') +
      cartao(__('Tempos'), '<div class="grade2">' + campo('abertura_min', __('Abertura (min)'), { num: true }) + campo('hotwash_min', __('Debriefing (min)'), { num: true }) + '</div>' +
        '<label class="lin" style="font-weight:800;margin-bottom:10px"><input type="checkbox" data-acao="intervalo"' + (c.intervalo ? ' checked' : '') + __('> Fazer um intervalo</label>') + intervalo +
        __('<div class="aviso azul" style="margin-bottom:0">Duração total: <b>') + VAL.cronograma(c).totalTexto + __('</b> (o cronograma completo está no painel à direita).</div>'), 'relogio') +
      cartao(__('Debriefing (hotwash)'), listaTxt('hotwash', __('Perguntas'), { linhas: 1, dica: __('As respostas ficam em branco: são dos participantes, que respondem no celular.') }), 'balao') +
      cartao(__('Documentos de referência'), listaTxt('referencias', __('Referências'), { linhas: 2, dica: __('Planos e POP nacionais pelo título e pelo ano.') }), 'livro') +
      cartao(__('Definições'), listaObj('definicoes', __('Definições de caso e de contato'), [{ k: 'termo', r: __('Termo') }, { k: 'definicao', r: __('Definição'), tipo: 'area', larga: true }], 'definicao', { add: __('Adicionar definição') }), 'lupa') +
      cartao(__('Aspectos operacionais'), '<div class="grade2">' + listaTxt('requisitos', __('Requisitos e premissas'), { linhas: 2 }) + listaTxt('monitoramento', __('Monitoramento e relatórios'), { linhas: 2 }) + '</div>', 'caixa');
  }
  var SEC_FN = { identificacao: secIdentificacao, territorio: secTerritorio, nota: secNota, inicial: secInicial, cenarios: secCenarios, equipe: secEquipe, avaliacao: secAvaliacao };

  function renderEditor() {
    var ed = S.ed, c = ed.conteudo, e = U.emergencia(c.emergencia), p = U.pais(c.pais);
    var pub = ed.meta.status !== 'rascunho';
    var docs = ['nota', 'guia', 'participante', 'ficha'].map(function (d) {
      var nomes = { nota: __('Nota conceitual'), guia: __('Guia do facilitador'), participante: __('Material do participante'), ficha: __('Ficha do avaliador') };
      return '<a class="bt peq leve" target="_blank" href="/s/' + ed.slug + '/imprimir/' + d + '">' + U.icone('impressora', 15) + nomes[d] + '</a>';
    }).join('');
    var h = '<div class="pagina"><div class="ed-barra"><a class="bt peq leve" href="#/">←</a><div class="tit">' + esc(c.titulo || __('Simulado sem título')) +
      '<small>' + esc(ed.slug) + ' · ' + U.bandeira(c.pais) + ' ' + esc(p ? p.nome : '') + ' · ' + esc(e ? e.nome : '') + (pub ? ' · <b style="color:var(--verde2)">publicado</b>' : ' · rascunho') + '</small></div>' +
      __('<span id="estado-grav" class="estado-grav">Salvo</span><span class="esp"></span><details class="menu-docs"><summary class="bt peq">') + U.icone('impressora', 15) + __(' Documentos ▾</summary><div class="menu">') + docs + '</div></details>' +
      (pub ? '<a class="bt escuro" href="#/publicado/' + ed.slug + '">' + U.icone('chave', 16) + __(' Sala e endereços</a>') : '') +
      '<button class="bt pri" data-acao="publicar">' + U.icone('seta', 16) + (pub ? __(' Atualizar publicação') : __(' Publicar')) + '</button></div>';
    if (pub && ed.etapa > 0) h += __('<div class="aviso">A sala deste simulado já começou (') + ed.participantes + __(' participantes). As mudanças aparecem na mesa e nos celulares na próxima atualização.</div>');
    h += '<div class="editor"><nav class="ed-nav" id="ed-nav"></nav><div class="ed-secao" id="ed-secao"></div><aside class="ed-lado" id="ed-lado"></aside></div></div>';
    app.innerHTML = h;
    renderNav(); renderSecao(); renderLado(); atualizarGravacao();
  }
  function renderNav() {
    var porSec = {};
    S.ed.val.itens.forEach(function (x) { var k = secaoDe(x); porSec[k] = porSec[k] || { e: 0, a: 0 }; if (x.nivel === 'erro') porSec[k].e++; else if (x.nivel === 'aviso') porSec[k].a++; });
    $('#ed-nav').innerHTML = SECOES.map(function (s) {
      var n = porSec[s.id], cont = n && n.e ? '<span class="cont e">' + n.e + '</span>' : (n && n.a ? '<span class="cont a">' + n.a + '</span>' : '<span class="cont">✓</span>');
      return '<button class="' + (S.ed.secao === s.id ? 'ativo' : '') + '" data-acao="secao" data-v="' + s.id + '">' + U.icone(s.ic, 18) + s.nome + cont + '</button>';
    }).join('');
  }
  function renderSecao() {
    var y = window.scrollY;
    $('#ed-secao').innerHTML = (SEC_FN[S.ed.secao] || secIdentificacao)();
    marcarCampos();
    autoAltura();
    window.scrollTo(0, y);
  }
  function renderLado() {
    var v = S.ed.val, sec = S.ed.secao;
    var itens = v.itens.slice().sort(function (a, b) {
      var o = { erro: 0, aviso: 1, dica: 2 };
      return ((secaoDe(a) === sec ? 0 : 1) - (secaoDe(b) === sec ? 0 : 1)) || (o[a.nivel] - o[b.nivel]);
    });
    var cr = VAL.cronograma(S.ed.conteudo);
    $('#ed-lado').innerHTML = '<div class="cartao"><div class="cartao-barra">' + U.icone('check', 20) + __('<h3>Revisão automática</h3></div><div class="cartao-corpo">') +
      '<div class="val-resumo"><div class="e"><b>' + v.erros + '</b><span>erros</span></div><div class="a"><b>' + v.avisos + '</b><span>avisos</span></div><div><b>' + v.dicas + '</b><span>dicas</span></div></div>' +
      '<p style="font-size:13.5px;margin:10px 0">' + (v.publicavel ? __('<b style="color:var(--verde2)">Pode publicar.</b> Os avisos são o que a revisão por pares apontaria.') : __('<b style="color:var(--vermelho2)">Corrija os erros para publicar.</b>')) + '</p>' +
      '<div class="val-lista">' + itens.slice(0, 60).map(function (x, i) {
        return '<button class="val-item ' + x.nivel + '" data-acao="ir" data-i="' + v.itens.indexOf(x) + '"><span class="bolinha"></span><span>' + esc(x.msg) + '</span></button>';
      }).join('') + (itens.length > 60 ? '<p class="suave" style="font-size:12.5px">e mais ' + (itens.length - 60) + '…</p>' : '') + (!itens.length ? __('<p class="suave">Nada a apontar.</p>') : '') + '</div></div></div>' +
      '<div class="cartao"><div class="cartao-barra">' + U.icone('relogio', 20) + __('<h3>Cronograma · ') + cr.totalTexto + '</h3></div><div class="cartao-corpo" style="font-size:13.5px">' +
      cr.linhas.map(function (l) { return '<div class="lin" style="padding:4px 0;border-bottom:1px dashed var(--linha);flex-wrap:nowrap"><b class="mono" style="font-size:12.5px">' + l.inicio + '</b><span style="flex:1">' + esc(l.atividade) + '</span><span class="suave">' + l.duracao + '′</span></div>'; }).join('') + '</div></div>';
  }
  function marcarCampos() {
    $$('.tem-erro, .tem-aviso', app).forEach(function (el) { el.classList.remove('tem-erro', 'tem-aviso'); });
    S.ed.val.itens.forEach(function (x) {
      if (x.nivel === 'dica' || !x.caminho) return;
      var el = app.querySelector('[data-p="' + x.caminho + '"]') || app.querySelector('[data-lista="' + x.caminho + '"]');
      if (el && !el.classList.contains('tem-erro')) el.classList.add(x.nivel === 'erro' ? 'tem-erro' : 'tem-aviso');
    });
  }
  function autoAltura() { $$('textarea.campo', app).forEach(ajustar); }
  function ajustar(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 520) + 'px'; }
  function validar() {
    var e = U.emergencia(S.ed.conteudo.emergencia) || {};
    S.ed.val = VAL.validar(S.ed.conteudo, { ambientes: S.cat.ambientes, dias_minimos: e.dias_minimos || 0 });
  }
  /** Em que secção do editor fica cada item do validador. */
  function secaoDe(x) {
    if (/^cenarios\./.test(x.caminho || '')) return 'cenarios';
    if (x.secao === 'formato') return x.caminho === 'grupos' ? 'equipe' : x.caminho === 'hotwash' ? 'avaliacao' : 'territorio';
    return x.secao;
  }
  var tVal = null;
  function revalidar() { clearTimeout(tVal); tVal = setTimeout(function () { validar(); renderNav(); renderLado(); marcarCampos(); }, 250); }

  /* ---------- gravação ---------- */
  var tSalvar = null;
  function sujar(redesenhar) {
    S.ed.sujo = true; S.ed.rev++;
    var el = $('#estado-grav'); if (el) { el.className = 'estado-grav sujo'; el.textContent = __('Não salvo ainda…'); }
    clearTimeout(tSalvar); tSalvar = setTimeout(salvar, 700);
    if (redesenhar) { validar(); renderSecao(); renderNav(); renderLado(); } else revalidar();
  }
  function salvar() {
    var ed = S.ed;
    if (!ed || !ed.sujo) return Promise.resolve();
    if (ed.salvando) { clearTimeout(tSalvar); tSalvar = setTimeout(salvar, 400); return ed.salvando; }
    var rev = ed.rev;
    var el = $('#estado-grav'); if (el) { el.className = 'estado-grav sujo'; el.textContent = 'A guardar…'; }
    ed.salvando = U.api('PUT', '/api/simulados/' + ed.slug, { conteudo: ed.conteudo }).then(function (d) {
      if (ed.rev === rev) ed.sujo = false;
      ed.gravacao = d.gravacao;
      atualizarGravacao();
    }).catch(function (e) {
      var el2 = $('#estado-grav'); if (el2) { el2.className = 'estado-grav erro'; el2.textContent = __('Não salvo: ') + e.message; }
      clearTimeout(tSalvar); tSalvar = setTimeout(salvar, 3000);
    }).then(function () { ed.salvando = false; });
    return ed.salvando;
  }
  function salvarAgora() { clearTimeout(tSalvar); return salvar(); }
  function atualizarGravacao() {
    var el = $('#estado-grav'); if (!el || !S.ed) return;
    if (S.ed.sujo) return;
    if (S.ed.gravacao && S.ed.gravacao.erro) { el.className = 'estado-grav erro'; el.textContent = S.ed.gravacao.erro; }
    else { el.className = 'estado-grav'; el.textContent = S.rede && S.rede.online ? __('Salvo no banco') : __('Salvo na planilha'); }
  }

  /* ---------- eventos do editor ---------- */
  app.addEventListener('input', function (ev) {
    var t = ev.target;
    if (!S.ed || !t.dataset || !t.dataset.p) return;
    var v = t.value;
    if (t.dataset.tipo === 'num') v = v === '' ? 0 : parseInt(v, 10) || 0;
    if (t.dataset.p === 'intervalo.apos') v = parseInt(v, 10) || 1;
    set(S.ed.conteudo, t.dataset.p, v);
    if (t.tagName === 'TEXTAREA') ajustar(t);
    var redesenhar = t.tagName === 'SELECT' && /^(territorio|formato)\./.test(t.dataset.p);
    sujar(redesenhar);
    if (/^cenarios\.\d+\.duracao$/.test(t.dataset.p)) {
      // ajusta a discussão para que as fases somem a duração
      var i = +t.dataset.p.split('.')[1], x = S.ed.conteudo.cenarios[i];
      x.fases = [x.fases[0], Math.max(1, x.duracao - x.fases[0] - x.fases[2]), x.fases[2]];
      var f = $('#' + idDe('cenarios.' + i + '.fases.1')); if (f) f.value = x.fases[1];
    }
  });
  app.addEventListener('change', function (ev) {
    var t = ev.target;
    if (S.ed && t.dataset && t.dataset.acao === 'intervalo') {
      S.ed.conteudo.intervalo = t.checked ? { apos: Math.min(2, S.ed.conteudo.cenarios.length), duracao: 15 } : null;
      sujar(true);
    }
  });
  app.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-acao]');
    if (!b) return;
    var acao = b.dataset.acao, a = S.assist;
    /* início */
    if (acao === 'duplicar') {
      U.api('POST', '/api/simulados/' + b.dataset.slug + '/duplicar').then(function (d) { U.toast(__('Cópia criada: ') + d.slug, 'ok'); location.hash = '#/editar/' + d.slug; }).catch(function (e) { U.toast(e.message, 'erro'); });
      return;
    }
    /* assistente */
    if (acao === 'passo') { var k = +b.dataset.passo; if (k < a.passo || (k === a.passo + 1 && podeSeguir())) { a.passo = k; telaNovo(); } return; }
    if (acao === 'pais') {
      if (a.pais !== b.dataset.v) { a.loc = assistVazio().loc; a.terr.manual = false; }
      a.pais = b.dataset.v;
      telaNovo(); return;
    }
    if (acao === 'emergencia') { a.emergencia = b.dataset.v; var e1 = U.emergencia(a.emergencia); a.ambiente = e1 ? e1.ambiente : ''; telaNovo(); return; }
    if (acao === 'ambiente-novo') { a.ambiente = b.dataset.v; telaNovo(); return; }
    if (acao === 'as-terr') { ev.preventDefault(); a.terr[b.dataset.k] = b.dataset.v; if (b.dataset.k === 'abrangencia') atualizarPopulacao(); telaNovo(); return; }
    if (acao === 'as-pop-auto') { ev.preventDefault(); a.terr.manual = false; atualizarPopulacao(); telaNovo(); return; }
    if (acao === 'as-modo') { a.fmt.modo = b.dataset.v; var mm = modeloPara(a.emergencia, a.pais); if (b.dataset.v === 'dias' && mm && mm.dias) a.fmt.dias_virtuais = mm.dias; telaNovo(); return; }
    if (acao === 'seguir') {
      if (!podeSeguir()) return;
      a.passo++;
      if (a.passo === 4 && !a.ambiente) { var e4 = U.emergencia(a.emergencia); a.ambiente = e4 ? e4.ambiente : 'coesp'; }
      if (a.passo === 5) { if (a.pais === 'BR' && !S.br.ufs) carregarUFs().then(function () { atualizarPopulacao(); telaNovo(); }); atualizarPopulacao(); if (a.loc.lugar && a.terr.abrangencia === 'municipio' && !a.terr.manual) { a.terr.abrangencia = 'bairro'; atualizarPopulacao(); } }
      if (a.passo === 6) { var m6 = modeloPara(a.emergencia, a.pais); if (m6 && m6.dias && a.fmt.modo !== 'dias') a.fmt.dias_virtuais = m6.dias; }
      telaNovo(); window.scrollTo(0, 0); return;
    }
    if (acao === 'voltar-passo') { a.passo = Math.max(1, a.passo - 1); telaNovo(); return; }
    if (acao === 'criar') { criarSimulado(b); return; }
    if (!S.ed) return;
    var c = S.ed.conteudo;
    /* editor */
    if (acao === 'secao') { S.ed.secao = b.dataset.v; history.replaceState(null, '', '#/editar/' + S.ed.slug + '/' + S.ed.secao); renderNav(); renderSecao(); renderLado(); window.scrollTo(0, 0); return; }
    if (acao === 'add' || acao === 'apagar' || acao === 'cima' || acao === 'baixo') {
      var lista = get(c, b.dataset.lista), i = +b.dataset.i;
      if (!Array.isArray(lista)) return;
      if (acao === 'add') { lista.push(JSON.parse(JSON.stringify(NOVOS[b.dataset.novo] !== undefined ? NOVOS[b.dataset.novo] : ''))); }
      else if (acao === 'apagar') lista.splice(i, 1);
      else if (acao === 'cima' && i > 0) lista.splice(i - 1, 0, lista.splice(i, 1)[0]);
      else if (acao === 'baixo' && i < lista.length - 1) lista.splice(i + 1, 0, lista.splice(i, 1)[0]);
      sujar(true);
      if (acao === 'add') { var novos = app.querySelectorAll('[data-lista="' + b.dataset.lista + '"] .item-ed'); var ult = novos[novos.length - 1]; if (ult) { var f = ult.querySelector('textarea, input'); if (f) f.focus(); } }
      return;
    }
    if (acao === 'abrir-cen') {
      if (ev.target.closest('.mini')) return;
      var n = +b.dataset.i; S.ed.cenAberto = S.ed.cenAberto === n ? -1 : n; renderSecao();
      var card = app.querySelector('[data-cen="' + n + '"]'); if (card && S.ed.cenAberto === n) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    if (acao === 'cen-novo') {
      var max = c.cenarios.reduce(function (m, x) { return Math.max(m, +x.id.replace('c', '') || 0); }, 0);
      var am = U.ambiente(c.ambiente);
      c.cenarios.push({ id: 'c' + (max + 1), titulo: '', tempo_simulado: '', local: am ? am.locais[c.cenarios.length % 4].id : '', duracao: 20, fases: [3, 14, 3], ponto_situacao: '', situacao: [''], injects: [], funcoes_acionadas: '', perguntas: ['', ''], reserva: [''], acoes_esperadas: [''], observar: '', capacidades: [], fecho: '' });
      S.ed.cenAberto = c.cenarios.length - 1;
      sujar(true); return;
    }
    if (acao === 'cen-apagar') {
      ev.stopPropagation();
      var k2 = +b.dataset.i, x = c.cenarios[k2];
      if (!confirm(__('Apagar o Cenário ') + (k2 + 1) + ' («' + (x.titulo || __('sem título')) + __('») e os itens da lista de verificação dele?'))) return;
      c.cenarios.splice(k2, 1);
      c.checklist = c.checklist.filter(function (it) { return it.cenario !== x.id; });
      if (c.intervalo && c.intervalo.apos > c.cenarios.length) c.intervalo.apos = c.cenarios.length;
      S.ed.cenAberto = -1; sujar(true); return;
    }
    if (acao === 'cen-cima' || acao === 'cen-baixo') {
      ev.stopPropagation();
      var j = +b.dataset.i, d2 = acao === 'cen-cima' ? -1 : 1;
      if (j + d2 < 0 || j + d2 >= c.cenarios.length) return;
      c.cenarios.splice(j + d2, 0, c.cenarios.splice(j, 1)[0]);
      if (S.ed.cenAberto === j) S.ed.cenAberto = j + d2;
      sujar(true); return;
    }
    if (acao === 'local') { c.cenarios[+b.dataset.i].local = b.dataset.v; sujar(true); return; }
    if (acao === 'reaplicar-territorio') {
      b.disabled = true;
      U.api('POST', '/api/simulados/' + S.ed.slug + '/territorio', { conteudo: c }).then(function (d) {
        S.ed.conteudo = d.conteudo; sujar(true);
        U.toast(__('Território reaplicado: ') + (d.conteudo.territorio.auto || []).length + __(' itens automáticos.'), 'ok');
      }).catch(function (e) { U.toast(e.message, 'erro'); b.disabled = false; });
      return;
    }
    if (acao === 'distribuir-dias') {
      var nd = +c.formato.dias_virtuais || 21, dd = TERRITORIO.diasPadrao(nd, c.cenarios.length);
      c.cenarios.forEach(function (x, i) { x.dia = dd[i]; });
      U.toast(__('Cenários nos dias ') + dd.join(', ') + '.', 'ok');
      sujar(true); return;
    }
    if (acao === 'ambiente') {
      var novo = U.ambiente(b.dataset.v), antigo = U.ambiente(c.ambiente);
      if (!novo || novo.id === c.ambiente) return;
      c.cenarios.forEach(function (x, i) {
        var ix = antigo ? antigo.locais.map(function (l) { return l.id; }).indexOf(x.local) : -1;
        x.local = novo.locais[ix >= 0 ? ix : i % novo.locais.length].id;
      });
      c.ambiente = novo.id; sujar(true); return;
    }
    if (acao === 'ir') {
      var it = S.ed.val.itens[+b.dataset.i]; if (!it) return;
      S.ed.secao = secaoDe(it) || 'identificacao';
      var m2 = /^cenarios\.(\d+)/.exec(it.caminho || ''); if (m2) S.ed.cenAberto = +m2[1];
      history.replaceState(null, '', '#/editar/' + S.ed.slug + '/' + S.ed.secao);
      renderNav(); renderSecao(); renderLado();
      var alvo = app.querySelector('[data-p="' + it.caminho + '"]') || app.querySelector('[data-lista="' + it.caminho + '"]');
      if (alvo) { alvo.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (alvo.focus && /INPUT|TEXTAREA|SELECT/.test(alvo.tagName)) setTimeout(function () { alvo.focus(); }, 300); }
      return;
    }
    if (acao === 'publicar') {
      validar();
      if (!S.ed.val.publicavel) { U.toast(__('Há ') + S.ed.val.erros + __(' erros a corrigir antes de publicar.'), 'erro'); renderLado(); return; }
      b.disabled = true;
      salvarAgora().then(function () { return U.api('POST', '/api/simulados/' + S.ed.slug + '/publicar'); }).then(function () {
        U.toast(__('Publicado.'), 'ok'); var s = S.ed.slug; S.ed = null; location.hash = '#/publicado/' + s;
      }).catch(function (e) { U.toast(e.message, 'erro'); b.disabled = false; });
      return;
    }
  });

  /* =========================================================== PUBLICADO */
  function telaPublicado(slug) {
    S.ed = null;
    app.innerHTML = '<div class="carregando">A abrir…</div>';
    U.api('GET', '/api/simulados/' + slug).then(function (d) {
      var c = d.conteudo, L = d.links, m = d.meta;
      if (!L) { app.innerHTML = __('<div class="pagina estreita"><div class="aviso">Este simulado ainda é um rascunho.</div><a class="bt pri" href="#/editar/') + slug + __('">Revisar e publicar</a></div>'); return; }
      var alvoQR = L.participante_rede || L.participante;
      var base = '/s/' + slug, k = '?k=' + m.chave;
      var linha = function (r, sub, url, abrir) {
        return '<div class="link-linha"><div class="r">' + r + (sub ? '<small>' + sub + '</small>' : '') + '</div><code title="' + esc(url) + '">' + esc(url) + '</code><div class="lin" style="gap:4px">' +
          '<button class="bt peq leve" data-copiar="' + esc(url) + '">' + U.icone('copiar', 15) + '</button>' + (abrir !== false ? '<a class="bt peq" target="_blank" href="' + esc(url) + __('">Abrir</a>') : '') + '</div></div>';
      };
      var h = '<div class="pagina"><div class="lin" style="margin-bottom:14px"><a class="bt peq leve" href="#/">←</a><div><div class="kicker">' + esc(slug) + ' · publicado</div><h1 style="margin:0">' + esc(c.titulo) + '</h1></div><span class="esp"></span>' +
        '<a class="bt" href="#/editar/' + slug + '">' + U.icone('lupa', 16) + __(' Editar</a></div>');
      h += '<div class="pub"><div class="cartao cantos"><div class="cartao-corpo centro" style="padding:24px">' +
        __('<div class="kicker">Código da sala</div><div class="codigo-sala">') + esc(m.codigo) + '</div>' +
        '<div class="qr-caixa">' + U.qr(alvoQR) + '</div>' +
        __('<p style="margin:0 0 6px"><b>Os participantes leem o QR</b> com o celular') + (L.online ? __(' (basta ter internet)') : __(' (na mesma rede Wi-Fi deste computador)')) + __(' e criam o crachá.</p>') +
        '<p class="suave" style="font-size:13.5px;margin:0">' + esc(alvoQR) + '</p>' +
        (!L.online && !L.participante_rede ? __('<div class="aviso" style="text-align:left">Não encontrei uma rede local neste computador: o QR aponta para o endereço deste computador e só funciona aqui.</div>') : '') +
        (c.formato && c.formato.modo === 'dias' ? __('<div class="aviso azul" style="text-align:left"><b>Modo em dias.</b> ') + c.formato.dias_virtuais + __(' dias da história em pelo menos ') + c.formato.dias_reais_min + __(' dias reais. Os participantes já podem entrar; o dia 1 só aparece quando o calendário for aberto no painel da equipe (ou na mesa).</div>') : '') +
        '<div class="lin" style="justify-content:center;margin-top:14px"><a class="bt pri" target="_blank" href="' + esc(L.mesa) + '">' + U.icone('tela', 18) + __(' Abrir a mesa (projetor)</a><a class="bt escuro" target="_blank" href="') + esc(L.equipe) + '">' + U.icone('equipe', 18) + __(' Painel da equipe</a></div>') +
        '</div></div>';
      var enderecos = L.online
        ? linha(__('Participantes'), __('qualquer celular com internet'), L.participante) +
          (L.participante_caminho !== L.participante ? linha(__('Participantes'), 'por caminho', L.participante_caminho) : '') +
          linha(__('Mesa'), __('tela projetada, com os controles'), L.mesa) +
          linha(__('Equipe de gestão'), __('facilitação, relatoria e avaliação'), L.equipe)
        : linha(__('Participantes'), __('neste computador (subdomínio)'), L.participante) +
          linha(__('Participantes'), __('celulares na mesma rede Wi-Fi'), L.participante_rede || __('— sem rede local —'), !!L.participante_rede) +
          linha(__('Participantes'), __('por caminho (sem subdomínio)'), L.participante_caminho) +
          linha(__('Mesa'), __('tela projetada, com os controles'), L.mesa) +
          linha(__('Equipe de gestão'), __('facilitação, relatoria e avaliação'), L.equipe) +
          (L.equipe_rede ? linha(__('Equipe (outro computador)'), __('na mesma rede'), L.equipe_rede) : '') +
          linha(__('Versão online'), __('outro banco: os simulados daqui não aparecem lá'), L.producao);
      h += '<div style="display:grid;gap:16px">' + cartao(__('Endereços'), enderecos +
        '<div class="aviso vermelho" style="margin-bottom:0">' + U.icone('cadeado', 16) + __(' Os endereços da mesa e da equipe levam a <b>chave da equipe</b>, que abre as respostas esperadas. Não os projete nem os envie aos participantes.</div>'), 'globo') +
        cartao(__('Documentos'), '<div class="docs">' +
          [['nota', __('Nota conceitual'), 'livro'], ['guia', __('Guia do facilitador'), 'cadeado'], ['participante', __('Material do participante'), 'cracha'], ['ficha', __('Ficha do avaliador'), 'prancheta'], ['relatorio', __('Relatório pós-exercício'), 'trofeu']]
            .map(function (x) { return '<a target="_blank" href="' + base + '/imprimir/' + x[0] + k + '">' + U.icone(x[2], 18) + x[1] + '</a>'; }).join('') +
          '<a href="' + base + '/excel' + k + '">' + U.icone('tabela', 18) + 'Baixar Excel</a></div>' +
          (L.online ? __('<p class="suave" style="font-size:13px;margin:10px 0 0">Os dados deste simulado ficam no banco (Supabase), na linha <span class="mono">') + esc(slug) + '</span>. O botão «Baixar Excel» entrega uma cópia com as mesmas abas da versão local.</p>'
            : __('<p class="suave" style="font-size:13px;margin:10px 0 0">Cada simulado tem seu próprio arquivo: <span class="mono">dados/simulados/') + esc(slug) + '.xlsx</span>. O botão «Baixar Excel» entrega uma cópia; não abra o original enquanto o servidor estiver rodando.</p>'), 'impressora') +
        cartao(__('Nova aplicação'), __('<p style="margin-top:0">Salva tudo o que aconteceu na sala (participantes, contribuições, avaliação) ') + (L.online ? __('no banco, à parte,') : __('numa planilha à parte')) + __(' e limpa a sala para uma nova turma ou um novo ensaio. O conteúdo do simulado não muda.</p><button class="bt" data-acao="nova-aplicacao" data-slug="') + slug + '">' + U.icone('refresh', 16) + __(' Começar uma nova aplicação</button>'), 'refresh') +
        '</div></div></div>';
      app.innerHTML = h;
    }).catch(function (e) { app.innerHTML = '<div class="pagina estreita"><div class="aviso vermelho">' + esc(e.message) + '</div></div>'; });
  }
  app.addEventListener('click', function (ev) {
    var c = ev.target.closest('[data-copiar]');
    if (c) { U.copiar(c.dataset.copiar); return; }
    var n = ev.target.closest('[data-acao="nova-aplicacao"]');
    if (n) {
      if (!confirm(__('Salvar a aplicação atual à parte e limpar a sala?'))) return;
      U.api('POST', '/api/simulados/' + n.dataset.slug + '/nova-aplicacao').then(function (d) { U.toast(__('Aplicação anterior salva em ') + d.arquivo, 'ok'); }).catch(function (e) { U.toast(e.message, 'erro'); });
    }
  });

  rota();
})(window.U, window.ARTE, window.CENAS, window.VALIDADOR, window.TERRITORIO);
