"""Gera os 11 modelos genéricos em modelos/*.json.  Uso: python3 ferramentas/modelos/gerar.py"""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from comum import gravar
import m1, m2, m3

# português do Brasil nos modelos genéricos (o glossário cuida dos outros países)
TROCAS = [(r'\bregisto\b', 'registro'), (r'\bregistos\b', 'registros'), (r'\bRegistar\b', 'Registrar'), (r'\bregistar\b', 'registrar'),
          (r'\bregistada\b', 'registrada'), (r'\bregistado\b', 'registrado'), (r'\bregistam\b', 'registram'),
          (r'\bcontrolo\b', 'controle'), (r'\bbebé\b', 'bebê'), (r'\bbebés\b', 'bebês'), (r'\bDeteção\b', 'Detecção'), (r'\bdeteção\b', 'detecção'),
          (r'\bdetetar\b', 'detectar'), (r'\bcontactam\b', 'contatam'), (r'\bcontacto\b', 'contato'), (r'\bfacto\b', 'fato'), (r'\bequipa\b', 'equipe')]

def br(o):
    if isinstance(o, str):
        for a, b in TROCAS:
            o = re.sub(a, b, o)
        return o
    if isinstance(o, list):
        return [br(x) for x in o]
    if isinstance(o, dict):
        return {k: br(v) for k, v in o.items()}
    return o

# perguntas de reserva dos cenários que ficaram sem elas
RESERVA = {
    'geral-mpox': {3: ['Que serviços continuam a oferecer vacina e testagem depois da desmobilização?']},
    'geral-chagas': {3: ['Como acompanham, nos próximos anos, os casos tratados (coração, sorologia)?']},
    'geral-dta': {3: ['Que informação do relatório vai para quem prepara comida em eventos?']},
    'geral-leptospirose': {2: ['Que critério usam para transferir pacientes graves para fora do município?'],
                           3: ['Que pontos de alagamento voltam a ser prioridade antes da próxima chuva?']},
    'geral-leishmaniose': {2: ['Que outros bairros têm características parecidas e devem ser vigiados?'],
                           3: ['Como medem se a população entendeu o que fazer com os cães?']},
    'geral-raiva': {2: ['Como garantem a quarta dose a quem mora mais longe?'],
                    3: ['Quem recebe a notificação de uma nova agressão por morcego, e em quanto tempo responde?']},
    'geral-esquistossomose': {0: ['Que outros grupos (escolas, turistas, pescadores) usam a lagoa?'],
                              1: ['Como avisam quem já foi embora da cidade depois de nadar na lagoa?'],
                              2: ['Quem paga e quem executa o saneamento da lagoa?'],
                              3: ['Que outras lagoas ou rios do município precisam de pesquisa de caramujos?']},
    'geral-febre-amarela': {0: ['Quem recolhe animais mortos ao fim de semana e com que equipamento de proteção?'],
                            1: ['Como chegam às pessoas que trabalham na mata e não passam pela {ubs}?'],
                            2: ['Que informação pedem à família sobre deslocamentos e vacinação do paciente?'],
                            3: ['Que municípios vizinhos precisam ser avisados?']},
}

for m in m1.MODELOS + m2.MODELOS + m3.MODELOS:
    for i, extra in RESERVA.get(m['modelo'], {}).items():
        if not m['cenarios'][i]['reserva']:
            m['cenarios'][i]['reserva'] = extra
    print(gravar(br(m)))
