"""Base comum dos modelos genéricos (rascunho dotLAB).

Cada modelo é escrito para qualquer município, com marcadores:
  estáticos  {municipio} {uf} {estado} {lugar} {local} {pais} {coe} e o glossário
             ({ubs} {agentes} {lab} {sistema_notificacao} {cievs} {sms} {ses} …)
  dinâmicos  {casos} {casos_novos} {internados} {obitos} {incidencia} {populacao} {data} {dia}

Atenção ao género: o glossário foi escrito para concordar com os artigos usados aqui
(a {ubs}, o {lab}, a {sms}, a {ses}, o {cievs}, a {visa}, a {upa}, a {zoonoses}, o {agro},
os {agentes}, a {esf}, o {coe}).

Gerar:  python3 ferramentas/modelos/gerar.py
"""
import json, os

PASTA = os.path.join(os.path.dirname(__file__), '..', '..', 'modelos')

FONTE = {
    'grupo': 'dotLAB Brazil — rascunho para revisão técnica',
    'arquivos': [],
    'revisao': '',
    'rascunho': True,
    'correcoes': [],
}

def funcoes(extra=None):
    f = [
        {'funcao': 'Gestor(a) do incidente', 'instituicao': '{sms}', 'responsabilidade': 'Ativa e desativa o {coe}, define as prioridades e coordena a resposta.'},
        {'funcao': 'Operações', 'instituicao': 'Vigilância epidemiológica, {esf}, {upa} e {hospital_ref}', 'responsabilidade': 'Investigação, busca ativa, atendimento e medidas de controlo.'},
        {'funcao': 'Planejamento e informação', 'instituicao': '{cievs} e vigilância epidemiológica', 'responsabilidade': 'Situação diária, curva epidêmica, boletim e projeção de cenários.'},
        {'funcao': 'Logística', 'instituicao': '{sms}', 'responsabilidade': 'Insumos, transporte de amostras e de doentes, escalas das equipes.'},
        {'funcao': 'Comunicação de risco', 'instituicao': 'Assessoria de comunicação da {sms}', 'responsabilidade': 'Mensagens à população, imprensa, monitoramento de rumores.'},
        {'funcao': 'Ligação intersetorial', 'instituicao': '{ses}, {lab} e parceiros', 'responsabilidade': 'Articula outros setores e níveis de governo.'},
    ]
    return f + (extra or [])

GRUPOS = [
    {'nome': 'Grupo A — Vigilância e laboratório', 'instituicoes': 'Vigilância epidemiológica · {cievs} · {lab} · {zoonoses}'},
    {'nome': 'Grupo B — Assistência e atenção primária', 'instituicoes': '{ubs} e {esf} · {agentes} · {upa} · {hospital_ref}'},
    {'nome': 'Grupo C — Gestão, comunicação e parceiros', 'instituicoes': '{sms} · comunicação · {defesa_civil} · {educacao} · lideranças comunitárias'},
]

GRUPOS_UMA_SAUDE = [
    {'nome': 'Grupo A — Vigilância e laboratório', 'instituicoes': 'Vigilância epidemiológica · {cievs} · {lab}'},
    {'nome': 'Grupo B — Assistência e atenção primária', 'instituicoes': '{ubs} e {esf} · {agentes} · {hospital_ref}'},
    {'nome': 'Grupo C — Saúde animal, ambiente e comunicação', 'instituicoes': '{zoonoses} · {agro} · {ambiente_org} · comunicação'},
]

REQUISITOS = [
    'Sala com projetor e uma mesa por grupo (ou um canal por grupo, no modo em dias).',
    'Mesa projetada; guia do facilitador e ficha do avaliador abertos no computador da equipe.',
    'Celulares dos participantes com o código da sala.',
    'Plano de contingência local e lista de contatos de emergência à mão, para consulta.',
]
MONITORAMENTO = [
    'O relator regista as decisões e as lacunas de cada cenário (ou de cada dia).',
    'O avaliador preenche a lista de verificação (0–2 + N/A), por grupo no modo em dias.',
    'O hotwash recolhe o que funcionou, os desafios e as ações de melhoria.',
    'O relatório pós-exercício sai do próprio construtor.',
]

def cenario(id, dia, titulo, tempo, local, situacao, injects, funcoes_acionadas, perguntas, reserva, acoes, observar, capacidades, fecho='', ponto=''):
    return {
        'id': id, 'dia': dia, 'titulo': titulo, 'tempo_simulado': tempo, 'local': local, 'duracao': 20, 'fases': [3, 14, 3],
        'ponto_situacao': ponto, 'situacao': situacao,
        'injects': [{'tipo': i[0], 'rotulo': i[1], 'origem': i[2], 'texto': i[3]} for i in injects],
        'funcoes_acionadas': funcoes_acionadas, 'perguntas': perguntas, 'reserva': reserva,
        'acoes_esperadas': acoes, 'observar': observar, 'capacidades': capacidades, 'fecho': fecho,
    }

def modelo(id, emergencia, ambiente, titulo, subtitulo, introducao, finalidade, objetivos, escopo_inclui, escopo_exclui,
           inicial, cenarios, definicoes, checklist, referencias, curva, notas, dias=21, grupos=None, funcoes_extra=None, hotwash=None):
    m = {
        'modelo': id, 'pais': 'BR', 'generico': True, 'emergencia': emergencia, 'ambiente': ambiente, 'foco': 'coesp',
        'tipo_exercicio': 'Exercício de mesa (TTX)', 'centro': '{coe}',
        'titulo': titulo, 'subtitulo': subtitulo, 'local': '{local} · {pais}', 'data_aplicacao': '', 'termos_locais': [],
        'introducao': introducao, 'finalidade': finalidade, 'escopo_inclui': escopo_inclui, 'escopo_exclui': escopo_exclui,
        'objetivos': objetivos, 'cenario_inicial': inicial, 'cenarios': cenarios,
        'funcoes_sgi': funcoes(funcoes_extra), 'grupos': grupos or GRUPOS, 'definicoes': [{'termo': d[0], 'definicao': d[1]} for d in definicoes],
        'checklist': [{'cenario': c[0], 'item': c[1]} for c in checklist], 'referencias': referencias,
        'abertura_min': 15, 'intervalo': None, 'hotwash_min': 15, 'requisitos': REQUISITOS, 'monitoramento': MONITORAMENTO,
        'fonte': FONTE, 'formato': {'dias_virtuais': dias}, 'curva': curva,
        'notas_dias': [{'dia': n[0], 'texto': n[1]} for n in notas],
    }
    if hotwash:
        m['hotwash'] = hotwash
    return m

def gravar(m):
    caminho = os.path.join(PASTA, m['modelo'] + '.json')
    with open(caminho, 'w', encoding='utf-8') as f:
        json.dump(m, f, ensure_ascii=False, indent=1)
    return caminho
